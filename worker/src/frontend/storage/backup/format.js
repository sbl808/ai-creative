import { STORAGE_SCHEMA_VERSION } from '../schema/version.js';

export const BACKUP_FORMAT_ID = 'aics-browser-backup';
export const BACKUP_EXPORT_VERSION = 1;
export const BACKUP_EXPORT_VERSION_WITH_MODELS = 2;

export const BACKUP_MODELS_STORE_NAMES = Object.freeze([
  'artifacts',
  'artifact_approvals',
  'production_plans'
]);

export const BACKUP_STORE_NAMES = Object.freeze([
  'creations',
  'projects',
  'studio_sessions',
  'studio_handoffs',
  'session_results',
  'ideas',
  'drafts',
  'media_assets',
  'user_settings'
]);

/**
 * Build a portable backup envelope from already owner-filtered IndexedDB records.
 * This function deliberately does not read IndexedDB or perform network requests.
 */
function assertModelsSection(models) {
  if (!models || typeof models !== 'object' || Array.isArray(models)) {
    throw new TypeError('invalid_backup_models');
  }
  const section = {};
  for (const storeName of BACKUP_MODELS_STORE_NAMES) {
    const records = models[storeName];
    if (!Array.isArray(records)) {
      throw new TypeError('invalid_backup_models:' + storeName);
    }
    section[storeName] = records.slice();
  }
  return section;
}

export function createBackupEnvelope(stores, exportedAt = new Date().toISOString(), models = null) {
  if (!stores || typeof stores !== 'object' || Array.isArray(stores)) {
    throw new TypeError('invalid_backup_stores');
  }

  const timestamp = new Date(exportedAt);
  if (!Number.isFinite(timestamp.getTime())) {
    throw new TypeError('invalid_backup_exported_at');
  }

  const snapshot = {};
  for (const storeName of BACKUP_STORE_NAMES) {
    const records = stores[storeName];
    if (!Array.isArray(records)) {
      throw new TypeError('invalid_backup_store:' + storeName);
    }
    snapshot[storeName] = records.slice();
  }

  const envelope = {
    format: BACKUP_FORMAT_ID,
    exportVersion: models ? BACKUP_EXPORT_VERSION_WITH_MODELS : BACKUP_EXPORT_VERSION,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    exportedAt: timestamp.toISOString(),
    stores: snapshot
  };
  if (models) envelope.models = assertModelsSection(models);
  return envelope;
}
