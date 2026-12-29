/**
 * Reads and rewrites what the week editor changes besides the lineup: theme,
 * YouTube playlist, Devotion Leader and notes.
 *
 * - Theme is the event's title: `"Called to Reap Souls" (Matt. 9:35-38)`.
 *   Weeks not planned yet carry the placeholder `20260927 - "Week's Theme"`,
 *   which counts as no theme.
 * - Playlist is the link on the description's "YouTube Playlist link:" line.
 *   Only that link is rewritten; the rest of the description is left alone.
 * - Devotion Leader is the name after "c/o" on the "Devotion Time:" line.
 * - Notes are everything under a "Notes" heading, always last.
 *
 * Shared by the browser and the server, like $lib/lineup.
 */

import { isHtml, NOTES_HEADING, parseHeader, splitLines, toText, type LineupChange } from './lineup'

export interface WeekInfo {
  theme: string
  playlist: string
  devotion: string
  notes: string
}

export const NOTES_LIMIT = 1000

const PLACEHOLDER = /week'?s theme/i

/** The theme in an event title, or '' for the placeholder. A leading date ("20260927 - ") isn't part of it. */
export function extractTheme(summary: string | null | undefined): string {
  const title = (summary ?? '').trim()
  if (PLACEHOLDER.test(title)) return ''
  return title.replace(/^\d{8}\s*[-–—]\s*/, '').trim()
}

/** The event title for a theme. Clearing it puts the placeholder back, as the team writes it. */
export function writeTheme(theme: string, date: string): string {
  return theme.trim() || `${date.replace(/-/g, '')} - "Week's Theme"`
}

