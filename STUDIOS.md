# STUDIOS.md

## Studio Registry (config/studios.js)

All studios are declared in a single **registry**. Adding a new studio means adding one registry entry + one module — no changes to routing, sidebar, admin, or other studios.

```js
const STUDIO_REGISTRY = {
  story:    { id: 'story',    name: 'Story Studio',    nameMy: 'ဇာတ်လမ်း Studio',   icon: '📖', route: '/app/story',    component: 'StoryStudio',    enabled: true },
  content:  { id: 'content',  name: 'Content Studio',  nameMy: 'Content Studio',    icon: '✍️', route: '/app/content',  component: 'ContentStudio',  enabled: true },
  short:    { id: 'short',    name: 'Short Studio',    nameMy: 'Short Studio',      icon: '🎬', route: '/app/short',    component: 'ShortStudio',    enabled: true },
  image:    { id: 'image',    name: 'Image Studio',    nameMy: 'ပုံ Studio',         icon: '🎨', route: '/app/image',    component: 'ImageStudio',    enabled: true },
  voice:    { id: 'voice',    name: 'Voice Studio',    nameMy: 'အသံ Studio',        icon: '🎙', route: '/app/voice',    component: 'VoiceStudio',    enabled: true },
  subtitle: { id: 'subtitle', name: 'Subtitle Studio', nameMy: 'စာတန်းထိုး Studio',  icon: '💬', route: '/app/subtitle', component: 'SubtitleStudio', enabled: true },
  shop:     { id: 'shop',     name: 'Shop Studio',     nameMy: 'ရောင်းချရေး Studio', icon: '🛒', route: '/app/shop',     component: 'ShopStudio',     enabled: true },
};
```

Helpers: `getStudio(id)`, `isStudioEnabled(id)` (registry), `listEnabledStudios()`, plus `STUDIO_ORDER` and `SITE_LINKS`.

## Studio isolation

Each studio owns its three layers, kept apart from the others:

```
frontend/studios/<id>/  → UI package (V2 modular: page/ui/state/constants/helpers/actions/stepper/shell/…)
studios/<id>.js         → business logic (generate / revise / tts / video / …)
config/studios.js       → registry entry
frontend/<id>.js        → back-compat shim (re-exports the studio package page)
```

A change to Story never touches Content, because they share **only** the generic core (`core/*`) and the shared shell (`frontend/shared.js`). **V2 rule (enforced & tested): a studio package never imports another studio package's internal files; any shared functionality must live in a shared module (`frontend/shared.js`, `frontend/shared-ui.js`).** Studio pages are lazy-loaded by `frontend/studioPages.js`.

## Server-side ON/OFF (Rule 14)

- **DB override** — `studio_settings.studio_id` / `enabled` (Admin → Studios toggles it). `core/studioSettings.js` resolves `enabled = DB_value ?? registry_default`.
- **Page gate** — `index.js` shows a "studio disabled" page for `/app/<id>`.
- **API gate** — `index.js` rejects `/api/studio/<id>/…` with **403 `studio_disabled`** when disabled.

Hiding in the UI is never the only control; the API enforces it too.

## Universal 3-Model stages (Phase 0–9)

`config/studios.js` → `STUDIO_MODEL_STAGES` maps every studio to **M1 (brief) / M2 (script) / M3 (production)** with an `enabled` flag and `outputKind`. Gate rule: M2 only after M1 is approved, M3 only after M2 is approved; an approved artifact is immutable and any upstream change marks downstream stale.

| Studio | M1 | M2 | M3 |
|---|---|---|---|
| story | story_brief | story_script | video_plan_v1 |
| content | content_brief | content_script | video_plan_v1 |
| short | short_brief | short_script | video_plan_v1 |
| shop | product_brief | shop_script | video_plan_v1 |
| image | image_brief | image_prompt_set | image_production_plan |
| voice | voice_brief | voice_script | voice_production_plan |
| subtitle | subtitle_source | transcript_script | subtitle_production_plan |

Subtitle's pilot UI is present (`frontend/studios/subtitle/model-pilot.js`) but its stage flags remain `enabled: false` until review.

## How to add a new studio (e.g. Music)

1. Create `worker/src/studios/music.js` (business logic).
2. Create `worker/src/frontend/studios/music/` package (page/ui/… modules exporting the assembled `MUSIC_HTML`), register it in `frontend/studioPages.js` `STUDIO_LOADERS`, and (if you keep root shims) re-export it from `frontend/music.js`.
3. Add `music` entry to `STUDIO_REGISTRY` (+ `STUDIO_ORDER`).
4. In `index.js`: add `/api/studio/music/*` routes (the existing disabled-studio regex already covers any registry id you add to the pattern).
5. Add `music` to the studio-disabled regex if needed, and to Home quick-grid.

