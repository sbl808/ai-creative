// One-shot finalize: flip style-src-attr to 'none' and update the assertions
// that pinned the temporary 'unsafe-inline' allowance.
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = process.argv[2] || '.';
const edits = [
  {
    path: 'worker/src/middleware/securityHeaders.js',
    from: "// Enforced since the CSP rollout in docs/idea-workspace/csp-rollout.md. Inline\n// style attributes stay allowed via style-src-attr until the legacy style=\"...\"\n// attributes are converted to CSS classes.",
    to: "// Enforced since the CSP rollout in docs/idea-workspace/csp-rollout.md.\n// style-src-attr is now 'none': every literal style=\"...\" attribute was\n// converted to a utility class (see docs/idea-workspace/csp-style-attributes.md).\n// CSSOM writes (element.style.x = ...) are not restricted by CSP and remain the\n// only way styles change at runtime.",
  },
  {
    path: 'worker/src/middleware/securityHeaders.js',
    from: "\"style-src-attr 'unsafe-inline'\",",
    to: "\"style-src-attr 'none'\",",
  },
  {
    path: 'scripts/security-tests.mjs',
    from: "  check('CSP allows unsafe-inline only for style attributes',\n    unsafeInlineDirectives.every((directive) => directive.startsWith('style-src-attr ')));",
    to: "  check('CSP allows no unsafe-inline directive at all', unsafeInlineDirectives.length === 0);\n  check('CSP forbids inline style attributes', policy.includes(\"style-src-attr 'none'\"));",
  },
  {
    path: 'scripts/idea-csp-rollout-test.mjs',
    from: "assert.match(policy, /style-src-attr 'unsafe-inline'/);",
    to: "assert.match(policy, /style-src-attr 'none'/);",
  },
  {
    path: 'scripts/idea-csp-rollout-test.mjs',
    from: "const unsafeInline = policy.split('; ').filter((directive) => directive.includes(\"'unsafe-inline'\"));\nassert.deepEqual(unsafeInline.map((directive) => directive.split(' ')[0]), ['style-src-attr'],\n  'unsafe-inline is scoped to style attributes only');",
    to: "const unsafeInline = policy.split('; ').filter((directive) => directive.includes(\"'unsafe-inline'\"));\nassert.deepEqual(unsafeInline, [], 'no unsafe-inline remains in the HTML policy');",
  },
];

for (const e of edits) {
  const abs = ROOT + '/' + e.path;
  const src = readFileSync(abs, 'utf8');
  if (!src.includes(e.from)) throw new Error('anchor missing in ' + e.path + ': ' + e.from.slice(0, 40));
  writeFileSync(abs, src.replace(e.from, e.to));
}

const header = readFileSync(ROOT + '/worker/src/middleware/securityHeaders.js', 'utf8');
if (header.includes("'unsafe-inline'")) throw new Error('unsafe-inline still present in securityHeaders.js');
console.log('finalize OK: style-src-attr is none, no unsafe-inline remains');
