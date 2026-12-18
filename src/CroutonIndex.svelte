<script>
  import croutonWebp from '../crouton.webp';
</script>

<main class="original-index">
  <div class="original-strip" aria-label="21 croutons">
    {#each Array(21) as _}
      <span
        aria-hidden="true"
        style={`background-image: url("${croutonWebp}")`}
      ></span>
    {/each}
  </div>

  <a class="original-contact" href="mailto:crouton@crouton21.net">
    crouton@crouton21.net
  </a>

  <footer class="original-footer">
    <a href="mailto:webmaster@crouton21.net">webmaster@crouton21.net</a>
  </footer>
</main>
