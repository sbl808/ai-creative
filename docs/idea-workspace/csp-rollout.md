# CSP rollout plan — report-only to enforced

## What happened

An enforced `Content-Security-Policy` header was tried on
`feature/idea-workspace-entry`. `scripts/security-tests.mjs` pins the
report-only header name in eight checks (section "B) HTML Content Security
Policy rollout"), so the change turned CI red. That suite is 54KB and is
rewritten by hand in this workflow, so editing it in the same commit as the
header flip was not safe. The flip was reverted; the policy stays
`Content-Security-Policy-Report-Only`.

## Current state (verified)

- `HTMLRewriter` in `worker/src/index.js` tags every `<script>` and `<style>`
  with a per-response nonce, so nonce-based `script-src` / `style-src` already
  work.
- `script-src-attr 'none'` and no inline event handlers (`onclick="..."`) in
  `worker/src/frontend`.
- 14 legacy `style="..."` attributes remain (creations 6, projects 4, home 4),
  which an enforced policy would block unless `style-src-attr 'unsafe-inline'`
  is added.
- No `fetch()` to external hosts, so `connect-src 'self'` holds.

## Steps to enforce (one change set, one verification pass)

1. Update `scripts/security-tests.mjs` separately:
   - read `content-security-policy` instead of `...-report-only`;
   - assert the report-only header is absent;
   - scope the `'unsafe-inline'` assertion to `script-src` only, because
     `style-src-attr 'unsafe-inline'` is intentional.
   Run the full security suite before touching the worker.
2. Add `style-src-attr 'unsafe-inline'` to `HTML_CSP_DIRECTIVES`.
3. Flip the header name in `buildHtmlSecurityHeaders`.
4. Smoke-test `/`, `/app`, `/app/ideas`, `/app/story` in a real browser with
  devtools console open; there must be zero CSP violations.
5. Only then consider a deploy (`Deploy လုပ်ပါ: ...` approval required).

## Status

Step 1 is the blocker. Nothing here is deployed.
