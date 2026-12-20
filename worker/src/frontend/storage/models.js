export function modelsStorageScript() {
  return String.raw`var __aicsModelDbPromise = null;

function __aicsModelDbOpen() {
  if (__aicsModelDbPromise) return __aicsModelDbPromise;
  __aicsModelDbPromise = new Promise(function (resolve, reject) {
    var request;
    try { request = indexedDB.open('aics_models_v1', 2); }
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
      if (!db.objectStoreNames.contains('plan_entities')) {
        var planEntities = db.createObjectStore('plan_entities', { keyPath: 'recordId' });
        planEntities.createIndex('ownerId', 'ownerId');
        planEntities.createIndex('owner_plan', ['ownerId', 'id']);
        planEntities.createIndex('owner_updatedAt', ['ownerId', 'updatedAt']);
      }
      if (!db.objectStoreNames.contains('plan_entity_approvals')) {
        var planEntityApprovals = db.createObjectStore('plan_entity_approvals', { keyPath: 'id' });
        planEntityApprovals.createIndex('owner_plan', ['ownerId', 'planId']);
        planEntityApprovals.createIndex('owner_at', ['ownerId', 'at']);
      }
      if (!db.objectStoreNames.contains('production_plans')) {
        var plans = db.createObjectStore('production_plans', { keyPath: 'id' });
        plans.createIndex('owner_plan', ['ownerId', 'planId']);
        plans.createIndex('owner_studio', ['ownerId', 'studioId']);
        plans.createIndex('owner_updatedAt', ['ownerId', 'updatedAt']);
      }
    };
    request.onsuccess = function () {
      var db = request.result;
      db.onversionchange = function () {
        try { db.close(); } catch (error) {}
        __aicsModelDbPromise = null;
      };
      resolve(db);
    };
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
          approvedVersion: null,
          approvedHash: null,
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

function __aicsPlanEntityIsObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  if (Object.prototype.toString.call(value) !== '[object Object]') return false;
  var prototype = Object.getPrototypeOf(value);
  return prototype === null ||
    (Object.prototype.hasOwnProperty.call(prototype, 'constructor') &&
     prototype.constructor && prototype.constructor.name === 'Object');
}

function __aicsPlanEntityPairAllowed(planType, studioId) {
  var allowed = {
    video: ['story', 'content', 'short', 'shop'],
    image: ['image'],
    voice: ['voice'],
    subtitle: ['subtitle']
  };
  return !!(allowed[planType] && allowed[planType].indexOf(studioId) !== -1);
}

function __aicsPlanEntityValidateRecord(record) {
  var errors = [];
  if (!__aicsPlanEntityIsObject(record)) return ['invalid_plan_entity'];
  if (record.contractVersion !== 1) errors.push('unsupported_contract_version');
  if (typeof record.id !== 'string' || !record.id.trim()) errors.push('plan_id_required');
  if (!__aicsPlanEntityPairAllowed(record.planType, record.studioId)) errors.push('invalid_plan_type_studio_pair');
  if (!Number.isInteger(record.schemaVersion) || record.schemaVersion < 1) errors.push('invalid_schema_version');
  if (!Number.isInteger(record.version) || record.version < 1) errors.push('invalid_plan_version');
  if (!__aicsPlanEntityIsObject(record.payload)) errors.push('payload_must_be_object');
  if (!__aicsPlanEntityIsObject(record.validation) ||
      ['pending', 'base_valid', 'valid', 'invalid'].indexOf(record.validation.status) === -1) {
    errors.push('invalid_validation_state');
  }
  if (!__aicsPlanEntityIsObject(record.approval) ||
      ['pending', 'approved'].indexOf(record.approval.status) === -1) {
    errors.push('invalid_approval_state');
  }
  if (record.approval && record.approval.status === 'approved' &&
      record.approval.approvedVersion !== record.version) {
    errors.push('approved_version_mismatch');
  }
  if (!Array.isArray(record.sourceReferences) || !record.sourceReferences.length) {
    errors.push('source_references_required');
  } else {
    record.sourceReferences.forEach(function (source, index) {
      var prefix = 'source_references[' + index + ']';
      if (!__aicsPlanEntityIsObject(source)) { errors.push(prefix + '_must_be_object'); return; }
      if (!__aicsPlanEntityIsObject(source.sourceMetadata)) errors.push(prefix + '_source_metadata_required');
      else {
        var metadata = source.sourceMetadata;
        ['studioId', 'modelId', 'approvedResultId', 'approvedSourceVersionId', 'approvalState'].forEach(function (field) {
          if (typeof metadata[field] !== 'string' || !metadata[field].trim()) {
            errors.push(prefix + '_metadata_' + field + '_required');
          }
        });
        if (metadata.approvalState !== 'approved') errors.push(prefix + '_source_not_approved');
      }
      if (!Object.prototype.hasOwnProperty.call(source, 'originalData')) errors.push(prefix + '_original_data_required');
    });
  }
  return errors;
}

function __aicsPlanEntityReadSources(transaction, ownerId, studioId, references, done, fail) {
  var resolved = [];
  var index = 0;
  function next() {
    if (index >= references.length) { done(resolved); return; }
    var reference = references[index++];
    if (!__aicsPlanEntityIsObject(reference) ||
        typeof reference.artifactId !== 'string' || !reference.artifactId.trim() ||
        !Number.isInteger(reference.version) || reference.version < 1) {
      fail(__aicsModelFail('invalid_plan_source_reference'));
      return;
    }
    var artifactRecordId = reference.artifactId + ':v' + reference.version;
    __aicsModelGet(transaction, 'artifacts', artifactRecordId, function (artifact) {
      if (!artifact || artifact.ownerId !== ownerId || artifact.modelId !== 'M2' ||
          artifact.studioId !== studioId || artifact.status !== 'approved' ||
          artifact.approvedVersion !== artifact.version ||
          artifact.approvedHash !== artifact.contentHash ||
          artifact.version !== reference.version) {
        fail(__aicsModelFail('plan_source_not_approved'));
        return;
      }
      var allRequest = transaction.objectStore('artifacts').getAll();
      allRequest.onsuccess = function () {
        var latestApproved = (allRequest.result || []).filter(function (candidate) {
          return candidate.ownerId === ownerId &&
            candidate.artifactId === artifact.artifactId &&
            candidate.modelId === 'M2' &&
            candidate.status === 'approved' &&
            candidate.approvedVersion === candidate.version &&
            candidate.approvedHash === candidate.contentHash;
        }).sort(function (a, b) { return b.version - a.version; })[0] || null;
        if (!latestApproved || latestApproved.version !== artifact.version) {
          fail(__aicsModelFail('plan_source_stale'));
          return;
        }
        resolved.push({
          sourceMetadata: {
            studioId: artifact.studioId,
            modelId: artifact.modelId,
            approvedResultId: artifact.artifactId,
            approvedSourceVersionId: artifact.id,
            approvalState: artifact.status
          },
          originalData: artifact.payload
        });
        next();
      };
      allRequest.onerror = function () {
        fail(__aicsModelFail('indexeddb_read_failed', allRequest.error));
      };
    }, fail);
  }
  if (!Array.isArray(references) || !references.length) {
    fail(__aicsModelFail('source_references_required'));
    return;
  }
  next();
}

function __aicsPlanEntityRecordId(planId, version) {
  return String(planId) + ':v' + String(version);
}

window.AICS_PLAN_ENTITIES = {
  resolveVideoSources: function (studioId, references) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    studioId = String(studioId || '').trim();
    if (['story', 'content', 'short', 'shop'].indexOf(studioId) === -1) {
      return Promise.reject(__aicsModelFail('invalid_video_plan_studio'));
    }
    return __aicsModelRun(['artifacts'], 'readonly', function (transaction, done, fail) {
      __aicsPlanEntityReadSources(transaction, ownerId, studioId, references, done, fail);
    });
  },

  create: function (input) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    input = input || {};
    var planType = String(input.planType || '').trim();
    var studioId = String(input.studioId || '').trim();
    var schemaVersion = Number(input.schemaVersion);
    if (!__aicsPlanEntityPairAllowed(planType, studioId)) return Promise.reject(__aicsModelFail('invalid_plan_type_studio_pair'));
    if (!Number.isInteger(schemaVersion) || schemaVersion < 1) return Promise.reject(__aicsModelFail('invalid_schema_version'));
    if (!__aicsPlanEntityIsObject(input.payload)) return Promise.reject(__aicsModelFail('payload_must_be_object'));
    return Promise.reject(__aicsModelFail('plan_schema_not_ready')); 

    return __aicsModelRun(['artifacts', 'plan_entities'], 'readwrite', function (transaction, done, fail) {
      __aicsPlanEntityReadSources(transaction, ownerId, studioId, input.sourceReferences, function (sources) {
        var now = new Date().toISOString();
        var planId = __aicsModelId('plan');
        var record = {
          recordId: __aicsPlanEntityRecordId(planId, 1),
          id: planId,
          ownerId: ownerId,
          contractVersion: 1,
          planType: planType,
          studioId: studioId,
          schemaVersion: schemaVersion,
          version: 1,
          sourceReferences: sources,
          payload: input.payload,
          validation: { status: 'pending', errors: [] },
          approval: { status: 'pending', approvedVersion: null, approvedAt: null },
          status: 'draft',
          createdAt: now,
          updatedAt: now
        };
        var errors = __aicsPlanEntityValidateRecord(record);
        if (errors.length) { fail(__aicsModelFail('invalid_plan_entity')); return; }
        var request = transaction.objectStore('plan_entities').add(record);
        request.onerror = function () { fail(__aicsModelFail('indexeddb_write_failed', request.error)); };
        transaction.oncomplete = function () { done(record); };
        transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
      }, fail);
    });
  },

  get: function (planId, version) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['plan_entities'], 'readonly', function (transaction, done, fail) {
      if (Number.isInteger(Number(version)) && Number(version) > 0) {
        __aicsModelGet(transaction, 'plan_entities', __aicsPlanEntityRecordId(planId, Number(version)), function (record) {
          done(record && record.ownerId === ownerId ? record : null);
        }, fail);
        return;
      }
      var request = transaction.objectStore('plan_entities').getAll();
      request.onsuccess = function () {
        var rows = (request.result || []).filter(function (row) {
          return row.ownerId === ownerId && row.id === String(planId);
        });
        rows.sort(function (a, b) { return b.version - a.version; });
        done(rows[0] || null);
      };
      request.onerror = function () { fail(__aicsModelFail('indexeddb_read_failed', request.error)); };
    });
  },

  list: function (query) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    query = query || {};
    var limit = Math.max(1, Math.min(200, Number(query.limit) || 50));
    return __aicsModelRun(['plan_entities'], 'readonly', function (transaction, done, fail) {
      var request = transaction.objectStore('plan_entities').getAll();
      request.onsuccess = function () {
        var rows = (request.result || []).filter(function (row) {
          return row.ownerId === ownerId &&
            (!query.planType || row.planType === query.planType) &&
            (!query.studioId || row.studioId === query.studioId);
        });
        rows.sort(function (a, b) {
          var byDate = String(b.updatedAt).localeCompare(String(a.updatedAt));
          return byDate || b.version - a.version;
        });
        done(rows.slice(0, limit));
      };
      request.onerror = function () { fail(__aicsModelFail('indexeddb_read_failed', request.error)); };
    });
  },

  validate: function (planId, version) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    var targetVersion = Number(version);
    if (!Number.isInteger(targetVersion) || targetVersion < 1) return Promise.reject(__aicsModelFail('invalid_plan_version'));
    return __aicsModelRun(['artifacts', 'plan_entities'], 'readwrite', function (transaction, done, fail) {
      var recordId = __aicsPlanEntityRecordId(planId, targetVersion);
      __aicsModelGet(transaction, 'plan_entities', recordId, function (record) {
        if (!record || record.ownerId !== ownerId) { fail(__aicsModelFail('plan_not_found')); return; }
        var errors = __aicsPlanEntityValidateRecord(record);
        if (errors.length) {
          record.validation = { status: 'invalid', errors: errors };
          record.status = 'invalid';
          record.updatedAt = new Date().toISOString();
          transaction.objectStore('plan_entities').put(record);
          transaction.oncomplete = function () { done(record); };
          transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
          return;
        }
        __aicsPlanEntityReadSources(transaction, ownerId, record.studioId, record.sourceReferences, function () {
          record.validation = { status: 'base_valid', errors: [], blockers: ['plan_payload_schema_open', 'source_mapping_open'] };
          record.status = 'base_validated';
          record.updatedAt = new Date().toISOString();
          transaction.objectStore('plan_entities').put(record);
          transaction.oncomplete = function () { done(record); };
          transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
        }, fail);
      }, fail);
    });
  },

  approve: function (planId, version) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    var targetVersion = Number(version);
    if (!Number.isInteger(targetVersion) || targetVersion < 1) return Promise.reject(__aicsModelFail('invalid_plan_version'));
    return __aicsModelRun(['artifacts', 'plan_entities', 'plan_entity_approvals'], 'readwrite', function (transaction, done, fail) {
      var recordId = __aicsPlanEntityRecordId(planId, targetVersion);
      __aicsModelGet(transaction, 'plan_entities', recordId, function (record) {
        if (!record || record.ownerId !== ownerId) { fail(__aicsModelFail('plan_not_found')); return; }
        if (record.validation.status !== 'valid') { fail(__aicsModelFail('plan_approval_requires_full_validation')); return; }
        __aicsPlanEntityReadSources(transaction, ownerId, record.studioId, record.sourceReferences, function () {
          var now = new Date().toISOString();
          record.approval = { status: 'approved', approvedVersion: record.version, approvedAt: now };
          record.status = 'approved';
          record.updatedAt = now;
          transaction.objectStore('plan_entities').put(record);
          transaction.objectStore('plan_entity_approvals').put({
            id: __aicsModelId('pa'),
            ownerId: ownerId,
            planId: record.id,
            version: record.version,
            action: 'approve',
            at: now
          });
          transaction.oncomplete = function () { done(record); };
          transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
        }, fail);
      }, fail);
    });
  },

  addVersion: function (planId, payload, sourceReferences) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    if (!__aicsPlanEntityIsObject(payload)) return Promise.reject(__aicsModelFail('payload_must_be_object'));
    return Promise.reject(__aicsModelFail('plan_schema_not_ready'));
    return __aicsModelRun(['artifacts', 'plan_entities'], 'readwrite', function (transaction, done, fail) {
      var request = transaction.objectStore('plan_entities').getAll();
      request.onsuccess = function () {
        var rows = (request.result || []).filter(function (row) {
          return row.ownerId === ownerId && row.id === String(planId);
        });
        rows.sort(function (a, b) { return b.version - a.version; });
        var latest = rows[0];
        if (!latest) { fail(__aicsModelFail('plan_not_found')); return; }
        __aicsPlanEntityReadSources(transaction, ownerId, latest.studioId, latest.sourceReferences, function (sources) {
          var now = new Date().toISOString();
          var record = {
            recordId: __aicsPlanEntityRecordId(latest.id, latest.version + 1),
            id: latest.id,
            ownerId: ownerId,
            contractVersion: latest.contractVersion,
            planType: latest.planType,
            studioId: latest.studioId,
            schemaVersion: latest.schemaVersion,
            version: latest.version + 1,
            sourceReferences: sources,
            payload: payload,
            validation: { status: 'pending', errors: [] },
            approval: { status: 'pending', approvedVersion: null, approvedAt: null },
            status: 'draft',
            createdAt: now,
            updatedAt: now
          };
          var errors = __aicsPlanEntityValidateRecord(record);
          if (errors.length) { fail(__aicsModelFail('invalid_plan_entity')); return; }
          var put = transaction.objectStore('plan_entities').add(record);
          put.onerror = function () { fail(__aicsModelFail('indexeddb_write_failed', put.error)); };
          transaction.oncomplete = function () { done(record); };
          transaction.onerror = function () { fail(__aicsModelFail('indexeddb_transaction_failed', transaction.error)); };
        }, fail);
      };
      request.onerror = function () { fail(__aicsModelFail('indexeddb_read_failed', request.error)); };
    });
  },

  approvals: function (planId) {
    var ownerId;
    try { ownerId = __aicsModelOwner(); } catch (error) { return Promise.reject(error); }
    return __aicsModelRun(['plan_entity_approvals'], 'readonly', function (transaction, done, fail) {
      var request = transaction.objectStore('plan_entity_approvals').getAll();
      request.onsuccess = function () {
        done((request.result || []).filter(function (row) {
          return row.ownerId === ownerId && row.planId === String(planId);
        }).sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); }));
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
