import { normalizeCondition } from './conditions.js';
// Shared Stage UI Schema v1.
// Studio files provide declarative data only; renderers own HTML and behavior.
const SUPPORTED_FIELD_TYPES = new Set(['text', 'textarea', 'select']);

function schemaError(path, message) {
  return new TypeError('Invalid Stage UI Schema at ' + path + ': ' + message);
}

function nonEmptyString(value, path) {
  if (typeof value !== 'string' || !value.trim()) {
    throw schemaError(path, 'must be a non-empty string');
  }
  return value.trim();
}

function normalizeOptions(options, path) {
  if (!Array.isArray(options) || options.length === 0) {
    throw schemaError(path, 'select fields require at least one option');
  }
  const seen = new Set();
  return options.map((option, index) => {
    const optionPath = path + '[' + index + ']';
    const value = typeof option === 'string'
      ? option
      : option && option.value;
    const label = typeof option === 'string'
      ? option
      : option && (option.label || option.value);
    if (typeof value !== 'string' || !value.trim()) {
      throw schemaError(optionPath + '.value', 'must be a non-empty string');
    }
    if (typeof label !== 'string' || !label.trim()) {
      throw schemaError(optionPath + '.label', 'must be a non-empty string');
    }
    if (seen.has(value)) throw schemaError(optionPath + '.value', 'must be unique');
    seen.add(value);
    return { value, label };
  });
}

function normalizeField(field, path, names) {
  if (!field || typeof field !== 'object' || Array.isArray(field)) {
    throw schemaError(path, 'must be an object');
  }
  const name = nonEmptyString(field.name, path + '.name');
  const label = nonEmptyString(field.label, path + '.label');
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(name)) {
    throw schemaError(path + '.name', 'must use a safe field identifier');
  }
  if (names.has(name)) throw schemaError(path + '.name', 'must be unique within a stage');
  names.add(name);

  const type = field.type === undefined ? 'text' : field.type;
  if (!SUPPORTED_FIELD_TYPES.has(type)) {
    throw schemaError(path + '.type', 'supported types are text, textarea and select');
  }

  const normalized = { name, label, type };
  if (field.placeholder !== undefined) {
    if (typeof field.placeholder !== 'string') {
      throw schemaError(path + '.placeholder', 'must be a string');
    }
    normalized.placeholder = field.placeholder;
  }
  if (field.value !== undefined) {
    if (!['string', 'number', 'boolean'].includes(typeof field.value)) {
      throw schemaError(path + '.value', 'must be a string, number or boolean');
    }
    normalized.value = String(field.value);
  }
  if (type === 'select') {
    normalized.options = normalizeOptions(field.options, path + '.options');
    if (normalized.value !== undefined &&
        !normalized.options.some((option) => option.value === normalized.value)) {
      throw schemaError(path + '.value', 'must match one of the select option values');
    }
  } else if (field.options !== undefined) {
    throw schemaError(path + '.options', 'is only valid for select fields');
  }
  const when = normalizeCondition(field.when, path + '.when');
  if (when) normalized.when = when;
  return normalized;
}

function normalizeFields(fields, path, names) {
  if (fields === undefined) return [];
  if (!Array.isArray(fields)) throw schemaError(path, 'must be an array');
  return fields.map((field, index) => normalizeField(field, path + '[' + index + ']', names));
}

/**
 * Validate and normalize one Studio-owned stage config into the shared v1
 * contract. This is configuration only: it cannot provide HTML or callbacks.
 */
export function normalizeStageConfig(config, options = {}) {
  const source = config || {};
  if (typeof source !== 'object' || Array.isArray(source)) {
    throw schemaError('config', 'must be an object');
  }
  const stage = String(options.stage || '').toUpperCase();
  if (!['M1', 'M2', 'M3'].includes(stage)) {
    throw schemaError('stage', 'must be M1, M2 or M3');
  }

  const names = new Set();
  const fields = normalizeFields(source.fields, 'fields', names);
  if (stage !== 'M1' && fields.length) {
    throw schemaError('fields', 'main input fields are allowed only on M1');
  }

  const advancedSource = source.advanced === undefined ? [] : source.advanced;
  if (!Array.isArray(advancedSource)) throw schemaError('advanced', 'must be an array');
  const advanced = advancedSource.map((group, index) => {
    const path = 'advanced[' + index + ']';
    if (!group || typeof group !== 'object' || Array.isArray(group)) {
      throw schemaError(path, 'must be an object');
    }
    const title = nonEmptyString(group.title, path + '.title');
    const when = normalizeCondition(group.when, path + '.when');
    return { title, fields: normalizeFields(group.fields, path + '.fields', names), ...(when ? { when } : {}) };
  });

  const plansSource = source.plans === undefined ? [] : source.plans;
  if (!Array.isArray(plansSource)) throw schemaError('plans', 'must be an array');
  if (stage !== 'M3' && plansSource.length) {
    throw schemaError('plans', 'production plans are allowed only on M3');
  }
  const planIds = new Set();
  const plans = plansSource.map((plan, index) => {
    const path = 'plans[' + index + ']';
    if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
      throw schemaError(path, 'must be an object');
    }
    const planId = nonEmptyString(plan.planId, path + '.planId');
    const label = nonEmptyString(plan.label, path + '.label');
    const attachedTo = plan.attachedTo === undefined ? 'M3' : nonEmptyString(plan.attachedTo, path + '.attachedTo');
    if (attachedTo !== 'M3') throw schemaError(path + '.attachedTo', 'must be M3');
    if (planIds.has(planId)) throw schemaError(path + '.planId', 'must be unique');
    planIds.add(planId);
    const when = normalizeCondition(plan.when, path + '.when');
    return { planId, label, attachedTo, ...(when ? { when } : {}) };
  });

  const normalized = { schemaVersion: 1, fields, advanced, plans };
  ['title', 'subtitle', 'upstreamLabel'].forEach((key) => {
    if (source[key] !== undefined) normalized[key] = nonEmptyString(source[key], key);
  });
  ['emptyHint', 'note'].forEach((key) => {
    if (source[key] !== undefined) {
      if (typeof source[key] !== 'string') throw schemaError(key, 'must be a string');
      normalized[key] = source[key];
    }
  });
  ['canGenerate', 'canApprove'].forEach((key) => {
    if (source[key] !== undefined) {
      if (typeof source[key] !== 'boolean') throw schemaError(key, 'must be a boolean');
      normalized[key] = source[key];
    }
  });
  // Unknown properties (including HTML, scripts and callbacks) are deliberately
  // discarded; the schema can describe controls but cannot supply behavior.
  return normalized;
}
