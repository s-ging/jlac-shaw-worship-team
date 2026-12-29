<script lang="ts">
  /** Text kept to one line. When it doesn't fit, tapping it shows the rest. */
  let { text }: { text: string } = $props()

  let el = $state<HTMLElement>()
  let width = $state(0)
  let cut = $state(false)
  let open = $state(false)

  $effect(() => {
    void text
    open = false
  })
  $effect(() => {
    void [text, width]
    if (el && !open) cut = el.scrollWidth > el.clientWidth
  })
</script>

{#if cut}
  <button type="button" class:open aria-expanded={open} onclick={() => (open = !open)} bind:this={el} bind:clientWidth={width}>{text}</button>
{:else}
  <span bind:this={el} bind:clientWidth={width}>{text}</span>
{/if}

<style>
  button,
  span {
    display: block;
    min-width: 0;
    max-width: 100%;
    font: inherit;
    text-align: left;
    color: inherit;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  button {
    /* A bigger tap area that takes no more room. */
    margin: -10px 0;
    padding: 10px 0;
    background: none;
    border: none;
  }

  .open {
    white-space: normal;
    overflow-wrap: anywhere;
  }
</style>
