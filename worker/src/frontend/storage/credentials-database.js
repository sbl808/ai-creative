const SCRIPT = String.raw`function __aicsCredentialsDbOpen() {
  return new Promise(function (resolve, reject) {
    if (window.__aicsCredentialsDb) return resolve(window.__aicsCredentialsDb);
    if (!window.indexedDB) {
      reject(__aicsStorageError('no_indexeddb'));
      return;
    }
    var request;
    try {
      request = window.indexedDB.open('aics_credentials_v1', 2);
    } catch (error) {
      reject(__aicsStorageError('credentials_indexeddb_open_failed', error));
      return;
    }
    request.onupgradeneeded = function (event) {
      try {
        var db = request.result;
        if (event.oldVersion < 1 && !db.objectStoreNames.contains('provider_keys')) {
          var initialStore = db.createObjectStore('provider_keys', {
            keyPath: ['accountId', 'provider', 'keyId']
          });
          initialStore.createIndex('accountProvider', ['accountId', 'provider'], { unique: false });
          initialStore.createIndex('accountId', 'accountId', { unique: false });
          return;
        }
        if (event.oldVersion < 2 && db.objectStoreNames.contains('provider_keys')) {
          // Preserve v1 ciphertext byte-for-byte. Its authenticated data does not include keyId.
          var legacyStore = request.transaction.objectStore('provider_keys');
          var readAll = legacyStore.getAll();
          readAll.onsuccess = function () {
            try {
              var legacyRecords = readAll.result || [];
              db.deleteObjectStore('provider_keys');
              var upgradedStore = db.createObjectStore('provider_keys', {
                keyPath: ['accountId', 'provider', 'keyId']
              });
              upgradedStore.createIndex('accountProvider', ['accountId', 'provider'], { unique: false });
              upgradedStore.createIndex('accountId', 'accountId', { unique: false });
              legacyRecords.forEach(function (record) {
                record.keyId = 'default';
                upgradedStore.put(record);
              });
            } catch (migrationError) {
              try { request.transaction.abort(); } catch (abortError) {}
              reject(__aicsStorageError('credentials_indexeddb_migration_failed', migrationError));
            }
          };
          readAll.onerror = function () {
            try { request.transaction.abort(); } catch (abortError) {}
            reject(__aicsStorageError('credentials_indexeddb_migration_failed', readAll.error));
          };
        }
      } catch (error) {
        try { request.transaction.abort(); } catch (abortError) {}
        reject(__aicsStorageError('credentials_indexeddb_migration_failed', error));
      }
    };
    request.onsuccess = function () {
      var db = request.result;
      db.onversionchange = function () {
        try { db.close(); } catch (error) {}
        if (window.__aicsCredentialsDb === db) window.__aicsCredentialsDb = null;
      };
      window.__aicsCredentialsDb = db;
      resolve(db);
    };
    request.onerror = function () {
      reject(__aicsStorageError('credentials_indexeddb_open_failed', request.error));
    };
    request.onblocked = function () {
      reject(__aicsStorageError('credentials_indexeddb_open_blocked'));
    };
  });
}`;

export function credentialsDatabaseScript() {
  return SCRIPT;
}
