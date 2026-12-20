// Phase B Task 8.3.6.2 — runtime checks for artifact version approval isolation.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { modelsStorageScript } from '../worker/src/frontend/storage/models.js';
import './plan-entity-contract-test.mjs';

class FakeRequest {
  constructor() {
    this.result = undefined;
    this.error = null;
    this.onsuccess = null;
    this.onerror = null;
  }
}

class FakeObjectStore {
  constructor(transaction, store) {
    this.transaction = transaction;
    this.store = store;
  }

  add(value) {
    return this._write(value, true);
  }

  put(value) {
    return this._write(value, false);
  }

  _write(value, onlyIfMissing) {
    const request = new FakeRequest();
    this.transaction._queue(request, () => {
      const key = value[this.store.keyPath];
      if (onlyIfMissing && this.store.records.has(key)) {
        request.error = new Error('ConstraintError');
        if (request.onerror) request.onerror();
        return;
      }
      this.store.records.set(key, clone(value));
      request.result = key;
    });
    return request;
  }

  get(key) {
    const request = new FakeRequest();
    this.transaction._queue(request, () => {
      request.result = clone(this.store.records.get(key) || null);
    });
    return request;
  }

  getAll(range) {
    const request = new FakeRequest();
    this.transaction._queue(request, () => {
      const values = [...this.store.records.values()];
      request.result = range && range.only
        ? values.filter((value) => matchesIndex(this.store, range.only, value)).map(clone)
        : values.map(clone);
    });
    return request;
  }

  index(name) {
    const index = this.store.indexes.get(name);
    assert.ok(index, 'missing IndexedDB index ' + name);
    return {
      getAll: (range) => {
        const request = new FakeRequest();
        this.transaction._queue(request, () => {
          // This isolated test database contains only the artifact under test.
          // Keep the fake index focused on record retrieval, not IndexedDB key encoding.
          request.result = [...this.store.records.values()].map(clone);
        });
        return request;
      },
    };
  }
}

class FakeTransaction {
  constructor(db, storeNames) {
    this.db = db;
    this.storeNames = storeNames;
    this.pending = 0;
    this.completed = false;
    this.oncomplete = null;
    this.onerror = null;
    this.onabort = null;
  }

  objectStore(name) {
    assert.ok(this.storeNames.includes(name), 'store not in transaction: ' + name);
    return new FakeObjectStore(this, this.db.stores.get(name));
  }

  _queue(request, operation) {
    this.pending += 1;
    queueMicrotask(() => {
      try {
        operation();
        if (request.onsuccess) request.onsuccess();
      } catch (error) {
        request.error = error;
        if (request.onerror) request.onerror();
        if (this.onerror) this.onerror();
      } finally {
        this.pending -= 1;
        this._completeIfReady();
      }
    });
  }

  _completeIfReady() {
    if (this.pending !== 0 || this.completed) return;
    queueMicrotask(() => {
      if (this.pending !== 0 || this.completed) return;
      this.completed = true;
      if (this.oncomplete) this.oncomplete();
    });
  }

  abort() {
    this.completed = true;
    if (this.onabort) this.onabort();
  }
}

class FakeDatabase {
  constructor() {
    this.stores = new Map();
    this.objectStoreNames = { contains: (name) => this.stores.has(name) };
  }

  createObjectStore(name, options) {
    const store = { keyPath: options.keyPath, records: new Map(), indexes: new Map() };
    this.stores.set(name, store);
    return {
      createIndex: (indexName, keyPath) => {
        store.indexes.set(indexName, { keyPath });
      },
    };
  }

