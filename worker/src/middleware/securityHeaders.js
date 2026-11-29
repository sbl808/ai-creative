// Enforced since the CSP rollout in docs/idea-workspace/csp-rollout.md.
// style-src-attr is now 'none': every literal style="..." attribute was
// converted to a utility class (see docs/idea-workspace/csp-style-attributes.md).
// CSSOM writes (element.style.x = ...) are not restricted by CSP and remain the
// only way styles change at runtime.
const HTML_CSP_DIRECTIVES = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src-attr 'none'",
  "style-src-attr 'none'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self' data: blob: https:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
];

export function createCspNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function buildHtmlSecurityHeaders(nonce) {
  if (typeof nonce !== 'string' || !/^[A-Za-z0-9+/]{22}==$/.test(nonce)) {
    throw new TypeError('invalid_csp_nonce');
  }

  const policy = HTML_CSP_DIRECTIVES.concat([
    `script-src 'self' 'nonce-${nonce}'`,
    `script-src-elem 'self' 'nonce-${nonce}'`,
    `style-src 'self' 'nonce-${nonce}'`,
  ]).join('; ');

  return {
    'Content-Security-Policy': policy,
  };
}
