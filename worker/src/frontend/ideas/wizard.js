export const IDEA_WIZARD_STEPS = ['category', 'brief', 'review', 'generate'];

export const IDEA_WIZARD_LABELS = [
  'အဆင့် ၁ — Idea အမျိုးအစား',
  'အဆင့် ၂ — Brief အချက်အလက်',
  'အဆင့် ၃ — ပြန်စစ်ရန်',
  'အဆင့် ၄ — Idea ထုတ်ရန်',
];

export const IDEA_AI_NOTICE = Object.freeze({
  my: 'AI ဖြင့် Idea ထုတ်သောအခါ သင်ရေးထားသည့် Brief စာသားကို Gemini ထံ ပို့ပါမည်။ ရလဒ်ကို သင့် browser ထဲ (IndexedDB) မှာသာ သိမ်းပြီး ဆာဗာတွင် မသိမ်းပါ။ လျှို့ဝှက်အချက်အလက် မထည့်ပါနှင့်။',
  'zh-CN': '用 AI 生成 Idea 时，你填写的 Brief 文本会发送给 Gemini。结果只保存在你的浏览器（IndexedDB），不会存在服务器上。请不要填写机密信息。',
  en: 'When generating ideas with AI, the brief text you wrote is sent to Gemini. Results are saved only in your browser (IndexedDB), not on the server. Do not include confidential details.'
});

export function ideaAiNoticeText(locale) {
  const key = String(locale || 'my');
  return IDEA_AI_NOTICE[key] || IDEA_AI_NOTICE.my;
}

export function ideaWizardScript() {
  return String.raw`<script>
(function () {
  'use strict';
  var STEPS = ${JSON.stringify(IDEA_WIZARD_STEPS)};
  var LABELS = ${JSON.stringify(IDEA_WIZARD_LABELS)};
  var AI_NOTICE = ${JSON.stringify(IDEA_AI_NOTICE)};
  var step = 1;

  function el(id) { return document.getElementById(id); }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nodes(selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); }

  function category() { return (el('ideaCategory') || {}).value || 'story'; }

  function locale() {
    try {
      if (window.AICS_I18N && window.AICS_I18N.getLocale) return window.AICS_I18N.getLocale();
    } catch (error) {}
    return document.documentElement.getAttribute('lang') || 'my';
  }

  function mountAiNotice() {
    var host = document.querySelector('[data-step="4"]');
    if (!host || host.getAttribute('data-ai-notice')) return;
    var text = AI_NOTICE[locale()] || AI_NOTICE.my;
    var box = document.createElement('p');
    box.className = 'ai-notice';
    box.setAttribute('data-ai-notice', 'gemini');
    box.setAttribute('role', 'note');
    box.textContent = text;
    host.insertBefore(box, host.firstChild);
  }

  function renderReview() {
    var target = el('wizardReview');
    if (!target) return;
    var forms = window.AICS_IDEA_FORMS;
    if (!forms) { target.innerHTML = '<p class="muted">Form မရရှိပါ။</p>'; return; }
    var data = forms.read(category());
    var rows = Object.keys(data).map(function (key) {
      return '<p><span class="muted small">' + esc(key) + '</span><br>' + esc(data[key]) + '</p>';
    }).join('');
    target.innerHTML = rows || '<p class="muted">အချက်အလက် မရှိပါ။</p>';
  }

  function paint() {
    nodes('[data-step]').forEach(function (section) {
      section.hidden = Number(section.getAttribute('data-step')) !== step;
    });
    var count = el('wizardCount');
    if (count) count.textContent = step + ' / ' + STEPS.length;
    var fill = el('wizardFill');
    if (fill) fill.style.width = Math.round((step / STEPS.length) * 100) + '%';
    var label = el('wizardLabel');
    if (label) label.textContent = LABELS[step - 1] || '';
  }

  function go(next) {
    var target = Math.max(1, Math.min(STEPS.length, Number(next) || 1));
    if (target > step && step === 2) {
      var forms = window.AICS_IDEA_FORMS;
      var check = forms && forms.validate(category());
      if (!check || !check.ok) {
        if (window.AICS_IDEA_WIZARD.onInvalid) window.AICS_IDEA_WIZARD.onInvalid(check && check.label);
        return false;
      }
    }
    step = target;
    paint();
    if (step === 3) renderReview();
    if (window.AICS_IDEA_WIZARD.onStep) window.AICS_IDEA_WIZARD.onStep(step);
    return true;
  }

  window.AICS_IDEA_WIZARD = {
    count: STEPS.length,
    labels: LABELS,
    go: go,
    step: function () { return step; },
    reset: function () { go(1); },
    onStep: null,
    onInvalid: null,
  };

  nodes('[data-wizard-next]').forEach(function (btn) {
    btn.addEventListener('click', function () { go(step + 1); });
  });
  nodes('[data-wizard-prev]').forEach(function (btn) {
    btn.addEventListener('click', function () { go(step - 1); });
  });

  mountAiNotice();
  paint();
})();
</script>`;
}

export function ideaWizardStyle() {
  return `.wizard-track{height:6px;background:#1b2740;border-radius:99px;overflow:hidden;margin:10px 0 6px}
#wizardFill{display:block;height:100%;width:25%;background:var(--cyan);transition:width .2s ease}
.wizard-count{font-size:13px;color:var(--muted);font-weight:400}
.wizard-label{margin:0 0 6px;color:var(--muted);font-size:13px}
.ai-notice{margin:0 0 10px;padding:8px 10px;border:1px solid #2a3a58;border-radius:8px;background:#111c30;color:var(--muted);font-size:12px;line-height:1.5}`;
}
