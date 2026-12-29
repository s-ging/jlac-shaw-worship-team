<script lang="ts">
  import { format, parseISO } from 'date-fns'
  import { extractLineup, labelKey, LINEUP_SECTIONS, missingParts, STANDARD_SLOTS, type Requirement } from '$lib/lineup'
  import { matchByNames, splitNames } from '$lib/parts'
  import type { RsvpPerson, RsvpRecord, WeekWithDetails } from '$lib/types'
  import Answer from './Answer.svelte'
  import Clipped from './Clipped.svelte'

  /**
   * The whole month on a PC: a column per Sunday, a row per part. Shows gaps
   * and repeats at a glance; opening a Sunday goes to its own view.
   */
  let { weeks, signedIn, onOpen }: { weeks: WeekWithDetails[]; signedIn: boolean; onOpen: (index: number) => void } = $props()

  /** The row that shows "Needed" for each thing a week can't be saved without. */
  const NEEDED_ROW: Record<Requirement, string> = {
    praiseleader: 'vocalists:praiseleader',
    secondvocal: 'vocalists:secondpraiseleader',
    drums: 'instrumentalists:drums',
    guitar: 'instrumentalists:lguitar',
    media: 'media'
  }

  const TITLES = { vocalists: '🎤 Vocalists', instrumentalists: '🎸 Instrumentalists', dancers: '💃 Dancers', media: '📹 Media' }

  const columns = $derived(
    weeks.map((week) => {
      const lineup = extractLineup(week.service_description)
      const cells = new Map<string, string[]>()
      for (const slot of lineup.slots) {
        if (!slot.name.trim()) continue
        const key = `${slot.section}:${labelKey(slot.label)}`
        cells.set(key, [...(cells.get(key) ?? []), slot.name.trim()])
      }
      cells.set('media', splitNames(lineup.media))
      const needed = new Set(week.google_event_id ? missingParts(lineup).map((m) => NEEDED_ROW[m.key]) : [])
      return { week, lineup, cells, needed }
    })
  )

  /** The usual parts, then any extra ones the month has, by section. Dancers only when there are some. */
  const groups = $derived.by(() => {
    const sections = LINEUP_SECTIONS.map((section) => {
      const rows = new Map(STANDARD_SLOTS.filter((s) => s.section === section && section !== 'dancers').map((s) => [`${section}:${labelKey(s.label)}`, s.label]))
      for (const { lineup } of columns) {
        for (const slot of lineup.slots) {
          const key = `${section}:${labelKey(slot.label)}`
          if (slot.section === section && slot.name.trim() && !rows.has(key)) rows.set(key, slot.label)
        }
      }
      return { title: TITLES[section], rows: [...rows] }
    })
    const media: [string, string][] = [['media', '📹 Media']]
    return [...sections, { title: TITLES.media, rows: media }].filter((g) => g.rows.length > 0)
  })

  // ---- Answers ----

  type Answers = { rsvps: Record<string, RsvpRecord>; people: Record<string, RsvpPerson> }
  let answers = $state<Record<string, Answers>>({})
  let failed = $state(false)

  $effect(() => {
    const dates = weeks.map((w) => w.service_date)
    answers = {}
    failed = false
    if (!signedIn) return
    let cancelled = false
    for (const date of dates) {
      fetch(`/api/weeks/${date}/rsvp`)
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((body: Answers) => {
          if (!cancelled) answers[date] = body
        })
        .catch(() => {
          if (!cancelled) failed = true
        })
    }
    return () => {
      cancelled = true
    }
  })

  function statusOf(date: string, name: string) {
    const week = answers[date]
    if (!week) return null
    const email = matchByNames(name, Object.keys(week.people), (e) => week.people[e].names)
    return email ? (week.rsvps[email]?.status ?? null) : null
  }
</script>

{#if failed}<p class="error" role="alert">Couldn't load who's coming. Reload to try again.</p>{/if}

<div class="scroll">
  <table style:--weeks={weeks.length}>
    <thead>
      <tr>
        <td></td>
        {#each columns as { week }, i (week.id)}
          <th scope="col">
            <button onclick={() => onOpen(i)} aria-label="Open {format(parseISO(week.service_date), 'EEEE, MMMM d')}">
              {format(parseISO(week.service_date), 'MMM d')}
            </button>
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">Theme</th>
        {#each columns as { week } (week.id)}<td class:unset={!week.theme}><Clipped text={week.theme || 'Not set'} /></td>{/each}
      </tr>
      <tr>
        <th scope="row">🎵 Playlist</th>
        {#each columns as { week } (week.id)}
          <td class:unset={!week.playlist_url}>
            {#if week.playlist_url}<a href={week.playlist_url} target="_blank" rel="noopener">YouTube</a>{:else}Not set{/if}
          </td>
        {/each}
      </tr>
      <tr>
        <th scope="row">📖 Devotion Leader</th>
        {#each columns as { week } (week.id)}
          <td class:unset={!week.devotion}>{#if week.devotion}{week.devotion}{:else}Not set{/if}</td>
        {/each}
      </tr>
    </tbody>
    {#each groups as { title, rows } (title)}
      <tbody>
        <tr><th scope="rowgroup" class="title" colspan={weeks.length + 1}>{title}</th></tr>
        {#each rows as [key, label] (key)}
          <tr>
            <th scope="row">{label}</th>
            {#each columns as { week, cells, needed } (week.id)}
              <td>
                {#each cells.get(key) ?? [] as name, i (i)}
                  <span class="person">{#if signedIn}<Answer status={statusOf(week.service_date, name)} />{/if}<span class="name">{name}</span></span>
                {:else}
                  {#if needed.has(key)}<span class="needed">Needed</span>{:else}<span class="unset">—</span>{/if}
                {/each}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    {/each}
  </table>
</div>

<style>
  .scroll {
    overflow-x: auto;
    padding-bottom: 16px;
  }

  table {
    width: 100%;
    min-width: calc(180px + var(--weeks) * 140px);
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 6px 0;
    font-size: 14px;
  }

  thead td {
    width: 200px;
  }

  th,
  td {
    padding: 9px 8px;
    text-align: left;
    vertical-align: top;
    overflow-wrap: anywhere;
    border-bottom: 1px solid var(--color-border-soft);
  }

  thead th,
  thead td {
    padding: 0 0 6px;
    border: none;
  }

  tbody th {
    font-weight: 400;
    color: var(--color-text-secondary);
  }

  /* Same as the week's own section headings. */
  tbody .title {
    padding: 24px 0 6px;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-text);
    border-bottom: 1px solid var(--color-border);
  }

  /* Same as the week list's boxes. */
  thead button {
    width: 100%;
    min-height: 44px;
    padding: 12px 16px;
    text-align: left;
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text);
    background: var(--color-surface);
    border: 2px solid var(--color-border);
    border-radius: var(--radius);
  }

  thead button:hover {
    border-color: var(--color-text-muted);
    background: var(--color-bg-hover);
  }

  .person {
    display: flex;
    gap: 8px;
  }

  .name {
    font-weight: 600;
  }

  .unset {
    color: var(--color-text-muted);
  }

  .needed {
    font-weight: 600;
    color: var(--color-warning);
  }

  a {
    color: var(--color-primary);
  }

  .error {
    margin-bottom: 12px;
    font-size: 14px;
    color: var(--color-danger);
  }
</style>
