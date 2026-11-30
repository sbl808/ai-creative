import assert from 'node:assert/strict';
import { DEFAULT_ICON, ICON_NAMES, hasIcon, renderIcon } from '../worker/src/frontend/components/icons.js';
import { shellIcon } from '../worker/src/frontend/shared.js';

assert.deepEqual(ICON_NAMES, [
  'home', 'history', 'book', 'pen', 'clapperboard', 'image', 'mic', 'shoppingBag',
  'folder', 'star', 'settings', 'key', 'shield', 'send', 'message', 'logOut', 'sparkles', 'menu',
]);
assert.equal(hasIcon('menu'), true);
assert.equal(hasIcon('shoppingBag'), true);
assert.equal(hasIcon('not-registered'), false);
assert.equal(hasIcon('__proto__'), false);
assert.equal(hasIcon('constructor'), false);

const menu = renderIcon('menu');
assert.match(menu, /^<svg class="lucide-icon"/);
assert.match(menu, /<path d="M4 6h16"\/>/);
assert.equal(renderIcon('unknown'), renderIcon(DEFAULT_ICON));
assert.equal(renderIcon('<svg onload="alert(1)">'), renderIcon(DEFAULT_ICON));
assert.equal(renderIcon('__proto__'), renderIcon(DEFAULT_ICON));
assert.equal(shellIcon('menu'), renderIcon('menu'));
assert.equal(shellIcon('unknown'), renderIcon(DEFAULT_ICON));
assert.doesNotMatch(renderIcon('menu'), /onload=|<script/i);

console.log('icon-registry-test: all checks passed');
