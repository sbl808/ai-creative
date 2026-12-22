import assert from 'node:assert/strict';
import {
  CONFIG_REGISTRY,
  CONFIG_REGISTRY_ACCESS_LEVELS,
  CONFIG_REGISTRY_ACCESS_POLICIES,
  CONFIG_REGISTRY_AVAILABILITY,
  CONFIG_REGISTRY_CONTRACT_VERSION,
  FEATURE_REGISTRY,
  STUDIO_REGISTRY,
  validateConfigRegistry,
} from '../worker/src/config/configRegistry.js';
import { FEATURE_REGISTRY as legacyFeatures } from '../worker/src/config/features.js';
import { STUDIO_REGISTRY as legacyStudios } from '../worker/src/config/studios.js';
import { getStudioSettings } from '../worker/src/core/studioSettings.js';

assert.equal(CONFIG_REGISTRY_CONTRACT_VERSION, 1);
assert.equal(CONFIG_REGISTRY.contractVersion, CONFIG_REGISTRY_CONTRACT_VERSION);
assert.equal(STUDIO_REGISTRY, legacyStudios, 'unified registry must preserve the legacy Studio registry object');
assert.equal(FEATURE_REGISTRY, legacyFeatures, 'unified registry must preserve the legacy Feature registry object');
assert.deepEqual(CONFIG_REGISTRY_AVAILABILITY, ['ON', 'OFF']);
assert.deepEqual(CONFIG_REGISTRY_ACCESS_LEVELS, ['FREE', 'PRO']);
assert.deepEqual(CONFIG_REGISTRY_ACCESS_POLICIES, ['OPEN', 'FREE', 'PRO']);
assert.equal(CONFIG_REGISTRY_ACCESS_LEVELS.includes('OPEN'), false, 'OPEN must not be treated as a legacy FREE/PRO access level');

assert.deepEqual(CONFIG_REGISTRY.studios.map((entry) => entry.id), Object.keys(legacyStudios));
assert.deepEqual(CONFIG_REGISTRY.features.map((entry) => entry.id), Object.keys(legacyFeatures));
assert.ok(Object.isFrozen(CONFIG_REGISTRY));
assert.ok(Object.isFrozen(CONFIG_REGISTRY.studios));
assert.ok(CONFIG_REGISTRY.studios.every(Object.isFrozen));
assert.ok(Object.isFrozen(CONFIG_REGISTRY.features));
assert.ok(CONFIG_REGISTRY.features.every(Object.isFrozen));

for (const feature of CONFIG_REGISTRY.features) {
  assert.ok(CONFIG_REGISTRY_ACCESS_LEVELS.includes(feature.accessLevel), `valid legacy access level for ${feature.id}`);
  assert.equal(feature.availability, 'ON');
  if (feature.studioId !== null) assert.ok(Object.hasOwn(legacyStudios, feature.studioId));
}
for (const studio of CONFIG_REGISTRY.studios) {
  assert.ok(CONFIG_REGISTRY_AVAILABILITY.includes(studio.availability));
}

// Unknown canonical contracts stay OPEN instead of inventing Model/Plan/UI IDs.
for (const key of ['models', 'independentPlans', 'sections', 'fields', 'options']) {
  assert.deepEqual(CONFIG_REGISTRY[key], [], `${key} remain unresolved until canonical IDs are approved`);
}
assert.deepEqual(validateConfigRegistry(), { ok: true, errors: [] });

const duplicateStudio = {
  ...CONFIG_REGISTRY,
  studios: [...CONFIG_REGISTRY.studios, { ...CONFIG_REGISTRY.studios[0] }],
};
assert.ok(validateConfigRegistry(duplicateStudio).errors.includes(`duplicate_id:studios:${CONFIG_REGISTRY.studios[0].id}`));

const duplicateModel = {
  ...CONFIG_REGISTRY,
  models: [{ id: 'model-a' }, { id: 'model-a' }],
};
assert.ok(validateConfigRegistry(duplicateModel).errors.includes('duplicate_id:models:model-a'));

const invalidAccess = {
  ...CONFIG_REGISTRY,
  features: CONFIG_REGISTRY.features.map((feature, index) => index === 0 ? { ...feature, accessLevel: 'OPEN' } : feature),
};
assert.ok(validateConfigRegistry(invalidAccess).errors.some((error) => error.startsWith('invalid_access_level:')));

const unknownStudio = {
  ...CONFIG_REGISTRY,
  features: CONFIG_REGISTRY.features.map((feature, index) => index === 0 ? { ...feature, studioId: 'not-a-studio' } : feature),
};
assert.ok(validateConfigRegistry(unknownStudio).errors.includes('unknown_reference:features[0].studioId'));

const invalidAvailability = {
  ...CONFIG_REGISTRY,
  studios: CONFIG_REGISTRY.studios.map((studio, index) => index === 0 ? { ...studio, availability: 'MAYBE' } : studio),
};
assert.ok(validateConfigRegistry(invalidAvailability).errors.includes('invalid_availability:studios[0]'));

const explicitOpenPolicy = {
  ...CONFIG_REGISTRY,
  sections: [{ id: 'test-open-policy', accessPolicy: 'OPEN' }],
};
assert.deepEqual(validateConfigRegistry(explicitOpenPolicy), { ok: true, errors: [] });

const validReferences = {
  ...CONFIG_REGISTRY,
  models: [{ id: 'model-a', studioId: CONFIG_REGISTRY.studios[0].id }],
  independentPlans: [{ id: 'plan-a', studioId: CONFIG_REGISTRY.studios[0].id, modelId: 'model-a' }],
  sections: [{ id: 'section-a', studioId: CONFIG_REGISTRY.studios[0].id }],
  fields: [{ id: 'field-a', sectionId: 'section-a' }],
  options: [{ id: 'option-a', fieldId: 'field-a' }],
};
assert.deepEqual(validateConfigRegistry(validReferences), { ok: true, errors: [] });

const unknownModel = {
  ...validReferences,
  independentPlans: [{ id: 'plan-a', modelId: 'missing-model' }],
};
assert.ok(validateConfigRegistry(unknownModel).errors.includes('unknown_reference:independentPlans[0].modelId'));

const unknownSection = {
  ...validReferences,
  fields: [{ id: 'field-a', sectionId: 'missing-section' }],
};
assert.ok(validateConfigRegistry(unknownSection).errors.includes('unknown_reference:fields[0].sectionId'));

const unknownField = {
  ...validReferences,
  options: [{ id: 'option-a', fieldId: 'missing-field' }],
};
assert.ok(validateConfigRegistry(unknownField).errors.includes('unknown_reference:options[0].fieldId'));

const missingCollection = { ...CONFIG_REGISTRY, options: null };
assert.ok(validateConfigRegistry(missingCollection).errors.includes('invalid_collection:options'));
assert.deepEqual(validateConfigRegistry(null), { ok: false, errors: ['invalid_registry'] });

const unavailableStudios = await getStudioSettings({});
for (const id of Object.keys(legacyStudios)) {
  assert.equal(unavailableStudios[id], false, `Studio settings fail closed without D1 for ${id}`);
}

console.log('Unified configuration registry contract: PASS');
