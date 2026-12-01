// AI Creative Studio — shared design-system foundation
// Presentation-only tokens and accessibility defaults. Keep feature logic in its owning page.
export const AICS_DESIGN_SYSTEM_CSS = `<style>
:root {
  --aics-ds-space-1: 4px;
  --aics-ds-space-2: 8px;
  --aics-ds-space-3: 12px;
  --aics-ds-space-4: 16px;
  --aics-ds-space-5: 20px;
  --aics-ds-space-6: 24px;
  --aics-ds-radius-sm: 8px;
  --aics-ds-radius-md: 12px;
  --aics-ds-radius-lg: 16px;
  --aics-ds-focus: #818cf8;
  --aics-ds-motion-fast: 120ms;
  --aics-ds-motion-normal: 180ms;
  --aics-ds-touch-target: 44px;
  /* Semantic aliases used by the existing shared shell and settings UI. */
  --aics-radius-sm: var(--aics-ds-radius-sm);
  --aics-radius-md: var(--aics-ds-radius-md);
  --aics-radius-lg: var(--aics-ds-radius-lg);
  --aics-focus: rgba(129, 140, 248, .32);
}
:where(a, button, input, select, textarea, summary, [role="button"], [tabindex]):focus-visible {
  outline: 3px solid var(--aics-ds-focus);
  outline-offset: 2px;
}
:where(button, input, select, textarea) {
  font: inherit;
}
:where(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), select, textarea) {
  max-width: 100%;
  border-radius: var(--aics-ds-radius-sm);
}
:where(button, input[type="button"], input[type="submit"], input[type="reset"], [role="button"]) {
  touch-action: manipulation;
}
:where(img, video, canvas) {
  max-width: 100%;
}
/* Keep shared content surfaces aligned without replacing page-specific colors. */
.studio-card, .project-card, .creation-card, .card {
  border-radius: var(--aics-ds-radius-lg);
}
button, .btn, [role="button"], .nav-item, .nav-btn, .side-btn {
  transition-duration: var(--aics-ds-motion-fast);
}
.aics-app, .aics-app .layout, .aics-app .main, .aics-app .aics-main, .aics-app .aics-work {
  min-width: 0;
}
@media (max-width: 480px) {
  .aics-app :where(pre, code) {
    overflow-wrap: anywhere;
  }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}
/* --- CSP: inline style attributes replaced by utilities (see docs/idea-workspace/csp-style-attributes.md) --- */
.aics-app .u-hidden { display: none !important; }
.aics-app .u-justify-center { justify-content: center !important; }
.aics-app .u-row { display: flex !important; gap: 8px !important; }
.aics-app .u-row-between { display: flex !important; gap: 8px !important; align-items: center !important; justify-content: space-between !important; flex-wrap: wrap !important; }
.aics-app .u-bar { display: flex !important; flex-wrap: wrap !important; gap: 8px !important; align-items: center !important; justify-content: space-between !important; }
.aics-app .u-toolbar { display: flex !important; flex-wrap: wrap !important; gap: 8px !important; margin: 16px 0 24px !important; }
.aics-app .u-stack { display: flex !important; flex-direction: column !important; gap: 10px !important; }
.aics-app .u-meta { font-size: 12px !important; opacity: .75 !important; }
.aics-app .u-note { font-size: 13px !important; opacity: .8 !important; margin: 0 0 10px !important; }
.aics-app .u-heading { font-size: 17px !important; margin-bottom: 8px !important; }
.aics-app .u-heading-sm { font-size: 15px !important; margin: 18px 0 6px !important; }
.aics-app .u-heading-sm-tight { font-size: 15px !important; margin-bottom: 6px !important; }
.aics-app .u-text-dim { color: var(--text3) !important; }
.aics-app .u-text-warning { color: var(--warning) !important; }
.aics-app .u-link-cyan { color: var(--cyan) !important; text-decoration: underline !important; }
.aics-app .u-underline { text-decoration: underline !important; }
.aics-app .u-span-all { grid-column: 1 / -1 !important; }
.aics-app .u-divider { height: 1px !important; background: var(--border) !important; margin: 24px 0 !important; }
.aics-app .u-no-rule { border-top: none !important; padding-top: 0 !important; }
.aics-app .u-empty { padding: 40px !important; text-align: center !important; }
.aics-app .u-card-note { padding: 14px !important; border: 1px solid var(--border) !important; border-radius: 10px !important; background: var(--card2) !important; margin-top: 12px !important; }
.aics-app .u-subtitle-input { display: block !important; width: 100% !important; max-width: 100% !important; min-height: 44px !important; padding: 10px 12px !important; border: 1px solid var(--subtitle-border-strong) !important; border-radius: 8px !important; background: var(--subtitle-subtle) !important; color: var(--subtitle-text) !important; font: inherit !important; }
.aics-app .u-min-h-64 { min-height: 64px !important; }
.aics-app .u-min-h-70 { min-height: 70px !important; }
.aics-app .u-min-h-130 { min-height: 130px !important; }
.aics-app .u-mt-2 { margin-top: 2px !important; }
.aics-app .u-mt-4 { margin-top: 4px !important; }
.aics-app .u-mt-8 { margin-top: 8px !important; }
.aics-app .u-mt-10 { margin-top: 10px !important; }
.aics-app .u-mt-12 { margin-top: 12px !important; }
.aics-app .u-mt-14 { margin-top: 14px !important; }
.aics-app .u-mt-18 { margin-top: 18px !important; }
.aics-app .u-mb-0 { margin-bottom: 0 !important; }
.aics-app .u-mb-12 { margin-bottom: 12px !important; }
.aics-app .u-mb-14 { margin-bottom: 14px !important; }
.aics-app .u-mb-18 { margin-bottom: 18px !important; }
.aics-app .u-my-16 { margin: 16px 0 !important; }

</style>`;

