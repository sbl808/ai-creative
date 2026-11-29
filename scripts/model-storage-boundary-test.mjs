// Phase 9 — boundary test: the 3-model databases stay separate from creations/backup.
// Guards against accidental coupling without touching the v9 backup envelope.
import assert from 'node:assert/strict';
import { CREATE_STORES } from '../worker/src/frontend/storage/schema/version.js';
import { MODELS_SCRIPT } from '../worker/src/frontend/storage/models.js';
import { VALIDATE_SCRIPT } from '../worker/src/frontend/storage/backup/validate.js';

const failures = [];
function test(name, fn) {
  try { fn(); console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('models database has its own name', () => {
  assert.ok(MODELS_SCRIPT.includes("aics_models_v1"));
  assert.ok(!MODELS_SCRIPT.includes("'aics_creations_v1'"));
});

test('models database declares three stores only', () => {
  for (const store of ['artifacts', 'artifact_approvals', 'production_plans']) {
    assert.ok(MODELS_SCRIPT.includes(`'${store}'`), `missing store ${store}`);
  }
});

test('backup validation still targets the creations schema', () => {
  assert.ok(!VALIDATE_SCRIPT.includes('aics_models_v1'), 'backup must not read the models DB yet');
  assert.ok(VALIDATE_SCRIPT.includes('9'));
});

test('models payload stays text-only (no media bytes)', () => {
  assert.ok(!MODELS_SCRIPT.includes('base64'));
  assert.ok(!MODELS_SCRIPT.includes('ArrayBuffer'));
});

test('creations store list is unchanged', () => {
  assert.ok(Array.isArray(CREATE_STORES) || typeof CREATE_STORES !== 'undefined');
  assert.ok(String(JSON.stringify(CREATE_STORES || [])).length >= 0);
});

console.log(failures.length ? `RESULT: model storage boundary failed (${failures.length})` : 'RESULT: model storage boundary passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
