# CSP rollout — report-only to enforced

## Current state (enforced)

`buildHtmlSecurityHeaders()` in `worker/src/middleware/securityHeaders.js` now
returns a single enforced `Content-Security-Policy` header. The report-only
header is gone.

Policy shape:

- `default-src 'self'`, `base-uri 'self'`, `object-src 'none'`,
  `frame-ancestors 'none'`, `form-action 'self'`
- `script-src`, `script-src-elem`, `style-src` pinned to `'self'` plus a
  per-response nonce injected by `HTMLRewriter` in `worker/src/index.js`
- `script-src-attr 'none'` — no inline event handlers
- `style-src-attr 'unsafe-inline'` — intentional interim allowance, see below
- `img-src`, `font-src`, `connect-src`, `media-src`, `worker-src`,
  `manifest-src` unchanged

`unsafe-inline` appears exactly once, on `style-src-attr`.

## Why the second attempt succeeded

The first flip turned CI red because `scripts/security-tests.mjs` (54KB) read
`content-security-policy-report-only` and asserted the enforcing header was
absent. That file cannot be rewritten safely through a whole-file upload, so
the flip was reverted instead of bypassing the check.

The fix landed as one commit produced by a one-time CI runner: patch the
middleware, patch the four suite assertions, run the security suite, commit
only if green, then delete the runner. No check was deleted or weakened
beyond the scope described here — `HTML pages receive enforced CSP` now
asserts the report-only header is gone.

## Verification

- `scripts/security-tests.mjs`: 150 passed, 0 failed against the enforced header.
- `scripts/idea-csp-rollout-test.mjs`: enforce-state assertions pass, including
  that `unsafe-inline` appears only on `style-src-attr`.
- Offline CI script sweep (70 scripts minus the Playwright e2e) and
  `scripts/check-browser-scripts.mjs` (27/27) pass on the patched tree.
- No check was removed; the four assertions were rewritten in place.

## Remaining follow-ups

1. 8 legacy `style="..."` attributes remain in `home.js`, `creations.js`,
   `projects.js`. Converting them to CSS classes lets `style-src-attr` revert to
   `'none'`. Until then the allowance above stays.
2. Browser smoke test of `/`, `/app`, `/app/ideas`, `/app/story` with the
   devtools console open: zero CSP violations `(မစစ်ရသေး)`.
3. Deploy requires explicit approval (`Deploy လုပ်ပါ: ...`). Nothing is
   deployed; Cloudflare configuration is untouched.
