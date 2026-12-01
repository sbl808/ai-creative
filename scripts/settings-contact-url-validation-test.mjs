import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../worker/src/frontend/settings.js', import.meta.url), 'utf8');
const helperMatch = source.match(/function safeHttpsContactUrl\(value\)\s*\{[\s\S]*?\n\}/);

assert.ok(helperMatch, 'Settings defines the HTTPS contact URL validator');

const safeHttpsContactUrl = vm.runInNewContext('(' + helperMatch[0] + ')', { URL });

assert.equal(safeHttpsContactUrl('https://example.com/contact'), 'https://example.com/contact');
assert.equal(safeHttpsContactUrl('  https://t.me/example  '), 'https://t.me/example');
assert.equal(safeHttpsContactUrl('http://example.com'), '');
assert.equal(safeHttpsContactUrl('javascript:alert(1)'), '');
assert.equal(safeHttpsContactUrl('data:text/html,hello'), '');
assert.equal(safeHttpsContactUrl('//example.com/contact'), '');
assert.equal(safeHttpsContactUrl('https://'), '');
assert.equal(safeHttpsContactUrl('not a URL'), '');
assert.equal(safeHttpsContactUrl(''), '');
assert.equal(safeHttpsContactUrl(null), '');

assert.match(source, /var facebookUrl=safeHttpsContactUrl\(contacts\.facebook_messenger_url\)/);
assert.match(source, /var telegramUrl=safeHttpsContactUrl\(contacts\.telegram_url\)/);
assert.match(source, /if\(facebookUrl\)[\s\S]*?escapeHtml\(facebookUrl\)/);
assert.match(source, /if\(telegramUrl\)[\s\S]*?escapeHtml\(telegramUrl\)/);

console.log('Settings HTTPS contact URL validation tests passed.');
