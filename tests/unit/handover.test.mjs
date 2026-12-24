import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNote } from '../../assets/js/handover.js';
import { fmtLocal, fmtUTC, fmtBoth, duration } from '../../assets/js/time.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'));
const NOW = Date.parse('2026-12-24T12:00:00Z');
const MIN = 60000;

function model(selected, extra = {}) {
  const list = read('rules/platforms.json').platforms;
  const m = { meta: {}, platforms: {}, sources: {}, selected, steps: {}, proof: {}, proofDraft: {}, suspicious: {}, queriesUsed: {}, account: '', keyId: '', ...extra };
  for (const p of list) m.meta[p.id] = p;
  for (const s of read('rules/sources.json').sources) m.sources[s.id] = s;
  for (const id of selected) m.platforms[id] = read(`rules/${id}.json`);
  return m;
}

test('time zones east and west of UTC, and across a DST change', () => {
  const winter = Date.parse('2026-01-15T17:30:00Z');
  const summer = Date.parse('2026-07-15T17:30:00Z');
  assert.match(fmtLocal(winter, 'America/Toronto'), /^2026-01-15 12:30 EST$/);
  assert.match(fmtLocal(summer, 'America/Toronto'), /^2026-07-15 13:30 EDT$/);
  assert.match(fmtLocal(winter, 'Asia/Kolkata'), /^2026-01-15 23:00 /);
  assert.match(fmtLocal(winter, 'Pacific/Auckland'), /^2026-01-16 06:30 /);
  assert.match(fmtLocal(winter, 'America/Los_Angeles'), /^2026-01-15 09:30 PST$/);
  assert.equal(fmtUTC(winter), '2026-01-15 17:30 UTC');
  assert.match(fmtBoth(winter, 'Asia/Kolkata'), /\(2026-01-15 17:30 UTC\)$/);
  assert.equal(fmtBoth(winter, 'UTC'), '2026-01-15 17:30 UTC');
});

test('a clock across the spring-forward hour still counts real minutes', () => {
  // 2026-03-08 02:00 local is skipped in Toronto. A 120-minute clock from 01:30 EST ends 04:30 EDT.
  const start = Date.parse('2026-03-08T06:30:00Z');
  assert.match(fmtLocal(start + 120 * MIN, 'America/Toronto'), /04:30 EDT$/);
});

test('durations read plainly', () => {
  assert.equal(duration(30 * MIN), '30 min');
  assert.equal(duration(120 * MIN), '2 h');
  assert.equal(duration(95 * MIN), '1 h 35 min');
});

test('handover note: empty account says "not entered" and lists vendor pages with full URLs and dates', () => {
  const m = model(['entra', 'slack']);
  m.steps.entra = { 'disable-account': { done: true, at: NOW - 40 * MIN }, 'revoke-sessions': { done: true, at: NOW - 30 * MIN } };
  const t = buildNote(m, NOW, 'America/Toronto');
  assert.match(t, /Account: not entered/);
  assert.match(t, /Key or app ID: not entered/);
  assert.match(t, /\[x\] Block sign-in for the account - done 2026-12-24 06:20 EST \(2026-12-24 11:20 UTC\)/);
  assert.match(t, /Running out: Refresh tokens/);
  assert.match(t, /Clock "Access tokens already issued": 1 h 30 min left, ends 2026-12-24 08:30 EST/);
  assert.match(t, /== Slack ==\nCoverage: Vendor links only\nStatus: Unknown/);
  assert.match(t, /https:\/\/learn\.microsoft\.com\/en-us\/entra\/identity\/users\/users-revoke-access\n    Last checked: 2026-12-24/);
  assert.match(t, /recommendations, not vendor instructions/);
  assert.doesNotMatch(t, /\bsafe\b|\bsecure\b|attacker removed/i);
});

test('handover note includes proof details, unsafe-order reasons and suspicious activity', () => {
  const m = model(['aws'], { account: 'jane', keyId: 'AKIAIOSFODNN7EXAMPLE' });
  m.steps.aws = { 'revoke-role-sessions': { done: true, at: NOW - 100 * MIN }, 'deactivate-keys': { done: true, at: NOW - 90 * MIN } };
  m.proofDraft.aws = { sourceName: 'AWS CloudTrail', windowStart: NOW - 120 * MIN, windowEnd: NOW - 5 * MIN, newestEntry: NOW - 6 * MIN, connector: 'unsure', checks: [{ id: 'connector', ok: false, text: '"Not sure" does not pass.' }] };
  m.suspicious.aws = true;
  const t = buildNote(m, NOW, 'UTC');
  assert.match(t, /Current status: Activity found\. They may still be inside/);
  assert.match(t, /Account: jane/);
  assert.match(t, /Partly open: Sessions of roles the user assumed - done in an unsafe order/);
  assert.match(t, /Connector healthy: Not sure/);
  assert.match(t, /Check not passed: "Not sure" does not pass\./);
  assert.match(t, /Something suspicious was found/);
});

test('every one of the 42 platforms produces a handover section', () => {
  const ids = read('rules/platforms.json').platforms.map((p) => p.id);
  const t = buildNote(model(ids), NOW, 'UTC');
  for (const p of read('rules/platforms.json').platforms) assert.ok(t.includes(`== ${p.name} ==`), p.id);
});
