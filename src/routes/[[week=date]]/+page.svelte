<script lang="ts">
  import { afterNavigate, replaceState } from '$app/navigation'
  import { page } from '$app/state'
  import { MediaQuery } from 'svelte/reactivity'
  import { format, isSunday, nextSunday } from 'date-fns'
  import { fetchMonthEvents, processEvent } from '$lib/google-calendar'
  import type { RsvpPerson, RsvpRecord, WeekWithDetails } from '$lib/types'

  import { findThemeEvent, themeText } from '$lib/theme-events'
  import Invites from '$lib/components/Invites.svelte'
  import MonthGrid from '$lib/components/MonthGrid.svelte'
  import Segmented from '$lib/components/Segmented.svelte'
  import MonthHeader from '$lib/components/MonthHeader.svelte'
  import WeekNavigator from '$lib/components/WeekNavigator.svelte'
  import WeekDetails from '$lib/components/WeekDetails.svelte'
  import AssignmentList from '$lib/components/AssignmentList.svelte'
  import BottomNav from '$lib/components/BottomNav.svelte'
  import LoadingState from '$lib/components/LoadingState.svelte'
  import ErrorState from '$lib/components/ErrorState.svelte'
  import RsvpCard from '$lib/components/RsvpCard.svelte'
  import WeekActions from '$lib/components/WeekActions.svelte'
  import Lineup from '$lib/components/Lineup.svelte'
  import { extractLineup, isServiceEvent } from '$lib/lineup'
  import { isNamed, lineupNames } from '$lib/parts'
  import { canEditSchedule } from '$lib/roles'
  import { extractInfo } from '$lib/week-info'

  // Auth state comes from +layout.server.ts, so it is known at first paint.
  let { data } = $props()

  const canEdit = $derived(canEditSchedule(data.user))

  const today = new Date()
  let loading = $state(true)
  let error = $state<string | null>(null)
  let weeks = $state<WeekWithDetails[]>([])
  let currentDate = $state(new Date(today.getFullYear(), today.getMonth(), 1))
  const monthName = $derived(format(currentDate, 'MMM yyyy'))
  const month = $derived(format(currentDate, 'yyyy-MM'))
  let monthTheme = $state('')
  let selectedWeekIndex = $state(0)

  /** Week or whole month, on screens wide enough for the grid. Phones always get the week. */
  let view = $state<'week' | 'month'>('week')
  const wide = new MediaQuery('min-width: 1024px')
  const showGrid = $derived(wide.current && view === 'month')

  let lineup = $state<Lineup>()
  let currentWeek = $derived(weeks[selectedWeekIndex] || null)

  // Filled by RsvpCard; the lineup ticks the names of people who answered.
  // The lineup's Save bar takes the docked spot from the RSVP buttons while editing.
  let editingLineup = $state(false)
  // A different week, or no editor shown for it, means no edit in progress.
  $effect(() => {
    void currentWeek
    editingLineup = false
  })
  let rsvps = $state<Record<string, RsvpRecord>>({})
  let people = $state<Record<string, RsvpPerson>>({})

  /**
   * The lineup is read from the service event, which is also what the editor
   * writes. Weeks without a lineup there fall back to whatever the other events
   * on that date list, unless an editor is about to fill it in.
   */
  /** Whether you're on this week's lineup. Only then does your RSVP dock above the nav. */
  const assigned = $derived.by(() => {
    if (!data.user || !currentWeek) return false
    const names = useServiceLineup
      ? lineupNames(extractLineup(currentWeek.service_description))
      : currentWeek.assignments.map((a) => a.profile?.name ?? '')
    return isNamed(data.user, names)
  })

  const useServiceLineup = $derived.by(() => {
    if (!currentWeek?.google_event_id) return false
    const lineup = extractLineup(currentWeek.service_description)
    return canEdit || lineup.slots.length > 0 || lineup.media.trim() !== ''
  })

  // ---- Main load: fetch from Google Calendar (display only, nothing persisted) ----
  /**
   * `keepDate` reselects that week after the reload, used after a lineup edit so
   * the view doesn't jump. Only the first load shows the spinner, so a refresh
   * doesn't blank the page.
   */
  let latest = 0
  /** The week the address asked for, so Try again goes back to it. */
  let asked: string | undefined
  async function loadMonth(keepDate?: string) {
    const request = ++latest
    if (!keepDate || weeks.length === 0) loading = true
    error = null

    try {
      const events = await fetchMonthEvents(currentDate.getFullYear(), currentDate.getMonth() + 1)
      // Tapping through months quickly: only the last one asked for counts.
      if (request !== latest) return

      weeks = mapEventsToWeeks(events)
      selectedWeekIndex = pickWeek(keepDate)

      monthTheme = themeText(findThemeEvent(events, month))
      showInUrl()
    } catch (err) {
      if (request !== latest) return
      console.error('Error loading month:', err)
      error = 'Failed to load schedule. Please try again.'
    } finally {
      if (request === latest) loading = false
    }
  }

  /** The kept week if given, otherwise the next Sunday that hasn't passed, otherwise the first. */
  function pickWeek(keepDate?: string): number {
    if (keepDate) {
      const kept = weeks.findIndex((w) => w.service_date === keepDate)
      if (kept >= 0) return kept
    }
    const todayStr = format(new Date(), 'yyyy-MM-dd')
    const upcoming = weeks.findIndex((w) => w.service_date >= todayStr)
    return upcoming >= 0 ? upcoming : 0
  }

  // Helper: map Google Calendar events to WeekWithDetails
  function mapEventsToWeeks(events: any[]): WeekWithDetails[] {
    const weekMap = new Map<string, WeekWithDetails>()
    for (const event of events) {
      const date = event.start?.dateTime || event.start?.date
      if (!date) continue
      const dateStr = date.split('T')[0]
      const start = event.start?.date || event.start?.dateTime
      const end = event.end?.date || event.end?.dateTime
      if (start && end) {
        const duration = (new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60 * 24)
        if (duration > 7) continue
      }
      if (!weekMap.has(dateStr)) {
        weekMap.set(dateStr, {
          id: `cal-${dateStr}`,
          service_date: dateStr,
          theme: '',
          playlist_url: '',
          worship_leader_id: null,
          is_published: true,
          google_event_id: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          worship_leader: null,
          assignments: []
        })
      }
      const week = weekMap.get(dateStr)!
      // A date can hold several events (a fellowship, Salu-Salo). The editor writes to the service one.
      if (!week.google_event_id && event.id && isServiceEvent(event)) {
        week.google_event_id = event.id
        week.service_description = event.description ?? ''
        week.service_summary = event.summary ?? ''
        // The theme is the service's title; the description's "Motif:" line is a colour, not the theme.
        const info = extractInfo(event)
        week.theme = info.theme
        week.playlist_url = info.playlist || week.playlist_url
        week.devotion = info.devotion
        week.notes = info.notes
      }
      const processed = processEvent(event)
      if (!week.playlist_url && processed.playlistUrl) week.playlist_url = processed.playlistUrl
      week.assignments.push(...processed.assignments)
    }
    return Array.from(weekMap.values())
  }

  // ---- Navigation ----
  function prevMonth() {
    currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1)
    monthTheme = ''
    loadMonth()
  }
  function nextMonth() {
    currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1)
    monthTheme = ''
    loadMonth()
  }
  /** The address always names the Sunday on screen, so it can be shared or reloaded. */
  function showInUrl() {
    if (currentWeek) replaceState(`/${currentWeek.service_date}${view === 'month' ? '?view=month' : ''}`, {})
  }
  function selectWeek(index: number) {
    selectedWeekIndex = index
    showInUrl()
  }
  function setView(next: 'week' | 'month') {
    view = next
    showInUrl()
  }

  /**
   * Opens on the coming Sunday (today, if it's Sunday), in whichever month it
   * falls: on Tuesday the 29th that's next month's first Sunday, not the top
   * of this one. `/2026-10-04` opens that Sunday instead. `/?week=2026-10-04`
   * is the older form, which emails already sent link to.
   */
  afterNavigate(() => {
    const param = page.params.week ?? page.url.searchParams.get('week')
    const week = param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : format(isSunday(today) ? today : nextSunday(today), 'yyyy-MM-dd')
    const [y, m] = week.split('-').map(Number)
    currentDate = new Date(y, m - 1, 1)
    asked = week
    view = page.url.searchParams.get('view') === 'month' ? 'month' : 'week'
    loadMonth(week)
  })
