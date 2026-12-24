// KillSwitch state engine. No DOM here, so the same code runs in the browser and in tests.
// Times are numbers (milliseconds since 1970, UTC).

import { FRESHNESS_MINUTES, STALE_AFTER_DAYS } from './config.js';

export const STATES = ['open', 'partly', 'unknown', 'running', 'needs-proof', 'closed'];
export const LABELS = {
  open: 'Open',
  partly: 'Partly open',
  unknown: 'Unknown',
  running: 'Running out',
  'needs-proof': 'Needs proof',
  closed: 'Closed by your checks',
};
const MIN = 60000;

function doneAt(steps, id) {
  const s = steps[id];
  return s && s.done ? s.at : null;
}

// Proof only counts for a way if it was accepted after the way's last change,
// and its window covers the first step, the last step and every clock end.
function proofCovers(proof, firstAt, lastAt, clockEnd) {
  if (!proof || !proof.accepted) return false;
  if (proof.at < lastAt) return false;
  if (proof.windowStart > firstAt) return false;
  if (proof.windowEnd < lastAt) return false;
  if (proof.windowEnd < clockEnd) return false;
  return true;
}

export function evaluateWay(way, platform, steps, now, proof) {
  const out = { id: way.id, state: 'open', clocks: [], orderWarnings: [], doneSteps: [], reason: '' };
  for (const group of way.requires) {
    for (const id of group) {
      const at = doneAt(steps, id);
      if (at !== null) out.doneSteps.push({ id, at });
    }
  }
  if (way.unknown) {
    out.state = 'unknown';
    out.reason = way.unknown;
    return out;
  }
  const groupsMet = way.requires.map((g) => g.some((id) => doneAt(steps, id) !== null));
  const met = groupsMet.filter(Boolean).length;
  if (met === 0) {
    out.state = out.doneSteps.length ? 'partly' : 'open';
    return out;
  }
  // Order rules: a step done before the steps that must come first.
  for (const rule of way.order || []) {
    const thenAt = doneAt(steps, rule.then);
    if (thenAt === null) continue;
    const firstTimes = rule.first.map((id) => doneAt(steps, id)).filter((t) => t !== null);
    if (rule.onlyIfDone && firstTimes.length === 0) continue;
    const firstAt = firstTimes.length ? Math.min(...firstTimes) : null;
    if (firstAt === null || firstAt > thenAt) out.orderWarnings.push({ then: rule.then, first: rule.first, why: rule.why });
  }
  if (met < way.requires.length) {
    out.state = 'partly';
    return out;
  }
  if (out.orderWarnings.length) {
    out.state = 'partly';
    return out;
  }
  // The latest done step in each group is what closed it; redoing a step moves this time.
  const groupTimes = way.requires.map((g) => Math.max(...g.map((id) => doneAt(steps, id)).filter((t) => t !== null)));
  const firstAt = Math.min(...groupTimes);
  const lastAt = Math.max(...groupTimes);
  let clockEnd = 0;
  for (const cid of way.clocks || []) {
    const def = (platform.clocks || []).find((c) => c.id === cid);
    const start = def ? doneAt(steps, def.startsWith) : null;
    if (!def || start === null) continue;
    const end = start + def.minutes * MIN;
    clockEnd = Math.max(clockEnd, end);
    out.clocks.push({ id: cid, title: def.title, start, end, remaining: Math.max(0, end - now), running: now < end, def: !!def.default });
  }
  out.firstAt = firstAt;
  out.lastAt = lastAt;
  out.clockEnd = clockEnd;
  if (out.clocks.some((c) => c.running)) {
    out.state = 'running';
    return out;
  }
  out.state = proofCovers(proof, firstAt, lastAt, clockEnd) ? 'closed' : 'needs-proof';
  return out;
}

// A platform with only vendor links, or whose rules did not load, is one Unknown item.
export function evaluatePlatform(platform, steps, now, proof) {
  if (!platform || platform.failed) {
    return [{ id: 'rules-unavailable', state: 'unknown', clocks: [], orderWarnings: [], doneSteps: [], reason: 'The rules for this platform could not be loaded. Assume every way back in is still open.' }];
  }
  if (platform.coverage === 'links' || !platform.ways.length) {
    return [{ id: 'not-covered', state: 'unknown', clocks: [], orderWarnings: [], doneSteps: [], reason: 'KillSwitch has no checked steps for this platform yet. Assume the attacker may still have access and follow the vendor\'s own guidance.' }];
  }
  return platform.ways.map((w) => evaluateWay(w, platform, steps, now, proof));
}

export function countStates(results) {
  const c = { open: 0, partly: 0, unknown: 0, running: 0, 'needs-proof': 0, closed: 0, total: results.length };
  for (const r of results) c[r.state] += 1;
  return c;
}

function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }

export function headline(counts, suspicious, anySelected) {
  if (suspicious) return { level: 'danger', text: 'Activity found. They may still be inside' };
  if (!anySelected) return { level: 'idle', text: 'Choose the accounts that were hit' };
  const mayBeOpen = counts.open + counts.partly + counts.unknown;
  if (mayBeOpen) return { level: 'danger', text: `${mayBeOpen} may still be open` };
  if (counts.running) return { level: 'warn', text: `${counts.running} running out` };
  if (counts['needs-proof']) return { level: 'warn', text: `${plural(counts['needs-proof'], 'needs', 'need')} proof` };
  return { level: 'ok', text: `All ${counts.total} closed by your checks` };
}

