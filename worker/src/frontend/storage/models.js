export function modelsStorageScript() {
  return String.raw`var __aicsModelDbPromise = null;

function __aicsModelDbOpen() {
  if (__aicsModelDbPromise) return __aicsModelDbPromise;
  __aicsModelDbPromise = new Promise(function (resolve, reject) {
    var request;
    try { request = indexedDB.open('aics_models_v1', 1); }
    catch (error) { reject(__aicsStorageError('indexeddb_open_failed', error)); return; }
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
    request.onsuccess = function () { resolve(request.result); };
    request.onerror = function () { reject(__aicsStorageError('indexeddb_open_failed', request.error)); };
    request.onblocked = function () { reject(__aicsStorageError('indexeddb_open_blocked')); };
  });
  return __aicsModelDbPromise;
}

function __aicsModelId(prefix) {
  return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 11);
}

function __aicsModelFail(code, cause) {
  return __aicsStorageError(code, cause);
}

function __aicsModelRun(storeNames, mode, work) {
  return __aicsModelDbOpen().then(function (db) {
    return new Promise(function (resolve, reject) {
      var transaction;
      try { transaction = db.transaction(storeNames, mode); }
      catch (error) { reject(__aicsModelFail('indexeddb_transaction_failed', error)); return; }
      var settled = false;
      function done(value) { if (settled) return; settled = true; resolve(value); }
      function fail(error) { if (settled) return; settled = true; try { transaction.abort(); } catch (e) {} reject(error); }
      try { work(transaction, done, fail); }
      catch (error) { fail(__aicsModelFail('indexeddb_transaction_failed', error)); }
    });
  });
}

function __aicsModelGet(transaction, store, id, onValue, fail) {
  var request = transaction.objectStore(store).get(id);
  request.onsuccess = function () { onValue(request.result || null); };
  request.onerror = function () { fail(__aicsModelFail('indexeddb_read_failed', request.error)); };
}

function __aicsModelOwner() {
  var ownerId = __aicsRequireUserId();
  if (!ownerId) throw __aicsStorageError('missing_owner');
  return String(ownerId);
}

window.AICS_ARTIFACTS = {
  create: function (input) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    input = input || {};
    var studioId = String(input.studioId || '').trim();
    var modelId = String(input.modelId || '').trim().toUpperCase();
    var contentHash = String(input.contentHash || '').trim();
    if (!studioId) return Promise.reject(__aicsModelFail('missing_studio_id'));
    if (['M1', 'M2', 'M3'].indexOf(modelId) === -1) return Promise.reject(__aicsModelFail('invalid_model_id'));
    if (!/^[0-9a-f]{64}$/.test(contentHash)) return Promise.reject(__aicsModelFail('invalid_content_hash'));
    if (typeof input.payload === 'undefined') return Promise.reject(__aicsModelFail('missing_payload'));

    var now = new Date().toISOString();
    var artifactId = __aicsModelId('a');
    var record = {
      id: artifactId + ':v1',
      artifactId: artifactId,
      ownerId: ownerId,
      studioId: studioId,
      modelId: modelId,
      version: 1,
      status: 'generated',
      contentHash: contentHash,
      approvedVersion: null,
      approvedHash: null,
      upstreamRef: input.upstream || null,
      config: input.config || {},
      outputKind: String(input.outputKind || ''),
      payload: input.payload,
      createdAt: now,
      updatedAt: now
    };
    return __aicsModelRun(['artifacts'], 'readwrite', function (transaction, done, fail) {
      var request = transaction.objectStore('artifacts').add(record);
      request.onerror = function () { fail(__aicsModelFail('indexeddb_write_failed', request.error)); };
      transaction.oncomplete = function () { done(record); };
      transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
    });
  },

  addVersion: function (artifactId, input) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    input = input || {};
    var contentHash = String(input.contentHash || '').trim();
    if (!/^[0-9a-f]{64}$/.test(contentHash)) return Promise.reject(__aicsModelFail('invalid_content_hash'));

    return __aicsModelRun(['artifacts'], 'readwrite', function (transaction, done, fail) {
      var store = transaction.objectStore('artifacts');
      var request = store.index('owner_artifact_version').getAll(IDBKeyRange.only([ownerId, String(artifactId)]));
      request.onsuccess = function () {
        var items = request.result || [];
        var latest = items.sort(function (a, b) { return b.version - a.version; })[0] || null;
        if (!latest) { fail(__aicsModelFail('artifact_not_found')); return; }
        if (latest.status === 'approved') { fail(__aicsModelFail('approved_artifact_immutable')); return; }
        var now = new Date().toISOString();
        var record = {
          id: latest.artifactId + ':v' + (latest.version + 1),
          artifactId: latest.artifactId,
          ownerId: ownerId,
          studioId: latest.studioId,
          modelId: latest.modelId,
          version: latest.version + 1,
          status: 'generated',
          contentHash: contentHash,
          approvedVersion: latest.approvedVersion || null,
          approvedHash: latest.approvedHash || null,
          upstreamRef: input.upstream || latest.upstreamRef || null,
          config: input.config || latest.config || {},
          outputKind: input.outputKind || latest.outputKind || '',
          payload: input.payload,
          createdAt: now,
          updatedAt: now
        };
        var put = store.put(record);
        put.onerror = function () { fail(__aicsModelFail('indexeddb_write_failed', put.error)); };
        transaction.oncomplete = function () { done(record); };
        transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
      };
      request.onerror = function () { fail(__aicsModelFail('indexeddb_read_failed', request.error)); };
    });
  },

  get: function (id) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['artifacts'], 'readonly', function (transaction, done, fail) {
      __aicsModelGet(transaction, 'artifacts', String(id), function (record) {
        if (!record || record.ownerId !== ownerId) { done(null); return; }
        done(record);
      }, fail);
    });
  },

  latest: function (artifactId) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['artifacts'], 'readonly', function (transaction, done, fail) {
      var request = transaction.objectStore('artifacts')
        .index('owner_artifact_version').getAll(IDBKeyRange.only([ownerId, String(artifactId)]));
      request.onsuccess = function () {
        var items = request.result || [];
        done(items.sort(function (a, b) { return b.version - a.version; })[0] || null);
      };
      request.onerror = function () { fail(__aicsModelFail('indexeddb_read_failed', request.error)); };
    });
  },

  list: function (query) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    query = query || {};
    var limit = Math.max(1, Math.min(200, Number(query.limit) || 50));
    return __aicsModelRun(['artifacts'], 'readonly', function (transaction, done, fail) {
      var index = transaction.objectStore('artifacts').index('owner_updatedAt');
      var range = IDBKeyRange.bound([ownerId, ''], [ownerId, '\uffff']);
      var rows = [];
      var request = index.openCursor(range, 'prev');
      request.onsuccess = function () {
        var cursor = request.result;
        if (!cursor) { done(rows); return; }
        var value = cursor.value;
        if ((!query.studioId || value.studioId === query.studioId) &&
            (!query.modelId || value.modelId === String(query.modelId).toUpperCase())) {
          rows.push(value);
        }
        if (rows.length >= limit) { done(rows); return; }
        cursor.continue();
      };
      request.onerror = function () { fail(__aicsModelFail('indexeddb_read_failed', request.error)); };
    });
  },

  approve: function (id) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['artifacts', 'artifact_approvals'], 'readwrite', function (transaction, done, fail) {
      __aicsModelGet(transaction, 'artifacts', String(id), function (record) {
        if (!record || record.ownerId !== ownerId) { fail(__aicsModelFail('artifact_not_found')); return; }
        if (record.status !== 'generated') { fail(__aicsModelFail('approval_requires_generated')); return; }
        var now = new Date().toISOString();
        record.status = 'approved';
        record.approvedVersion = record.version;
        record.approvedHash = record.contentHash;
        record.updatedAt = now;
        var put = transaction.objectStore('artifacts').put(record);
        put.onerror = function () { fail(__aicsModelFail('indexeddb_write_failed', put.error)); };
        var log = {
          id: __aicsModelId('ap'),
          ownerId: ownerId,
          artifactId: record.artifactId,
          version: record.version,
          action: 'approve',
          contentHash: record.contentHash,
          at: now
        };
        var logPut = transaction.objectStore('artifact_approvals').put(log);
        logPut.onerror = function () { fail(__aicsModelFail('indexeddb_write_failed', logPut.error)); };
        transaction.oncomplete = function () { done(record); };
        transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
      }, fail);
    });
  },

  revoke: function (id, note) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['artifacts', 'artifact_approvals'], 'readwrite', function (transaction, done, fail) {
      __aicsModelGet(transaction, 'artifacts', String(id), function (record) {
        if (!record || record.ownerId !== ownerId) { fail(__aicsModelFail('artifact_not_found')); return; }
        if (record.status !== 'approved' && record.status !== 'stale') { fail(__aicsModelFail('revoke_requires_approved')); return; }
        var now = new Date().toISOString();
        record.status = 'revoked';
        record.updatedAt = now;
        transaction.objectStore('artifacts').put(record);
        transaction.objectStore('artifact_approvals').put({
          id: __aicsModelId('ap'),
          ownerId: ownerId,
          artifactId: record.artifactId,
          version: record.version,
          action: 'revoke',
          contentHash: record.contentHash,
          note: String(note || '').slice(0, 500),
          at: now
        });
        transaction.oncomplete = function () { done(record); };
        transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
      }, fail);
    });
  },

  markStale: function (id) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['artifacts', 'artifact_approvals'], 'readwrite', function (transaction, done, fail) {
      __aicsModelGet(transaction, 'artifacts', String(id), function (record) {
        if (!record || record.ownerId !== ownerId) { fail(__aicsModelFail('artifact_not_found')); return; }
        var now = new Date().toISOString();
        record.status = 'stale';
        record.updatedAt = now;
        transaction.objectStore('artifacts').put(record);
        transaction.objectStore('artifact_approvals').put({
          id: __aicsModelId('ap'),
          ownerId: ownerId,
          artifactId: record.artifactId,
          version: record.version,
          action: 'mark_stale',
          contentHash: record.contentHash,
          at: now
        });
        transaction.oncomplete = function () { done(record); };
        transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
      }, fail);
    });
  }
};

window.AICS_APPROVALS = {
  list: function (artifactId) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['artifact_approvals'], 'readonly', function (transaction, done, fail) {
      var request = transaction.objectStore('artifact_approvals')
        .index('owner_artifact').getAll(IDBKeyRange.only([ownerId, String(artifactId)]));
      request.onsuccess = function () {
        var items = request.result || [];
        done(items.sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); }));
      };
      request.onerror = function () { fail(__aicsModelFail('indexeddb_read_failed', request.error)); };
    });
  }
};

window.AICS_PLANS = {
  create: function (input) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    input = input || {};
    var planId = String(input.planId || '').trim();
    if (['image', 'voice', 'subtitle'].indexOf(planId) === -1) return Promise.reject(__aicsModelFail('unsupported_plan'));
    var now = new Date().toISOString();
    var record = {
      id: __aicsModelId('pl'),
      ownerId: ownerId,
      planId: planId,
      studioId: String(input.studioId || ''),
      attachTo: String(input.attachTo || '') || null,
      config: input.config || {},
      status: 'idle',
      result: null,
      createdAt: now,
      updatedAt: now
    };
    return __aicsModelRun(['production_plans'], 'readwrite', function (transaction, done, fail) {
      var request = transaction.objectStore('production_plans').add(record);
      request.onerror = function () { fail(__aicsModelFail('indexeddb_write_failed', request.error)); };
      transaction.oncomplete = function () { done(record); };
      transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
    });
  },

  get: function (id) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['production_plans'], 'readonly', function (transaction, done, fail) {
      __aicsModelGet(transaction, 'production_plans', String(id), function (record) {
        done(record && record.ownerId === ownerId ? record : null);
      }, fail);
    });
  },

  list: function (query) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    query = query || {};
    return __aicsModelRun(['production_plans'], 'readonly', function (transaction, done, fail) {
      var store = transaction.objectStore('production_plans');
      var request = new Promise(function (resolve, reject) {
        var req = query.planId
          ? store.index('owner_plan').getAll(IDBKeyRange.only([ownerId, String(query.planId)]))
          : store.index('owner_updatedAt').getAll(IDBKeyRange.only([ownerId]));
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
      request.then(function (items) {
        done(items.sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); }));
      }, function (error) { fail(__aicsModelFail('indexeddb_read_failed', error)); });
    });
  },

  saveResult: function (id, result) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['production_plans'], 'readwrite', function (transaction, done, fail) {
      __aicsModelGet(transaction, 'production_plans', String(id), function (record) {
        if (!record || record.ownerId !== ownerId) { fail(__aicsModelFail('plan_not_found')); return; }
        record.result = result;
        record.status = 'generated';
        record.updatedAt = new Date().toISOString();
        transaction.objectStore('production_plans').put(record);
        transaction.oncomplete = function () { done(record); };
        transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
      }, fail);
    });
  }
};
`;
}
