/** Round trips for the text the app writes into calendar events. Run with `npm test`. Touches nothing outside this process. */
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({ cacheDir: 'node_modules/.vite-check', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const w = await vite.ssrLoadModule('/src/lib/week-info.ts')
const l = await vite.ssrLoadModule('/src/lib/lineup.ts')
const t = await vite.ssrLoadModule('/src/lib/theme-events.ts')

const plain = ['YouTube Playlist link: TBA', '', '---', 'Motif: TBA', '', 'Devotion Time: 8:30AM c/o ', '', 'Rehearsals: 9:00AM', '', 'Praise Team Members', '', 'Vocalists', '1️⃣ Praise Leader - Ezra', '', 'Media', 'Andreu and Miah'].join('\n')
const html = plain.replace('Devotion Time: 8:30AM c/o ', '<b>Devotion Time: 8:30AM c/o&nbsp;</b>').replace('Vocalists', '<b>Vocalists</b>').replaceAll('\n', '<br>')

for (const text of [plain, html]) {
  const lineup = l.extractLineup(text)
  const led = w.writeDevotion(text, 'Chan')
  assert.equal(w.extractDevotion(led), 'Chan')
  assert.equal(w.extractDevotion(w.writeDevotion(led, 'Ron')), 'Ron')
  assert.equal(w.extractDevotion(w.writeDevotion(led, '')), '')
  assert.match(led, /Rehearsals: 9:00AM/)
  assert.equal((led.match(/<b>/g) ?? []).length, (led.match(/<\/b>/g) ?? []).length)

  // Notes hold anything: section names, a YouTube link, symbols.
  const notes = 'Bring in-ears & <3\n\nMedia\nSong: https://youtu.be/abc'
  const noted = w.writeNotes(led, notes)
  assert.equal(w.extractNotes(noted), notes)
  assert.deepEqual(l.extractLineup(noted), lineup)
  assert.equal(w.extractPlaylist(noted), '')
  assert.equal(w.extractDevotion(noted), 'Chan')
  assert.equal(w.extractNotes(w.writeNotes(noted, 'Shorter')), 'Shorter')
  assert.equal(w.writeNotes(noted, ''), led)
}

// Notes under an empty Media heading aren't media names.
const noMedia = plain.replace('\nAndreu and Miah', '') + '\n\nNotes\nHello'
assert.equal(l.extractLineup(noMedia).media, '')
assert.equal(w.extractNotes(noMedia), 'Hello')
// A list made in Google Calendar keeps its lines. No devotion line: one is added above the team.
assert.equal(w.extractNotes(`${html}<br><br><b>Notes:</b><ul><li>One</li><li>Two</li></ul>`), 'One\nTwo')
assert.equal(w.extractDevotion(w.writeDevotion('Vocalists\n1️⃣ Praise Leader - Ezra', 'Chan')), 'Chan')
assert.equal(w.extractNotes(''), '')

const event = (summary, start, end, description) => ({ summary, description, start: { date: start }, end: { date: end } })
const events = [event('"Alay"', '2026-12-01', '2027-01-02'), event('2027 Theme: "Rooted"', '2027-01-01', '2028-01-01'), event('"New"', '2027-01-01', '2027-02-01')]
const read = (period) => t.themeText(t.findThemeEvent(events, period))
assert.equal(read('2027-01'), 'New')
assert.equal(read('2026-12'), 'Alay')
assert.equal(read('2027'), 'Rooted')
assert.equal(read('2027-02'), '')
for (const period of ['2027-01', '2027']) assert.equal(t.themeText(t.themeFields(period, 'His "way"')), 'His "way"')
const described = event('June', '2026-06-01', '2026-07-01', '<b>Theme: Old</b><br>More')
assert.deepEqual(t.themeFields('2026-06', 'New', described), { summary: '"New"', description: '<b>Theme: New</b><br>More' })
assert.deepEqual(t.periodSpan('2026-12'), { start: '2026-12-01', end: '2027-01-01' })

// The Devotion Leader goes when they leave the lineup; a guest who was never on it stays.
const p = await vite.ssrLoadModule('/src/lib/parts.ts')
const team = ['Chan', 'Ron'].map((name) => ({ name, aliases: [name, `${name}ny`] }))
const on = (...names) => ({ slots: names.map((name) => ({ section: 'instrumentalists', label: 'Bass', name })), media: '' })
const before = { devotion: 'Chan', lineup: on('Chan') }
assert.equal(p.devotionAfter('Chan', before, on('Chan', 'Ron'), team), 'Chan')
assert.equal(p.devotionAfter('Chan', before, on('Ron'), team), '')
assert.equal(p.devotionAfter('Chan', before, on('Channy'), team), 'Chan')
assert.equal(p.devotionAfter('Chan', before, { slots: [], media: 'Ron and Chan' }, team), 'Chan')
assert.equal(p.devotionAfter('Ron', before, on('Chan'), team), '')
assert.equal(p.devotionAfter('Pam', { devotion: 'Pam', lineup: on('Chan') }, on('Ron'), team), 'Pam')
assert.equal(p.devotionAfter('', before, on('Ron'), team), '')

await vite.close()
console.log('calendar text: all checks passed')
