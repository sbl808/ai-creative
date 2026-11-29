// ============================================================
// AI CREATIVE STUDIO — STUDIO REGISTRY  (Phase 2 — App Shell)
// ------------------------------------------------------------
// ဤနေရာသည် Studio အားလုံး၏ တစ်ခုတည်းသော အရင်းအမြစ် (Single Source of Truth) ဖြစ်သည်။
// Studio အသစ် (Music / Video / Podcast ...) ထည့်ရန် — ဤဖိုင်၌ Entry တစ်ခုသာ ထည့်ပါ။
// Sidebar / Route / Admin တို့ကို ဤ Registry မှ အလိုအလျောက် ယူပါမည်။
// (Phase 4 တွင် Admin က Studio ON/OFF လုပ်နိုင်ရန် DB (studio_settings) နှင့် ချိတ်ပါမည်။)
// ============================================================

export const STUDIO_REGISTRY = {
  story: {
    id: 'story',
    name: 'Story Studio',
    nameMy: 'ဇာတ်လမ်း',
    icon: '📖',
    route: '/app/story',
    component: 'StoryStudio',
    enabled: true,
  },
  content: {
    id: 'content',
    name: 'Content Studio',
    nameMy: 'ကွန်တင့်',
    icon: '✍️',
    route: '/app/content',
    component: 'ContentStudio',
    enabled: true,
  },
  short: {
    id: 'short',
    name: 'Short Studio',
    nameMy: 'ရှော့တ်',
    icon: '🎬',
    route: '/app/short',
    component: 'ShortStudio',
    enabled: true,
  },
  image: {
    id: 'image',
    name: 'Image Studio',
    nameMy: 'ဓာတ်ပုံ',
    icon: '🖼️',
    route: '/app/image',
    component: 'ImageStudio',
    enabled: true,
  },
  voice: {
    id: 'voice',
    name: 'Voice Studio',
    nameMy: 'အသံ',
    icon: '🎙️',
    route: '/app/voice',
    component: 'VoiceStudio',
    enabled: true,
  },
  subtitle: {
    id: 'subtitle',
    name: 'Subtitle Studio',
    nameMy: 'စာတန်းထိုး',
    icon: '💬',
    route: '/app/subtitle',
    component: 'SubtitleStudio',
    enabled: true,
  },
  shop: {
    id: 'shop',
    name: 'Shop Studio',
    nameMy: 'ဈေး',
    icon: '🛒',
    route: '/app/shop',
    component: 'ShopStudio',
    enabled: true,
  },
};

// Universal 3-Model stages per Studio (Phase 3 — additive).
// enabled=false ဖြစ်နေသမျှ လက်ရှိ UI/API မပြောင်း။ Pilot လုပ်သည့်အခါ
// Studio တစ်ခုချင်းစီတွင် true ပြောင်းရုံဖြင့် Model 1/2/3 ပေါ်လာမည်။
export const STUDIO_MODEL_STAGES = {
  story: {
    // Phase 6 pilot: Story is the first studio with the 3-model flow switched on.
    m1: { enabled: true, outputKind: 'story_brief' },
    m2: { enabled: true, outputKind: 'story_script' },
    m3: { enabled: true, outputKind: 'video_plan_v1' },
  },
  content: {
    // Phase 8 pilot: Content mirrors the Story 3-model flow.
    m1: { enabled: true, outputKind: 'content_brief' },
    m2: { enabled: true, outputKind: 'content_script' },
    m3: { enabled: true, outputKind: 'video_plan_v1' },
  },
  short: {
    // Phase 8 rollout: Short joins the 3-model flow.
    m1: { enabled: true, outputKind: 'short_brief' },
    m2: { enabled: true, outputKind: 'short_script' },
    m3: { enabled: true, outputKind: 'video_plan_v1' },
  },
  image: {
    // Phase 8 rollout: Image uses a production plan as Model 3.
    m1: { enabled: true, outputKind: 'image_brief' },
    m2: { enabled: true, outputKind: 'image_prompt_set' },
    m3: { enabled: true, outputKind: 'image_production_plan' },
  },
  voice: {
    // Phase 8 rollout: Voice uses a production plan as Model 3.
    m1: { enabled: true, outputKind: 'voice_brief' },
    m2: { enabled: true, outputKind: 'voice_script' },
    m3: { enabled: true, outputKind: 'voice_production_plan' },
  },
  subtitle: {
    m1: { enabled: false, outputKind: 'subtitle_source' },
    m2: { enabled: false, outputKind: 'transcript_script' },
    m3: { enabled: false, outputKind: 'subtitle_production_plan' },
  },
  shop: {
    // Phase 8 rollout: Shop joins the 3-model flow (video plan branch).
    m1: { enabled: true, outputKind: 'product_brief' },
    m2: { enabled: true, outputKind: 'shop_script' },
    m3: { enabled: true, outputKind: 'video_plan_v1' },
  },
};

export function getStudioModelStages(id) {
  return STUDIO_MODEL_STAGES[id] || null;
}

// Sidebar တွင် ပြသမည့် Studio အစဉ်
export const STUDIO_ORDER = ['story', 'content', 'short', 'image', 'voice', 'subtitle', 'shop'];

// Site Links — Telegram / Facebook (တစ်နေရာတည်းမှ ပြင်နိုင်ရန်)
// ⚠️ ဤနေရာတွင်သာ သင့် Real Link များ ထည့်ပါ — Sidebar အားလုံးတွင် အလိုအလျောက် ပြောင်းပါမည်
export const SITE_LINKS = {
  telegram: 'https://t.me/PASTE_YOUR_TELEGRAM_USERNAME_HERE',
  facebook: 'https://facebook.com/YOUR_PAGE_HERE',
};

export function getStudio(id) {
  return STUDIO_REGISTRY[id] || null;
}

export function isStudioEnabled(id) {
  const s = STUDIO_REGISTRY[id];
  return !!(s && s.enabled);
}

// Enabled ဖြစ်သော Studio များကို အစဉ်လိုက် ပြန်ပေးသည်
export function listEnabledStudios() {
  return STUDIO_ORDER.map((id) => STUDIO_REGISTRY[id]).filter((s) => s && s.enabled);
}
