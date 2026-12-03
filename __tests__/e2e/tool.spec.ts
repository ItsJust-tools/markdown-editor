import { expect, test } from '@playwright/test';

test('renders markdown document in the preview', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('markdown-preview').waitFor();

  const preview = page.getByTestId('markdown-preview');
  await expect(preview.locator('h1')).toHaveText('Markdown Editor');

  const editor = page.getByTestId('markdown-editor-input');
  await editor.fill('# New Title\n\nSome **bold** text with a [link](https://itsjust.tools).');

  await expect(preview.locator('h1#new-title')).toHaveText('New Title');
  await expect(preview.locator('strong')).toHaveText('bold');
  await expect(preview.locator('a')).toHaveAttribute('href', 'https://itsjust.tools');
});

test('switches view modes from the toolbar', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByTestId('markdown-editor-input');
  const preview = page.getByTestId('markdown-preview');

  await expect(editor).toBeVisible();
  await expect(preview).toBeVisible();

  await page.getByTestId('view-editor').click();
  await expect(editor).toBeVisible();
  await expect(preview).toBeHidden();

  await page.getByTestId('view-preview').click();
  await expect(editor).toBeHidden();
  await expect(preview).toBeVisible();

  await page.getByTestId('view-split').click();
  await expect(editor).toBeVisible();
  await expect(preview).toBeVisible();
});

test('updates document statistics while typing', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByTestId('markdown-editor-input');
  await editor.fill('one two three four five six seven eight nine ten');
  await expect(page.getByTestId('stat-words')).toHaveText('10');
  await expect(page.getByTestId('stat-characters')).toHaveText('48');
});

test('loads presets from the toolbar select', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('preset-select').selectOption('features');
  const preview = page.getByTestId('markdown-preview');
  await expect(preview.locator('h1#feature-tour')).toHaveText('Feature Tour');
  await expect(preview.locator('table')).toBeVisible();
  await expect(preview.locator('pre code.language-js')).toBeVisible();
});

test('copies html to the clipboard', async ({ page, context }) => {
  await page.goto('/');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByTestId('btn-copy-html').click();
  await expect
    .poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).includes('<h1'))
    .toBe(true);
});

test('toggles sync scroll from the toolbar', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByTestId('btn-sync-scroll');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

test('clears the editor and shows the empty state', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('btn-clear').click();
  await expect(page.getByTestId('preview-empty')).toBeVisible();
});
