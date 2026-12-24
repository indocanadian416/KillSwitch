import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateAll, sourceAllowed } from '../../scripts/validate.mjs';
import { fillQuery } from '../../assets/js/engine.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'));
const list = read('rules/platforms.json').platforms;
const sources = Object.fromEntries(read('rules/sources.json').sources.map((s) => [s.id, s]));
const queries = read('rules/queries.json');
const MAIN = ['entra', 'okta', 'github', 'aws', 'google'];

test('all rule files pass the schema and integrity checks', () => {
  assert.deepEqual(validateAll(), []);
});

test('42 platforms: 5 main and 37 in 8 groups, alphabetical within each group', () => {
  assert.equal(list.length, 42);
  assert.deepEqual(list.filter((p) => p.group === 'Main').map((p) => p.id), MAIN);
  const groups = {};
  for (const p of list.filter((p) => p.group !== 'Main')) (groups[p.group] ||= []).push(p.name);
  assert.equal(Object.keys(groups).length, 8);
  assert.equal(Object.values(groups).flat().length, 37);
  for (const [g, names] of Object.entries(groups)) assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)), g);
});

test('every platform has a coverage label and at least one vendor link', () => {
  for (const m of list) {
    const p = read(`rules/${m.file}`);
    assert.ok(['full', 'partial', 'links'].includes(p.coverage), m.id);
    assert.ok(Object.values(p.vendorBox).some((sid) => sources[sid]), m.id);
  }
});

test('main platforms have exactly 5 notes, others 5 or fewer', () => {
  for (const m of list) {
    const p = read(`rules/${m.file}`);
    if (MAIN.includes(m.id)) assert.equal(p.mistakes.length, 5, m.id);
    else assert.ok(p.mistakes.length <= 5, m.id);
  }
});

test('no unsourced item except "Standard practice"', () => {
  for (const m of list) {
    const p = read(`rules/${m.file}`);
    for (const x of [...p.steps, ...p.ways, ...p.clocks, ...p.mistakes, ...p.dependsNotes]) {
      assert.ok(x.source === 'standard' || sources[x.source], `${m.id}: ${x.id || x.text}`);
    }
  }
});

test('every clock is published by a vendor source and starts with a real switch', () => {
  for (const m of list) {
    const p = read(`rules/${m.file}`);
    for (const c of p.clocks) {
      assert.ok(sources[c.source], c.id);
      assert.ok(p.steps.some((s) => s.id === c.startsWith), c.id);
      assert.ok(c.minutes > 0);
    }
  }
});

test('domain allow-list rejects community, forum and outside pages', () => {
  const bad = [
    { vendor: 'Okta', url: 'https://support.okta.com/help/s/question/0D5abc' + '/community/x' },
    { vendor: 'Microsoft', url: 'https://techcommunity.microsoft.com/t5/x' },
    { vendor: 'Microsoft', url: 'https://learn.microsoft.com/en-us/answers/questions/123' },
    { vendor: 'GitHub', url: 'https://github.com/orgs/community/discussions/1' },
    { vendor: 'Slack', url: 'https://stackoverflow.com/questions/1' },
    { vendor: 'AWS', url: 'https://repost.aws/questions/1' },
    { vendor: 'Zoom', url: 'https://community.zoom.com/t5/x' },
    { vendor: 'Okta', url: 'http://help.okta.com/x' },
  ];
  for (const s of bad) assert.ok(sourceAllowed(s), s.url);
  assert.equal(sourceAllowed({ vendor: 'Okta', url: 'https://help.okta.com/oie/en-us/content/topics/x.htm' }), null);
});

test('every source phrase is 12 words or fewer and has a checked date', () => {
  for (const s of Object.values(sources)) {
    assert.ok(s.phrase.split(/\s+/).length <= 12, s.id);
    assert.match(s.checked, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('every platform x log source fills without breaking out of quotes', () => {
  const account = 'jane.o\'brien"+test@example.com; drop';
  const keyId = 'AKIA"\'`$()';
  for (const [pid, q] of Object.entries(queries.platforms)) {
    assert.ok(q.own && q.own.steps.length && q.own.arrival, pid);
    const s = q.sentinel;
    assert.ok(s.arrival.query.includes('max(TimeGenerated)'), `${pid} arrival`);
    for (const c of [s.arrival, ...s.checks]) {
      assert.equal(c.tested, false);
      const out = fillQuery(c.query, { account, keyId, start: Date.UTC(2026, 11, 24, 10), end: Date.UTC(2026, 11, 24, 12) });
      assert.doesNotMatch(out, /\{(account|keyId|start|end)\}/, `${pid} ${c.title}`);
      assert.equal((out.match(/"/g) || []).length % 2, 0, `${pid} ${c.title}`);
      assert.doesNotMatch(out, /['`$;]/, `${pid} ${c.title}`);
    }
  }
  assert.ok(queries.logscaleNote.length > 20);
});

test('Okta, GitHub and Google Sentinel searches say they need the Content Hub solution', () => {
  for (const pid of ['okta', 'github', 'google']) assert.match(queries.platforms[pid].sentinel.requires, /Content Hub/);
});
