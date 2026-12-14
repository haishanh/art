import { expect, test, type Page } from '@playwright/test';

const adminPassword = process.env.ADMIN_PASSWORD ?? 'playwright-smoke';

async function signIn(page: Page, targetPath: string) {
  await page.goto(`/login?next=${encodeURIComponent(targetPath)}`);
  if (!page.url().includes('/login')) return;

  await page.locator('input[type="password"]').fill(adminPassword);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

test('markdown kitchen sink prose, callouts, math, and mermaid lightbox styles', async ({
  page
}) => {
  await signIn(page, '/e/markdown-kitchen-sink');

  // Callout: non-transparent background, visible border, accented title + icon
  const callout = page.locator('.markdown-body .callout').first();
  await expect(callout).toBeVisible();
  await expect(callout.locator('.callout-title .callout-icon svg')).toBeVisible();
  const calloutStyles = await callout.evaluate((el) => {
    const cs = getComputedStyle(el);
    const title = el.querySelector('.callout-title');
    const titleColor = title ? getComputedStyle(title).color : '';
    const bodyColor = getComputedStyle(document.body).color;
    return {
      bg: cs.backgroundColor,
      borderWidth: parseFloat(cs.borderTopWidth),
      borderColor: cs.borderTopColor,
      titleColor,
      bodyColor
    };
  });
  expect(calloutStyles.bg).not.toBe('rgba(0, 0, 0, 0)');
  expect(calloutStyles.borderWidth).toBeGreaterThan(0);
  expect(calloutStyles.borderColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(calloutStyles.titleColor).not.toBe(calloutStyles.bodyColor);

  // Blockquote: visible left accent border
  const blockquote = page.locator('.markdown-body blockquote').first();
  await expect(blockquote).toBeVisible();
  const quoteBorder = await blockquote.evaluate((el) => parseFloat(getComputedStyle(el).borderLeftWidth));
  expect(quoteBorder).toBeGreaterThanOrEqual(2);

  // Code block & table
  await expect(page.locator('.markdown-body .code-block pre').first()).toBeVisible();
  const tableHeaderBg = await page
    .locator('.markdown-body table th')
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(tableHeaderBg).not.toBe('rgba(0, 0, 0, 0)');

  // KaTeX math
  const katexBox = await page.locator('.markdown-body .katex').first().boundingBox();
  expect(katexBox && katexBox.width > 0 && katexBox.height > 0).toBe(true);

  // Mermaid diagram + lightbox pan/zoom dialog
  const diagram = page.locator('.markdown-body .mermaid-diagram').first();
  const svgBox = await diagram.locator('svg.pele').boundingBox();
  expect(svgBox && svgBox.width > 50 && svgBox.height > 20).toBe(true);

  await diagram.click();
  await expect(page.locator('.art-lightbox-dialog')).toBeVisible();
  await expect(page.locator('.art-lightbox-zoom-bar')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.art-lightbox-dialog')).toBeHidden();
});
