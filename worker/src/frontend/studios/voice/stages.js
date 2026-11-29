// Voice Studio — stage configs (Phase B T10). Studio-owned schema; the shared
// shell only renders it. M1 owns the main input, M2/M3 take stage params.
export const STAGES = {
  m1: {
    title: 'M1 · အသံ စာသား',
    subtitle: 'ဖတ်မည့် စာသား၊ အသံပုံစံ ဖြည့်ပါ။',
    fields: [
      { name: 'text', label: 'စာသား (Script)', type: 'textarea', placeholder: 'ဖတ်မည့် စာသား' },
      { name: 'voiceName', label: 'အသံ (Voice)', type: 'select', options: ['Kore', 'Puck', 'Charon', 'Fenrir'], value: 'Kore' },
      { name: 'language', label: 'ဘာသာစကား', type: 'select', options: ['my', 'en', 'th', 'zh'], value: 'my' },
    ],
    emptyHint: 'Brief မထုတ်ရသေးပါ။',
    note: 'M1 ကို Approve လုပ်မှ M2 ဖွင့်မည်။',
  },
  m2: {
    title: 'M2 · Voice Script',
    subtitle: 'Approved M1 မှ ထုတ်သည်။ Main Input အသစ် မပါ။',
    upstreamLabel: 'M1',
    fields: [],
    advanced: [
      { title: 'အရှိန် (Speed)', fields: [{ name: 'speed', label: 'Speed', type: 'select', options: ['0.8', '1', '1.2'], value: '1' }] },
    ],
    emptyHint: 'M1 ကို Approve လုပ်ပြီးမှ M2 ထုတ်နိုင်မည်။',
    note: 'M2 ကို Approve လုပ်မှ M3 ဖွင့်မည်။',
  },
  m3: {
    title: 'M3 · Voice Production Plan',
    subtitle: 'Approved M2 မှ ထုတ်သည်။ လိုအပ်လျှင် Plan ချိတ်ပါ။',
    upstreamLabel: 'M2',
    fields: [],
    advanced: [
      { title: 'Plan Config', fields: [{ name: 'voiceNamePlan', label: 'Voice', type: 'select', options: ['Kore', 'Puck', 'Charon', 'Fenrir'], value: 'Kore' }] },
    ],
    plans: [
      { planId: 'voice', label: 'Voice Plan', attachedTo: 'M3' },
      { planId: 'subtitle', label: 'Subtitle Plan', attachedTo: 'M3' },
    ],
    emptyHint: 'M2 ကို Approve လုပ်ပြီးမှ M3 ထုတ်နိုင်မည်။',
    note: 'M3 ကို Approve လုပ်လျှင် Production Ready ဖြစ်သည်။',
  },
};

export default STAGES;
