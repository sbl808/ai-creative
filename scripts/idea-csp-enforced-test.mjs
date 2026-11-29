import assert from 'node:assert/strict';
import { buildHtmlSecurityHeaders, createCspNonce } from '../worker/src/middleware/securityHeaders.js';

const nonce = createCspNonce();
const headers = buildHtmlSecurityHeaders(nonce);

assert.ok(headers['Content-Security-Policy'], 'CSP must be served as an enforced header');
assert.equal(headers['Content-Security-Policy-Report-Only'], undefined, 'report-only header must be gone');
const policy = headers['Content-Security-Policy'];
assert.match(policy, /script-src-attr 'none'/, 'inline event handlers stay blocked');
assert.match(policy, /style-src-attr 'unsafe-inline'/, 'legacy style attributes need an explicit allowance');
assert.ok(policy.includes(`script-src 'self' 'nonce-${nonce}'`), 'inline scripts must carry the request nonce');
assert.ok(policy.includes(`style-src 'self' 'nonce-${nonce}'`), 'inline styles must carry the request nonce');
assert.match(policy, /frame-ancestors 'none'/);
assert.throws(() => buildHtmlSecurityHeaders('short'), /invalid_csp_nonce/);
console.log('Idea CSP enforcement checks passed.');
