// Phase 9 — boundary test: the 3-model database stays separate from creations/backup.
import assert from 'node:assert/strict';
import { modelsStorageScript } from '../worker/src/frontend/storage/models.js';
import { backupValidationScript } from '../worker/src/frontend/storage/backup/validate.js';

const MODELS = modelsStorageScript();
const VALIDATE = backupValidationScript();

const failures = [];
function test(name, fn) {
  try { fn(); console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('models database has its own name', () => {
  assert.ok(MODELS.includes('aics_models_v1'));
  assert.ok(!MODELS.includes('aics_creations_v1'));
});

test('models database declares three stores', () => {
  for (const store of ['artifacts', 'artifact_approvals', 'production_plans']) {
    assert.ok(MODELS.includes(`'${store}'`) || MODELS.includes(`"${store}"`), `missing store ${store}`);
  }
});

test('backup validation does not read the models database yet', () => {
  assert.ok(!VALIDATE.includes('aics_models_v1'));
});

test('models payload stays text-only (no media bytes)', () => {
  assert.ok(!MODELS.includes('base64'));
  assert.ok(!MODELS.includes('ArrayBuffer'));
});

test('approved artifacts are immutable', () => {
  assert.ok(MODELS.includes('approved_artifact_immutable'));
});

console.log(failures.length ? `RESULT: model storage boundary failed (${failures.length})` : 'RESULT: model storage boundary passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
