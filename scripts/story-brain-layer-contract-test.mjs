#!/usr/bin/env node
import assert from 'node:assert/strict';
import { BRAIN_LAYER_ORDER, buildBrainPrompt } from '../worker/src/core/cmsBrain.js';

const expected = [
  '00_GATEKEEPER',
  '01_CORE',
  '02_MEMORY',
  '03_KNOWLEDGE',
  '04_WORKFLOW',
  '05_TEMPLATE',
  '06_PROMPT_GEN',
  '07_QUALITY_CHECK',
  '08_FEEDBACK_LOOP',
  '09_SAFETY_GUARD',
  '10_FINAL_OUTPUT',
  '11_POST_NOTE',
];

assert.deepEqual(BRAIN_LAYER_ORDER, expected, 'Canonical Brain layer IDs and order must remain stable');

const config = Object.fromEntries([...expected].reverse().map((layer) => [layer, layer]));
const prompt = buildBrainPrompt(config);
const positions = expected.map((layer) => prompt.indexOf(layer + ':\n' + layer));
assert.ok(
  positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1])),
  'Prompt sections must follow the canonical 12-layer order',
);

console.log('Story Brain canonical 12-layer contract: PASS');
