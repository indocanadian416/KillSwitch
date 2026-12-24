// Browser tests. Fixed clock (2026-12-24 12:00 UTC) and Toronto time zone unless a test says otherwise.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const list = JSON.parse(readFileSync(new URL('../../rules/platforms.json', import.meta.url))).platforms;
const NOW = new Date('2026-12-24T12:00:00Z');
const MAIN = ['entra', 'okta', 'github', 'aws', 'google'];

test.use({ timezoneId: 'America/Toronto', locale: 'en-CA' });

async function open(page) {
  const problems = [];
  page.on('pageerror', (e) => problems.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  await page.clock.install({ time: NOW });
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  // Capture what Copy puts on the clipboard, in every browser.
  await page.evaluate(() => {
    window.__copied = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } });
    window.print = () => { window.__printed = true; };
  });
  return problems;
}
async function add(page, id) {
  if (MAIN.includes(id)) await page.click(`#featured [data-platform="${id}"]`);
  else await page.selectOption('#more', id);
  await expect(page.locator(`#pf-${id}`)).toBeVisible();
}

test('page loads with no errors, one headline and every platform selectable', async ({ page }) => {
  const problems = await open(page);
  await expect(page).toHaveTitle(/KillSwitch/);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('#headline-text')).toHaveText('Choose the accounts that were hit');
  await expect(page.locator('#featured .pick')).toHaveCount(5);
  await expect(page.locator('#more optgroup')).toHaveCount(8);
  await expect(page.locator('#more option:not([value=""])')).toHaveCount(37);
  await expect(page.locator('#fallback')).toBeHidden();
  expect(problems).toEqual([]);
});

test('all 42 platforms open, show coverage, recommendation text and a vendor link, export, and remove', async ({ page }) => {
  test.slow();
  // Instant scrolling keeps this long test quick; smooth scrolling is covered by the other tests.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  for (const p of list) {
    await add(page, p.id);
    const sec = page.locator(`#pf-${p.id}`);
    await expect(sec.locator('.coverage')).toHaveText(/Full playbook|Partial playbook|Vendor links only/);
    await expect(sec.locator('.vendor-box .notice')).toContainText('These are recommendations, not instructions from');
    await expect(sec.locator('.vendor-box a').first()).toHaveAttribute('href', /^https:\/\//);
  }
  await page.click('#copy-note');
  const note = await page.evaluate(() => window.__copied);
  for (const p of list) expect(note).toContain(`== ${p.name} ==`);
  for (const p of list) {
    if (MAIN.includes(p.id)) await page.click(`#featured [data-platform="${p.id}"]`);
    else await page.click(`#added [data-platform="${p.id}"] .chip-x`);
    await expect(page.locator(`#pf-${p.id}`)).toHaveCount(0);
  }
  await expect(page.locator('#headline-text')).toHaveText('Choose the accounts that were hit');
});

test('picker: select resets, no duplicates, removing recorded steps asks first', async ({ page }) => {
  await open(page);
  await add(page, 'slack');
  await expect(page.locator('#more')).toHaveValue('');
  await expect(page.locator('#more option[value="slack"]')).toBeDisabled();
  await add(page, 'entra');
  await page.click('#sw-entra-disable-account');
  let asked = 0;
  page.once('dialog', (d) => { asked += 1; d.dismiss(); });
  await page.click('#featured [data-platform="entra"]');
  expect(asked).toBe(1);
  await expect(page.locator('#pf-entra')).toBeVisible();
  page.once('dialog', (d) => { asked += 1; d.accept(); });
  await page.click('#featured [data-platform="entra"]');
  expect(asked).toBe(2);
  await expect(page.locator('#pf-entra')).toHaveCount(0);
});

test('links-only platform shows Unknown and the headline stays a danger', async ({ page }) => {
  await open(page);
  await add(page, 'zoom');
  await expect(page.locator('#pf-zoom .badge')).toContainText('Unknown');
  await expect(page.locator('#headline')).toHaveAttribute('data-level', 'danger');
});

test('a token clock ends while the page is open', async ({ page }) => {
  await open(page);
  await add(page, 'entra');
  await page.click('#sw-entra-disable-account');
  await page.click('#sw-entra-revoke-sessions');
  const way = page.locator('#pf-entra [data-way="refresh-tokens"]');
  await expect(way.locator('.badge')).toContainText('Running out');
  await expect(way).toContainText('2 h left');
  await page.clock.fastForward(121 * 60 * 1000);
  await expect(way.locator('.badge')).toContainText('Needs proof');
});

test('unsafe order warns and says what to repeat', async ({ page }) => {
  await open(page);
  await add(page, 'entra');
  await page.click('#sw-entra-revoke-sessions');
  await page.clock.runFor(60 * 1000);
  await page.click('#sw-entra-disable-account');
  const way = page.locator('#pf-entra [data-way="refresh-tokens"]');
  await expect(way.locator('.order-warning')).toContainText('revoke sessions again');
  await expect(way.locator('.badge')).toContainText('Partly open');
});

