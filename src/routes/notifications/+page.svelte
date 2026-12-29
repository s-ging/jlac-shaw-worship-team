<script lang="ts">
  import { onMount } from 'svelte'
  import NotificationList from '$lib/components/NotificationList.svelte'
  import { clearBell } from '$lib/bell.svelte'

  let { data } = $props()

  // What was new stays highlighted on this visit; next time it's read.
  onMount(() => {
    clearBell()
    fetch('/api/notifications/seen', { method: 'POST' }).catch(() => {})
  })
</script>

<svelte:head><title>Notifications · Praise Team Scheduler</title></svelte:head>

<div class="page">
  <h1>Notifications</h1>
  <NotificationList notices={data.notices} />
</div>
