import assert from 'node:assert/strict';
import { COMPONENT_TYPES, hasComponent, renderComponent, renderFieldList } from '../worker/src/frontend/components/registry.js';
import { renderAccordion } from '../worker/src/frontend/components/accordion.js';
import { renderCommandBar } from '../worker/src/frontend/components/command-bar.js';
import { renderResultPane } from '../worker/src/frontend/components/result.js';
import { renderStatus } from '../worker/src/frontend/components/status.js';
import {
  renderStageFields, renderAdvancedSection, renderCommandBar as renderStageCommandBar,
  renderResultPane as renderStageResultPane, renderWorkflowNav,
} from '../worker/src/frontend/models/model-shell.js';
assert.deepEqual(COMPONENT_TYPES, ['input', 'select', 'accordion', 'commandBar', 'result', 'status']);
assert.equal(hasComponent('input'), true);
assert.equal(hasComponent('script'), false);
assert.throws(() => renderComponent('script', {}), /Unsupported UI component/);
assert.throws(() => renderFieldList([{ name: 'x', label: 'X', type: 'html' }]), /Unsupported field type/);
const injected = '" onfocus="alert(1) <script>bad</script>';
const input = renderFieldList([{ name: 'title', label: injected, type: 'text', value: injected }]);
assert.doesNotMatch(input, /<script>/);
assert.match(input, /&lt;script&gt;bad&lt;\/script&gt;/);
assert.match(input, /type="text"/);
const select = renderFieldList([{ name: 'tone', label: 'Tone', type: 'select', value: 'warm', options: [{ value: 'warm', label: injected }] }]);
assert.match(select, /<select/);
assert.match(select, /selected/);
assert.doesNotMatch(select, /<script>/);
assert.match(renderAccordion({ title: injected, content: '<p>trusted component</p>' }), /&lt;script&gt;/);
assert.match(renderCommandBar({ actions: '<button>go</button>', note: injected }), /&lt;script&gt;/);
assert.match(renderResultPane({ modelId: 'M1', outputKind: 'text', artifact: { content: injected } }), /&lt;script&gt;/);
assert.match(renderStatus({ state: 'approved' }), /data-status="approved"/);
assert.match(renderStatus({ state: 'untrusted' }), /data-status="error"/);
assert.equal(renderStageFields({ modelId: 'M2', fields: [{ name: 'x', label: 'X' }] }), '');
assert.match(renderStageFields({ modelId: 'M1', fields: [{ name: 'x', label: 'X', type: 'text' }] }), /data-field="x"/);
assert.match(renderAdvancedSection({ groups: [{ title: 'Options', fields: [{ name: 'tone', label: 'Tone', type: 'select', options: ['warm'] }] }] }), /data-advanced="true"/);
assert.match(renderStageCommandBar({ note: injected }), /data-command-bar="true"/);
assert.match(renderStageResultPane({ modelId: 'M1', outputKind: 'text', artifact: { content: injected } }), /data-empty="false"/);
assert.match(renderWorkflowNav({ models: [{ modelId: 'M1', label: 'Input' }], activeModel: 'M1', states: { M1: 'approved' } }), /data-status="approved"/);
console.log('component-registry-test: all checks passed');
