<script lang="ts">
  import AssignmentRow from './AssignmentRow.svelte'
  import type { WeekWithDetails } from '$lib/types'
  import { getRoleLabel } from '$lib/group-assignments'
  import { labelText } from '$lib/lineup'

  /** The lineup of a week that has no service event with one: whatever that date's other events list. */
  let { week }: { week: WeekWithDetails } = $props()

  const VOCAL_SLOTS = ['Lead Vocal', 'Sub-Lead Vocal', 'Secondary Vocal']

  // The team's order: vocalists, instrumentalists, then media.
  const groups = $derived([
    week.assignments
      .filter((a) => VOCAL_SLOTS.includes(a.instrument_slot))
      .sort((a, b) => VOCAL_SLOTS.indexOf(a.instrument_slot) - VOCAL_SLOTS.indexOf(b.instrument_slot)),
    week.assignments.filter((a) => !VOCAL_SLOTS.includes(a.instrument_slot) && a.instrument_slot !== 'Media'),
    week.assignments.filter((a) => a.instrument_slot === 'Media')
  ])
</script>

{#if week.assignments.length === 0}
  <p>Lineup not set yet</p>
{/if}
{#each groups as group, i (i)}
  {#if group.length}
    <div class="group">
      {#each group as a, j (j)}
        <AssignmentRow role={labelText(getRoleLabel(a.instrument_slot))} name={a.profile.nickname} />
      {/each}
    </div>
  {/if}
{/each}

<style>
  .group {
    margin-bottom: 16px;
  }

  p {
    font-size: 15px;
    color: var(--color-text-secondary);
  }
</style>