</script>

{#if loading}
  <LoadingState />
{:else}
  <div class="container" class:docked={assigned || editingLineup} class:grid={showGrid}>
    <MonthHeader
      {month}
      {monthName}
      {monthTheme}
      onPrev={prevMonth}
      onNext={nextMonth}
      onSaved={canEdit && !error && !editingLineup ? () => loadMonth(currentWeek?.service_date) : undefined}
    />

    {#if wide.current && weeks.length > 0 && !error && !editingLineup}
      <div class="view">
        <Segmented label="View" options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} value={view} onchange={setView} />
      </div>
    {/if}

    {#if error}
      <ErrorState message={error} onRetry={() => loadMonth(asked)} />
    {:else if weeks.length === 0}
      <div class="empty-box">
        <p class="empty-icon">📅</p>
        <p class="empty-message">No events found for {monthName}</p>
      </div>
    {:else if showGrid}
      <MonthGrid
        {weeks}
        signedIn={Boolean(data.user)}
        onOpen={(index) => {
          view = 'week'
          selectWeek(index)
        }}
      />
    {:else}
      <WeekNavigator
        {weeks}
        selectedIndex={selectedWeekIndex}
        onSelect={selectWeek}
      />
    {/if}

    {#if currentWeek && !error && !showGrid}
      <!-- While editing, the lineup shows the theme and playlist as fields in this spot. -->
      {#if !editingLineup}
        <WeekDetails week={currentWeek} />
      {/if}
      {#if useServiceLineup && currentWeek.google_event_id}
        <Lineup
          bind:this={lineup}
          eventId={currentWeek.google_event_id}
          description={currentWeek.service_description ?? ''}
          summary={currentWeek.service_summary ?? ''}
          {rsvps}
          {people}
          onSaved={() => loadMonth(currentWeek.service_date)}
          bind:editing={editingLineup}
        />
        {#if canEdit && !editingLineup && currentWeek.service_date >= format(today, 'yyyy-MM-dd')}
          <Invites eventId={currentWeek.google_event_id} description={currentWeek.service_description ?? ''} />
        {/if}
      {:else}
        <AssignmentList week={currentWeek} />
      {/if}
      <!-- Editing is about who's assigned, not who's coming, so no RSVP while it's open. -->
      {#if !editingLineup}
        <RsvpCard weekId={currentWeek.service_date} user={data.user} bind:rsvps bind:people {assigned} />
        <WeekActions week={currentWeek} onEdit={canEdit && currentWeek.google_event_id ? () => lineup?.start() : undefined} />
      {/if}
    {/if}

    <BottomNav active="calendar" />
  </div>
{/if}

<style>
  .container {
    max-width: 480px;
    margin: 0 auto;
    padding: 16px 12px 24px;
  }

  .container.grid {
    max-width: 1120px;
  }

  .view {
    max-width: 240px;
    margin: 0 auto 16px;
  }

  /* Clears the docked SecondNav. */
  @media (max-width: 640px) {
    .container.docked {
      padding-bottom: calc(24px + var(--dock-height, 0px));
    }
  }

  .empty-box {
    text-align: center;
    padding: 60px 20px;
  }
  .empty-icon {
    font-size: 48px;
    margin-bottom: 16px;
  }
  .empty-message {
    font-size: 18px;
    color: var(--color-text-secondary);
    margin-bottom: 8px;
  }
</style>
