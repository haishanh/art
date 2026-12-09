<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let updatedLabel = $derived(
		new Date(data.artifact.updated_at).toLocaleString('en-US', {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'UTC'
		})
	);
</script>

<svelte:head>
	<title>{data.artifact.title}</title>
</svelte:head>

<article class="artifact-page">
	<header class="artifact-header">
		<h1>{data.artifact.title}</h1>
		<div class="artifact-meta">
			<time datetime={data.artifact.updated_at}>Updated {updatedLabel} UTC</time>
			{#if data.artifact.tags.length > 0}
				<ul class="tags" aria-label="Tags">
					{#each data.artifact.tags as tag (tag)}
						<li class="tag">{tag}</li>
					{/each}
				</ul>
			{/if}
		</div>
	</header>

	<div class="markdown-body">
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html data.html}
	</div>
</article>

<style>
	.artifact-page {
		max-width: 760px;
		margin: 0 auto;
		padding: 2.5rem 1.5rem 4rem;
		font-family:
			-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
		color: #18181b;
		line-height: 1.7;
	}

	.artifact-header {
		margin-bottom: 2rem;
		padding-bottom: 1.25rem;
		border-bottom: 1px solid #e4e4e7;
	}

	.artifact-header h1 {
		margin: 0 0 0.75rem;
		font-size: 2rem;
		line-height: 1.25;
		letter-spacing: -0.02em;
	}

	.artifact-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.875rem;
		color: #71717a;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.tag {
		padding: 0.15rem 0.55rem;
		border-radius: 9999px;
		background: #f4f4f5;
		color: #3f3f46;
		font-size: 0.75rem;
		font-weight: 500;
	}

	.markdown-body :global {
		h1,
		h2,
		h3,
		h4 {
			margin-top: 1.8em;
			margin-bottom: 0.6em;
			line-height: 1.3;
			letter-spacing: -0.015em;
		}

		h2 {
			padding-bottom: 0.3em;
			border-bottom: 1px solid #f4f4f5;
		}

		p,
		ul,
		ol,
		blockquote,
		pre,
		table {
			margin: 1em 0;
		}

		a {
			color: #2563eb;
			text-decoration: underline;
			text-underline-offset: 2px;
		}

		img {
			max-width: 100%;
			height: auto;
			border-radius: 0.5rem;
			display: block;
			margin: 1.25rem 0;
		}

		code {
			font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
			font-size: 0.9em;
			background: #f4f4f5;
			padding: 0.15em 0.35em;
			border-radius: 0.25rem;
		}

		pre {
			background: #18181b;
			color: #f4f4f5;
			padding: 1rem 1.25rem;
			border-radius: 0.5rem;
			overflow-x: auto;
		}

		pre code {
			background: transparent;
			padding: 0;
			color: inherit;
		}

		blockquote {
			margin-left: 0;
			padding: 0.25rem 1rem;
			border-left: 3px solid #d4d4d8;
			color: #52525b;
		}

		table {
			width: 100%;
			border-collapse: collapse;
			font-size: 0.925rem;
		}

		th,
		td {
			border: 1px solid #e4e4e7;
			padding: 0.5rem 0.75rem;
			text-align: left;
		}

		th {
			background: #fafafa;
			font-weight: 600;
		}

		hr {
			border: 0;
			border-top: 1px solid #e4e4e7;
			margin: 2rem 0;
		}
	}
</style>
