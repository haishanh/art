<script lang="ts">
	import { Check, Copy } from '@lucide/svelte';

	interface Props {
		getCode: () => string;
	}

	let { getCode }: Props = $props();
	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copyCode() {
		const text = getCode();
		if (!text) return;

		try {
			await navigator.clipboard.writeText(text);
			copied = true;
			clearTimeout(timer);
			timer = setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			// Ignore clipboard permission errors
		}
	}
</script>

<button
	type="button"
	class={['copy-code-btn', copied && 'copied']}
	aria-label={copied ? 'Copied' : 'Copy code'}
	title={copied ? 'Copied' : 'Copy code'}
	onclick={copyCode}
>
	{#if copied}
		<Check size={15} strokeWidth={2.2} aria-hidden="true" />
	{:else}
		<Copy size={15} strokeWidth={2} aria-hidden="true" />
	{/if}
</button>

<style>
	.copy-code-btn {
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: 1px solid rgba(240, 246, 252, 0.15);
		border-radius: 0.375rem;
		background: rgba(22, 27, 34, 0.85);
		color: #8b949e;
		cursor: pointer;
		opacity: 0.8;
		transition:
			opacity 120ms ease,
			color 120ms ease,
			border-color 120ms ease,
			background-color 120ms ease;
	}

	.copy-code-btn:hover,
	.copy-code-btn:focus-visible {
		opacity: 1;
		color: #f0f6fc;
		border-color: rgba(240, 246, 252, 0.3);
		background: rgba(33, 38, 45, 0.95);
	}

	.copy-code-btn.copied {
		opacity: 1;
		color: #3fb950;
		border-color: rgba(63, 185, 80, 0.45);
	}
</style>
