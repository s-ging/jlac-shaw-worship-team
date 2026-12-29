<script lang="ts">
  import { format, parseISO } from 'date-fns'
  import { extractLineup } from '$lib/lineup'
  import { lineupNames, nameKey } from '$lib/parts'
  import type { WeekWithDetails } from '$lib/types'
  import Icon from './Icon.svelte'

  /** The selected Sunday: its date and actions, what to wear, the playlist and any notes. */
  let { week, onEdit, editing = false }: { week: WeekWithDetails; onEdit?: () => void; editing?: boolean } = $props()

  /** Only when they aren't on the lineup, where 📖 marks them. */
  const guestDevotion = $derived(
    week.devotion && !lineupNames(extractLineup(week.service_description)).some((n) => nameKey(n) === nameKey(week.devotion!)) ? week.devotion : ''
  )

  let copied = $state(false)
  let copyFailed = $state(false)

  async function share() {
    const url = `${location.origin}/${week.service_date}`
    copyFailed = false
    if (navigator.share) {
      // Rejects when they close the share sheet, which is not a failure.
      await navigator.share({ url }).catch(() => {})
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      copied = true
      setTimeout(() => (copied = false), 2000)
    } catch {
      copyFailed = true
    }
  }
</script>

<header>
  <h2>{format(parseISO(week.service_date), 'EEEE, MMM d')}</h2>
  {#if !editing}
    <div class="actions">
      <button onclick={share}><Icon name="link" /> <span aria-live="polite">{copied ? 'Copied' : 'Share'}</span></button>
      {#if onEdit}<button onclick={onEdit}>Edit week</button>{/if}
    </div>
  {/if}
</header>

{#if copyFailed}<p class="failed" role="alert">Couldn't copy. Copy the address from your browser instead.</p>{/if}

{#if !editing}
  <dl>
    <dt>What to wear</dt>
    <dd>{week.theme || 'Not set yet'}</dd>
    <dt>Songs</dt>
    <dd>
      {#if week.playlist_url}
        <a href={week.playlist_url} target="_blank" rel="noopener">YouTube playlist</a>
      {:else}
        Not added yet
      {/if}
    </dd>
    {#if guestDevotion}
      <dt>Devotion Leader</dt>
      <dd>{guestDevotion} <span aria-hidden="true">📖</span></dd>
    {/if}
    {#if week.notes}
      <dt>Notes</dt>
      <dd class="notes">{week.notes}</dd>
    {/if}
  </dl>
{/if}

<style>
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 8px;
  }

  h2 {
    font-size: 20px;
    font-weight: 600;
  }

  .actions {
    display: flex;
    margin: 0 -8px 0 auto;
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 8px;
    font-size: 15px;
    font-weight: 500;
    color: var(--color-primary);
    background: none;
    border: none;
    border-radius: var(--radius);
  }

  button:hover {
    background: var(--color-bg-hover);
  }

  /* Holds "Share" and "Copied" at one width, so the row doesn't move. */
  button span {
    min-width: 3.3em;
    text-align: left;
  }

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 4px 16px;
    margin: 8px 0 24px;
    font-size: 15px;
  }

  dt {
    color: var(--color-text-secondary);
  }

  .notes {
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  a {
    color: var(--color-primary);
  }

  .failed {
    font-size: 13px;
    color: var(--color-danger);
  }
</style>
