#!/usr/bin/env node
/**
 * Responsive layout contract tests.
 *
 * These checks protect the shared Mobile / Tablet / Desktop CSS contracts.
 * They are source-level checks; actual device rendering and viewport overflow
 * still require browser/device verification.
 *
 * Run: node --experimental-default-type=module scripts/responsive-contract-test.mjs
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [designSystem, shared, modelShell] = await Promise.all([
  readFile(new URL('../worker/src/frontend/design-system.js', import.meta.url), 'utf8'),
  readFile(new URL('../worker/src/frontend/shared.js', import.meta.url), 'utf8'),
  readFile(new URL('../worker/src/frontend/models/model-shell.js', import.meta.url), 'utf8'),
]);

const checks = [
  [
    'Design system defines the shared 44px touch target',
    () => assert.match(designSystem, /--aics-ds-touch-target:\s*44px;/),
  ],
  [
    'Shared layout containers can shrink instead of forcing horizontal overflow',
    () => assert.match(
      designSystem,
      /\.aics-app,\s*\.aics-app \.layout,\s*\.aics-app \.main,\s*\.aics-app \.aics-main,\s*\.aics-app \.aics-work\s*\{\s*min-width:\s*0;/,
    ),
  ],
  [
    'Responsive media supports images, video, and canvas within their containers',
    () => assert.match(designSystem, /:where\(img, video, canvas\)\s*\{\s*max-width:\s*100%;/),
  ],
  [
    'Shared shell documents the Mobile / Tablet / Desktop breakpoint contract',
    () => assert.match(
      shared,
      /Desktop ≥1200px\s*\/\s*Tablet 768–1199px[^\n]*Mobile ≤767px/,
    ),
  ],
  [
    'Shared shell defines the Tablet breakpoint without overlapping Mobile',
    () => assert.match(shared, /@media \(min-width:768px\) and \(max-width:1199px\)/),
  ],
  [
    'Shared shell defines the Mobile breakpoint at 767px and below',
    () => assert.match(shared, /@media \(max-width:767px\)/),
  ],
  [
    'Shared shell prevents page-level horizontal scrolling',
    () => assert.match(shared, /body\{overflow-x:hidden;\}/),
  ],
  [
    'Mobile shared layout switches to a stacked page layout',
    () => assert.match(shared, /\.aics-app \.layout\{display:block;min-height:calc\(100vh - 57px\);\}/),
  ],
  [
    'Shared navigation links keep a minimum 44px touch target',
    () => assert.match(shared, /\.aics-app \.nav-item\{[^\n]*min-height:var\(--aics-ds-touch-target,44px\)/),
  ],
  [
    'Shared sidebar actions keep a minimum 44px touch target',
    () => assert.match(shared, /\.aics-app \.side-btn\{[^\n]*min-height:var\(--aics-ds-touch-target,44px\)/),
  ],
  [
    'Mobile menu controls have a 44px by 44px target',
    () => assert.match(shared, /\.aics-menu-btn,\.hamburger,\.menu-btn\{[^\n]*width:44px;height:44px/),
  ],
  [
    'Studio action buttons preserve the 44px minimum target',
    () => assert.match(shared, /\.aics-work \.btn,\.aics-work button:not\(\.aics-step-btn\):not\(\.aics-advanced-toggle\)\{min-height:44px/),
  ],
  [
    'Model navigation can scroll horizontally on narrow screens without forcing page overflow',
    () => assert.match(modelShell, /\.aics-model-nav\{[^\n]*overflow-x:auto;overscroll-behavior-x:contain/),
  ],
  [
    'Model navigation tabs keep a minimum 44px touch target',
    () => assert.match(modelShell, /\.aics-model-tab\{[^\n]*min-height:44px/),
  ],
  [
    'Model action buttons keep a minimum 44px touch target',
    () => assert.match(modelShell, /\.aics-model-btn\{[^\n]*min-height:44px/),
  ],
  [
    'Model inputs keep a minimum 44px control height',
    () => assert.match(modelShell, /\.aics-input,\.aics-select,\.aics-textarea\{[^\n]*min-height:44px/),
  ],
  [
    'Model shell has a Tablet-specific layout range',
    () => assert.match(modelShell, /@media \(min-width:768px\) and \(max-width:1199px\)/),
  ],
  [
    'Model shell has a separate Desktop layout range',
    () => assert.match(modelShell, /@media \(min-width:1200px\)/),
  ],
  [
    'Model shell retains a narrow-phone adjustment',
    () => assert.match(modelShell, /@media \(max-width:390px\)/),
  ],
  [
    'Model command bar wraps actions instead of requiring a fixed horizontal row',
    () => assert.match(modelShell, /\.aics-command-bar\{[^\n]*flex-wrap:wrap/),
  ],
];

let passed = 0;
const failures = [];

for (const [name, run] of checks) {
  try {
    run();
    passed += 1;
    console.log('✓ ' + name);
  } catch (error) {
    failures.push({ name, message: error.message });
    console.error('✗ ' + name);
  }
}

console.log('\n=== RESPONSIVE CONTRACT RESULT: ' + passed + '/' + checks.length + ' passed ===');

if (failures.length) {
  for (const failure of failures) {
    console.error('- ' + failure.name + ': ' + failure.message);
  }
  process.exit(1);
}
