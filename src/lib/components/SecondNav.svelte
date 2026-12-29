<script lang="ts">
  import type { Snippet } from 'svelte'

  /**
   * The bar that sits on top of BottomNav on phones, for the one thing you're
   * most likely to tap on this page: your RSVP, or Save while editing the
   * lineup. Only one should be docked at a time; the page decides which.
   *
   * On wider screens it stays where it's placed, or sticks to the bottom of
   * the viewport with `sticky`.
   */
  let {
    children,
    label,
    docked = true,
    sticky = false
  }: {
    children: Snippet
    label: string
    /** False renders it in place, even on phones, e.g. while another bar is docked. */
    docked?: boolean
    sticky?: boolean
  } = $props()

  // The page and its floating buttons make room for the bar, whatever its height.
  let height = $state(0)
  $effect(() => {
    if (!docked || !height) return
    const root = document.documentElement.style
    root.setProperty('--dock-height', `${height}px`)
    return () => root.removeProperty('--dock-height')
  })
</script>

<div bind:offsetHeight={height} class="second-nav" class:docked class:sticky role="group" aria-label={label}>
  {@render children()}
</div>

<style>
  .second-nav.sticky {
    position: sticky;
    bottom: var(--nav-height);
    z-index: 5;
    padding: 10px 0;
    background: var(--color-bg);
  }

  @media (max-width: 640px) {
    .second-nav.docked {
      position: fixed;
      left: 0;
      right: 0;
      bottom: var(--nav-height);
      z-index: 99;
      padding: 8px 12px;
      background: var(--color-surface);
      border-top: 1px solid var(--color-border);
      box-shadow: 0 -4px 12px var(--color-shadow);
    }
  }
</style>
