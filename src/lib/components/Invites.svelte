<script lang="ts">
  import type { InviteState } from '$lib/server/invites'

  /**
   * Google Calendar invites for the week, for leaders. Google emails people
   * when this button is pressed and at no other time. Hidden until invites
   * are set up.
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
  const people = (n: number) => (n === 1 ? '1 person' : `${n} people`)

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

{#if invites?.enabled && (stale || invites.sent || invites.unknown.length > 0)}
  <section aria-label="Google Calendar invites">
    {#if stale}
      <button class="btn" onclick={send} disabled={sending}>
        {sending ? 'Sending…' : invites.sent ? 'Update Google Calendar invites' : `Invite ${people(invites.add.length)} in Google Calendar`}
      </button>
      {#if invites.sent}
        {#if invites.add.length > 0}<p>Not invited yet: {invites.add.join(', ')}</p>{/if}
        {#if invites.remove.length > 0}<p>No longer on the lineup: {invites.remove.join(', ')}</p>{/if}
      {/if}
    {:else if invites.sent}
      <p role="status">Everyone with an account is invited in Google Calendar</p>
    {/if}
    {#if invites.unknown.length > 0}<p>No account to invite: {invites.unknown.join(', ')}</p>{/if}
  </section>
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  section {
    display: grid;
    gap: 8px;
    justify-items: start;
    margin-top: 8px;
    font-size: 13px;
    color: var(--color-text-secondary);
  }
</style>