export function summaryLine(c) {
  const parts = [];
  if (c.open) parts.push(`${c.open} open`);
  if (c.partly) parts.push(`${c.partly} partly open`);
  if (c.unknown) parts.push(`${c.unknown} unknown`);
  if (c.running) parts.push(`${c.running} running out`);
  if (c['needs-proof']) parts.push(`${plural(c['needs-proof'], 'needs', 'need')} proof`);
  if (c.closed) parts.push(`${c.closed} closed by your checks`);
  return parts.join(', ');
}

// Proof gate: all four checks must pass.
export function checkProof(input, steps, now) {
  const times = Object.values(steps).filter((s) => s.done).map((s) => s.at);
  const checks = [];
  const fail = (id, text) => checks.push({ id, ok: false, text });
  const pass = (id, text) => checks.push({ id, ok: true, text });
  if (!input.source) fail('source', 'Choose the log you checked.');
  if (!times.length) fail('window', 'Record at least one step before checking proof.');
  else {
    const first = Math.min(...times); const last = Math.max(...times);
    const { windowStart: ws, windowEnd: we } = input;
    if (!Number.isFinite(ws) || !Number.isFinite(we)) fail('window', 'Enter the start and end of the query window.');
    else if (ws > first) fail('window', 'The window starts after your first step. Start it before the first step.');
    else if (we < last) fail('window', 'The window ends before your last step. End it after the last step.');
    else if (we > now) fail('window', 'The window ends in the future. End it at or before now.');
    else pass('window', 'The window covers every step and does not end in the future.');
  }
  const { newestEntry: ne, windowEnd: we2 } = input;
  if (!Number.isFinite(ne)) fail('fresh', 'Enter the time of the newest log entry.');
  else if (Number.isFinite(we2) && (we2 - ne > FRESHNESS_MINUTES * MIN || ne - we2 > FRESHNESS_MINUTES * MIN)) fail('fresh', `The newest log entry is more than ${FRESHNESS_MINUTES} minutes from the end of the window. The log may be behind.`);
  else if (!Number.isFinite(we2)) fail('fresh', 'Enter the end of the query window.');
  else pass('fresh', `The newest log entry is within ${FRESHNESS_MINUTES} minutes of the end of the window.`);
  if (input.connector === 'yes') pass('connector', 'You confirmed the connector is healthy.');
  else fail('connector', input.connector === 'unsure' ? '"Not sure" does not pass. Confirm the connector is healthy.' : 'The connector is not confirmed healthy.');
  if (input.result === 'clean') pass('result', 'The searches showed nothing unexpected.');
  else if (input.result === 'suspicious') fail('result', 'Something suspicious was found. They may still be inside.');
  else fail('result', 'Say what the searches showed.');
  return { ok: checks.every((c) => c.ok), suspicious: input.result === 'suspicious', checks };
}

export function isStale(checked, now) {
  const t = Date.parse(checked + 'T00:00:00Z');
  // Whole days since the check date, so a page checked exactly 90 days ago is not yet stale.
  return Math.floor((now - t) / 86400000) > STALE_AFTER_DAYS;
}

// Searches: keep only characters that cannot break out of a quoted KQL string.
export function cleanForQuery(value) {
  const raw = String(value || '');
  const cleaned = raw.replace(/[^A-Za-z0-9@._+\-:/=]/g, '');
  return { cleaned, changed: cleaned !== raw };
}

export function fillQuery(template, { account, keyId, start, end }) {
  return template
    .replaceAll('{account}', cleanForQuery(account).cleaned || 'ACCOUNT')
    .replaceAll('{keyId}', cleanForQuery(keyId).cleaned || 'KEY_OR_APP_ID')
    .replaceAll('{start}', new Date(start).toISOString())
    .replaceAll('{end}', new Date(end).toISOString());
}

// Reject text that looks like a password, key or token. KillSwitch never needs one.
const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bxox[abposr]-[A-Za-z0-9-]{10,}/,
  /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}/,
  /\bAIza[0-9A-Za-z_-]{30,}/,
  /\bsk_(live|test)_[A-Za-z0-9]{10,}/,
  /(password|passwd|pwd|secret|token|api[_-]?key)\s*[:=]/i,
];
export function looksLikeSecret(value) {
  const v = String(value || '').trim();
  if (!v) return false;
  if (SECRET_PATTERNS.some((r) => r.test(v))) return true;
  // Long unbroken strings that mix letters, digits and symbols are usually secrets.
  for (const word of v.split(/\s+/)) {
    if (word.length >= 32 && /[a-z]/.test(word) && /[A-Z]/.test(word) && /[0-9]/.test(word)) return true;
    if (word.length >= 40 && /[A-Za-z]/.test(word) && /[0-9]/.test(word) && /[+/=_-]/.test(word)) return true;
  }
  return false;
}