async function fillProof(page, pid, { start, end, newest, connector = 'yes', result = 'clean', source = 'sentinel' }) {
  await page.selectOption(`#src-${pid}`, source);
  await page.fill(`#ws-${pid}`, start);
  await page.fill(`#we-${pid}`, end);
  await page.fill(`#ne-${pid}`, newest);
  await page.check(`input[name="conn-${pid}"][value="${connector}"]`);
  await page.check(`input[name="res-${pid}"][value="${result}"]`);
  await page.click(`#proof-${pid} button:has-text("Check proof")`);
}

test('proof closes an item only after the clock; redoing a step invalidates it; suspicious result changes the headline', async ({ page }) => {
  await open(page);
  await add(page, 'aws');
  // Local time is Toronto (UTC-5): 07:00 local is 12:00 UTC.
  await page.click('#sw-aws-deactivate-keys');
  await page.click('#sw-aws-deny-user');
  await page.clock.runFor(10 * 60 * 1000);
  await fillProof(page, 'aws', { start: '2026-12-24T06:30', end: '2026-12-24T07:09', newest: '2026-12-24T07:05' });
  await expect(page.locator('#proof-aws .ok-line')).toContainText('Proof accepted');
  const keys = page.locator('#pf-aws [data-way="access-keys"] .badge');
  await expect(keys).toContainText('Closed by your checks');
  // Redo a step after proof: that proof no longer counts.
  await page.click('#sw-aws-deactivate-keys');
  await page.click('#sw-aws-deactivate-keys');
  await expect(keys).toContainText('Needs proof');
  // Suspicious activity.
  await page.clock.runFor(5 * 60 * 1000);
  await fillProof(page, 'aws', { start: '2026-12-24T06:30', end: '2026-12-24T07:14', newest: '2026-12-24T07:13', result: 'suspicious' });
  await expect(page.locator('#headline-text')).toHaveText('Activity found. They may still be inside');
});

test('proof checks fail on their own: log behind, connector unsure, window too early', async ({ page }) => {
  await open(page);
  await add(page, 'okta');
  await page.click('#sw-okta-clear-sessions');
  await page.clock.runFor(10 * 60 * 1000);
  await fillProof(page, 'okta', { start: '2026-12-24T06:30', end: '2026-12-24T07:09', newest: '2026-12-24T02:00', source: 'own' });
  await expect(page.locator('#proof-okta .proof-checks .bad')).toHaveCount(1);
  await expect(page.locator('#proof-okta .proof-checks .bad')).toContainText('may be behind');
  await fillProof(page, 'okta', { start: '2026-12-24T06:30', end: '2026-12-24T07:09', newest: '2026-12-24T07:05', connector: 'unsure', source: 'own' });
  await expect(page.locator('#proof-okta .proof-checks .bad')).toContainText('Not sure');
  await fillProof(page, 'okta', { start: '2026-12-24T07:05', end: '2026-12-24T07:09', newest: '2026-12-24T07:05', source: 'own' });
  await expect(page.locator('#proof-okta .proof-checks .bad')).toContainText('starts after your first step');
});

test('searches fill the account safely and are marked not tested', async ({ page }) => {
  await open(page);
  await page.fill('#account', 'o\'brien"; <img src=x>@example.com');
  await add(page, 'entra');
  await page.selectOption('#src-entra', 'sentinel');
  const code = page.locator('#proof-entra pre code').nth(1);
  await expect(code).toContainText('"obrienimgsrc=x@example.com"');
  await expect(page.locator('#proof-entra')).toContainText('have not been run against live logs');
  await expect(page.locator('#proof-entra')).toContainText('not tested');
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
});

test('Copy and Print give the identical note', async ({ page }) => {
  await open(page);
  await page.fill('#account', 'jane@example.com');
  await add(page, 'google');
  await add(page, 'box');
  await page.click('#sw-google-reset-password');
  await page.click('#copy-note');
  const copied = await page.evaluate(() => window.__copied);
  await page.click('#print-note-btn');
  const printed = await page.locator('#print-note').textContent();
  expect(printed).toBe(copied);
  expect(copied).toContain('Account: jane@example.com');
  expect(copied).toMatch(/\(2026-12-24 12:00 UTC\)/);
  expect(copied).toContain('https://knowledge.workspace.google.com/');
});

test('secret guard clears secrets and explains why', async ({ page }) => {
  await open(page);
  await page.fill('#keyid', ['gh', 'p_', 'abcdefghijklmnopqrstuvwxyz0123456789'].join(''));
  await expect(page.locator('#keyid')).toHaveValue('');
  await expect(page.locator('#keyid-err')).toContainText('looks like a password, key or token');
  await page.fill('#keyid', 'AKIAIOSFODNN7EXAMPLE');
  await expect(page.locator('#keyid')).toHaveValue('AKIAIOSFODNN7EXAMPLE');
  await expect(page.locator('#keyid-err')).toBeEmpty();
});

