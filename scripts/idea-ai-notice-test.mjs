import assert from 'node:assert/strict';
import vm from 'node:vm';
import { ideaAiNoticeText, ideaWizardScript, IDEA_AI_NOTICE } from '../worker/src/frontend/ideas/wizard.js';

for (const locale of ['my', 'zh-CN', 'en']) {
  const text = ideaAiNoticeText(locale);
  assert.ok(typeof text === 'string' && text.length > 40, 'notice missing for ' + locale);
  assert.match(text, /Gemini/, 'notice must name the provider (' + locale + ')');
  assert.match(text, /IndexedDB/, 'notice must state where results live (' + locale + ')');
}
assert.equal(Object.keys(IDEA_AI_NOTICE).length, 3);
assert.equal(ideaAiNoticeText('fr'), IDEA_AI_NOTICE.my, 'unknown locale falls back to Myanmar');

const script = ideaWizardScript();
new vm.Script(script.replace(/<\/?script>/g, ''), { filename: 'ideas/wizard.js' });
assert.ok(script.includes('data-ai-notice'), 'notice must be idempotent-marked');
assert.ok(script.includes('mountAiNotice()'), 'notice must mount on page load');
assert.match(script, /ai-notice/, 'notice needs styling');
console.log('Idea AI data-policy notice checks passed.');
