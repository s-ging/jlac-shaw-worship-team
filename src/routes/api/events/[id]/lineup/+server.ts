import { error, json } from '@sveltejs/kit'
import { format, parseISO } from 'date-fns'
import { diffLineup, extractLineup, isHtml, LINEUP_SECTIONS, missingParts, sameLineup, writeLineup, type Lineup, type LineupChange, type LineupSlot } from '$lib/lineup'
import { requireRole } from '$lib/server/auth'
import { getEvent, patchEvent } from '$lib/server/google'
import { inviteAfterSave } from '$lib/server/invites'
import { listUsers } from '$lib/server/kv'
import { appendLog } from '$lib/server/log'
import { afterResponse } from '$lib/server/mailer'
import { recordLineupSave } from '$lib/server/notify'
import { requireEnv } from '$lib/server/platform'
import { cleanNotes, diffInfo, extractInfo, isPlaylistUrl, NOTES_LIMIT, splitNotes, writeDevotion, writeNotes, writePlaylist, writeTheme, type WeekInfo } from '$lib/week-info'
import type { RequestHandler } from './$types'

// Names and labels go into the calendar verbatim, one per line.
const PLAIN = /^[^<>\r\n]*$/

function readLineup(value: unknown): Lineup {
  const v = value as Partial<Lineup> | null
  if (!v || !Array.isArray(v.slots) || typeof v.media !== 'string') throw error(400, 'Expected a lineup')

  const slots = v.slots.map((raw): LineupSlot => {
    const { section, label, name } = (raw ?? {}) as Partial<LineupSlot>
    if (!section || !LINEUP_SECTIONS.includes(section)) throw error(400, 'Unknown lineup section')
    if (typeof label !== 'string' || !label.trim() || label.length > 40 || !PLAIN.test(label)) {
      throw error(400, 'Invalid slot name')
    }
    if (typeof name !== 'string' || name.length > 60 || !PLAIN.test(name)) {
      throw error(400, `Invalid name for ${label}`)
    }
    return { section, label: label.trim(), name: name.trim() }
  })

  if (v.media.length > 120 || !PLAIN.test(v.media)) throw error(400, 'Invalid media names')
  return { slots, media: v.media.trim() }
}

/** Fields an older copy of the app doesn't send are left out, and so left alone. */
function readInfo(value: unknown): Partial<WeekInfo> & Pick<WeekInfo, 'theme' | 'playlist'> {
  const v = value as Partial<WeekInfo> | null
  if (!v || typeof v.theme !== 'string' || typeof v.playlist !== 'string') throw error(400, 'Expected a theme and playlist')
  const theme = v.theme.trim()
  const playlist = v.playlist.trim()
  if (theme.length > 120 || !PLAIN.test(theme)) throw error(400, 'Invalid theme')
  if (playlist && !isPlaylistUrl(playlist)) throw error(400, 'The playlist must be a YouTube link')

  const info: Partial<WeekInfo> = {}
  if (v.devotion !== undefined) {
    if (typeof v.devotion !== 'string' || v.devotion.length > 60 || !PLAIN.test(v.devotion)) throw error(400, 'Invalid Devotion Leader')
    info.devotion = v.devotion.trim()
  }
  if (v.notes !== undefined) {
    if (typeof v.notes !== 'string') throw error(400, 'Invalid notes')
    info.notes = cleanNotes(v.notes)
  }
  return { ...info, theme, playlist }
}

/** Notes can be long, so the log says that they changed; the entry's details keep the text. */
const describe = (c: LineupChange) =>
  c.label === 'Notes' ? (c.to ? 'Notes updated' : 'Notes cleared') : `${c.label} ${c.from || '(empty)'} → ${c.to || '(empty)'}`

