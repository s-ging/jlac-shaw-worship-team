<script lang="ts">
  let { message, onRetry } = $props<{
    message: string
    onRetry: () => void
  }>()
</script>

<div class="error-box" role="alert">
  <p>{message}</p>
  <button onclick={onRetry}>Try again</button>
</div>

<style>
  .error-box {
    padding: 48px 0;
    text-align: center;
  }

  p {
    font-size: 15px;
    margin-bottom: 16px;
  }

  button {
    min-height: 44px;
    padding: 0 20px;
    font-size: 15px;
    font-weight: 600;
    color: var(--color-on-primary);
    background: var(--color-primary);
    border: none;
    border-radius: var(--radius);
    touch-action: manipulation;
  }

  button:hover {
    background: var(--color-primary-hover);
  }
</style>
