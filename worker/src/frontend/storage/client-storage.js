import { databaseScript } from './database.js';
import { storageOwnerScript } from './storage-owner.js';
import { storageErrorsScript } from './storage-errors.js';
import { credentialsDatabaseScript } from './credentials-database.js';
import { apiKeysRepositoryScript } from './repositories/api-keys.js';
import { byokRuntimeScript } from './byok-runtime.js';
import { projectsRepositoryScript } from './repositories/projects.js';
import { sessionsRepositoryScript } from './repositories/sessions.js';
import { draftsRepositoryScript } from './repositories/drafts.js';
import { studioDraftsAdapterScript } from './studio-drafts.js';
import { sessionResultsRepositoryScript } from './repositories/session-results.js';
import { handoffsRepositoryScript } from './repositories/handoffs.js';
import { ideasRepositoryScript } from './repositories/ideas.js';
import { historyRepositoryScript } from './repositories/history.js';
import { mediaAssetsRepositoryScript } from './repositories/media-assets.js';
import { userSettingsRepositoryScript } from './repositories/user-settings.js';
import { appPreferencesRepositoryScript } from './repositories/app-preferences.js';
import { modelsStorageScript } from './models.js';
import { modelClientScript } from '../models/client.js';
import { backupExportScript } from './backup/export.js';
import { backupValidationScript } from './backup/validate.js';
import { backupImportScript } from './backup/import.js';
import { backupRestoreScript } from './backup/restore.js';
import { storageStatusScript } from './persistence/status.js';
import { storagePersistScript } from './persistence/persist.js';

const CREATIONS_SCRIPT = String.raw`function __aicsGenId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }
window.AICS_CREATIONS = {
  save: function (rec) {
    var uid;
    try { uid = __aicsRequireUserId(); } catch (e) { return Promise.reject(e); }
    rec = rec || {};
    var now = new Date().toISOString();
    var item = {
      id: rec.id || __aicsGenId(),
      user_id: uid,
      studio: rec.studio || 'UNKNOWN',
      type: String(rec.type || '1'),
      title: rec.title || 'Untitled',
      original_prompt: rec.original_prompt || '',
      ai_output: rec.ai_output || '',
      media_type: rec.media_type || '',
      media_mime: rec.media_mime || '',
      media_data: rec.media_data || '',
      is_favorite: rec.is_favorite ? 1 : 0,
      created_at: rec.created_at || now,
      updated_at: now
    };
    return __aicsDbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction('creations', 'readwrite');
        var s = t.objectStore('creations');
        var settled = false;
        function fail(error) {
          if (settled) return;
          settled = true;
          try { t.abort(); } catch (e) {}
          reject(error);
        }
        var req = s.get(item.id);
        req.onsuccess = function () {
          var existing = req.result;
          if (existing && String(existing.user_id || '') !== uid) { fail(new Error('forbidden')); return; }
          if (existing && !rec.created_at) item.created_at = existing.created_at || item.created_at;
          try { s.put(item); } catch (e) { fail(e); }
        };
        req.onerror = function () { fail(req.error || new Error('indexeddb_read_failed')); };
        t.oncomplete = function () { if (!settled) { settled = true; resolve(item); } };
        t.onerror = function () { if (!settled) { settled = true; reject(t.error || new Error('indexeddb_transaction_failed')); } };
        t.onabort = function () { if (!settled) { settled = true; reject(t.error || new Error('indexeddb_transaction_aborted')); } };
      });
    });
  },
  list: function () {
    var uid = __aicsUserId();
    if (!uid) return Promise.resolve([]);
    return __aicsDbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction('creations', 'readonly');
        var req = t.objectStore('creations').index('user_id').getAll(String(uid));
        req.onsuccess = function () {
          var items = req.result || [];
          items.sort(function (a, b) { return ((b.created_at || '') > (a.created_at || '')) ? 1 : (((b.created_at || '') < (a.created_at || '')) ? -1 : 0); });
          resolve(items);
        };
        req.onerror = function () { reject(req.error || new Error('indexeddb_read_failed')); };
      });
    });
  },
  remove: function (id) {
    return __aicsOwnedMutation(id, function (s) { s.delete(id); return true; });
  },
  toggleFav: function (id) {
    return __aicsOwnedMutation(id, function (s, record) {
      record.is_favorite = record.is_favorite ? 0 : 1;
      record.updated_at = new Date().toISOString();
      s.put(record);
      return { favorite: record.is_favorite === 1 };
    });
  }
};
`;

// Phase 9 — cookie-first session bridge (additive, behaviour-preserving for now).
// It only records session state and guarantees same-origin cookies on fetch; it never
// removes the existing localStorage token path, so login/logout keep working.
const SESSION_COOKIE_SCRIPT = String.raw`(function () {
  if (window.AICS_SESSION_COOKIE) return;
  window.AICS_SESSION_COOKIE = {
    name: 'aics_session',
    hasCookie: function () {
      try { return document.cookie.split(';').some(function (p) { return p.trim().indexOf('aics_session=') === 0; }); } catch (e) { return false; }
    },
    hint: function () {
      try { return localStorage.getItem('aics_session_hint') || ''; } catch (e) { return ''; }
    },
    remember: function (expiresAt) {
      try { localStorage.setItem('aics_session_hint', String(expiresAt || '')); } catch (e) {}
    },
    clear: function () {
      try { localStorage.removeItem('aics_session_hint'); } catch (e) {}
    }
  };
  var originalFetch = window.fetch && window.fetch.bind(window);
  if (!originalFetch || originalFetch.__aicsCookieFirst) return;
  var wrapped = function (url, init) {
    var next = Object.assign({}, init || {});
    if (!next.credentials) next.credentials = 'same-origin';
    return originalFetch(url, next);
  };
  wrapped.__aicsCookieFirst = true;
  window.fetch = wrapped;
})();`;

export function clientStorageScript() {
  return [
    databaseScript(),
    storageErrorsScript(),
    credentialsDatabaseScript(),
    apiKeysRepositoryScript(),
    byokRuntimeScript(),
    storageOwnerScript(),
    CREATIONS_SCRIPT,
    projectsRepositoryScript(),
    sessionsRepositoryScript(),
    draftsRepositoryScript(),
    studioDraftsAdapterScript(),
    sessionResultsRepositoryScript(),
    handoffsRepositoryScript(),
    ideasRepositoryScript(),
    historyRepositoryScript(),
    mediaAssetsRepositoryScript(),
    userSettingsRepositoryScript(),
    appPreferencesRepositoryScript(),
    modelsStorageScript(),
    modelClientScript(),
    backupExportScript(),
    backupValidationScript(),
    backupImportScript(),
    backupRestoreScript(),
    storageStatusScript(),
    storagePersistScript(),
    SESSION_COOKIE_SCRIPT
  ].join('\n');
}
