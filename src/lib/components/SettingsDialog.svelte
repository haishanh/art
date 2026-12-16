<script lang="ts">
  import { onMount } from 'svelte';
  import { BookOpen, Check, ChevronsUpDown, Palette, SlidersHorizontal, X } from '@lucide/svelte';
  import { Dialog, RadioGroup, Select, Tabs, mergeProps } from 'bits-ui';
  import type { ThemePreferences } from '#lib/theme.svelte.ts';
  import {
    APPEARANCE_OPTIONS,
    ARTICLE_FONT_OPTIONS,
    ARTICLE_WIDTH_OPTIONS,
    DARK_THEMES,
    LIGHT_THEMES,
    type AppearanceMode,
    type ArticleFont,
    type ArticleWidth,
    type DarkThemeId,
    type LightThemeId,
    type ThemeOption
  } from '#lib/themes.ts';
  import Tooltip from './Tooltip.svelte';

  interface Props {
    prefs: ThemePreferences;
    initialOpen?: boolean;
  }

  let { prefs, initialOpen = false }: Props = $props();

  let open = $state(false);
  let activeSection = $state<'themes' | 'reading'>('themes');
  let activeModeTab = $state<'light' | 'dark'>('dark');

  onMount(() => {
    if (initialOpen) {
      handleOpenChange(true);
    }
  });

  const appearanceItems = APPEARANCE_OPTIONS.map((o) => ({ value: o.value, label: o.label }));

  let appearanceLabel = $derived(
    APPEARANCE_OPTIONS.find((opt) => opt.value === prefs.appearance)?.label ?? 'System'
  );

  function handleOpenChange(nextOpen: boolean) {
    open = nextOpen;
    if (nextOpen) {
      activeModeTab = prefs.effectiveMode;
    }
  }

  function handleAppearanceChange(value: string) {
    if (value === 'system' || value === 'light' || value === 'dark') {
      prefs.setAppearance(value as AppearanceMode);
      activeModeTab = prefs.effectiveMode;
    }
  }

  function handleLightThemeChange(value: string) {
    prefs.setLightTheme(value as LightThemeId);
  }

  function handleDarkThemeChange(value: string) {
    prefs.setDarkTheme(value as DarkThemeId);
  }

  function handleArticleWidthChange(value: string) {
    if (value === 'standard' || value === 'wide' || value === 'full') {
      prefs.setArticleWidth(value as ArticleWidth);
    }
  }

  function handleArticleFontChange(value: string) {
    prefs.setArticleFont(value as ArticleFont);
  }
</script>

