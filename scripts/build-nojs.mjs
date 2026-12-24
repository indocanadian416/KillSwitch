// Rebuilds the parts of index.html and README.md that come from the rule files:
// the no-JavaScript printable checklist and the README coverage table.
// Run: node scripts/build-nojs.mjs   (CI fails if the output is out of date)
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const list = read('rules/platforms.json').platforms;
const sources = Object.fromEntries(read('rules/sources.json').sources.map((s) => [s.id, s]));
const COV = { full: 'Full playbook', partial: 'Partial playbook', links: 'Vendor links only' };

const html = [];
const md = ['| Platform | Group | Coverage | Steps | Ways back in | Clocks | Notes |', '|---|---|---|---|---|---|---|'];
for (const m of list) {
  const p = read(`rules/${m.file}`);
  md.push(`| ${m.name} | ${m.group} | ${COV[p.coverage]} | ${p.steps.length} | ${p.ways.length} | ${p.clocks.length} | ${p.mistakes.length} |`);
  const links = Object.values(p.vendorBox).map((sid) => sources[sid]).filter(Boolean);
  html.push(`<section class="nojs-pf"><h3>${esc(m.name)} <span class="muted">(${COV[p.coverage]})</span></h3>`);
  if (p.steps.length) {
    html.push('<ol>');
    for (const s of p.steps) {
      const src = sources[s.source];
      html.push(`<li><span class="box" aria-hidden="true"></span> <strong>${esc(s.title)}</strong>. ${esc(s.where)}${s.warning ? ` <em>Before you do this: ${esc(s.warning)}</em>` : ''} <a href="${esc(src.url)}">${esc(src.vendor)}: ${esc(src.title)}</a> (checked ${esc(src.checked)})</li>`);
    }
    html.push('</ol>');
  } else {
    html.push('<p>No checked steps yet. Count this platform as Unknown and follow the vendor\'s own guidance.</p>');
  }
  if (links.length) html.push(`<ul>${links.map((s) => `<li><a href="${esc(s.url)}">${esc(s.title)}</a> (checked ${esc(s.checked)})</li>`).join('')}</ul>`);
  html.push('</section>');
}

function between(text, start, end, body) {
  const a = text.indexOf(start); const b = text.indexOf(end);
  if (a < 0 || b < 0) throw new Error(`markers missing: ${start}`);
  return text.slice(0, a + start.length) + '\n' + body + '\n' + text.slice(b);
}
const check = process.argv.includes('--check');
let changed = false;
for (const [file, s, e, body] of [
  ['index.html', '<!-- NOJS:START -->', '<!-- NOJS:END -->', html.join('\n')],
  ['README.md', '<!-- COVERAGE:START -->', '<!-- COVERAGE:END -->', md.join('\n')],
]) {
  const url = new URL(file, root);
  const before = readFileSync(url, 'utf8');
  const after = between(before, s, e, body);
  if (after !== before) {
    changed = true;
    if (!check) writeFileSync(url, after);
  }
}
if (check && changed) { console.error('index.html or README.md is out of date. Run: node scripts/build-nojs.mjs'); process.exit(1); }
console.log(check ? 'Generated sections are up to date.' : 'Generated sections written.');
