<script lang="ts">
  import { onMount } from 'svelte';

  interface Props {
    iso: string;
    dateOnly?: boolean;
    prefix?: string;
  }

  let { iso, dateOnly = false, prefix = '' }: Props = $props();
  let mounted = $state(false);

  onMount(() => {
    mounted = true;
  });

  let utcLabel = $derived(
    dateOnly
      ? new Date(iso).toLocaleDateString('en-US', {
          dateStyle: 'medium',
          timeZone: 'UTC'
        })
      : `${new Date(iso).toLocaleString('en-US', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'UTC'
        })} UTC`
  );

  let label = $derived(
    mounted
      ? dateOnly
        ? new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' })
        : new Date(iso).toLocaleString(undefined, {
            dateStyle: 'medium',
            timeStyle: 'short'
          })
      : utcLabel
  );
</script>

<time datetime={iso}>{prefix}{label}</time>
