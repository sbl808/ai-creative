// Content Studio — stage configs (Phase B T10). Studio-owned schema; the shared
// shell only renders it. M1 owns the main input, M2/M3 take stage params.
export const STAGES = {
  m1: {
    title: 'M1 · အကြောင်းအရာ',
    subtitle: 'Content Idea၊ အမျိုးအစား၊ ပရိသတ် ဖြည့်ပါ။',
    fields: [
      { name: 'idea', label: 'အကြောင်းအရာ (Content Idea)', type: 'textarea', placeholder: 'ရေးလိုတဲ့ အကြောင်းအရာ' },
      { name: 'contentType', label: 'အမျိုးအစား (Content Type)', type: 'select', options: ['Social Media Post', 'Advertisement', 'Product Promotion', 'Marketing Copy', 'Blog Post', 'Article'], value: 'Social Media Post' },
      { name: 'audience', label: 'ပရိသတ် (Audience)', type: 'select', options: ['လူတိုင်း', 'လူငယ်', 'လူကြီး', 'ကလေး'], value: 'လူတိုင်း' },
      { name: 'tone', label: 'Tone', type: 'select', options: ['Professional', 'Friendly', 'Persuasive', 'Emotional', 'Creative', 'Casual'], value: 'Professional' },
      { name: 'language', label: 'ဘာသာစကား (Language)', type: 'select', options: ['မြန်မာ', 'English', 'မြန်မာ + English', 'Auto'], value: 'မြန်မာ' },
      { name: 'platform', label: 'Platform', type: 'select', options: ['Facebook', 'Instagram', 'TikTok', 'X (Twitter)', 'LinkedIn', 'YouTube'], value: 'Facebook' },
    ],
    emptyHint: 'Brief မထုတ်ရသေးပါ။',
    note: 'M1 ကို Approve လုပ်မှ M2 ဖွင့်မည်။',
  },
  m2: {
    title: 'M2 · Script',
    subtitle: 'Approved M1 မှ ထုတ်သည်။ Main Input အသစ် မပါ။',
    upstreamLabel: 'M1',
    fields: [],
    advanced: [
      { title: 'အရှည် (Length)', fields: [{ name: 'length', label: 'Length', type: 'select', options: ['Short', 'Medium', 'Long'], value: 'Medium' }] },
      { title: 'ရည်ရွယ်ချက် (Goal)', fields: [{ name: 'goal', label: 'Goal', type: 'text' }] },
    ],
    emptyHint: 'M1 ကို Approve လုပ်ပြီးမှ M2 ထုတ်နိုင်မည်။',
    note: 'M2 ကို Approve လုပ်မှ M3 ဖွင့်မည်။',
  },
  m3: {
    title: 'M3 · Video Plan',
    subtitle: 'Approved M2 မှ ထုတ်သည်။ လိုအပ်လျှင် Plan ချိတ်ပါ။',
    upstreamLabel: 'M2',
    fields: [],
    advanced: [
      { title: 'Video အမျိုးအစား', fields: [{ name: 'videoType', label: 'Video Type', type: 'select', options: ['Explainer', 'Tutorial', 'Story / Narrative', 'Advertisement', 'Social Short', 'Documentary'], value: 'Social Short' }] },
      { title: 'Workflow', fields: [{ name: 'workflow', label: 'Video Workflow', type: 'select', options: ['content', 'short', 'story', 'shop'], value: 'content' }] },
    ],
    plans: [
      { planId: 'image', label: 'Image Plan', attachedTo: 'M3' },
      { planId: 'voice', label: 'Voice Plan', attachedTo: 'M3' },
      { planId: 'subtitle', label: 'Subtitle Plan', attachedTo: 'M3' },
    ],
    emptyHint: 'M2 ကို Approve လုပ်ပြီးမှ M3 ထုတ်နိုင်မည်။',
    note: 'M3 ကို Approve လုပ်လျှင် Production Ready ဖြစ်သည်။',
  },
};

export default STAGES;
