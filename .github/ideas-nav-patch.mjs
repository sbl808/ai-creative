// One-shot: render the Idea Workspace nav entry from the shared sidebar on
// every shell, and give the /app/ideas page the app-shell wrapper its sidebar
// CSS depends on.
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = process.argv[2] || '.';
const read = (p) => readFileSync(ROOT + '/' + p, 'utf8');
const write = (p, s) => writeFileSync(ROOT + '/' + p, s);
const mustReplace = (s, from, to, times = 1) => {
  const n = s.split(from).length - 1;
  if (n !== times) throw new Error(`anchor count ${n} != ${times}: ${from.slice(0, 50)}`);
  return s.split(from).join(to);
};

// ---- shared.js -----------------------------------------------------------
let shared = read('worker/src/frontend/shared.js');
shared = mustReplace(
  shared,
  "import { AICS_DESIGN_SYSTEM_CSS, AICS_STUDIO_UI_CSS } from './design-system.js';",
  "import { AICS_DESIGN_SYSTEM_CSS, AICS_STUDIO_UI_CSS } from './design-system.js';\nimport { IDEA_ENTRY_LABELS } from './ideas/entry.js';",
);
shared = mustReplace(
  shared,
  '// ---- App Shell Sidebar (Home / Creations ပုံစံ — Hamburger + Backdrop + Brand) ----',
  '// ---- Idea Workspace nav entry (Creative Entry Point, not an eighth Studio) ----\n' +
  '// Rendered server-side so every shell shows it; the client injector in\n' +
  '// ideas/entry.js then finds it already present and does nothing.\n' +
  'function ideaNavLink(activeId) {\n' +
  "  const active = activeId === 'ideas' ? ' active' : '';\n" +
  "  return '<a class=\"nav-item' + active + '\" href=\"/app/ideas\" data-ideas-nav=\"true\">' +\n" +
  "    '<span class=\"nav-icon-circle\">\\uD83D\\uDCA1</span>' +\n" +
  "    '<span class=\"nav-text\">' + escapeHtml(IDEA_ENTRY_LABELS.nav) + '</span></a>';\n" +
  '}\n\n' +
  '// ---- App Shell Sidebar (Home / Creations ပုံစံ — Hamburger + Backdrop + Brand) ----',
);
shared = mustReplace(
  shared,
  `    '  <div class="nav-label" data-i18n="nav.studios">STUDIOS</div>\\n' +`,
  `    '  ' + ideaNavLink(activeId) + '\\n' +\n    '  <div class="nav-label" data-i18n="nav.studios">STUDIOS</div>\\n' +`,
  2,
);
write('worker/src/frontend/shared.js', shared);

// ---- ideas.js ------------------------------------------------------------
let ideas = read('worker/src/frontend/ideas.js');
ideas = mustReplace(
  ideas,
  "</style></head><body>\n${renderSidebar('ideas')}\n<main>",
  "</style></head><body>\n<div class=\"aics-app\" id=\"aicsApp\">\n<div class=\"layout\">\n${renderSidebar('ideas')}\n<main class=\"main-content aics-main\">",
);
ideas = mustReplace(ideas, '</script></body></html>`;', '</script>\n</div>\n</div>\n</body></html>`;');
write('worker/src/frontend/ideas.js', ideas);

// ---- security-tests.mjs --------------------------------------------------
let tests = read('scripts/security-tests.mjs');
tests = mustReplace(
  tests,
  `  check('Ideas page admin link visibility works without the app shell wrapper',\n    ideasSource.includes("\${renderSidebar('ideas')}") &&\n    !ideasSource.includes('class="aics-app"') &&\n    sharedSource.includes('.side-btn.aics-admin-link{display:none;}'));`,
  `  check('Ideas page renders inside the app shell so the sidebar CSS applies',\n    ideasSource.includes("\${renderSidebar('ideas')}") &&\n    ideasSource.includes('class="aics-app"') &&\n    sharedSource.includes('.side-btn.aics-admin-link{display:none;}') &&\n    sharedSource.includes('.aics-app .side-btn.aics-admin-link{display:none;}'));`,
);
write('scripts/security-tests.mjs', tests);

console.log('patch OK: shared sidebar entry, ideas shell wrapper, updated assertion');
