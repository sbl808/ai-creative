import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../worker/src/frontend/studios/short/actions.js', import.meta.url), 'utf8');

function blockBetween(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(start, -1, 'expected source block start: ' + startMarker);
  assert.notEqual(end, -1, 'expected source block end: ' + endMarker);
  return source.slice(start, end);
}

const pngHelper = blockBetween('function shortPngDataUrl(value){', '\nfunction shortAppendText');
const safeDomHelpers = blockBetween('function shortAppendText', '\nfunction renderFinalResult');
const renderer = blockBetween('function renderFinalResult(){', '\n// ===================== Copy / Save / Export');
const imageActions = blockBetween('function generateCharImage(idx){', '\n// ===================== Result Text / Export');

assert.match(pngHelper, /data:image\/png;base64,/);
assert.match(pngHelper, /signature=\[137,80,78,71,13,10,26,10\]/);
assert.match(pngHelper, /atob\(payload\)/);
assert.match(pngHelper, /payload\.length%4!==0/);
assert.doesNotMatch(pngHelper, /image\/\[\^/);

assert.match(safeDomHelpers, /textContent=value/);
assert.match(safeDomHelpers, /image\.src=src/);
assert.match(safeDomHelpers, /link\.href=src/);
assert.match(safeDomHelpers, /area\.replaceChildren\(\)/);

for (const [name, block] of [['renderFinalResult', renderer], ['generated image actions', imageActions]]) {
  assert.doesNotMatch(block, /\.innerHTML\s*=|insertAdjacentHTML|outerHTML/, name + ' must not parse HTML strings');
}

assert.match(safeDomHelpers, /shortPngDataUrl\(value\)/);
assert.match(renderer, /imgCache\['char_'\+i\]/);
assert.match(renderer, /imgCache\['env_'\+j\]/);
assert.match(imageActions, /data\.mimeType==='image\/png'/);
assert.match(imageActions, /shortPngDataUrl\(data\.data\)/);
assert.match(imageActions, /autoSaveImgCache\(\)/);

const decodePng = vm.runInNewContext(pngHelper + '\nshortPngDataUrl', { atob });
const validPng = 'iVBORw0KGgo=';
assert.equal(decodePng(validPng), 'data:image/png;base64,' + validPng);
assert.equal(decodePng('data:image/png;base64,' + validPng), 'data:image/png;base64,' + validPng);
assert.equal(decodePng('data:image/jpeg;base64,' + validPng), '');
assert.equal(decodePng('data:image/svg+xml;base64,' + validPng), '');
assert.equal(decodePng('data:image/png;base64,PHN2Zz4='), '');
assert.equal(decodePng('javascript:alert(1)'), '');
assert.equal(decodePng('%%%not-base64%%%'), '');

console.log('Short Studio safe image rendering contract: PASS');
