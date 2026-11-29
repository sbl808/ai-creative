// Story Studio — stage configs for Universal Model M1 / M2 / M3 (Phase B T5).
// Studio-owned schema: Story keeps its own fields; shared shell only renders them.
// M1 owns the main input. M2/M3 carry stage params (tone, length, style, workflow)
// and never a fresh main input (spec §2).

export const STAGES = {
  m1: {
    title: 'M1 · ဇာတ်လမ်း အခြေခံ',
    subtitle: 'ဇာတ်လမ်းအကြောင်း၊ အမျိုးအစား၊ ပရိသတ် ဖြည့်ပြီး Brief ထုတ်ပါ။',
    upstreamLabel: 'M1',
    fields: [
      {
        name: 'idea',
        label: 'ဇာတ်လမ်းအကြောင်း (Idea)',
        type: 'textarea',
        placeholder: 'ဇာတ်လမ်းတိုလေး ရေးပါ — ဇာတ်ကောင်၊ နေရာ၊ အဖြစ်အပျက်',
      },
      {
        name: 'storyType',
        label: 'ဇာတ်လမ်းအမျိုးအစား (Story Type)',
        type: 'select',
        value: '1',
        options: [
          { value: '1', label: 'ဇာတ်လမ်း (Free)' },
          { value: '2', label: 'ရုပ်ရှင် (Pro)' },
          { value: '3', label: 'ဇာတ်လမ်းတွဲ (Pro)' },
          { value: '4', label: 'ဇာတ်လမ်းတို (Pro)' },
          { value: '5', label: 'ဟာသဇာတ်လမ်း (Pro)' },
        ],
      },
      {
        name: 'audience',
        label: 'ပရိသတ် (Audience)',
        type: 'select',
        value: 'လူတိုင်း',
        options: ['လူတိုင်း', 'လူငယ်', 'လူကြီး', 'ကလေး'],
      },
    ],
    emptyHint: 'Brief မထုတ်ရသေးပါ။ အချက်အလက် ဖြည့်ပြီး Generate နှိပ်ပါ။',
    note: 'M1 ကို Approve လုပ်မှ M2 ဖွင့်မည်။',
  },
  m2: {
    title: 'M2 · Script',
    subtitle: 'Approved M1 Brief မှ Script ထုတ်သည်။ Main Input အသစ် မပါ။',
    upstreamLabel: 'M1',
    fields: [],
    advanced: [
      {
        title: 'ရေးသားပုံစံ (Tone)',
        fields: [
          {
            name: 'tone',
            label: 'Tone',
            type: 'select',
            value: 'Emotional (စိတ်ခံစားမှု)',
            options: [
              'Emotional (စိတ်ခံစားမှု)',
              'Dark (မှောင်မိုက်)',
              'Light (ပေါ့ပါး)',
              'Funny (ရယ်စရာ)',
              'Epic (ခမ်းနား)',
              'Mysterious (လျှို့ဝှက်ဆန်းကြယ်)',
            ],
          },
        ],
      },
      {
        title: 'အရှည် (Length)',
        fields: [
          {
            name: 'length',
            label: 'Length',
            type: 'select',
            value: 'Medium',
            options: ['Short', 'Medium', 'Long'],
          },
        ],
      },
    ],
    emptyHint: 'M1 Brief ကို Approve လုပ်ပြီးမှ Script ထုတ်နိုင်မည်။',
    note: 'Script ကို Approve လုပ်မှ M3 ဖွင့်မည်။',
  },
  m3: {
    title: 'M3 · Video Plan',
    subtitle: 'Approved M2 Script မှ Video Plan ထုတ်သည်၊ လိုအပ်လျှင် Plan များ ချိတ်ပါ။',
    upstreamLabel: 'M2',
    fields: [],
    advanced: [
      {
        title: 'ရုပ်ထွက်ပုံစံ (Style)',
        fields: [
          {
            name: 'style',
            label: 'Visual Style',
            type: 'select',
            value: 'Cinematic',
            options: ['Cinematic', 'Documentary', 'Anime', 'Realistic'],
          },
        ],
      },
      {
        title: 'Workflow',
        fields: [
          {
            name: 'workflow',
            label: 'Video Workflow',
            type: 'select',
            value: 'story',
            options: ['story', 'content', 'short', 'shop'],
          },
        ],
      },
    ],
    plans: [
      { planId: 'image', label: 'Image Plan', attachedTo: 'M3' },
      { planId: 'voice', label: 'Voice Plan', attachedTo: 'M3' },
      { planId: 'subtitle', label: 'Subtitle Plan', attachedTo: 'M3' },
    ],
    emptyHint: 'Video Plan မထုတ်ရသေးပါ။ M2 Script ကို Approve လုပ်ပြီးမှ ထုတ်နိုင်မည်။',
    note: 'Video Plan ကို Approve လုပ်လျှင် Production Ready ဖြစ်သည်။',
  },
};

export default STAGES;
