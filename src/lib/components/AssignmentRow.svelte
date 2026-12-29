<script lang="ts">
  import type { Snippet } from 'svelte'

  /** One line of a lineup: the part, who has it, and their answer (`children`) when there is one. 📖 marks the Devotion Leader. */
  let { role, name, devotion = false, children }: { role: string; name: string; devotion?: boolean; children?: Snippet } = $props()
</script>

<div class="row">
  <span class="role">{role}</span>
  <span class="name">{name}{#if devotion}{' '}<span role="img" title="Devotion Leader" aria-label="Devotion Leader">📖</span>{/if}</span>
  {@render children?.()}
</div>

<style>
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 24px;
    align-items: center;
    gap: 8px;
    min-height: 36px;
    font-size: 15px;
  }

  .role {
    color: var(--color-text-secondary);
  }

  .name {
    font-weight: 500;
    overflow-wrap: anywhere;
  }
</style>
