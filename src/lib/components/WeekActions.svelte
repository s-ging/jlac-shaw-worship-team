<script lang="ts">
  import type { WeekWithDetails } from '$lib/types'

  /** Share, and Edit for leaders: floating by the thumb, just above BottomNav and any docked bar. */
  let { week, onEdit }: { week: WeekWithDetails; onEdit?: () => void } = $props()

  let shared = $state('')

  async function share() {
    const url = `${location.origin}/${week.service_date}`
    // Rejects when they close the share sheet, which is not a failure.
    if (navigator.share) return void navigator.share({ url }).catch(() => {})
    try {
      await navigator.clipboard.writeText(url)
      shared = 'Link copied'
    } catch {
      shared = "Couldn't copy. Copy the address from your browser instead."
    }
    setTimeout(() => (shared = ''), 3000)
  }
</script>

<div class="week-actions">
  <span class="toast" role="status">{shared}</span>
  {#if onEdit}<button onclick={onEdit} aria-label="Edit week" title="Edit week">✏️</button>{/if}
  <button onclick={share} aria-label="Share this week" title="Share this week">🔗</button>
</div>

<style>
  .week-actions {
    position: fixed;
    right: 16px;
    bottom: calc(var(--nav-height) + 16px);
    z-index: 98;
    display: flex;
    align-items: center;
    gap: 10px;
    /* Only the buttons take taps, not the gaps between them. */
    pointer-events: none;
  }

  button {
    width: 52px;
    height: 52px;
    font-size: 20px;
    background: var(--color-surface);
    border: 2px solid var(--color-primary);
    border-radius: 50%;
    box-shadow: 0 4px 12px var(--color-shadow);
    pointer-events: auto;
    touch-action: manipulation;
  }

  button:hover {
    background: var(--color-bg-active);
  }

  .toast:not(:empty) {
    max-width: 220px;
    padding: 8px 12px;
    font-size: 13px;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
  }

  /* Phones dock the RSVP bar above the nav, so sit above that too. */
  @media (max-width: 640px) {
    .week-actions {
      bottom: calc(var(--nav-height) + var(--dock-height, 0px) + 12px);
    }
  }
</style>
