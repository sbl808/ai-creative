// R1.5 — draft restore into M1 stage pages.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  DRAFT_RESTORE_STUDIOS, draftToM1Fields, stageRestoreScript,
} from '../worker/src/frontend/models/stage-restore.js';
import { draftResumeStudios, studioResumePath, studioResumeMap } from '../worker/src/frontend/studio-entry.js';
import { getStagePage } from '../worker/src/frontend/studioPages.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + error); }
}

function field(name, value, tagName, options) {
  return {
    tagName: tagName || 'TEXTAREA',
    value: value === undefined ? '' : value,
    options: options || [],
    getAttribute: () => name,
  };
}

async function runRestore(studio, draftData, fields) {
  const body = { getAttribute: (name) => (name === 'data-studio' ? studio : 'M1') };
  const context = {
    document: { body, querySelectorAll: () => fields },
    window: { AICS_STUDIO_DRAFTS: { load: () => Promise.resolve(draftData ? { data: { data: draftData } } : null) } },
    Promise, String, Object, Array, JSON,
    listener: null,
  };
  vm.createContext(context);
  vm.runInContext(stageRestoreScript(), context, { filename: 'stage-restore.js' });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return fields;
}

async function main() {
  await check('restore list excludes Story and Subtitle', () => {
    assert.deepEqual([...DRAFT_RESTORE_STUDIOS], ['content', 'short', 'image', 'voice', 'shop']);
    assert.ok(!DRAFT_RESTORE_STUDIOS.includes('story'));
    assert.ok(!DRAFT_RESTORE_STUDIOS.includes('subtitle'));
  });

  await check('content draft maps onto M1 field names', () => {
    const values = draftToM1Fields('content', {
      idea: ' Product launch ', contentType: 'Advertisement', aud: 'လူငယ်',
      tone: 'Friendly', lang: 'Burmese', platform: 'TikTok', byok: 'secret',
    });
    assert.deepEqual(values, {
      idea: 'Product launch', contentType: 'Advertisement', audience: 'လူငယ်',
      tone: 'Friendly', language: 'Burmese', platform: 'TikTok',
    });
  });

  await check('short / image / voice / shop drafts map correctly', () => {
    assert.deepEqual(draftToM1Fields('short', { shortIdea: 'Short idea', aud: 'all', mainMsg: 'Msg' }),
      { idea: 'Short idea', audience: 'all', mainMsg: 'Msg' });
    assert.deepEqual(draftToM1Fields('short', { fields: { 0: 'From fields' } }), { idea: 'From fields' });
    assert.deepEqual(draftToM1Fields('image', { ideaText: 'Image idea', imageType: '3', aud: 'လူကြီး' }),
      { idea: 'Image idea', imgType: '3', audience: 'လူကြီး' });
    assert.deepEqual(draftToM1Fields('voice', { inputs: { tts: 'Say this', voice: 'Puck' } }),
      { text: 'Say this', voiceName: 'Puck' });
    assert.deepEqual(draftToM1Fields('shop', { fields: { prodDesc: 'Bag · 20$' }, shopState: { content: { input: { idea: 'fallback' } } } }),
      { product: 'Bag · 20$' });
    assert.deepEqual(draftToM1Fields('shop', { shopState: { content: { input: { idea: 'fallback' } } } }),
      { product: 'fallback' });
  });

  await check('unknown studio / empty draft yields no values', () => {
    assert.deepEqual(draftToM1Fields('story', { idea: 'x' }), {});
    assert.deepEqual(draftToM1Fields('content', null), {});
    assert.deepEqual(draftToM1Fields('content', { idea: '   ', aud: '' }), {});
  });

  await check('browser restore fills empty fields only', async () => {
    const fields = [field('idea', ''), field('audience', 'user typed'), field('tone', '')];
    await runRestore('content', { idea: 'From draft', aud: 'DRAFT', tone: 'Emotional' }, fields);
    assert.equal(fields[0].value, 'From draft');
    assert.equal(fields[1].value, 'user typed', 'typed value must never be overwritten');
    assert.equal(fields[2].value, 'Emotional');
  });

  await check('browser restore never forces a select value outside its options', async () => {
    const lang = field('language', '', 'SELECT', [{ value: 'မြန်မာ' }, { value: 'English' }]);
    const platform = field('platform', '', 'SELECT', [{ value: 'Facebook' }, { value: 'TikTok' }]);
    await runRestore('content', { lang: 'Burmese', platform: 'TikTok' }, [lang, platform]);
    assert.equal(lang.value, '', 'Burmese is not an option → leave untouched');
    assert.equal(platform.value, 'TikTok', 'matching option is applied');
  });

  await check('restore never runs for Story, Subtitle or non-M1 stages', () => {
    const studioLine = stageRestoreScript().match(/var STUDIOS = (\[[^\]]*\])/);
    assert.ok(studioLine, 'studio list is inlined');
    assert.ok(!studioLine[1].includes('story'));
    assert.ok(!studioLine[1].includes('subtitle'));
    assert.match(stageRestoreScript(), /stage !== 'M1'/);
  });

  await check('resume links use M1 only where a draft can be restored', () => {
    assert.deepEqual(draftResumeStudios(), ['content', 'short', 'image', 'voice', 'shop']);
    assert.equal(studioResumePath('content'), '/app/content/m1');
    assert.equal(studioResumePath('shop'), '/app/shop/m1');
    assert.equal(studioResumePath('story'), '/app/story');
    assert.equal(studioResumePath('subtitle'), '/app/subtitle');
    assert.equal(studioResumeMap().story, '/app/story');
  });

  await check('stage pages ship the draft storage and the restore script', async () => {
    const html = await getStagePage('content', 'm1');
    assert.match(html, /AICS_STUDIO_DRAFTS/);
    assert.match(html, /data-draft-restored/);
    const m2 = await getStagePage('content', 'm2');
    assert.match(m2, /data-draft-restored/, 'script present on every stage');
  });

  if (failures.length) {
    console.error('\nFAILED: ' + failures.length);
    process.exit(1);
  }
  console.log('\nAll stage restore checks passed.');
}

main();
