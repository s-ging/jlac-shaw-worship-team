<script lang="ts">
  import { replaceState } from '$app/navigation'
  import { page } from '$app/state'
  import { MediaQuery } from 'svelte/reactivity'
  import Icon from '../Icon.svelte'
  import UserForm from './UserForm.svelte'
  import { calendarName, inMinistry, MINISTRY_FILTERS, PARTS, primaryRoleLabel, userParts } from '$lib/parts'
  import { tierOf, TIER_LABELS, type Tier } from '$lib/roles'
  import type { PublicUser } from '$lib/types'

  /**
   * The team, for superadmins. Filter by ministry part and by access, sort
   * A–Z, and edit in place. A table on PC; a list on phones. The same state
   * drives both, so switching width keeps your filters.
   */
  let { users, currentEmail, onChanged } = $props<{
    users: PublicUser[]
    currentEmail?: string
    /** After a save. Reload `users`. */
    onChanged: () => void | Promise<void>
  }>()

  const wide = new MediaQuery('min-width: 900px', false)

  type SortKey = 'name' | 'calendar' | 'primary' | 'access'
  const TIER_ORDER: Record<Tier, number> = { superadmin: 0, admin: 1, member: 2 }
  const TIERS: Tier[] = ['member', 'admin', 'superadmin']

  // Read from the address once, then written back below, so a reload or a shared link keeps the view.
  const query = page.url.searchParams
  const pick = <T extends string>(value: string | null, allowed: readonly T[]) => allowed.find((a) => a === value)
  let ministry = $state<string>(pick(query.get('part'), MINISTRY_FILTERS.map((f) => f.key)) ?? '')
  let access = $state<Tier | ''>(pick(query.get('access'), TIERS) ?? '')
  let showInactive = $state(query.has('inactive'))
  let sortKey = $state<SortKey>(pick(query.get('sort'), ['name', 'calendar', 'primary', 'access'] as const) ?? 'name')
  let sortDir = $state<1 | -1>(query.has('desc') ? -1 : 1)

  function rememberView() {
    const params = new URLSearchParams()
    if (ministry) params.set('part', ministry)
    if (access) params.set('access', access)
    if (showInactive) params.set('inactive', '1')
    if (sortKey !== 'name') params.set('sort', sortKey)
    if (sortDir === -1) params.set('desc', '1')
    replaceState(params.size ? `?${params}` : location.pathname, {})
  }

  /** Email of the person being edited, 'new' while adding someone, or null. */
  let editing = $state<string | null>(null)

  const inactiveCount = $derived(users.filter((u: PublicUser) => !u.active).length)
  const filtering = $derived(Boolean(ministry || access))

  /** What they do: their main part, then the rest in the team's order, Media last. */
  const plays = (u: PublicUser) => {
    const parts = userParts(u)
    const labels = PARTS.filter((p) => parts.has(p.key)).map((p) => p.label)
    const all = u.roles.isMedia ? [...labels, 'Media'] : labels
    const main = primaryRoleLabel(u)
    return main && all.includes(main) ? [main, ...all.filter((label) => label !== main)] : all
  }

  /** What each column sorts on. Blank values (no primary role yet) always go last. */
  function sortValue(u: PublicUser, key: SortKey): string | number {
    if (key === 'calendar') return calendarName(u).toLowerCase()
    if (key === 'primary') return primaryRoleLabel(u)?.toLowerCase() ?? ''
    if (key === 'access') return TIER_ORDER[tierOf(u.roles)]
    return u.name.toLowerCase()
  }

  const visible = $derived.by(() => {
    const list = users.filter(
      (u: PublicUser) =>
        (showInactive || u.active) &&
        (!ministry || inMinistry(u, ministry)) &&
        (!access || tierOf(u.roles) === access)
    )
    return list.sort((a: PublicUser, b: PublicUser) => {
      const x = sortValue(a, sortKey)
      const y = sortValue(b, sortKey)
      if (x === '' && y !== '') return 1
      if (y === '' && x !== '') return -1
      const order = typeof x === 'number' ? x - (y as number) : x.localeCompare(y as string)
      return order * sortDir || a.name.localeCompare(b.name)
    })
  })

  function sortBy(key: SortKey) {
    if (sortKey === key) sortDir = sortDir === 1 ? -1 : 1
    else {
      sortKey = key
      sortDir = 1
    }
    rememberView()
  }

  function clearFilters() {
    ministry = ''
    access = ''
    rememberView()
  }

  async function saved() {
    editing = null
    await onChanged()
  }

  const COLUMNS: { key: SortKey | null; label: string }[] = [
    { key: 'name', label: 'Name' },
    { key: 'calendar', label: 'Calendar name' },
    { key: 'primary', label: 'Main part' },
    { key: null, label: 'All parts' },
    { key: 'access', label: 'Access' }
  ]
