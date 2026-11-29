// Idea Workspace is a Creative Entry Point, not an eighth Studio: it renders in
// the app shell and adds one nav entry next to Home/History, without touching
// the Studio registry or the Studio card grid.
export const IDEA_ENTRY_LABELS = {
  nav: 'Idea Workspace',
  title: 'Idea Workspace',
};

export function ideaEntryScript() {
  return String.raw`<script>
(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  var nav = document.querySelector('.sidebar .sidebar-nav') ||
            document.querySelector('.sidebar-nav');
  if (!nav || nav.querySelector('[data-ideas-nav]')) return;
  var anchor = document.createElement('a');
  anchor.className = 'nav-item';
  anchor.href = '/app/ideas';
  anchor.setAttribute('data-ideas-nav', 'true');
  anchor.innerHTML = '<span class="nav-icon-circle">💡</span>' +
    '<span class="nav-text">' + ${JSON.stringify(IDEA_ENTRY_LABELS.nav)} + '</span>';
  var homeLink = nav.querySelector('a[href="/app"]');
  if (homeLink && homeLink.nextSibling) nav.insertBefore(anchor, homeLink.nextSibling);
  else nav.appendChild(anchor);
})();
</script>`;
}

export function ideaEntryCardHtml() {
  return '<a class="idea-entry" href="/app/ideas" data-ideas-entry="true">' +
    '<span class="idea-entry-icon">💡</span>' +
    '<span class="idea-entry-text"><strong>Idea Workspace</strong>' +
    '<small>Brief တစ်ခုမှ Idea ၃ ခု ထုတ်ပြီး Studio တစ်ခုကို ရွေးပါ</small></span>' +
    '<span class="idea-entry-cta">စတင်ရန် →</span></a>';
}

export function ideaEntryStyle() {
  return `.idea-entry{display:flex;align-items:center;gap:14px;padding:16px 18px;margin:14px 0 4px;border-radius:16px;border:1px solid #3a2f7a;background:linear-gradient(135deg,rgba(123,92,255,.18),rgba(0,229,255,.10));text-decoration:none;color:var(--text)}
.idea-entry:hover{border-color:var(--cyan)}
.idea-entry:focus-visible{outline:3px solid #818cf8;outline-offset:3px}
.idea-entry-icon{font-size:26px;flex-shrink:0}
.idea-entry-text{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
.idea-entry-text strong{font-size:15px}
.idea-entry-text small{color:var(--text2);font-size:12.5px;line-height:1.5}
.idea-entry-cta{color:var(--cyan);font-weight:700;font-size:13px;white-space:nowrap}
@media(max-width:767px){.idea-entry{padding:13px 14px}.idea-entry-text small{display:none}}`;
}
