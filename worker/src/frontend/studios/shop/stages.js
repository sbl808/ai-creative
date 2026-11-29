// Shop Studio — stage configs (Phase B T10). Studio-owned schema; the shared
// shell only renders it. M1 owns the main input, M2/M3 take stage params.
export const STAGES = {
  m1: {
    title: 'M1 · ပစ္စည်း အချက်အလက်',
    subtitle: 'ပစ္စည်းအမည်၊ အကျိုးကျေးဇူး၊ ဈေးနှုန်း ဖြည့်ပါ။',
    fields: [
      { name: 'product', label: 'ပစ္စည်း အချက်အလက်', type: 'textarea', placeholder: 'အမည် · အကျိုးကျေးဇူး · ဈေးနှုန်း' },
      { name: 'audience', label: 'ပရိသတ်', type: 'text' },
      { name: 'platform', label: 'Platform', type: 'select', options: ['Facebook', 'TikTok', 'YouTube', 'Instagram', 'Shop Page', 'Website'], value: 'TikTok' },
    ],
    emptyHint: 'Brief မထုတ်ရသေးပါ။',
    note: 'M1 ကို Approve လုပ်မှ M2 ဖွင့်မည်။',
  },
  m2: {
    title: 'M2 · Product Script',
    subtitle: 'Approved M1 မှ ထုတ်သည်။ Main Input အသစ် မပါ။',
    upstreamLabel: 'M1',
    fields: [],
    advanced: [
      { title: 'အရှည်', fields: [{ name: 'length', label: 'Length', type: 'select', options: ['Short', 'Medium', 'Long'], value: 'Short' }] },
    ],
    emptyHint: 'M1 ကို Approve လုပ်ပြီးမှ M2 ထုတ်နိုင်မည်။',
    note: 'M2 ကို Approve လုပ်မှ M3 ဖွင့်မည်။',
  },
  m3: {
    title: 'M3 · Product Video Plan',
    subtitle: 'Approved M2 မှ ထုတ်သည်။ လိုအပ်လျှင် Plan ချိတ်ပါ။',
    upstreamLabel: 'M2',
    fields: [],
    advanced: [
      { title: 'ဗီဒီယို ပုံစံ', fields: [{ name: 'videoPurpose', label: 'Purpose', type: 'select', options: ['Product Promotion', 'Brand Story', 'Product Showcase', 'Social Media Ad', 'Tutorial / Demo'], value: 'Product Promotion' }] },
      { title: 'အချိုးအစား / အရှည်', fields: [{ name: 'ratio', label: 'Ratio', type: 'select', options: ['9:16', '16:9', '1:1', '4:5'], value: '9:16' }, { name: 'duration', label: 'Duration', type: 'select', options: ['15', '30', '45', '60'], value: '30' }] },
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
