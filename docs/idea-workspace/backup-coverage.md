# Backup coverage — Idea Workspace and the models database

## What the current backup covers

`worker/src/frontend/storage/backup/format.js` exports nine stores from the
main browser database:

`creations, projects, studio_sessions, studio_handoffs, session_results, ideas,
drafts, media_assets, user_settings`

Ideas, studio drafts and handoffs are portable and covered by
`scripts/idea-backup-contract-test.mjs`.

## Gap 1 — `aics_models_v1` is a second database (FIXED)

The models workspace opens its own IndexedDB (`aics_models_v1`, see
`worker/src/frontend/storage/models.js`) holding `artifacts`,
`artifact_approvals` and `production_plans`. The backup pipeline now covers it.

Implementation (Option A, additive, backward compatible):

| File | Change |
| --- | --- |
| `backup/format.js` | `BACKUP_EXPORT_VERSION_WITH_MODELS = 2`, `BACKUP_MODELS_STORE_NAMES`, optional third argument `models` on `createBackupEnvelope()` |
| `backup/export.js` | `readModels()` opens `aics_models_v1` with the same store/index schema as `models.js`, reads all rows, filters by `ownerId`, attaches `models` and switches to version 2 |
| `backup/validate.js` | allows the top-level `models` key; version 2 requires it, version 1 must not carry it; every model record needs a string `id` and the caller's `ownerId` |
| `backup/restore.js` | restores main stores first, then the models section in a second transaction; reports `modelsRestored / modelsRemoved / modelsAdded`, or fails `backup_restore_models_failed` |
| `scripts/idea-backup-models-test.mjs` | envelope shape, version gating, foreign owner, missing id, unknown store |

Compatibility guarantees:

- A browser without the models DB still produces a version 1 envelope.
- `exportVersion: 2` without a `models` section still fails with
  `backup_export_version_unsupported`, so the existing validation suite keeps
  its meaning.
- `schemaVersion` is unchanged (9). No migration is required.
- **No cross-database atomicity**: main data commits first. A models failure is
  reported as a partial restore, never as success.

Verification: `indexeddb-backup-format`, `-validation`, `-export`, `-restore`,
`idea-backup-contract`, `idea-backup-models` all pass.

## Gap 2 — schemaVersion 5 without `ideas` (FIXED)

`worker/src/frontend/storage/schema/migrations.js` is authoritative here:
v4 creates the core stores, **v5 adds `drafts`**, **v6 adds `ideas`**, v7
`media_assets`, v8 `user_settings`.

`validate.js` accepted `schemaVersion` 5–9 but required `ideas` for every
version, so a genuine v5 envelope was rejected with `backup_invalid_stores`.
The required-store filter now includes:

```js
if (envelope.schemaVersion < 6 && name === 'ideas') return false;
```

`scripts/idea-backup-contract-test.mjs` again covers the real v5 case (all stores
minus `ideas`, `schemaVersion: 5`, must validate) alongside the v9 case that
must still reject a missing `ideas` store.

## Status

Both gaps are fixed on `feature/idea-workspace-entry`. Remaining follow-up:
a browser smoke test of export → restore with the models DB populated
`(မစစ်ရသေး)`.
