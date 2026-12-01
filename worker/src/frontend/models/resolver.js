// Shared Stage UI resolver. Visibility is not an authorization boundary.
const VISIBLE_STATES = Object.freeze({
  input: ['empty', 'ready', 'error', 'stale'],
  advanced: ['empty', 'ready', 'error', 'stale'],
  result: ['generated', 'editing', 'approved', 'stale'],
});
export function resolveStageUI({ stage, state, upstreamApproved = false } = {}) {
  const model = String(stage || '').toUpperCase();
  const current = state || 'empty';
  const known = ['empty', 'ready', 'generating', 'generated', 'editing', 'approved', 'stale', 'error'];
  const safeState = known.includes(current) ? current : 'error';
  const visible = {
    input: model === 'M1' && VISIBLE_STATES.input.includes(safeState),
    advanced: VISIBLE_STATES.advanced.includes(safeState),
    result: VISIBLE_STATES.result.includes(safeState),
    plans: model === 'M3' && safeState === 'approved',
    lock: model !== 'M1' && !upstreamApproved,
    progress: safeState === 'generating',
    stateStatus: ['generated', 'editing', 'approved', 'stale', 'error'].includes(safeState),
    commandBar: true,
  };
  const actions = {
    generate: ['empty', 'ready', 'error', 'stale'].includes(safeState) && (model === 'M1' || upstreamApproved),
    regenerate: ['generated', 'approved', 'stale', 'error'].includes(safeState) && (model === 'M1' || upstreamApproved),
    edit: ['generated', 'approved', 'stale'].includes(safeState),
    approve: safeState === 'generated',
    planGenerate: model === 'M3' && safeState === 'approved',
  };
  if (safeState === 'generating' || safeState === 'editing') Object.keys(actions).forEach((key) => { actions[key] = false; });
  return { state: safeState, visible, actions };
}
export function stageResolverBrowserScript() {
  return '(function(){\nvar VISIBLE_STATES=' + JSON.stringify(VISIBLE_STATES) + ';\n'
    + resolveStageUI.toString() + '\nwindow.AICS_UI_RESOLVER={resolve:resolveStageUI};\n})();';
}
