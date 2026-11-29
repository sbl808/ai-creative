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
.aics-field{display:flex;flex-direction:column;gap:6px}
.aics-field-label{font-size:12.5px;font-weight:600;color:#cbd5e1;letter-spacing:.2px}
.aics-input,.aics-select,.aics-textarea{appearance:none;width:100%;box-sizing:border-box;border:1px solid rgba(148,163,184,.3);border-radius:10px;background:rgba(15,23,42,.6);color:#e2e8f0;font-size:14px;line-height:1.5;padding:11px 12px;min-height:44px;font-family:inherit}
.aics-textarea{min-height:96px;resize:vertical}
.aics-select{background-image:linear-gradient(45deg,transparent 50%,#94a3b8 50%),linear-gradient(135deg,#94a3b8 50%,transparent 50%);background-position:calc(100% - 18px) 50%,calc(100% - 13px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat;padding-right:34px}
.aics-input:focus,.aics-select:focus,.aics-textarea:focus{outline:none;border-color:rgba(56,189,248,.7);box-shadow:0 0 0 3px rgba(56,189,248,.15)}
.aics-advanced{border:1px solid rgba(148,163,184,.22);border-radius:12px;background:rgba(15,23,42,.35);overflow:hidden}
.aics-advanced summary{list-style:none;display:flex;align-items:center;justify-content:space-between;padding:12px 14px;font-size:12.5px;font-weight:600;color:#cbd5e1;cursor:pointer;min-height:44px}
.aics-advanced summary::-webkit-details-marker{display:none}
.aics-advanced-body{padding:0 14px 14px;display:flex;flex-direction:column;gap:10px}
.aics-model-select{display:flex;flex-direction:column;gap:6px}
.aics-command-bar{position:sticky;bottom:0;z-index:5;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 12px;border-top:1px solid rgba(148,163,184,.18);background:rgba(15,23,42,.92);backdrop-filter:blur(6px)}
.aics-command-bar .aics-model-actions{flex:1 1 auto}
.aics-command-bar-note{flex:1 1 100%;font-size:11.5px;line-height:1.45;color:#94a3b8}
.aics-result{border:1px solid rgba(148,163,184,.22);border-radius:12px;background:rgba(15,23,42,.45);padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.aics-result-meta{display:flex;flex-wrap:wrap;gap:6px;font-size:11.5px;color:#94a3b8}
.aics-result-meta span{padding:2px 8px;border-radius:999px;border:1px solid rgba(148,163,184,.25)}
.aics-result-body{margin:0;font-size:13px;line-height:1.6;color:#e2e8f0;white-space:pre-wrap;word-break:break-word}
.aics-empty{font-size:12.5px;line-height:1.6;color:#94a3b8;padding:14px;border-radius:12px;border:1px dashed rgba(148,163,184,.3);background:rgba(30,41,59,.3)}
@media (max-width:390px){.aics-model-section{padding:12px}.aics-model-tab{padding:7px 10px;font-size:12px}.aics-model-btn{flex:1 1 calc(50% - 4px);padding:10px 12px}.aics-command-bar{padding:8px 10px}.aics-result{padding:10px 12px}}
@media (min-width:768px){.aics-model-header{flex-direction:row;align-items:center;justify-content:space-between}.aics-model-nav{gap:10px}.aics-model-section{padding:18px 22px 24px}.aics-command-bar{position:static;padding:12px 0 0;border-top:none;background:transparent;backdrop-filter:none}}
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

/**
 * Stage input fields. Only Model 1 owns a main input; M2/M3 are fed by the
 * approved upstream artifact (spec §2), so this returns '' for them.
 * fields: [{ name, label, type: 'text'|'textarea'|'select', value, options[], placeholder }]
 */
export function renderStageFields({ modelId, fields }) {
  if (modelId !== 'M1') return '';
  const list = Array.isArray(fields) ? fields : [];
  if (!list.length) return '';
  return '<div class="aics-fields" data-owner="M1">' + list.map((field) => {
    const name = escapeHtml(field.name);
    const label = '<label class="aics-field-label" for="aics-field-' + name + '">' + escapeHtml(field.label) + '</label>';
    let control;
    if (field.type === 'select') {
      const options = (field.options || []).map((option) => {
        const value = typeof option === 'string' ? option : option.value;
        const text = typeof option === 'string' ? option : (option.label || option.value);
        const selected = String(field.value === undefined ? '' : field.value) === String(value) ? ' selected' : '';
        return '<option value="' + escapeHtml(value) + '"' + selected + '>' + escapeHtml(text) + '</option>';
      }).join('');
      control = '<select class="aics-select" id="aics-field-' + name + '" data-field="' + name + '">' + options + '</select>';
    } else if (field.type === 'textarea') {
      control = '<textarea class="aics-textarea" id="aics-field-' + name + '" data-field="' + name + '" rows="4" placeholder="'
        + escapeHtml(field.placeholder || '') + '">' + escapeHtml(field.value || '') + '</textarea>';
    } else {
      control = '<input class="aics-input" id="aics-field-' + name + '" data-field="' + name + '" type="text" placeholder="'
        + escapeHtml(field.placeholder || '') + '" value="' + escapeHtml(field.value || '') + '">';
    }
    return '<div class="aics-field">' + label + control + '</div>';
  }).join('') + '</div>';
}

/**
 * Collapsible advanced options (tone, length, style ...). These are stage
 * params, not a main input, so they may appear on M2/M3 as well.
 * groups: [{ title, fields }]
 */
export function renderAdvancedSection({ groups, open }) {
  const list = Array.isArray(groups) ? groups : [];
  if (!list.length) return '';
  return '<details class="aics-advanced" data-advanced="true"' + (open ? ' open' : '') + '>'
    + '<summary><span>အဆင့်မြင့် ရွေးချယ်မှုများ</span><span>Optional</span></summary>'
    + '<div class="aics-advanced-body">' + list.map((group) => {
      const fields = (group.fields || []).map((field) => {
        const name = escapeHtml(field.name);
        if (field.type === 'select') {
          const options = (field.options || []).map((option) => {
            const value = typeof option === 'string' ? option : option.value;
            const text = typeof option === 'string' ? option : (option.label || option.value);
            const selected = String(field.value === undefined ? '' : field.value) === String(value) ? ' selected' : '';
            return '<option value="' + escapeHtml(value) + '"' + selected + '>' + escapeHtml(text) + '</option>';
          }).join('');
          return '<div class="aics-field"><label class="aics-field-label" for="aics-field-' + name + '">'
            + escapeHtml(field.label) + '</label><select class="aics-select" id="aics-field-' + name
            + '" data-field="' + name + '">' + options + '</select></div>';
        }
        return '<div class="aics-field"><label class="aics-field-label" for="aics-field-' + name + '">'
          + escapeHtml(field.label) + '</label><input class="aics-input" id="aics-field-' + name
          + '" data-field="' + name + '" type="text" value="' + escapeHtml(field.value || '') + '"></div>';
      }).join('');
      return (group.title ? '<p class="aics-field-label">' + escapeHtml(group.title) + '</p>' : '') + fields;
    }).join('') + '</div></details>';
}

/**
 * Sticky (mobile) / inline (desktop) command bar around the stage actions.
 */
export function renderCommandBar({ canGenerate = true, canApprove = false, approved = false, note = '' } = {}) {
  return '<div class="aics-command-bar" data-command-bar="true">'
    + renderModelActions({ canGenerate, canApprove, approved })
    + (note ? '<p class="aics-command-bar-note">' + escapeHtml(note) + '</p>' : '')
    + '</div>';
}

/**
 * Compact stage switcher for small screens (nav tabs stay for >=768px).
 * models: [{ modelId, label, enabled }]
 */
export function renderModelSelect({ models, activeModel }) {
  const list = Array.isArray(models) ? models : [];
  const options = list.map((model) => {
    const selected = model.modelId === activeModel ? ' selected' : '';
    const disabled = model.enabled === false ? ' disabled' : '';
    return '<option value="' + escapeHtml(model.modelId) + '"' + selected + disabled + '>'
      + escapeHtml(model.modelId + ' · ' + model.label) + '</option>';
  }).join('');
  return '<div class="aics-model-select"><label class="aics-field-label" for="aics-model-select">Model အဆင့်</label>'
    + '<select class="aics-select" id="aics-model-select" data-model-select="true">' + options + '</select></div>';
}

/**
 * Result pane. artifact: { id, version, hash, state, content }
 */
export function renderResultPane({ modelId, outputKind, artifact, emptyHint }) {
  const head = '<div class="aics-result-meta"><span>' + escapeHtml(modelId) + '</span>'
    + '<span>' + escapeHtml(outputKind || '') + '</span></div>';
  if (!artifact) {
    return '<section class="aics-result" data-model="' + escapeHtml(modelId) + '" data-empty="true">'
      + head + '<div class="aics-empty">' + escapeHtml(emptyHint || 'ဤအဆင့်အတွက် ရလဒ် မရှိသေးပါ။') + '</div></section>';
  }
  const meta = '<div class="aics-result-meta"><span>v' + escapeHtml(artifact.version || 1) + '</span>'
    + '<span>' + escapeHtml(artifact.state || 'generated') + '</span>'
    + (artifact.hash ? '<span>' + escapeHtml(String(artifact.hash).slice(0, 10)) + '…</span>' : '') + '</div>';
  return '<section class="aics-result" data-model="' + escapeHtml(modelId) + '" data-empty="false"'
    + (artifact.id ? ' data-artifact-id="' + escapeHtml(artifact.id) + '"' : '') + '>'
    + head + meta + '<pre class="aics-result-body">' + escapeHtml(artifact.content || '') + '</pre></section>';
}
