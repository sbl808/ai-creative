import assert from 'node:assert/strict';
import {
  getAiModels, listEnabledModels, resolveModel, resolveAiModel,
} from '../worker/src/core/aiModels.js';

function makeDb(results, failure = null) {
  return {
    prepare() {
      return {
        async all() {
          if (failure) throw failure;
          return { results };
        },
      };
    },
  };
}

const enabledModel = {
  id: 'gemini-3.5-flash-lite',
  name: 'Text model',
  category: 'text',
  enabled: 1,
  is_default: 1,
  plan_access: 'FREE',
  provider: 'gemini',
  capabilities_json: '["text-generation"]',
  supported_tasks_json: '["story.text"]',
  status: 'active',
};
const disabledModel = { ...enabledModel, enabled: 0 };

{
  const env = { DB: makeDb([disabledModel]) };
  assert.deepEqual(await listEnabledModels(env, 'text', 'FREE', 'story.text'), []);
  assert.equal(await resolveModel(env, 'text', 'FREE', '', 'story.text'), '');
  assert.equal(await resolveAiModel(env, enabledModel.id, 'story.text'), null);
}

{
  const env = { DB: makeDb([enabledModel]) };
  assert.equal(await resolveModel(env, 'text', 'FREE', '', 'story.text'), enabledModel.id);
  assert.equal((await resolveAiModel(env, enabledModel.id, 'story.text')).enabled, true);
}

{
  // An empty but readable table is not repopulated from code defaults.
  const env = { DB: makeDb([]) };
  assert.deepEqual(await getAiModels(env), []);
  assert.equal(await resolveModel(env, 'text', 'FREE', '', 'story.text'), '');
}

{
  const env = { DB: makeDb(null, new Error('temporary D1 outage')) };
  await assert.rejects(getAiModels(env), /ai_models_unavailable/);
  await assert.rejects(resolveModel(env, 'text', 'FREE', '', 'story.text'), /ai_models_unavailable/);
}

{
  await assert.rejects(getAiModels({}), /ai_models_unavailable/);
}

console.log('AI model configuration security contract tests passed.');