// Studio-only visual contract. Injected only by renderSidebar({ variant: 'studio' })
// so Home, Creations, Settings, and Admin retain their existing presentation.
export const AICS_STUDIO_UI_CSS = `<style>
.aics-app {
  --aics-studio-control-radius: var(--aics-ds-radius-sm);
  --aics-studio-surface-radius: var(--aics-ds-radius-md);
}
.aics-app .aics-work :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), select, textarea, .result-text, .result-textarea, .srt-editable, .shop-result) {
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  border-radius: var(--aics-studio-control-radius);
}
.aics-app .aics-work :is(.card, .vcard, .mode-card, .choice-card, .result-card, .final-char-card, .final-scene-card, .conditional-fields, .adv-panel, .adv-grid, .audio-box, .source-note, .status-list, .aics-out-hub, .aics-out-card, .shop-out-hub) {
  border-radius: var(--aics-studio-surface-radius);
}
.aics-app .aics-work :is(button, .btn, [role="button"], .choice-card, .vchip, .type-chip, .gender-opt) {
  touch-action: manipulation;
  transition-duration: var(--aics-ds-motion-fast);
}
.aics-app .aics-work :is(.btn, .btn-primary, .btn-secondary, .btn-purple, .btn-green, .btn-orange, .btn-sm, .primary, .secondary, .purple, .ghost, .success, .danger) {
  min-height: var(--aics-ds-touch-target);
  max-width: 100%;
  overflow-wrap: anywhere;
}
.aics-app .aics-work :is(button, input, select, textarea, a, summary, [role="button"], [tabindex]):focus-visible {
  outline: 3px solid var(--aics-ds-focus);
  outline-offset: 2px;
}
.aics-app .aics-work :is(.btn-row, .top-actions, .dir-row, .btn-group, .chat-input-row) {
  min-width: 0;
  flex-wrap: wrap;
}
.aics-app .aics-work :is(img, video, canvas, audio) {
  max-width: 100%;
}
.aics-app .aics-stepper {
  min-width: 0;
  max-width: 100%;
  overscroll-behavior-x: contain;
}
@media (max-width: 600px) {
  .aics-app .aics-work :is(.choice-grid, .mode-grid, .seg, .shop-out-cards, .branch-action-grid) {
    grid-template-columns: minmax(0, 1fr);
  }
  .aics-app .aics-work :is(.btn-row, .top-actions) > .btn {
    flex: 1 1 100%;
  }
}
</style>`;
