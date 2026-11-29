const SCRIPT = String.raw`(function () {
  var storeNames = ['creations', 'projects', 'studio_sessions', 'studio_handoffs', 'session_results', 'ideas', 'drafts', 'media_assets', 'user_settings'];
  var ownerIndexes = {
    creations: 'user_id',
    projects: 'user_id',
    studio_sessions: 'ownerId',
    studio_handoffs: 'ownerId',
    session_results: 'ownerId',
    ideas: 'ownerId',
    drafts: 'ownerId',
    media_assets: 'ownerId',
    user_settings: 'ownerId'
  };

  var modelStoreNames = ['artifacts', 'artifact_approvals', 'production_plans'];

  function restoreModels(section, ownerId) {
    if (typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.open !== 'function') {
      return Promise.resolve({ modelsRestored: false, reason: 'models_db_unavailable' });
    }
    return new Promise(function (resolve, reject) {
      var request;
      try { request = indexedDB.open('aics_models_v1', 1); }
      catch (error) { reject(__aicsStorageError('backup_restore_models_failed', error)); return; }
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
        reject(__aicsStorageError('backup_restore_models_failed', request.error));
      };
      request.onblocked = function () {
        reject(__aicsStorageError('backup_restore_models_failed'));
      };
      request.onsuccess = function () {
        var db = request.result;
        var transaction;
        try { transaction = db.transaction(modelStoreNames, 'readwrite'); }
        catch (error) { db.close(); reject(__aicsStorageError('backup_restore_models_failed', error)); return; }
        var removed = 0;
        var added = 0;
        var failed = false;
        function stop(error) {
          if (failed) return;
          failed = true;
          try { transaction.abort(); } catch (abortError) {}
          db.close();
          reject(__aicsStorageError('backup_restore_models_failed', error));
        }
        modelStoreNames.forEach(function (storeName) {
          var store = transaction.objectStore(storeName);
          var clearRequest = store.getAll();
          clearRequest.onerror = function () { stop(clearRequest.error); };
          clearRequest.onsuccess = function () {
            (clearRequest.result || []).forEach(function (record) {
              if (String((record && record.ownerId) || '') !== String(ownerId)) return;
              var del = store.delete(record.id);
              del.onerror = function () { stop(del.error); };
              del.onsuccess = function () { removed += 1; };
            });
            (section[storeName] || []).forEach(function (record) {
              var put = store.add(record);
              put.onerror = function () { stop(put.error); };
              put.onsuccess = function () { added += 1; };
            });
          };
        });
        transaction.oncomplete = function () {
          if (failed) return;
          db.close();
          resolve({ modelsRestored: true, modelsRemoved: removed, modelsAdded: added });
        };
        transaction.onerror = function () { stop(transaction.error); };
        transaction.onabort = function () {
          if (failed) return;
          failed = true;
          db.close();
          reject(__aicsStorageError('backup_restore_models_failed'));
        };
      };
    });
  }

  function restore(backup, options) {
    var ownerId;
    try { ownerId = __aicsRequireUserId(); }
    catch (error) { return Promise.reject(error); }

    options = options || {};
    if (options.confirmReplace !== true) {
      return Promise.reject(__aicsStorageError('backup_restore_confirmation_required'));
    }

    var validation;
    try {
      if (!window.__AICS_VALIDATE_BACKUP ||
          typeof window.__AICS_VALIDATE_BACKUP.validateEnvelope !== 'function') {
        throw __aicsStorageError('backup_validator_unavailable');
      }
      validation = window.__AICS_VALIDATE_BACKUP.validateEnvelope(backup, ownerId);
    } catch (error) {
      if (error && error.code) return Promise.reject(__aicsStorageError(error.code));
      return Promise.reject(__aicsStorageError('backup_validation_failed'));
    }

    var modelsSection = validation.backup.models || null;
    var restoreStoreNames = Object.keys(validation.backup.stores).filter(function (name) {
      return name !== 'models';
    });
    return __aicsDbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var transaction;
        try { transaction = db.transaction(restoreStoreNames, 'readwrite'); }
        catch (error) {
          reject(__aicsStorageError('backup_restore_transaction_failed'));
          return;
        }

        var settled = false;
        var remainingStores = restoreStoreNames.length;
        var removedCount = 0;
        var addedCount = 0;

        function fail(code) {
          if (settled) return;
          settled = true;
          try { transaction.abort(); } catch (abortError) {}
          reject(__aicsStorageError(code));
        }

        function addBackupRecords() {
          if (settled) return;
          try {
            restoreStoreNames.forEach(function (storeName) {
              var store = transaction.objectStore(storeName);
              var records = validation.backup.stores[storeName];
              records.forEach(function (record) {
                var request = store.add(record);
                request.onerror = function () {
                  fail('backup_restore_write_failed');
                };
                request.onsuccess = function () {
                  addedCount += 1;
                };
              });
            });
          } catch (error) {
            fail('backup_restore_write_failed');
          }
        }

        function clearOwnerRecords(storeName) {
          var store;
          var request;
          try {
            store = transaction.objectStore(storeName);
            request = store.index(ownerIndexes[storeName])
              .openCursor(window.IDBKeyRange.only(ownerId));
          } catch (error) {
            fail('backup_restore_read_failed');
            return;
          }

          request.onerror = function () {
            fail('backup_restore_read_failed');
          };
          request.onsuccess = function () {
            if (settled) return;
            var cursor = request.result;
            if (cursor) {
              try {
                var deleteRequest = cursor.delete();
                deleteRequest.onerror = function () {
                  fail('backup_restore_delete_failed');
                };
                deleteRequest.onsuccess = function () {
                  removedCount += 1;
                };
                cursor.continue();
              } catch (error) {
                fail('backup_restore_delete_failed');
              }
              return;
            }

            remainingStores -= 1;
            if (remainingStores === 0) addBackupRecords();
          };
        }

        transaction.oncomplete = function () {
          if (settled) return;
          settled = true;
          var summary = {
            restored: true,
            mode: 'replace',
            removedCount: removedCount,
            importedCount: addedCount,
            recordCount: validation.recordCount
          };
          if (!modelsSection) { resolve(summary); return; }
          restoreModels(modelsSection, String(ownerId)).then(function (modelsSummary) {
            if (modelsSummary && modelsSummary.modelsRestored) {
              summary.modelsRestored = true;
              summary.modelsRemoved = modelsSummary.modelsRemoved;
              summary.modelsAdded = modelsSummary.modelsAdded;
            } else {
              summary.modelsRestored = false;
              summary.modelsReason = (modelsSummary && modelsSummary.reason) || 'models_restore_skipped';
            }
            resolve(summary);
          }).catch(function (error) {
            reject(__aicsStorageError('backup_restore_models_failed', error));
          });
        };
        transaction.onerror = function () {
          fail('backup_restore_transaction_failed');
        };
        transaction.onabort = function () {
          if (settled) return;
          settled = true;
          reject(__aicsStorageError('backup_restore_aborted'));
        };

        restoreStoreNames.forEach(clearOwnerRecords);
      });
    }).catch(function (error) {
      if (error && error.code) throw error;
      throw __aicsStorageError('backup_restore_failed');
    });
  }

  if (!window.AICS_BACKUP_IMPORT) {
    window.AICS_BACKUP_IMPORT = {};
  }
  window.AICS_BACKUP_IMPORT.restore = restore;
})();`;

export function backupRestoreScript() {
  return SCRIPT;
}
