import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { logAdminAction, listAdminLogs } from '../worker/src/core/adminLogs.js';

const calls = [];
const env = { DB: { batch: async (statements) => ({ success: true }), prepare(sql) { const call = { sql, values: [] }; calls.push(call); return {
  run: async () => ({ success: true }),
  bind(...values) { call.values = values; return {
    run: async () => ({ success: true }),
    all: async () => ({ results: [{ action_code: 'cms_create', result_code: 'success', created_at: '2026-11-19 00:00:00' }] }),
  }; },
}; } } };

await logAdminAction(env, 'cms_create');
assert.equal(calls.length, 2);
assert.match(calls[0].sql, /INSERT INTO admin_logs \(action_code, result_code, created_at\)/);
assert.deepEqual(calls[0].values, ['cms_create', 'success']);
assert.doesNotMatch(calls[0].sql, /admin_email|user_id|detail|payload|content/i);
assert.match(calls[1].sql, /DELETE FROM admin_logs WHERE created_at < datetime\('now', '-90 days'\)/);

await logAdminAction(env, 'cms_create', 'arbitrary-payload');
assert.equal(calls.length, 2, 'unknown result codes must not be persisted');
await logAdminAction(env, 'user@example.com');
assert.equal(calls.length, 2, 'unknown action codes must not be persisted');

const items = await listAdminLogs(env, 100);
assert.equal(calls.length, 4);
assert.match(calls[2].sql, /DELETE FROM admin_logs WHERE created_at < datetime\('now', '-90 days'\)/);
assert.match(calls[3].sql, /SELECT action_code, result_code, created_at FROM admin_logs/);
assert.doesNotMatch(calls[3].sql, /admin_email|user_id|detail|payload|content/i);
assert.deepEqual(items[0], { action_code: 'cms_create', result_code: 'success', created_at: '2026-11-19 00:00:00' });

const api = readFileSync(new URL('../worker/src/admin/api.js', import.meta.url), 'utf8');
const helper = readFileSync(new URL('../worker/src/admin/task-api-utils.js', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../worker/src/admin/ui.js', import.meta.url), 'utf8');
const schema = readFileSync(new URL('../worker/migrations-platform/0008_admin_logs.sql', import.meta.url), 'utf8');
assert.doesNotMatch(api, /logAdminAction\(env,\s*user\.email/);
assert.doesNotMatch(helper, /JSON\.stringify\(metadata|user\s*&&\s*user\.email/);
assert.match(helper, /logAdminAction\(env, action\)/);
assert.match(ui, /r\.action_code/);
assert.match(ui, /r\.result_code/);
assert.doesNotMatch(ui, /r\.admin_email|r\.detail/);
assert.match(schema, /action_code TEXT NOT NULL/);
assert.match(schema, /result_code TEXT NOT NULL/);
const schemaColumns = schema.split('CREATE TABLE IF NOT EXISTS admin_logs (')[1].split(');')[0];
assert.doesNotMatch(schemaColumns, /admin_email|user_id|detail|payload|content/i);

assert.match(api, /isSafeMethod\(method\)/, 'Admin API must apply a central safe-method CSRF boundary');


// Deterministic retention-boundary contract: model D1's documented
// "created_at < datetime('now', '-90 days')" comparison at a fixed UTC time.
// This checks the service's SQL contract and the strict boundary semantics;
// it is not a substitute for a deployed Cloudflare D1 integration test.
const fixedNow = '2026-12-14 12:00:00';
const fixedNowMs = Date.parse('2026-12-14T12:00:00Z');
const dayMs = 24 * 60 * 60 * 1000;
const stampDaysAgo = (days) => new Date(fixedNowMs - days * dayMs)
  .toISOString().replace('T', ' ').slice(0, 19);
const boundaryRows = [
  { id: 1, action_code: 'cms_create', result_code: 'success', created_at: stampDaysAgo(89) },
  { id: 2, action_code: 'cms_update', result_code: 'success', created_at: stampDaysAgo(90) },
  { id: 3, action_code: 'cms_delete', result_code: 'success', created_at: stampDaysAgo(91) },
];
const boundaryDb = {
  prepare(sql) {
    return {
      bind(...values) {
        return { all: async () => ({ results: boundaryRows
          .filter((row) => row.action_code === values[0])
          .sort((a, b) => b.id - a.id)
          .slice(0, values[1]) }) };
      },
      run: async () => {
        assert.equal(sql, "DELETE FROM admin_logs WHERE created_at < datetime('now', '-90 days')");
        const cutoff = fixedNowMs - (90 * dayMs);
        for (let i = boundaryRows.length - 1; i >= 0; i -= 1) {
          if (Date.parse(boundaryRows[i].created_at.replace(' ', 'T') + 'Z') < cutoff) {
            boundaryRows.splice(i, 1);
          }
        }
        return { success: true };
      },
    };
  },
};
const boundaryItems = await listAdminLogs({ DB: boundaryDb }, 200);
assert.deepEqual(boundaryItems.map((row) => row.id), [2, 1],
  '89-day and exactly-90-day rows remain; 91-day row is pruned');
assert.equal(boundaryRows.some((row) => row.id === 3), false,
  '91-day row must be removed');
assert.equal(boundaryRows.some((row) => row.id === 2), true,
  'exactly-90-day row is retained by the strict less-than cutoff');
assert.equal(boundaryRows.some((row) => row.id === 1), true,
  '89-day row is retained');
assert.match(readFileSync(new URL('../worker/src/core/adminLogs.js', import.meta.url), 'utf8'),
  /const RETENTION_DAYS = 90;/);

console.log('Admin Logs privacy and 89/90/91-day retention contract: PASS');
