# Idea Workspace testing

## Why this document exists

The Idea Workspace work added 18 test scripts under `scripts/idea-*.mjs` plus
`scripts/ideas-contract-test.mjs`, but no workflow executed them. A broken
adapter, wizard step or contract could therefore merge with every other check
green. `.github/workflows/idea-workspace-contracts.yml` closes that gap: it
runs the whole Idea Workspace suite on every push and on pull requests
targeting `main`.

## What CI runs

```
for file in scripts/idea-*.mjs scripts/ideas-contract-test.mjs; do
  node --experimental-default-type=module "$file"
done
```

| Script | Guards |
| --- | --- |
| `idea-target-registry-test` | seven targets derived from `config/studios.js`, ready flags and transport |
| `idea-adapters-test` | five adapters produce fixture-identical drafts |
| `idea-wizard-test` | four-step wizard, step gating, `window.AICS_IDEA_WIZARD` |
| `idea-entry-test` | home featured card and sidebar nav idempotency |
| `idea-ai-notice-test` | Gemini data-policy notice, three locales |
| `idea-category-forms-test` | category control lists match `IDEA_TARGETS` |
| `idea-backup-contract-test` | ideas/drafts in backup, schemaVersion 5 and 9 cases |
| `idea-backup-models-test` | optional `models` section, version gating, foreign owner |
| `idea-markup-quote-test` | no malformed attribute quotes in the ideas page markup |
| `idea-csp-rollout-test` | enforced CSP, nonce sharing, `unsafe-inline` scoped to style attributes |
| `idea-subtitle-readiness-test` | subtitle stays unready and disabled |
| `idea-studio-handoff-test` | handoff contract version and target list |
| `idea-workspace-crud-test` | repository create/update/status validation |
| `ideas-contract-test` | worker-side ideas API contract |

## Running locally

```
for file in scripts/idea-*.mjs scripts/ideas-contract-test.mjs; do
  node --experimental-default-type=module "$file"
done
node --experimental-default-type=module scripts/security-tests.mjs
node scripts/check-browser-scripts.mjs
```

Playwright-based `story-video-plan-browser-e2e.mjs` needs the browser runtime
and is only run by the Wrangler smoke job `(မစစ်ရသေး)` locally.
