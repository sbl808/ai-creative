import { STUDIO_REGISTRY as LEGACY_STUDIO_REGISTRY } from './studios.js';
import { FEATURE_REGISTRY as LEGACY_FEATURE_REGISTRY } from './features.js';

export { LEGACY_STUDIO_REGISTRY as STUDIO_REGISTRY, LEGACY_FEATURE_REGISTRY as FEATURE_REGISTRY };

export const CONFIG_REGISTRY_CONTRACT_VERSION = 1;
export const CONFIG_REGISTRY_AVAILABILITY = Object.freeze(['ON', 'OFF']);
export const CONFIG_REGISTRY_ACCESS_LEVELS = Object.freeze(['FREE', 'PRO']);
// OPEN is a separate section policy; it is not a FREE/PRO access level.
export const CONFIG_REGISTRY_ACCESS_POLICIES = Object.freeze(['OPEN', 'FREE', 'PRO']);

const studioIds = new Set(Object.keys(LEGACY_STUDIO_REGISTRY));

// The legacy ID prefix is a grouping hint only, not a Model or Plan eligibility rule.
function legacyFeatureStudioId(featureId) {
  const separator = featureId.indexOf('.');
  if (separator <= 0) return null;
  const candidate = featureId.slice(0, separator);
  return studioIds.has(candidate) ? candidate : null;
}

const studios = Object.entries(LEGACY_STUDIO_REGISTRY).map(([key, studio]) => Object.freeze({
  id: studio.id || key,
  name: studio.name,
  nameMy: studio.nameMy,
  route: studio.route,
  component: studio.component,
  availability: studio.enabled === false ? 'OFF' : 'ON',
}));

const features = Object.entries(LEGACY_FEATURE_REGISTRY).map(([id, feature]) => Object.freeze({
  id,
  name: feature.name,
  nameMy: feature.nameMy,
  studioId: legacyFeatureStudioId(id),
  availability: 'ON',
  accessLevel: feature.access,
}));

const emptyCollection = () => Object.freeze([]);

/**
 * Versioned metadata projection over the existing registries.
 * Unspecified Model, Independent Plan, UI Section, Field and Option contracts
 * intentionally remain empty until their canonical IDs and mappings are approved.
 */
export const CONFIG_REGISTRY = Object.freeze({
  contractVersion: CONFIG_REGISTRY_CONTRACT_VERSION,
  studios: Object.freeze(studios),
  features: Object.freeze(features),
  models: emptyCollection(),
  independentPlans: emptyCollection(),
  sections: emptyCollection(),
  fields: emptyCollection(),
  options: emptyCollection(),
});

const COLLECTION_NAMES = Object.freeze([
  'studios', 'features', 'models', 'independentPlans', 'sections', 'fields', 'options',
]);

// Validate only explicitly supplied relationships; unresolved contracts stay optional.
const REFERENCE_RULES = Object.freeze([
  Object.freeze({ collection: 'features', field: 'studioId', target: 'studios' }),
  Object.freeze({ collection: 'models', field: 'studioId', target: 'studios' }),
  Object.freeze({ collection: 'independentPlans', field: 'studioId', target: 'studios' }),
  Object.freeze({ collection: 'independentPlans', field: 'modelId', target: 'models' }),
  Object.freeze({ collection: 'sections', field: 'studioId', target: 'studios' }),
  Object.freeze({ collection: 'fields', field: 'sectionId', target: 'sections' }),
  Object.freeze({ collection: 'options', field: 'fieldId', target: 'fields' }),
]);

/** Validate collection IDs, access metadata and explicitly declared references. */
export function validateConfigRegistry(registry = CONFIG_REGISTRY) {
  const errors = [];
  if (!registry || typeof registry !== 'object' || Array.isArray(registry)) {
    return { ok: false, errors: ['invalid_registry'] };
  }
  if (registry.contractVersion !== CONFIG_REGISTRY_CONTRACT_VERSION) {
    errors.push('unsupported_contract_version');
  }

  const idsByCollection = new Map();
  for (const collectionName of COLLECTION_NAMES) {
    const records = registry[collectionName];
    if (!Array.isArray(records)) {
      errors.push(`invalid_collection:${collectionName}`);
      idsByCollection.set(collectionName, new Set());
      continue;
    }

    const seen = new Set();
    records.forEach((record, index) => {
      const path = `${collectionName}[${index}]`;
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        errors.push(`invalid_record:${path}`);
        return;
      }

      if (typeof record.id !== 'string' || !record.id.trim()) {
        errors.push(`invalid_id:${path}`);
      } else if (seen.has(record.id)) {
        errors.push(`duplicate_id:${collectionName}:${record.id}`);
      } else {
        seen.add(record.id);
      }

      if (record.availability !== undefined &&
          !CONFIG_REGISTRY_AVAILABILITY.includes(record.availability)) {
        errors.push(`invalid_availability:${path}`);
      }
      if (record.accessLevel !== undefined &&
          !CONFIG_REGISTRY_ACCESS_LEVELS.includes(record.accessLevel)) {
        errors.push(`invalid_access_level:${path}`);
      }
      if (record.accessPolicy !== undefined &&
          !CONFIG_REGISTRY_ACCESS_POLICIES.includes(record.accessPolicy)) {
        errors.push(`invalid_access_policy:${path}`);
      }
    });
    idsByCollection.set(collectionName, seen);
  }

  for (const rule of REFERENCE_RULES) {
    const records = Array.isArray(registry[rule.collection]) ? registry[rule.collection] : [];
    const targetIds = idsByCollection.get(rule.target) || new Set();
    records.forEach((record, index) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) return;
      const reference = record[rule.field];
      if (reference === undefined || reference === null) return;
      if (typeof reference !== 'string' || !reference.trim() || !targetIds.has(reference)) {
        errors.push(`unknown_reference:${rule.collection}[${index}].${rule.field}`);
      }
    });
  }

  const featureRecords = Array.isArray(registry.features) ? registry.features : [];
  featureRecords.forEach((feature, index) => {
    if (!feature || typeof feature !== 'object' || Array.isArray(feature)) return;
    if (!CONFIG_REGISTRY_ACCESS_LEVELS.includes(feature.accessLevel)) {
      errors.push(`invalid_access_level:features[${index}]`);
    }
  });

  return { ok: errors.length === 0, errors };
}