Existing seven studios are unaffected.

## Studio endpoints (per studio)

| Studio | Endpoints (prefix `/api/studio/<id>/`) |
|---|---|
| story | generate, revise, video, video-image |
| content | generate, revise, tts, video, video-image, srt, translate-srt |
| short | generate, revise, video, video-image |
| image | prompt, ad-prompt, generate |
| voice | tts, transcribe, srt, translate-srt |
| subtitle | transcribe, srt, translate-srt (via shared media adapters) |
| shop | content/generate, content/revise, video/generate, video-image |

Legacy: `/api/studio/generate` (generic) remains for backward compatibility.

### Story Studio — 11-Layer Brain (v2.1)
- **Story Engine** (`/generate`, `/revise`) — Story Type (1–5) အတိုင်း Free/Pro type-based logic ဆက် သုံးသည်; response `{ story, storyFacts }` (storyFacts additive — legacy `story` မပျက်)။
- **Video Engine** (`/video`, `/video-image`) — **Feature-level PRO gate** (Story Type နှင့် သီးခြား)။ Body မှာ Visual Style + Video Workflow ကို configuration အဖြစ် ပို့သည်:
  - `visualStyle` — `Realism` / `Anime` / `3D Animation` / `2D Illustration` / `Documentary` / `Film Noir` / `Fantasy` (video ဘယ်လိုမြင်ရမည်လဲ)
  - `workflow` — `CINEMATIC_FEATURE` / `CHARACTER_FOCUS` / `DOCUMENTARY` / `EPISODIC_SERIES` / `NON_LINEAR_THRILLER` (video ကို ဘယ်လိုတည်ဆောက်မည်လဲ)
  - `storyFacts` — generate မှ ရလာသော structured facts (video-relevant သာ; မရှိလျှင် story text fallback)
- **Backward compat** — `body.story` / `body.idea`, `body.type` (legacy CMS key), `body.videoType` (legacy) များကို ဆက် လက်ခံသည်။
- **Brain CMS** — Admin → Brain CMS tab မှ GLOBAL_BRAIN / STORY_TYPES / STORY_VIDEO rows စီမံနိုင် (migration 014) — selected rows သာ AI context ထဲ ဝင်သည် (Knowledge Isolation)။

### Voice Studio — dropdown ၂ ခု
- `aiModelSel` (category=voice) — Text → Voice (TTS) အတွက်
- `aiModelSel2` (category=transcribe) — Voice → Text / SRT / ဘာသာပြန် အတွက်
- `/transcribe` သို့မဟုတ် `/srt` ပါသော Request များတွင် `aiModelSel2` ၏ Model ကို သုံးသည်

## AI Model dropdown (Phase C — Phase 14)

- Every Studio page now shows an **AI Model** dropdown at the top (`#aiModelSel`, category = `text` for Story/Content/Short/Shop, `image` for Image, `voice` for Voice).
- It is populated from `GET /api/ai-models?category=<cat>` (logged-in, plan-filtered) and remembers the user's choice in `localStorage.aics_default_model`.
- The selected id is sent as `body.model` with every request; the server resolves the final model via `core/aiModels.js` (user choice → admin default → fallback).

## Stage routes per Studio

Every enabled Studio exposes `/app/<studio>/m1`, `/app/<studio>/m2` and `/app/<studio>/m3`. The page shell, gate and command bar are shared; fields, schema and prompt stay inside the Studio.

| Studio | M1 fields source | M2 / M3 params | Handler wired |
| --- | --- | --- | --- |
| story | `studios/story/stages.js` | tone, length / style, workflow | yes (`stage-handler.js`) |
| content | `studios/content/stages.js` | length, goal / video type, workflow | no |
| short | `studios/short/stages.js` | duration / ratio | no |
| shop | `studios/shop/stages.js` | length / video purpose, ratio, duration | no |
| image | `studios/image/stages.js` | style / aspect, shot count | no |
| voice | `studios/voice/stages.js` | speed / voice | no |
| subtitle | registry only, `enabled: false` | — | no |

Plans attach to M3 only: image → story/content/short/image/shop, voice → story/content/short/voice/shop, subtitle → story/content/short/subtitle/shop.
