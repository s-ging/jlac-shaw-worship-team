<script lang="ts">
  import { extractLineup } from '$lib/lineup'
  import { lineupNames, nameKey } from '$lib/parts'
  import type { WeekWithDetails } from '$lib/types'
  import Clipped from './Clipped.svelte'

  let { week } = $props<{
    week: WeekWithDetails
  }>()

  /** Only when they aren't on the lineup, where 📖 marks them. */
  const guestDevotion = $derived(
    week.devotion && !lineupNames(extractLineup(week.service_description)).some((n) => nameKey(n) === nameKey(week.devotion!)) ? week.devotion : ''
  )
</script>

<div class="info-section">
  <div class="info-row">
    <span class="info-label">Theme:</span>
    <span class="info-value"><Clipped text={week.theme || 'No theme set'} /></span>
  </div>
  <div class="info-row">
    <span class="info-label">🎵</span>
    {#if week.playlist_url}
      <a href={week.playlist_url} target="_blank" rel="noopener" class="playlist-link">
        YouTube Playlist Link
      </a>
    {:else}
      <span class="info-value">No playlist set</span>
    {/if}
  </div>
</div>
{#if guestDevotion}
  <div class="info-row">
    <span class="info-label">📖 Devotion Leader:</span>
    <span class="info-value">{guestDevotion}</span>
  </div>
{/if}
{#if week.notes}
  <div class="info-row top">
    <span class="info-label">📝</span>
    <span class="info-value notes">{week.notes}</span>
  </div>
{/if}

<hr class="divider" />

<style>
  .info-section {
    display: flex;
    flex-direction: row;
    gap: 4px;
    padding: 12px 0;
  }

  .info-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 0;
    flex: 1;
    min-width: 0;
  }

  .info-row.top {
    align-items: flex-start;
  }

  .notes {
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  .info-label {
    font-weight: 500;
    color: var(--color-text-secondary);
    font-size: 14px;
  }

  .info-value {
    min-width: 0;
    color: var(--color-text);
    font-size: 14px;
  }

  .playlist-link {
    color: var(--color-primary);
    text-decoration: underline;
    font-size: 14px;
  }

  .playlist-link:hover {
    color: var(--color-primary-hover);
  }

  .divider {
    border: none;
    border-top: 2px solid var(--color-border);
    margin: 12px 0;
    opacity: 0.5;
  }
</style>