const YOUTUBE = /https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/[^\s"'<>]+/i
const YOUTUBE_ONLY = new RegExp(`^${YOUTUBE.source}$`, 'i')
const YOUTUBE_ANCHOR = /<a\b[^>]*href="[^"]*(?:youtube\.com|youtu\.be)[^"]*"[^>]*>[\s\S]*?<\/a>/i
const LABEL = /(youtube playlist link:)[ \t]*(?:TBA\b)?/i

/** A YouTube link (playlist, video or youtu.be), nothing else. */
export function isPlaylistUrl(url: string): boolean {
  return url.length <= 300 && YOUTUBE_ONLY.test(url)
}

export function extractPlaylist(description: string | null | undefined): string {
  // A link in the notes is not the playlist.
  const m = splitNotes(description).head.match(YOUTUBE)
  return m ? m[0].replace(/&amp;/g, '&') : ''
}

/**
 * Returns the description with its playlist link replaced by `url`, or by
 * "TBA" when `url` is empty. The link goes where the old one was, else after
 * the "YouTube Playlist link:" label, else on a new first line.
 */
export function writePlaylist(description: string, url: string): string {
  const html = isHtml(description)
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const link = url.trim()
  const value = !link ? 'TBA' : html ? `<a href="${esc(link)}">${esc(link)}</a>` : link

  if (html && YOUTUBE_ANCHOR.test(description)) return description.replace(YOUTUBE_ANCHOR, () => value)
  if (YOUTUBE.test(description)) return description.replace(YOUTUBE, () => value)
  if (LABEL.test(description)) return description.replace(LABEL, (_, label: string) => `${label} ${value}`)
  const line = `YouTube Playlist link: ${value}`
  return description ? `${line}${html ? '<br>' : '\n'}${description}` : line
}

// ---- Notes ----

/** The description above the notes, and the raw lines from the "Notes" heading down ('' without one). */
export function splitNotes(description: string | null | undefined): { head: string; raw: string } {
  // Google Calendar puts a list or paragraph straight after its heading, with no line break.
  const text = (description ?? '').replace(/(\bnotes\s*:?\s*(?:<\/\w+>\s*)*)(?=<(?:ul|ol|p|div)\b)/gi, '$1<br>')
  const { lines, html } = splitLines(text)
  const plain = lines.map(toText)
  // After the lineup starts, not after its last heading: a note may itself say just "Media".
  const team = plain.findIndex((line) => parseHeader(line) !== null)
  const at = plain.findIndex((line, i) => i > team && NOTES_HEADING.test(line))
  if (at < 0) return { head: text, raw: '' }
  const sep = html ? '<br>' : '\n'
  return { head: lines.slice(0, at).join(sep), raw: lines.slice(at).join(sep) }
}

/** Notes as they're saved: no tags, tidy line ends. */
export function cleanNotes(notes: string): string {
  return notes.replace(/<\/?[a-z][^>]*>/gi, '').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trim()
}

export function extractNotes(description: string | null | undefined): string {
  // Lists and paragraphs made in Google Calendar end lines with a tag instead of <br>.
  const { raw } = splitNotes(description)
  return splitLines(raw.replace(/<\/(?:li|p|div)>/gi, '\n')).lines.slice(1).map(toText).join('\n').trim()
}

/** Replaces the notes, or removes them and their heading when empty. */
export function writeNotes(description: string, notes: string): string {
  const html = isHtml(description)
  const { head } = splitNotes(description)
  const top = head.replace(/(?:\s|<br\s*\/?>)+$/i, '')
  const text = cleanNotes(notes)
  if (!text) return top
  const esc = (s: string) => (html ? s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : s)
  return [top, '', html ? '<b>Notes</b>' : 'Notes', ...text.split('\n').map(esc)].join(html ? '<br>' : '\n')
}

// ---- Devotion Leader ----

const DEVOTION = /(devotion\s+time\s*:(?:(?!<br|\n).)*?\bc\/o\b)((?:(?!<br|\n).)*)/i

export function extractDevotion(description: string | null | undefined): string {
  const m = splitNotes(description).head.match(DEVOTION)
  const name = m ? toText(m[2]).replace(/^:\s*/, '') : ''
  return /^tb[ad]$/i.test(name) ? '' : name
}

/** Puts a name after "c/o", adding the usual devotion line above the team if the week lost it. */
export function writeDevotion(description: string, name: string): string {
  const html = isHtml(description)
  const value = html ? name.trim().replace(/&/g, '&amp;') : name.trim()
  if (DEVOTION.test(description)) {
    // Tags on the rest of the line stay, so bold text keeps its closing tag.
    return description.replace(DEVOTION, (_, start: string, rest: string) => `${start} ${value}${(rest.match(/<[^>]*>/g) ?? []).join('')}`)
  }
  if (!value) return description
  const { lines } = splitLines(description)
  const team = lines.findIndex((line) => /^praise team members/i.test(toText(line)) || parseHeader(toText(line)) !== null)
  lines.splice(Math.max(team, 0), 0, `Devotion Time: 8:30AM c/o ${value}`, '')
  return lines.join(html ? '<br>' : '\n')
}

/** Fields that changed, in the same shape as lineup changes, for the changelog. */
export function diffInfo(before: WeekInfo, after: WeekInfo): LineupChange[] {
  const changes: LineupChange[] = []
  if (before.theme.trim() !== after.theme.trim()) changes.push({ label: 'Theme', from: before.theme.trim(), to: after.theme.trim() })
  if (before.playlist.trim() !== after.playlist.trim()) {
    changes.push({ label: 'Playlist', from: before.playlist.trim(), to: after.playlist.trim() })
  }
  if (before.devotion.trim() !== after.devotion.trim()) {
    changes.push({ label: 'Devotion Leader', from: before.devotion.trim(), to: after.devotion.trim() })
  }
  if (cleanNotes(before.notes) !== cleanNotes(after.notes)) {
    changes.push({ label: 'Notes', from: cleanNotes(before.notes), to: cleanNotes(after.notes) })
  }
  return changes
}

/** Everything the editor shows besides the lineup, from one service event. */
export function extractInfo(event: { summary?: string; description?: string }): WeekInfo {
  return {
    theme: extractTheme(event.summary),
    playlist: extractPlaylist(event.description),
    devotion: extractDevotion(event.description),
    notes: extractNotes(event.description)
  }
}
