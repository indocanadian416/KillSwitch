// KillSwitch page. Everything the visitor enters stays in this tab's memory only:
// nothing is written to storage, cookies, the address bar or any log.
import { el, clear, icon } from './dom.js';
import { evaluatePlatform, countStates, headline, summaryLine, checkProof, isStale, fillQuery, cleanForQuery, looksLikeSecret, LABELS } from './engine.js';
import { fmtBoth, fmtUTC, toInput, fromInput, duration, zoneName } from './time.js';
import { buildNote, coverageLabel, SHORT_NOTICE } from './handover.js';
import { TICK_MS, FRESHNESS_MINUTES } from './config.js';

const now = () => (window.__KS_NOW__ ? window.__KS_NOW__() : Date.now());
const $ = (s) => document.querySelector(s);

const S = {
  meta: {}, list: [], sources: {}, queries: null, status: {},
  platforms: {}, selected: [], steps: {}, proof: {}, proofDraft: {}, suspicious: {}, queriesUsed: {},
  account: '', keyId: '', phrase: {}, sig: {},
};
const FEATURED = ['entra', 'okta', 'github', 'aws', 'google'];
const BOX = [['guide', 'Response guide'], ['news', 'Latest security news'], ['status', 'Service status'], ['help', 'Get help'], ['learn', 'Learn more']];

