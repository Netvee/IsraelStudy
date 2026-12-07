// Renders the PNG app icons from public/icons/icon.svg (uses the pre-installed Playwright/Chromium).
// Usage: node scripts/render-icons.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

// Playwright is not a project dependency: this uses the globally installed copy.
const { chromium } = createRequire(import.meta.url)('playwright');

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const svg = readFileSync(join(dir, 'icon.svg'), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();

async function render(file, size, maskable = false) {
  await page.setViewportSize({ width: size, height: size });
  const inner = maskable
    ? `<div style="width:100%;height:100%;background:#4A6B4E;display:flex;align-items:center;justify-content:center"><div style="width:80%;height:80%">${svg.replace('rx="112"', 'rx="0"')}</div></div>`
    : svg;
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${inner}<style>svg{width:100%;height:100%;display:block}</style></body></html>`,
  );
  await page.screenshot({ path: join(dir, file), omitBackground: true });
  console.log('wrote', file);
}

await render('icon-192.png', 192);
await render('icon-512.png', 512);
await render('icon-maskable-512.png', 512, true);
await render('apple-touch-icon.png', 180);
await browser.close();
