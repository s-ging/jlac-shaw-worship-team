<script lang="ts">
  import { format, parseISO } from 'date-fns'
  import { DISPLAY_TIMEZONE } from '$lib/config'
  import type { LogEntry } from '$lib/types'

  let { data } = $props()

  const dayFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: DISPLAY_TIMEZONE,
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  })
  const timeFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: DISPLAY_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit'
  })

  /**
   * Stored summaries carry ISO dates, whole links, and "Theme" for the event
   * title, which the app calls what to wear. Reworded here so old entries read
   * the same as new ones.
   */
  const readable = (summary: string) =>
    summary
      .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (iso) => format(parseISO(iso), 'EEE, MMM d'))
      .replace(/https?:\/\/[^\s;]+/g, 'a YouTube link')
      .replace(/([:;] )Theme /g, '$1What to wear ')
      .replace(/ \(empty\) → (?!\(empty\))/g, ' set to ')
      .replace(/ → \(empty\)/g, ' cleared')

  /** Entries arrive newest first; group consecutive ones by day. */
  const days = $derived.by(() => {
    const groups: { day: string; entries: LogEntry[] }[] = []
    for (const entry of data.entries) {
      const day = dayFormat.format(new Date(entry.at))
      const last = groups.at(-1)
      if (last?.day === day) last.entries.push(entry)
      else groups.push({ day, entries: [entry] })
    }
    return groups
  })
</script>

<svelte:head><title>Log · Praise Team Scheduler</title></svelte:head>

<div class="page">
  <h1 class:sr-only={data.user?.roles.isSuperAdmin}>Log</h1>
  {#if days.length === 0}
    <p class="empty">Nothing has changed yet</p>
  {/if}

  {#each days as group (group.day)}
    <section>
      <h2>{group.day}</h2>
      <ul>
        {#each group.entries as entry (entry.id)}
          <li>
            <span class="time">{timeFormat.format(new Date(entry.at))}</span>
            <span class="text"><strong>{entry.actorName}</strong> {readable(entry.summary)}</span>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .empty {
    font-size: 15px;
    color: var(--color-text-secondary);
  }

  section + section {
    margin-top: 24px;
  }

  ul {
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 72px 1fr;
    gap: 8px;
    padding: 6px 0;
    font-size: 15px;
    line-height: 1.4;
  }

  .time {
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  .text {
    overflow-wrap: anywhere;
  }

  strong {
    font-weight: 600;
  }
</style>
