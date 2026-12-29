<script lang="ts">
  import { onMount } from 'svelte'
  import { format, parseISO } from 'date-fns'
  import type { WelcomeCandidate } from '$lib/types'

  /**
   * The team send: one button that emails everyone who hasn't had their sign-in
   * yet. Asks once in place before sending, then says how it went. People
   * already emailed are skipped, so it can't email anyone twice.
   */

  let people = $state<WelcomeCandidate[]>([])
  let ready = $state(false)
  let loaded = $state(false)
  let loadError = $state('')
  let confirming = $state(false)
  let sending = $state(false)
  let result = $state<{ ok: boolean; text: string } | null>(null)
  let showWho = $state(false)

  const due = $derived(people.filter((p) => !p.welcomedAt))
  const withPassword = $derived(due.filter((p) => p.withPassword).length)
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

  async function load() {
    try {
      const res = await fetch('/api/admin/welcome')
      if (!res.ok) throw new Error()
      const body = (await res.json()) as { people: WelcomeCandidate[]; ready: boolean }
      people = body.people
      ready = body.ready
    } catch {
      loadError = "Couldn't check who has been emailed. Reload to try again."
    }
    loaded = true
  }

  async function send() {
    sending = true
    result = null
    try {
      const res = await fetch('/api/admin/welcome', { method: 'POST' })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        result = { ok: false, text: body?.message ?? 'Could not send. Please try again.' }
      } else {
        const { sent, failed } = body as { sent: string[]; failed: string[] }
        result = failed.length
          ? { ok: false, text: `Sent ${plural(sent.length, 'email')}. These didn't go out: ${failed.join(', ')}. Press again to retry them.` }
          : { ok: true, text: `Sent ${plural(sent.length, 'email')}.` }
      }
    } catch {
      result = { ok: false, text: 'Network error. Nobody new was marked as emailed; press again to retry.' }
    }
    sending = false
    confirming = false
    await load()
  }

  onMount(load)
</script>

<!-- Nothing to send and nothing to report means nothing to show. -->
{#if loaded && (due.length > 0 || loadError || result)}
<section>
  <div class="row">
    {#if loadError}
      <p>{loadError}</p>
    {:else if due.length > 0}
      <p>
        {plural(due.length, 'person', 'people')} {due.length === 1 ? "hasn't" : "haven't"} been emailed their sign-in.
        {#if !ready}Email isn't set up yet.{/if}
      </p>
      {#if ready && !confirming}
        <button class="btn" onclick={() => ((confirming = true), (result = null))}>Email {plural(due.length, 'person', 'people')}</button>
      {/if}
    {/if}
  </div>

  {#if confirming}
    <div class="confirm">
      <p>
        Send to {plural(due.length, 'person', 'people')}?
        {#if withPassword === due.length}
          Each gets the link, their email and the starting password.
        {:else}
          {withPassword} get the starting password; {due.length - withPassword} already chose their own and get just the link.
        {/if}
      </p>
      <div class="actions">
        <button class="btn" onclick={() => (confirming = false)} disabled={sending}>Cancel</button>
        <button class="btn primary" onclick={send} disabled={sending}>
          {sending ? 'Sending…' : `Send ${plural(due.length, 'email')}`}
        </button>
      </div>
    </div>
  {/if}

  {#if result}
    <p class={result.ok ? 'ok' : 'error'} role="status">{result.text}</p>
  {/if}

  {#if due.length > 0}
    <button class="link" onclick={() => (showWho = !showWho)} aria-expanded={showWho}>
      {showWho ? 'Hide names' : 'Show names'}
    </button>
    {#if showWho}
      <ul class="who">
        {#each people as p (p.email)}
          <li>
            <span class="name">{p.name}</span>
            <span class="tag">
              {#if p.welcomedAt}
                Emailed {format(parseISO(p.welcomedAt), 'MMM d')}
              {:else if p.withPassword}
                Will get starting password
              {:else}
                Will get link only
              {/if}
            </span>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</section>
{/if}

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 24px;
    font-size: 15px;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
  }

  .confirm {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }

  .link {
    align-self: flex-start;
    min-height: 44px;
    padding: 0;
    font-size: 15px;
    color: var(--color-primary);
    background: none;
    border: none;
  }

  .who {
    list-style: none;
    columns: 2 240px;
    column-gap: 24px;
  }

  .who li {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 0;
    break-inside: avoid;
  }

  .tag {
    font-size: 13px;
    color: var(--color-text-secondary);
    white-space: nowrap;
  }
</style>
