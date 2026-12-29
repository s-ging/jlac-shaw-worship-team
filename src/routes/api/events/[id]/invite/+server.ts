import { error, json, type RequestEvent } from '@sveltejs/kit'
import { DISPLAY_TIMEZONE } from '$lib/config'
import { requireRole } from '$lib/server/auth'
import { getEvent } from '$lib/server/google'
import { inviteState, sendInvites } from '$lib/server/invites'
import { listUsers } from '$lib/server/kv'
import { appendLog } from '$lib/server/log'
import { requireEnv } from '$lib/server/platform'
import type { RequestHandler } from './$types'

async function load(event: RequestEvent<{ id: string }>) {
  const user = requireRole(event, 'isWorshipLeader')
  const env = requireEnv(event.platform)
  const [service, users] = await Promise.all([getEvent(env, event.params.id), listUsers(env)])
  const date = service.start?.date ?? service.start?.dateTime?.slice(0, 10)
  if (!date) throw error(400, 'That event has no date')
  return { user, env, service, users, date }
}

/** Who is invited to this Sunday in Google Calendar, against who is on the lineup. Admins and superadmins. */
export const GET: RequestHandler = async (event) => {
  const { env, service, users, date } = await load(event)
  return json(await inviteState(env, date, service, users))
}

/** Sends or updates the invites. Google emails the guests. */
export const POST: RequestHandler = async (event) => {
  const { user, env, service, users, date } = await load(event)
  if (!env.GOOGLE_INVITE_CALENDAR_ID) throw error(503, 'Google Calendar invites are not set up yet')
  if (date < new Intl.DateTimeFormat('en-CA', { timeZone: DISPLAY_TIMEZONE }).format(new Date())) {
    throw error(400, 'That Sunday has passed')
  }

  const state = await sendInvites(env, date, service, users, `${event.url.origin}/${date}`)
  if (!state) throw error(409, 'The invites changed while you were sending. Try again.')
  await appendLog(env, user, 'invite.sent', `sent Google Calendar invites for ${date}`, { date })
  return json(state)
}
