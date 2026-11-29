export const IDEA_WIZARD_STEPS = ['category', 'brief', 'review', 'generate'];

export const IDEA_WIZARD_LABELS = [
  'အဆင့် ၁ — Idea အမျိုးအစား',
  'အဆင့် ၂ — Brief အချက်အလက်',
  'အဆင့် ၃ — ပြန်စစ်ရန်',
  'အဆင့် ၄ — Idea ထုတ်ရန်',
];

export function ideaWizardScript() {
  return String.raw`<script>
(function () {
  'use strict';
  var STEPS = ${JSON.stringify(IDEA_WIZARD_STEPS)};
  var LABELS = ${JSON.stringify(IDEA_WIZARD_LABELS)};
  var step = 1;

  function el(id) { return document.getElementById(id); }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nodes(selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); }

  function category() { return (el('ideaCategory') || {}).value || 'story'; }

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

  paint();
})();
</script>`;
}

export function ideaWizardStyle() {
  return `.wizard-track{height:6px;background:#1b2740;border-radius:99px;overflow:hidden;margin:10px 0 6px}
#wizardFill{display:block;height:100%;width:25%;background:var(--cyan);transition:width .2s ease}
.wizard-count{font-size:13px;color:var(--muted);font-weight:400}
.wizard-label{margin:0 0 6px;color:var(--muted);font-size:13px}`;
}