test('nothing entered leaves the tab: no storage, cookies, URL changes or outside requests', async ({ page, context }) => {
  const hosts = new Set();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));
  await open(page);
  await page.fill('#account', 'jane@example.com');
  await add(page, 'github');
  await page.click('#sw-github-change-password');
  await page.selectOption('#src-github', 'sentinel');
  const state = await page.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, url: location.href }));
  expect(state.ls).toBe(0);
  expect(state.ss).toBe(0);
  expect(state.url).not.toContain('jane');
  expect(await context.cookies()).toEqual([]);
  for (const h of hosts) expect(['127.0.0.1:4173', 'raw.githubusercontent.com']).toContain(h);
});

test('keyboard: switches toggle with Space and keep a visible focus', async ({ page }) => {
  await open(page);
  await page.focus('#featured [data-platform="entra"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('#pf-entra')).toBeVisible();
  await page.focus('#sw-entra-disable-account');
  await page.keyboard.press('Space');
  await expect(page.locator('#sw-entra-disable-account')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#sw-entra-disable-account')).toBeFocused();
  // Move away and back with the keyboard, so the browser treats the focus as keyboard focus.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#sw-entra-disable-account')).toBeFocused();
  const outline = await page.locator('#sw-entra-disable-account').evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe('none');
});

test('a rules file that fails to load is named and the rest still work', async ({ page }) => {
  await page.route('**/rules/okta.json', (r) => r.fulfill({ status: 500, body: 'no' }));
  await open(page);
  await add(page, 'okta');
  await expect(page.locator('#pf-okta [role="alert"]')).toContainText('The rules for Okta could not be loaded');
  await add(page, 'github');
  await expect(page.locator('#pf-github .switch').first()).toBeVisible();
});

for (const width of [320, 390, 768, 1280]) {
  for (const scheme of ['dark', 'light']) {
    test(`no sideways scroll and 44px targets at ${width}px (${scheme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);
      await add(page, 'entra');
      await add(page, 'slack');
      await page.click('#sw-entra-disable-account');
      await page.selectOption('#src-entra', 'sentinel');
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => [...document.querySelectorAll('button, select, input[type=text], input[type=datetime-local], .pick')]
        .filter((el) => el.offsetParent).map((el) => { const r = el.getBoundingClientRect(); return { id: el.id || el.className, h: r.height, w: r.width }; })
        .filter((r) => r.h < 44 || r.w < 44));
      expect(small).toEqual([]);
    });
  }
}

test('200% zoom equivalent (640px wide) has no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 450 });
  await open(page);
  await add(page, 'aws');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
});

test('reduced motion turns off transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await add(page, 'entra');
  // The playbook can be redrawn when the live wording check returns, so read the style until it settles.
  await expect.poll(() => page.locator('#sw-entra-disable-account .switch-knob').evaluate((el) => getComputedStyle(el).transitionDuration)).toMatch(/^0s(, 0s)*$/);
});

test('404 page is served for unknown paths', async ({ page }) => {
  const res = await page.goto('./no-such-page');
  expect(res.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Page not found');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a printable checklist for all 42 platforms is shown', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('#fallback')).toBeVisible();
    await expect(page.locator('#fallback .nojs-pf')).toHaveCount(42);
    await expect(page.locator('#fallback')).toContainText('Block sign-in for the account');
  });
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });
test('works offline once loaded', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Service worker offline mode is checked in Chromium only.');
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.selectOption('#more', 'stripe');
  await expect(page.locator('#pf-stripe')).toBeVisible();
  await context.setOffline(false);
});
});

test('live wording check marks found and missing phrases in place, and stays silent on failure', async ({ page }) => {
  const sources = JSON.parse(readFileSync(new URL('../../rules/sources.json', import.meta.url))).sources;
  const revoke = sources.find((s) => s.id === 'ms-revoke-access');
  const tokens = sources.find((s) => s.id === 'ms-access-tokens');
  await page.route('https://raw.githubusercontent.com/**', (route) => {
    const url = route.request().url();
    if (url === revoke.raw) return route.fulfill({ status: 200, body: `intro ${revoke.phrase} more` });
    if (url === tokens.raw) return route.fulfill({ status: 200, body: 'this page was rewritten' });
    return route.fulfill({ status: 503, body: '' });
  });
  await open(page);
  await add(page, 'entra');
  await expect(page.locator('#pf-entra p.src[data-sid="ms-revoke-access"] .flag-ok').first()).toContainText('Wording still found today');
  await expect(page.locator('#pf-entra p.src[data-sid="ms-access-tokens"] .flag-danger').first()).toContainText('was not found today');
  await expect(page.locator('#pf-entra p.src[data-sid="ms-cae"] .phrase-flag')).toHaveCount(0);
});

test('if the browser blocks the clipboard, the note is shown selected for copying by hand', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('blocked'); } } }); });
  await add(page, 'okta');
  await page.click('#copy-note');
  await expect(page.locator('#copy-fallback')).toBeFocused();
  await expect(page.locator('#copy-fallback')).toHaveValue(/KILLSWITCH HANDOVER NOTE/);
  await expect(page.locator('#status')).toContainText('Copy was blocked');
});
