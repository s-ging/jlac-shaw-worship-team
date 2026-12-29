<script lang="ts">
  import type { InviteState } from '$lib/server/invites'

  /**
   * Saving a lineup invites people by itself. Leaders see this only when
   * someone was missed: a week filled in before invites were on or edited in
   * Google Calendar, a failed send, or a name with no account.
   */
  let { eventId, description }: { eventId: string; description: string } = $props()

  let invites = $state<InviteState | null>(null)
  let sending = $state(false)
  let error = $state<string | null>(null)

  const url = $derived(`/api/events/${encodeURIComponent(eventId)}/invite`)

  // Again after a save too: the lineup may no longer match who was invited.
  $effect(() => {
    void description
    let cancelled = false
    invites = null
    error = null
    fetch(url)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body) => {
        if (!cancelled) invites = body
      })
      .catch(() => {
        if (!cancelled) error = "Couldn't check the Google Calendar invites. Reload to try again."
      })
    return () => {
      cancelled = true
    }
  })

  const stale = $derived(Boolean(invites && (invites.add.length > 0 || invites.remove.length > 0)))

  async function send() {
    if (sending) return
    sending = true
    error = null
    try {
      const res = await fetch(url, { method: 'POST' })
      const body = await res.json().catch(() => null)
      if (res.ok) invites = body
      else error = body?.message ?? "Couldn't send the invites. Try again."
    } catch {
      error = 'Network error. Check your connection and try again.'
    } finally {
      sending = false
    }
  }
</script>

{#if invites?.enabled && (stale || invites.unknown.length > 0)}
  <section aria-label="Google Calendar invites">
    {#if stale}
      {#if invites.add.length > 0}<p>Not invited yet: {invites.add.join(', ')}</p>{/if}
      {#if invites.remove.length > 0}<p>Still invited: {invites.remove.join(', ')}</p>{/if}
      <button class="invite" onclick={send} disabled={sending}>{sending ? 'Sending…' : 'Update Google Calendar invites'}</button>
    {/if}
    {#if invites.unknown.length > 0}<p>No account to invite: {invites.unknown.join(', ')}</p>{/if}
  </section>
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  .invite {
    width: 100%;
    min-height: 44px;
    font-size: 15px;
    font-weight: 600;
    color: var(--color-primary);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
  }

  .invite:disabled {
    opacity: 0.55;
  }

  .error {
    margin-bottom: 20px;
    font-size: 14px;
    color: var(--color-danger);
  }

  section {
    display: grid;
    gap: 8px;
    margin-bottom: 20px;
    font-size: 13px;
    color: var(--color-text-secondary);
  }
</style>
