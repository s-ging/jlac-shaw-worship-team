<script lang="ts">
  import ThemeField from './ThemeField.svelte'

  /** The month and its theme, which leaders edit here. The year's is in Admin. */
  let {
    month,
    monthName,
    monthTheme,
    onPrev,
    onNext,
    onSaved
  }: {
    /** YYYY-MM */
    month: string
    monthName: string
    monthTheme: string
    onPrev: () => void
    onNext: () => void
    /** Given to people who may edit, once the theme has loaded. */
    onSaved?: () => void | Promise<void>
  } = $props()

  let editing = $state(false)

  // The form belongs to one month.
  $effect(() => {
    void month
    editing = false
  })
</script>

<div class="month-header">
  <button class="nav-btn" onclick={onPrev} aria-label="Previous month">‹</button>
  <div class="month-info">
      <h2>{monthName}</h2>
      {#if !editing}
        <h1>{monthTheme}</h1>
        {#if onSaved}<button class="edit" onclick={() => (editing = true)}>{monthTheme ? 'Edit theme' : '+ Add theme'}</button>{/if}
      {/if}
  </div>
  <button class="nav-btn" onclick={onNext} aria-label="Next month">›</button>
</div>

{#if editing}
  <ThemeField
    period={month}
    label="{monthName} theme"
    theme={monthTheme}
    onCancel={() => (editing = false)}
    onSaved={async () => {
      await onSaved?.()
      editing = false
    }}
  />
{/if}

<style>
  .month-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 0 16px 0;
  }

  .month-header h1 {
    font-size: clamp(16px, 4vw, 24px);
    font-weight: 600;
    color: var(--color-text);
    text-align: center;
    flex: 1;
    margin: 0 8px;
  }

  .month-header h2 {
    font-size: clamp(16px, 3vw, 18px);
    font-weight: 400;
    color: var(--color-text-secondary);
    text-align: center;
    flex: 1;
    margin: 0 8px;
  }

  .month-info {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex: 1;
  }

  .nav-btn {
    background: none;
    border: none;
    font-size: clamp(20px, 5vw, 32px);
    padding: 4px 12px;
    cursor: pointer;
    color: var(--color-text-secondary);
    min-height: 44px;
    min-width: 44px;
    touch-action: manipulation;
  }

  .nav-btn:hover {
    color: var(--color-text);
  }

  .edit {
    min-height: 44px;
    padding: 0 12px;
    background: none;
    border: none;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-primary);
  }
</style>
