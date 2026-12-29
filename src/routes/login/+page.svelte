<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation'
  import { page } from '$app/state'

  let email = $state('')
  let password = $state('')
  let error = $state<string | null>(null)
  let submitting = $state(false)

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (submitting) return

    submitting = true
    error = null

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password })
      })

      if (!res.ok) {
        const body = await res.json().catch(() => null)
        error = body?.message ?? 'Could not sign in. Please try again.'
        return
      }

      // Re-run server loads so the layout picks up the new session.
      await invalidateAll()
      // Only ever a date, so this can't send anyone off the site.
      const next = page.url.searchParams.get('next') ?? ''
      await goto(/^\d{4}-\d{2}-\d{2}$/.test(next) ? `/${next}` : '/')
    } catch {
      error = 'Network error. Check your connection and try again.'
    } finally {
      submitting = false
    }
  }
</script>

<svelte:head><title>Sign in · Praise Team Scheduler</title></svelte:head>

<div class="page">
  <form onsubmit={submit}>
    <h1>Sign in</h1>

    {#if error}
      <p class="error" role="alert">{error}</p>
    {/if}

    <label for="email">Email</label>
    <input
      id="email"
      type="email"
      bind:value={email}
      autocomplete="username"
      inputmode="email"
      required
      disabled={submitting}
    />

    <label for="password">Password</label>
    <input
      id="password"
      type="password"
      bind:value={password}
      autocomplete="current-password"
      required
      disabled={submitting}
    />

    <button class="btn primary" type="submit" disabled={submitting || !email || !password}>
      {submitting ? 'Signing in…' : 'Sign in'}
    </button>

    <p class="help">Forgot your password? Ask a superadmin to set a new one.</p>
  </form>
</div>

<style>
  form {
    display: flex;
    flex-direction: column;
    max-width: 380px;
    margin: 0 auto;
  }

  label {
    font-size: 15px;
    font-weight: 500;
    margin-bottom: 6px;
  }

  input {
    font-size: 16px; /* 16px stops iOS Safari zooming on focus */
    min-height: 44px;
    padding: 0 12px;
    margin-bottom: 16px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .error {
    margin-bottom: 16px;
  }

  .help {
    font-size: 13px;
    color: var(--color-text-secondary);
    margin-top: 16px;
  }
</style>
