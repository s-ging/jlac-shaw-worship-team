<script lang="ts">
  import { format, isValid, parseISO } from 'date-fns'
  import { calendarName, matchByNames, namesOf } from '$lib/parts'
  import SecondNav from './SecondNav.svelte'
  import type { PublicUser, RsvpPerson, RsvpRecord, RsvpStatus } from '$lib/types'

  // Bindable so the lineup above can tick the names of people who answered.
  let {
    weekId,
    user,
    rsvps = $bindable({}),
    people = $bindable({}),
    assigned = false,
    names = []
  }: {
    weekId: string
    user: PublicUser | null
    rsvps?: Record<string, RsvpRecord>
    people?: Record<string, RsvpPerson>
    /**
     * On this week's lineup. Only they answer; everyone else sees the marks on
     * the lineup. On phones their buttons dock above the nav (SecondNav).
     */
    assigned?: boolean
    /** Everyone on the lineup. Their answers show there, so only others are listed here. */
    names?: string[]
  } = $props()

  const OPTIONS: { status: RsvpStatus; label: string; icon: string }[] = [
    { status: 'yes', label: 'Yes', icon: '✅' },
    { status: 'maybe', label: 'Maybe', icon: '🤔' },
    { status: 'no', label: "Can't", icon: '❌' }
  ]

  let saving = $state<RsvpStatus | null>(null)
  let error = $state<string | null>(null)

  const dateLabel = $derived.by(() => {
    const date = parseISO(weekId)
    return isValid(date) ? format(date, 'EEE, MMM d') : ''
  })

  const myStatus = $derived(user ? (rsvps[user.email]?.status ?? null) : null)
  /** Answered, then taken off the lineup: their mark has no row to sit on. */
  const others = $derived(
    Object.values(rsvps).filter((r) => {
      const who = people[r.email]
      return !who || !names.some((name) => matchByNames(name, [who], (p) => p.names))
    })
  )

  // Refetch whenever the selected week changes.
  $effect(() => {
    const id = weekId
    rsvps = {}
    if (!user || !id) {
      people = {}
      return
    }

    let cancelled = false
    error = null

    fetch(`/api/weeks/${encodeURIComponent(id)}/rsvp`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body) => {
        if (cancelled) return
        rsvps = body.rsvps ?? {}
        people = body.people ?? {}
      })
      .catch(() => {
        if (!cancelled) error = "Couldn't load who's coming. Reload to try again."
      })

    return () => {
      cancelled = true
    }
  })

  async function setStatus(status: RsvpStatus) {
    if (!user || saving) return

    saving = status
    error = null

    // Optimistic, so a tap feels instant on a phone; rolled back on failure.
    const previous = rsvps
    rsvps = {
      ...rsvps,
      [user.email]: {
        weekId,
        email: user.email,
        status,
        updatedAt: new Date().toISOString(),
        updatedBy: user.email
      }
    }

    try {
      const res = await fetch(`/api/weeks/${encodeURIComponent(weekId)}/rsvp`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status })
      })
      if (!res.ok) throw new Error(String(res.status))
      const body = await res.json()
      rsvps = { ...rsvps, [body.rsvp.email]: body.rsvp }
      // A first answer: the server only names people who had answered when we loaded.
      if (!people[body.rsvp.email]) {
        people = { ...people, [body.rsvp.email]: { name: calendarName(user), names: namesOf(user) } }
      }
    } catch {
      rsvps = previous
      error = "Couldn't save your answer. Try again."
    } finally {
      saving = null
    }
  }

  const labelOf = (status: RsvpStatus) => OPTIONS.find((o) => o.status === status)!
  const nameFor = (email: string) => (email === user?.email ? 'You' : (people[email]?.name ?? email.split('@')[0]))
</script>

{#if user && assigned}
  <SecondNav label="Can you make it on {dateLabel}?">
    <div class="ask">
      <span class="question" aria-hidden="true">Can you make it?</span>
      <div class="options">
        {#each OPTIONS as option (option.status)}
          <button
            class:selected={myStatus === option.status}
            disabled={saving !== null}
            aria-pressed={myStatus === option.status}
            onclick={() => setStatus(option.status)}
          >
            <span aria-hidden="true">{option.icon}</span>
            {option.label}
          </button>
        {/each}
      </div>
    </div>
  </SecondNav>
{/if}

{#if user && error}
  <p class="error" role="alert">{error}</p>
{/if}

{#if user && others.length > 0}
  <div class="others">
    <span>Answered, no longer on the lineup</span>
    <ul>
      {#each others as r (r.email)}
        <li>
          {nameFor(r.email)}
          <span title={labelOf(r.status).label} role="img" aria-label={labelOf(r.status).label}>{labelOf(r.status).icon}</span>
        </li>
      {/each}
    </ul>
  </div>
{/if}

<style>
  .ask {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .question {
    font-size: 15px;
    font-weight: 600;
  }

  .options {
    display: flex;
    gap: 6px;
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 10px;
    font-size: 15px;
    font-weight: 500;
    color: var(--color-text);
    background: none;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    touch-action: manipulation;
  }

  button.selected {
    background: var(--color-bg-active);
    border-color: var(--color-primary);
  }

  button:disabled {
    cursor: default;
  }

  /* In place on PC, where nothing docks: the space before the lineup. */
  @media (min-width: 641px) {
    .ask {
      margin-bottom: 24px;
    }
  }

  @media (max-width: 640px) {
    button {
      flex-direction: column;
      gap: 0;
      min-width: 58px;
      padding: 0 6px;
      font-size: 13px;
    }
  }

  .error {
    margin-bottom: 16px;
  }

  .others {
    margin-bottom: 16px;
    font-size: 15px;
    color: var(--color-text-secondary);
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    list-style: none;
    color: var(--color-text);
  }
</style>
