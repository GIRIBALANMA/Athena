# Graph Report - Athena  (2026-09-15)

## Corpus Check
- 72 files · ~26,917 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 436 nodes · 568 edges · 38 communities (31 shown, 7 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.57)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `eccb1055`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- demo-recorder.js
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
- plugins/vision/index.js
- server.js
- Vision Providers
- launch-browser.js
- core/vision/surfaces.js
- main

## God Nodes (most connected - your core abstractions)
1. `StateGraph` - 11 edges
2. `scripts` - 11 edges
3. `UI Map Agent — Implementation Spec` - 11 edges
4. `VisionProvider` - 10 edges
5. `SETUP.md — Running Athena as an MCP Server` - 10 edges
6. `memory.md — UI Map Agent` - 10 edges
7. `BridgeState` - 9 edges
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

## Communities (38 total, 7 thin omitted)

### Community 0 - "demo-recorder.js"
Cohesion: 0.10
Nodes (23): crypto, domHash(), structuralSignature(), { captureMap }, { domHash }, { MapStore }, { patchMap }, { SessionRecorder } (+15 more)

### Community 1 - "core/index.js"
Cohesion: 0.13
Nodes (23): captureMap(), {
  INTERACTABLE_TAGS,
  TEXT_BEARING_TAGS,
  isInteractable,
  labelFor,
  domPath,
  semanticKey,
  stableId
}, crypto, domPath(), INTERACTABLE_TAGS, isInteractable(), labelFor(), semanticKey() (+15 more)

### Community 2 - "tools/index.js"
Cohesion: 0.17
Nodes (11): registerActionTools(), registerCaptureTools(), registerGraphTools(), registerAllTools(), registerIntentTools(), registerIdleTool(), registerInteractTools(), registerKeyboardTools() (+3 more)

### Community 3 - "scripts"
Cohesion: 0.09
Nodes (21): jsdom, author, dependencies, jsdom, description, keywords, license, main (+13 more)

### Community 5 - "bridge/package.json"
Cohesion: 0.12
Nodes (15): author, dependencies, @modelcontextprotocol/sdk, ws, description, keywords, license, main (+7 more)

### Community 6 - "manifest.json"
Cohesion: 0.13
Nodes (14): action, default_title, background, service_worker, content_scripts, description, host_permissions, manifest_version (+6 more)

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
Cohesion: 0.15
Nodes (12): 1. Run the Test Suite & Demos (No Browser Needed), 2. Launch Any Browser with Remote Debugging (Cross-Platform), 3. Connect Athena MCP to Your Live Browser, 🏛 Architecture, Athena, ⚡ Core Philosophy: 100% Platform Independent & Zero GPU by Default, Enabling Local Vision (Optional), 💻 Environment Variables (+4 more)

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

### Community 28 - "plugins/vision/index.js"
Cohesion: 0.05
Nodes (25): { captureMap, domHash, findOpaqueSurfaces, resolveViaVision, resolveIntent, createLocalVisionClassifier, createGeminiVisionClassifier, NullVisionProvider }, { JSDOM }, main(), mockVisionClassifier(), createGeminiVisionClassifier(), createLocalVisionClassifier(), { CustomVisionProvider }, { findOpaqueSurfaces, pathOf } (+17 more)

### Community 29 - "server.js"
Cohesion: 0.10
Nodes (17): closeAllCdpConnections(), __dirname, __filename, getTabConnection(), getTabs(), handleCdpCall(), isCdpAvailable(), tabWsCache (+9 more)

### Community 30 - "Vision Providers"
Cohesion: 0.22
Nodes (8): 1. `NullVisionProvider` (Default), 2. `OllamaVisionProvider` (Local GPU), 3. `GeminiVisionProvider` (Cloud Multimodal API), 4. `CustomVisionProvider`, Architecture: Core vs. Vision Plugin, Athena Pluggable Vision System, Programmatic Usage, Vision Providers

### Community 31 - "launch-browser.js"
Cohesion: 0.29
Nodes (5): args, browser, fs, path, { spawn }

### Community 37 - "main"
Cohesion: 0.83
Nodes (3): main(), reloadTab(), text()

## Knowledge Gaps
- **174 isolated node(s):** `__filename`, `__dirname`, `tabWsCache`, `server`, `PAGES` (+169 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `BridgeState` connect `server.js` to `core/index.js`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Why does `StateGraph` connect `StateGraph` to `core/index.js`, `server.js`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **What connects `__filename`, `__dirname`, `tabWsCache` to the rest of the system?**
  _174 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `demo-recorder.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10344827586206896 - nodes in this community are weakly interconnected._
- **Should `core/index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13445378151260504 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._
- **Should `bridge/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._