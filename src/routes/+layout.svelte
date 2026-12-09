<script lang="ts">
	import 'allo-font/allo.css';
	import '@fontsource-variable/jetbrains-mono/index.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

<style>
	:global(body) {
		font-family: 'Allo', system-ui, sans-serif;
	}

	:global(code, pre, kbd, samp) {
		font-family:
			'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
	}
</style>
