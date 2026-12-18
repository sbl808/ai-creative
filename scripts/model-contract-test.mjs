import assert from 'node:assert/strict';
import {
  canonicalJson, sha256Hex, validateHandoffRequest, validateModelArtifact,
} from '../worker/src/models/contracts/model.v1.js';
import { validateHandoff } from '../worker/src/models/handoff.js';
import { getStudioModels, getStudioLegacyModels, getStudioOutputKind, describeModelContract } from '../worker/src/models/registry.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

async function main() {
  await check('canonical JSON sorts keys deterministically', () => {
    assert.equal(canonicalJson({ b: 1, a: 2 }), '{"a":2,"b":1}');
    assert.equal(canonicalJson({ a: [{ z: 1, y: 2 }] }), '{"a":[{"y":2,"z":1}]}');
    assert.equal(canonicalJson({ b: 1, a: 2 }), canonicalJson({ a: 2, b: 1 }));
  });

  await check('sha256Hex returns 64 lowercase hex chars', async () => {
    const hash = await sha256Hex({ text: 'hello' });
    assert.match(hash, /^[0-9a-f]{64}$/);
    assert.equal(hash, await sha256Hex({ text: 'hello' }));
    assert.notEqual(hash, await sha256Hex({ text: 'hello2' }));
  });

  await check('M2 without upstream is rejected', () => {
    const result = validateHandoffRequest({
      studioId: 'story', fromModel: 'M1', toModel: 'M2',
      artifact: { version: 1, contentHash: 'a'.repeat(64), payload: { text: 'x' } },
      upstream: null,
    });
    assert.equal(result.ok, false);
    assert.ok(result.details.includes('upstream_required'));
  });

  await check('M1 to legacy M3 handoff is rejected', () => {
    const result = validateHandoffRequest({
      studioId: 'story', fromModel: 'M1', toModel: 'M3',
      artifact: { version: 1, contentHash: 'a'.repeat(64), payload: {} },
      upstream: { artifactId: 'a', version: 1, contentHash: 'b'.repeat(64) },
    });
    assert.equal(result.ok, false);
    assert.ok(result.details.includes('legacy_to_model_not_allowed'));
  });

  await check('M2 to legacy M3 handoff is rejected', () => {
    const result = validateHandoffRequest({
      studioId: 'story', fromModel: 'M2', toModel: 'M3',
      artifact: { version: 1, contentHash: 'a'.repeat(64), payload: { plan: 'legacy' } },
      upstream: { artifactId: 'm2-approved', version: 1, contentHash: 'b'.repeat(64) },
    });
    assert.equal(result.ok, false);
    assert.ok(result.details.includes('legacy_to_model_not_allowed'));
  });

  await check('main input is rejected on downstream stages', () => {
    const result = validateHandoffRequest({
      studioId: 'story', fromModel: 'M1', toModel: 'M2',
      artifact: { version: 1, contentHash: 'a'.repeat(64), payload: {} },
      upstream: { artifactId: 'a', version: 1, contentHash: 'b'.repeat(64) },
      mainInput: { idea: 'fresh input' },
    });
    assert.equal(result.ok, false);
    assert.ok(result.details.includes('main_input_not_allowed'));
  });

  await check('hash mismatch is detected', async () => {
    const payload = { script: 'approved story' };
    const hash = await sha256Hex(canonicalJson(payload));
    const result = await validateHandoff({
      studioId: 'story', fromModel: 'M1', toModel: 'M2',
      artifact: { version: 1, contentHash: 'f'.repeat(64), payload },
      upstream: { artifactId: 'a1', version: 1, contentHash: hash },
    });
    assert.equal(result.ok, false);
    assert.equal(result.code, 'upstream_hash_mismatch');
  });

  await check('valid handoff returns the recomputed hash', async () => {
    const payload = { script: 'approved story' };
    const hash = await sha256Hex(canonicalJson(payload));
    const result = await validateHandoff({
      studioId: 'story', fromModel: 'M1', toModel: 'M2',
      artifact: { version: 1, contentHash: hash, payload },
      upstream: { artifactId: 'a1', version: 1, contentHash: 'b'.repeat(64) },
    });
    assert.equal(result.ok, true);
    assert.equal(result.contentHash, hash);
  });

  await check('unknown studio is rejected', async () => {
    const payload = { x: 1 };
    const result = await validateHandoff({
      studioId: 'music', fromModel: 'M1', toModel: 'M2',
      artifact: { version: 1, contentHash: await sha256Hex(canonicalJson(payload)), payload },
      upstream: { artifactId: 'a1', version: 1, contentHash: 'b'.repeat(64) },
    });
    assert.equal(result.ok, false);
    assert.equal(result.code, 'invalid_model_stage');
  });

  await check('artifact validation enforces stage rules', () => {
    const ok = validateModelArtifact({
      modelContractVersion: 1, studioId: 'story', modelId: 'M1', status: 'generated',
      mainInput: { idea: 'x' }, upstreamRef: null,
      output: { contentHash: 'a'.repeat(64) },
    });
    assert.equal(ok.ok, true);
    const bad = validateModelArtifact({
      modelContractVersion: 1, studioId: 'story', modelId: 'M2', status: 'generated',
      mainInput: { idea: 'x' }, upstreamRef: null,
      output: { contentHash: 'a'.repeat(64) },
    });
    assert.equal(bad.ok, false);
    assert.ok(bad.details.includes('main_input_not_allowed'));
  });

  await check('legacy M3 artifacts remain validatable', () => {
    const result = validateModelArtifact({
      modelContractVersion: 1, studioId: 'story', modelId: 'M3', status: 'approved',
      mainInput: null,
      upstreamRef: { contentHash: 'b'.repeat(64) },
      output: { contentHash: 'a'.repeat(64) },
    });
    assert.equal(result.ok, true);
  });

  await check('registry separates two active stages from legacy M3', () => {
    const contract = describeModelContract();
    assert.equal(contract.studios.length, 7);
    assert.deepEqual(contract.stages, ['M1', 'M2']);
    assert.deepEqual(contract.legacyStages, ['M3']);
    for (const studio of contract.studios) {
      assert.equal(studio.models.length, 3);
      assert.equal(studio.activeModels.length, 2);
      assert.equal(studio.activeModels[0].mainInput, true);
      assert.equal(studio.activeModels[1].mainInput, false);
      assert.equal(studio.activeModels[1].upstreamModel, 'M1');
      assert.equal(studio.legacyModels.length, 1);
      assert.equal(studio.legacyModels[0].modelId, 'M3');
      assert.equal(studio.legacyModels[0].enabled, false);
      assert.equal(studio.legacyModels[0].legacy, true);
    }
    assert.equal(getStudioOutputKind('subtitle', 'M3'), 'subtitle_production_plan');
    assert.equal(getStudioLegacyModels('story')[0].outputKind, 'video_plan_v1');
    assert.equal(getStudioModels('nope'), null);
  });

    const contract = describeModelContract();
    assert.equal(contract.studios.length, 7);
    for (const studio of contract.studios) {
      assert.equal(studio.models.length, 3);
      assert.equal(studio.models[0].mainInput, true);
      assert.equal(studio.models[1].mainInput, false);
      assert.equal(studio.models[2].mainInput, false);
    }
    assert.equal(getStudioOutputKind('subtitle', 'M3'), 'subtitle_production_plan');
    assert.equal(getStudioModels('nope'), null);
  });

  if (failures.length) {
    console.error('\nFAILED:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log('\nRESULT: model contract passed');
}

main();
