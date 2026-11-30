const STATUS_LABELS = Object.freeze({
  empty: 'Empty', ready: 'Ready', generating: 'Generating', generated: 'Generated',
  editing: 'Editing', approved: 'Approved', stale: 'Stale', error: 'Error',
});
export function renderStatus({ state } = {}) {
  const status = Object.prototype.hasOwnProperty.call(STATUS_LABELS, state) ? state : 'error';
  return '<span class="aics-status" data-status="' + status + '" aria-label="Status: '
    + STATUS_LABELS[status] + '">' + STATUS_LABELS[status] + '</span>';
}
