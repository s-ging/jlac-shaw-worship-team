<script lang="ts">
  import { page } from '$app/state'
  import '../lib/styles/global.css'
  import { onMount } from 'svelte'
  import { bell, refreshBell } from '$lib/bell.svelte'
  import BottomNav from '$lib/components/BottomNav.svelte'
  import Icon from '$lib/components/Icon.svelte'

  let { children, data } = $props()

  // The badge is checked when the app opens and when it comes back to the foreground.
  onMount(() => {
    const check = () => {
      if (data.user && document.visibilityState === 'visible') refreshBell()
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  })

  // Until they've chosen a password there is nowhere else to go.
  const showNav = $derived(Boolean(data.user && !data.user.mustChangePassword))
  // Signing in from a shared week comes back to that week.
  const signInHref = $derived(page.params.week ? `/login?next=${page.params.week}` : '/login')
</script>

<svelte:head>
  <meta name="google-site-verification" content="8hpVksQEhGH5FGCx-03VCdN9Upt_OKcLn4cowsuoT4I" />
</svelte:head>

<div class="layout" class:has-nav={showNav}>
  <header class="app-header">
    <a href="/" class="app-title">Praise Team Scheduler</a>

    {#if data.user}
      <div class="account">
        {#if showNav}<BottomNav />{/if}
        <a class="bell" href="/notifications" aria-label={bell.unread ? `Notifications, ${bell.unread} new` : 'Notifications'}>
          <Icon name="bell" />
          {#if bell.unread}<span class="badge" aria-hidden="true">{bell.unread > 9 ? '9+' : bell.unread}</span>{/if}
        </a>
      </div>
    {:else if page.url.pathname !== '/login'}
      <a class="signin" href={signInHref}>Sign in</a>
    {/if}
  </header>

  <main class="app-content">
    {@render children()}
  </main>

  <footer class="app-footer">
    <a href="/privacy">Privacy</a>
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

  .app-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 0 8px 0 16px;
    background: var(--color-surface);
    border-bottom: 1px solid var(--color-border);
  }

  .app-title {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text);
    text-decoration: none;
  }

  .account {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .bell {
    position: relative;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    color: var(--color-text-secondary);
  }

  .bell:hover {
    color: var(--color-text);
  }

  .badge {
    position: absolute;
    top: 3px;
    right: 1px;
    min-width: 18px;
    padding: 0 5px;
    border-radius: 9px;
    font-size: 13px;
    font-weight: 600;
    line-height: 18px;
    text-align: center;
    color: #ffffff;
    background: var(--color-badge);
  }

  .signin {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 8px;
    font-size: 15px;
    font-weight: 600;
    color: var(--color-primary);
    text-decoration: none;
  }

  .app-content {
    flex: 1;
  }

  .app-footer {
    display: flex;
    justify-content: center;
    gap: 24px;
    padding: 16px;
    font-size: 13px;
    color: var(--color-text-secondary);
  }

  .app-footer a {
    color: inherit;
  }

  /* Room for BottomNav (53px), which is fixed on phones. */
  @media (max-width: 640px) {
    .has-nav {
      padding-bottom: 53px;
    }
  }
</style>
