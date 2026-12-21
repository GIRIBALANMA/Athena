# Graph Report - Athena  (2026-12-21)

## Corpus Check
- 81 files · ~283,060 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 539 nodes · 711 edges · 45 communities (34 shown, 11 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 37 edges (avg confidence: 0.56)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c3e50144`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- core.test.js
- core/index.js
- tools/index.js
- scripts
- StateGraph
- bridge/package.json
- manifest.json
- content-script.js
- download-vision-model.js
- main
- mock-extension.js
- MapStore
- background.js
- logger.js
- UI Map Agent — Implementation Spec
- plugins/vision/index.js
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
- Athena & Qwen3-VL: Engineering Benchmark & Architectural Post-Mortem
- VisionProvider
- server.js
- Vision Providers
- doctor.js
- core/vision/surfaces.js
- vision.test.js
- demo-vision.js
- OllamaVisionProvider
- bridge-unit.test.js
- CustomVisionProvider
- GeminiVisionProvider
- NullVisionProvider
- main

## God Nodes (most connected - your core abstractions)
1. `scripts` - 16 edges
2. `loadConfig()` - 12 edges
3. `StateGraph` - 11 edges
4. `UI Map Agent — Implementation Spec` - 11 edges
5. `BridgeState` - 10 edges
6. `VisionProvider` - 10 edges
7. `memory.md — UI Map Agent` - 10 edges
8. `registerAllTools()` - 8 edges
9. `registerInteractTools()` - 8 edges
10. `domHash()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `main()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo-graph.js → core/hash.js
- `main()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo.js → core/hash.js
- `main()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo-vision.js → core/hash.js
- `capture()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo-persistent.js → core/hash.js
- `main()` --indirect_call--> `domHash()`  [INFERRED]
  demos/demo-recorder.js → core/hash.js

## Import Cycles
- None detected.

## Communities (45 total, 11 thin omitted)

### Community 0 - "core.test.js"
Cohesion: 0.09
Nodes (27): crypto, domHash(), structuralSignature(), { captureMap }, { domHash }, { MapStore }, { patchMap }, { SessionRecorder } (+19 more)

### Community 1 - "core/index.js"
Cohesion: 0.09
Nodes (25): BridgeState, captureMap(), {
  INTERACTABLE_TAGS,
  TEXT_BEARING_TAGS,
  isInteractable,
  labelFor,
  domPath,
  semanticKey,
  stableId
}, crypto, domPath(), INTERACTABLE_TAGS, isInteractable(), labelFor() (+17 more)

### Community 2 - "tools/index.js"
Cohesion: 0.17
Nodes (11): registerActionTools(), registerCaptureTools(), registerGraphTools(), registerAllTools(), registerIntentTools(), registerIdleTool(), registerInteractTools(), registerKeyboardTools() (+3 more)

### Community 3 - "scripts"
Cohesion: 0.06
Nodes (34): jsdom, author, description, devDependencies, jsdom, engines, node, browser-automation (+26 more)

### Community 5 - "bridge/package.json"
Cohesion: 0.08
Nodes (23): author, dependencies, @modelcontextprotocol/sdk, ws, zod, description, engines, node (+15 more)

### Community 6 - "manifest.json"
Cohesion: 0.07
Nodes (26): action, default_icon, default_title, background, service_worker, content_scripts, 128, 16 (+18 more)

### Community 7 - "content-script.js"
Cohesion: 0.18
Nodes (11): captureUiMap(), executeAction(), findByDomPath(), INTERACTABLE_TAGS, isInteractable(), labelFor(), quickHash(), scrollPage() (+3 more)

### Community 8 - "download-vision-model.js"
Cohesion: 0.40
Nodes (3): checkResult, pullResult, { spawnSync }

### Community 9 - "main"
Cohesion: 0.83
Nodes (3): main(), reloadTab(), text()

### Community 10 - "mock-extension.js"
Cohesion: 0.32
Nodes (6): connectMockExtension(), handle(), PAGES, tabState, main(), text()

### Community 12 - "background.js"
Cohesion: 0.60
Nodes (5): connect(), CONTENT_SCRIPT_METHODS, ensureContentScript(), handle(), sendToTab()

### Community 15 - "UI Map Agent — Implementation Spec"
Cohesion: 0.14
Nodes (13): 10. Milestones, 1. Problem, 2. Core Idea, 3. High-Level Flow, 4. Data Model, 5. Components, 6. Cache Strategy, 7. State Graph (optional, for repeat flows) (+5 more)

### Community 16 - "plugins/vision/index.js"
Cohesion: 0.29
Nodes (7): { findOpaqueSurfaces, pathOf }, { GeminiVisionProvider }, { OllamaVisionProvider }, { VisionProvider }, resolveViaVision(), findOpaqueSurfaces(), pathOf()

### Community 17 - "memory.md — UI Map Agent"
Cohesion: 0.18
Nodes (10): Done: auto-recording transitions (lib/recorder.js), Done: full repo restructure + real extension + real MCP bridge, Done: made the extension browser-independent (dropped chrome.debugger/CDP), Fix: persistent cross-page elements (e.g. nav bar buttons), Known risks, memory.md — UI Map Agent, Next steps, Project (+2 more)

### Community 18 - "Athena"
Cohesion: 0.06
Nodes (31): Contributing to Athena, Development Setup, Important Conventions, 1. Install & Verify (Cross-Platform), 2. Run the Full Test Suite (No Browser Needed), 3. Launch Any Browser with Remote Debugging (Cross-Platform), 4. Connect Athena MCP to Your Live Browser, 🏛 Architecture (+23 more)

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

### Community 27 - "Athena & Qwen3-VL: Engineering Benchmark & Architectural Post-Mortem"
Cohesion: 0.10
Nodes (19): 1. Executive Summary & Benchmark Matrix, 1. Pure Vision / "Computer Use" (Anthropic, SeeClick, CogAgent, Skyvern), 2. Landscape Analysis: Existing Solutions & Why They Fall Short, 2. Pure DOM / Accessibility-Tree Parsers (Stagehand, Chrome DevTools MCP, Playwright AI), 3. Hybrid Cloud Agents (Browser-Use), 3. Our Stand: The Bimodal Tiered Architecture, 4. Engineering Bottlenecks Solved During Development, 5. Live Test Validation Log (EduRAG-SIH Application) (+11 more)

### Community 28 - "VisionProvider"
Cohesion: 0.21
Nodes (4): VisionProvider, { VisionProvider }, { VisionProvider }, { VisionProvider }

### Community 29 - "server.js"
Cohesion: 0.16
Nodes (14): closeAllCdpConnections(), __dirname, __filename, getTabConnection(), getTabs(), handleCdpCall(), isCdpAvailable(), tabWsCache (+6 more)

### Community 30 - "Vision Providers"
Cohesion: 0.22
Nodes (8): 1. `NullVisionProvider` (Default), 2. `OllamaVisionProvider` (Local GPU), 3. `GeminiVisionProvider` (Cloud Multimodal API), 4. `CustomVisionProvider`, Architecture: Core vs. Vision Plugin, Athena Pluggable Vision System, Programmatic Usage, Vision Providers

### Community 31 - "doctor.js"
Cohesion: 0.06
Nodes (47): fs, loadConfig(), loadDotEnv(), parseDotEnv(), parsePort(), path, redactConfig(), ROOT_DIR (+39 more)

### Community 37 - "vision.test.js"
Cohesion: 0.25
Nodes (7): { CustomVisionProvider }, { NullVisionProvider }, { resolveViaVision }, assert, {
  createVisionPlugin,
  NullVisionProvider,
  CustomVisionProvider,
  findOpaqueSurfaces,
  resolveViaVision
}, { describe, it }, { JSDOM }

### Community 38 - "demo-vision.js"
Cohesion: 0.33
Nodes (6): { captureMap, domHash, findOpaqueSurfaces, resolveViaVision, resolveIntent, createLocalVisionClassifier, createGeminiVisionClassifier, NullVisionProvider }, { JSDOM }, main(), mockVisionClassifier(), createGeminiVisionClassifier(), createLocalVisionClassifier()

### Community 40 - "bridge-unit.test.js"
Cohesion: 0.29
Nodes (5): assert, { describe, it }, net, path, { pathToFileURL }

### Community 44 - "main"
Cohesion: 0.83
Nodes (3): main(), reloadTab(), text()

## Knowledge Gaps
- **239 isolated node(s):** `__filename`, `__dirname`, `tabWsCache`, `server`, `PAGES` (+234 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `BridgeState` connect `core/index.js` to `server.js`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Why does `StateGraph` connect `StateGraph` to `core/index.js`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **What connects `__filename`, `__dirname`, `tabWsCache` to the rest of the system?**
  _239 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `core.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09269162210338681 - nodes in this community are weakly interconnected._
- **Should `core/index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.0927536231884058 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._
- **Should `bridge/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._