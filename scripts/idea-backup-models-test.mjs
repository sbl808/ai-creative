import assert from 'node:assert/strict';
import { BACKUP_STORE_NAMES, createBackupEnvelope } from '../worker/src/frontend/storage/backup/format.js';
import { validateBackupEnvelope } from '../worker/src/frontend/storage/backup/validate.js';

const now = '2026-11-29T00:00:00.000Z';
const stores = Object.fromEntries(BACKUP_STORE_NAMES.map((name) => [name, []]));

const models = {
  artifacts: [{ id: 'art-1', ownerId: 'owner-1', studioId: 'image', modelId: 'm', version: 1 }],
  artifact_approvals: [{ id: 'app-1', ownerId: 'owner-1', artifactId: 'art-1', at: now }],
  production_plans: [{ id: 'plan-1', ownerId: 'owner-1', planId: 'p-1', studioId: 'image' }]
};

const legacy = createBackupEnvelope(stores, now);
assert.equal(legacy.exportVersion, 1);
assert.equal('models' in legacy, false, 'legacy export must stay v1 without a models section');

const withModels = createBackupEnvelope(stores, now, models);
assert.equal(withModels.exportVersion, 2);
assert.deepEqual(withModels.models, models);
assert.equal(validateBackupEnvelope(withModels, 'owner-1').valid, true);

assert.throws(() => createBackupEnvelope(stores, now, { artifacts: [] }), /invalid_backup_models/);
assert.throws(() => createBackupEnvelope(stores, now, { ...models, artifacts: 'nope' }), /invalid_backup_models/);

const noModelSection = { ...withModels };
delete noModelSection.models;
assert.throws(() => validateBackupEnvelope(noModelSection, 'owner-1'), /backup_export_version_unsupported/);

const modelsOnLegacy = { ...legacy, models: models };
assert.throws(() => validateBackupEnvelope(modelsOnLegacy, 'owner-1'), /backup_invalid_stores/);

const foreignOwner = { ...withModels, models: { ...models, artifacts: [{ ...models.artifacts[0], ownerId: 'owner-2' }] } };
assert.throws(() => validateBackupEnvelope(foreignOwner, 'owner-1'), /backup_owner_mismatch/);

const missingId = { ...withModels, models: { ...models, production_plans: [{ ownerId: 'owner-1' }] } };
assert.throws(() => validateBackupEnvelope(missingId, 'owner-1'), /backup_invalid_record/);

const unknownStore = { ...withModels, models: { ...models, extra: [] } };
assert.throws(() => validateBackupEnvelope(unknownStore, 'owner-1'), /backup_unknown_store/);

console.log('Idea backup models-section checks passed.');
