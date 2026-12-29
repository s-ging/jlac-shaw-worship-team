<script lang="ts">
  import Icon from './Icon.svelte'

  /** The month and its themes. Leaders edit both themes here; saving writes to their long calendar events. */
  let {
    month,
    monthName,
    monthTheme,
    yearTheme,
    onPrev,
    onNext,
    onSaved
  }: {
    /** YYYY-MM */
    month: string
    monthName: string
    monthTheme: string
    yearTheme: string
    onPrev: () => void
    onNext: () => void
    /** Given to people who may edit, once the themes have loaded. */
    onSaved?: () => void | Promise<void>
  } = $props()

  const year = $derived(month.slice(0, 4))

  let editing = $state(false)
  let saving = $state(false)
  let error = $state<string | null>(null)
  let fields = $state<{ period: string; label: string; before: string; after: string }[]>([])

  // The form belongs to one month.
  $effect(() => {
    void month
    editing = false
  })

  function start() {
    fields = [
      { period: month, label: `${monthName} theme`, before: monthTheme, after: monthTheme },
      { period: year, label: `${year} theme`, before: yearTheme, after: yearTheme }
    ]
    error = null
    editing = true
  }

  /** The app never deletes calendar events, so a theme can be changed here but not removed. */
  const emptied = $derived(fields.some((f) => f.before && !f.after.trim()))

  async function save() {
    if (saving || emptied) return
    saving = true
    error = null
    try {
      for (const field of fields) {
        const after = field.after.trim()
        if (after === field.before) continue
        const res = await fetch('/api/themes', {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ period: field.period, before: field.before, after })
        })
        if (!res.ok) {
          error = (await res.json().catch(() => null))?.message ?? "Couldn't save the theme. Try again."
          return
        }
        // Saved, so trying again after the other one fails doesn't send it twice.
        field.before = after
      }
      await onSaved?.()
      editing = false
    } catch {
      error = 'Network error. Check your connection and try again.'
    } finally {
      saving = false
    }
  }
</script>

<div class="month-header">
  <button class="arrow" onclick={onPrev} aria-label="Previous month"><Icon name="left" /></button>
  <h1>{monthName}</h1>
  <button class="arrow" onclick={onNext} aria-label="Next month"><Icon name="right" /></button>
</div>

{#if editing}
  <form
    onsubmit={(e) => {
      e.preventDefault()
      save()
    }}
  >
    {#each fields as field (field.period)}
      <label>
        <span>{field.label}</span>
        <input bind:value={field.after} maxlength="120" autocomplete="off" disabled={saving} />
      </label>
    {/each}
    {#if emptied}<p class="hint">To remove a theme, delete its event in Google Calendar</p>{/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <div class="actions">
      <button type="button" class="btn" onclick={() => (editing = false)} disabled={saving}>Cancel</button>
      <button type="submit" class="btn primary" disabled={saving || emptied}>{saving ? 'Saving…' : 'Save themes'}</button>
    </div>
  </form>
{:else if monthTheme || yearTheme || onSaved}
  <div class="themes">
    {#if monthTheme || yearTheme}
      <dl>
        {#if monthTheme}<div><dt>Month theme</dt><dd>{monthTheme}</dd></div>{/if}
        {#if yearTheme}<div><dt>{year} theme</dt><dd>{yearTheme}</dd></div>{/if}
      </dl>
    {/if}
    {#if onSaved}<button class="edit" onclick={start}>{monthTheme || yearTheme ? 'Edit themes' : 'Add themes'}</button>{/if}
  </div>
{/if}

<style>
  .month-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    /* Lines the arrows up with the column's edges, past their tap area. */
    margin: 0 -12px;
  }

  h1 {
    font-size: 15px;
    font-weight: 600;
  }

  .arrow {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    background: none;
    border: none;
    color: var(--color-text-secondary);
    touch-action: manipulation;
  }

  .arrow:hover {
    color: var(--color-text);
  }

  .themes {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 8px;
    font-size: 15px;
  }

  dl div {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
  }

  dt,
  label span {
    color: var(--color-text-secondary);
  }

  .edit {
    flex: none;
    min-height: 44px;
    margin: 0 -8px 0 auto;
    padding: 0 8px;
    font-size: 15px;
    font-weight: 500;
    color: var(--color-primary);
    background: none;
    border: none;
    border-radius: var(--radius);
  }

  .edit:hover {
    background: var(--color-bg-hover);
  }

  form {
    display: grid;
    gap: 12px;
    max-width: 528px;
    margin: 8px auto 24px;
  }

  label {
    display: grid;
    gap: 4px;
    font-size: 15px;
    font-weight: 500;
  }

  input {
    width: 100%;
    min-height: 44px;
    padding: 0 12px;
    /* 16px stops iOS Safari zooming on focus */
    font: 16px/1.2 var(--font-family);
    color: var(--color-text);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
  }

  .hint {
    font-size: 13px;
    color: var(--color-warning);
  }

  .actions {
    display: flex;
    gap: 8px;
  }

  .actions button {
    flex: 1;
  }
</style>
