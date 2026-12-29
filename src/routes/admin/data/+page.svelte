<script lang="ts">
  import { NAMESPACE_INFO } from '$lib/kv-namespaces'

  let { data } = $props()
</script>

<svelte:head><title>Data · Praise Team Scheduler</title></svelte:head>

<div class="page">
  <a class="back" href="/admin">← People</a>
  <h1>Data</h1>
  <p class="hint">Edits here skip the checks on the People page.</p>

  <ul class="tables">
    {#each data.namespaces as table (table.ns)}
      {@const info = NAMESPACE_INFO[table.ns]}
      <li>
        <a class="card" href="/admin/data/{table.ns}">
          <span class="who">
            <span class="name">{info.label}</span>
            <code class="sub">{info.hint}</code>
          </span>
          <span class="count">{table.count}{table.more ? '+' : ''}</span>
        </a>
      </li>
    {/each}
  </ul>
</div>

<style>
  .back {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-size: 15px;
    color: var(--color-primary);
    text-decoration: none;
  }

  .hint {
    font-size: 13px;
    color: var(--color-text-secondary);
    margin: 4px 0 16px;
  }

  .tables {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .card {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 60px;
    border-bottom: 1px solid var(--color-border-soft);
    padding: 8px 0;
    color: inherit;
    text-decoration: none;
  }

  .who {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .name {
    font-weight: 600;
    font-size: 15px;
  }

  .sub {
    font-size: 13px;
    color: var(--color-text-secondary);
    overflow-wrap: anywhere;
  }

  .count {
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
</style>
