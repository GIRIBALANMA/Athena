# Graph Report - Web2Map  (2026-09-10)

## Corpus Check
- 46 files · ~17,231 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 276 nodes · 378 edges · 24 communities (18 shown, 6 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.59)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1e52cb0c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- demo-recorder.js
- core/index.js
- tools/index.js
- package.json
- StateGraph
- bridge/package.json
- manifest.json
- content-script.js
- recorder.js
- .resolve
- mock-extension.js
- MapStore
- background.js
- logger.js
- UI Map Agent — Implementation Spec
- SETUP.md — Running ui-map-agent as an MCP Server
- memory.md — UI Map Agent
- Quickstart
- 1. Graphify Mandatory Graph-First Policy
- CHECKLIST — Remaining Gaps
- Graphify Mandatory Graph-First Investigation Rule
- .agents/AGENTS.md
- workflows/graphify.md

## God Nodes (most connected - your core abstractions)
1. `StateGraph` - 11 edges
2. `UI Map Agent — Implementation Spec` - 11 edges
3. `SETUP.md — Running ui-map-agent as an MCP Server` - 10 edges
4. `memory.md — UI Map Agent` - 10 edges
5. `registerAllTools()` - 8 edges
6. `domHash()` - 8 edges
7. `MapStore` - 8 edges
8. `elementFromNode()` - 8 edges
9. `BridgeState` - 7 edges
10. `labelFor()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `main()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo-graph.js → core/hash.js
- `main()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo.js → core/hash.js
- `capture()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo-persistent.js → core/hash.js
- `main()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo-recorder.js → core/hash.js
- `main()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo-vision.js → core/hash.js

## Import Cycles
- None detected.

## Communities (24 total, 6 thin omitted)

### Community 0 - "demo-recorder.js"
Cohesion: 0.09
Nodes (27): crypto, domHash(), structuralSignature(), { captureMap }, { domHash }, { MapStore }, { patchMap }, { SessionRecorder } (+19 more)

### Community 1 - "core/index.js"
Cohesion: 0.21
Nodes (19): {
  INTERACTABLE_TAGS,
  TEXT_BEARING_TAGS,
  isInteractable,
  labelFor,
  domPath,
  semanticKey,
  stableId
}, crypto, domPath(), INTERACTABLE_TAGS, isInteractable(), labelFor(), semanticKey(), stableId() (+11 more)

### Community 2 - "tools/index.js"
Cohesion: 0.16
Nodes (13): createExtensionBridge(), freePort(), bridge, server, state, transport, registerActionTools(), registerCaptureTools() (+5 more)

### Community 3 - "package.json"
Cohesion: 0.11
Nodes (17): jsdom, author, dependencies, jsdom, description, keywords, license, main (+9 more)

### Community 5 - "bridge/package.json"
Cohesion: 0.12
Nodes (15): author, dependencies, @modelcontextprotocol/sdk, ws, description, keywords, license, main (+7 more)

### Community 6 - "manifest.json"
Cohesion: 0.13
Nodes (14): action, default_title, background, service_worker, content_scripts, description, host_permissions, manifest_version (+6 more)

### Community 7 - "content-script.js"
Cohesion: 0.17
Nodes (10): captureUiMap(), executeAction(), findByDomPath(), INTERACTABLE_TAGS, isInteractable(), labelFor(), quickHash(), scrollPage() (+2 more)

### Community 8 - "recorder.js"
Cohesion: 0.26
Nodes (6): captureMap(), execute(), findByDomPath(), { captureMap }, { execute }, SessionRecorder

### Community 9 - ".resolve"
Cohesion: 0.29
Nodes (7): main(), reloadTab(), text(), main(), reloadTab(), text(), resolveIntent()

### Community 10 - "mock-extension.js"
Cohesion: 0.32
Nodes (6): connectMockExtension(), handle(), PAGES, tabState, main(), text()

### Community 12 - "background.js"
Cohesion: 0.52
Nodes (6): connect(), CONTENT_SCRIPT_METHODS, ensureContentScript(), handle(), logToServer(), sendToTab()

### Community 15 - "UI Map Agent — Implementation Spec"
Cohesion: 0.14
Nodes (13): 10. Milestones, 1. Problem, 2. Core Idea, 3. High-Level Flow, 4. Data Model, 5. Components, 6. Cache Strategy, 7. State Graph (optional, for repeat flows) (+5 more)

### Community 16 - "SETUP.md — Running ui-map-agent as an MCP Server"
Cohesion: 0.14
Nodes (13): 1. Prerequisites, 2. Install the bridge, 3. Sanity-check the bridge on its own, 4. Load the extension in your browser, 5. No special permissions to grant, 6. Connect an MCP client, 7. Run a real capture, end to end, Option A: Claude Desktop (+5 more)

### Community 17 - "memory.md — UI Map Agent"
Cohesion: 0.18
Nodes (10): Done: auto-recording transitions (lib/recorder.js), Done: full repo restructure + real extension + real MCP bridge, Done: made the extension browser-independent (dropped chrome.debugger/CDP), Fix: persistent cross-page elements (e.g. nav bar buttons), Known risks, memory.md — UI Map Agent, Next steps, Project (+2 more)

### Community 18 - "Quickstart"
Cohesion: 0.20
Nodes (9): 1. Run the core demos (no browser needed), 2. Run the bridge (MCP server + WebSocket), 3. Load the extension, 4. Verify the whole pipeline without a real browser, Architecture, Known gaps (see CHECKLIST.md), MCP tools exposed, Quickstart (+1 more)

### Community 19 - "1. Graphify Mandatory Graph-First Policy"
Cohesion: 0.50
Nodes (3): 1. Graphify Mandatory Graph-First Policy, Mandatory Rules (Zero Exceptions):, Workspace Project Rules

### Community 20 - "CHECKLIST — Remaining Gaps"
Cohesion: 0.50
Nodes (3): CHECKLIST — Remaining Gaps, Gap 1: Swap jsdom capture for real CDP, Gap 2: Swap mocked vision classifier for a real vision model

## Knowledge Gaps
- **107 isolated node(s):** `server`, `PAGES`, `tabState`, `name`, `version` (+102 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `StateGraph` connect `StateGraph` to `core/index.js`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Why does `resolveIntent()` connect `.resolve` to `recorder.js`, `core/index.js`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Why does `MapStore` connect `MapStore` to `core/index.js`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **What connects `server`, `PAGES`, `tabState` to the rest of the system?**
  _107 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `demo-recorder.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `bridge/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._