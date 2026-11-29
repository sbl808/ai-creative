// Image Studio — stage configs (Phase B T10). Studio-owned schema; the shared
// shell only renders it. M1 owns the main input, M2/M3 take stage params.
export const STAGES = {
  m1: {
    title: 'M1 · ဓာတ်ပုံ အကြောင်းအရာ',
    subtitle: 'ရည်ရွယ်ချက်၊ အမျိုးအစား၊ ပရိသတ် ဖြည့်ပါ။',
    fields: [
      { name: 'idea', label: 'ဓာတ်ပုံ Idea', type: 'textarea', placeholder: 'ဘယ်လိုပုံ လိုချင်သည်' },
      { name: 'imgType', label: 'ဓာတ်ပုံ အမျိုးအစား', type: 'select', options: ['1', '2', '3', '4', '5'], value: '1' },
      { name: 'audience', label: 'ဘယ်သူအတွက်', type: 'select', options: ['လူတိုင်း', 'လူငယ်', 'လူကြီး', 'ကလေး'], value: 'လူတိုင်း' },
    ],
    emptyHint: 'Brief မထုတ်ရသေးပါ။',
    note: 'M1 ကို Approve လုပ်မှ M2 ဖွင့်မည်။',
  },
  m2: {
    title: 'M2 · Prompt Set',
    subtitle: 'Approved M1 မှ ထုတ်သည်။ Main Input အသစ် မပါ။',
    upstreamLabel: 'M1',
    fields: [],
    advanced: [
      { title: 'ပုံစံ', fields: [{ name: 'style', label: 'Style', type: 'text' }] },
    ],
    emptyHint: 'M1 ကို Approve လုပ်ပြီးမှ M2 ထုတ်နိုင်မည်။',
    note: 'M2 ကို Approve လုပ်မှ M3 ဖွင့်မည်။',
  },
  m3: {
    title: 'M3 · Image Production Plan',
    subtitle: 'Approved M2 မှ ထုတ်သည်။ လိုအပ်လျှင် Plan ချိတ်ပါ။',
    upstreamLabel: 'M2',
    fields: [],
    advanced: [
      { title: 'Plan Config', fields: [{ name: 'aspect', label: 'Aspect', type: 'select', options: ['16:9', '9:16', '1:1', '4:5'], value: '16:9' }, { name: 'shotCount', label: 'Shot Count', type: 'select', options: ['1', '2', '3', '4'], value: '1' }] },
    ],
    plans: [
      { planId: 'image', label: 'Image Plan', attachedTo: 'M3' },
    ],
    emptyHint: 'M2 ကို Approve လုပ်ပြီးမှ M3 ထုတ်နိုင်မည်။',
    note: 'M3 ကို Approve လုပ်လျှင် Production Ready ဖြစ်သည်။',
  },
};

export default STAGES;
