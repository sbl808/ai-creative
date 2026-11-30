// Shop Studio — stage handler. Studio-owned mapping; shared kit owns browser fetch plumbing.
import { handlerScript } from '../../models/stage-handler-kit.js';

function mapShopStageInput(input) {
  const f = (input && input.fields) || {};
  const modelId = String((input && input.stage) || 'M1').toUpperCase();
  const payload = (input && input.upstream && input.upstream.payload) || {};
  const up = String(payload.text || payload.output || '').trim();

  if (modelId === 'M1') {
    if (!String(f.product || '').trim()) throw new Error('product_required');
    const idea = [String(f.product || '').trim(), f.audience ? 'Audience: ' + f.audience : '', f.platform ? 'Platform: ' + f.platform : ''].filter(Boolean).join(String.fromCharCode(10));
    return { endpoint: '/api/studio/shop/content/generate', body: { idea, type: f.contentPurpose || '1' }, outputKind: 'product_brief' };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    return { endpoint: '/api/studio/shop/content/revise', body: { currentContent: up, instruction: f.length ? 'Length: ' + f.length : '' }, outputKind: 'shop_script' };
  }

  if (modelId !== 'M3') throw new Error('invalid_stage');
  if (!up) throw new Error('approved_m2_required');
  return { endpoint: '/api/studio/shop/video/generate', body: { idea: up, type: f.videoPurpose || 'Product Promotion' }, outputKind: 'video_plan_v1' };
}

export function buildShopStageInput(input) {
  return mapShopStageInput(input || {});
}

export function stageHandlerScript() {
  return handlerScript('shop', mapShopStageInput);
}
