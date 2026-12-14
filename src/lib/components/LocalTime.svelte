<script lang="ts">
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { DEFAULT_TIMEZONE, formatLocalTime, parseTimeZone } from '#lib/timezone.ts';

  interface Props {
    iso: string;
    dateOnly?: boolean;
    prefix?: string;
  }

  let { iso, dateOnly = false, prefix = '' }: Props = $props();
  let clientTimeZone = $state<string | null>(null);

  let serverTimeZone = $derived(
    typeof page.data.timeZone === 'string'
      ? (parseTimeZone(page.data.timeZone) ?? DEFAULT_TIMEZONE)
      : DEFAULT_TIMEZONE
  );

  onMount(() => {
    const browserTz = parseTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (browserTz && browserTz !== serverTimeZone) {
      clientTimeZone = browserTz;
    }
  });

  let timeZone = $derived(clientTimeZone ?? serverTimeZone);
  let label = $derived(formatLocalTime(iso, timeZone, dateOnly));
</script>

<time datetime={iso}>{prefix}{label}</time>
