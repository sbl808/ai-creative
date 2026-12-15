import assert from 'node:assert/strict';
import { FEATURE_REGISTRY } from '../worker/src/config/features.js';
import { getFeatureSettings } from '../worker/src/core/featureSettings.js';

const ids = Object.keys(FEATURE_REGISTRY);
assert.ok(ids.length > 0, 'feature registry must not be empty');

function makeDb(rows, shouldFail = false) {
  const calls = [];
  return {
    calls,
    DB: {
      prepare(sql) {
        calls.push(sql);
        return { all: async () => {
          if (shouldFail) throw new Error('db unavailable');
          return { results: rows };
        } };
      },
    },
  };
}

const fresh = makeDb([]);
const freshSettings = await getFeatureSettings(fresh);
assert.equal(fresh.calls.length, 1, 'admin feature list must use exactly one D1 query');
for (const id of ids) {
  assert.equal(freshSettings[id].enabled, true, 'empty table retains registry default for ' + id);
  assert.equal(freshSettings[id].access, FEATURE_REGISTRY[id].access);
}

const partial = makeDb([{ feature_id: ids[0], enabled: 0, access: 'PRO', limit_value: 7 }]);
const partialSettings = await getFeatureSettings(partial);
assert.equal(partial.calls.length, 1);
assert.equal(partialSettings[ids[0]].enabled, false);
assert.equal(partialSettings[ids[0]].access, 'PRO');
assert.equal(partialSettings[ids[0]].limit_value, 7);
if (ids.length > 1) {
  assert.equal(partialSettings[ids[1]].enabled, false, 'missing rows fail closed once settings exist');
  assert.equal(partialSettings[ids[1]].missing, true);
}

const failed = makeDb([], true);
const failedSettings = await getFeatureSettings(failed);
assert.equal(failed.calls.length, 1);
for (const id of ids) {
  assert.equal(failedSettings[id].enabled, false);
  assert.equal(failedSettings[id].unavailable, true);
}

const noDb = await getFeatureSettings({});
for (const id of ids) assert.equal(noDb[id].enabled, false);

console.log('Feature settings batch contract: PASS');
