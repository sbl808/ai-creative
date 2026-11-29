// Plan client (Phase B T8) — browser glue for the shared production plans.
// The server never stores the result (H6): this client writes it to IndexedDB
// through window.AICS_PLANS (created by storage/models.js).
export function planClientScript() {
  return String.raw`window.AICS_PLAN_CLIENT = {
  run: function (plan) {
    plan = plan || {};
    var token = '';
    try { token = localStorage.getItem('aics_token') || ''; } catch (error) { token = ''; }
    var planId = String(plan.planId || '');
    var store = window.AICS_PLANS && planId ? window.AICS_PLANS.create({
      planId: planId,
      studioId: plan.studioId,
      attachTo: plan.attachTo || '',
      config: plan.config || {}
    }) : Promise.resolve(null);

    return store.then(function (record) {
      var body = {
        planId: planId,
        studioId: plan.studioId,
        attachTo: plan.attachTo || '',
        config: plan.config || {},
        prompt: plan.prompt,
        text: plan.text,
        audioBase64: plan.audioBase64,
        apiKey: plan.apiKey || '',
        model: plan.model || ''
      };
      return fetch('/api/production-plans/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify(body)
      }).then(function (response) {
        return response.json().catch(function () { return { ok: false, error: 'invalid_response' }; });
      }).then(function (data) {
        if (!data || !data.ok) {
          return { ok: false, error: (data && data.error) || 'plan_failed', record: record };
        }
        var saving = record && window.AICS_PLANS && window.AICS_PLANS.saveResult
          ? window.AICS_PLANS.saveResult(record.id, data.result).catch(function () { return null; })
          : Promise.resolve(null);
        return saving.then(function () {
          return { ok: true, planId: planId, result: data.result, record: record };
        });
      });
    });
  }
};
`;
}
