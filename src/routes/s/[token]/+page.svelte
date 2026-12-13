<script lang="ts">
  import ArticleLayout from '#lib/components/ArticleLayout.svelte';
  import LocalTime from '#lib/components/LocalTime.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>{data.share.title}</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<ArticleLayout toc={data.toc} html={data.html} htmlArtifact={data.htmlArtifact}>
  {#snippet header()}
    <div class="snapshot-bar">
      <span class="snapshot-badge">Shared snapshot</span>
      <LocalTime iso={data.share.created_at} prefix="Captured " />
    </div>
    <h1>{data.share.title}</h1>
  {/snippet}
</ArticleLayout>

<style>
  .snapshot-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
    margin-bottom: 0.75rem;
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .snapshot-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.15rem 0.55rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-size: 0.72rem;
    font-weight: 500;
    letter-spacing: 0.01em;
  }
</style>
