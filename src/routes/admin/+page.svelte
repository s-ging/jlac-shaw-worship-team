<script lang="ts">
  import { invalidateAll } from '$app/navigation'
  import People from '$lib/components/admin/People.svelte'
  import WelcomeSend from '$lib/components/admin/WelcomeSend.svelte'

  let { data } = $props()
</script>

<svelte:head><title>People · Praise Team Scheduler</title></svelte:head>

<div class="page wide">
  <h1 class="sr-only">People</h1>
  <People users={data.users} currentEmail={data.user?.email} onChanged={invalidateAll} />
  <WelcomeSend />
  {#if data.canUseDataConsole}<a class="data-link" href="/admin/data">Open the data console</a>{/if}
</div>

<style>
  .data-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-top: 8px;
    font-size: 15px;
    color: var(--color-primary);
  }
</style>
