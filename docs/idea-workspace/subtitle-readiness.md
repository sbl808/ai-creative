# Subtitle readiness (Idea Workspace)

## Definition

A Studio can receive an Idea handoff only when **all three** are true:

1. the Studio has a registered route in `worker/src/config/studios.js`;
2. its `M1` stage is enabled in `worker/src/models/registry.js` (`stageReady`);
3. the handoff contract lists it as a target (`canReceiveHandoff`)
   and an adapter or transport exists (`transport !== 'none'`).

The registry in `worker/src/frontend/ideas/targets.js` is the single source of
truth for this. UI, server validation and tests read it; none of them keep a
private copy.

## Current state — Subtitle

| Check | Value |
| --- | --- |
| Route registered | `/app/subtitle` |
| M1–M3 enabled | no (`enabled: false` for m1/m2/m3) |
| Handoff target | no |
| Adapter | none |

`subtitle` therefore resolves to `stageReady: false`, `canReceiveHandoff: false`,
`transport: 'none'`. The Ideas page renders its handoff button **disabled** with
a reason tooltip, and `handoffIdea()` returns early for `transport === 'none'`.

## When to enable

Flip `STAGE_READY.subtitle` to `true` **and** add a draft adapter only after:

- the M1–M3 pilot is approved in `models/registry.js`;
- the Subtitle Studio accepts the `idea-workspace` payload (script/SRT shape);
- `scripts/idea-target-registry-test.mjs` and
  `scripts/idea-subtitle-readiness-test.mjs` are updated in the same change.

Until then Subtitle stays visible as a Studio but is **not** an Idea target.
