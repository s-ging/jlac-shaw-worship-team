<script lang="ts">
  import type { RsvpStatus } from '$lib/types'

  /** Someone's RSVP beside their name: ✅ 🤔 ❌, or a quiet dash before they answer. */
  let { status }: { status: RsvpStatus | null } = $props()

  const MARKS: Record<RsvpStatus, { icon: string; text: string }> = {
    yes: { icon: '✅', text: 'Confirmed' },
    maybe: { icon: '🤔', text: 'Maybe' },
    no: { icon: '❌', text: "Can't make it" }
  }
  const text = $derived(status ? MARKS[status].text : 'No answer yet')
</script>

<span class="answer" class:none={!status} role="img" title={text} aria-label={text}>{status ? MARKS[status].icon : ''}</span>

<style>
  .answer {
    display: inline-block;
    min-width: 20px;
    text-align: center;
    font-size: 15px;
  }

  /* No answer yet: not an emoji competing with the ticks. */
  .none::before {
    content: '';
    display: inline-block;
    width: 10px;
    height: 2px;
    border-radius: 1px;
    background: var(--color-text-muted);
    vertical-align: middle;
  }
</style>
