# Backup coverage — Idea Workspace and the models database

## What the current backup covers

`worker/src/frontend/storage/backup/format.js` exports nine stores from the
main browser database only:

`creations, projects, studio_sessions, studio_handoffs, session_results, ideas,
drafts, media_assets, user_settings`

Ideas, studio drafts and handoffs are therefore already portable. That part is
correct and covered by `scripts/idea-backup-contract-test.mjs`.

## Gap 1 — `aics_models_v1` is a second database

The models workspace opens its **own** IndexedDB (`aics_models_v1`, see
`worker/src/frontend/storage/models.js`) holding `artifacts`, `approvals` and
`plans`. Nothing in the backup pipeline opens that database, so a restore on a
fresh browser loses those records while drafts and ideas survive.

Options considered:

| Option | Shape | Cost | Risk |
| --- | --- | --- | --- |
| **A (recommended)** | `exportVersion: 2`, add optional `stores.models` with `{artifacts, approvals, plans}` | export opens a second DB; validate/restore gain an optional branch | Old v1 backups stay valid; new backups are strictly additive |
| B | second file `aics-models-backup.json` | two files to keep in sync, two restore steps | Users can restore half a backup |
| C | bump `schemaVersion` to 10 and make models required | forces every legacy envelope to be rejected | highest risk, no benefit |

Recommendation: **A**. Keep `exportVersion: 1` working unchanged; only v2
envelopes carry `stores.models`, and validate treats it as optional.

## Gap 2 — schemaVersion 5 without `ideas`

`validate.js` accepts `schemaVersion` 5–9, but its required-store filter only
exempts `media_assets` (<7) and `user_settings` (<8). A genuine v5 envelope
(which has no `ideas` store) is therefore rejected with
`backup_invalid_stores`. This is a legacy-restore regression, not an Idea Workspace
feature, so it is recorded here instead of being silently patched.

Fix direction: exempt `ideas` and `drafts` for `schemaVersion < 6`, and add a
v5 fixture to the backup contract test.

## Status

Neither gap is fixed on `feature/idea-workspace-entry`. Both change restore
semantics, so they wait for an explicit go-ahead (`ဆက်လုပ်ပါ: T7` plus the
option letter).
