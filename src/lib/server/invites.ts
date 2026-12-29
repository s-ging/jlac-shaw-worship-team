import { format, parseISO } from 'date-fns'
import { DISPLAY_TIMEZONE } from '$lib/config'
import { extractLineup } from '$lib/lineup'
import { lineupNames, matchUser } from '$lib/parts'
import type { RsvpRecord, RsvpStatus, UserRecord } from '$lib/types'
import { extractDevotion } from '$lib/week-info'
import { findEvent, insertEvent, patchEvent, type Attendee, type CalendarEvent } from './google'
import { listRsvpsForWeek, normalizeEmail, putRsvp, toPublicUser } from './kv'
import { appendLog } from './log'

type Env = App.Platform['env']

/**
 * Google Calendar invites for a Sunday, and the answers people give there.
 *
 * The team calendar is public, so guests are never added to its events: their
 * emails would be on show. Each Sunday gets a second, private event on
 * GOOGLE_INVITE_CALENDAR_ID with everyone on the lineup as a guest. Guests
 * can't see each other's emails either; the app shows who's coming.
 *
 * Saving a lineup invites whoever it adds and uninvites whoever it drops. A save
 * that changes no one emails no one.
 *
 * Answers go both ways. The app's own record stays the one it shows. `invite:{date}`
 * in NOTIFY_KV remembers the last answer seen in Google per person, so only a
 * reply that changed there replaces one given in the app. Answers given in the app are
 * copied to the invite too; Google may not accept that for every guest, which
 * costs nothing here.
 */

const FROM_GOOGLE: Record<string, RsvpStatus> = { accepted: 'yes', tentative: 'maybe', declined: 'no' }
const TO_GOOGLE: Record<RsvpStatus, string> = { yes: 'accepted', maybe: 'tentative', no: 'declined' }

type Seen = Record<string, string>
const seenKey = (date: string) => `invite:${date}`
/** Fixed per Sunday, so inviting twice can't make two events. Google allows a-v and 0-9. */
const inviteId = (date: string) => `praise${date.replace(/-/g, '')}`

const statuses = (attendees: Attendee[] = []): Seen =>
  Object.fromEntries(attendees.map((a) => [normalizeEmail(a.email), a.responseStatus ?? 'needsAction']))

async function putSeen(env: Env, date: string, seen: Seen): Promise<void> {
  await env.NOTIFY_KV.put(seenKey(date), JSON.stringify(seen), {
    expiration: Math.floor(Date.parse(`${date}T00:00:00+08:00`) / 1000) + 14 * 86_400
  })
}

const guestName = (user: UserRecord) => user.nickname || user.name

export interface InviteState {
  /** False until GOOGLE_INVITE_CALENDAR_ID is set. */
  enabled: boolean
  sent: boolean
  /** On the lineup, not invited yet. */
  add: string[]
  /** Invited, no longer on the lineup. */
  remove: string[]
  /** On the lineup, but no active account to take an email from. */
  unknown: string[]
}

async function compare(env: Env, date: string, service: CalendarEvent, users: UserRecord[]) {
  const calendar = env.GOOGLE_INVITE_CALENDAR_ID!
  const names = [...new Set([...lineupNames(extractLineup(service.description)), extractDevotion(service.description)].filter(Boolean))]
  const active = users.filter((u) => u.active)
  const team = active.map(toPublicUser)
  const guests = new Map<string, UserRecord>()
  const unknown: string[] = []
  for (const name of names) {
    const match = matchUser(name, team)
    if (match) guests.set(normalizeEmail(match.email), active[team.indexOf(match)])
    else unknown.push(name)
  }

  const found = await findEvent(env, inviteId(date), calendar)
  const invite = found?.status === 'cancelled' ? null : found
  const invited = statuses(invite?.attendees)
  const nameOf = (email: string) => {
    const user = users.find((u) => normalizeEmail(u.email) === email)
    return user ? guestName(user) : email
  }
  const state: InviteState = {
    enabled: true,
    sent: Boolean(invite),
    add: [...guests].filter(([email]) => !(email in invited)).map(([, u]) => guestName(u)),
    remove: Object.keys(invited).filter((email) => !guests.has(email)).map(nameOf),
    unknown
  }
  return { state, guests, found, invite }
}

export async function inviteState(env: Env, date: string, service: CalendarEvent, users: UserRecord[]): Promise<InviteState> {
  if (!env.GOOGLE_INVITE_CALENDAR_ID) return { enabled: false, sent: false, add: [], remove: [], unknown: [] }
  return (await compare(env, date, service, users)).state
}

