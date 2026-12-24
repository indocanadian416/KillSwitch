import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluatePlatform, evaluateWay, countStates, headline, checkProof, isStale, fillQuery, cleanForQuery, looksLikeSecret } from '../../assets/js/engine.js';

const rules = (id) => JSON.parse(readFileSync(new URL(`../../rules/${id}.json`, import.meta.url), 'utf8'));
const NOW = Date.parse(JSON.parse(readFileSync(new URL('../fixtures/clock.json', import.meta.url))).now);
const MIN = 60000;
const way = (res, id) => res.find((r) => r.id === id);
const done = (pairs) => Object.fromEntries(pairs.map(([id, at]) => [id, { done: true, at }]));
const entra = rules('entra');

test('nothing done: every Entra way is open and the headline is a danger', () => {
  const res = evaluatePlatform(entra, {}, NOW);
  assert.ok(res.every((r) => r.state === 'open'));
  const h = headline(countStates(res), false, true);
  assert.equal(h.level, 'danger');
  assert.match(h.text, /may still be open/);
});

test('no platform selected gives the idle headline', () => {
  assert.equal(headline(countStates([]), false, false).level, 'idle');
});

test('unsafe order: revoking sessions before blocking sign-in is partly open with a warning', () => {
  const steps = done([['revoke-sessions', NOW - 200 * MIN], ['disable-account', NOW - 190 * MIN]]);
  const r = way(evaluatePlatform(entra, steps, NOW), 'refresh-tokens');
  assert.equal(r.state, 'partly');
  assert.equal(r.orderWarnings.length, 1);
  assert.match(r.orderWarnings[0].why, /revoke sessions again/);
});

test('repeating the step in the safe order clears the warning', () => {
  const steps = done([['disable-account', NOW - 190 * MIN], ['revoke-sessions', NOW - 180 * MIN]]);
  const r = way(evaluatePlatform(entra, steps, NOW), 'refresh-tokens');
  assert.equal(r.orderWarnings.length, 0);
  assert.equal(r.state, 'needs-proof');
});

test('token clock: running out while the access token can still be alive, then needs proof', () => {
  const steps = done([['disable-account', NOW - 40 * MIN], ['revoke-sessions', NOW - 30 * MIN]]);
  const r = way(evaluatePlatform(entra, steps, NOW), 'refresh-tokens');
  assert.equal(r.state, 'running');
  assert.equal(r.clocks[0].remaining, 90 * MIN);
  const later = way(evaluatePlatform(entra, steps, NOW + 91 * MIN), 'refresh-tokens');
  assert.equal(later.state, 'needs-proof');
});

test('a clock ending while the page is open changes the state on the next tick', () => {
  const steps = done([['disable-account', NOW - 130 * MIN], ['revoke-sessions', NOW - 119 * MIN]]);
  assert.equal(way(evaluatePlatform(entra, steps, NOW), 'refresh-tokens').state, 'running');
  assert.equal(way(evaluatePlatform(entra, steps, NOW + 2 * MIN), 'refresh-tokens').state, 'needs-proof');
});

test('app sessions are never closed while tokens that can reopen them are alive', () => {
  const steps = done([['disable-account', NOW - 20 * MIN], ['revoke-sessions', NOW - 10 * MIN], ['end-app-sessions', NOW - 5 * MIN]]);
  const proof = { accepted: true, at: NOW, windowStart: NOW - 60 * MIN, windowEnd: NOW };
  const r = way(evaluatePlatform(entra, steps, NOW, proof), 'app-sessions');
  assert.equal(r.state, 'running');
});

test('closed only when action done, clocks ended and proof window ends after both', () => {
  const steps = done([['disable-account', NOW - 300 * MIN], ['revoke-sessions', NOW - 290 * MIN]]);
  const clockEnd = NOW - 170 * MIN;
  const good = { accepted: true, at: NOW, windowStart: NOW - 301 * MIN, windowEnd: NOW - 10 * MIN };
  assert.equal(way(evaluatePlatform(entra, steps, NOW, good), 'refresh-tokens').state, 'closed');
  const endsBeforeClock = { ...good, windowEnd: clockEnd - MIN };
  assert.equal(way(evaluatePlatform(entra, steps, NOW, endsBeforeClock), 'refresh-tokens').state, 'needs-proof');
  const startsLate = { ...good, windowStart: NOW - 285 * MIN };
  assert.equal(way(evaluatePlatform(entra, steps, NOW, startsLate), 'refresh-tokens').state, 'needs-proof');
});

