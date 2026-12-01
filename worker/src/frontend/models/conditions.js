// Conditional UI rules: allowlisted expressions only; never evaluate executable content.
export const CONDITION_STATES = Object.freeze(['empty', 'ready', 'generating', 'generated', 'editing', 'approved', 'stale', 'error']);
const CONDITION_KEYS = new Set(['state', 'stage', 'upstreamApproved', 'field']);
function conditionError(path, message) { return new TypeError('Invalid UI condition at ' + path + ': ' + message); }
export function normalizeCondition(condition, path = 'when') {
  if (condition === undefined || condition === null) return null;
  if (!condition || typeof condition !== 'object' || Array.isArray(condition)) throw conditionError(path, 'must be a plain object');
  const keys = Object.keys(condition);
  if (!keys.length) throw conditionError(path, 'must contain at least one supported rule');
  keys.forEach((key) => { if (!CONDITION_KEYS.has(key)) throw conditionError(path + '.' + key, 'is not supported'); });
  const normalized = {};
  if (condition.state !== undefined) {
    const values = Array.isArray(condition.state) ? condition.state : [condition.state];
    if (!values.length || values.some((value) => !CONDITION_STATES.includes(value))) throw conditionError(path + '.state', 'must contain supported stage states');
    normalized.state = values.slice();
  }
  if (condition.stage !== undefined) {
    const values = Array.isArray(condition.stage) ? condition.stage : [condition.stage];
    if (!values.length || values.some((value) => !['M1', 'M2', 'M3'].includes(value))) throw conditionError(path + '.stage', 'must contain M1, M2 or M3');
    normalized.stage = values.slice();
  }
  if (condition.upstreamApproved !== undefined) {
    if (typeof condition.upstreamApproved !== 'boolean') throw conditionError(path + '.upstreamApproved', 'must be a boolean');
    normalized.upstreamApproved = condition.upstreamApproved;
  }
  if (condition.field !== undefined) {
    const field = condition.field;
    if (!field || typeof field !== 'object' || Array.isArray(field) ||
        Object.keys(field).some((key) => !['name', 'equals'].includes(key)) ||
        typeof field.name !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(field.name) ||
        !Object.prototype.hasOwnProperty.call(field, 'equals') ||
        !['string', 'number', 'boolean'].includes(typeof field.equals)) {
      throw conditionError(path + '.field', 'must be { name, equals } using a safe field name and primitive value');
    }
    normalized.field = { name: field.name, equals: String(field.equals) };
  }
  return normalized;
}
export function evaluateCondition(condition, context = {}) {
  if (!condition) return true;
  const state = context.state || 'empty';
  const stage = String(context.stage || '').toUpperCase();
  const fields = context.fields || {};
  if (condition.state && condition.state.indexOf(state) === -1) return false;
  if (condition.stage && condition.stage.indexOf(stage) === -1) return false;
  if (condition.upstreamApproved !== undefined && !!context.upstreamApproved !== condition.upstreamApproved) return false;
  if (condition.field && String(fields[condition.field.name] === undefined ? '' : fields[condition.field.name]) !== condition.field.equals) return false;
  return true;
}
export function conditionBrowserScript() {
  return '(function(){\n' + evaluateCondition.toString() + '\nwindow.AICS_UI_CONDITIONS={evaluate:evaluateCondition};\n})();';
}
