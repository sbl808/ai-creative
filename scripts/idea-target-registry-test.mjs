// T1 — one target list and one category list drive browser UI and server checks.
import assert from 'node:assert/strict';
import {
  IDEA_TARGETS,
  getIdeaTarget,
  isIdeaTargetReady,
  listHandoffTargetIds,
  listSuggestableStudioIds,
  ideaTargetView,
} from '../worker/src/frontend/ideas/targets.js';
import { IDEA_CATEGORIES } from '../worker/src/frontend/ideas/categories.js';
import { parseIdeasOutput, validateIdeasBrief } from '../worker/src/core/ideas.js';

// --- target registry -------------------------------------------------------
assert.deepEqual(
  IDEA_TARGETS.map((target) => target.id),
  ['story', 'content', 'short', 'image', 'voice', 'subtitle', 'shop'],
);

const subtitle = getIdeaTarget('subtitle');
assert.equal(subtitle.canReceiveHandoff, false);
assert.equal(subtitle.stageReady, false);
assert.equal(subtitle.transport, 'none');
assert.equal(subtitle.reason, 'handoff_not_supported');

assert.equal(getIdeaTarget('story').transport, 'handoff-record');
assert.equal(getIdeaTarget('content').transport, 'draft');
assert.equal(getIdeaTarget('voice').transport, 'draft');
assert.equal(isIdeaTargetReady('subtitle'), false);
assert.equal(isIdeaTargetReady('voice'), true);

const readyIds = ['story', 'content', 'short', 'image', 'voice', 'shop'];
assert.deepEqual(listSuggestableStudioIds(), readyIds);
assert.deepEqual(listHandoffTargetIds(), readyIds);

const view = ideaTargetView();
assert.equal(view.contractVersion, 1);
assert.equal(view.targets.length, 7);
assert.equal(view.targets.filter((target) => target.transport !== 'none').length, 6);

// --- category list ---------------------------------------------------------
assert.deepEqual(
  IDEA_CATEGORIES.map((category) => category.id),
  ['story', 'content', 'short', 'image', 'shop'],
);

const baseBrief = {
  idea: 'A local education channel',
  audience: 'Young adults',
  goal: 'Teach a useful skill',
  language: 'Burmese',
  platform: 'TikTok',
  contentType: 'Educational short video',
  count: 3,
};

assert.deepEqual(validateIdeasBrief(baseBrief), { ok: true, category: 'story' });
assert.equal(validateIdeasBrief({ ...baseBrief, category: 'voice' }).error, 'invalid_category');
assert.equal(validateIdeasBrief({ ...baseBrief, category: 'subtitle' }).error, 'invalid_category');

assert.equal(
  validateIdeasBrief({ ...baseBrief, category: 'content', formData: { tone: 'Friendly' } }).ok,
  true,
);
assert.equal(
  validateIdeasBrief({ ...baseBrief, category: 'content', formData: { characters: 'A hero' } }).error,
  'invalid_form_field',
);
assert.equal(
  validateIdeasBrief({ ...baseBrief, category: 'shop', formData: { benefits: 'Saves time' } }).ok,
  true,
);
assert.equal(
  validateIdeasBrief({ ...baseBrief, formData: { style: 'Photorealistic' } }).error,
  'invalid_form_field',
);

// --- suggestedStudio follows the same registry ------------------------------
function ideasWithStudio(studio) {
  const ideas = [1, 2, 3].map(() => ({
    title: 'Title',
    concept: 'Concept',
    hook: 'Hook',
    outline: 'Outline',
    suggestedStudio: studio,
  }));
  return JSON.stringify({ ideas });
}

assert.equal(parseIdeasOutput(ideasWithStudio('voice')).length, 3);
assert.throws(() => parseIdeasOutput(ideasWithStudio('subtitle')), /invalid_suggested_studio/);
assert.throws(() => parseIdeasOutput(ideasWithStudio('ideas')), /invalid_suggested_studio/);

console.log('Idea target registry tests passed.');
