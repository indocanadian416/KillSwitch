// Checks every rule file: JSON Schema, then integrity rules a schema cannot express.
// Run: node scripts/validate.mjs     Exit code 1 on any problem.
import { readFileSync, readdirSync } from 'node:fs';
import Ajv from 'ajv';

const root = new URL('../', import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));

// Official vendor domains. A source must be on one of its vendor's domains.
export const ALLOWED = {
  '1Password': ['1password.com', '1password.dev'], AWS: ['aws.amazon.com', 'amazon.com'], Atlassian: ['atlassian.com'], Box: ['box.com'],
  Cloudflare: ['cloudflare.com', 'cloudflarestatus.com'], CrowdStrike: ['crowdstrike.com'], CyberArk: ['cyberark.com'],
  Databricks: ['databricks.com'], Datadog: ['datadoghq.com'], Docker: ['docker.com', 'dockerstatus.com'], Dropbox: ['dropbox.com'],
  GitHub: ['github.com', 'githubstatus.com'], GitLab: ['gitlab.com'], Google: ['workspace.google.com', 'google.com'],
  'Google Cloud': ['cloud.google.com'], HashiCorp: ['hashicorp.com'], HubSpot: ['hubspot.com'], JFrog: ['jfrog.com', 'jfrog.io'],
  Jamf: ['jamf.com'], JumpCloud: ['jumpcloud.com'], 'Keeper Security': ['keepersecurity.com', 'keeper.io'],
  Microsoft: ['learn.microsoft.com', 'msrc.microsoft.com', 'status.microsoft', 'status.cloud.microsoft', 'azure.status.microsoft'],
  Netlify: ['netlify.com', 'netlifystatus.com'], Okta: ['okta.com'], 'Palo Alto Networks': ['paloaltonetworks.com'],
  'Ping Identity': ['pingidentity.com'], Salesforce: ['salesforce.com'], ServiceNow: ['servicenow.com'], Slack: ['slack.com', 'slack-status.com'],
  Snowflake: ['snowflake.com'], Splunk: ['splunk.com'], Stripe: ['stripe.com'], Vercel: ['vercel.com', 'vercel-status.com'],
  Workday: ['workday.com'], Zendesk: ['zendesk.com'], Zoom: ['zoom.com', 'zoomstatus.com'], Zscaler: ['zscaler.com'],
};
// Community, Q&A and forum pages are never used, even on a vendor's own domain.
export const BLOCKED = [/(^|\.)community\./, /(^|\.)forums?\./, /(^|\.)answers\./, /(^|\.)discuss/, /\/community\//i, /\/forums?\//i, /\/questions\//i, /\/t5\//, /\/discussions?\//i, /(^|\.)stackoverflow\.com$/, /(^|\.)reddit\.com$/, /(^|\.)medium\.com$/, /\/blog\//i];

export function sourceAllowed(s) {
  let u;
  try { u = new URL(s.url); } catch { return 'URL does not parse'; }
  if (u.protocol !== 'https:') return 'not https';
  const host = u.hostname;
  const ok = (ALLOWED[s.vendor] || []).some((d) => host === d || host.endsWith('.' + d));
  if (!ok) return `host ${host} is not an official ${s.vendor} domain`;
  // Stripe's own help articles live under support.stripe.com/questions/; they are written by Stripe, not users.
  const stripeHelp = host === 'support.stripe.com' && u.pathname.startsWith('/questions/');
  if (!stripeHelp && BLOCKED.some((r) => r.test(host) || r.test(u.pathname))) return 'community, forum or blog page';
  if (s.raw && !s.raw.startsWith('https://raw.githubusercontent.com/github/docs/') && !s.raw.startsWith('https://raw.githubusercontent.com/MicrosoftDocs/')) return 'raw copy is not from the vendor\'s own repository';
  return null;
}

export function validateAll() {
  const errors = [];
  const ajv = new Ajv({ allErrors: true, strict: false });
  const vPlatform = ajv.compile(read('schemas/platform.schema.json'));
  const vSources = ajv.compile(read('schemas/sources.schema.json'));
  const vList = ajv.compile(read('schemas/platforms.schema.json'));
  const sources = read('rules/sources.json');
  if (!vSources(sources)) errors.push(...vSources.errors.map((e) => `sources.json ${e.instancePath} ${e.message}`));
  const list = read('rules/platforms.json');
  if (!vList(list)) errors.push(...vList.errors.map((e) => `platforms.json ${e.instancePath} ${e.message}`));
  const S = new Map();
  for (const s of sources.sources) {
    if (S.has(s.id)) errors.push(`duplicate source id ${s.id}`);
    S.set(s.id, s);
    const bad = sourceAllowed(s);
    if (bad) errors.push(`source ${s.id}: ${bad}`);
    if (s.phrase.split(/\s+/).length > 12) errors.push(`source ${s.id}: phrase is longer than 12 words`);
  }
  const used = new Set();
  const ids = new Set();
  const files = new Set(readdirSync(new URL('rules/', root)).filter((f) => f.endsWith('.json')));
  for (const m of list.platforms) {
    if (ids.has(m.id)) errors.push(`duplicate platform ${m.id}`);
    ids.add(m.id);
    if (!files.has(m.file)) { errors.push(`${m.id}: file ${m.file} missing`); continue; }
    const p = read(`rules/${m.file}`);
    const where = `rules/${m.file}`;
    if (!vPlatform(p)) errors.push(...vPlatform.errors.map((e) => `${where} ${e.instancePath} ${e.message}`));
    if (p.id !== m.id) errors.push(`${where}: id ${p.id} does not match ${m.id}`);
    if (p.name !== m.name) errors.push(`${where}: name differs from platforms.json`);
    const src = (sid, what) => {
      if (sid === 'standard') return;
      used.add(sid);
      if (!S.has(sid)) errors.push(`${where}: ${what} points to missing source ${sid}`);
    };
    const stepIds = new Set();
    for (const s of p.steps || []) { if (stepIds.has(s.id)) errors.push(`${where}: duplicate step ${s.id}`); stepIds.add(s.id); src(s.source, `step ${s.id}`); for (const x of s.see || []) src(x, `step ${s.id}`); }
    const clockIds = new Set((p.clocks || []).map((c) => c.id));
    for (const c of p.clocks || []) { src(c.source, `clock ${c.id}`); if (!stepIds.has(c.startsWith)) errors.push(`${where}: clock ${c.id} starts with missing step ${c.startsWith}`); }
    const wayIds = new Set();
    for (const w of p.ways || []) {
      if (wayIds.has(w.id)) errors.push(`${where}: duplicate way ${w.id}`);
      wayIds.add(w.id);
      src(w.source, `way ${w.id}`);
      for (const g of w.requires) for (const id of g) if (!stepIds.has(id)) errors.push(`${where}: way ${w.id} needs missing switch ${id}`);
      for (const c of w.clocks || []) if (!clockIds.has(c)) errors.push(`${where}: way ${w.id} uses missing clock ${c}`);
      for (const o of w.order || []) for (const id of [...o.first, o.then]) if (!stepIds.has(id)) errors.push(`${where}: way ${w.id} order uses missing switch ${id}`);
    }
    for (const s of p.steps || []) if (![...(p.ways || [])].some((w) => w.requires.flat().includes(s.id))) errors.push(`${where}: step ${s.id} closes no way back in`);
    for (const n of [...(p.mistakes || []), ...(p.dependsNotes || [])]) src(n.source, 'note');
    for (const sid of Object.values(p.vendorBox || {})) src(sid, 'vendor box');
    for (const sid of Object.values(p.vendorBox || {})) if (S.has(sid) && S.get(sid).vendor !== p.vendor && !(p.vendor === 'Atlassian')) errors.push(`${where}: vendor box link ${sid} is from ${S.get(sid).vendor}, not ${p.vendor}`);
    if (p.coverage === 'links' && (p.steps.length || p.ways.length)) errors.push(`${where}: links-only platform has steps`);
    if (p.coverage !== 'links' && (!p.steps.length || !p.ways.length)) errors.push(`${where}: ${p.coverage} playbook has no steps`);
    if (p.coverage === 'full' && p.ways.some((w) => w.unknown)) errors.push(`${where}: full playbook has unknown items; mark it partial`);
    if (m.group === 'Main' && p.mistakes.length !== 5) errors.push(`${where}: main platforms need exactly 5 notes`);
    if (p.mistakes.length > 5) errors.push(`${where}: more than 5 notes`);
    if (!Object.keys(p.vendorBox).length) errors.push(`${where}: no vendor link`);
  }
  for (const f of files) if (!['platforms.json', 'sources.json', 'queries.json'].includes(f) && !list.platforms.some((m) => m.file === f)) errors.push(`rules/${f} is not listed in platforms.json`);
  const q = read('rules/queries.json');
  for (const [pid, entry] of Object.entries(q.platforms)) {
    if (!ids.has(pid)) errors.push(`queries.json: unknown platform ${pid}`);
    for (const k of ['own', 'sentinel']) {
      const e = entry[k];
      if (!e) continue;
      for (const sid of [e.source, e.alsoSource, ...(e.alsoSources || [])].filter(Boolean)) { used.add(sid); if (!S.has(sid)) errors.push(`queries.json ${pid}.${k}: missing source ${sid}`); }
      for (const c of [e.arrival, ...(e.checks || [])].filter((x) => x && typeof x === 'object')) if (c.tested !== false) errors.push(`queries.json ${pid}.${k}: "${c.title}" must say tested: false until it is run on live logs`);
    }
  }
  for (const id of S.keys()) if (!used.has(id)) errors.push(`source ${id} is not used by any rule`);
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const errors = validateAll();
  if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} problem(s).`); process.exit(1); }
  console.log('All rule files are valid.');
}
