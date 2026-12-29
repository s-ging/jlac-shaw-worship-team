<script lang="ts">
  /** One theme, for a month (YYYY-MM) or a year (YYYY). Saving writes its long event in Google Calendar. */
  let {
    period,
    label,
    theme,
    onSaved,
    onCancel
  }: {
    period: string
    label: string
    theme: string
    onSaved: (theme: string) => void | Promise<void>
    onCancel?: () => void
  } = $props()

  let text = $derived(theme)
  let saving = $state(false)
  let error = $state<string | null>(null)

  /** The app never deletes calendar events, so a theme can be changed here but not removed. */
  const emptied = $derived(Boolean(theme) && !text.trim())
  const unchanged = $derived(text.trim() === theme)

  async function save(e: SubmitEvent) {
    e.preventDefault()
    if (saving || emptied || unchanged) return
    saving = true
    error = null
    const after = text.trim()
    try {
      const res = await fetch('/api/themes', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ period, before: theme, after })
      })
      if (res.ok) await onSaved(after)
      else error = (await res.json().catch(() => null))?.message ?? "Couldn't save the theme. Try again."
    } catch {
      error = 'Network error. Check your connection and try again.'
    } finally {
      saving = false
    }
  }
</script>

<form onsubmit={save}>
  <label>
    {label}
    <input bind:value={text} placeholder="No theme set" maxlength="120" autocomplete="off" disabled={saving} />
  </label>
  {#if emptied}<p class="hint">To remove a theme, delete its event in Google Calendar</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <div class="actions">
    {#if onCancel}<button type="button" class="cancel" onclick={onCancel} disabled={saving}>Cancel</button>{/if}
    <button type="submit" class="save" disabled={saving || emptied || unchanged}>{saving ? 'Saving…' : 'Save theme'}</button>
  </div>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
    max-width: 456px;
    margin: 0 auto;
    padding-bottom: 20px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text-secondary);
  }

  input {
    width: 100%;
    /* 16px stops iOS Safari zooming on focus */
    font: 16px/1.2 var(--font-family);
    color: var(--color-text);
    padding: 9px 10px;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface);
  }

  input:focus {
    outline: none;
    border-color: var(--color-primary);
    box-shadow: 0 0 0 3px var(--color-bg-active);
  }

  .hint {
    font-size: 13px;
    color: var(--color-warning);
  }

  .error {
    font-size: 14px;
    color: var(--color-danger);
  }

  .actions {
    display: flex;
    gap: 8px;
  }

  .actions button {
    flex: 1;
    min-height: 44px;
    font-size: 15px;
    font-weight: 600;
    border-radius: var(--radius);
  }

  .cancel {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text);
  }

  .save {
    background: var(--color-primary);
    border: none;
    color: var(--color-on-primary);
  }

  button:disabled {
    opacity: 0.55;
  }
</style>
