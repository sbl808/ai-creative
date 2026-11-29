import { BACKUP_EXPORT_VERSION, BACKUP_EXPORT_VERSION_WITH_MODELS, BACKUP_FORMAT_ID, BACKUP_STORE_NAMES } from './format.js';
import { STORAGE_SCHEMA_VERSION } from '../schema/version.js';

const OWNER_INDEX_BY_STORE = Object.freeze({
  creations: 'user_id',
  projects: 'user_id',
  studio_sessions: 'ownerId',
  studio_handoffs: 'ownerId',
  session_results: 'ownerId',
  ideas: 'ownerId',
  drafts: 'ownerId',
  media_assets: 'ownerId',
  user_settings: 'ownerId'
});

const SCRIPT = String.raw`window.AICS_BACKUP = (function () {
  var storeNames = ${JSON.stringify(BACKUP_STORE_NAMES)};
  var ownerIndexes = ${JSON.stringify(OWNER_INDEX_BY_STORE)};
  var formatId = ${JSON.stringify(BACKUP_FORMAT_ID)};
  var exportVersion = ${BACKUP_EXPORT_VERSION};
  var modelExportVersion = ${BACKUP_EXPORT_VERSION_WITH_MODELS};
  var schemaVersion = ${STORAGE_SCHEMA_VERSION};

  var modelStoreNames = ['artifacts', 'artifact_approvals', 'production_plans'];

  function readModels(ownerId) {
    if (typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.open !== 'function') {
      return Promise.resolve(null);
    }
    return new Promise(function (resolve, reject) {
      var request;
      try { request = indexedDB.open('aics_models_v1', 1); }
      catch (error) { reject(__aicsStorageError('backup_models_read_failed', error)); return; }
      request.onupgradeneeded = function () {
        var db = request.result;
        if (!db.objectStoreNames.contains('artifacts')) {
          var artifacts = db.createObjectStore('artifacts', { keyPath: 'id' });
          artifacts.createIndex('owner_studio_model', ['ownerId', 'studioId', 'modelId']);
          artifacts.createIndex('owner_artifact_version', ['ownerId', 'artifactId', 'version']);
          artifacts.createIndex('owner_updatedAt', ['ownerId', 'updatedAt']);
        }
        if (!db.objectStoreNames.contains('artifact_approvals')) {
          var approvals = db.createObjectStore('artifact_approvals', { keyPath: 'id' });
          approvals.createIndex('owner_artifact', ['ownerId', 'artifactId']);
          approvals.createIndex('owner_at', ['ownerId', 'at']);
        }
        if (!db.objectStoreNames.contains('production_plans')) {
          var plans = db.createObjectStore('production_plans', { keyPath: 'id' });
          plans.createIndex('owner_plan', ['ownerId', 'planId']);
          plans.createIndex('owner_studio', ['ownerId', 'studioId']);
          plans.createIndex('owner_updatedAt', ['ownerId', 'updatedAt']);
        }
      };
      request.onerror = function () {
        reject(__aicsStorageError('backup_models_read_failed', request.error));
      };
      request.onblocked = function () {
        reject(__aicsStorageError('backup_models_read_failed'));
      };
      request.onsuccess = function () {
        var db = request.result;
        var transaction;
        try { transaction = db.transaction(modelStoreNames, 'readonly'); }
        catch (error) { db.close(); reject(__aicsStorageError('backup_models_read_failed', error)); return; }
        var section = {};
        var pending = modelStoreNames.length;
        var failed = false;
        function done() {
          if (failed) return;
          db.close();
          resolve(section);
        }
        modelStoreNames.forEach(function (storeName) {
          var req;
          try { req = transaction.objectStore(storeName).getAll(); }
          catch (error) { failed = true; db.close(); reject(__aicsStorageError('backup_models_read_failed', error)); return; }
          req.onerror = function () {
            if (failed) return;
            failed = true;
            db.close();
            reject(__aicsStorageError('backup_models_read_failed', req.error));
          };
          req.onsuccess = function () {
            section[storeName] = (req.result || []).filter(function (record) {
              return String((record && record.ownerId) || '') === String(ownerId);
            });
            pending -= 1;
            if (pending === 0) done();
          };
        });
      };
    });
  }

  function exportJson() {
    var ownerId;
    try { ownerId = __aicsRequireUserId(); }
    catch (error) { return Promise.reject(error); }

    return __aicsDbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var transaction;
        try { transaction = db.transaction(storeNames, 'readonly'); }
        catch (error) { reject(__aicsStorageError('backup_read_failed', error)); return; }

        var records = {};
        var settled = false;
        function fail(code, cause) {
          if (settled) return;
          settled = true;
          try { transaction.abort(); } catch (abortError) {}
          reject(__aicsStorageError(code, cause));
        }

        storeNames.forEach(function (storeName) {
          var request;
          try {
            request = transaction.objectStore(storeName)
              .index(ownerIndexes[storeName])
              .getAll(String(ownerId));
          } catch (error) {
            fail('backup_read_failed', error);
            return;
          }
          request.onsuccess = function () {
            records[storeName] = request.result || [];
          };
          request.onerror = function () {
            fail('backup_read_failed', request.error);
          };
        });

        transaction.oncomplete = function () {
          if (settled) return;
          settled = true;
          readModels(String(ownerId)).then(function (models) {
            var snapshot = {};
            storeNames.forEach(function (storeName) {
              snapshot[storeName] = records[storeName] || [];
            });
            var exportedAt = new Date().toISOString();
            var envelope = {
              format: formatId,
              exportVersion: exportVersion,
              schemaVersion: schemaVersion,
              exportedAt: exportedAt,
              stores: snapshot
            };
            if (models) {
              envelope.exportVersion = modelExportVersion;
              envelope.models = models;
            }
            resolve(JSON.stringify(envelope, null, 2));
          }).catch(function (error) {
            settled = false;
            fail('backup_serialization_failed', error);
          });
        };
        transaction.onerror = function () {
          fail('backup_read_failed', transaction.error);
        };
        transaction.onabort = function () {
          if (!settled) {
            settled = true;
            reject(__aicsStorageError('backup_read_failed', transaction.error));
          }
        };
      });
    }).catch(function (error) {
      if (error && error.code) throw error;
      throw __aicsStorageError('backup_read_failed', error);
    });
  }

  function download() {
    return exportJson().then(function (json) {
      if (typeof Blob !== 'function' || !window.URL || !window.URL.createObjectURL ||
          !window.document || !window.document.createElement) {
        throw __aicsStorageError('backup_download_unavailable');
      }
      var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      var url = window.URL.createObjectURL(blob);
      var datePart = new Date().toISOString().replace(/[:.]/g, '-');
      var filename = 'aics-browser-backup-' + datePart + '.json';
      var link = window.document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      window.document.body.appendChild(link);
      try {
        link.click();
      } finally {
        window.document.body.removeChild(link);
        window.setTimeout(function () { window.URL.revokeObjectURL(url); }, 1000);
      }
      return { filename: filename };
    }).catch(function (error) {
      if (error && error.code) throw error;
      throw __aicsStorageError('backup_download_failed', error);
    });
  }

  return {
    exportJson: exportJson,
    download: download
  };
})();`;

export function backupExportScript() {
  return SCRIPT;
}
