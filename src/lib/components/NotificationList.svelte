<script lang="ts">
  import { formatDistanceToNowStrict, parseISO, format } from 'date-fns'
  import Icon from './Icon.svelte'
  import { joinNames } from '$lib/parts'
  import type { AssignmentNotice } from '$lib/types'

  /** Your upcoming Sundays, newest change first. Each opens that week on the calendar. */
  let { notices } = $props<{ notices: (AssignmentNotice & { unread: boolean })[] }>()
</script>

{#if notices.length === 0}
  <p class="empty">Nothing yet</p>
{:else}
  <ul>
    {#each notices as notice (notice.date)}
      <li>
        <a href="/{notice.date}">
          <span class="body">
            <span class="what">{format(parseISO(notice.date), 'EEEE, MMMM d')}</span>
            <span class="parts">{joinNames(notice.parts)}</span>
            <span class="meta">
              Added by {notice.by} {formatDistanceToNowStrict(parseISO(notice.updatedAt), { addSuffix: true })}
            </span>
          </span>
          {#if notice.unread}<span class="new">New</span>{/if}
          <Icon name="right" />
        </a>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .empty {
    font-size: 15px;
    color: var(--color-text-secondary);
  }

  ul {
    list-style: none;
  }

  li + li {
    border-top: 1px solid var(--color-border);
  }

  a {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 12px 0;
    color: var(--color-text-secondary);
    text-decoration: none;
  }

  a:hover .what {
    color: var(--color-primary);
  }

  .body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    font-size: 15px;
  }

  .what {
    font-weight: 600;
    color: var(--color-text);
  }

  .parts {
    color: var(--color-text);
  }

  .meta {
    font-size: 13px;
  }

  .new {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-primary);
  }
</style>