async function getJSON(path) {
  const r = await fetch(path, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

// ---------------------------------------------------------------- source links
function sourceLine(sid, extra) {
  if (sid === 'standard') return el('p', { class: 'src' }, 'Standard practice');
  const s = S.sources[sid];
  if (!s) return el('p', { class: 'src src-missing' }, 'Source missing. Do not rely on this item.');
  const parts = [el('a', { href: s.url, rel: 'noopener noreferrer', target: '_blank' }, `According to ${s.vendor}: ${s.title}`), ` · checked ${s.checked}`];
  if (isStale(s.checked, now())) parts.push(el('span', { class: 'flag flag-warn' }, ' This may be out of date. Check with the vendor.'));
  const st = S.status[sid];
  if (st && st.result === 'changed') parts.push(el('span', { class: 'flag flag-danger' }, ` The wording on this page changed (noticed ${st.date}). Check it before relying on this.`));
  if (st && st.result === 'broken') parts.push(el('span', { class: 'flag flag-danger' }, ` This link was broken when last checked (${st.date}).`));
  const flag = phraseFlag(sid);
  if (flag) parts.push(flag);
  if (extra) parts.push(extra);
  return el('p', { class: 'src', 'data-sid': sid }, ...parts);
}

function phraseFlag(sid) {
  if (S.phrase[sid] === true) return el('span', { class: 'flag flag-ok phrase-flag' }, ' Wording still found today.');
  if (S.phrase[sid] === false) return el('span', { class: 'flag flag-danger phrase-flag' }, ' The wording we rely on was not found today. Check the page.');
  return null;
}
// Add the result beside every link to this source, in place, so focus and typing are never disturbed.
function showPhrase(sid) {
  for (const p of document.querySelectorAll('p.src[data-sid]')) {
    if (p.dataset.sid !== sid || p.querySelector('.phrase-flag')) continue;
    const flag = phraseFlag(sid);
    if (flag) p.append(flag);
  }
}

// In the browser, re-check wording for pages with an open copy on raw.githubusercontent.com.
const norm = (t) => t.replace(/\u2019/g, "'").replace(/\s+/g, ' ').toLowerCase();
async function phraseCheck(sids) {
  for (const sid of sids) {
    const s = S.sources[sid];
    if (!s || !s.raw || sid in S.phrase) continue;
    S.phrase[sid] = null;
    try {
      const r = await fetch(s.raw, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) { delete S.phrase[sid]; continue; }
      S.phrase[sid] = norm(await r.text()).includes(norm(s.phrase));
      showPhrase(sid);
    } catch { delete S.phrase[sid]; }
  }
}

// ---------------------------------------------------------------- picker
function renderPicker() {
  const box = clear($('#featured'));
  for (const id of FEATURED) {
    const m = S.meta[id];
    const on = S.selected.includes(id);
    box.append(el('button', { type: 'button', class: 'pick', 'aria-pressed': on ? 'true' : 'false', 'data-platform': id, onclick: () => (on ? removePlatform(id) : addPlatform(id)) },
      el('span', { class: 'pick-led', 'aria-hidden': 'true' }), m.name));
  }
  const sel = $('#more');
  clear(sel);
  sel.append(el('option', { value: '' }, 'Choose a platform…'));
  const groups = {};
  for (const p of S.list.filter((p) => p.group !== 'Main')) (groups[p.group] ||= []).push(p);
  for (const [g, items] of Object.entries(groups)) {
    const og = el('optgroup', { label: g });
    for (const p of items.slice().sort((a, b) => a.name.localeCompare(b.name))) {
      og.append(el('option', { value: p.id, disabled: S.selected.includes(p.id) ? true : null }, S.selected.includes(p.id) ? `${p.name} (added)` : p.name));
    }
    sel.append(og);
  }
  const chips = clear($('#added'));
  for (const id of S.selected.filter((x) => !FEATURED.includes(x))) {
    chips.append(el('span', { class: 'chip', 'data-platform': id }, el('span', { class: 'pick-led on', 'aria-hidden': 'true' }), S.meta[id].name,
      el('button', { type: 'button', class: 'chip-x', 'aria-label': `Remove ${S.meta[id].name}`, onclick: () => removePlatform(id) }, '×')));
  }
}

async function loadRules(id) {
  if (S.platforms[id]) return;
  try {
    const p = await getJSON(`rules/${S.meta[id].file}`);
    if (p.id !== id) throw new Error('mismatched rules file');
    S.platforms[id] = p;
  } catch (e) {
    S.platforms[id] = { failed: true, error: String(e.message || e) };
  }
}

async function addPlatform(id) {
  if (!S.meta[id] || S.selected.includes(id)) return;
  S.selected.push(id);
  S.steps[id] ||= {};
  renderPicker();
  await loadRules(id);
  if (!S.selected.includes(id)) return;
  renderPicker();
  renderPlatform(id);
  $('#empty').hidden = true;
  renderHeadline();
  const sec = document.getElementById(`pf-${id}`);
  if (sec) { sec.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); sec.querySelector('h2')?.focus({ preventScroll: true }); }
  const p = S.platforms[id];
  if (p && !p.failed) phraseCheck(collectSources(p));
}

function removePlatform(id) {
  const recorded = Object.values(S.steps[id] || {}).some((s) => s.done) || (S.proof[id] && S.proof[id].accepted);
  if (recorded && !window.confirm(`Remove ${S.meta[id].name}? The steps you recorded for it will be cleared.`)) return;
  S.selected = S.selected.filter((x) => x !== id);
  delete S.steps[id]; delete S.proof[id]; delete S.proofDraft[id]; delete S.suspicious[id]; delete S.sig[id];
  document.getElementById(`pf-${id}`)?.remove();
  renderPicker();
  $('#empty').hidden = S.selected.length > 0;
  renderHeadline();
  const btn = document.querySelector(`#featured [data-platform="${id}"]`) || $('#more');
  btn?.focus();
}

function collectSources(p) {
  const ids = new Set(Object.values(p.vendorBox || {}));
  for (const x of [...(p.steps || []), ...(p.ways || []), ...(p.clocks || []), ...(p.mistakes || []), ...(p.dependsNotes || [])]) if (x.source) ids.add(x.source);
  return [...ids];
}

// ---------------------------------------------------------------- headline
function allResults() {
  const t = now();
  return S.selected.flatMap((id) => evaluatePlatform(S.platforms[id], S.steps[id] || {}, t, S.proof[id]));
}
function renderHeadline() {
  const res = allResults();
  const c = countStates(res);
  const susp = S.selected.some((id) => S.suspicious[id]);
  const h = headline(c, susp, S.selected.length > 0);
  const box = $('#headline');
  box.dataset.level = h.level;
  const txt = $('#headline-text');
  if (txt.textContent !== h.text) txt.textContent = h.text;
  clear($('#headline-icon')).append(icon(h.level));
  $('#headline-sub').textContent = S.selected.length ? summaryLine(c) : 'Nothing is selected yet. Pick every platform the account could reach.';
}

// ---------------------------------------------------------------- platform panel
function badge(state) {
  return el('span', { class: `badge badge-${state}` }, icon(state), el('span', {}, LABELS[state]));
}

function renderVendorBox(p) {
  const name = p.vendor;
  const rows = [];
  for (const [k, label] of BOX) {
    const sid = p.vendorBox && p.vendorBox[k];
    const s = sid && S.sources[sid];
    if (!s) continue;
    rows.push(el('li', {}, el('span', { class: 'vb-label' }, label), el('a', { href: s.url, rel: 'noopener noreferrer', target: '_blank' }, s.title), el('span', { class: 'vb-date' }, ` · checked ${s.checked}`),
      isStale(s.checked, now()) ? el('span', { class: 'flag flag-warn' }, ' This may be out of date. Check with the vendor.') : null));
  }
  return el('section', { class: 'vendor-box', 'aria-label': `Go to ${name}` },
    el('h3', {}, 'Go to the vendor'),
    el('p', { class: 'notice' }, `These are recommendations, not instructions from ${name}. Products change and every incident is different. Always follow ${name}'s most recent guidance about your event first.`),
    rows.length ? el('ul', { class: 'vb-list' }, rows) : el('p', {}, 'We could not confirm any official pages for this vendor yet.'));
}

function stepRow(pid, p, s) {
  const st = (S.steps[pid] || {})[s.id];
  const done = !!(st && st.done);
  const tid = `t-${pid}-${s.id}`;
  const sw = el('button', { type: 'button', role: 'switch', class: 'switch', 'aria-checked': done ? 'true' : 'false', 'aria-describedby': `w-${pid}-${s.id}`, id: `sw-${pid}-${s.id}`,
    onclick: () => toggleStep(pid, s.id) },
  el('span', { class: 'switch-track', 'aria-hidden': 'true' }, el('span', { class: 'switch-knob' })),
  el('span', { class: 'switch-label' }, s.title));
  const kids = [sw,
    el('div', { class: 'step-body', id: `w-${pid}-${s.id}` },
      el('p', { class: 'where' }, el('strong', {}, 'Where: '), s.where),
      s.detail ? el('p', {}, s.detail) : null,
      s.warning ? el('p', { class: 'warning' }, el('strong', {}, 'Before you do this: '), s.warning) : null,
      sourceLine(s.source),
      ...(s.see || []).map((sid) => sourceLine(sid)))];
  if (done) {
    kids.push(el('div', { class: 'done-at' },
      el('label', { for: tid }, 'Done at (your local time)'),
      el('input', { id: tid, type: 'datetime-local', value: toInput(st.at), onchange: (e) => { const v = fromInput(e.target.value); if (Number.isFinite(v)) { setStep(pid, s.id, v); } } }),
      el('span', { class: 'utc' }, fmtUTC(st.at))));
  }
  return el('li', { class: `step${done ? ' is-done' : ''}`, 'data-step': s.id }, kids);
}

function setStep(pid, sid, at) {
  S.steps[pid][sid] = { done: true, at };
  renderPlatform(pid); renderHeadline();
}
function toggleStep(pid, sid) {
  const cur = S.steps[pid][sid];
  if (cur && cur.done) S.steps[pid][sid] = { done: false, at: now() };
  else S.steps[pid][sid] = { done: true, at: now() };
  renderPlatform(pid); renderHeadline();
  document.getElementById(`sw-${pid}-${sid}`)?.focus();
}

function wayRow(pid, p, r) {
  const w = p.ways.find((x) => x.id === r.id);
  const t = now();
  const steps = S.steps[pid] || {};
  const doneTxt = r.doneSteps.length
    ? r.doneSteps.map((d) => `${(p.steps.find((s) => s.id === d.id) || {}).title} at ${fmtBoth(d.at)}`).join('; ')
    : 'Not yet';
  const clockDefs = (w.clocks || []).map((cid) => p.clocks.find((c) => c.id === cid)).filter(Boolean);
  let clockNode;
  if (!clockDefs.length) clockNode = el('span', {}, 'No clock published by the vendor for this item');
  else {
    clockNode = el('ul', { class: 'clocks' }, clockDefs.map((def) => {
      const c = r.clocks.find((x) => x.id === def.id);
      const startAt = steps[def.startsWith] && steps[def.startsWith].done ? steps[def.startsWith].at : null;
      let line;
      if (c) line = c.running ? `${def.title}: ${duration(c.remaining)} left, ends ${fmtBoth(c.end)}` : `${def.title}: ran out at ${fmtBoth(c.end)}`;
      else if (startAt) { const end = startAt + def.minutes * 60000; line = end > t ? `${def.title}: ${duration(end - t)} left, ends ${fmtBoth(end)}` : `${def.title}: ran out at ${fmtBoth(end)}`; }
      else line = `${def.title}: starts when "${(p.steps.find((s) => s.id === def.startsWith) || {}).title}" is done (${duration(def.minutes * 60000)}${def.default ? ', vendor default' : ''})`;
      return el('li', {}, line, el('details', { class: 'more' }, el('summary', {}, 'About this clock'), el('p', {}, def.note), sourceLine(def.source)));
    }));
  }
  const proof = S.proof[pid];
  let proofTxt = 'Not yet';
  if (r.state === 'closed') proofTxt = `Yes, accepted ${fmtBoth(proof.at)}`;
  else if (proof && proof.accepted) proofTxt = `Proof accepted ${fmtBoth(proof.at)} does not cover this item yet (it must come after every step and clock).`;
  return el('li', { class: `way state-${r.state}`, 'data-way': r.id },
    el('div', { class: 'way-head' }, badge(r.state), el('h4', {}, w.title)),
    r.state === 'unknown' ? el('p', { class: 'warning' }, r.reason) : null,
    ...r.orderWarnings.map((o) => el('p', { class: 'warning order-warning' }, el('strong', {}, 'Done in an unsafe order. '), o.why)),
    r.state === 'partly' && !r.orderWarnings.length ? el('p', {}, 'Some required steps are not done yet.') : null,
    w.detail ? el('p', { class: 'muted' }, w.detail) : null,
    el('dl', { class: 'three' },
      el('div', {}, el('dt', {}, 'Action executed'), el('dd', {}, doneTxt)),
      el('div', {}, el('dt', {}, 'Token clock'), el('dd', {}, clockNode)),
      el('div', {}, el('dt', {}, 'Proof verified'), el('dd', {}, proofTxt))),
    sourceLine(w.source));
}

function renderProof(pid, p) {
  const q = S.queries.platforms[pid];
  const d = (S.proofDraft[pid] ||= { source: '', windowStart: NaN, windowEnd: NaN, newestEntry: NaN, connector: '', result: '', checks: [] });
  const secId = `proof-${pid}`;
  const opts = [];
  if (q && q.own) opts.push(['own', `${q.own.name} (the platform's own log)`]);
  if (q && q.sentinel) opts.push(['sentinel', 'Microsoft Sentinel (KQL)']);
  opts.push(['logscale', 'CrowdStrike LogScale / Next-Gen SIEM (CQL)']);
  const steps = Object.values(S.steps[pid] || {}).filter((s) => s.done).map((s) => s.at);
  const first = steps.length ? Math.min(...steps) : null; const last = steps.length ? Math.max(...steps) : null;
  const ws = Number.isFinite(d.windowStart) ? d.windowStart : (first ? first - 3600000 : NaN);
  const we = Number.isFinite(d.windowEnd) ? d.windowEnd : NaN;
  const vals = { account: S.account, keyId: S.keyId, start: Number.isFinite(ws) ? ws : now() - 86400000, end: Number.isFinite(we) ? we : now() };
  const searchBox = el('div', { class: 'searches' });
  const src = d.source;
  if (src === 'own' && q.own) {
    searchBox.append(el('ol', {}, q.own.steps.map((x) => el('li', {}, x))),
      el('p', {}, el('strong', {}, 'Is the log arriving? '), q.own.arrival),
      el('p', {}, `Window to use (UTC): ${fmtUTC(vals.start)} to ${fmtUTC(vals.end)}`), sourceLine(q.own.source), q.own.alsoSource ? sourceLine(q.own.alsoSource) : null);
    S.queriesUsed[pid] = q.own.source;
  } else if (src === 'sentinel' && q.sentinel) {
    const s = q.sentinel;
    searchBox.append(el('p', { class: 'warning' }, 'These searches have not been run against live logs. Check them before you rely on the results.'),
      el('p', {}, el('strong', {}, 'Requires: '), s.requires));
    for (const c of [s.arrival, ...s.checks]) {
      if (c.needsKeyId && !S.keyId) continue;
      const text = fillQuery(c.query, vals);
      searchBox.append(el('div', { class: 'query' }, el('h5', {}, c.title, c.tested ? '' : ' · not tested'), el('pre', { tabindex: '0' }, el('code', {}, text)),
        el('button', { type: 'button', class: 'btn btn-small', onclick: (e) => copyText(text, e.target) }, 'Copy search')));
    }
    searchBox.append(sourceLine(s.source), ...(s.alsoSources || []).map((x) => sourceLine(x)));
    S.queriesUsed[pid] = s.source;
  } else if (src === 'logscale') {
    searchBox.append(el('p', { class: 'warning' }, S.queries.logscaleNote));
  }
  if (cleanForQuery(S.account).changed || cleanForQuery(S.keyId).changed) searchBox.prepend(el('p', { class: 'muted' }, 'Some characters were removed from the account or ID so they cannot change the searches.'));

  const field = (id, label, value, key) => el('div', { class: 'field' }, el('label', { for: id }, label),
    el('input', { id, type: 'datetime-local', value: Number.isFinite(value) ? toInput(value) : '', onchange: (e) => { d[key] = fromInput(e.target.value); d.checks = []; renderPlatform(pid); } }),
    Number.isFinite(value) ? el('span', { class: 'utc' }, fmtUTC(value)) : null);
  const radios = (name, legend, items, key) => el('fieldset', { class: 'radios' }, el('legend', {}, legend),
    items.map(([v, label]) => el('label', {}, el('input', { type: 'radio', name: `${name}-${pid}`, value: v, checked: d[key] === v ? true : null, onchange: () => { d[key] = v; d.checks = []; renderPlatform(pid); } }), ` ${label}`)));
  const checksList = d.checks.length ? el('ul', { class: 'proof-checks', 'aria-live': 'polite' }, d.checks.map((c) => el('li', { class: c.ok ? 'ok' : 'bad' }, icon(c.ok ? 'closed' : 'open'), el('span', {}, `${c.ok ? 'Passed' : 'Not passed'}: ${c.text}`)))) : null;
  const pr = S.proof[pid];
  return el('section', { class: 'proof', id: secId, 'aria-labelledby': `${secId}-h` },
    el('h3', { id: `${secId}-h` }, 'Proof: check the logs'),
    el('p', {}, `Proof is accepted only when all four checks pass: the window covers every step and does not end in the future; the newest log entry is within ${FRESHNESS_MINUTES} minutes of the window end; the connector is confirmed healthy; and the searches showed nothing unexpected.`),
    el('div', { class: 'field' }, el('label', { for: `src-${pid}` }, 'Which log did you check?'),
      el('select', { id: `src-${pid}`, onchange: (e) => { d.source = e.target.value; d.sourceName = e.target.selectedOptions[0]?.textContent || ''; d.checks = []; renderPlatform(pid); } },
        el('option', { value: '' }, 'Choose a log…'), opts.map(([v, label]) => el('option', { value: v, selected: d.source === v ? true : null }, label)))),
    searchBox,
    el('div', { class: 'grid2' }, field(`ws-${pid}`, 'Query window start (local time)', Number.isFinite(d.windowStart) ? d.windowStart : NaN, 'windowStart'),
      field(`we-${pid}`, 'Query window end (local time)', d.windowEnd, 'windowEnd'),
      field(`ne-${pid}`, 'Newest log entry you saw (local time)', d.newestEntry, 'newestEntry')),
    first ? el('p', { class: 'muted' }, `Your first step: ${fmtBoth(first)}. Your last step: ${fmtBoth(last)}.`) : null,
    radios('conn', 'Is the connector or log feed healthy?', [['yes', 'Yes, confirmed'], ['no', 'No'], ['unsure', 'Not sure']], 'connector'),
    radios('res', 'What did the searches show?', [['clean', 'Nothing unexpected'], ['suspicious', 'Something suspicious']], 'result'),
    el('button', { type: 'button', class: 'btn', onclick: () => runProof(pid) }, 'Check proof'),
    checksList,
    pr && pr.accepted ? el('p', { class: 'ok-line' }, icon('closed'), ` Proof accepted ${fmtBoth(pr.at)}. It stops counting for any step you change after this.`) : null);
}

function runProof(pid) {
  const d = S.proofDraft[pid];
  const res = checkProof(d, S.steps[pid] || {}, now());
  d.checks = res.checks;
  S.suspicious[pid] = res.suspicious;
  if (res.ok) S.proof[pid] = { accepted: true, at: now(), windowStart: d.windowStart, windowEnd: d.windowEnd, newestEntry: d.newestEntry, connector: d.connector, result: d.result, sourceName: d.sourceName, checks: res.checks };
  else if (S.proof[pid]) S.proof[pid] = { ...S.proof[pid], accepted: false };
  renderPlatform(pid); renderHeadline();
  document.querySelector(`#proof-${pid} .proof-checks`)?.focus?.();
}

// What the visitor can see change on a timer: states and whole minutes left on clocks.
function signature(pid) {
  const p = S.platforms[pid];
  if (!p || p.failed) return 'static';
  return JSON.stringify(evaluatePlatform(p, S.steps[pid] || {}, now(), S.proof[pid]).map((r) => [r.state, r.clocks.map((c) => Math.ceil(c.remaining / 60000))]));
}
function typingIn(node) {
  const a = document.activeElement;
  return !!(node && a && node.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'SELECT'));
}
// soft: skip if nothing visible changed, or if the visitor is typing in this playbook (the next tick catches up).
function renderPlatform(pid, soft = false) {
  if (!pid || !S.selected.includes(pid)) return;
  const host = $('#playbooks');
  const old = document.getElementById(`pf-${pid}`);
  const sig = signature(pid);
  if (soft && old && (S.sig[pid] === sig || typingIn(old))) return;
  S.sig[pid] = sig;
  const active = document.activeElement && document.activeElement.id;
  const node = platformNode(pid);
  if (old) old.replaceWith(node); else host.append(node);
  if (active && document.getElementById(active)) document.getElementById(active).focus({ preventScroll: true });
}

