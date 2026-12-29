import { parseEventDescription, parsedToAssignments } from './calendar-parser'
import { splitNotes } from './week-info'
import { CALENDAR_ID, GOOGLE_API_KEY } from './config'

export async function fetchMonthEvents(year: number, month: number) {
  const startDate = new Date(year, month - 1, 1)
  // Exclusive upper bound: the first of next month, so events on the last day are included.
  const endDate = new Date(year, month, 1)
  
  const timeMin = startDate.toISOString()
  const timeMax = endDate.toISOString()
  
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CALENDAR_ID)}/events?key=${GOOGLE_API_KEY}&timeMin=${timeMin}&timeMax=${timeMax}&singleEvents=true&orderBy=startTime`
  
  const response = await fetch(url)
  const data = await response.json()
  if (data.error) throw new Error(`Calendar API: ${data.error.message ?? data.error.code}`)
  return data.items ?? []
}

export function processEvent(event: any) {
  // Notes come after Media, which that parser reads to the end.
  const description = splitNotes(event.description).head
  const parsed = parseEventDescription(description)
  const assignments = parsedToAssignments(parsed, event.id)
  return {
    id: event.id,
    summary: event.summary || '',
    start: event.start?.dateTime || event.start?.date,
    theme: parsed.theme,
    playlistUrl: parsed.playlistUrl,
    assignments
  }
}