test('redoing a step after proof makes that proof stop counting', () => {
  const proof = { accepted: true, at: NOW - 10 * MIN, windowStart: NOW - 400 * MIN, windowEnd: NOW - 10 * MIN };
  const before = done([['disable-account', NOW - 300 * MIN], ['revoke-sessions', NOW - 290 * MIN]]);
  assert.equal(way(evaluatePlatform(entra, before, NOW, proof), 'refresh-tokens').state, 'closed');
  const redone = done([['disable-account', NOW - 300 * MIN], ['revoke-sessions', NOW - 5 * MIN]]);
  assert.notEqual(way(evaluatePlatform(entra, redone, NOW + 200 * MIN, proof), 'refresh-tokens').state, 'closed');
});

test('two clocks on one item: Google sessions stay running until the later clock ends', () => {
  const g = rules('google');
  const steps = done([['end-sso', NOW - 100 * MIN], ['reset-password', NOW - 50 * MIN], ['reset-cookies', NOW - 20 * MIN]]);
  const r = way(evaluatePlatform(g, steps, NOW), 'google-sessions');
  assert.equal(r.clocks.length, 2);
  assert.equal(r.state, 'running');
  assert.equal(way(evaluatePlatform(g, steps, NOW + 15 * MIN), 'google-sessions').state, 'running');
  assert.equal(way(evaluatePlatform(g, steps, NOW + 41 * MIN), 'google-sessions').state, 'needs-proof');
});

test('Google: resetting cookies before ending SSO warns only if SSO was ended later', () => {
  const g = rules('google');
  const noSso = done([['reset-password', NOW - 200 * MIN], ['reset-cookies', NOW - 190 * MIN]]);
  assert.equal(way(evaluatePlatform(g, noSso, NOW), 'google-sessions').orderWarnings.length, 0);
  const late = done([['reset-password', NOW - 200 * MIN], ['reset-cookies', NOW - 190 * MIN], ['end-sso', NOW - 180 * MIN]]);
  assert.equal(way(evaluatePlatform(g, late, NOW), 'google-sessions').orderWarnings.length, 1);
});

test('AWS: revoking role sessions before cutting off the user is an unsafe order', () => {
  const a = rules('aws');
  const steps = done([['revoke-role-sessions', NOW - 100 * MIN], ['deactivate-keys', NOW - 90 * MIN]]);
  const r = way(evaluatePlatform(a, steps, NOW), 'role-sessions');
  assert.equal(r.state, 'partly');
  assert.match(r.orderWarnings[0].why, /assume the role again/);
});

test('unconfirmed behaviour shows Unknown even when the step is done', () => {
  const o = rules('okta');
  const r = way(evaluatePlatform(o, done([['clear-sessions', NOW - 100 * MIN]]), NOW), 'app-sessions');
  assert.equal(r.state, 'unknown');
  assert.match(r.reason, /Assume/);
});

test('vendor-links-only platforms count as Unknown and never look clear', () => {
  const s = rules('slack');
  const res = evaluatePlatform(s, {}, NOW, { accepted: true, at: NOW, windowStart: 0, windowEnd: NOW });
  assert.equal(res.length, 1);
  assert.equal(res[0].state, 'unknown');
  assert.equal(headline(countStates(res), false, true).level, 'danger');
});

test('a rules file that failed to load counts as Unknown', () => {
  const res = evaluatePlatform({ failed: true }, {}, NOW);
  assert.equal(res[0].state, 'unknown');
});

test('suspicious activity overrides every other headline', () => {
  const h = headline({ open: 0, partly: 0, unknown: 0, running: 0, 'needs-proof': 0, closed: 3, total: 3 }, true, true);
  assert.equal(h.text, 'Activity found. They may still be inside');
});

test('all closed headline says "closed by your checks"', () => {
  const h = headline({ open: 0, partly: 0, unknown: 0, running: 0, 'needs-proof': 0, closed: 4, total: 4 }, false, true);
  assert.equal(h.text, 'All 4 closed by your checks');
  assert.doesNotMatch(h.text, /safe|secure|removed/i);
});

// ---- proof gate: each check failing on its own
const steps = done([['disable-account', NOW - 300 * MIN], ['revoke-sessions', NOW - 290 * MIN]]);
const base = { source: 'sentinel', windowStart: NOW - 310 * MIN, windowEnd: NOW - 10 * MIN, newestEntry: NOW - 15 * MIN, connector: 'yes', result: 'clean' };
const failed = (r) => r.checks.filter((c) => !c.ok).map((c) => c.id);