</script>

{#snippet accessOf(person: PublicUser)}
  {TIER_LABELS[tierOf(person.roles)]}
  {#if !person.active}<span class="badge">Inactive</span>{/if}
{/snippet}

<div class="toolbar">
  <div class="filters">
    <select bind:value={ministry} onchange={rememberView} aria-label="Filter by part">
      <option value="">All parts</option>
      {#each MINISTRY_FILTERS as filter (filter.key)}
        <option value={filter.key}>{filter.label}</option>
      {/each}
    </select>
    <select bind:value={access} onchange={rememberView} aria-label="Filter by access">
      <option value="">All access</option>
      {#each TIERS as tier (tier)}
        <option value={tier}>{TIER_LABELS[tier]}</option>
      {/each}
    </select>
    {#if !wide.current}
      <!-- Phones have no column headers to click, so sorting gets its own control. -->
      <select
        value={`${sortKey}:${sortDir}`}
        onchange={(e) => {
          const [key, dir] = e.currentTarget.value.split(':')
          sortKey = key as SortKey
          sortDir = Number(dir) as 1 | -1
          rememberView()
        }}
        aria-label="Sort"
      >
        <option value="name:1">Name A–Z</option>
        <option value="name:-1">Name Z–A</option>
        <option value="primary:1">Main part</option>
        <option value="access:1">Access</option>
      </select>
    {/if}
  </div>
  {#if editing === null}
    <button class="btn primary" onclick={() => (editing = 'new')}>Add person</button>
  {/if}
</div>

{#if filtering}
  <p class="count">
    {visible.length} of {users.length} people
    <button class="link" onclick={clearFilters}>Clear filters</button>
  </p>
{/if}

{#if editing === 'new'}
  <section class="new">
    <h2>Add person</h2>
    <UserForm wide={wide.current} onSaved={saved} onCancel={() => (editing = null)} />
  </section>
{/if}

{#if visible.length === 0}
  <p class="empty">Nobody matches these filters</p>
{:else if wide.current}
  <table>
    <thead>
      <tr>
        {#each COLUMNS as column (column.label)}
          <th scope="col" aria-sort={column.key && sortKey === column.key ? (sortDir === 1 ? 'ascending' : 'descending') : undefined}>
            {#if column.key}
              {@const key = column.key}
              <button class="sort" onclick={() => sortBy(key)}>
                {column.label}
                <span aria-hidden="true">{sortKey === key ? (sortDir === 1 ? '↑' : '↓') : '↕'}</span>
              </button>
            {:else}
              {column.label}
            {/if}
          </th>
        {/each}
        <th scope="col"><span class="sr-only">Edit</span></th>
      </tr>
    </thead>
    <tbody>
      {#each visible as person (person.email)}
        {#if editing === person.email}
          <tr>
            <td colspan="6">
              <h2>{person.name}</h2>
              <UserForm user={person} isSelf={person.email === currentEmail} wide onSaved={saved} onCancel={() => (editing = null)} />
            </td>
          </tr>
        {:else}
          <!-- The button is the keyboard's way in; the row is a bigger target for the mouse. -->
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
          <tr class="row" class:inactive={!person.active} onclick={() => getSelection()?.isCollapsed !== false && (editing = person.email)}>
            <td>
              <span class="name">{person.name}</span>
              <span class="meta">{person.email}</span>
            </td>
            <td>{calendarName(person)}</td>
            <td>{primaryRoleLabel(person) ?? 'Not set'}</td>
            <td>{plays(person).join(', ') || 'None'}</td>
            <td>{@render accessOf(person)}</td>
            <td class="go">
              <button class="open" aria-label="Edit {person.name}" onclick={() => (editing = person.email)}><Icon name="right" /></button>
            </td>
          </tr>
        {/if}
      {/each}
    </tbody>
  </table>
{:else}
  <ul>
    {#each visible as person (person.email)}
      <li>
        {#if editing === person.email}
          <h2>{person.name}</h2>
          <UserForm user={person} isSelf={person.email === currentEmail} onSaved={saved} onCancel={() => (editing = null)} />
        {:else}
          <button class="person" class:inactive={!person.active} aria-label="Edit {person.name}" onclick={() => (editing = person.email)}>
            <span class="who">
              <span class="name">{person.name}</span>
              <span class="meta">{plays(person).join(', ') || 'No parts'}</span>
            </span>
            <!-- Most people are members, so only the others are marked. -->
            {#if tierOf(person.roles) !== 'member' || !person.active}<span class="meta">{@render accessOf(person)}</span>{/if}
            <Icon name="right" />
          </button>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

{#if inactiveCount > 0}
  <label class="toggle">
    <input type="checkbox" bind:checked={showInactive} onchange={rememberView} />
    Show {inactiveCount} inactive
  </label>
{/if}

<style>
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }

  .filters {
    display: flex;
    gap: 8px;
  }

  select {
    min-width: 0;
    min-height: 44px;
    padding: 0 28px 0 12px;
    font: 500 15px var(--font-family);
    color: var(--color-text);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 11px center;
    appearance: none;
  }

  select option {
    background: var(--color-surface);
  }

  @media (max-width: 640px) {
    .filters {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      width: 100%;
    }

    .toolbar .btn {
      width: 100%;
    }
  }

  .count,
  .empty {
    font-size: 15px;
    color: var(--color-text-secondary);
  }

  .link {
    min-height: 44px;
    padding: 0 8px;
    font: inherit;
    color: var(--color-primary);
    background: none;
    border: none;
  }

  .empty {
    padding: 24px 0;
  }

  .new {
    margin: 16px 0;
  }

  .inactive .name {
    color: var(--color-text-secondary);
  }

  .name {
    display: block;
    font-size: 15px;
    font-weight: 600;
  }

  .meta {
    font-size: 13px;
    color: var(--color-text-secondary);
  }

  .badge {
    padding: 2px 8px;
    font-size: 13px;
    color: var(--color-danger);
    background: var(--color-danger-bg);
    border-radius: var(--radius);
  }

  /* ---- Phones: a list ---- */

  ul {
    list-style: none;
  }

  li + li {
    border-top: 1px solid var(--color-border-soft);
  }

  li h2 {
    padding-top: 12px;
  }

  .person {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 8px 0;
    text-align: left;
    color: var(--color-text-secondary);
    background: none;
    border: none;
  }

  .who {
    flex: 1;
    min-width: 0;
  }

  .person .name {
    color: var(--color-text);
  }

  /* ---- PC: a table ---- */

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
  }

  th {
    height: 44px;
    padding: 0 16px 0 0;
    text-align: left;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-secondary);
    border-bottom: 1px solid var(--color-border);
    white-space: nowrap;
  }

  .sort {
    min-height: 44px;
    padding: 0;
    font: inherit;
    color: inherit;
    background: none;
    border: none;
  }

  td {
    padding: 8px 16px 8px 0;
    border-bottom: 1px solid var(--color-border-soft);
  }

  .row {
    cursor: pointer;
  }

  .row:hover {
    background: var(--color-bg-hover);
  }

  .go {
    width: 1%;
    padding-right: 0;
  }

  .open {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    color: var(--color-text-secondary);
    background: none;
    border: none;
  }

  .toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    margin-top: 8px;
    font-size: 15px;
  }
</style>