function platformNode(pid) {
  const m = S.meta[pid]; const p = S.platforms[pid];
  const sec = el('section', { class: 'platform', id: `pf-${pid}`, 'aria-labelledby': `h-${pid}`, 'data-platform': pid });
  const head = el('div', { class: 'pf-head' }, el('h2', { id: `h-${pid}`, tabindex: '-1' }, m.name));
  sec.append(head);
  if (!p) { sec.append(el('p', {}, 'Loading rules…')); return sec; }
  if (p.failed) {
    head.append(badge('unknown'));
    sec.append(el('p', { class: 'warning', role: 'alert' }, `The rules for ${m.name} could not be loaded. KillSwitch counts this platform as Unknown. Assume every way back in is still open and follow the vendor's own guidance.`));
    return sec;
  }
  head.append(el('span', { class: `coverage cov-${p.coverage}` }, coverageLabel(p.coverage)));
  sec.append(renderVendorBox(p));
  for (const n of p.dependsNotes || []) sec.append(el('div', { class: 'depends' }, el('p', {}, el('strong', {}, 'Linked platforms: '), n.text), sourceLine(n.source)));
  const res = evaluatePlatform(p, S.steps[pid] || {}, now(), S.proof[pid]);
  if (p.coverage === 'links') {
    sec.append(el('div', { class: 'way state-unknown' }, el('div', { class: 'way-head' }, badge('unknown'), el('h4', {}, 'Status for this platform')), el('p', {}, res[0].reason)),
      el('p', {}, p.missing));
    return sec;
  }
  if (p.coverage === 'partial') sec.append(el('p', { class: 'muted' }, 'Partial playbook: items marked Unknown are not confirmed. Check with the vendor.'));
  for (const [g, title] of [['people', 'Recommended steps: people and sessions'], ['nonhuman', 'Recommended steps: non-human access and persistence']]) {
    const list = p.steps.filter((s) => s.group === g);
    if (!list.length) continue;
    sec.append(el('h3', {}, title), el('ol', { class: 'steps' }, list.map((s) => stepRow(pid, p, s))));
  }
  sec.append(el('h3', {}, 'Ways back in'), el('ul', { class: 'ways' }, res.map((r) => wayRow(pid, p, r))));
  if ((p.mistakes || []).length) sec.append(el('h3', {}, 'Things teams get wrong'), el('ul', { class: 'mistakes' }, p.mistakes.map((n) => el('li', {}, el('p', {}, n.text), sourceLine(n.source)))));
  sec.append(renderProof(pid, p));
  return sec;
}

