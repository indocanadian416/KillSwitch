// Small helpers that build elements. Text is always inserted as plain text, never as HTML.

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

export function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }

const SVG_NS = 'http://www.w3.org/2000/svg';
// Status icons drawn as simple shapes, so status never depends on colour alone.
const ICONS = {
  open: ['M12 3 L22 21 L2 21 Z', 'M12 9 V14', 'M12 17.5 V18'],
  partly: ['M12 3 A9 9 0 1 0 12 21 Z'],
  unknown: ['M9 9 A3 3 0 1 1 13 11.8 C12.3 12.2 12 12.8 12 13.6 V14.5', 'M12 18 V18.5'],
  running: ['M12 7 V12 L15.5 14'],
  'needs-proof': ['M10.5 4 a6.5 6.5 0 1 0 0.01 0 Z', 'M15.5 15.5 L21 21'],
  closed: ['M5 12.5 L10 17.5 L19 7'],
  danger: ['M12 3 L22 21 L2 21 Z', 'M12 9 V14', 'M12 17.5 V18'],
  warn: ['M12 7 V12 L15.5 14'],
  ok: ['M5 12.5 L10 17.5 L19 7'],
  idle: ['M7 12 H17'],
};
export function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', `icon icon-${name}`);
  if (name === 'running' || name === 'warn' || name === 'unknown' || name === 'closed' || name === 'ok' || name === 'needs-proof') {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('cx', '12'); c.setAttribute('cy', '12'); c.setAttribute('r', '9.5');
    if (name === 'needs-proof') { c.setAttribute('cx', '10.5'); c.setAttribute('cy', '10.5'); c.setAttribute('r', '0'); }
    svg.append(c);
  }
  for (const d of ICONS[name] || ICONS.idle) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}
