# memory.md — UI Map Agent

## Project
Browser agent that eliminates per-step visual exploration by precomputing a
UI map from the DOM/accessibility tree (via CDP), instead of screenshot+vision
guessing on every action.

## Tech direction
- Capture: CDP `Accessibility.getFullAXTree` + `DOM.getBoxModel`
- Cache key: URL pattern + DOM structure hash
- Live updates: MutationObserver → incremental patch (not full rebuild)
- Vision model: fallback only, for canvas/WebGL/non-DOM surfaces
- Optional: state graph (page states as nodes, actions as edges) for repeat flows

## Status
- Brainstormed and validated (approach is sound, technique is known/proven —
  differentiation is in caching/diffing layer, not capture itself)
- IMPLEMENTATION.md written with full spec, flow, data model, milestones
- Working prototype built and tested (Node.js, uses jsdom to simulate DOM
  since sandbox network can't download a real Chrome/Playwright binary —
  capture.js is written so swapping in real CDP calls is a 1-file change,
  rest of pipeline is unchanged)
- Milestones 1-4 done and passing: capture -> cache hit/miss -> incremental
  mutation patch -> planner resolves intent + executes click end-to-end
- Milestone 6 done and passing: lib/graph.js (StateGraph, BFS path finding).
  demo-graph.js proves login->dashboard flow can be built once and replayed
  on a fresh page load with zero exploration.
- Milestone 5 done and passing: lib/vision.js (findOpaqueSurfaces,
  resolveViaVision). demo-vision.js proves canvas elements (no AX node) fall
  back to a vision call scoped to just that region, then merge into the same
  UIMap/planner flow as normal elements. Vision classifier is mocked
  (jsdom has no real pixel rendering) -- swap point is clearly marked in
  vision.js and demo-vision.js for a real vision-model API call.
- Files: lib/capture.js, lib/hash.js, lib/store.js, lib/watcher.js,
  lib/planner.js, lib/graph.js, lib/vision.js
  demo.js (milestones 1-4), demo-graph.js (milestone 6), demo-vision.js (milestone 5)

