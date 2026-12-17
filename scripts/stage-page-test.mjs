// T2 — shared stage shell components (pure markup, no DOM).
import assert from 'node:assert/strict';
import {
  MODEL_SHELL_CSS, renderStageFields, renderAdvancedSection, renderCommandBar,
  renderModelSelect, renderResultPane, renderStageLock,
} from '../worker/src/frontend/models/model-shell.js';
import { getStudioModels } from '../worker/src/models/registry.js';
import { getStagePage, getWorkspacePage } from '../worker/src/frontend/studioPages.js';
import { normalizeStageConfig } from '../worker/src/frontend/models/stage-schema.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

async function main() {
  await check('Stage UI Schema v1 normalizes string and object select options', () => {
    const config = normalizeStageConfig({
      fields: [{ name: 'kind', label: 'Kind', type: 'select', value: 'a', options: ['a', { value: 'b', label: 'Bee' }] }],
    }, { stage: 'M1' });
    assert.equal(config.schemaVersion, 1);
    assert.deepEqual(config.fields[0].options, [
      { value: 'a', label: 'a' },
      { value: 'b', label: 'Bee' },
    ]);
  });

  await check('Stage UI Schema drops unknown markup and callback properties', () => {
    const config = normalizeStageConfig({
      html: '<script>unsafe()</script>',
      onRender: () => 'unsafe',
      fields: [{ name: 'idea', label: 'Idea', type: 'textarea' }],
    }, { stage: 'M1' });
    assert.equal(Object.prototype.hasOwnProperty.call(config, 'html'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(config, 'onRender'), false);
  });

  await check('Stage UI Schema rejects unsupported types, duplicate names and invalid select defaults', () => {
    assert.throws(() => normalizeStageConfig({
      fields: [{ name: 'x', label: 'X', type: 'html' }],
    }, { stage: 'M1' }), /supported types/);
    assert.throws(() => normalizeStageConfig({
      fields: [{ name: 'x', label: 'X' }, { name: 'x', label: 'X2' }],
    }, { stage: 'M1' }), /must be unique/);
    assert.throws(() => normalizeStageConfig({
      fields: [{ name: 'x', label: 'X', type: 'select', value: 'missing', options: ['a'] }],
    }, { stage: 'M1' }), /must match one of the select option values/);
  });

  await check('Stage UI Schema keeps M2/M3 free of main input and limits plans to M3', () => {
    assert.throws(() => normalizeStageConfig({
      fields: [{ name: 'idea', label: 'Idea', type: 'textarea' }],
    }, { stage: 'M2' }), /main input fields are allowed only on M1/);
    assert.throws(() => normalizeStageConfig({
      plans: [{ planId: 'image', label: 'Image Plan', attachedTo: 'M3' }],
    }, { stage: 'M2' }), /production plans are allowed only on M3/);
    assert.equal(normalizeStageConfig({
      plans: [{ planId: 'image', label: 'Image Plan', attachedTo: 'M3' }],
    }, { stage: 'M3' }).plans.length, 1);
  });

  await check('M1 renders input, select and textarea fields', () => {
    const html = renderStageFields({
      modelId: 'M1',
      fields: [
        { name: 'idea', label: 'Idea', type: 'textarea', placeholder: 'Idea ရေးပါ' },
        { name: 'storyType', label: 'Type', type: 'select', value: '2', options: [{ value: '1', label: 'A' }, { value: '2', label: 'B' }] },
        { name: 'audience', label: 'Audience', type: 'text' },
      ],
    });
    assert.match(html, /data-owner="M1"/);
    assert.match(html, /<textarea[^>]*data-field="idea"/);
    assert.match(html, /<select[^>]*data-field="storyType"/);
    assert.match(html, /<option value="2" selected>/);
    assert.match(html, /<input[^>]*data-field="audience"/);
  });

  await check('M2 and M3 never expose a main input', () => {
    const fields = [{ name: 'idea', label: 'Idea', type: 'textarea' }];
    assert.equal(renderStageFields({ modelId: 'M2', fields }), '');
    assert.equal(renderStageFields({ modelId: 'M3', fields }), '');
    assert.doesNotMatch(renderStageLock({ modelId: 'M2', upstreamLabel: 'M1' }), /textarea|data-field/);
  });

  await check('advanced section is collapsible and optional', () => {
    const html = renderAdvancedSection({ groups: [{ title: 'Tone', fields: [{ name: 'tone', label: 'Tone', type: 'select', options: ['calm', 'warm'] }] }] });
    assert.match(html, /<details class="aics-advanced"/);
    assert.match(html, /data-field="tone"/);
    assert.equal(renderAdvancedSection({ groups: [] }), '');
  });

  await check('command bar wraps generate / approve actions', () => {
    const html = renderCommandBar({ canGenerate: true, canApprove: false, approved: false, note: 'Approve လိုအပ်သည်' });
    assert.match(html, /data-command-bar="true"/);
    assert.match(html, /data-action="generate"/);
    assert.match(html, /data-action="approve" disabled/);
    assert.match(html, /Approve လိုအပ်သည်/);
  });

  await check('model select marks active stage and disables off stages', () => {
    const models = getStudioModels('story');
    const html = renderModelSelect({ models, activeModel: 'M2' });
    assert.match(html, /data-model-select="true"/);
    assert.match(html, /<option value="M2" selected>/);
    const subtitleModels = getStudioModels('subtitle');
    const subtitleHtml = renderModelSelect({ models: subtitleModels, activeModel: 'M1' });
    assert.match(subtitleHtml, /<option value="M2" disabled>/);
  });

  await check('result pane shows empty hint or artifact meta', () => {
    assert.match(renderResultPane({ modelId: 'M1', outputKind: 'story_brief' }), /data-empty="true"/);
    const html = renderResultPane({
      modelId: 'M2', outputKind: 'story_script',
      artifact: { id: 'a1', version: 2, hash: 'abcdef0123456789', state: 'approved', content: '<b>x</b>' },
    });
    assert.match(html, /data-artifact-id="a1"/);
    assert.match(html, /v2/);
    assert.match(html, /approved/);
    assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
  });

  await check('shell CSS carries mobile-first breakpoints', () => {
    assert.match(MODEL_SHELL_CSS, /max-width:390px/);
    assert.match(MODEL_SHELL_CSS, /min-width:768px/);
    assert.match(MODEL_SHELL_CSS, /\.aics-command-bar/);
    assert.match(MODEL_SHELL_CSS, /min-height:44px/);
  });

  await check('stage page renders a full document for story M1', async () => {
    const html = await getStagePage('story', 'm1');
    assert.ok(html && html.startsWith('<!DOCTYPE html>'));
    assert.match(html, /data-output-kind="story_brief"/);
    assert.match(html, /data-command-bar="true"/);
    assert.match(html, /data-model-select="true"/);
    assert.match(html, /aics-model-nav/);
    assert.match(html, /\/app\/story/);
    assert.doesNotMatch(html, />undefined</);
  });

  await check('M2 page carries no main input field', async () => {
    const html = await getStagePage('story', 'm2');
    assert.ok(html);
    assert.doesNotMatch(html, /data-field="idea"/);
    assert.match(html, /aics-model-lock/);
  });

  await check('unknown stage, unknown studio and disabled stage return null', async () => {
    assert.equal(await getStagePage('story', 'm9'), null);
    assert.equal(await getStagePage('story', 'm4'), null);
    assert.equal(await getStagePage('nope', 'm1'), null);
    assert.equal(await getStagePage('subtitle', 'm1'), null);
    assert.equal(await getStagePage('story', ''), null);
  });

  await check('story Workspace renders M1 and M2 with an independent Video Plan area', async () => {
    const m1 = await getStagePage('story', 'm1');
    assert.match(m1, /data-field="idea"/);
    assert.match(m1, /data-field="storyType"/);
    assert.match(m1, /data-field="audience"/);
    assert.match(m1, /<option value="5"/);
    const m2 = await getStagePage('story', 'm2');
    assert.doesNotMatch(m2, /data-field="idea"/);
    assert.match(m2, /data-field="tone"/);
    assert.match(m2, /data-field="length"/);
    assert.match(m2, /data-output-kind="story_script"/);

    assert.equal(await getStagePage('story', 'm3'), null);
    const plan = await getWorkspacePage('story', 'plan');
    assert.match(plan, /Independent Plan Area/);
    assert.match(plan, /Video Plan/);
    assert.match(plan, /Model 1 \/ Model 2/);
  });

  await check('rolled-out studios expose M1/M2 Workspace stages and a separate Plan Area', async () => {
    const studios = ['story', 'content', 'short', 'shop', 'image', 'voice'];
    for (const studio of studios) {
      const m1 = await getStagePage(studio, 'm1');
      assert.ok(m1, studio + ' m1 page missing');
      assert.match(m1, /data-field=/, studio + ' m1 has no field');
      const m2 = await getStagePage(studio, 'm2');
      assert.ok(m2, studio + ' m2 page missing');
      assert.match(m2, /aics-model-lock/, studio + ' m2 gate missing');
      assert.equal(await getStagePage(studio, 'm3'), null, studio + ' legacy m3 page should not be active');

      const plan = await getWorkspacePage(studio, 'plan');
      assert.ok(plan, studio + ' independent Plan Area missing');
      assert.match(plan, /Independent Plan Area/, studio + ' Plan Area title missing');
    }
  });

  if (failures.length) {
    console.error('\n' + failures.length + ' failure(s):');
    for (const failure of failures) console.error(' - ' + failure);
    process.exit(1);
  }
  console.log('\nstage-page-test: all checks passed');
}

main();
