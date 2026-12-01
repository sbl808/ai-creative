import { BACKUP_FORMAT_ID, BACKUP_EXPORT_VERSION, BACKUP_EXPORT_VERSION_WITH_MODELS, BACKUP_MODELS_STORE_NAMES, BACKUP_STORE_NAMES } from './format.js';
import { STORAGE_SCHEMA_VERSION } from '../schema/version.js';

export const BACKUP_MAX_FILE_BYTES = 50 * 1024 * 1024;
export const BACKUP_MAX_JSON_NODES = 500000;
export const BACKUP_MAX_JSON_DEPTH = 64;

function installBackupValidator(target, config) {
  var formatId = config.formatId;
  var exportVersion = config.exportVersion;
  var exportVersionWithModels = config.exportVersionWithModels;
  var schemaVersion = config.schemaVersion;
  var storeNames = config.storeNames;
  var modelStoreNames = config.modelStoreNames;
  var maxBytes = config.maxBytes;
  var maxNodes = config.maxNodes;
  var maxDepth = config.maxDepth;

  function fail(code) {
    var error = new Error(code);
    error.code = code;
    return error;
  }

  function isObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function hasOwn(value, key) {
    return Object.prototype.hasOwnProperty.call(value, key);
  }

  function validDate(value) {
    return typeof value === 'string' && value.length > 0 && value.length <= 64 &&
      isFinite(Date.parse(value));
  }

  function requireString(record, key, maxLength) {
    if (typeof record[key] !== 'string' || !record[key] || record[key].length > maxLength) {
      throw fail('backup_invalid_record');
    }
  }

  function optionalString(record, key, maxLength) {
    if (hasOwn(record, key) && record[key] !== null &&
        (typeof record[key] !== 'string' || record[key].length > maxLength)) {
      throw fail('backup_invalid_record');
    }
  }

  function optionalDate(record, key) {
    if (hasOwn(record, key) && record[key] !== null && !validDate(record[key])) {
      throw fail('backup_invalid_record');
    }
  }

  function validateCreationMedia(record) {
    var value = record.media_data;
    if (typeof value !== 'string' || value.length === 0) return;

    var payload = value;
    var declaredMime = typeof record.media_mime === 'string'
      ? record.media_mime.trim().toLowerCase()
      : '';
    var embeddedMime = '';
    var dataUrl = /^data:([^;,]+);base64,(.*)$/i.exec(value);

    if (value.slice(0, 5).toLowerCase() === 'data:') {
      if (!dataUrl) throw fail('backup_invalid_record');
      embeddedMime = dataUrl[1].toLowerCase();
      payload = dataUrl[2];
    }

    if (embeddedMime && declaredMime && embeddedMime !== declaredMime) {
      throw fail('backup_invalid_record');
    }

    var mime = embeddedMime || declaredMime;
    var expectedMediaType = mime === 'image/png' ? 'image' :
      mime === 'audio/wav' ? 'audio' : '';

    if (!expectedMediaType ||
        (record.media_type != null && record.media_type !== '' &&
          String(record.media_type).toLowerCase() !== expectedMediaType) ||
        payload.length % 4 !== 0 ||
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(payload)) {
      throw fail('backup_invalid_record');
    }
  }

  function scanJson(value, depth, counter) {
    counter.count += 1;
    if (counter.count > maxNodes || depth > maxDepth) throw fail('backup_complexity_limit');
    if (!value || typeof value !== 'object') return;

    var keys = Object.keys(value);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (key.length > 1024 || key === '__proto__' || key === 'prototype' || key === 'constructor') {
        throw fail('backup_unsafe_key');
      }
      scanJson(value[key], depth + 1, counter);
    }
  }

  function validateOwnerRecord(record, ownerId, ownerField) {
    if (!isObject(record)) throw fail('backup_invalid_record');
    requireString(record, 'id', 200);
    if (record[ownerField] !== ownerId) throw fail('backup_owner_mismatch');
  }

  function validateCreation(record, ownerId) {
    validateOwnerRecord(record, ownerId, 'user_id');
    optionalString(record, 'studio', 100);
    optionalString(record, 'type', 40);
    optionalString(record, 'title', 500);
    optionalString(record, 'original_prompt', 2000000);
    optionalString(record, 'ai_output', 2000000);
    optionalString(record, 'media_type', 100);
    optionalString(record, 'media_mime', 200);
    optionalString(record, 'media_data', maxBytes);
    validateCreationMedia(record);
    if (hasOwn(record, 'is_favorite') &&
        typeof record.is_favorite !== 'number' && typeof record.is_favorite !== 'boolean') {
      throw fail('backup_invalid_record');
    }
    optionalDate(record, 'created_at');
    optionalDate(record, 'updated_at');
  }

  function validateProject(record, ownerId) {
    validateOwnerRecord(record, ownerId, 'user_id');
    requireString(record, 'title', 120);
    optionalString(record, 'description', 500);
    optionalDate(record, 'created_at');
    optionalDate(record, 'updated_at');
  }

  function validateSession(record, ownerId) {
    validateOwnerRecord(record, ownerId, 'ownerId');
    requireString(record, 'studio', 40);
    optionalString(record, 'title', 120);
    if (hasOwn(record, 'status') &&
        ['active', 'archived'].indexOf(record.status) === -1) throw fail('backup_invalid_record');
    if (hasOwn(record, 'draft') && !isObject(record.draft)) throw fail('backup_invalid_record');
    optionalDate(record, 'createdAt');
    optionalDate(record, 'updatedAt');
  }

  function validateHandoff(record, ownerId) {
    validateOwnerRecord(record, ownerId, 'ownerId');
    if (record.contractVersion !== 1) throw fail('backup_invalid_record');
    requireString(record, 'source', 40);
    requireString(record, 'target', 40);
    if (['story', 'content', 'short', 'image', 'voice', 'shop'].indexOf(record.target) === -1) {
      throw fail('backup_invalid_record');
    }
    if (!isObject(record.payload)) throw fail('backup_invalid_record');
    optionalDate(record, 'createdAt');
  }

  function validateResult(record, ownerId) {
    validateOwnerRecord(record, ownerId, 'ownerId');
    requireString(record, 'sessionId', 200);
    requireString(record, 'type', 40);
    if (!hasOwn(record, 'content')) throw fail('backup_invalid_record');
    optionalDate(record, 'createdAt');
  }

  function validateUserSettings(record, ownerId) {
    if (!isObject(record) || record.id !== ownerId || record.ownerId !== ownerId) {
      throw fail('backup_owner_mismatch');
    }
    var allowedTop = ['id', 'ownerId', 'profile', 'settings', 'preferences', 'updatedAt'];
    if (Object.keys(record).some(function (key) { return allowedTop.indexOf(key) === -1; })) {
      throw fail('backup_invalid_record');
    }
    var profile = record.profile === undefined ? {} : record.profile;
    var settings = record.settings === undefined ? {} : record.settings;
    var preferences = record.preferences === undefined ? {} : record.preferences;
    if (!isObject(profile) || !isObject(settings) || !isObject(preferences)) {
      throw fail('backup_invalid_record');
    }
    if (Object.keys(profile).some(function (key) { return key !== 'name'; }) ||
        (hasOwn(profile, 'name') && (typeof profile.name !== 'string' || profile.name.length > 60))) {
      throw fail('backup_invalid_record');
    }
    var allowedSettings = ['default_studio', 'default_voice', 'default_model', 'language', 'theme'];
    if (Object.keys(settings).some(function (key) {
      return allowedSettings.indexOf(key) === -1 || typeof settings[key] !== 'string' || settings[key].length > 100;
    })) throw fail('backup_invalid_record');
    if (Object.keys(preferences).some(function (key) {
      return !/^[a-zA-Z0-9_]{1,32}$/.test(key) || typeof preferences[key] !== 'string' || preferences[key].length > 500;
    })) throw fail('backup_invalid_record');
    optionalDate(record, 'updatedAt');
  }

  function validateIdea(record, ownerId) {
    validateOwnerRecord(record, ownerId, 'ownerId');
    if (record.recordVersion !== 1 ||
        ['story', 'content', 'short', 'image', 'shop'].indexOf(record.category) === -1 ||
        !isObject(record.fields) || !isObject(record.result)) {
      throw fail('backup_invalid_record');
    }
    requireString(record.result, 'title', 500);
    requireString(record.result, 'concept', 20000);
    requireString(record.result, 'hook', 10000);
    requireString(record.result, 'outline', 30000);
    requireString(record.result, 'suggestedStudio', 40);
    if (typeof record.isFavorite !== 'boolean') throw fail('backup_invalid_record');
    optionalString(record, 'legacySourceId', 200);
    optionalDate(record, 'createdAt');
    optionalDate(record, 'updatedAt');
  }

  function validateEnvelope(envelope, expectedOwnerId) {
    if (!isObject(envelope) || typeof expectedOwnerId !== 'string' || !expectedOwnerId) {
      throw fail('backup_invalid_envelope');
    }

    var allowedTopLevel = {
      format: true, exportVersion: true, schemaVersion: true, exportedAt: true, stores: true, models: true
    };
    var topKeys = Object.keys(envelope);
    for (var i = 0; i < topKeys.length; i++) {
      if (!allowedTopLevel[topKeys[i]]) throw fail('backup_unknown_field');
    }
    if (envelope.format !== formatId) throw fail('backup_format_unsupported');
    var supportsModels = exportVersionWithModels;
    if (envelope.exportVersion !== exportVersion && envelope.exportVersion !== supportsModels) {
      throw fail('backup_export_version_unsupported');
    }
    if (![schemaVersion, 9, 8, 7, 6, 5].includes(envelope.schemaVersion)) {
      throw fail('backup_schema_version_unsupported');
    }
    if (!validDate(envelope.exportedAt)) throw fail('backup_invalid_exported_at');
    if (!isObject(envelope.stores)) throw fail('backup_invalid_stores');

    var storeKeys = Object.keys(envelope.stores);
    var requiredStoreNames = storeNames.filter(function (name) {
      if (envelope.schemaVersion < 6 && name === 'ideas') return false;
      if (envelope.schemaVersion < 7 && name === 'media_assets') return false;
      if (envelope.schemaVersion < 8 && name === 'user_settings') return false;
      return true;
    });
    for (var s = 0; s < requiredStoreNames.length; s++) {
      if (!hasOwn(envelope.stores, requiredStoreNames[s]) ||
          !Array.isArray(envelope.stores[requiredStoreNames[s]])) {
        throw fail('backup_invalid_stores');
      }
    }
    if (hasOwn(envelope.stores, 'ideas') && !Array.isArray(envelope.stores.ideas)) {
      throw fail('backup_invalid_stores');
    }
    if (hasOwn(envelope.stores, 'drafts') && !Array.isArray(envelope.stores.drafts)) {
      throw fail('backup_invalid_stores');
    }
    for (var k = 0; k < storeKeys.length; k++) {
      if (storeNames.indexOf(storeKeys[k]) === -1) throw fail('backup_unknown_store');
    }

    if (hasOwn(envelope, 'models')) {
      if (envelope.exportVersion !== supportsModels) throw fail('backup_invalid_stores');
      var models = envelope.models;
      if (!isObject(models)) throw fail('backup_invalid_stores');
      for (var m = 0; m < modelStoreNames.length; m++) {
        var modelName = modelStoreNames[m];
        if (!hasOwn(models, modelName) || !Array.isArray(models[modelName])) {
          throw fail('backup_invalid_stores');
        }
        var modelRecords = models[modelName];
        for (var r = 0; r < modelRecords.length; r++) {
          var modelRecord = modelRecords[r];
          if (!isObject(modelRecord) || typeof modelRecord.id !== 'string' || !modelRecord.id) {
            throw fail('backup_invalid_record');
          }
          if (modelRecord.ownerId !== expectedOwnerId) throw fail('backup_owner_mismatch');
        }
      }
      var extraModelKeys = Object.keys(models);
      for (var e = 0; e < extraModelKeys.length; e++) {
        if (modelStoreNames.indexOf(extraModelKeys[e]) === -1) throw fail('backup_unknown_store');
      }
    } else if (envelope.exportVersion === supportsModels) {
      throw fail('backup_export_version_unsupported');
    }

    scanJson(envelope, 0, { count: 0 });

    var seen = {};
    var resultSessionIds = [];
    var validators = {
      creations: function (record) { validateCreation(record, expectedOwnerId); },
      projects: function (record) { validateProject(record, expectedOwnerId); },
      studio_sessions: function (record) { validateSession(record, expectedOwnerId); },
      studio_handoffs: function (record) { validateHandoff(record, expectedOwnerId); },
      session_results: function (record) {
        validateResult(record, expectedOwnerId);
        resultSessionIds.push(record.sessionId);
      },
      ideas: function (record) { validateIdea(record, expectedOwnerId); },
      media_assets: function (record) {
        var allowedFields = [
          'contractVersion', 'id', 'ownerId', 'studioId', 'mediaType', 'createdAt'
        ];
        if (!isObject(record) || Object.keys(record).some(function (key) {
          return allowedFields.indexOf(key) === -1;
        }) || Object.keys(record).length !== allowedFields.length ||
            record.contractVersion !== 1 ||
            typeof record.id !== 'string' || !record.id.trim() || record.id.length > 128 ||
            record.ownerId !== expectedOwnerId ||
            ['story', 'content', 'short', 'image', 'voice', 'shop'].indexOf(record.studioId) === -1 ||
            ['image', 'audio', 'subtitle'].indexOf(record.mediaType) === -1 ||
            !validDate(record.createdAt) || new Date(record.createdAt).toISOString() !== record.createdAt) {
          throw fail('backup_invalid_record');
        }
      },
      user_settings: function (record) { validateUserSettings(record, expectedOwnerId); },
      drafts: function (record) {
        validateOwnerRecord(record, expectedOwnerId, 'ownerId');
        if (['content', 'short', 'image', 'voice', 'subtitle', 'shop'].indexOf(record.studio) === -1) {
          throw fail('backup_invalid_record');
        }
        if (hasOwn(record, 'draftVersion') &&
            (!Number.isInteger(record.draftVersion) || record.draftVersion < 1)) {
          throw fail('backup_invalid_record');
        }
        if (!isObject(record.data)) throw fail('backup_invalid_record');
        optionalDate(record, 'createdAt');
        optionalDate(record, 'updatedAt');
      }
    };

    var presentStoreNames = storeNames.filter(function (name) { return hasOwn(envelope.stores, name); });
    for (var n = 0; n < presentStoreNames.length; n++) {
      var storeName = presentStoreNames[n];
      var records = envelope.stores[storeName];
      seen[storeName] = {};
      for (var r = 0; r < records.length; r++) {
        validators[storeName](records[r]);
        var id = records[r].id;
        if (seen[storeName][id]) throw fail('backup_duplicate_record_id');
        seen[storeName][id] = true;
      }
    }

    for (var x = 0; x < resultSessionIds.length; x++) {
      if (!seen.studio_sessions[resultSessionIds[x]]) throw fail('backup_orphan_session_result');
    }

    return {
      valid: true,
      backup: envelope,
      recordCount: presentStoreNames.reduce(function (total, name) {
        return total + envelope.stores[name].length;
      }, 0)
    };
  }

  function utf8ByteLength(value) {
    var bytes = 0;
    for (var i = 0; i < value.length; i++) {
      var code = value.charCodeAt(i);
      if (code <= 0x7f) bytes += 1;
      else if (code <= 0x7ff) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff && i + 1 < value.length &&
               value.charCodeAt(i + 1) >= 0xdc00 && value.charCodeAt(i + 1) <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else bytes += 3;
      if (bytes > maxBytes) return bytes;
    }
    return bytes;
  }

  function validateText(text, ownerId) {
    if (typeof text !== 'string' || !text) throw fail('backup_invalid_text');
    if (utf8ByteLength(text) > maxBytes) throw fail('backup_file_too_large');
    var parsed;
    try { parsed = JSON.parse(text); }
    catch (error) { throw fail('backup_invalid_json'); }
    return validateEnvelope(parsed, ownerId);
  }

  target.__AICS_VALIDATE_BACKUP = {
    validateEnvelope: validateEnvelope,
    validateText: validateText,
    maxBytes: maxBytes
  };
}

