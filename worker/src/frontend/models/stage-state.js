// Shared Stage State Manager + Resolver (Phase B T3).
// Persisted artifact status and temporary UI activity use one state vocabulary.
export const STAGE_STATES = Object.freeze([
  'empty', 'ready', 'generating', 'generated', 'editing', 'approved', 'stale', 'error',
]);

function recordStatus(record) {
  return String(record && (record.status || record.state) || '').toLowerCase();
}

function recordTime(record) {
  const value = record && (record.updatedAt || record.createdAt);
  const time = value ? Date.parse(value) : NaN;
  return Number.isFinite(time) ? time : 0;
}

/** Version is authoritative; timestamps break ties and support legacy records. */
function latestRecord(records) {
  const list = Array.isArray(records) ? records : [];
  return list.reduce((latest, candidate) => {
    if (!latest) return candidate;
    const latestVersion = Number(latest.version) || 0;
    const candidateVersion = Number(candidate.version) || 0;
    if (candidateVersion !== latestVersion) return candidateVersion > latestVersion ? candidate : latest;
    const latestTime = recordTime(latest);
    const candidateTime = recordTime(candidate);
    return candidateTime > latestTime ? candidate : latest;
  }, null);
}

export function latestArtifactForModel(records, modelId) {
  const model = String(modelId || '').toUpperCase();
  return latestRecord((Array.isArray(records) ? records : []).filter(
    (record) => String(record && record.modelId || '').toUpperCase() === model,
  ));
}

/** Resolve one stage from its newest artifact, unless an explicit transient state is active. */
export function stageStateFor(records, runtimeState) {
  if (STAGE_STATES.includes(runtimeState)) return runtimeState;
  const latest = latestRecord(records);
  if (!latest) return 'empty';
  const status = recordStatus(latest);
  if (status === 'revoked') return 'empty';
  if (!status) return 'generated'; // legacy records without status/state
  return STAGE_STATES.includes(status) ? status : 'error';
}

/** Resolve M1/M2/M3 consistently from one artifact snapshot and transient-state map. */
export function resolveStageStates(records, runtimeStates) {
  const runtime = runtimeStates && typeof runtimeStates === 'object' ? runtimeStates : {};
  return ['M1', 'M2', 'M3'].reduce((states, modelId) => {
    const modelRecords = (Array.isArray(records) ? records : []).filter(
      (record) => String(record && record.modelId || '').toUpperCase() === modelId,
    );
    states[modelId] = stageStateFor(modelRecords, runtime[modelId]);
    return states;
  }, {});
}

export function canGenerate({ modelId, states }) {
  const current = states || {};
  if (modelId === 'M1') return true;
  if (modelId === 'M2') return current.M1 === 'approved';
  if (modelId === 'M3') return current.M2 === 'approved';
  return false;
}

export function canApprove({ modelId, state }) {
  if (!modelId) return false;
  return state === 'generated' || state === 'stale';
}

export function canEdit({ state }) {
  return state === 'generated' || state === 'approved' || state === 'stale';
}

export function nextVersion(record) {
  const current = record && record.version ? Number(record.version) : 0;
  return current + 1;
}

/** A downstream result is stale once its upstream reference no longer matches. */
export function isStaleRecord(record, currentUpstream) {
  if (!record || !record.upstreamRef || !currentUpstream) return false;
  return record.upstreamRef.artifactId !== currentUpstream.artifactId ||
    record.upstreamRef.version !== currentUpstream.version ||
    record.upstreamRef.contentHash !== currentUpstream.contentHash;
}

/** Downstream records whose approved upstream changed and must go stale. */
export function cascadeTargets({ records, upstream }) {
  if (!upstream) return [];
  const list = Array.isArray(records) ? records : [];
  return list.filter((record) => {
    const ref = record && record.upstreamRef;
    if (!ref || ref.artifactId !== upstream.artifactId) return false;
    return ref.version !== upstream.version || ref.contentHash !== upstream.contentHash;
  }).map((record) => record.id || record.artifactId);
}

export function splitByModel(records) {
  return (Array.isArray(records) ? records : []).reduce((all, record) => {
    const key = String(record.modelId || '').toUpperCase();
    (all[key] = all[key] || []).push(record);
    return all;
  }, {});
}

/** Inline the exact same pure functions for the browser runtime (no duplicate rules). */
export function stageStateBrowserScript() {
  const helpers = [
    recordStatus, recordTime, latestRecord, latestArtifactForModel, stageStateFor,
    resolveStageStates, canGenerate, canApprove, canEdit, nextVersion,
    isStaleRecord, cascadeTargets, splitByModel,
  ].map((helper) => helper.toString()).join('\n');
  return '(function () {\nvar STAGE_STATES = ' + JSON.stringify(STAGE_STATES) + ';\n'
    + helpers + '\nwindow.AICS_STAGE_STATE = {'
    + 'STAGE_STATES: STAGE_STATES,'
    + 'latestArtifactForModel: latestArtifactForModel,'
    + 'stageStateFor: stageStateFor,'
    + 'resolveStageStates: resolveStageStates,'
    + 'canGenerate: canGenerate, canApprove: canApprove, canEdit: canEdit,'
    + 'nextVersion: nextVersion, isStaleRecord: isStaleRecord,'
    + 'cascadeTargets: cascadeTargets, splitByModel: splitByModel'
    + '};\n})();';
}
