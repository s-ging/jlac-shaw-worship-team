<script lang="ts">
  import { format, parseISO } from 'date-fns'
  import { extractLineup, labelKey, labelText, LINEUP_SECTIONS, missingParts, STANDARD_SLOTS, type Requirement } from '$lib/lineup'
  import { matchByNames, splitNames } from '$lib/parts'
  import type { RsvpPerson, RsvpRecord, WeekWithDetails } from '$lib/types'
  import Answer from './Answer.svelte'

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
      const rows = new Map(STANDARD_SLOTS.filter((s) => s.section === section && section !== 'dancers').map((s) => [`${section}:${labelKey(s.label)}`, labelText(s.label)]))
      for (const { lineup } of columns) {
        for (const slot of lineup.slots) {
          const key = `${section}:${labelKey(slot.label)}`
          if (slot.section === section && slot.name.trim() && !rows.has(key)) rows.set(key, labelText(slot.label))
        }
      }
      return [...rows]
    })
    return [...sections, [['media', 'Media']] as [string, string][]].filter((rows) => rows.length > 0)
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
              {format(parseISO(week.service_date), 'EEE, MMM d')}
            </button>
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">What to wear</th>
        {#each columns as { week } (week.id)}<td class:unset={!week.theme}>{week.theme || 'Not set yet'}</td>{/each}
      </tr>
      <tr>
        <th scope="row">Songs</th>
        {#each columns as { week } (week.id)}
          <td class:unset={!week.playlist_url}>
            {#if week.playlist_url}<a href={week.playlist_url} target="_blank" rel="noopener">Playlist</a>{:else}Not added yet{/if}
          </td>
        {/each}
      </tr>
      <tr>
        <th scope="row">Devotion Leader</th>
        {#each columns as { week } (week.id)}
          <td class:unset={!week.devotion}>{#if week.devotion}{week.devotion} <span aria-hidden="true">📖</span>{:else}Not set yet{/if}</td>
        {/each}
      </tr>
    </tbody>
    {#each groups as rows, g (g)}
      <tbody>
        {#each rows as [key, label] (key)}
          <tr>
            <th scope="row">{label}</th>
            {#each columns as { week, cells, needed } (week.id)}
              <td>
                {#each cells.get(key) ?? [] as name, i (i)}
                  <span class="person"><span class="name">{name}</span>{#if signedIn}<Answer status={statusOf(week.service_date, name)} />{/if}</span>
                {:else}
                  {#if needed.has(key)}<span class="needed">Needed</span>{:else}<span class="sr-only">Nobody</span>{/if}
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
  }

  table {
    width: 100%;
    min-width: calc(160px + var(--weeks) * 140px);
    table-layout: fixed;
    border-collapse: collapse;
    font-size: 15px;
  }

  thead td {
    width: 180px;
  }

  th,
  td {
    padding: 8px 16px 8px 0;
    text-align: left;
    vertical-align: top;
    overflow-wrap: anywhere;
  }

  thead {
    border-bottom: 1px solid var(--color-border);
  }

  thead th {
    padding: 0 16px 0 0;
  }

  tbody th {
    font-weight: 400;
    color: var(--color-text-secondary);
  }

  tbody + tbody::before {
    content: '';
    display: block;
    height: 16px;
  }

  thead button {
    min-height: 44px;
    margin-left: -8px;
    padding: 0 8px;
    font-size: 15px;
    font-weight: 600;
    color: var(--color-primary);
    background: none;
    border: none;
    border-radius: var(--radius);
  }

  thead button:hover {
    background: var(--color-bg-hover);
  }

  .person {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    max-width: 132px;
  }

  .name {
    font-weight: 500;
  }

  .unset {
    color: var(--color-text-secondary);
  }

  .needed {
    font-weight: 600;
    color: var(--color-warning);
  }

  a {
    color: var(--color-primary);
  }
</style>
