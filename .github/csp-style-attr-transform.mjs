// One-shot: replace literal inline style attributes with utility classes.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.argv[2] || '.';
const APPLY = process.argv.includes('--apply');

const FILES = [
  'worker/src/frontend/projects.js',
  'worker/src/frontend/home.js',
  'worker/src/frontend/creations.js',
  'worker/src/frontend/studios/subtitle/ui.js',
  'worker/src/frontend/studios/story-video-plan/ui.js',
  'worker/src/frontend/studios/short/model-pilot.js',
  'worker/src/frontend/studios/shop/model-pilot.js',
  'worker/src/frontend/studios/content/page.js',
  'worker/src/frontend/studios/content/ui.js',
  'worker/src/frontend/studios/content/fragments.js',
  'worker/src/frontend/studios/content/model-pilot.js',
  'worker/src/frontend/studios/voice/model-pilot.js',
  'worker/src/frontend/studios/voice/helpers.js',
  'worker/src/frontend/studios/story/model-pilot.js',
  'worker/src/frontend/studios/image/model-pilot.js',
  'worker/src/frontend/storage/backup/recovery-ui.js',
];

const MAP = new Map(Object.entries({
  'border-top:none;padding-top:0;': ['u-no-rule'],
  'color:var(--cyan);text-decoration:underline;': ['u-link-cyan'],
  'color:var(--text3);': ['u-text-dim'],
  'color:var(--warning);': ['u-text-warning'],
  'display:block;width:100%;max-width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--subtitle-border-strong);border-radius:8px;background:var(--subtitle-subtle);color:var(--subtitle-text);font:inherit;': ['u-subtitle-input'],
  'display:flex;flex-direction:column;gap:10px': ['u-stack'],
  'display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between': ['u-bar'],
  'display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 24px;': ['u-toolbar'],
  'display:flex;gap:8px': ['u-row'],
  'display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap': ['u-row-between'],
  'display:none;': ['u-hidden'],
  'display:none;justify-content:center;': ['u-hidden', 'u-justify-center'],
  'display:none;margin-top:14px;': ['u-hidden', 'u-mt-14'],
  'display:none;margin-top:16px;': ['u-hidden', 'u-mt-16'],
  'font-size:12px;opacity:.75': ['u-meta'],
  'font-size:13px;opacity:.8;margin:0 0 10px': ['u-note'],
  'font-size:15px;margin:18px 0 6px;': ['u-heading-sm'],
  'font-size:15px;margin-bottom:6px;': ['u-heading-sm-tight'],
  'font-size:17px;margin-bottom:8px;': ['u-heading'],
  'grid-column:1/-1;': ['u-span-all'],
  'height:1px;background:var(--border);margin:24px 0;': ['u-divider'],
  'margin:0 0 18px;': ['u-mb-18'],
  'margin:16px 0;': ['u-my-16'],
  'margin-bottom:0;': ['u-mb-0'],
  'margin-bottom:12px;': ['u-mb-12'],
  'margin-bottom:14px;': ['u-mb-14'],
  'margin-top:10px;': ['u-mt-10'],
  'margin-top:12px;': ['u-mt-12'],
  'margin-top:14px;': ['u-mt-14'],
  'margin-top:18px;': ['u-mt-18'],
  'margin-top:2px;': ['u-mt-2'],
  'margin-top:4px;': ['u-mt-4'],
  'margin-top:8px;': ['u-mt-8'],
  'min-height:130px;': ['u-min-h-130'],
  'min-height:64px;': ['u-min-h-64'],
  'min-height:70px;': ['u-min-h-70'],
  'padding:14px;border:1px solid var(--border);border-radius:10px;background:var(--card2);margin-top:12px;': ['u-card-note'],
  'padding:40px;text-align:center;': ['u-empty'],
  'text-decoration:underline;': ['u-underline'],
}));

