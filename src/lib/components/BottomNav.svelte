<script lang="ts">
  import { page } from '$app/state'
  import { canEditSchedule } from '$lib/roles'
  import Icon, { type IconName } from './Icon.svelte'

  /**
   * App navigation, drawn once by the root layout. Docked to the bottom on
   * phones, in the header on anything wider.
   */
  const path = $derived(page.url.pathname)

  // Admins (song leaders) get the Log inside; superadmins get People and Analytics too.
  const tabs = $derived(
    [
      { href: '/', label: 'Calendar', icon: 'calendar' as IconName, active: path === '/' || /^\/\d{4}-/.test(path) },
      { href: '/admin', label: 'Admin', icon: 'people' as IconName, active: path.startsWith('/admin') },
      { href: '/me', label: 'Me', icon: 'person' as IconName, active: path === '/me' }
    ].filter((tab) => tab.href !== '/admin' || canEditSchedule(page.data.user))
  )
</script>

<nav class="bottom-nav" aria-label="Main">
  {#each tabs as tab (tab.href)}
    <a href={tab.href} class:active={tab.active} aria-current={tab.active ? 'page' : undefined}>
      <Icon name={tab.icon} />
      {tab.label}
    </a>
  {/each}
</nav>

<style>
  .bottom-nav {
    display: flex;
    gap: 4px;
  }

  a {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 12px;
    font-size: 15px;
    font-weight: 500;
    color: var(--color-text-secondary);
    text-decoration: none;
    border-radius: var(--radius);
    touch-action: manipulation;
  }

  a:hover {
    color: var(--color-text);
  }

  a.active {
    color: var(--color-primary);
  }

  /* 53px tall: 4px + 44px + 4px + the border. SecondNav sits on top of it. */
  @media (max-width: 640px) {
    .bottom-nav {
      position: fixed;
      inset: auto 0 0;
      z-index: 100;
      justify-content: space-around;
      padding: 4px 0 calc(4px + env(safe-area-inset-bottom, 0px));
      background: var(--color-surface);
      border-top: 1px solid var(--color-border);
    }
  }
</style>
