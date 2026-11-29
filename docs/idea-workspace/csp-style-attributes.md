# CSP: inline style attributes → utility classes

Status: done. `style-src-attr 'none'` is enforced; no literal `style="..."` attribute remains in
`worker/src/frontend`.

## What was there

`docs/idea-workspace/csp-rollout.md` recorded the interim state: `style-src-attr 'unsafe-inline'`
was kept because the frontend still carried legacy inline style attributes.

The verified inventory was **115 lines / 121 attributes across 16 files**:

| file | attributes |
| --- | --- |
| `studios/content/ui.js` | 18 |
| `storage/backup/recovery-ui.js` | 14 |
| `studios/{shop,image,voice}/model-pilot.js` | 11 each |
| `studios/{story,short,content}/model-pilot.js` | 10 each |
| `studios/content/fragments.js` | 6 |
| `creations.js` | 4 |
| `studios/story-video-plan/ui.js` | 3 |
| `projects.js`, `home.js` | 2 each |
| `studios/content/page.js`, `studios/subtitle/ui.js`, `studios/voice/helpers.js` | 1 each |

There were exactly **39 distinct declaration blocks**, all static — no `${...}` interpolation inside
a style attribute — which is why a fixed set of utility classes covers every case.

Not in scope: `element.style.display = 'none'` and similar CSSOM writes. CSP does not restrict
CSSOM, so those still work and stay as they are.

## Approach

1. 39 `u-*` utilities were added to `AICS_DESIGN_SYSTEM_CSS` (`frontend/design-system.js`), which is
   injected into every page through `shared.js`. Each declaration is `!important`, on purpose: an
   inline style attribute outranks every author rule except `!important`, so utilities have to be
   `!important` to reproduce the previous rendering exactly.
2. Every literal attribute was replaced by the matching class, merged into the element's existing
   `class` (or a new one). The mapping and the tag rewriting are deterministic and asserted:
   121 attributes converted, 0 left over, unknown declarations fail the run.
3. Two reveal sites relied on the attribute being removed rather than re-set:
   `vp.style.display=''` / `ap.style.display=''` in `studios/content/helpers.js` became `='block'`,
   otherwise the new `u-hidden` class would have kept `#videoContentPreview` and
   `#audioContentPreview` hidden forever.
4. `style-src-attr 'unsafe-inline'` → `'none'` in `middleware/securityHeaders.js`. The two checks
   that pinned the allowance were updated instead of deleted: `security-tests.mjs` now asserts the
   policy contains **no** `unsafe-inline` at all plus an explicit `style-src-attr 'none'` check, and
   `idea-csp-rollout-test.mjs` asserts the same.

## Verification

- `scripts/security-tests.mjs`: 151 passed, 0 failed (one check added).
- Idea suite (`scripts/idea-*.mjs` + `ideas-contract-test.mjs`): 19/19 pass;
  `check-browser-scripts.mjs`: 27/27.
- Browser smoke with the enforced policy: `/`, `/app`, `/app/ideas`, `/app/creations`,
  `/app/projects`, `/app/settings` render with **0** `securitypolicyviolation` events, while the
  negative control (an un-nonced inline script) still reports `[script-src-elem|inline]`.
- Pixel comparison, same 6 pages, same 1280×2400 viewport, before vs after: **0 changed pixels**.
  Screenshots were first captured twice from the same tree to prove the capture is reproducible.

## Limitation

The eight Studio pages currently answer with the "studio closed" placeholder, so the 93 attributes
that live in studio UI / model-pilot / recovery markup cannot be compared visually — they are
verified only by the deterministic mapping, identical declarations and the test suites. When a
studio is re-enabled, its page should be added to the smoke list before it ships.