function renderAll() {
  renderPicker();
  const host = $('#playbooks');
  for (const n of [...host.querySelectorAll('.platform')]) if (!S.selected.includes(n.dataset.platform)) n.remove();
  for (const id of S.selected) renderPlatform(id);
  $('#empty').hidden = S.selected.length > 0;
  renderHeadline();
}

// ---------------------------------------------------------------- handover
function noteText() { return buildNote(S, now(), zoneName()); }
async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); flash(btn, 'Copied'); }
  catch {
    // Clipboard blocked: show the text, selected, so it can be copied by hand.
    let box = document.getElementById('copy-fallback');
    if (!box) {
      box = el('textarea', { id: 'copy-fallback', class: 'copy-fallback', readonly: true, rows: 12, 'aria-label': 'Text to copy' });
      (btn?.closest('section') || $('#status').parentElement).append(box);
    }
    box.value = text;
    box.focus();
    box.select();
    flash(null, 'Copy was blocked by the browser. The text is selected below: press Ctrl+C or Command+C.');
  }
}
function flash(btn, msg) {
  const status = $('#status');
  status.textContent = msg;
  if (btn) { const old = btn.textContent; btn.textContent = msg; setTimeout(() => { btn.textContent = old; }, 1800); }
}
function fillPrint() { $('#print-note').textContent = noteText(); }

