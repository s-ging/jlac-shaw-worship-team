<script lang="ts">
  import { format, parseISO } from 'date-fns'
  import type { WeekWithDetails } from '$lib/types'

  /** The month's Sundays side by side, each with who leads it. */
  let { weeks, selectedIndex, onSelect } = $props<{
    weeks: WeekWithDetails[]
    selectedIndex: number
    onSelect: (index: number) => void
  }>()

  const leaderOf = (week: WeekWithDetails) =>
    week.assignments.find((a) => a.instrument_slot === 'Lead Vocal')?.profile?.nickname ?? ''
</script>

<div class="weeks">
  {#each weeks as week, index (week.id)}
    <button
      class:active={index === selectedIndex}
      aria-pressed={index === selectedIndex}
      aria-label="{format(parseISO(week.service_date), 'EEEE, MMMM d')}{leaderOf(week) ? `, led by ${leaderOf(week)}` : ''}"
      onclick={() => onSelect(index)}
    >
      <span class="day">{format(parseISO(week.service_date), 'd')}</span>
      <span class="leader">{leaderOf(week)}</span>
    </button>
  {/each}
</div>

<style>
  .weeks {
    display: flex;
    gap: 4px;
    margin-bottom: 24px;
  }

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    /* A month has at most five Sundays; fewer keep the same size. */
    flex: 0 1 20%;
    min-width: 0;
    min-height: 56px;
    padding: 6px 2px;
    background: none;
    border: none;
    border-radius: var(--radius);
    color: var(--color-text);
    touch-action: manipulation;
  }

  button:hover {
    background: var(--color-bg-hover);
  }

  button.active {
    background: var(--color-bg-active);
  }

  .day {
    font-size: 15px;
    font-weight: 600;
  }

  .leader {
    max-width: 100%;
    min-height: 18px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    color: var(--color-text-secondary);
  }
</style>
