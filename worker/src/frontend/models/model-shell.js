// Unified Model 1/2/3 presentation helpers (Phase 3 + Phase 8 groundwork).
// Pure string builders so every Studio renders the same workflow without
// adopting a framework. No DOM access at build time.
export const MODEL_SHELL_CSS = String.raw`
.aics-model-header{display:flex;flex-direction:column;gap:4px;padding:14px 16px;border-bottom:1px solid rgba(148,163,184,.18);background:rgba(15,23,42,.55)}
.aics-model-header h2{margin:0;font-size:17px;font-weight:700;letter-spacing:.2px;color:#e2e8f0}
.aics-model-header p{margin:0;font-size:12.5px;line-height:1.5;color:#94a3b8}
.aics-model-nav{display:flex;gap:8px;padding:10px 12px;overflow-x:auto;scrollbar-width:none}
.aics-model-nav::-webkit-scrollbar{display:none}
.aics-model-tab{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:999px;border:1px solid rgba(148,163,184,.25);background:rgba(30,41,59,.55);color:#cbd5e1;font-size:12.5px;font-weight:600;white-space:nowrap;cursor:pointer}
.aics-model-tab[data-state="approved"]{border-color:rgba(52,211,153,.55);color:#6ee7b7}
.aics-model-tab[data-state="stale"]{border-color:rgba(251,191,36,.55);color:#fcd34d}
.aics-model-tab[data-active="true"]{background:rgba(56,189,248,.16);border-color:rgba(56,189,248,.55);color:#e0f2fe}
.aics-model-section{display:flex;flex-direction:column;gap:12px;padding:14px 16px 20px}
.aics-model-lock{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:12px;border:1px dashed rgba(148,163,184,.35);background:rgba(30,41,59,.35);color:#cbd5e1;font-size:12.5px;line-height:1.55}
.aics-model-lock strong{color:#e2e8f0}
.aics-model-actions{display:flex;flex-wrap:wrap;gap:8px}
.aics-model-btn{appearance:none;border:1px solid rgba(148,163,184,.3);background:rgba(30,41,59,.7);color:#e2e8f0;border-radius:10px;padding:10px 16px;font-size:13px;font-weight:600;min-height:44px;cursor:pointer}
.aics-model-btn--primary{background:linear-gradient(135deg,#0ea5e9,#2563eb);border-color:transparent;color:#f8fafc}
.aics-model-btn--approve{background:linear-gradient(135deg,#10b981,#059669);border-color:transparent;color:#f8fafc}
.aics-model-btn[disabled]{opacity:.45;cursor:not-allowed}
.aics-plan{border:1px solid rgba(148,163,184,.22);border-radius:12px;background:rgba(15,23,42,.4);overflow:hidden}
.aics-plan summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;font-size:13px;font-weight:600;color:#e2e8f0;cursor:pointer;min-height:44px}
.aics-plan summary::-webkit-details-marker{display:none}
.aics-plan-body{padding:0 14px 14px;display:flex;flex-direction:column;gap:10px}
@media (max-width:390px){.aics-model-section{padding:12px}.aics-model-tab{padding:7px 10px;font-size:12px}.aics-model-btn{flex:1 1 calc(50% - 4px);padding:10px 12px}}
@media (min-width:768px){.aics-model-header{flex-direction:row;align-items:center;justify-content:space-between}.aics-model-nav{gap:10px}.aics-model-section{padding:18px 22px 24px}}
`;

function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderModelHeader({ title, subtitle }) {
  return '<header class="aics-model-header"><h2>' + escapeHtml(title) + '</h2>'
    + '<p>' + escapeHtml(subtitle) + '</p></header>';
}

/**
 * states: { M1: 'empty'|'generated'|'approved'|'stale', ... }
 */
export function renderWorkflowNav({ models, activeModel, states }) {
  const stateMap = states || {};
  return '<nav class="aics-model-nav" aria-label="Model workflow">'
    + models.map((model) => {
      const state = stateMap[model.modelId] || 'empty';
      const active = model.modelId === activeModel ? 'true' : 'false';
      return '<button type="button" class="aics-model-tab" data-model="' + escapeHtml(model.modelId)
        + '" data-state="' + escapeHtml(state) + '" data-active="' + active + '">'
        + escapeHtml(model.modelId + ' · ' + model.label) + '</button>';
    }).join('')
    + '</nav>';
}

/** Model 2/3 must never expose a fresh main input. */
export function renderStageLock({ modelId, upstreamLabel, stale }) {
  if (modelId === 'M1') return '';
  const title = stale ? 'Upstream ပြောင်းလဲသွားသည် (Stale)' : 'Approved upstream လိုအပ်သည်';
  const detail = stale
    ? 'Upstream version အသစ် approve ဖြစ်ပြီ။ ဤအဆင့်ကို ပြန်လည် generate လုပ်ရန် အတည်ပြုချက် လိုသည်။'
    : 'ဤအဆင့်တွင် Main Input အသစ် မပါ။ ' + (upstreamLabel || 'အထက်အဆင့်') + ' ၏ Approved artifact ကိုသာ အသုံးပြုသည်။';
  return '<div class="aics-model-lock" data-stale="' + (stale ? 'true' : 'false') + '"><div><strong>'
    + escapeHtml(title) + '</strong><br>' + escapeHtml(detail) + '</div></div>';
}

export function renderModelActions({ canGenerate = true, canApprove = false, approved = false }) {
  return '<div class="aics-model-actions">'
    + '<button type="button" class="aics-model-btn aics-model-btn--primary" data-action="generate"'
    + (canGenerate ? '' : ' disabled') + '>AI Generate</button>'
    + '<button type="button" class="aics-model-btn" data-action="edit">Edit</button>'
    + '<button type="button" class="aics-model-btn" data-action="regenerate">Regenerate</button>'
    + '<button type="button" class="aics-model-btn aics-model-btn--approve" data-action="approve"'
    + (canApprove && !approved ? '' : ' disabled') + '>Approve</button>'
    + '</div>';
}

export function renderPlanSection({ planId, label, attachedTo, resultSummary }) {
  const summary = resultSummary ? ' · ' + resultSummary : '';
  return '<details class="aics-plan" data-plan="' + escapeHtml(planId) + '" data-attach="' + escapeHtml(attachedTo || '') + '">'
    + '<summary><span>' + escapeHtml(label) + '</span><span>' + escapeHtml(attachedTo ? 'Model ' + attachedTo : 'Optional') + summary + '</span></summary>'
    + '<div class="aics-plan-body">'
    + '<p>Plan သည် လိုအပ်မှသာ generate လုပ်သည်။ မလိုအပ်ပါက ဤအပိုင်းကို ပိတ်ထားနိုင်သည်။</p>'
    + '<button type="button" class="aics-model-btn" data-action="plan-generate">Generate ' + escapeHtml(label) + '</button>'
    + '</div></details>';
}
