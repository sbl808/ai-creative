import assert from 'node:assert/strict';
import { runProductionPlan, normalizePlanConfig, PLAN_IDS } from '../worker/src/production-plans/plans.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

async function main() {
  await check('plan ids are the three shared plans', () => {
    assert.deepEqual(PLAN_IDS.slice(), ['image', 'voice', 'subtitle']);
  });

  await check('image plan builds the shared image request', async () => {
    let seen = null;
    const outcome = await runProductionPlan('image', {}, {
      studioId: 'story', prompt: 'a cat', config: { aspect: '9:16', shotCount: 99 },
    }, {
      execute: async (request, config) => {
        seen = { request, config };
        return { result: { data: 'AAAA', mimeType: 'image/png' } };
      },
    });
    assert.equal(outcome.ok, true);
    assert.equal(seen.request.operation, 'generate');
    assert.equal(seen.request.contractVersion, 1);
    assert.equal(seen.config.aspect, '9:16');
    assert.equal(seen.config.shotCount, 1);
    assert.equal(outcome.result.shots.length, 1);
    assert.equal(outcome.result.shots[0].aspect, '9:16');
  });

  await check('voice plan requires text and passes voiceName', async () => {
    const miss = await runProductionPlan('voice', {}, { studioId: 'voice' }, { execute: async () => ({}) });
    assert.equal(miss.ok, false);
    assert.ok(miss.details.includes('text_required'));

    let seen = null;
    const outcome = await runProductionPlan('voice', {}, {
      studioId: 'voice', text: 'မင်္ဂလာပါ', config: { voiceName: 'Aoede' },
    }, {
      execute: async (request) => { seen = request; return { result: { data: 'AAAA', mimeType: 'audio/wav' } }; },
    });
    assert.equal(outcome.ok, true);
    assert.equal(seen.operation, 'tts');
    assert.equal(seen.input.voiceName, 'Aoede');
    assert.equal(outcome.result.segments[0].voiceName, 'Aoede');
  });

  await check('subtitle plan counts cues and keeps srt', async () => {
    const outcome = await runProductionPlan('subtitle', {}, {
      studioId: 'subtitle', audioBase64: 'AAAA', prompt: 'make srt',
    }, {
      execute: async () => ({ result: { srt: '1\n00:00:01,000 --> 00:00:02,000\nHello\n\n2\n00:00:03,000 --> 00:00:04,000\nWorld' } }),
    });
    assert.equal(outcome.ok, true);
    assert.equal(outcome.result.cues.length, 2);
    assert.equal(outcome.result.cues[1].text, 'World');
  });

  await check('unsupported studio for a plan is rejected', async () => {
    const outcome = await runProductionPlan('image', {}, { studioId: 'voice', prompt: 'x' }, { execute: async () => ({}) });
    assert.equal(outcome.ok, false);
    assert.ok(outcome.details.includes('unsupported_studio_for_plan'));
  });

  await check('config defaults are stable', () => {
    assert.deepEqual(normalizePlanConfig('subtitle', {}), { lineRule: 42, translateTo: '' });
    assert.equal(normalizePlanConfig('voice', {}).voiceName, 'Kore');
    assert.equal(normalizePlanConfig('nope', {}), null);
  });

  if (failures.length) {
    console.error('\nFAILED:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log('\nRESULT: production plans passed');
}

main();