## Next steps
- Swap mocked vision classifier in core/vision.js for a real vision-model API call
- Load adapters/extension/ as unpacked in a real browser and confirm capture/execute
  against a live site (can't be tested in this sandbox -- no real browser available)
- Firefox background.js uses "service_worker" in manifest -- Firefox 109+ supports
  this, but older Firefox versions need "background": {"scripts": [...]} instead;
  worth a runtime check if targeting older Firefox

## Done: made the extension browser-independent (dropped chrome.debugger/CDP)
Original version used chrome.debugger + CDP (Accessibility.getFullAXTree,
DOM.getBoxModel, Input.dispatchMouseEvent) -- this is a CHROMIUM-ONLY
debugging protocol. It would've worked unmodified on Chrome/Brave/Edge/
Opera/Vivaldi (all Chromium) but NEVER on Firefox or Safari, silently
locking in a browser dependency the user didn't want.

Fix: replaced CDP entirely with a content script using only standard
WebExtension + DOM APIs (getBoundingClientRect for coordinates,
node.click() for execution, browserAPI = browser||chrome normalization).
This is genuinely cross-browser -- content scripts are part of the
WebExtensions standard both Chromium and Firefox implement.

- adapters/extension/content-script.js: capture (mirrors core/capture.js's
  role/label/semanticKey logic, real coordinates via getBoundingClientRect)
  + execute (native node.click()/value+input-event for typing). Not
  imported from core/ -- content scripts across browsers most reliably
  load as classic scripts sharing one global scope, not cross-file ES
  module imports, so the logic is mirrored here rather than required.
  Keep this in sync with core/capture.js if matching/labeling rules change.
- adapters/extension/background.js: pure relay now (WebSocket <-> tabs
  messaging), no chrome.debugger. Auto-injects content-script.js via
  chrome.scripting.executeScript for tabs that were already open before
  the extension loaded (declared content_scripts only auto-inject on new
  page loads).
- manifest.json: dropped "debugger" permission entirely, added
  content_scripts entry, description now states browser support explicitly.
- adapters/bridge/ was NOT touched -- the WebSocket message protocol
  ({method, params} -> {id, result/error}) is identical either way, so
  test-e2e.js still passes unchanged against this new extension.
- Files removed: adapters/extension/cdp-capture.js, cdp-execute.js (no
  longer used)

## Done: full repo restructure + real extension + real MCP bridge
Restructured into core/ (engine) + adapters/extension/ (Chrome MV3,
chrome.debugger/CDP) + adapters/bridge/ (real MCP server via
@modelcontextprotocol/sdk + WebSocket server for the extension).

- core/: capture, hash, store, watcher, planner, graph, vision, recorder
  (unchanged logic, just moved from lib/ to core/)
- adapters/extension/: manifest.json (MV3, permissions: debugger/tabs/
  scripting), background.js (connects to bridge over WebSocket, reconnects
  on close), cdp-capture.js (real Accessibility.getFullAXTree +
  DOM.getBoxModel + DOM.describeNode -> same UIElement/UIMap shape as
  core/capture.js, plus semanticKey), cdp-execute.js (real
  Input.dispatchMouseEvent/dispatchKeyEvent using the element's real box
  coordinates instead of node.click())
- adapters/bridge/: server.js (real MCP server via
  @modelcontextprotocol/sdk, registers 5 tools: list_tabs,
  capture_ui_map, resolve_intent, execute_action, find_path),
  extension-bridge.js (WebSocket server on :8787 the extension connects
  to, turns fire-and-forget messages into awaitable calls),
  state.js (BridgeState -- same auto-promotion logic as
  core/recorder.js's SessionRecorder, reimplemented for the async
  remote-capture/execute case instead of jsdom)
- mock-extension.js + test-e2e.js: full pipeline proven END TO END using
  the REAL MCP SDK client+server (not a hand-rolled stub) -- spawned
  server.js as a subprocess, connected a mock extension over the actual
  WebSocket protocol, and drove list_tabs -> capture_ui_map ->
  resolve_intent -> execute_action -> find_path through real MCP tool
  calls. Confirmed: auto-promotion fires exactly on the 2nd distinct
  source page, and a 3rd page (reports) that never got an execute_action
  call still finds a path via the promoted global transition.
- README.md at repo root documents the architecture diagram and quickstart
  (core demos / bridge / extension load / e2e test)
- Repo layout: core/, adapters/extension/, adapters/bridge/, demo*.js
  (core-only tests), README.md, IMPLEMENTATION.md, CHECKLIST.md, memory.md

## Done: auto-recording transitions (lib/recorder.js)
SessionRecorder wraps the manual addTransition()/addGlobalTransition() calls:
- captureCurrent(document, urlPattern): captures + registers current page as
  a graph state
- recordAction(document, beforeUiMap, element, action, nextUrlPattern):
  performs the action, recaptures the resulting page, adds the edge
  automatically -- no manual graph calls needed during a live run
- Auto-promotion: tracks (semanticKey -> target -> Set of distinct source
  states). Once the same element leads to the same target from
  >= promotionThreshold (default 2) different pages, it's auto-promoted to
  a global transition via graph.addGlobalTransition()
- demo-recorder.js proves it: Dashboard->Home and Settings->Home get
  recorded, auto-promotion fires on the 2nd occurrence, and a 3rd page
  (Reports) that was NEVER linked still finds a path to Home purely via the
  auto-promoted global edge.

## Fix: persistent cross-page elements (e.g. nav bar buttons)
Gap found: original id/domPath is position-based, so the same logical button
(e.g. "Home" in a nav bar) got a different id on every page since its DOM
nesting differs page to page -- planner couldn't recognize it as the same
element, and the graph would've needed a separate edge from every page.

Fix (capture.js, watcher.js, planner.js, graph.js):
- Added `semanticKey` to every UIElement: hash of role+explicit-id+label,
  independent of domPath/position. Same button -> same semanticKey on every
  page, even at different nesting depth.
- `id`/domPath/box remain position-based on purpose (they describe THIS
  page's layout) -- semanticKey is the cross-page identity layer on top.
- planner.resolveIntent(uiMap, { semanticKey }) resolves the element using
  the CURRENT page's box coordinates, never a stale position from another page.
- graph.addGlobalTransition(semanticKey, action, toUiMap) registers ONE rule
  that activates on any state containing that semanticKey, instead of one
  edge per page (e.g. "Home" leads to the home state from anywhere).
- demo-persistent.js proves: domPath/id differ across 3 pages (correct,
  since position differs), semanticKey is identical across all 3 (correct),
  and a single global transition finds a path from a page that never had an
  edge explicitly added.

## Known risks
- Shadow DOM / iframe boundaries need explicit tree-walking
- Anti-bot detection may block CDP-driven sessions on some sites (separate concern)
