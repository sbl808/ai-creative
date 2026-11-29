# CSP rollout — report-only to enforced

## Current state (enforced)

`buildHtmlSecurityHeaders()` in `worker/src/middleware/securityHeaders.js` returns
a single enforced `Content-Security-Policy` header. The report-only header is
gone.

- `default-src 'self'`, `base-uri 'self'`, `object-src 'none'`,
  `frame-ancestors 'none'`, `form-action 'self'`
- `script-src`, `script-src-elem`, `style-src` = `'self'` plus a per-response
  nonce injected by `HTMLRewriter` in `worker/src/index.js`
- `script-src-attr 'none'` — no inline event handlers
- `style-src-attr 'unsafe-inline'` — interim allowance, see the inventory below

## Browser smoke (verified)

Method, run against the merged tree at `999c0bf`:

1. `worker.fetch` renders `/`, `/app`, `/app/ideas`, `/app/creations`,
   `/app/projects`, `/app/story` with a signed `aics_token` cookie, producing the
   real HTML and the real `Content-Security-Policy` header.
2. A local HTTP server replays each response with that header plus one
   nonce-tagged probe script that listens on `securitypolicyviolation` and writes
   the violations into a `data-csp` attribute.
3. Headless Chromium (`--headless=new --dump-dom`) loads each page and the
   attribute is read back from the dumped DOM.
4. Negative control: a page with an un-nonced inline script reports
   `[script-src-elem|inline]`, proving the capture actually fires.

| Page | CSP violations |
| --- | --- |
| `/` | 0 |
| `/app` | 0 |
| `/app/ideas` | 0 |
| `/app/creations` | 0 |
| `/app/projects` | 0 |
| `/app/story` | 0 |
| negative control | 1 (expected) |

Every page is a single document with all scripts and styles inline and
nonce-tagged, so nothing depends on an external asset: the smoke covers the
whole document as served.

## Inline style attribute inventory (why the allowance stays)

`style="..."` appears on **115 lines (121 attributes) across 16 frontend files**:

| File | Lines |
| --- | --- |
| `studios/content/ui.js` | 18 |
| `storage/backup/recovery-ui.js` | 14 |
| `studios/voice/model-pilot.js` | 11 |
| `studios/shop/model-pilot.js` | 11 |
| `studios/image/model-pilot.js` | 11 |
| `studios/story/model-pilot.js` | 10 |
| `studios/short/model-pilot.js` | 10 |
| `studios/content/model-pilot.js` | 10 |
| `studios/content/fragments.js` | 6 |
| `creations.js` | 4 |
| `studios/story-video-plan/ui.js` | 3 |
| `projects.js` | 2 |
| `home.js` | 2 |
| `studios/content/page.js` | 1 |
| `studios/subtitle/ui.js` | 1 |
| `studios/voice/helpers.js` | 1 |

`element.style.x = ...` assignments are CSSOM writes, not style attributes, and
are not blocked by `style-src-attr`; only literal attributes matter.

## Next step to remove the allowance

Convert the attributes to classes (and `display:none` placeholders to `hidden`
or an `.aics-hidden` utility), then drop `style-src-attr` entirely. That is a
separate change set: it touches the content UI, model-pilot panels and the backup
recovery dialog, and needs its own smoke run per studio page.

## Deploy

Nothing is deployed. A deploy requires explicit approval
(`Deploy လုပ်ပါ: <environment>`), and Cloudflare configuration is untouched.