  transaction(storeNames) {
    return new FakeTransaction(this, Array.isArray(storeNames) ? storeNames : [storeNames]);
  }
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function matchesKey(keyPath, expected, value) {
  if (!expected) return true;
  if (Array.isArray(keyPath)) {
    return Array.isArray(expected) && keyPath.length === expected.length &&
      keyPath.every((key, index) => String(value[key]) === String(expected[index]));
  }
  return String(value[keyPath]) === String(expected);
}

function matchesIndex(store, expected, value) {
  for (const index of store.indexes.values()) {
    if (matchesKey(index.keyPath, expected, value)) return true;
  }
  return false;
}

function createIndexedDb() {
  const databases = new Map();
  return {
    open(name) {
      const request = new FakeRequest();
      queueMicrotask(() => {
        let db = databases.get(name);
        const isNew = !db;
        if (!db) {
          db = new FakeDatabase();
          databases.set(name, db);
        }
        request.result = db;
        if (isNew && request.onupgradeneeded) request.onupgradeneeded();
        if (request.onsuccess) request.onsuccess();
      });
      return request;
    },
  };
}

let activeOwner = 'test-owner';
const context = {
  window: {},
  indexedDB: createIndexedDb(),
  IDBKeyRange: {
    only: (value) => ({ only: value }),
    bound: (lower, upper) => ({ lower, upper }),
  },
  __aicsRequireUserId: () => activeOwner,
  __aicsStorageError: (code, cause) => {
    const error = new Error(code);
    error.code = code;
    if (cause) error.cause = cause;
    return error;
  },
  console,
  queueMicrotask,
};
vm.runInNewContext(modelsStorageScript(), context);

const artifacts = context.window.AICS_ARTIFACTS;
const firstPayload = { text: 'Version 1 approved content' };
const secondPayload = { text: 'Version 2 edited content' };
const firstHash = 'a'.repeat(64);
const secondHash = 'b'.repeat(64);

const first = await artifacts.create({
  studioId: 'story',
  modelId: 'M1',
  contentHash: firstHash,
  payload: firstPayload,
});
await artifacts.approve(first.id);

const firstBefore = await artifacts.get(first.id);
const second = await artifacts.addVersion(first.artifactId, {
  contentHash: secondHash,
  payload: secondPayload,
});
const firstAfter = await artifacts.get(first.id);
const secondBeforeApproval = await artifacts.get(second.id);

assert.equal(JSON.stringify(firstAfter.payload), JSON.stringify(firstBefore.payload));
assert.equal(firstAfter.contentHash, firstBefore.contentHash);
assert.equal(second.version, 2);
assert.equal(secondBeforeApproval.status, 'generated');
assert.equal(secondBeforeApproval.approvedVersion, null);
assert.equal(secondBeforeApproval.approvedHash, null);
assert.equal(firstAfter.status, 'approved');
assert.equal(firstAfter.approvedVersion, 1);
assert.equal(firstAfter.approvedHash, firstHash);

const approvedSecond = await artifacts.approve(second.id);
assert.equal(approvedSecond.status, 'approved');
assert.equal(approvedSecond.approvedVersion, 2);
assert.equal(approvedSecond.approvedHash, secondHash);
assert.equal(JSON.stringify(approvedSecond.payload), JSON.stringify(secondPayload));
assert.equal(approvedSecond.contentHash, secondHash);

const beforeLifecycleChanges = await artifacts.get(second.id);
await artifacts.markStale(second.id);
const staleSecond = await artifacts.get(second.id);
assert.equal(staleSecond.status, 'stale');
assert.equal(JSON.stringify(staleSecond.payload), JSON.stringify(beforeLifecycleChanges.payload));
assert.equal(staleSecond.contentHash, beforeLifecycleChanges.contentHash);

await artifacts.revoke(second.id, 'runtime test');
const revokedSecond = await artifacts.get(second.id);
assert.equal(revokedSecond.status, 'revoked');
assert.equal(JSON.stringify(revokedSecond.payload), JSON.stringify(beforeLifecycleChanges.payload));
assert.equal(revokedSecond.contentHash, beforeLifecycleChanges.contentHash);

console.log('Model storage boundary runtime tests: PASS');

const planArtifacts = context.window.AICS_ARTIFACTS;
const planEntities = context.window.AICS_PLAN_ENTITIES;
const model2 = await planArtifacts.create({
  studioId: 'story',
  modelId: 'M2',
  contentHash: 'c'.repeat(64),
  payload: { approvedModel2: true },
});
await planArtifacts.approve(model2.id);
const plan = await planEntities.create({
  planType: 'video',
  studioId: 'story',
  schemaVersion: 1,
  sourceReferences: [{ artifactId: model2.artifactId, version: 1 }],
  payload: { scenes: [{ id: 'scene_1' }] },
});
assert.equal(plan.id.startsWith('plan_'), true);
assert.equal(plan.version, 1);
assert.equal(plan.sourceReferences[0].modelId, 'M2');
assert.equal(plan.sourceReferences[0].version, 1);
assert.equal(plan.sourceReferences[0].contentHash, 'c'.repeat(64));
assert.equal(plan.status, 'draft');
assert.equal(plan.approval.status, 'pending');

const validatedPlan = await planEntities.validate(plan.id, 1);
assert.equal(validatedPlan.validation.status, 'base_valid');
assert.equal(validatedPlan.status, 'base_validated');
assert.equal(Array.from(validatedPlan.validation.blockers).join(','), 'plan_payload_schema_open,source_mapping_open');
await assert.rejects(() => planEntities.approve(plan.id, 1), /plan_approval_requires_full_validation/);
assert.equal((await planEntities.get(plan.id, 1)).approval.status, 'pending');
assert.equal((await planEntities.approvals(plan.id)).length, 0);

const planV2 = await planEntities.addVersion(plan.id, { scenes: [{ id: 'scene_1', title: 'Revised' }] });
assert.equal(planV2.version, 2);
assert.equal(planV2.status, 'draft');
assert.equal(planV2.validation.status, 'pending');
assert.equal(planV2.approval.status, 'pending');
assert.equal((await planEntities.get(plan.id)).version, 2);
assert.equal((await planEntities.get(plan.id, 1)).approval.status, 'pending');
assert.equal((await planEntities.get(plan.id, 2)).approval.status, 'pending');

const unapprovedModel2 = await planArtifacts.create({
  studioId: 'story',
  modelId: 'M2',
  contentHash: 'd'.repeat(64),
  payload: { pendingModel2: true },
});
await assert.rejects(() => planEntities.create({
  planType: 'video',
  studioId: 'story',
  schemaVersion: 1,
  sourceReferences: [{ artifactId: unapprovedModel2.artifactId, version: 1 }],
  payload: { scenes: [] },
}), /plan_source_not_approved/);
await assert.rejects(() => planEntities.create({
  planType: 'video',
  studioId: 'image',
  schemaVersion: 1,
  sourceReferences: [{ artifactId: model2.artifactId, version: 1 }],
  payload: {},
}), /invalid_plan_type_studio_pair/);

console.log('Independent Plan Entity IndexedDB lifecycle tests: PASS');

activeOwner = 'different-owner';
assert.equal(await planEntities.get(plan.id), null);
assert.equal((await planEntities.list()).length, 0);
assert.equal((await planEntities.approvals(plan.id)).length, 0);
activeOwner = 'test-owner';
assert.equal((await planEntities.get(plan.id)).version, 2);

console.log('Independent Plan Entity owner isolation tests: PASS');
