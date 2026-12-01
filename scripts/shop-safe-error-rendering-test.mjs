#!/usr/bin/env node
/**
 * Shop Studio safe step-error rendering contract.
 * Run: node --experimental-default-type=module scripts/shop-safe-error-rendering-test.mjs
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { HELPERS_SCRIPT } from '../worker/src/frontend/studios/shop/helpers.js';

const helperMatch = HELPERS_SCRIPT.match(/function showStepError\\(id,rid,msg\\)\\s*\\{[\\s\\S]*?\\n\\}/);
assert.ok(helperMatch, 'Shop helpers must define showStepError');

class FakeElement {
  constructor(tagName = 'div', text = '') {
    this.tagName = tagName.toUpperCase();
    this.nodeType = tagName === '#text' ? 3 : 1;
    this.textContent = text;
    this.children = [];
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      contains: (name) => this.classes.has(name)
    };
  }
  replaceChildren(...nodes) {
    this.children = [];
    for (const node of nodes) this.appendChild(node);
  }
  appendChild(node) {
    this.children.push(node);
    return node;
  }
}

const errorElement = new FakeElement();
const retryElement = new FakeElement();
const document = {
  getElementById(id) {
    if (id === 'stepErr') return errorElement;
    if (id === 'stepRetry') return retryElement;
    return null;
  },
  createElement(tagName) {
    return new FakeElement(tagName);
  },
  createTextNode(text) {
    return new FakeElement('#text', String(text));
  }
};

const showStepError = vm.runInNewContext('(' + helperMatch[0] + ')', { document });
const hostileText = '<img src=x onerror=alert(1)>';
showStepError('stepErr', 'stepRetry', 'Error\\n' + hostileText);

assert.equal(errorElement.children.length, 3, 'A line break must create a BR between text nodes');
assert.equal(errorElement.children[0].nodeType, 3);
assert.equal(errorElement.children[0].textContent, 'Error');
assert.equal(errorElement.children[1].tagName, 'BR');
assert.equal(errorElement.children[2].nodeType, 3);
assert.equal(errorElement.children[2].textContent, hostileText,
  'Untrusted markup must remain literal text, not parsed HTML');
assert.equal(errorElement.classList.contains('show'), true);
assert.equal(retryElement.classList.contains('show'), true);

showStepError('stepErr', 'stepRetry', 'First line\\nSecond line\\nThird line');
assert.equal(errorElement.children.filter((node) => node.tagName === 'BR').length, 2,
  'Multiple escaped newlines must preserve each line break');
assert.equal(errorElement.children.map((node) => node.textContent).filter(Boolean).join('|'),
  'First line|Second line|Third line');

showStepError('stepErr', 'stepRetry', 'Actual line 1\\nActual line 2'.replace('\\\\n', '\\n'));
assert.equal(errorElement.children.filter((node) => node.tagName === 'BR').length, 1,
  'Actual newline characters must also preserve line breaks');

assert.doesNotMatch(helperMatch[0], /innerHTML|insertAdjacentHTML|outerHTML/,
  'Step errors must not use HTML parsing sinks');
assert.match(helperMatch[0], /createTextNode/);
assert.match(helperMatch[0], /createElement\\('br'\\)/);

console.log('Shop Studio safe error rendering tests passed.');
