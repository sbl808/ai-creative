// One-time, self-deleting patch runner for the CSP enforcement commit.
// Runs inside .github/workflows/csp-enforce-once.yml, applies a deterministic
// string-replacement patch with anchors asserted, and leaves the patched files
// in the working tree for the workflow to verify and commit.
import { readFileSync, writeFileSync } from 'node:fs';

function fail(message) {
  console.error('CSP patch failed: ' + message);
  process.exit(1);
}

function replaceOnce(text, from, to, label) {
  if (!text.includes(from)) fail('anchor missing: ' + label);
  if (text.split(from).length !== 2) fail('anchor not unique: ' + label);
  return text.replace(from, to);
}

let headers = readFileSync('worker/src/middleware/securityHeaders.js', 'utf8');
headers = replaceOnce(
  headers,
  '// Report-only for now: scripts/security-tests.mjs still pins this header name and\n// the next step (enforced mode) needs that 54KB suite updated in one verified pass.',
  '// Enforced since the CSP rollout in docs/idea-workspace/csp-rollout.md. Inline\n// style attributes stay allowed via style-src-attr until the legacy style="..."\n// attributes are converted to CSS classes.',
  'middleware comment');
headers = replaceOnce(headers, '  "script-src-attr \'none\'",', '  "script-src-attr \'none\'",\n  "style-src-attr \'unsafe-inline\'",', 'style-src-attr directive');
headers = replaceOnce(headers, "    'Content-Security-Policy-Report-Only': policy,", "    'Content-Security-Policy': policy,", 'header name');
writeFileSync('worker/src/middleware/securityHeaders.js', headers);

let suite = readFileSync('scripts/security-tests.mjs', 'utf8');
suite = replaceOnce(
  suite,
  "  const policy = page.headers.get('content-security-policy-report-only') || '';\n  check('HTML pages receive CSP in report-only mode', !!policy && !page.headers.has('content-security-policy'));",
  "  const policy = page.headers.get('content-security-policy') || '';\n  check('HTML pages receive enforced CSP', !!policy && !page.headers.has('content-security-policy-report-only'));",
  'page policy read and mode check');
suite = replaceOnce(
  suite,
  "  check('CSP does not allow unsafe-inline scripts', !policy.includes(\"'unsafe-inline'\"));",
  "  const unsafeInlineDirectives = policy.split('; ').filter((directive) => directive.includes(\"'unsafe-inline'\"));\n  check('CSP allows unsafe-inline only for style attributes',\n    unsafeInlineDirectives.every((directive) => directive.startsWith('style-src-attr ')));",
  'unsafe-inline check');
suite = replaceOnce(
  suite,
  "  const policy2 = page2.headers.get('content-security-policy-report-only') || '';",
  "  const policy2 = page2.headers.get('content-security-policy') || '';",
  'second policy read');
suite = replaceOnce(
  suite,
  "  check('JSON API response does not receive HTML CSP header', !api.headers.has('content-security-policy-report-only'));",
  "  check('JSON API response does not receive HTML CSP header', !api.headers.has('content-security-policy'));",
  'api header check');
writeFileSync('scripts/security-tests.mjs', suite);

writeFileSync('scripts/idea-csp-rollout-test.mjs', `import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildHtmlSecurityHeaders, createCspNonce } from '../worker/src/middleware/securityHeaders.js';

const nonce = createCspNonce();
const headers = buildHtmlSecurityHeaders(nonce);
const policy = headers['Content-Security-Policy'];

assert.ok(policy, 'CSP is served enforced');
assert.equal(headers['Content-Security-Policy-Report-Only'], undefined);
assert.match(policy, /script-src-attr 'none'/);
assert.match(policy, /style-src-attr 'unsafe-inline'/);
assert.ok(policy.includes(\`script-src 'self' 'nonce-\${nonce}'\`));
assert.ok(policy.includes(\`style-src 'self' 'nonce-\${nonce}'\`));
assert.match(policy, /frame-ancestors 'none'/);
assert.throws(() => buildHtmlSecurityHeaders('short'), /invalid_csp_nonce/);

const unsafeInline = policy.split('; ').filter((directive) => directive.includes("'unsafe-inline'"));
assert.deepEqual(unsafeInline.map((directive) => directive.split(' ')[0]), ['style-src-attr'],
  'unsafe-inline is scoped to style attributes only');

const indexSource = await readFile(new URL('../worker/src/index.js', import.meta.url), 'utf8');
assert.match(indexSource, /new HTMLRewriter\\(\\)/, 'inline scripts rely on the rewriter for nonces');
assert.match(indexSource, /\\.on\\('script'/, 'script elements must be nonce-tagged');
assert.match(indexSource, /\\.on\\('style'/, 'style elements must be nonce-tagged');

console.log('Idea CSP enforce-state checks passed.');
`);

console.log('CSP patch applied to securityHeaders.js, security-tests.mjs, idea-csp-rollout-test.mjs');
