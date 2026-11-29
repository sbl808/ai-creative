// Short Studio — stage configs (Phase B T10). Studio-owned schema; the shared
// shell only renders it. M1 owns the main input, M2/M3 take stage params.
export const STAGES = {
  m1: {
    title: 'M1 · Short Idea',
    subtitle: 'Topic၊ ပရိသတ်၊ Main Message ဖြည့်ပါ။',
    fields: [
      { name: 'idea', label: 'Topic / Idea', type: 'textarea', placeholder: 'Short တစ်ခုအတွက် အကြောင်းအရာ' },
      { name: 'audience', label: 'Target Audience', type: 'text' },
      { name: 'mainMsg', label: 'Main Message', type: 'text' },
    ],
    emptyHint: 'Brief မထုတ်ရသေးပါ။',
    note: 'M1 ကို Approve လုပ်မှ M2 ဖွင့်မည်။',
  },
  m2: {
    title: 'M2 · Short Script',
    subtitle: 'Approved M1 မှ ထုတ်သည်။ Main Input အသစ် မပါ။',
    upstreamLabel: 'M1',
    fields: [],
    advanced: [
      { title: 'အရှည် (Duration)', fields: [{ name: 'duration', label: 'Duration', type: 'text', placeholder: 'ဥပမာ 30s' }] },
    ],
    emptyHint: 'M1 ကို Approve လုပ်ပြီးမှ M2 ထုတ်နိုင်မည်။',
    note: 'M2 ကို Approve လုပ်မှ M3 ဖွင့်မည်။',
  },
  m3: {
    title: 'M3 · Short Video Plan',
    subtitle: 'Approved M2 မှ ထုတ်သည်။ လိုအပ်လျှင် Plan ချိတ်ပါ။',
    upstreamLabel: 'M2',
    fields: [],
    advanced: [
      { title: 'Ratio', fields: [{ name: 'ratio', label: 'Ratio', type: 'select', options: ['9:16', '16:9', '1:1', '4:5'], value: '9:16' }] },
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
