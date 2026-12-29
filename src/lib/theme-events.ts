/**
 * The month and year themes: long all-day events in the same calendar, the way
 * the team already adds them by hand. `"Alay Na Papuri"` runs Dec 1 to 31;
 * `2027 Theme: "Rooted"` runs the whole year, and says so, because it shows as
 * a banner across every month in Google Calendar.
 *
 * Shared by the browser (to show them) and the server (to save them).
 */

interface LongEvent {
  summary?: string
  description?: string
  start?: { date?: string; dateTime?: string }
  end?: { date?: string; dateTime?: string }
}

/** "2027-01" or "2027". */
export const isPeriod = (value: unknown): value is string => typeof value === 'string' && /^20\d{2}(-(0[1-9]|1[0-2]))?$/.test(value)

const dayOf = (at?: { date?: string; dateTime?: string }) => at?.date ?? at?.dateTime?.slice(0, 10) ?? ''
const DESCRIBED = /^((?:theme|motif):\s*)(.+)$/im

/**
 * The event holding a period's theme: over a week long and running through the
 * middle of it, so one that spills a day into the next month isn't taken for
 * that month's. Anything longer than 300 days is a year theme.
 */
export function findThemeEvent<T extends LongEvent>(events: T[], period: string): T | undefined {
  const middle = period.length === 4 ? `${period}-07-01` : `${period}-15`
  return events.find((e) => {
    const [start, end] = [dayOf(e.start), dayOf(e.end)]
    const days = (Date.parse(end) - Date.parse(start)) / 86_400_000
    if (!(days > 7) || days > 300 !== (period.length === 4)) return false
    return start <= middle && end > middle
  })
}

/** The theme itself, without the quotes and "2027 Theme:" the calendar shows around it. */
export function themeText(event: LongEvent | undefined): string {
  if (!event) return ''
  // Some months were written up in the description instead of the title.
  const described = event.description?.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').match(DESCRIBED)?.[2]
  return (described ?? event.summary ?? '')
    .trim()
    .replace(/^20\d{2}\s+theme:\s*/i, '')
    .replace(/^["“”](.*)["“”]$/, '$1')
    .trim()
}

/** What to write to the event so `themeText` reads `text` back. */
export function themeFields(period: string, text: string, event?: LongEvent): { summary: string; description?: string } {
  const summary = period.length === 4 ? `${period} Theme: "${text}"` : `"${text}"`
  const description = event?.description
  return description && DESCRIBED.test(description.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ''))
    ? { summary, description: description.replace(/((?:theme|motif):\s*)[^<\n]+/i, (_, label: string) => label + text) }
    : { summary }
}

/** First day, and the day after the last, as all-day events are written. */
export function periodSpan(period: string): { start: string; end: string } {
  const [year, month] = period.split('-').map(Number)
  if (!month) return { start: `${year}-01-01`, end: `${year + 1}-01-01` }
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`
  return { start: `${period}-01`, end: `${next}-01` }
}
