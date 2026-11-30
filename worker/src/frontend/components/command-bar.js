function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
/** actions must come from the internal model action renderer, never CMS HTML. */
export function renderCommandBar({ actions = '', note = '' } = {}) {
  return '<div class="aics-command-bar" data-command-bar="true">' + actions
    + (note ? '<p class="aics-command-bar-note">' + escapeHtml(note) + '</p>' : '') + '</div>';
}