/**
 * Replaces one Sunday's lineup, theme, playlist, Devotion Leader and notes in
 * its Calendar event. Admins and superadmins. `info` (all but the lineup) is optional, so a client
 * that only knows the lineup still works.
 *
 * The client sends what it was looking at as `before`. If the calendar no
 * longer matches it, someone changed the week in the meantime, in the app or
 * directly in Google Calendar, and we refuse rather than overwrite their edit.
 * The write itself is also conditional on the etag we just read, which closes
 * the gap between our read and our write.
 *
 * Anyone the save puts on the week gets a bell notice and, later, an email
 * digest ($lib/server/notify). It also invites them in Google Calendar, once
 * that's set up ($lib/server/invites).
 */
export const PUT: RequestHandler = async (event) => {
  const user = requireRole(event, 'isWorshipLeader')
  const env = requireEnv(event.platform)

  let body: { before?: unknown; after?: unknown; info?: { before?: unknown; after?: unknown } }
  try {
    body = await event.request.json()
  } catch {
    throw error(400, 'Expected a JSON body')
  }
  const before = readLineup(body.before)
  const after = readLineup(body.after)
  const sent = body.info === undefined ? null : { before: readInfo(body.info?.before), after: readInfo(body.info?.after) }
  // Only new text is held to the limit: longer notes written in Google Calendar must not block other edits.
  if ((sent?.after.notes?.length ?? 0) > NOTES_LIMIT && sent?.after.notes !== sent?.before.notes) {
    throw error(400, `Notes can be up to ${NOTES_LIMIT} characters`)
  }

  const missing = missingParts(after)
  if (missing.length > 0) throw error(400, `Still needed: ${missing.map((m) => m.text).join(', ')}`)

  const conflict = () =>
    error(409, 'Someone else changed this week while you were editing. Reload to see the latest, then try again.')

  const calendarEvent = await getEvent(env, event.params.id)
  if (!sameLineup(extractLineup(calendarEvent.description), before)) throw conflict()
  const current = extractInfo(calendarEvent)
  const info = sent && { before: { ...current, ...sent.before }, after: { ...current, ...sent.after } }
  if (info && diffInfo(current, info.before).length > 0) throw conflict()

  const lineupChanges = diffLineup(before, after)
  const infoChanges = info ? diffInfo(info.before, info.after) : []
  const changes = [...lineupChanges, ...infoChanges]
  if (changes.length === 0) return json({ changes })

  const date = calendarEvent.start?.date ?? calendarEvent.start?.dateTime?.slice(0, 10)
  const fields: { description?: string; summary?: string } = {}
  const changed = (label: string) => infoChanges.some((c) => c.label === label)
  if (changes.some((c) => c.label !== 'Theme')) {
    // Notes are set aside first, so nothing written above them can land in them.
    const { head, raw } = splitNotes(calendarEvent.description)
    let description = lineupChanges.length > 0 || !head.trim() ? writeLineup(head, after) : head
    if (changed('Playlist')) description = writePlaylist(description, info!.after.playlist)
    if (changed('Devotion Leader')) description = writeDevotion(description, info!.after.devotion)
    if (changed('Notes')) description = writeNotes(description, info!.after.notes)
    else if (raw) description += (isHtml(description) ? '<br>' : '\n') + raw
    fields.description = description
  }
  if (changed('Theme')) fields.summary = writeTheme(info!.after.theme, date ?? '')

  const updated = await patchEvent(env, calendarEvent, fields)
  if (!updated) throw conflict()

  const when = date ? format(parseISO(date), 'EEE, MMM d') : calendarEvent.summary
  const what = infoChanges.length > 0 ? `the week of ${when}` : `the lineup for ${when}`
  await appendLog(env, user, 'lineup.updated', `updated ${what}: ${changes.map(describe).join('; ')}`, {
    eventId: calendarEvent.id,
    date,
    changes
  })

  const { theme, playlist, devotion } = info?.after ?? current
  const week = { date, theme, playlist, devotion: { before: current.devotion, after: devotion } }
  const users = listUsers(env)
  await afterResponse(event.platform, users.then((all) => recordLineupSave(env, all, before, after, week, user)))
  // Waited for, so the week reloads knowing who is invited.
  if (date) await inviteAfterSave(env, date, updated, await users, event.url.origin)

  return json({ changes })
}
