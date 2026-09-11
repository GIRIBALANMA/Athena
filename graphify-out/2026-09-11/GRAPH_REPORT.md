# Graph Report - Athena  (2026-09-11)

## Corpus Check
- 51 files · ~22,252 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 336 nodes · 438 edges · 29 communities (23 shown, 6 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 24 edges (avg confidence: 0.59)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d4909545`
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
- download-vision-model.js
- BridgeState
- mock-extension.js
- MapStore
- background.js
- logger.js
- UI Map Agent — Implementation Spec
- SETUP.md — Running Athena as an MCP Server
- memory.md — UI Map Agent
- Athena
- 1. Graphify Mandatory Graph-First Policy
- CHECKLIST — Remaining Gaps
- Graphify Mandatory Graph-First Investigation Rule
- .agents/AGENTS.md
- workflows/graphify.md
- check-sync.js
- check-graph-freshness.js
- brave-bridge.js
- 4. Engineering Bottlenecks Solved During Development
- recorder.js

## God Nodes (most connected - your core abstractions)
1. `StateGraph` - 11 edges
2. `UI Map Agent — Implementation Spec` - 11 edges
3. `SETUP.md — Running Athena as an MCP Server` - 10 edges
4. `memory.md — UI Map Agent` - 10 edges
5. `registerAllTools()` - 8 edges
6. `domHash()` - 8 edges
7. `MapStore` - 8 edges
8. `elementFromNode()` - 8 edges
9. `scripts` - 8 edges
10. `BridgeState` - 7 edges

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

## Communities (29 total, 6 thin omitted)

### Community 0 - "demo-recorder.js"
Cohesion: 0.09
Nodes (27): crypto, domHash(), structuralSignature(), { captureMap }, { domHash }, { MapStore }, { patchMap }, { SessionRecorder } (+19 more)

### Community 1 - "core/index.js"
Cohesion: 0.19
Nodes (21): {
  INTERACTABLE_TAGS,
  TEXT_BEARING_TAGS,
  isInteractable,
  labelFor,
  domPath,
  semanticKey,
  stableId
}, crypto, domPath(), INTERACTABLE_TAGS, isInteractable(), labelFor(), semanticKey(), stableId() (+13 more)

### Community 2 - "tools/index.js"
Cohesion: 0.16
Nodes (13): createExtensionBridge(), freePort(), bridge, server, state, transport, registerActionTools(), registerCaptureTools() (+5 more)

### Community 3 - "package.json"
Cohesion: 0.11
Nodes (18): jsdom, author, dependencies, jsdom, description, keywords, license, main (+10 more)

### Community 5 - "bridge/package.json"
Cohesion: 0.12
Nodes (15): author, dependencies, @modelcontextprotocol/sdk, ws, description, keywords, license, main (+7 more)

### Community 6 - "manifest.json"
Cohesion: 0.13
Nodes (14): action, default_title, background, service_worker, content_scripts, description, host_permissions, manifest_version (+6 more)

### Community 7 - "content-script.js"
Cohesion: 0.17
Nodes (10): captureUiMap(), executeAction(), findByDomPath(), INTERACTABLE_TAGS, isInteractable(), labelFor(), quickHash(), scrollPage() (+2 more)

### Community 8 - "download-vision-model.js"
Cohesion: 0.40
Nodes (3): pullResult, { spawnSync }, whichResult

### Community 9 - "BridgeState"
Cohesion: 0.18
Nodes (8): BridgeState, main(), reloadTab(), text(), main(), reloadTab(), text(), resolveIntent()

### Community 10 - "mock-extension.js"
Cohesion: 0.32
Nodes (6): connectMockExtension(), handle(), PAGES, tabState, main(), text()

### Community 12 - "background.js"
Cohesion: 0.52
Nodes (6): connect(), CONTENT_SCRIPT_METHODS, ensureContentScript(), handle(), logToServer(), sendToTab()

### Community 15 - "UI Map Agent — Implementation Spec"
Cohesion: 0.14
Nodes (13): 10. Milestones, 1. Problem, 2. Core Idea, 3. High-Level Flow, 4. Data Model, 5. Components, 6. Cache Strategy, 7. State Graph (optional, for repeat flows) (+5 more)

### Community 16 - "SETUP.md — Running Athena as an MCP Server"
Cohesion: 0.14
Nodes (13): 1. Prerequisites, 2. Install the bridge, 3. Sanity-check the bridge on its own, 4. Load the extension in your browser, 5. No special permissions to grant, 6. Connect an MCP client, 7. Run a real capture, end to end, Option A: Claude Desktop (+5 more)

### Community 17 - "memory.md — UI Map Agent"
Cohesion: 0.18
Nodes (10): Done: auto-recording transitions (lib/recorder.js), Done: full repo restructure + real extension + real MCP bridge, Done: made the extension browser-independent (dropped chrome.debugger/CDP), Fix: persistent cross-page elements (e.g. nav bar buttons), Known risks, memory.md — UI Map Agent, Next steps, Project (+2 more)

### Community 18 - "Athena"
Cohesion: 0.20
Nodes (9): 1. Run the core demos (no browser needed), 2. Run the bridge (MCP server + WebSocket), 3. Load the extension, 4. Verify the whole pipeline without a real browser, Architecture, Athena, Known gaps (see CHECKLIST.md), MCP tools exposed (+1 more)

### Community 19 - "1. Graphify Mandatory Graph-First Policy"
Cohesion: 0.50
Nodes (3): 1. Graphify Mandatory Graph-First Policy, Mandatory Rules (Zero Exceptions):, Workspace Project Rules

### Community 20 - "CHECKLIST — Remaining Gaps"
Cohesion: 0.50
Nodes (3): CHECKLIST — Remaining Gaps, Gap 1: Swap jsdom capture for real CDP, Gap 2: Swap mocked vision classifier for a real vision model

### Community 24 - "check-sync.js"
Cohesion: 0.13
Nodes (9): CORE, coreText, crypto, CS, csText, fs, path, ROOT (+1 more)

### Community 25 - "check-graph-freshness.js"
Cohesion: 0.20
Nodes (9): builtFromMatch, { execSync }, fs, graphShort, headShort, minLen, path, REPORT (+1 more)

### Community 26 - "brave-bridge.js"
Cohesion: 0.31
Nodes (8): connect(), contentScriptSource, fs, getTabConnection(), getTabs(), handle(), path, tabWsCache

### Community 27 - "4. Engineering Bottlenecks Solved During Development"
Cohesion: 0.11
Nodes (17): 1. Executive Summary & Benchmark Matrix, 1. Pure Vision / "Computer Use" (Anthropic, SeeClick, CogAgent, Skyvern), 2. Landscape Analysis: Existing Solutions & Why They Fall Short, 2. Pure DOM / Accessibility-Tree Parsers (Stagehand, Chrome DevTools MCP, Playwright AI), 3. Hybrid Cloud Agents (Browser-Use), 3. Our Stand: The Bimodal Tiered Architecture, 4. Engineering Bottlenecks Solved During Development, 5. Live Test Validation Log (EduRAG-SIH Application) (+9 more)

### Community 28 - "recorder.js"
Cohesion: 0.26
Nodes (6): captureMap(), execute(), findByDomPath(), { captureMap }, { execute }, SessionRecorder

## Knowledge Gaps
- **146 isolated node(s):** `server`, `PAGES`, `tabState`, `name`, `version` (+141 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `StateGraph` connect `StateGraph` to `core/index.js`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Why does `resolveIntent()` connect `BridgeState` to `core/index.js`, `recorder.js`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Why does `MapStore` connect `MapStore` to `core/index.js`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **What connects `server`, `PAGES`, `tabState` to the rest of the system?**
  _146 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `demo-recorder.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
- **Should `bridge/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._