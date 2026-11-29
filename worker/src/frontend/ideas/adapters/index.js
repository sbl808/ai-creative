// Idea → Studio draft adapter registry.
// Each adapter owns the draft shape for exactly one target, so the page no
// longer hardcodes five Studio schemas.
import { contentAdapter } from './content.js';
import { shortAdapter } from './short.js';
import { imageAdapter } from './image.js';
import { voiceAdapter } from './voice.js';
import { shopAdapter } from './shop.js';

const ADAPTERS = Object.freeze({
  content: contentAdapter,
  short: shortAdapter,
  image: imageAdapter,
  voice: voiceAdapter,
  shop: shopAdapter,
});

export function getIdeaDraftAdapter(studio) {
  return ADAPTERS[String(studio || '').toLowerCase()] || null;
}

export function listIdeaDraftAdapterIds() {
  return Object.keys(ADAPTERS);
}