const VALIDATOR_CONFIG = Object.freeze({
  formatId: BACKUP_FORMAT_ID,
  exportVersion: BACKUP_EXPORT_VERSION,
  exportVersionWithModels: BACKUP_EXPORT_VERSION_WITH_MODELS,
  schemaVersion: STORAGE_SCHEMA_VERSION,
  storeNames: BACKUP_STORE_NAMES,
  modelStoreNames: BACKUP_MODELS_STORE_NAMES,
  maxBytes: BACKUP_MAX_FILE_BYTES,
  maxNodes: BACKUP_MAX_JSON_NODES,
  maxDepth: BACKUP_MAX_JSON_DEPTH
});

export function backupValidationScript() {
  return '(function (__name) { (' + installBackupValidator.toString() + ')(window,' + JSON.stringify(VALIDATOR_CONFIG) + '); })(function (targetFunction) { return targetFunction; });';
}

export function validateBackupEnvelope(envelope, expectedOwnerId) {
  const scope = {};
  installBackupValidator(scope, VALIDATOR_CONFIG);
  return scope.__AICS_VALIDATE_BACKUP.validateEnvelope(envelope, expectedOwnerId);
}

export function validateBackupText(text, expectedOwnerId) {
  const scope = {};
  installBackupValidator(scope, VALIDATOR_CONFIG);
  return scope.__AICS_VALIDATE_BACKUP.validateText(text, expectedOwnerId);
}
