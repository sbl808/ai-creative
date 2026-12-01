import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../worker/src/frontend/creations.js', import.meta.url), 'utf8');
const renderStart = source.indexOf('function decodeBase64Payload');
const renderEnd = source.indexOf('function fmtDate', renderStart);
assert.notEqual(renderStart, -1, 'safe media helpers and renderer must exist');
assert.notEqual(renderEnd, -1, 'renderer block must end before date helper');
const renderer = source.slice(renderStart, renderEnd);

assert.match(renderer, /createElement\(/, 'cards must be built with DOM elements');
assert.match(renderer, /textContent\s*=/, 'untrusted text must be assigned as text');
assert.match(renderer, /replaceChildren\(/, 'old card nodes must be removed without HTML parsing');
assert.match(renderer, /image\/png/, 'image rendering must use the PNG-only allowlist');
assert.match(renderer, /isPngPayload/, 'PNG signature must be checked before display');
assert.match(renderer, /audio\/wav/, 'audio preview must be restricted to the existing WAV output contract');
assert.match(renderer, /isWavPayload/, 'WAV signature must be checked before playback');
assert.doesNotMatch(renderer, /\.innerHTML\s*=|insertAdjacentHTML|outerHTML/, 'renderer must not parse untrusted HTML');

const dynamicHtml = source.match(/card\.innerHTML|container\.innerHTML|escapeHtml\(/);
assert.equal(dynamicHtml, null, 'dynamic creation rendering must not use HTML-string interpolation');
assert.match(source, /loadingState'\)\.textContent/, 'storage errors must be rendered as text');
assert.match(source, /loginMain\.replaceChildren\(loginBox\)/, 'login state must be rendered with DOM nodes');

console.log('Creations safe rendering contract: PASS');
