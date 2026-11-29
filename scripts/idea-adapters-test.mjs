// T3 — Studio draft adapters reproduce the legacy draft shapes byte for byte.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  getIdeaDraftAdapter,
  listIdeaDraftAdapterIds,
} from '../worker/src/frontend/ideas/adapters/index.js';

const snapshot = JSON.parse(
  readFileSync(new URL('./fixtures/idea-drafts.snapshot.json', import.meta.url), 'utf8'),
);

assert.deepEqual(
  listIdeaDraftAdapterIds(),
  ['content', 'short', 'image', 'voice', 'shop'],
);
assert.equal(getIdeaDraftAdapter('story'), null);
assert.equal(getIdeaDraftAdapter('subtitle'), null);
assert.equal(getIdeaDraftAdapter('CONTENT').id, 'content');

const now = '2026-01-01T00:00:00.000Z';
const payload = 'Idea: P\n\nConcept: C\n\nHook: H\n\nOutline: O';
const fullPayload = {
  kind: 'idea-workspace',
  schemaVersion: 1,
  category: 'content',
  fields: { audience: 'A' },
  idea: { title: 'T', concept: 'C', hook: 'H', outline: 'O', suggestedStudio: 'content' },
};

for (const studio of listIdeaDraftAdapterIds()) {
  const adapter = getIdeaDraftAdapter(studio);
  const built = adapter.build({ payload, fullPayload, now });
  assert.equal(
    JSON.stringify(built),
    JSON.stringify(snapshot[studio]),
    studio + ' draft shape must match the pre-refactor snapshot',
  );
  assert.deepEqual(adapter.legacyDraftKeys.length > 0, true);
}

console.log('Idea draft adapter tests passed.');
