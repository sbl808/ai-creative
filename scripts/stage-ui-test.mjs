// T3 — shared Stage State Manager, Resolver and approval gates.
import assert from 'node:assert/strict';
import {
  STAGE_STATES, stageStateFor, resolveStageStates, latestArtifactForModel,
  canGenerate, canApprove, canEdit, nextVersion, isStaleRecord, splitByModel,
  cascadeTargets, stageStateBrowserScript,
} from '../worker/src/frontend/models/stage-state.js';
import { stageUiScript } from '../worker/src/frontend/models/stage-ui.js';
import { getStagePage, getWorkspacePage } from '../worker/src/frontend/studioPages.js';
import { modelsStorageScript } from '../worker/src/frontend/storage/models.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

const rec = (modelId, version, status, extra) => ({
  id: 'a-' + modelId + ':v' + version,
  artifactId: 'a-' + modelId,
  modelId, version, status, contentHash: 'h' + version,
  ...(extra || {}),
});

async function main() {
  await check('the shared state vocabulary contains all eight defined states', () => {
    assert.deepEqual(STAGE_STATES, ['empty', 'ready', 'generating', 'generated', 'editing', 'approved', 'stale', 'error']);
  });

  await check('latest artifact is selected by version before timestamp', () => {
    const olderVersionUpdatedLater = rec('M1', 1, 'approved', { updatedAt: '2026-03-03T00:00:00.000Z' });
    const newerVersionUpdatedEarlier = rec('M1', 2, 'generated', { updatedAt: '2026-03-01T00:00:00.000Z' });
    assert.equal(latestArtifactForModel([newerVersionUpdatedEarlier, olderVersionUpdatedLater], 'M1').version, 2);
    assert.equal(stageStateFor([newerVersionUpdatedEarlier, olderVersionUpdatedLater]), 'generated');
  });

  await check('timestamps break ties when legacy records share a version', () => {
    const first = rec('M1', 1, 'generated', { updatedAt: '2026-03-01T00:00:00.000Z' });
    const second = rec('M1', 1, 'approved', { updatedAt: '2026-03-02T00:00:00.000Z' });
    assert.equal(stageStateFor([first, second]), 'approved');
  });

  await check('empty, legacy, revoked and invalid persisted states resolve safely', () => {
    assert.equal(stageStateFor([]), 'empty');
    assert.equal(stageStateFor([{ modelId: 'M1', version: 1 }]), 'generated');
    assert.equal(stageStateFor([rec('M1', 1, 'revoked')]), 'empty');
    assert.equal(stageStateFor([rec('M1', 1, 'unknown')]), 'error');
  });

  await check('transient runtime states override persisted state without writing artifacts', () => {
    const records = [rec('M1', 1, 'generated')];
    assert.equal(stageStateFor(records, 'generating'), 'generating');
    assert.deepEqual(resolveStageStates(records, { M1: 'editing' }), {
      M1: 'editing', M2: 'empty', M3: 'empty',
    });
    assert.deepEqual(resolveStageStates([], { M1: 'ready', M2: 'error' }), {
      M1: 'ready', M2: 'error', M3: 'empty',
    });
  });

  await check('M1/M2/M3 states resolve from one artifact snapshot', () => {
    const states = resolveStageStates([
      rec('M1', 1, 'approved'), rec('M1', 2, 'generated'),
      rec('M2', 1, 'stale'), rec('M3', 1, 'approved'),
    ]);
    assert.deepEqual(states, { M1: 'generated', M2: 'stale', M3: 'approved' });
  });

  await check('active Workspace UI exposes M1/M2 while preserving legacy M3 state', () => {
    assert.match(stageUiScript(), /function modelIds\(\) \{ return \['M1', 'M2'\]; \}/);
    assert.match(stageUiScript(), /M3 remains readable in legacy storage/);
    assert.deepEqual(resolveStageStates([rec('M3', 1, 'approved')]), { M1: 'empty', M2: 'empty', M3: 'approved' });
  });
  await check('Independent Plan Area is separate from M1/M2 stage panels', async () => {
    const html = await getWorkspacePage('story', 'plan');
    assert.match(html, /Independent Plan Area/);
    assert.match(html, /Video Plan/);
    assert.doesNotMatch(html, /data-action="generate"/);
  });
  await check('browser receives the same serialized resolver functions', () => {
    const script = stageStateBrowserScript();
    assert.match(script, /window\.AICS_STAGE_STATE/);
    assert.match(script, /function resolveStageStates/);
    assert.match(stageUiScript(), /stateManager\.resolveStageStates\(records, runtimeStates\)/);
    assert.match(stageUiScript(), /stateManager\.canGenerate/);
  });

  await check('M2/M3 cannot generate without the immediately upstream approval', () => {
    assert.equal(canGenerate({ modelId: 'M1', states: {} }), true);
    assert.equal(canGenerate({ modelId: 'M2', states: { M1: 'generated' } }), false);
    assert.equal(canGenerate({ modelId: 'M2', states: { M1: 'approved' } }), true);
    assert.equal(canGenerate({ modelId: 'M3', states: { M2: 'generated' } }), false);
    assert.equal(canGenerate({ modelId: 'M3', states: { M2: 'approved' } }), true);
  });

  await check('approval is allowed only for generated artifacts, matching IndexedDB storage', () => {
    assert.equal(canApprove({ modelId: 'M1', state: 'empty' }), false);
    assert.equal(canApprove({ modelId: 'M1', state: 'generated' }), true);
    assert.equal(canApprove({ modelId: 'M1', state: 'stale' }), false);
    assert.equal(canApprove({ modelId: 'M1', state: 'approved' }), false);
    assert.match(modelsStorageScript(), /if \(record\.status !== 'generated'\)/);
  });

  await check('edit creates a new version and only valid states can edit', () => {
    assert.equal(nextVersion(null), 1);
    assert.equal(nextVersion({ version: 1 }), 2);
    assert.equal(canEdit({ state: 'empty' }), false);
    assert.equal(canEdit({ state: 'approved' }), true);
  });

  await check('stale is detected against the upstream artifact reference', () => {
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

  await check('approving a new upstream identifies only dependent stale records', () => {
    const upstream = { artifactId: 'M1', version: 2, contentHash: 'h2' };
    const records = [
      { id: 'm2a', modelId: 'M2', version: 1, upstreamRef: { artifactId: 'M1', version: 1, contentHash: 'h1' } },
      { id: 'm2b', modelId: 'M2', version: 2, upstreamRef: { artifactId: 'M2', version: 1, contentHash: 'x' } },
      { id: 'm3a', modelId: 'M3', version: 1, upstreamRef: { artifactId: 'M1', version: 1, contentHash: 'h1' } },
    ];
    assert.deepEqual(cascadeTargets({ records, upstream }).sort(), ['m2a', 'm3a']);
    assert.deepEqual(cascadeTargets({ records, upstream: null }), []);
  });

  await check('browser UI uses exact latest version for approval and shared gates', () => {
    const script = stageUiScript();
    assert.match(script, /AICS_MODEL_CLIENT\.approve\(target\.id \|\| target\.artifactId\)/);
    assert.match(script, /stateManager\.canApprove/);
    assert.match(script, /stateManager\.latestArtifactForModel/);
    assert.match(script, /record\.status \|\| record\.state/);
  });

  await check('approved artifact can be extended as a new immutable version', () => {
    const storage = modelsStorageScript();
    assert.doesNotMatch(storage, /approved_artifact_immutable/);
    assert.match(storage, /id: latest\.artifactId \+ ':v' \+ \(latest\.version \+ 1\)/);
    assert.match(storage, /status: 'generated'/);
  });

  await check('stage page embeds the shared manager and retains M2 input restrictions', async () => {
    const html = await getStagePage('story', 'm2');
    assert.match(html, /window\.AICS_STAGE_STATE/);
    assert.match(html, /data-output-kind="story_script"/);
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
