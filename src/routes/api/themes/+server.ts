import { error, json } from '@sveltejs/kit'
import { format, parseISO } from 'date-fns'
import { requireRole } from '$lib/server/auth'
import { insertEvent, listEvents, patchEvent } from '$lib/server/google'
import { appendLog } from '$lib/server/log'
import { requireEnv } from '$lib/server/platform'
import { findThemeEvent, isPeriod, periodSpan, themeFields, themeText } from '$lib/theme-events'
import type { RequestHandler } from './$types'

/**
 * Sets the theme of a month ("2027-01") or a year ("2027") by renaming its
 * long calendar event, or adding one. Admins and superadmins. Removing a theme
 * is left to Google Calendar: this never deletes events.
 */
export const PUT: RequestHandler = async (event) => {
  const user = requireRole(event, 'isWorshipLeader')
  const env = requireEnv(event.platform)

  const body = (await event.request.json().catch(() => null)) as { period?: unknown; before?: unknown; after?: unknown } | null
  if (!body || !isPeriod(body.period)) throw error(400, 'Expected a month or a year')
  const { period, before } = body
  const after = typeof body.after === 'string' ? body.after.trim() : ''
  if (!after || after.length > 120 || /[<>\r\n]/.test(after)) throw error(400, 'Invalid theme')

  const { start, end } = periodSpan(period)
  const existing = findThemeEvent(await listEvents(env, `${start}T00:00:00+08:00`, `${end}T00:00:00+08:00`), period)
  const current = themeText(existing)
  const conflict = () => error(409, 'Someone else changed this theme. Reload to see the latest, then try again.')
  if (current !== before) throw conflict()
  if (current === after) return json({ theme: after })

  if (existing) {
    if (!(await patchEvent(env, existing, themeFields(period, after, existing)))) throw conflict()
  } else {
    // Free, not busy, so a month-long event doesn't block anyone's calendar.
    await insertEvent(env, { ...themeFields(period, after), start: { date: start }, end: { date: end }, transparency: 'transparent' })
  }

  const when = period.length === 4 ? period : format(parseISO(start), 'MMMM yyyy')
  await appendLog(env, user, 'theme.updated', `set the theme for ${when} to ${after}`, { period, before: current, after })
  return json({ theme: after })
}
