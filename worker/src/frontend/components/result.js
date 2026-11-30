function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
export function renderResultPane({ modelId, outputKind, artifact, emptyHint } = {}) {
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