test('proof passes when all four checks pass', () => {
  const r = checkProof(base, steps, NOW);
  assert.equal(r.ok, true, JSON.stringify(r.checks));
});
test('proof fails alone: log 5 hours behind', () => {
  assert.deepEqual(failed(checkProof({ ...base, newestEntry: base.windowEnd - 300 * MIN }, steps, NOW)), ['fresh']);
});
test('proof fails alone: connector "Not sure"', () => {
  const r = checkProof({ ...base, connector: 'unsure' }, steps, NOW);
  assert.deepEqual(failed(r), ['connector']);
  assert.match(r.checks.find((c) => c.id === 'connector').text, /Not sure/);
});
test('proof fails alone: window starts after the first step', () => {
  assert.deepEqual(failed(checkProof({ ...base, windowStart: NOW - 295 * MIN }, steps, NOW)), ['window']);
});
test('proof fails alone: window ends before the last step', () => {
  assert.deepEqual(failed(checkProof({ ...base, windowEnd: NOW - 295 * MIN, newestEntry: NOW - 296 * MIN }, steps, NOW)), ['window']);
});
test('proof fails alone: window ends in the future', () => {
  assert.deepEqual(failed(checkProof({ ...base, windowEnd: NOW + 5 * MIN, newestEntry: NOW }, steps, NOW)), ['window']);
});
test('proof fails alone: something suspicious, and it is flagged', () => {
  const r = checkProof({ ...base, result: 'suspicious' }, steps, NOW);
  assert.deepEqual(failed(r), ['result']);
  assert.equal(r.suspicious, true);
});
test('proof with no steps recorded fails', () => {
  assert.ok(failed(checkProof(base, {}, NOW)).includes('window'));
});

// ---- searches and inputs
test('query filling removes quotes and symbols from the account name', () => {
  const q = 'SigninLogs | where UserPrincipalName =~ "{account}" and Id == "{keyId}" | where TimeGenerated between (datetime({start}) .. datetime({end}))';
  const out = fillQuery(q, { account: 'o\'brien"; drop | union *@x.com', keyId: 'AKIA"X`$(1)', start: NOW - 60 * MIN, end: NOW });
  assert.equal((out.match(/"/g) || []).length, 4);
  assert.doesNotMatch(out, /[;`$'*]/);
  assert.match(out, /"obriendropunion@x\.com"/);
  assert.match(out, /datetime\(2026-12-24T11:00:00\.000Z\)/);
  assert.equal(cleanForQuery('a"b').changed, true);
});
test('empty account and key use visible placeholders', () => {
  const out = fillQuery('"{account}" "{keyId}"', { account: '', keyId: '', start: NOW, end: NOW });
  assert.equal(out, '"ACCOUNT" "KEY_OR_APP_ID"');
});

test('secret guard rejects passwords, keys and tokens, and allows names and IDs', () => {
  // Fake values, built at run time so secret scanners do not flag this file.
  const j = (...p) => p.join('');
  const bad = ['password: hunter2', j('gh', 'p_', 'abcdefghijklmnopqrstuvwxyz0123456789'), j('github', '_pat_', '11ABCDEFG0123456789_abcdefghijklmnop'), j('xo', 'xb-', '1234567890-abcdefghij'),
    j('eyJhbGciOiJIUzI1NiJ9', '.', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig'), j('-----BEGIN RSA ', 'PRIVATE KEY-----'), j('wJalrXUtnFEMI/K7MDENG/', 'bPxRfiCYEXAMPLEKEY'), j('sk', '_live_', 'abcdefghijklmn'), 'api_key=abc'];
  for (const b of bad) assert.equal(looksLikeSecret(b), true, b);
  const good = ['jane.doe@example.com', 'AKIAIOSFODNN7EXAMPLE', 'arn:aws:iam::123456789012:user/jane', '00u1a2b3c4d5e6f7g8h9', 'Jane O\'Brien', 'svc-backup', '3f2c1a4e-5b6d-4e7f-8a9b-0c1d2e3f4a5b'];
  for (const g of good) assert.equal(looksLikeSecret(g), false, g);
});

test('90-day warning: a rule checked more than 90 days ago is stale', () => {
  assert.equal(isStale('2026-12-24', NOW), false);
  assert.equal(isStale('2026-09-25', NOW), false);
  assert.equal(isStale('2026-09-24', NOW), true);
  assert.equal(isStale('2026-01-01', NOW), true);
});

test('evaluateWay works on its own with a minimal rule', () => {
  const p = { clocks: [] };
  const w = { id: 'x', requires: [['a'], ['b']] };
  assert.equal(evaluateWay(w, p, done([['a', NOW]]), NOW).state, 'partly');
  assert.equal(evaluateWay(w, p, done([['a', NOW], ['b', NOW]]), NOW).state, 'needs-proof');
  assert.equal(evaluateWay(w, p, { a: { done: false, at: NOW } }, NOW).state, 'open');
});