{#snippet themeGrid(
  themes: readonly ThemeOption[],
  value: string,
  mode: 'light' | 'dark',
  ariaLabel: string
)}
  <RadioGroup.Root
    {value}
    onValueChange={mode === 'light' ? handleLightThemeChange : handleDarkThemeChange}
    orientation="horizontal"
    class="art-theme-grid"
    aria-label={ariaLabel}
  >
    {#each themes as item (item.id)}
      <RadioGroup.Item value={item.id} class="art-theme-card">
        <span
          class="art-theme-swatch"
          style:background={item.preview.bg}
          style:border-color={item.preview.border}
          aria-hidden="true"
        >
          <span class="art-swatch-a" style:color={item.preview.accent}>A</span><span
            class="art-swatch-b"
            style:color={item.preview.text}
          >
            a
          </span>
        </span>
        <span class="art-theme-name">{item.name}</span>
      </RadioGroup.Item>
    {/each}
  </RadioGroup.Root>
{/snippet}

<Dialog.Root {open} onOpenChange={handleOpenChange}>
  <Tooltip label="Preferences" side="right">
    {#snippet trigger({ props: tooltipProps })}
      <Dialog.Trigger>
        {#snippet child({ props: dialogProps })}
          {@const mergedProps = mergeProps(tooltipProps, dialogProps)}
          <button {...mergedProps} type="button" class="floating-btn" aria-label="Open preferences">
            <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        {/snippet}
      </Dialog.Trigger>
    {/snippet}
  </Tooltip>

  <Dialog.Portal>
    <Dialog.Overlay class="art-settings-overlay" />
    <Dialog.Content class="art-settings-content">
      <Tabs.Root
        value={activeSection}
        onValueChange={(v) => {
          if (v === 'themes' || v === 'reading') activeSection = v;
        }}
        orientation="vertical"
        class="art-settings-layout"
      >
        <aside class="art-settings-sidebar">
          <Dialog.Title class="art-settings-title">Preferences</Dialog.Title>
          <Tabs.List class="art-settings-nav" aria-label="Preference sections">
            <Tabs.Trigger value="themes" class="art-settings-nav-item">
              <Palette size={16} strokeWidth={1.9} aria-hidden="true" />
              <span>Themes</span>
            </Tabs.Trigger>
            <Tabs.Trigger value="reading" class="art-settings-nav-item">
              <BookOpen size={16} strokeWidth={1.9} aria-hidden="true" />
              <span>Reading</span>
            </Tabs.Trigger>
          </Tabs.List>
        </aside>

        <div class="art-settings-main">
          <div class="art-settings-section-header">
            <h3 class="art-settings-section-title">
              {activeSection === 'themes' ? 'Themes' : 'Reading'}
            </h3>
            <Dialog.Close class="art-settings-close" aria-label="Close preferences">
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </Dialog.Close>
          </div>

          <Tabs.Content value="themes" class="art-settings-body">
            <div class="art-appearance-row">
              <span class="art-appearance-label" id="appearance-select-label">Appearance:</span>
              <Select.Root
                type="single"
                value={prefs.appearance}
                onValueChange={handleAppearanceChange}
                items={appearanceItems}
              >
                <Select.Trigger
                  class="art-select-trigger"
                  aria-labelledby="appearance-select-label"
                >
                  <span>{appearanceLabel}</span>
                  <ChevronsUpDown size={14} strokeWidth={2} aria-hidden="true" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content class="art-select-content" sideOffset={4}>
                    <Select.Viewport class="art-select-viewport">
                      {#each APPEARANCE_OPTIONS as option (option.value)}
                        <Select.Item
                          value={option.value}
                          label={option.label}
                          class="art-select-item"
                        >
                          {#snippet children({ selected })}
                            <span>{option.label}</span>
                            {#if selected}
                              <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                            {/if}
                          {/snippet}
                        </Select.Item>
                      {/each}
                    </Select.Viewport>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
            </div>

            <Tabs.Root
              value={activeModeTab}
              onValueChange={(v) => {
                if (v === 'light' || v === 'dark') activeModeTab = v;
              }}
              class="art-mode-tabs"
            >
              <Tabs.List class="art-mode-tabs-list" aria-label="Theme mode">
                <Tabs.Trigger value="light" class="art-mode-tab">
                  {prefs.effectiveMode === 'light' ? 'Light Mode (Active)' : 'Light Mode'}
                </Tabs.Trigger>
                <Tabs.Trigger value="dark" class="art-mode-tab">
                  {prefs.effectiveMode === 'dark' ? 'Dark Mode (Active)' : 'Dark Mode'}
                </Tabs.Trigger>
              </Tabs.List>

              <div class="art-theme-panel">
                <Tabs.Content value="light" class="art-mode-panel">
                  {@render themeGrid(LIGHT_THEMES, prefs.lightTheme, 'light', 'Light mode themes')}
                </Tabs.Content>

                <Tabs.Content value="dark" class="art-mode-panel">
                  {@render themeGrid(DARK_THEMES, prefs.darkTheme, 'dark', 'Dark mode themes')}
                </Tabs.Content>

                {#if activeModeTab !== prefs.effectiveMode}
                  <p class="art-mode-hint">
                    Applies whenever {activeModeTab === 'light' ? 'Light' : 'Dark'} Mode is active.
                  </p>
                {/if}
              </div>
            </Tabs.Root>
          </Tabs.Content>

          <Tabs.Content value="reading" class="art-settings-body">
            <div class="art-reading-group">
              <div class="art-reading-header">
                <span class="art-reading-label" id="article-width-label">Article width</span>
                <p class="art-reading-desc">
                  Choose how wide articles expand on desktop and laptop screens.
                </p>
              </div>

              <RadioGroup.Root
                value={prefs.articleWidth}
                onValueChange={handleArticleWidthChange}
                orientation="horizontal"
                class="art-width-grid"
                aria-labelledby="article-width-label"
              >
                {#each ARTICLE_WIDTH_OPTIONS as option (option.id)}
                  <RadioGroup.Item value={option.id} class="art-width-card">
                    <span class="art-width-preview" data-width={option.id} aria-hidden="true">
                      <span class="art-width-col">
                        <span class="art-width-line art-width-line-title"></span>
                        <span class="art-width-line"></span>
                        <span class="art-width-line art-width-line-short"></span>
                      </span>
                    </span>
                    <span class="art-width-name">{option.name}</span>
                    <span class="art-width-sub">{option.description}</span>
                  </RadioGroup.Item>
                {/each}
              </RadioGroup.Root>
            </div>

            <div class="art-reading-group">
              <div class="art-reading-header">
                <span class="art-reading-label" id="article-font-label">Font family</span>
                <p class="art-reading-desc">
                  Applied to article prose while keeping code monospace.
                </p>
              </div>

              <RadioGroup.Root
                value={prefs.articleFont}
                onValueChange={handleArticleFontChange}
                orientation="horizontal"
                class="art-font-grid"
                aria-labelledby="article-font-label"
              >
                {#each ARTICLE_FONT_OPTIONS as option (option.id)}
                  <RadioGroup.Item value={option.id} class="art-font-card">
                    <span
                      class="art-font-sample"
                      style:font-family={option.fontFamily}
                      aria-hidden="true"
                    >
                      Aa
                    </span>
                    <span class="art-font-name">{option.name}</span>
                    <span class="art-font-cat">{option.category}</span>
                  </RadioGroup.Item>
                {/each}
              </RadioGroup.Root>
            </div>
          </Tabs.Content>
        </div>
      </Tabs.Root>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  .floating-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 1.9rem;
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

  .floating-btn:hover,
  .floating-btn:focus-visible {
    color: var(--text);
    border-color: var(--border-quote);
    background: var(--surface);
    outline: none;
  }

  :global(.art-settings-overlay) {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(0, 0, 0, 0.48);
    backdrop-filter: blur(2px);
  }

  :global(.art-settings-content) {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 101;
    width: min(680px, calc(100vw - 2rem));
    height: min(540px, calc(100vh - 2rem));
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: 0.85rem;
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
    outline: none;
  }

  :global(.art-settings-layout) {
    display: flex;
    height: 100%;
  }

  .art-settings-sidebar {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: 164px;
    flex-shrink: 0;
    padding: 1.15rem 0.75rem;
    box-sizing: border-box;
    border-right: 1px solid var(--border-subtle);
  }

  :global(.art-settings-title) {
    margin: 0;
    padding: 0 0.65rem;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  :global(.art-settings-nav) {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  :global(.art-settings-nav-item) {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    width: 100%;
    padding: 0.48rem 0.8rem;
    border: none;
    border-radius: 9999px;
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.875rem;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  :global(.art-settings-nav-item:hover),
  :global(.art-settings-nav-item:focus-visible) {
    color: var(--text);
    background: var(--surface-subtle);
    outline: none;
  }

  :global(.art-settings-nav-item[data-state='active']) {
    background: color-mix(in srgb, var(--link) 14%, transparent);
    color: var(--link);
  }

  .art-settings-main {
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    padding: 1.1rem 1.35rem 1.4rem;
    box-sizing: border-box;
  }

  .art-settings-section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.1rem;
  }

  .art-settings-section-title {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--text);
  }

  :global(.art-settings-close) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: none;
    border-radius: 0.45rem;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  :global(.art-settings-close:hover),
  :global(.art-settings-close:focus-visible) {
    color: var(--text);
    background: var(--surface);
    outline: none;
  }

  :global(.art-settings-body) {
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
    outline: none;
  }

  :global(.art-settings-body[hidden]) {
    display: none;
  }

  .art-reading-group {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .art-reading-header {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .art-reading-label {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text);
  }

  .art-reading-desc {
    margin: 0;
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  :global(.art-width-grid) {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.85rem;
  }

  :global(.art-width-card) {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--text);
    font: inherit;
    cursor: pointer;
    outline: none;
  }

  .art-width-preview {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 4.5rem;
    padding: 0.6rem;
    box-sizing: border-box;
    border: 1.5px solid var(--border);
    border-radius: 0.65rem;
    background: var(--surface-subtle);
    transition:
      transform 120ms ease,
      box-shadow 120ms ease,
      border-color 120ms ease;
  }

  .art-width-col {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    height: 100%;
    justify-content: center;
  }

  .art-width-preview[data-width='standard'] .art-width-col {
    width: 52%;
  }

  .art-width-preview[data-width='wide'] .art-width-col {
    width: 74%;
  }

  .art-width-preview[data-width='full'] .art-width-col {
    width: 100%;
  }

  .art-width-line {
    display: block;
    height: 4px;
    width: 100%;
    border-radius: 9999px;
    background: var(--border-quote);
  }

  .art-width-line-title {
    height: 5px;
    width: 65%;
    background: var(--text-muted);
  }

  .art-width-line-short {
    width: 78%;
  }

  :global(.art-width-card:hover) .art-width-preview {
    transform: translateY(-1px);
  }

  :global(.art-width-card:focus-visible) .art-width-preview {
    box-shadow: 0 0 0 2.5px var(--link);
  }

  :global(.art-width-card[data-state='checked']) .art-width-preview {
    border-color: var(--link);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--link) 28%, transparent);
  }

  :global(.art-width-card[data-state='checked']) .art-width-line-title {
    background: var(--link);
  }

  .art-width-name {
    padding: 0.14rem 0.55rem;
    border-radius: 0.35rem;
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--text-muted);
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  :global(.art-width-card:hover) .art-width-name {
    color: var(--text);
  }

  :global(.art-width-card[data-state='checked']) .art-width-name {
    background: var(--link);
    color: #ffffff;
  }

  .art-width-sub {
    font-size: 0.72rem;
    color: var(--text-muted);
    text-align: center;
    line-height: 1.3;
  }

  :global(.art-font-grid) {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.75rem;
  }

  :global(.art-font-card) {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding: 0.7rem 0.5rem 0.65rem;
    border: 1.5px solid var(--border);
    border-radius: 0.65rem;
    background: var(--surface-subtle);
    color: var(--text);
    font: inherit;
    cursor: pointer;
    outline: none;
    transition:
      transform 120ms ease,
      box-shadow 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  :global(.art-font-card:hover) {
    transform: translateY(-1px);
    border-color: var(--border-quote);
  }

  :global(.art-font-card:focus-visible) {
    box-shadow: 0 0 0 2.5px var(--link);
  }

  :global(.art-font-card[data-state='checked']) {
    border-color: var(--link);
    background: color-mix(in srgb, var(--link) 8%, var(--surface-subtle));
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--link) 24%, transparent);
  }

  .art-font-sample {
    font-size: 1.45rem;
    font-weight: 500;
    line-height: 1.2;
    color: var(--text);
  }

  :global(.art-font-card[data-state='checked']) .art-font-sample {
    color: var(--link);
  }

  .art-font-name {
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--text);
    text-align: center;
  }

  .art-font-cat {
    font-size: 0.7rem;
    color: var(--text-muted);
  }

  .art-appearance-row {
    display: flex;
    align-items: center;
    gap: 0.65rem;
  }

  .art-appearance-label {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text);
  }

  :global(.art-select-trigger) {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-width: 8.5rem;
    padding: 0.4rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
    color: var(--text);
    font: inherit;
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    transition:
      border-color 120ms ease,
      background-color 120ms ease;
  }

  :global(.art-select-trigger:hover),
  :global(.art-select-trigger:focus-visible) {
    border-color: var(--border-quote);
    background: var(--surface);
    outline: none;
  }

  :global([data-bits-floating-content-wrapper]:has(.art-select-content)) {
    z-index: 110 !important;
  }

  :global(.art-select-content) {
    position: relative;
    z-index: 110;
    min-width: var(--bits-select-anchor-width);
    padding: 0.25rem;
    border: 1px solid var(--border);
    border-radius: 0.55rem;
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.24);
    outline: none;
  }

  :global(.art-select-viewport) {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
  }

  :global(.art-select-item) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.4rem 0.6rem;
    border-radius: 0.35rem;
    font-size: 0.85rem;
    color: var(--text);
    cursor: pointer;
    user-select: none;
    outline: none;
  }

  :global(.art-select-item[data-highlighted]) {
    background: var(--surface);
  }

  :global(.art-select-item[data-selected]) {
    font-weight: 600;
    color: var(--link);
  }

  :global(.art-mode-tabs) {
    display: flex;
    flex-direction: column;
    width: 100%;
  }

  :global(.art-mode-tabs-list) {
    display: flex;
    align-items: center;
    gap: 1.25rem;
    border-bottom: 1px solid var(--border);
  }

  :global(.art-mode-tab) {
    position: relative;
    padding: 0.5rem 0.1rem;
    margin-bottom: -1px;
    border: none;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    transition:
      color 120ms ease,
      border-color 120ms ease;
  }

  :global(.art-mode-tab:hover) {
    color: var(--text);
  }

  :global(.art-mode-tab:focus-visible) {
    color: var(--text);
    outline: none;
  }

  :global(.art-mode-tab[data-state='active']) {
    color: var(--text);
    border-bottom-color: var(--link);
  }

  .art-theme-panel {
    width: 100%;
    padding-top: 1.1rem;
  }

  :global(.art-mode-panel) {
    outline: none;
  }

  :global(.art-theme-grid) {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1rem 0.85rem;
  }

  :global(.art-theme-card) {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--text);
    font: inherit;
    cursor: pointer;
    outline: none;
  }

  .art-theme-swatch {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    aspect-ratio: 4 / 3;
    border: 1.5px solid;
    border-radius: 0.7rem;
    font-size: 1.85rem;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1;
    user-select: none;
    transition:
      transform 120ms ease,
      box-shadow 120ms ease,
      border-color 120ms ease;
  }

  :global(.art-theme-card:hover) .art-theme-swatch {
    transform: translateY(-1px);
  }

  :global(.art-theme-card:focus-visible) .art-theme-swatch {
    box-shadow: 0 0 0 2.5px var(--link);
  }

  :global(.art-theme-card[data-state='checked']) .art-theme-swatch {
    border-color: var(--link) !important;
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--link) 28%, transparent);
  }

  .art-theme-name {
    padding: 0.14rem 0.55rem;
    border-radius: 0.35rem;
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--text-muted);
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  :global(.art-theme-card:hover) .art-theme-name {
    color: var(--text);
  }

  :global(.art-theme-card[data-state='checked']) .art-theme-name {
    background: var(--link);
    color: #ffffff;
  }

  .art-mode-hint {
    margin: 0.9rem 0 0;
    text-align: center;
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  @media (max-width: 580px) {
    :global(.art-settings-content) {
      height: min(680px, calc(100vh - 2rem));
    }

    :global(.art-settings-layout) {
      flex-direction: column;
      min-height: 0;
    }

    .art-settings-sidebar {
      width: auto;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 0.75rem 1rem;
      border-right: none;
      border-bottom: 1px solid var(--border-subtle);
    }

    :global(.art-settings-title) {
      padding: 0;
    }

    :global(.art-settings-nav) {
      flex-direction: row;
    }

    :global(.art-settings-nav-item) {
      width: auto;
      padding: 0.4rem 0.7rem;
    }

    :global(.art-theme-grid) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .art-width-preview {
      height: 3.5rem;
      padding: 0.45rem;
    }

    :global(.art-font-grid) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
