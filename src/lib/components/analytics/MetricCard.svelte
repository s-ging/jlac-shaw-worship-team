<script lang="ts">
  import InfoTip from '$lib/components/InfoTip.svelte'
  import type { Metric, MetricResult } from '$lib/analytics'

  /**
   * One dashboard card. What it shows follows `metric.kind`: the hero's big
   * number over one bar per Sunday, a stat's number, or a ranked bar list.
   * Without a result it says so, and never draws placeholder numbers.
   */
  let { metric, result }: { metric: Metric; result?: MetricResult } = $props()

  const rows = $derived(result?.rows ?? [])
  const max = $derived(result?.max ?? Math.max(0, ...rows.map((r) => r.value)))
  // Long lists start short; groups are kept whole, since a part cut in half misreads.
  const SHORT = 8
  let all = $state(false)
  const collapses = $derived(rows.length > SHORT + 2 && !rows.some((r) => r.group))
  const shownRows = $derived(collapses && !all ? rows.slice(0, SHORT) : rows)
  const showsBars = $derived(metric.kind !== 'stat')
</script>

<section class={metric.kind}>
  <header>
    <h2>{metric.title}</h2>
    <InfoTip label="About {metric.title}">
      <p>{metric.question}</p>
      <p class="source">From: {metric.source}</p>
    </InfoTip>
  </header>

  {#if metric.kind !== 'bars'}
    {#if result?.value}<p class="value">{result.value}</p>{/if}
    <p class="caption">{result?.caption ?? 'Not measured yet'}</p>
  {/if}

  {#if showsBars}
    {#if rows.length}
      <ul class="bars">
        {#each shownRows as row, i (i)}
          {#if row.group && row.group !== rows[i - 1]?.group}
            <li class="group">{row.group}</li>
          {/if}
          <li>
            <span class="label">{row.label}</span>
            <span class="track">
              <span class="bar" style:width="{max ? Math.min(row.value / max, 1) * 100 : 0}%"></span>
            </span>
            <span class="num">{row.display}</span>
          </li>
        {/each}
      </ul>
      {#if collapses}
        <button class="more" onclick={() => (all = !all)} aria-expanded={all}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>
      {/if}
    {:else if metric.kind === 'bars'}
      <p class="caption">{result?.caption ?? 'Not measured yet'}</p>
    {/if}
  {/if}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  header {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 32px;
  }

  h2 {
    font-size: 15px;
    font-weight: 600;
  }

  .value {
    font-size: 20px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  /* The one number the page leads with. */
  .hero .value {
    font-size: 40px;
    line-height: 1.2;
  }

  .hero .caption {
    margin-bottom: 8px;
  }

  .caption {
    font-size: 13px;
    color: var(--color-text-secondary);
  }

  /* Inside the ⓘ bubble. */
  .source {
    margin-top: 6px;
    color: var(--color-text-secondary);
  }

  .bars {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 8px;
  }

  li {
    display: grid;
    grid-template-columns: 96px 1fr 88px;
    align-items: center;
    gap: 12px;
    font-size: 15px;
  }

  li.group {
    display: block;
    margin-top: 8px;
    font-size: 13px;
    color: var(--color-text-secondary);
  }

  li.group:first-child {
    margin-top: 0;
  }

  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .track {
    height: 8px;
  }

  .bar {
    display: block;
    height: 100%;
    background: var(--color-primary);
  }

  .num {
    font-size: 13px;
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: var(--color-text-secondary);
  }

  .more {
    align-self: flex-start;
    min-height: 44px;
    padding: 0;
    font-size: 15px;
    color: var(--color-primary);
    background: none;
    border: none;
  }
</style>
