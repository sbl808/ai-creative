// Shared stage-handler kit (Phase B T10).
// Studios own the mapping; this only wraps it with the browser fetch/token plumbing,
// so every stage handler has the same contract: window.AICS_STAGE_HANDLERS[studio].generate.
export function handlerScript(studioId, mapper) {
  const mapSource = String(mapper);
  return `(function () {
  window.AICS_STAGE_HANDLERS = window.AICS_STAGE_HANDLERS || {};
  window.AICS_STAGE_HANDLERS['${studioId}'] = window.AICS_STAGE_HANDLERS['${studioId}'] || {};
  var map = ${mapSource};
  window.AICS_STAGE_HANDLERS['${studioId}'].generate = function (input) {
    var req;
    try { req = map(input || {}); } catch (error) { return Promise.reject(error); }
    var token = '';
    try { token = localStorage.getItem('aics_token') || ''; } catch (error) { token = ''; }
    return fetch(req.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      body: JSON.stringify(req.body || {})
    }).then(function (response) {
      return response.json().catch(function () { return { ok: false, error: 'invalid_response' }; });
    }).then(function (data) {
      if (!data || data.error) throw new Error((data && (data.error || data.detail)) || '${studioId}_error');
      return { text: String(data.output || data.result || data.text || ''), meta: data };
    });
  };
})();`;
}

/** Helpers shared by the per-studio mappers (pure, safe in the browser too). */
export function upstreamTextOf(upstream) {
  const payload = (upstream && upstream.payload) || {};
  return String(payload.text || payload.output || '').trim();
}

export function composeIdea(lines) {
  return lines.filter(Boolean).join('\n');
}
