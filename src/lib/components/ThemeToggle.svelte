<script lang="ts">
	import { Monitor, Moon, Sun } from '@lucide/svelte';
	import type { Attachment } from 'svelte/attachments';

	type ThemePreference = 'system' | 'light' | 'dark';

	let theme = $state<ThemePreference>('system');

	const labels: Record<ThemePreference, string> = {
		system: 'Theme: System (click to switch to Light)',
		light: 'Theme: Light (click to switch to Dark)',
		dark: 'Theme: Dark (click to switch to System)'
	};

	const syncFromDocument: Attachment<HTMLButtonElement> = () => {
		const attr = document.documentElement.dataset.theme;
		if (attr === 'light' || attr === 'dark') {
			theme = attr;
		}
	};

	function cycleTheme() {
		const next: ThemePreference =
			theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';
		theme = next;

		if (next === 'system') {
			delete document.documentElement.dataset.theme;
			try {
				localStorage.removeItem('theme');
			} catch {
				// Ignore storage errors
			}
		} else {
			document.documentElement.dataset.theme = next;
			try {
				localStorage.setItem('theme', next);
			} catch {
				// Ignore storage errors
			}
		}
	}
</script>

<button
	type="button"
	class="theme-toggle"
	aria-label={labels[theme]}
	title={labels[theme]}
	onclick={cycleTheme}
	{@attach syncFromDocument}
>
	{#if theme === 'light'}
		<Sun size={16} strokeWidth={2} aria-hidden="true" />
	{:else if theme === 'dark'}
		<Moon size={16} strokeWidth={2} aria-hidden="true" />
	{:else}
		<Monitor size={16} strokeWidth={2} aria-hidden="true" />
	{/if}
</button>

<style>
	.theme-toggle {
		position: fixed;
		top: 1rem;
		right: 1rem;
		z-index: 50;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 9999px;
		background: var(--bg);
		color: var(--text-muted);
		cursor: pointer;
		transition:
			color 120ms ease,
			border-color 120ms ease,
			background-color 120ms ease;
	}

	.theme-toggle:hover,
	.theme-toggle:focus-visible {
		color: var(--text);
		border-color: var(--border-quote);
		background: var(--surface);
	}
</style>
