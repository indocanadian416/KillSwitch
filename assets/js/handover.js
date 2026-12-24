// Builds the handover note. Copy and Print both use this exact text.
import { evaluatePlatform, countStates, headline, summaryLine, LABELS } from './engine.js';
import { fmtBoth, duration } from './time.js';

export const SHORT_NOTICE = 'KillSwitch gives recommendations, not vendor instructions. Products change and every incident is different. Always follow each vendor\'s most recent guidance about your event first.';

const GROUP = { people: 'People and sessions', nonhuman: 'Non-human access and persistence' };

export function buildNote(m, now, timeZone) {
  const L = [];
  const t = (ms) => fmtBoth(ms, timeZone);
  const all = [];
  const perPlatform = m.selected.map((id) => {
    const p = m.platforms[id];
    const res = evaluatePlatform(p, m.steps[id] || {}, now, m.proof[id]);
    all.push(...res);
    return { id, p, res };
  });
  const suspicious = m.selected.some((id) => m.suspicious[id]);
  const counts = countStates(all);
  const h = headline(counts, suspicious, m.selected.length > 0);
  L.push('KILLSWITCH HANDOVER NOTE');
  L.push(`Created: ${t(now)}`);
  L.push(`Time zone: ${timeZone || 'local time'}`);
  L.push(`Current status: ${h.text}${counts.total ? ` (${summaryLine(counts)})` : ''}`);
  L.push(`Account: ${m.account ? m.account : 'not entered'}`);
  L.push(`Key or app ID: ${m.keyId ? m.keyId : 'not entered'}`);
  L.push('');
  L.push(SHORT_NOTICE);
  L.push('Status "Closed by your checks" means the person using KillSwitch confirmed it. KillSwitch does not confirm anything.');
  const used = new Map();
  const useSource = (sid) => { if (sid && m.sources[sid]) used.set(sid, m.sources[sid]); };
  if (!m.selected.length) { L.push(''); L.push('No platforms were selected.'); }
  for (const { id, p, res } of perPlatform) {
    const meta = m.meta[id] || { name: id };
    L.push('');
    L.push(`== ${meta.name} ==`);
    if (!p || p.failed) { L.push('Rules could not be loaded. Treat everything as open.'); continue; }
    L.push(`Coverage: ${coverageLabel(p.coverage)}`);
    for (const sid of Object.values(p.vendorBox || {})) useSource(sid);
    if (p.coverage === 'links') {
      L.push('Status: Unknown. No checked steps yet; follow the vendor\'s own guidance.');
      continue;
    }
    const steps = m.steps[id] || {};
    for (const g of ['people', 'nonhuman']) {
      const list = p.steps.filter((s) => s.group === g);
      if (!list.length) continue;
      L.push(`Steps - ${GROUP[g]}:`);
      for (const s of list) {
        useSource(s.source);
        const st = steps[s.id];
        L.push(st && st.done ? `  [x] ${s.title} - done ${t(st.at)}` : `  [ ] ${s.title} - not done`);
      }
    }
    L.push('Ways back in:');
    for (const r of res) {
      const w = p.ways.find((x) => x.id === r.id);
      useSource(w && w.source);
      let line = `  ${LABELS[r.state]}: ${w ? w.title : r.id}`;
      if (r.state === 'open') line += ' - no step done yet';
      if (r.state === 'partly') line += r.orderWarnings.length ? ` - done in an unsafe order: ${r.orderWarnings[0].why}` : ' - some required steps are not done';
      if (r.state === 'unknown') line += ` - ${r.reason}`;
      if (r.state === 'needs-proof') line += ' - no accepted proof covers it';
      L.push(line);
      for (const c of r.clocks.filter((c) => c.running)) {
        L.push(`    Clock "${c.title}": ${duration(c.remaining)} left, ends ${t(c.end)}${c.def ? ' (vendor default)' : ''}`);
      }
    }
    for (const c of p.clocks || []) useSource(c.source);
    for (const n of p.mistakes || []) useSource(n.source);
    const pr = m.proof[id];
    const draft = m.proofDraft[id];
    const shown = pr && pr.accepted ? pr : draft;
    L.push('Proof:');
    if (pr && pr.accepted) L.push(`  Accepted ${t(pr.at)}`);
    else L.push('  Not accepted');
    if (shown) {
      L.push(`  Log source: ${shown.sourceName || 'not chosen'}`);
      L.push(`  Query window: ${Number.isFinite(shown.windowStart) ? t(shown.windowStart) : 'not entered'} to ${Number.isFinite(shown.windowEnd) ? t(shown.windowEnd) : 'not entered'}`);
      L.push(`  Newest log entry: ${Number.isFinite(shown.newestEntry) ? t(shown.newestEntry) : 'not entered'}`);
      L.push(`  Connector healthy: ${({ yes: 'Yes', no: 'No', unsure: 'Not sure' })[shown.connector] || 'not answered'}`);
      for (const c of (shown.checks || []).filter((c) => !c.ok)) L.push(`  Check not passed: ${c.text}`);
    } else {
      L.push('  Log source: not chosen');
    }
    if (m.suspicious[id]) L.push('  Something suspicious was found in the logs. They may still be inside.');
    if (m.queriesUsed[id]) useSource(m.queriesUsed[id]);
  }
  L.push('');
  L.push('Vendor pages used:');
  if (!used.size) L.push('  none');
  for (const s of used.values()) {
    L.push(`  ${s.title}`);
    L.push(`    ${s.url}`);
    L.push(`    Last checked: ${s.checked}`);
  }
  L.push('');
  L.push('Created with KillSwitch, a free checklist aid. Not a guarantee. Not affiliated with any vendor.');
  return L.join('\n');
}

export function coverageLabel(c) {
  return { full: 'Full playbook', partial: 'Partial playbook', links: 'Vendor links only' }[c] || c;
}
