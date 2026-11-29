// T5 — Idea Workspace is reachable from Home (featured card) and from the
// sidebar (nav entry), without becoming an eighth Studio card.
import assert from 'node:assert/strict';
import { APP_HTML } from '../worker/src/frontend/home.js';
import { ideaEntryScript, ideaEntryCardHtml, ideaEntryStyle } from '../worker/src/frontend/ideas/entry.js';

const card = ideaEntryCardHtml();
assert.ok(card.includes('href="/app/ideas"'), 'card must link to the Idea Workspace route');
assert.ok(card.includes('data-ideas-entry="true"'));

assert.ok(APP_HTML.includes(card), 'home must render the Idea entry card');
assert.ok(APP_HTML.includes(ideaEntryStyle()), 'home must ship the entry card style');
assert.ok(APP_HTML.includes(ideaEntryScript()), 'home must ship the sidebar nav injector');

const script = ideaEntryScript();
assert.ok(script.includes('data-ideas-nav'), 'nav item must be idempotent');
assert.ok(script.includes('/app/ideas'));

// The entry card sits above the Studio grid and is not a Studio card.
const cardAt = APP_HTML.indexOf('data-ideas-entry="true"');
const quickAt = APP_HTML.indexOf('data-i18n="dashboard.quickCreate.title"');
assert.ok(cardAt > -1 && quickAt > -1);
assert.ok(cardAt < quickAt, 'entry card must be above the quick-create grid');
assert.ok(!/class="studio-card[^"]*"[^>]*data-ideas-entry/.test(APP_HTML), 'entry must not masquerade as a Studio card');

// Sidebar injection runs on the home shell.
assert.ok(APP_HTML.indexOf('data-ideas-nav') > -1);

console.log('idea-entry-test: PASS');
