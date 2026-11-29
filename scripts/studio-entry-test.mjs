// R1 — Studio entry routing: Studio cards must land on the M1 stage when that
// stage is actually enabled, and must never land on a route that 404s.
import assert from 'node:assert/strict';
import { STUDIO_REGISTRY } from '../worker/src/config/studios.js';
import { getStudioModels } from '../worker/src/models/registry.js';
import {
  stageReadyStudios, studioEntryPath, studioEntryMap,
} from '../worker/src/frontend/studio-entry.js';
import { getStudioPage, getStagePage } from '../worker/src/frontend/studioPages.js';
import { APP_HTML } from '../worker/src/frontend/home.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

async function main() {
  await check('stage-ready set follows the registry, not a hardcoded list', () => {
    const expected = Object.keys(STUDIO_REGISTRY).filter((slug) => {
      const models = getStudioModels(slug) || [];
      return models.some((entry) => entry.modelId === 'M1' && entry.enabled === true);
    });
    assert.deepEqual(stageReadyStudios(), expected);
    for (const slug of ['story', 'content', 'short', 'shop', 'image', 'voice']) {
      assert.ok(stageReadyStudios().includes(slug), slug + ' should start at M1');
    }
    assert.ok(!stageReadyStudios().includes('subtitle'), 'subtitle stages are switched off');
  });

  await check('entry path is <route>/m1 for ready studios, legacy route otherwise', () => {
    assert.equal(studioEntryPath('story'), '/app/story/m1');
    assert.equal(studioEntryPath('content'), '/app/content/m1');
    assert.equal(studioEntryPath('shop'), '/app/shop/m1');
    assert.equal(studioEntryPath('subtitle'), '/app/subtitle');
    assert.equal(studioEntryPath('STORY'), '/app/story/m1');
    assert.equal(studioEntryPath('story-video-plan'), '/app');
    assert.equal(studioEntryPath('nope'), '/app');
  });

  await check('every entry map key is a registered studio', () => {
    const map = studioEntryMap();
    assert.deepEqual(Object.keys(map).sort(), Object.keys(STUDIO_REGISTRY).sort());
    Object.keys(map).forEach((slug) => {
      assert.equal(map[slug], studioEntryPath(slug));
    });
  });

  await check('every entry path resolves to a real page (never a 404)', async () => {
    for (const slug of Object.keys(STUDIO_REGISTRY)) {
      const target = studioEntryPath(slug);
      if (/\/m1$/.test(target)) {
        const html = await getStagePage(slug, 'm1');
        assert.ok(html && html.length > 0, slug + ' M1 stage page must render');
      } else {
        const html = await getStudioPage(slug);
        assert.ok(html && html.length > 0, slug + ' legacy page must render');
      }
    }
    // Guard the reason Subtitle stays on the legacy page.
    assert.equal(await getStagePage('subtitle', 'm1'), null);
  });

  await check('home page inlines the entry map instead of a hardcoded studio list', () => {
    assert.match(APP_HTML, /var STUDIO_ENTRY = /);
    assert.match(APP_HTML, /"story":"\/app\/story\/m1"/);
    assert.match(APP_HTML, /"subtitle":"\/app\/subtitle"/);
    assert.doesNotMatch(APP_HTML, /\/app\/subtitle\/m1/);
    assert.doesNotMatch(APP_HTML, /location\.href = '\/app\/' \+ studio/);
  });

  if (failures.length) {
    console.error('\nFAILED: ' + failures.length);
    process.exit(1);
  }
  console.log('\nAll studio entry routing checks passed.');
}

main();
