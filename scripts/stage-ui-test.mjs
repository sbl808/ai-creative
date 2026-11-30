// T6 — stage actions and approval gates (pure rules + page wiring).
import assert from 'node:assert/strict';
import {
  stageStateFor, canGenerate, canApprove, canEdit, nextVersion, isStaleRecord, splitByModel, cascadeTargets, stageUiScript,
} from '../worker/src/frontend/models/stage-ui.js';
import { getStagePage } from '../worker/src/frontend/studioPages.js';
import { modelsStorageScript } from '../worker/src/frontend/storage/models.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

const rec = (modelId, version, status) => ({ artifactId: 'a-' + modelId, modelId, version, status, contentHash: 'h' + version });

async function main() {
  await check('state follows the latest version, not any older approved version', () => {
    assert.equal(stageStateFor([]), 'empty');
    assert.equal(stageStateFor([rec('M1', 1, 'generated')]), 'generated');
    assert.equal(stageStateFor([
      { ...rec('M1', 1, 'approved'), createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
      { ...rec('M1', 2, 'generated'), createdAt: '2026-01-02T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' },
    ]), 'generated');
    assert.equal(stageStateFor([
      { ...rec('M1', 1, 'generated'), createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
      { ...rec('M1', 2, 'approved'), createdAt: '2026-01-02T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' },
    ]), 'approved');
    assert.equal(stageStateFor([rec('M1', 2, 'stale')]), 'stale');
    assert.equal(stageStateFor([rec('M1', 3, 'revoked')]), 'empty');
  });

  await check('persisted status field drives stage state; legacy state remains readable', () => {
    assert.equal(stageStateFor([{ modelId: 'M1', version: 1, status: 'approved' }]), 'approved');
    assert.equal(stageStateFor([{ modelId: 'M1', version: 1, state: 'approved' }]), 'approved');
  });

  await check('browser wiring reads persisted status and registry output kind', () => {
    const script = stageUiScript();
    assert.match(script, /record\.status \|\| record\.state/);
    assert.match(script, /outputKind: document\.body\.getAttribute\('data-output-kind'\)/);
  });

  await check('approval targets the exact immutable version record', () => {
    assert.match(stageUiScript(), /AICS_MODEL_CLIENT\.approve\(target\.id \|\| target\.artifactId\)/);
  });

  await check('approved artifact can be extended as a new immutable version', () => {
    const storage = modelsStorageScript();
    assert.doesNotMatch(storage, /approved_artifact_immutable/);
    assert.match(storage, /id: latest\.artifactId \+ ':v' \+ \(latest\.version \+ 1\)/);
    assert.match(storage, /status: 'generated'/);
  });

  await check('M2/M3 cannot generate without an approved upstream', () => {
    assert.equal(canGenerate({ modelId: 'M1', states: {} }), true);
    assert.equal(canGenerate({ modelId: 'M2', states: { M1: 'generated' } }), false);
    assert.equal(canGenerate({ modelId: 'M2', states: { M1: 'approved' } }), true);
    assert.equal(canGenerate({ modelId: 'M3', states: { M2: 'generated' } }), false);
    assert.equal(canGenerate({ modelId: 'M3', states: { M2: 'approved' } }), true);
  });

  await check('approve only after generate, never twice', () => {
    assert.equal(canApprove({ modelId: 'M1', state: 'empty' }), false);
    assert.equal(canApprove({ modelId: 'M1', state: 'generated' }), true);
    assert.equal(canApprove({ modelId: 'M1', state: 'stale' }), true);
    assert.equal(canApprove({ modelId: 'M1', state: 'approved' }), false);
  });

  await check('edit bumps to a new version', () => {
    assert.equal(nextVersion(null), 1);
    assert.equal(nextVersion({ version: 1 }), 2);
    assert.equal(canEdit({ state: 'empty' }), false);
    assert.equal(canEdit({ state: 'approved' }), true);
  });

  await check('stale is detected against the upstream ref', () => {
    const record = { upstreamRef: { artifactId: 'u1', version: 1, contentHash: 'abc' } };
    assert.equal(isStaleRecord(record, { artifactId: 'u1', version: 1, contentHash: 'abc' }), false);
    assert.equal(isStaleRecord(record, { artifactId: 'u1', version: 2, contentHash: 'abc' }), true);
    assert.equal(isStaleRecord(record, null), false);
  });

  await check('records split per model', () => {
    const grouped = splitByModel([rec('M1', 1, 'generated'), rec('M2', 1, 'generated'), rec('M2', 2, 'approved')]);
    assert.equal(grouped.M1.length, 1);
    assert.equal(grouped.M2.length, 2);
  });

  await check('approving a new upstream cascades stale to downstream', () => {
    const upstream = { artifactId: 'M1', version: 2, contentHash: 'h2' };
    const records = [
      { id: 'm2a', modelId: 'M2', version: 1, upstreamRef: { artifactId: 'M1', version: 1, contentHash: 'h1' } },
      { id: 'm2b', modelId: 'M2', version: 2, upstreamRef: { artifactId: 'M2', version: 1, contentHash: 'x' } },
      { id: 'm3a', modelId: 'M3', version: 1, upstreamRef: { artifactId: 'M1', version: 1, contentHash: 'h1' } },
    ];
    const targets = cascadeTargets({ records, upstream });
    assert.deepEqual(targets.sort(), ['m2a', 'm3a']);
    assert.deepEqual(cascadeTargets({ records, upstream: null }), []);
  });

  await check('stage page carries wiring and scripts', async () => {
    const html = await getStagePage('story', 'm2');
    assert.match(html, /<body\b(?=[^>]*data-studio="story")(?=[^>]*data-stage="M2")(?=[^>]*data-output-kind="story_script")[^>]*>/);
    assert.match(html, /AICS_STAGE_HANDLERS/);
    assert.match(html, /AICS_MODEL_CLIENT/);
    assert.match(html, /data-action="approve"/);
    assert.doesNotMatch(html, /data-field="idea"/);
  });

  if (failures.length) {
    console.error('\n' + failures.length + ' failure(s):');
    for (const failure of failures) console.error(' - ' + failure);
    process.exit(1);
  }
  console.log('\nstage-ui-test: all checks passed');
}

main();
