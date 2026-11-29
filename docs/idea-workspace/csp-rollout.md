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

Method, run against the worker at `999c0bf`:

1. `worker.fetch` renders `/`, `/app`, `/app/ideas`, `/app/creations`,
   `/app/projects`, `/app/story` with a signed `aics_token` cookie, producing the
   real HTML and the real `Content-Security-Policy` header (same nonce).
2. A local HTTP server replays each response with that header, with one added
   nonce-tagged probe script listening on `securitypolicyviolation` and writing
   the violations into a `data-csp` attribute.
3. Headless Chromium (`--headless=new --dump-dom`) loads each page; the attribute
   is read back from the dumped DOM.
4. Negative control: a page with an un-nonced inline script plus an inline event
   handler reports `[script-src-elem|inline]`, proving the capture works.

| Page | CSP violations |
| --- | --- |
| `/` | 0 |
| `/app` | 0 |
| `/app/ideas` | 0 |
| `/app/creations` | 0 |
| `/app/projects` | 0 |
| `/app/story` | 0 |
| negative control | 1 (expected) |

Every page is a single document with all scripts and styles inline and nonce
-tagged, so nothing depends on a 404 asset: the smoke covers the whole document
as served.

## Inline style attribute inventory (why the allowance stays)

`style="..."` appears **115 times across 16 frontend files**, not 8:

| File | Attributes |
| --- | --- |
| `studios/content/ui.js` | 18 |
| `storage/backup/recovery-ui.js` | 14 |
| `studios/image/model-pilot.js` | 11 |
| `studios/voice/model-pilot.js` | 11 |
| `studios/shop/model-pilot.js` | 11 |
| `studios/short/model-pilot.js` | 10 |
| `studios/content/model-pilot.js` | 10 |
| `studios/story/model-pilot.js` | 10 |
| `studios/content/fragments.js` | 6 |
| `creations.js` | 4 |
| `studios/story-video-plan/ui.js` | 3 |
| `home.js` | 2 |
| `projects.js` | 2 |
| `studios/content/page.js` | 1 |
| `studios/subtitle/ui.js` | 1 |
| `studios/voice/helpers.js` | 1 |

`element.style.x = ...` assignments are CSSOM, not style attributes, and are not
blocked by `style-src-attr`; only the literal attributes matter.

## Next step to remove the allowance

Convert the 115 attributes to classes (and to `hidden` or a `.aics-hidden`
utility for `display:none` placeholders), then drop `style-src-attr` entirely.
That is a separate change set: it touches studio UIs, model-pilot panels and the
backup recovery dialog, so it needs its own smoke run per studio page.

## Deploy

Nothing is deployed. A deploy requires explicit approval
(`Deploy လုပ်ပါ: <environment>`), and Cloudflare configuration is untouched.
