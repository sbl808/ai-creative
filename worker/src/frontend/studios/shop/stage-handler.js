// Shop Studio — stage handler (Phase B T10). Studio-owned mapping to the Shop APIs.
// Contract: window.AICS_STAGE_HANDLERS.shop.generate({ stage, fields, upstream }).
import { handlerScript, upstreamTextOf, composeIdea } from '../../models/stage-handler-kit.js';

export function buildShopStageInput({ stage, fields, upstream }) {
  const f = fields || {};
  const modelId = String(stage || 'M1').toUpperCase();
  const up = upstreamTextOf(upstream);

  if (modelId === 'M1') {
    if (!String(f.product || '').trim()) throw new Error('product_required');
    const idea = composeIdea([String(f.product || '').trim(), f.audience ? 'Audience: ' + f.audience : '', f.platform ? 'Platform: ' + f.platform : '']);
    return { endpoint: '/api/studio/shop/content/generate', body: { idea: idea, type: f.contentPurpose || '1' }, outputKind: 'product_brief' };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    return { endpoint: '/api/studio/shop/content/revise', body: { currentContent: up, instruction: f.length ? 'Length: ' + f.length : '' }, outputKind: 'shop_script' };
  }

  if (!up) throw new Error('approved_m2_required');
  return { endpoint: '/api/studio/shop/video/generate', body: { idea: up, type: f.videoPurpose || 'Product Promotion' }, outputKind: 'video_plan_v1' };
}

/** Browser: registers AICS_STAGE_HANDLERS.shop.generate. */
export function stageHandlerScript() {
  const mapper = function (input) {
    var f = (input && input.fields) || {};
    var stage = String((input && input.stage) || 'M1').toUpperCase();
    var payload = (input && input.upstream && input.upstream.payload) || {};
    var up = String(payload.text || payload.output || '').trim();
    function compose(lines) { return lines.filter(function (l) { return !!l; }).join('\n'); }

    if (stage === 'M1') {
      if (!String(f.product || '').trim()) throw new Error('product_required');
      var idea = compose([String(f.product || '').trim(), f.audience ? 'Audience: ' + f.audience : '', f.platform ? 'Platform: ' + f.platform : '']);
      return { endpoint: '/api/studio/shop/content/generate', body: { idea: idea, type: f.contentPurpose || '1' } };
    }
    if (stage === 'M2') {
      if (!up) throw new Error('approved_m1_required');
      return { endpoint: '/api/studio/shop/content/revise', body: { currentContent: up, instruction: f.length ? 'Length: ' + f.length : '' } };
    }
    if (!up) throw new Error('approved_m2_required');
    return { endpoint: '/api/studio/shop/video/generate', body: { idea: up, type: f.videoPurpose || 'Product Promotion' } };
  };
  return handlerScript('shop', mapper);
}
