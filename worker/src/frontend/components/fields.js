function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
export function renderInputField(field = {}) {
  const name = escapeHtml(field.name);
  const id = 'aics-field-' + name;
  const label = '<label class="aics-field-label" for="' + id + '">' + escapeHtml(field.label) + '</label>';
  if (field.type === 'textarea') {
    return '<div class="aics-field">' + label + '<textarea class="aics-textarea" id="' + id
      + '" data-field="' + name + '" rows="4" placeholder="' + escapeHtml(field.placeholder || '')
      + '">' + escapeHtml(field.value || '') + '</textarea></div>';
  }
  return '<div class="aics-field">' + label + '<input class="aics-input" id="' + id
    + '" data-field="' + name + '" type="text" placeholder="' + escapeHtml(field.placeholder || '')
    + '" value="' + escapeHtml(field.value || '') + '"></div>';
}
export function renderSelectField(field = {}) {
  const name = escapeHtml(field.name);
  const id = 'aics-field-' + name;
  const options = (Array.isArray(field.options) ? field.options : []).map((option) => {
    const value = typeof option === 'string' ? option : option && option.value;
    const label = typeof option === 'string' ? option : option && (option.label || option.value);
    const selected = String(field.value === undefined ? '' : field.value) === String(value) ? ' selected' : '';
    return '<option value="' + escapeHtml(value) + '"' + selected + '>' + escapeHtml(label) + '</option>';
  }).join('');
  return '<div class="aics-field"><label class="aics-field-label" for="' + id + '">'
    + escapeHtml(field.label) + '</label><select class="aics-select" id="' + id
    + '" data-field="' + name + '">' + options + '</select></div>';
}
