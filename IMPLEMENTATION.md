# UI Map Agent — Implementation Spec

## 1. Problem

Browser-control agents (e.g. Chrome-driving agents) currently decide actions by
visually re-exploring the page on every step: screenshot → vision model →
guess coordinates → click. This is slow and error-prone.

## 2. Core Idea

Replace per-step visual exploration with a **precomputed UI map** built from
the DOM / accessibility tree via Chrome DevTools Protocol (CDP). The agent
reads the map and jumps directly to the target element instead of searching.

Vision is used only as a fallback for non-DOM surfaces (canvas, WebGL, video).

## 3. High-Level Flow

```
Page loads
   │
   ▼
[1] Capture Phase (CDP)
   - Accessibility.getFullAXTree()
   - DOM.getBoxModel() per node
   - Compute DOM structure hash
   │
   ▼
[2] Map Build Phase
   - Normalize nodes → UIElement records
   - Assign stable IDs
   - Store as UIMap keyed by (URL pattern, DOM hash)
   │
   ▼
[3] Cache Check
   - Hash matches cached map? → reuse, skip rebuild
   - No match? → rebuild (full or partial)
   │
   ▼
[4] Agent Planning
   - Agent receives UIMap (not screenshot)
   - Resolves target element by role/label/intent
   - Emits action: click(elementId), scroll(elementId), type(elementId, text)
   │
   ▼
[5] Execution
   - CDP dispatches native input event at element's box-model coordinates
   │
   ▼
[6] Live Maintenance
   - MutationObserver watches DOM
   - On mutation: diff only changed subtree → patch UIMap incrementally
   │
   ▼
[7] Fallback
   - If element has no AX node (canvas/WebGL/video) → vision model
     screenshot + crop, used only for that region
```

## 4. Data Model

### UIElement
```json
{
  "id": "el_3f9a",
  "role": "button",
  "label": "Submit",
  "box": { "x": 120, "y": 340, "w": 80, "h": 32 },
  "visible": true,
  "interactable": true,
  "attributes": { "disabled": false, "href": null },
  "domPath": "body>div.form>button.submit"
}
```

### UIMap
```json
{
  "urlPattern": "https://example.com/checkout*",
  "domHash": "sha256:...",
  "capturedAt": "2026-07-09T10:00:00Z",
  "elements": [ /* UIElement[] */ ],
  "graphEdges": [
    { "from": "state_A", "action": "click:el_3f9a", "to": "state_B" }
  ]
}
```

## 5. Components

| Component        | Responsibility                                         |
|-------------------|---------------------------------------------------------|
| CDP Capturer       | Pulls AX tree + box model in one pass                   |
| Hasher              | Computes structural hash of DOM for cache keying        |
| Map Store           | Persists UIMap by (urlPattern, domHash); LRU eviction    |
| Mutation Watcher    | Streams DOM diffs, patches Map Store incrementally       |
| Graph Builder       | Links UIMaps into a state graph via observed transitions |
| Planner Interface   | Agent queries map by intent, gets elementId + coordinates|
| Vision Fallback     | Triggered only when AX node missing/empty                |

## 6. Cache Strategy

- **Key**: `urlPattern + domHash`
- **Hit**: reuse instantly, zero exploration cost
- **Miss (structural change)**: full rebuild
- **Partial change (mutation observed)**: patch only affected subtree, do not
  recompute whole map
- **Eviction**: LRU, size-bounded per domain

## 7. State Graph (optional, for repeat flows)

Precompute once by scripted crawl:
- Node = page state (URL + domHash)
- Edge = action that transitions between states
- Agent then does graph traversal for known flows (e.g. checkout), falling
  back to live map generation for unseen states

## 8. Fallback Rules

Use vision only when:
- AX tree node is missing (canvas, WebGL, custom-rendered video controls)
- Element is present but attributes are ambiguous (rare)

Vision is scoped to the specific bounding region, not full-page, to keep it cheap.

## 9. Non-Goals / Risks

- Not a novel technique — Playwright/Puppeteer already expose AX tree + box
  model; the differentiation is the caching/diffing layer, not the capture
  itself.
- Sites with heavy shadow DOM or iframes need explicit tree-walking across
  boundaries (CDP supports this but adds complexity).
- Anti-bot/anti-automation detection may block CDP-driven sessions on some
  sites — separate concern, not addressed here.

## 10. Milestones

1. CDP capture of a single static page → UIMap (proof of concept)
2. Cache by domHash, verify hit/miss behavior
3. MutationObserver incremental patch
4. Agent planner reads UIMap and executes a click end-to-end
5. Vision fallback for one canvas-based test page
6. State graph across a multi-step flow (e.g. login → dashboard)
