<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation'
  import { page } from '$app/state'
  import '../lib/styles/global.css'
  import { onMount } from 'svelte'
  import { bell, refreshBell } from '$lib/bell.svelte'
  import { calendarView } from '$lib/calendar-view.svelte'
  import Segmented from '$lib/components/Segmented.svelte'

  let { children, data } = $props()

  let signingOut = $state(false)

  async function signOut() {
    signingOut = true
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      // The service worker keeps signed-in pages for offline use; they're not the next person's.
      if ('caches' in window) await caches.delete('pages').catch(() => {})
      bell.unread = 0
      await invalidateAll()
      await goto('/')
    } finally {
      signingOut = false
    }
  }

  // The badge is checked when the app opens and when it comes back to the foreground.
  onMount(() => {
    const check = () => {
      if (data.user && document.visibilityState === 'visible') refreshBell()
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  })

  const displayName = $derived(data.user?.nickname || data.user?.name?.split(' ')[0] || '')
</script>

<svelte:head>
  <meta name="google-site-verification" content="8hpVksQEhGH5FGCx-03VCdN9Upt_OKcLn4cowsuoT4I" />
</svelte:head>

<div class="layout">
  <header class="app-header">
    <a href="/" class="app-title">📅 Praise Team Scheduler</a>

    {#if calendarView.shown}
      <div class="view">
        <Segmented
          label="View"
          options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]}
          value={calendarView.view}
          onchange={(view) => (calendarView.view = view)}
        />
      </div>
    {/if}

    {#if data.user}
      <div class="account">
        <a
          class="nav-link bell"
          href="/notifications"
          aria-label={bell.unread ? `Notifications, ${bell.unread} new` : 'Notifications'}
        >
          <span aria-hidden="true">🔔</span>
          {#if bell.unread}<span class="badge" aria-hidden="true">{bell.unread > 9 ? '9+' : bell.unread}</span>{/if}
        </a>
        <span class="greeting">{displayName}</span>
        <button class="link-btn" onclick={signOut} disabled={signingOut}>
          {signingOut ? '…' : 'Sign out'}
        </button>
      </div>
    {:else if page.url.pathname !== '/login'}
      <a class="signin-btn" href={page.params.week ? `/login?next=${page.params.week}` : '/login'}>Sign in</a>
    {/if}
  </header>

  <main class="app-content">
    {@render children()}
  </main>

  <footer class="app-footer">
    <a href="/privacy">Privacy</a>
    <span aria-hidden="true">·</span>
    <a href="/terms">Terms</a>
  </footer>
</div>

<style>
  .layout {
    min-height: 100svh;
    display: flex;
    flex-direction: column;
    font-family: var(--font-family);
  }

  /* So the last row and the footer are never behind the fixed nav. */
  .layout:has(:global(.bottom-nav)) {
    padding-bottom: var(--nav-height);
  }

  .app-header {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 16px 20px;
    background: var(--color-surface);
    border-bottom: 1px solid var(--color-border);
    flex-shrink: 0;
  }

  .app-title {
    font-size: 18px;
    font-weight: 600;
    color: var(--color-text);
    text-decoration: none;
  }

  /* Centred over the page, and no taller than the bar already is. */
  .view {
    position: absolute;
    left: 50%;
    width: 200px;
    translate: -50% 0;
  }

  .app-title:hover {
    text-decoration: underline;
  }

  .account {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
  }

  .nav-link {
    color: var(--color-primary);
    font-weight: 600;
    text-decoration: none;
    padding: 6px 2px;
  }

  .bell {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 36px;
    min-height: 36px;
    font-size: 17px;
  }

  .badge {
    position: absolute;
    top: 0;
    right: -2px;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 9px;
    font-size: 11px;
    font-weight: 700;
    line-height: 18px;
    text-align: center;
    color: #ffffff;
    background: var(--color-badge);
  }

  .greeting {
    font-weight: 600;
    color: var(--color-text);
  }

  .link-btn {
    background: none;
    border: none;
    padding: 6px 2px;
    font-size: 14px;
    color: var(--color-text-secondary);
    cursor: pointer;
    text-decoration: underline;
  }

  .link-btn:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .signin-btn {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-on-primary);
    background: var(--color-primary);
    padding: 8px 14px;
    border-radius: 8px;
    text-decoration: none;
  }

  .app-content {
    flex: 1;
  }

  .app-footer {
    display: flex;
    justify-content: center;
    gap: 8px;
    padding: 16px;
    font-size: 13px;
    color: var(--color-text-secondary);
  }

  .app-footer a {
    color: inherit;
  }
</style>
