<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation'
  import { bell } from '$lib/bell.svelte'
  import Segmented from '$lib/components/Segmented.svelte'
  import { tierOf, TIER_LABELS } from '$lib/roles'
  import { getThemePref, setThemePref, THEME_OPTIONS, type ThemePref } from '$lib/theme'
  import { onMount } from 'svelte'

  let { data } = $props()

  // Signed in is guaranteed by +page.server.ts.
  const user = $derived(data.user!)
  const mustChange = $derived(Boolean(data.user?.mustChangePassword))

  // svelte-ignore state_referenced_locally
  let nickname = $state(data.user?.nickname ?? '')
  let savingNickname = $state(false)
  let nicknameMessage = $state<{ ok: boolean; text: string } | null>(null)

  // svelte-ignore state_referenced_locally
  let emailAssignments = $state(data.user?.emailAssignments !== false)
  let savingEmail = $state(false)
  let emailMessage = $state<{ ok: boolean; text: string } | null>(null)

  async function saveEmailSetting() {
    savingEmail = true
    emailMessage = null
    const failure = await patchMe({ emailAssignments })
    savingEmail = false
    if (failure) {
      emailAssignments = !emailAssignments
      emailMessage = { ok: false, text: failure }
    } else {
      await invalidateAll()
    }
  }

  // Read after mount: the saved theme is in this browser, not on the server.
  let theme = $state<ThemePref>('system')
  onMount(() => (theme = getThemePref()))

  function chooseTheme(pref: ThemePref) {
    theme = pref
    setThemePref(pref)
  }

  let signingOut = $state(false)

  async function signOut() {
    signingOut = true
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      // The service worker keeps signed-in pages for offline use; they're not the next person's.
      if ('caches' in window) await caches.delete('pages').catch(() => {})
      bell.unread = 0
      // Leave first: this page needs a user.
      await goto('/', { invalidateAll: true })
    } finally {
      signingOut = false
    }
  }

  let currentPassword = $state('')
  let newPassword = $state('')
  let confirmPassword = $state('')
  let savingPassword = $state(false)
  let passwordMessage = $state<{ ok: boolean; text: string } | null>(null)

  async function patchMe(payload: Record<string, unknown>): Promise<string | null> {
    try {
      const res = await fetch('/api/me', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      })
      if (res.ok) return null
      const body = await res.json().catch(() => null)
      return body?.message ?? 'Could not save. Please try again.'
    } catch {
      return 'Network error. Check your connection and try again.'
    }
  }

  async function saveNickname(e: SubmitEvent) {
    e.preventDefault()
    savingNickname = true
    nicknameMessage = null
    const failure = await patchMe({ nickname })
    savingNickname = false
    nicknameMessage = failure ? { ok: false, text: failure } : { ok: true, text: 'Saved.' }
    if (!failure) await invalidateAll()
  }

  async function savePassword(e: SubmitEvent) {
    e.preventDefault()
    passwordMessage = null
    if (newPassword !== confirmPassword) {
      passwordMessage = { ok: false, text: "The new passwords don't match." }
      return
    }

    savingPassword = true
    const failure = await patchMe({ currentPassword, newPassword })
    savingPassword = false

    if (failure) {
      passwordMessage = { ok: false, text: failure }
      return
    }

    const wasFirstSignIn = mustChange
    currentPassword = newPassword = confirmPassword = ''
    passwordMessage = { ok: true, text: 'Password changed.' }
    await invalidateAll()
    if (wasFirstSignIn) await goto('/')
  }
</script>

<svelte:head><title>Me · Praise Team Scheduler</title></svelte:head>

{#snippet passwordForm()}
  <form onsubmit={savePassword}>
    <label>
      Current password
      <input type="password" bind:value={currentPassword} autocomplete="current-password" required disabled={savingPassword} />
    </label>
    <label>
      New password (at least 8 characters)
      <input type="password" bind:value={newPassword} autocomplete="new-password" minlength="8" required disabled={savingPassword} />
    </label>
    <label>
      New password again
      <input type="password" bind:value={confirmPassword} autocomplete="new-password" required disabled={savingPassword} />
    </label>

    {#if passwordMessage}
      <p class={passwordMessage.ok ? 'ok' : 'error'} role="alert">{passwordMessage.text}</p>
    {/if}

    <button class="btn primary" type="submit" disabled={savingPassword}>{savingPassword ? 'Saving…' : 'Save password'}</button>
  </form>
{/snippet}

<div class="page">
  {#if mustChange}
    <h1>Choose your password</h1>
    <p class="intro">This replaces the starting password you were given.</p>
    {@render passwordForm()}
  {:else}
    <h1>{user.name}</h1>
    <dl>
      <dt>Email</dt>
      <dd>{user.email}</dd>
      <dt>Access</dt>
      <dd>{TIER_LABELS[tierOf(user.roles)]}{user.roles.isMedia ? ', media team' : ''}</dd>
      {#if user.aliases.length}
        <dt>Calendar name</dt>
        <dd>{user.aliases.join(', ')}</dd>
      {/if}
    </dl>

    <form class="section" onsubmit={saveNickname}>
      <label for="nickname">Nickname</label>
      <div class="inline">
        <input id="nickname" bind:value={nickname} maxlength="40" placeholder={user.name.split(' ')[0]} disabled={savingNickname} />
        <button class="btn" type="submit" disabled={savingNickname}>{savingNickname ? 'Saving…' : 'Save nickname'}</button>
      </div>
      {#if nicknameMessage}
        <p class={nicknameMessage.ok ? 'ok' : 'error'} role="alert">{nicknameMessage.text}</p>
      {/if}
    </form>

    <section class="section">
      <span class="label">Appearance</span>
      <Segmented options={THEME_OPTIONS} value={theme} label="Appearance" onchange={chooseTheme} />
    </section>

    <section class="section">
      <label class="toggle">
        <input type="checkbox" bind:checked={emailAssignments} onchange={saveEmailSetting} disabled={savingEmail} />
        Email me when I'm put on a lineup
      </label>
      {#if emailMessage}
        <p class={emailMessage.ok ? 'ok' : 'error'} role="alert">{emailMessage.text}</p>
      {/if}
    </section>

    <details class="section">
      <summary>Change password</summary>
      {@render passwordForm()}
    </details>
  {/if}

  <button class="btn sign-out" onclick={signOut} disabled={signingOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
</div>

<style>
  .intro {
    font-size: 15px;
    color: var(--color-text-secondary);
    margin-bottom: 16px;
  }

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 4px 16px;
    font-size: 15px;
  }

  dt {
    color: var(--color-text-secondary);
  }

  dd {
    overflow-wrap: anywhere;
  }

  .section {
    margin-top: 24px;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  form.section {
    gap: 6px;
  }

  label,
  .label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 15px;
    font-weight: 500;
  }

  .label {
    margin-bottom: 6px;
  }

  .inline {
    display: flex;
    gap: 8px;
  }

  .inline input {
    flex: 1;
    min-width: 0;
  }

  .toggle {
    flex-direction: row;
    align-items: center;
    gap: 10px;
    min-height: 44px;
  }

  .toggle input {
    width: 20px;
    height: 20px;
  }

  input:not([type='checkbox']) {
    font-size: 16px; /* 16px stops iOS Safari zooming on focus */
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  summary {
    min-height: 44px;
    padding: 10px 0;
    font-size: 15px;
    font-weight: 500;
    cursor: pointer;
  }

  .sign-out {
    margin-top: 24px;
  }
</style>
