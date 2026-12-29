<!-- The month's Sundays, the week's heading and details, then its lineup, at the sizes they load in at. -->
<div role="status" aria-label="Loading the schedule">
  <div class="weeks">
    {#each { length: 4 } as _, i (i)}<div class="block"></div>{/each}
  </div>
  <div class="block heading"></div>
  <div class="block line"></div>
  <div class="block line"></div>
  <div class="rows">
    {#each { length: 7 } as _, i (i)}<div class="block line"></div>{/each}
  </div>
</div>

<style>
  .block {
    background: var(--color-border-soft);
    border-radius: var(--radius);
  }

  .weeks {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px;
    margin-bottom: 24px;
  }

  .weeks .block {
    height: 56px;
  }

  .heading {
    width: 60%;
    height: 24px;
    margin: 10px 0 18px;
  }

  .line {
    width: 75%;
    height: 14px;
    margin-bottom: 10px;
  }

  .rows {
    margin-top: 34px;
  }

  .rows .line {
    margin-bottom: 22px;
  }
</style>
