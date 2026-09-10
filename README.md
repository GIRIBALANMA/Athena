# ui-map-agent

Precomputed UI map for browser agents. Instead of an agent screenshotting +
vision-guessing its way around a page on every step, this captures a map of
the page once (DOM/accessibility tree + real coordinates), caches it, keeps
it patched as the page changes, and lets the agent look up "where is X" and
"how do I get from here to there" directly.

## Architecture

```
   Antigravity / Claude / any MCP-compatible agent
                    │  MCP tool calls
                    ▼
        adapters/bridge  (real MCP server, stdio)
                    │  WebSocket (localhost:8787)
                    ▼
        adapters/extension  (WebExtension, any Chromium browser + Firefox)
                    │  content script: getBoundingClientRect(),
                    │                  node.click() / native input
                    ▼
                Live browser tab
```

- **core/** — framework-agnostic engine: capture, hash, cache, mutation
  patching, planner, state graph, auto-recording. No browser dependency.
  Tested standalone via `core`'s `demo*.js` files using jsdom.
- **adapters/extension/** — capture/execute via a content script using
  only standard DOM/WebExtension APIs (no `chrome.debugger`/CDP, which is
  Chromium-only). This is what makes it work identically on Chrome, Brave,
  Edge, Opera, Vivaldi, **and Firefox 109+** — anything that supports
  WebExtensions.
- **adapters/bridge/** — a real MCP server (`@modelcontextprotocol/sdk`)
  that exposes the map as callable tools, talking to the extension over a
  local WebSocket. This is what an agent (Antigravity, Claude, etc.)
  actually connects to.

One core, two adapters. The extension captures, the bridge exposes.

## Quickstart

### 1. Run the core demos (no browser needed)
```bash
npm test            # runs all 5 core demos
# or run individually:
node demos/demo.js
node demos/demo-graph.js
node demos/demo-vision.js
node demos/demo-persistent.js
node demos/demo-recorder.js
```

### 2. Run the bridge (MCP server + WebSocket)
```
cd adapters/bridge
npm install
node server.js
```
This starts:
- an MCP server on stdio (what an MCP client/agent connects to)
- a WebSocket server on `ws://localhost:8787` (what the extension connects to)

### 3. Load the extension
Load `adapters/extension/` as an unpacked extension
(`chrome://extensions` or `brave://extensions` or `edge://extensions` →
Developer mode → Load unpacked; Firefox: `about:debugging` → Load
Temporary Add-on). Its background script connects to the bridge
automatically, no browser-specific setup needed.

### 4. Verify the whole pipeline without a real browser
```
cd adapters/bridge
node test-e2e.js
```
This spawns the real MCP server, connects a mock extension (fake-but-
correctly-shaped CDP data), and drives `list_tabs` → `capture_ui_map` →
`resolve_intent` → `execute_action` → `find_path` through actual MCP tool
calls, proving the wiring works end to end.

## MCP tools exposed

| Tool | Purpose |
|---|---|
| `list_tabs` | List open browser tabs |
| `capture_ui_map` | Capture + cache the current page's UI map |
| `resolve_intent` | Look up an element by role/label/semanticKey — no exploration |
| `execute_action` | Click/type on a resolved element, auto-record the resulting transition |
| `find_path` | Shortest known path between two captured states, using the graph |

## Known gaps (see CHECKLIST.md)

- `adapters/extension/content-script.js` uses a simple non-cryptographic
  hash for `domHash`/element IDs — fine for cache keying, not a security
  primitive.
- Vision fallback (`core/vision.js`) still uses a mocked classifier —
  swapping in a real vision-model API call is a documented open item.
- Firefox pre-109 needs `"background": {"scripts": [...]}` instead of
  `service_worker` in the manifest — not handled automatically.