// ---------------------------------------------------------------- inputs with the secret guard
let guardTimer = null;
function guardInput(input, key, errId, allowKeyIds) {
  input.addEventListener('input', () => {
    const v = input.value;
    const err = document.getElementById(errId);
    const looks = looksLikeSecret(v) && !(allowKeyIds && /^(AKIA|ASIA)[A-Z0-9]{16}$/.test(v.trim()));
    if (looks) {
      input.value = '';
      S[key] = '';
      err.textContent = 'That looks like a password, key or token, so it was cleared. KillSwitch never needs a secret. Enter an account name or an ID instead.';
      input.setAttribute('aria-invalid', 'true');
    } else {
      S[key] = v.trim();
      err.textContent = '';
      input.removeAttribute('aria-invalid');
    }
    clearTimeout(guardTimer);
    guardTimer = setTimeout(() => { for (const id of S.selected) renderPlatform(id); }, 250);
  });
}

// ---------------------------------------------------------------- start
async function start() {
  document.documentElement.classList.add('js');
  const [plist, sources, queries] = await Promise.all([getJSON('rules/platforms.json'), getJSON('rules/sources.json'), getJSON('rules/queries.json')]);
  S.list = plist.platforms;
  for (const p of S.list) S.meta[p.id] = p;
  for (const s of sources.sources) S.sources[s.id] = s;
  S.queries = queries;
  try { const st = await getJSON('data/source-status.json'); S.status = st.sources || {}; } catch { S.status = {}; }
  $('#more').addEventListener('change', (e) => { const v = e.target.value; e.target.value = ''; if (v) addPlatform(v); });
  guardInput($('#account'), 'account', 'account-err', false);
  guardInput($('#keyid'), 'keyId', 'keyid-err', true);
  $('#copy-note').addEventListener('click', (e) => copyText(noteText(), e.currentTarget));
  $('#print-note-btn').addEventListener('click', () => { fillPrint(); window.print(); });
  window.addEventListener('beforeprint', fillPrint);
  $('#zone').textContent = zoneName();
  renderAll();
  setInterval(() => { for (const id of S.selected) renderPlatform(id, true); renderHeadline(); }, TICK_MS);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__KS__ = { S, noteText, addPlatform, removePlatform, setStep, runProof, renderAll };
  document.body.dataset.ready = 'true';
}

start().catch((e) => {
  const h = $('#headline-text');
  if (h) h.textContent = 'KillSwitch could not load its rules';
  const sub = $('#headline-sub');
  if (sub) sub.textContent = 'Use the printable checklist below and each vendor\'s own guidance. Reload the page to try again.';
  const ns = document.getElementById('fallback');
  if (ns) ns.classList.add('show');
  document.documentElement.classList.add('failed');
  console.error(e);
});
