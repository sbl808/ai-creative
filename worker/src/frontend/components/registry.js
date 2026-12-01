import { renderInputField, renderSelectField } from './fields.js';
import { renderAccordion } from './accordion.js';
import { renderCommandBar } from './command-bar.js';
import { renderResultPane } from './result.js';
import { renderStatus } from './status.js';
const COMPONENTS = Object.freeze({
  input: renderInputField, select: renderSelectField, accordion: renderAccordion,
  commandBar: renderCommandBar, result: renderResultPane, status: renderStatus,
});
export const COMPONENT_TYPES = Object.freeze(Object.keys(COMPONENTS));
export function hasComponent(type) {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(COMPONENTS, type);
}
/** Render only registered component types; CMS data cannot supply HTML or callbacks. */
export function renderComponent(type, props = {}) {
  if (!hasComponent(type)) throw new TypeError('Unsupported UI component: ' + String(type));
  return COMPONENTS[type](props || {});
}
export function renderFieldList(fields) {
  const list = Array.isArray(fields) ? fields : [];
  return list.map((field) => {
    const type = field && field.type === 'select' ? 'select' : 'input';
    if (field && field.type !== undefined && !['text', 'textarea', 'select'].includes(field.type)) {
      throw new TypeError('Unsupported field type: ' + String(field.type));
    }
    return renderComponent(type, field);
  }).join('');
}
