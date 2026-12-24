// Renders assets/img/og.svg to assets/img/og.png (1200x630) with the self-hosted font.
// Run: node scripts/make-og.mjs   (needs Playwright's Chromium)
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const svg = readFileSync(new URL('../assets/img/og.svg', import.meta.url), 'utf8');
const font = (w) => readFileSync(new URL(`../assets/fonts/barlow-semi-condensed-latin-${w}-normal.woff2`, import.meta.url)).toString('base64');
const css = [400, 600, 700].map((w) => `@font-face{font-family:'Barlow Semi Condensed';font-weight:${w};src:url(data:font/woff2;base64,${font(w)}) format('woff2')}`).join('');
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<!DOCTYPE html><html><head><style>${css}html,body{margin:0}</style></head><body>${svg}</body></html>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: new URL('../assets/img/og.png', import.meta.url).pathname });
await browser.close();
console.log('assets/img/og.png written');
