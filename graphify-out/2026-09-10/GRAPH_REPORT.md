# Graph Report - /media/gb/projects/Web2Map  (2026-09-10)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 204 nodes · 311 edges · 15 communities (12 shown, 3 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.59)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `10906b8e`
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

## God Nodes (most connected - your core abstractions)
1. `StateGraph` - 11 edges
2. `domHash()` - 8 edges
3. `MapStore` - 8 edges
4. `elementFromNode()` - 8 edges
5. `BridgeState` - 7 edges
6. `registerAllTools()` - 7 edges
7. `labelFor()` - 7 edges
8. `scripts` - 7 edges
9. `isInteractable()` - 6 edges
10. `domPath()` - 6 edges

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

## Communities (15 total, 3 thin omitted)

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
Cohesion: 0.17
Nodes (12): createExtensionBridge(), freePort(), bridge, server, state, transport, registerActionTools(), registerCaptureTools() (+4 more)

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
Cohesion: 0.26
Nodes (9): captureUiMap(), executeAction(), findByDomPath(), INTERACTABLE_TAGS, isInteractable(), labelFor(), quickHash(), semanticKey() (+1 more)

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
Cohesion: 0.60
Nodes (5): connect(), ensureContentScript(), handle(), logToServer(), sendToTab()

## Knowledge Gaps
- **63 isolated node(s):** `server`, `PAGES`, `tabState`, `name`, `version` (+58 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `StateGraph` connect `StateGraph` to `core/index.js`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Why does `resolveIntent()` connect `.resolve` to `recorder.js`, `core/index.js`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Why does `MapStore` connect `MapStore` to `core/index.js`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `domHash()` (e.g. with `hash.js` and `main()`) actually correct?**
  _`domHash()` has 6 INFERRED edges - model-reasoned connections that need verification._
- **What connects `server`, `PAGES`, `tabState` to the rest of the system?**
  _63 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `demo-recorder.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._