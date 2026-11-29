import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildHtmlSecurityHeaders, createCspNonce } from '../worker/src/middleware/securityHeaders.js';

const nonce = createCspNonce();
const headers = buildHtmlSecurityHeaders(nonce);
const policy = headers['Content-Security-Policy'];

assert.ok(policy, 'CSP is served enforced');
assert.equal(headers['Content-Security-Policy-Report-Only'], undefined);
assert.match(policy, /script-src-attr 'none'/);
assert.match(policy, /style-src-attr 'unsafe-inline'/);
assert.ok(policy.includes(`script-src 'self' 'nonce-${nonce}'`));
assert.ok(policy.includes(`style-src 'self' 'nonce-${nonce}'`));
assert.match(policy, /frame-ancestors 'none'/);
assert.throws(() => buildHtmlSecurityHeaders('short'), /invalid_csp_nonce/);

const unsafeInline = policy.split('; ').filter((directive) => directive.includes("'unsafe-inline'"));
assert.deepEqual(unsafeInline.map((directive) => directive.split(' ')[0]), ['style-src-attr'],
  'unsafe-inline is scoped to style attributes only');

const indexSource = await readFile(new URL('../worker/src/index.js', import.meta.url), 'utf8');
assert.match(indexSource, /new HTMLRewriter\(\)/, 'inline scripts rely on the rewriter for nonces');
assert.match(indexSource, /\.on\('script'/, 'script elements must be nonce-tagged');
assert.match(indexSource, /\.on\('style'/, 'style elements must be nonce-tagged');

console.log('Idea CSP enforce-state checks passed.');
