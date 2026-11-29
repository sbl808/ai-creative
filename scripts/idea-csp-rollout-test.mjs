import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildHtmlSecurityHeaders, createCspNonce } from '../worker/src/middleware/securityHeaders.js';

const nonce = createCspNonce();
const headers = buildHtmlSecurityHeaders(nonce);
const policy = headers['Content-Security-Policy-Report-Only'];

assert.ok(policy, 'CSP is currently served in report-only mode');
assert.equal(headers['Content-Security-Policy'], undefined);
assert.match(policy, /script-src-attr 'none'/);
assert.ok(policy.includes(`script-src 'self' 'nonce-${nonce}'`));
assert.ok(policy.includes(`style-src 'self' 'nonce-${nonce}'`));
assert.match(policy, /frame-ancestors 'none'/);
assert.throws(() => buildHtmlSecurityHeaders('short'), /invalid_csp_nonce/);

const indexSource = await readFile(new URL('../worker/src/index.js', import.meta.url), 'utf8');
assert.match(indexSource, /new HTMLRewriter\(\)/, 'inline scripts rely on the rewriter for nonces');
assert.match(indexSource, /\.on\('script'/, 'script elements must be nonce-tagged');
assert.match(indexSource, /\.on\('style'/, 'style elements must be nonce-tagged');

// Enforced mode is blocked on two follow-ups, both tracked in
// docs/idea-workspace/csp-rollout.md:
// 1. scripts/security-tests.mjs pins the report-only header name (54KB suite).
// 2. 14 legacy style="..." attributes need style-src-attr 'unsafe-inline'.
console.log('Idea CSP rollout-state checks passed.');