const UTIL_CSS = `
/* --- CSP: inline style attributes replaced by utilities (see docs/idea-workspace/csp-style-attributes.md) --- */
.aics-app .u-hidden { display: none !important; }
.aics-app .u-justify-center { justify-content: center !important; }
.aics-app .u-row { display: flex !important; gap: 8px !important; }
.aics-app .u-row-between { display: flex !important; gap: 8px !important; align-items: center !important; justify-content: space-between !important; flex-wrap: wrap !important; }
.aics-app .u-bar { display: flex !important; flex-wrap: wrap !important; gap: 8px !important; align-items: center !important; justify-content: space-between !important; }
.aics-app .u-toolbar { display: flex !important; flex-wrap: wrap !important; gap: 8px !important; margin: 16px 0 24px !important; }
.aics-app .u-stack { display: flex !important; flex-direction: column !important; gap: 10px !important; }
.aics-app .u-meta { font-size: 12px !important; opacity: .75 !important; }
.aics-app .u-note { font-size: 13px !important; opacity: .8 !important; margin: 0 0 10px !important; }
.aics-app .u-heading { font-size: 17px !important; margin-bottom: 8px !important; }
.aics-app .u-heading-sm { font-size: 15px !important; margin: 18px 0 6px !important; }
.aics-app .u-heading-sm-tight { font-size: 15px !important; margin-bottom: 6px !important; }
.aics-app .u-text-dim { color: var(--text3) !important; }
.aics-app .u-text-warning { color: var(--warning) !important; }
.aics-app .u-link-cyan { color: var(--cyan) !important; text-decoration: underline !important; }
.aics-app .u-underline { text-decoration: underline !important; }
.aics-app .u-span-all { grid-column: 1 / -1 !important; }
.aics-app .u-divider { height: 1px !important; background: var(--border) !important; margin: 24px 0 !important; }
.aics-app .u-no-rule { border-top: none !important; padding-top: 0 !important; }
.aics-app .u-empty { padding: 40px !important; text-align: center !important; }
.aics-app .u-card-note { padding: 14px !important; border: 1px solid var(--border) !important; border-radius: 10px !important; background: var(--card2) !important; margin-top: 12px !important; }
.aics-app .u-subtitle-input { display: block !important; width: 100% !important; max-width: 100% !important; min-height: 44px !important; padding: 10px 12px !important; border: 1px solid var(--subtitle-border-strong) !important; border-radius: 8px !important; background: var(--subtitle-subtle) !important; color: var(--subtitle-text) !important; font: inherit !important; }
.aics-app .u-min-h-64 { min-height: 64px !important; }
.aics-app .u-min-h-70 { min-height: 70px !important; }
.aics-app .u-min-h-130 { min-height: 130px !important; }
.aics-app .u-mt-2 { margin-top: 2px !important; }
.aics-app .u-mt-4 { margin-top: 4px !important; }
.aics-app .u-mt-8 { margin-top: 8px !important; }
.aics-app .u-mt-10 { margin-top: 10px !important; }
.aics-app .u-mt-12 { margin-top: 12px !important; }
.aics-app .u-mt-14 { margin-top: 14px !important; }
.aics-app .u-mt-18 { margin-top: 18px !important; }
.aics-app .u-mb-0 { margin-bottom: 0 !important; }
.aics-app .u-mb-12 { margin-bottom: 12px !important; }
.aics-app .u-mb-14 { margin-bottom: 14px !important; }
.aics-app .u-mb-18 { margin-bottom: 18px !important; }
.aics-app .u-my-16 { margin: 16px 0 !important; }
`;

function scanTags(text) {
  const tags = [];
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf('<', i);
    if (lt < 0) break;
    const nxt = text[lt + 1] || '';
    if (!/[A-Za-z/!]/.test(nxt)) { i = lt + 1; continue; }
    let j = lt + 1;
    let quote = null;
    while (j < text.length) {
      const c = text[j];
      if (quote) { if (c === quote) quote = null; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
      j++;
    }
    if (j >= text.length) break;
    tags.push({ start: lt, end: j + 1, text: text.slice(lt, j + 1) });
    i = j + 1;
  }
  return tags;
}

