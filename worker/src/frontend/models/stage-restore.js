// R1.5 — resume a Studio inside the Shared Workspace M1 → M2 flow.
// --------------------------------------------------------------
// The legacy single pages persist a per-Studio draft in IndexedDB
// (`AICS_STUDIO_DRAFTS`). When a user now lands on the Studio's M1 stage, the
// main input would otherwise be blank, so the draft they already had is lost
// from sight. This module maps a stored draft onto the M1 field names and
// prefills only what is still empty.
//
// Rules kept deliberately narrow:
//   - only M1 (later stages are derived, never user input),
//   - only Studios whose legacy draft shape is understood,
//   - never overwrite an existing value,
//   - never force a select value that is not one of its options,
//   - Story and Subtitle are excluded: Story resumes from its handoff panel on
//     the legacy page, Subtitle's stages are switched off.
export const DRAFT_RESTORE_STUDIOS = Object.freeze(['content', 'short', 'image', 'voice', 'shop']);

/**
 * Pure mapping: legacy draft `data` → M1 field values, per Studio.
 * Field names match `studios/<id>/stages.js` M1 fields exactly.
 *
 * Helpers live inside the function on purpose: its source is inlined into the
 * browser script, so it must stay self-contained (no module-scope references).
 */
export function draftToM1Fields(studioId, data) {
  var text = function (value) {
    if (value === null || value === undefined) return '';
    return String(value).trim();
  };
  var firstText = function () {
    for (var i = 0; i < arguments.length; i += 1) {
      var value = text(arguments[i]);
      if (value) return value;
    }
    return '';
  };
  var record = function (value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  };
  var compact = function (values) {
    var out = {};
    Object.keys(values).forEach(function (key) {
      if (values[key]) out[key] = values[key];
    });
    return out;
  };

  var studio = String(studioId || '').toLowerCase();
  var d = record(data);

  if (studio === 'content') {
    return compact({
      idea: text(d.idea),
      contentType: text(d.contentType),
      audience: text(d.aud),
      tone: text(d.tone),
      language: text(d.lang),
      platform: text(d.platform),
    });
  }

  if (studio === 'short') {
    var shortFields = record(d.fields);
    return compact({
      idea: firstText(d.shortIdea, shortFields[0]),
      audience: text(d.aud),
      mainMsg: text(d.mainMsg),
    });
  }

  if (studio === 'image') {
    return compact({
      idea: firstText(d.ideaText, d.idea),
      imgType: text(d.imageType),
      audience: text(d.aud),
    });
  }

  if (studio === 'voice') {
    var voiceInputs = record(d.inputs);
    return compact({
      text: text(voiceInputs.tts),
      voiceName: text(voiceInputs.voice),
    });
  }

  if (studio === 'shop') {
    var shopFields = record(d.fields);
    var shopState = record(d.shopState);
    var shopContent = record(shopState.content);
    var shopInput = record(shopContent.input);
    return compact({
      product: firstText(shopFields.prodDesc, shopInput.idea),
      audience: firstText(d.audience, shopFields.aud),
    });
  }

  return {};
}

/** Browser script: prefill empty M1 fields from the stored draft, once. */
export function stageRestoreScript() {
  return `(function () {
  var studio = document.body.getAttribute('data-studio');
  var stage = (document.body.getAttribute('data-stage') || 'M1').toUpperCase();
  var STUDIOS = ${JSON.stringify(DRAFT_RESTORE_STUDIOS)};
  var map = ${String(draftToM1Fields)};
  if (stage !== 'M1' || STUDIOS.indexOf(studio) === -1) return;
  if (!window.AICS_STUDIO_DRAFTS) return;
  window.AICS_STUDIO_DRAFTS.load(studio).then(function (recordValue) {
    var data = recordValue && recordValue.data && recordValue.data.data;
    if (!data) return;
    var values = map(studio, data) || {};
    var inputs = document.querySelectorAll('[data-field]');
    var applied = 0;
    for (var i = 0; i < inputs.length; i++) {
      var name = inputs[i].getAttribute('data-field');
      if (!values[name]) continue;
      var current = inputs[i].value;
      if (current !== undefined && current !== null && String(current) !== '') continue;
      if (inputs[i].tagName === 'SELECT') {
        var found = false;
        var options = inputs[i].options || [];
        for (var k = 0; k < options.length; k++) {
          if (options[k].value === values[name]) { found = true; break; }
        }
        if (!found) continue;
      }
      inputs[i].value = values[name];
      applied++;
    }
    if (applied) document.body.setAttribute('data-draft-restored', '1');
  }).catch(function () {});
})();`;
}