/** Invites the lineup as it stands: new people in, people taken off out, answers kept. Null if it changed under us. */
export async function sendInvites(
  env: Env,
  date: string,
  service: CalendarEvent,
  users: UserRecord[],
  link: string
): Promise<InviteState | null> {
  const calendar = env.GOOGLE_INVITE_CALENDAR_ID!
  // Sending marks every current answer as seen, so take in new ones first or they'd be lost.
  await pullAnswers(env, date, await listRsvpsForWeek(env, date), users)
  const { state, guests, found, invite } = await compare(env, date, service, users)
  if (state.sent && state.add.length === 0 && state.remove.length === 0) return state

  const had = statuses(invite?.attendees)
  // New guests start unanswered: Google may hide an event that arrives already answered.
  const attendees = [...guests.keys()].map((email) => ({ email, responseStatus: had[email] ?? 'needsAction' }))
  const fields = {
    summary: `Praise team, ${format(parseISO(date), 'EEEE, MMMM d')}`,
    description: `You're on the lineup this Sunday. Songs, what to wear and the full lineup: ${link}`,
    start: { date },
    end: { date: new Date(Date.parse(date) + 86_400_000).toISOString().slice(0, 10) },
    status: 'confirmed',
    visibility: 'private',
    transparency: 'transparent',
    guestsCanSeeOtherGuests: false,
    guestsCanInviteOthers: false,
    attendees
  }
  const target = { calendar, notify: 'all' } as const
  if (found) {
    if (!(await patchEvent(env, found, fields, target))) return null
  } else {
    await insertEvent(env, { id: inviteId(date), ...fields }, target)
  }
  await putSeen(env, date, statuses(attendees))
  return { ...state, sent: true, add: [], remove: [] }
}

export const isPast = (date: string) => date < new Intl.DateTimeFormat('en-CA', { timeZone: DISPLAY_TIMEZONE }).format(new Date())

/** Never throws: the lineup is already saved, and the week shows leaders anyone still not invited. */
export async function inviteAfterSave(env: Env, date: string, service: CalendarEvent, users: UserRecord[], origin: string): Promise<void> {
  if (!env.GOOGLE_INVITE_CALENDAR_ID || isPast(date)) return
  try {
    const link = `${origin}/${date}`
    // Once more if someone answered in between.
    if (!(await sendInvites(env, date, service, users, link))) await sendInvites(env, date, service, users, link)
  } catch (err) {
    console.error('Could not send Google Calendar invites', date, err)
  }
}

/**
 * Brings answers given in Google Calendar into the app. Never throws: without
 * Google, the app's own answers still show.
 *
 * shortcut: runs when someone opens the week, so a reply isn't in Analytics
 * until then. Add a scheduled run if that matters.
 */
export async function pullAnswers(env: Env, date: string, rsvps: Record<string, RsvpRecord>, users: UserRecord[]): Promise<void> {
  if (!env.GOOGLE_INVITE_CALENDAR_ID) return
  try {
    const seen = await env.NOTIFY_KV.get<Seen>(seenKey(date), 'json')
    if (!seen) return
    const invite = await findEvent(env, inviteId(date), env.GOOGLE_INVITE_CALENDAR_ID)
    if (!invite || invite.status === 'cancelled') return

    const now = statuses(invite.attendees)
    const changed = Object.keys(now).filter((email) => now[email] !== seen[email])
    if (changed.length === 0) return
    for (const email of changed) {
      const status = FROM_GOOGLE[now[email]]
      const user = users.find((u) => normalizeEmail(u.email) === email)
      if (!status || !user || rsvps[email]?.status === status) continue
      rsvps[email] = await putRsvp(env, date, email, status, email)
      await appendLog(env, user, 'rsvp.updated', `set their RSVP for ${date} to ${status} in Google Calendar`, { weekId: date, email, after: status })
    }
    await putSeen(env, date, now)
  } catch (err) {
    console.error('Could not read answers from Google Calendar', date, err)
  }
}

/** Copies an answer given in the app onto the invite. Never throws, and emails no one. */
export async function pushAnswer(env: Env, date: string, email: string, status: RsvpStatus): Promise<void> {
  const calendar = env.GOOGLE_INVITE_CALENDAR_ID
  if (!calendar) return
  try {
    const seen = await env.NOTIFY_KV.get<Seen>(seenKey(date), 'json')
    if (!seen || !(email in seen)) return
    // Twice, in case someone else answered between the read and the write.
    for (let attempt = 0; attempt < 2; attempt++) {
      const invite = await findEvent(env, inviteId(date), calendar)
      if (!invite?.attendees || invite.status === 'cancelled') return
      const attendees = invite.attendees.map((a) => (normalizeEmail(a.email) === email ? { ...a, responseStatus: TO_GOOGLE[status] } : a))
      if (await patchEvent(env, invite, { attendees }, { calendar })) {
        await putSeen(env, date, { ...seen, [email]: TO_GOOGLE[status] })
        return
      }
    }
  } catch (err) {
    console.error('Could not copy an answer to Google Calendar', date, err)
  }
}
