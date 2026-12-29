<script lang="ts">
  import { isSunday, nextSunday } from 'date-fns'
  import ThemeField from '$lib/components/ThemeField.svelte'
  import { fetchMonthEvents } from '$lib/google-calendar'
  import { findThemeEvent, themeText } from '$lib/theme-events'

  // The coming Sunday's year, so in the last days of December it's already the new one.
  const today = new Date()
  let year = $state((isSunday(today) ? today : nextSunday(today)).getFullYear())
  let theme = $state<string | null>(null)
  let failed = $state(false)
  let saved = $state(false)

  $effect(() => {
    const asked = year
    theme = null
    failed = saved = false
    // A year theme runs through every month, so any one month finds it.
    fetchMonthEvents(asked, 7)
      .then((events) => {
        if (asked === year) theme = themeText(findThemeEvent(events, String(asked)))
      })
      .catch(() => {
        if (asked === year) failed = true
      })
  })
</script>

<svelte:head><title>Year theme · Praise Team Scheduler</title></svelte:head>

<div class="page">
  <div class="year">
    <button onclick={() => year--} aria-label="Previous year">‹</button>
    <h1>{year}</h1>
    <button onclick={() => year++} aria-label="Next year">›</button>
  </div>
  {#if failed}
    <p role="alert">Failed to load the theme. Please try again.</p>
  {:else if theme === null}
    <p>Loading…</p>
  {:else}
    <ThemeField
      period={String(year)}
      label="{year} theme"
      {theme}
      onSaved={(after) => {
        theme = after
        saved = true
      }}
    />
    <p role="status">{saved ? 'Saved to Google Calendar' : ''}</p>
  {/if}
</div>

<style>
  .page {
    max-width: 480px;
    margin: 0 auto;
    padding: 16px 12px;
  }

  .year {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 0 16px;
  }

  h1 {
    font-size: 18px;
    font-weight: 400;
    color: var(--color-text-secondary);
  }

  button {
    min-width: 44px;
    min-height: 44px;
    font-size: 24px;
    color: var(--color-text-secondary);
    background: none;
    border: none;
  }

  p {
    font-size: 14px;
    text-align: center;
    color: var(--color-text-secondary);
  }
</style>
