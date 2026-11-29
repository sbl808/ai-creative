// Idea Workspace — category-driven browser UI.
import { renderSidebar, sidebarScript } from './shared.js';
import { ideaFormsScript } from './ideas/forms.js';
import { legacyIdeaMigrationPanelHtml, legacyIdeaMigrationScript } from './ideas/legacy-migration.js';
import { IDEA_CATEGORIES } from './ideas/categories.js';
import { ideaTargetView } from './ideas/targets.js';
import { getIdeaDraftAdapter } from './ideas/adapters/index.js';
import { ideaWizardScript, ideaWizardStyle } from './ideas/wizard.js';

// Embed server-side data in the page without letting it close the script tag.
function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
