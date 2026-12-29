<script lang="ts">
  import Segmented from '$lib/components/Segmented.svelte'
  import MetricCard from './MetricCard.svelte'
  import { METRICS, RANGES, type MetricResults, type Range } from '$lib/analytics'

  /** The Analytics tab: the range filter over the hero, the stats and the bar cards. */
  let {
    results,
    range,
    onrange,
    problem
  }: { results: MetricResults; range: Range; onrange: (range: Range) => void; problem?: string } = $props()

  const hero = METRICS.filter((m) => m.kind === 'hero')
  const stats = METRICS.filter((m) => m.kind === 'stat')
  const bars = METRICS.filter((m) => m.kind === 'bars')
</script>

<div class="page wide">
  <div class="heading">
    <h1 class="sr-only">Analytics</h1>
    <Segmented options={RANGES} value={range} label="Range" onchange={onrange} />
  </div>

  {#if problem}<p class="error problem" role="alert">{problem}</p>{/if}

  <div class="dashboard">
    <div class="lead">
      {#each hero as metric (metric.key)}
        <MetricCard {metric} result={results[metric.key]} />
      {/each}
      <div class="stats">
        {#each stats as metric (metric.key)}
          <MetricCard {metric} result={results[metric.key]} />
        {/each}
      </div>
    </div>

    <div class="grid">
      {#each bars as metric (metric.key)}
        <MetricCard {metric} result={results[metric.key]} />
      {/each}
    </div>
  </div>
</div>

<style>
  .heading {
    max-width: 360px;
    margin-bottom: 24px;
  }

  .problem {
    margin-bottom: 16px;
  }

  .dashboard,
  .lead,
  .grid,
  .stats {
    display: grid;
    gap: 32px 40px;
  }

  /* Phones: the three stats in a row would crush the numbers. */
  .stats {
    grid-template-columns: repeat(2, 1fr);
    gap: 24px;
  }

  @media (min-width: 640px) {
    .stats {
      grid-template-columns: repeat(3, 1fr);
    }
  }

  /* PC: the hero beside a column of stats, then the bars two across. */
  @media (min-width: 900px) {
    .lead,
    .grid {
      grid-template-columns: repeat(2, 1fr);
    }

    .stats {
      align-content: start;
    }
  }
</style>