function rewriteTag(tag, stats) {
  if (/^<\s*\//.test(tag)) return { tag, changed: false };
  const body = tag;
  let nameEnd = 1;
  while (nameEnd < body.length && !/[\s/>]/.test(body[nameEnd])) nameEnd++;
  const attrs = [];
  let p = nameEnd;
  while (p < body.length) {
    while (p < body.length && /\s/.test(body[p])) p++;
    if (p >= body.length || body[p] === '>' || (body[p] === '/' && body[p + 1] === '>')) break;
    const nameStart = p;
    while (p < body.length && !/[\s=>]/.test(body[p])) p++;
    const name = body.slice(nameStart, p);
    let value = null; let vStart = -1; let vEnd = -1; let quoted = false;
    if (body[p] === '=') {
      p++;
      if (body[p] === '"' || body[p] === "'") {
        const q = body[p]; quoted = true;
        const close = body.indexOf(q, p + 1);
        vStart = p + 1; vEnd = close;
        value = body.slice(vStart, vEnd);
        p = close + 1;
      } else {
        vStart = p;
        while (p < body.length && !/[\s>]/.test(body[p])) p++;
        vEnd = p;
        value = body.slice(vStart, vEnd);
      }
    }
    attrs.push({ name: name.toLowerCase(), rawName: name, nameStart, end: p, value, vStart, vEnd, quoted });
    if (p >= body.length) break;
  }
  const styleAttr = attrs.find(a => a.name === 'style');
  if (!styleAttr) return { tag, changed: false };
  const classes = MAP.get(styleAttr.value);
  if (!classes) {
    stats.unknown.push(styleAttr.value);
    return { tag, changed: false };
  }
  const classAttr = attrs.find(a => a.name === 'class' && a.value !== null);
  let newTag;
  if (classAttr) {
    newTag = body.slice(0, classAttr.vEnd) + ' ' + classes.join(' ') + body.slice(classAttr.vEnd);
    newTag = newTag.slice(0, styleAttr.nameStart) + newTag.slice(styleAttr.end);
  } else {
    const rep = ` class="${classes.join(' ')}"`;
    newTag = body.slice(0, styleAttr.nameStart) + rep + body.slice(styleAttr.end);
  }
  stats.converted++;
  for (const c of classes) stats.classes[c] = (stats.classes[c] || 0) + 1;
  return { tag: newTag, changed: true };
}

const stats = { converted: 0, unknown: [], classes: {} };
const results = [];
for (const rel of FILES) {
  const abs = join(ROOT, rel);
  const src = readFileSync(abs, 'utf8');
  const before = src.split('style="').length - 1;
  let out = '';
  let last = 0;
  let fileCount = 0;
  for (const t of scanTags(src)) {
    const r = rewriteTag(t.text, stats);
    if (r.changed) {
      out += src.slice(last, t.start) + r.tag;
      last = t.end;
      fileCount++;
    }
  }
  out += src.slice(last);
  results.push({ rel, before, after: out.split('style="').length - 1, fileCount });
}

const dsPath = join(ROOT, 'worker/src/frontend/design-system.js');
let ds = readFileSync(dsPath, 'utf8');
if (!ds.includes('CSP: inline style attributes replaced by utilities')) {
  const anchor = '\n</style>`;';
  if (!ds.includes(anchor)) throw new Error('design-system anchor missing');
  ds = ds.replace(anchor, UTIL_CSS + anchor);
}

const helpersPath = join(ROOT, 'worker/src/frontend/studios/content/helpers.js');
let helpers = readFileSync(helpersPath, 'utf8');
const revealFixes = [
  ["vp.textContent=content;vp.style.display='';", "vp.textContent=content;vp.style.display='block';"],
  ["ap.textContent=content;ap.style.display='';", "ap.textContent=content;ap.style.display='block';"],
];
for (const [from, to] of revealFixes) {
  if (!helpers.includes(from)) throw new Error('reveal anchor missing: ' + from);
  helpers = helpers.replace(from, to);
}

const leftovers = results.reduce((s, r) => s + r.after, 0);
console.log('files:', results.length);
for (const r of results) console.log(`  ${r.rel}: ${r.before} -> ${r.after} (converted ${r.fileCount})`);
console.log('converted attributes:', stats.converted);
console.log('leftover style attributes:', leftovers);
if (stats.unknown.length) console.log('UNKNOWN declarations:', stats.unknown);
if (leftovers !== 0) { console.error('RESULT: FAIL - leftover inline style attributes'); process.exit(1); }
if (stats.converted !== 121) { console.error('RESULT: FAIL - expected 121 converted, got ' + stats.converted); process.exit(1); }

if (APPLY) {
  for (const r of results) {
    const abs = join(ROOT, r.rel);
    const src = readFileSync(abs, 'utf8');
    let out = ''; let last = 0;
    const st2 = { converted: 0, unknown: [], classes: {} };
    for (const t of scanTags(src)) {
      const rr = rewriteTag(t.text, st2);
      if (rr.changed) { out += src.slice(last, t.start) + rr.tag; last = t.end; }
    }
    out += src.slice(last);
    writeFileSync(abs, out);
  }
  writeFileSync(dsPath, ds);
  writeFileSync(helpersPath, helpers);
  console.log('APPLIED');
}
console.log('RESULT: OK');
