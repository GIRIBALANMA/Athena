# SETUP.md — Running ui-map-agent as an MCP Server

This walks through getting the bridge running as a real MCP server, the
extension talking to it, and an MCP client (Claude Desktop, or any other
MCP host) calling it.

---

## 1. Prerequisites

- Node.js 18+ (`node -v`)
- Google Chrome (for the extension / `chrome.debugger`)
- An MCP client to connect to it — this guide uses Claude Desktop as the
  example, but any MCP-compatible host works the same way (point it at
  `node server.js` as a stdio server)

---

## 2. Install the bridge

```bash
cd adapters/bridge
npm install
```

This pulls in `@modelcontextprotocol/sdk` and `ws`. Nothing else needs
installing — `core/` has no dependencies of its own.

---

## 3. Sanity-check the bridge on its own

Before wiring in a real browser, confirm the MCP server + WebSocket server
both start cleanly:

```bash
node server.js
```

Expected output (on stderr):
```
[ui-map-agent bridge] MCP server on stdio, extension WebSocket on ws://localhost:8787
```

Leave it running, or `Ctrl+C` and continue — you'll start it properly via
the MCP client config in step 6. This step is just to catch install/port
issues early. If port `8787` is already in use, change `WS_PORT` at the top
of `server.js`.

---

## 4. Load the extension in your browser

Works the same way on any Chromium browser (Chrome, Brave, Edge, Opera,
Vivaldi) and on Firefox 109+ — it's plain WebExtension APIs, no
Chromium-only `chrome.debugger`/CDP involved.

**Chrome / Brave / Edge / Opera / Vivaldi:**
1. Open the extensions page (`chrome://extensions`, `brave://extensions`,
   `edge://extensions`, etc.)
2. Toggle **Developer mode** on
3. Click **Load unpacked**
4. Select the `adapters/extension/` folder
5. Click **service worker** (under "Inspect views") to open its console

**Firefox:**
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on**
3. Select `adapters/extension/manifest.json`
4. Click **Inspect** next to the loaded extension for its console

Either way, the background script tries to connect to
`ws://localhost:8787` immediately. If the bridge (step 3) is running,
you'll see:
```
[ui-map-agent] connected to bridge at ws://localhost:8787
```
If not, it retries every 2 seconds — start the bridge and it picks up the
connection on the next retry, no reload needed.

---

## 5. No special permissions to grant

Unlike a `chrome.debugger`-based approach, there's no debugger infobar and
no per-tab attach step — the content script is just part of the page like
any other extension script, so `capture_ui_map`/`execute_action` work
immediately on any tab once the extension is loaded.

One thing to know: the content script only auto-injects into pages loaded
*after* the extension was installed (per `manifest.json`'s
`content_scripts`). For tabs that were already open, `background.js`
injects it on demand via `scripting.executeScript` the first time you call
`capture_ui_map`/`execute_action` on that tab — no manual step needed,
just slightly slower on the very first call for an already-open tab.

---

## 6. Connect an MCP client

### Option A: Claude Desktop

Edit Claude Desktop's MCP config file:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Add:
```json
{
  "mcpServers": {
    "ui-map-agent": {
      "command": "node",
      "args": ["/absolute/path/to/Web2Map/adapters/bridge/server.js"]
    }
  }
}
```

Restart Claude Desktop. The 5 tools (`list_tabs`, `capture_ui_map`,
`resolve_intent`, `execute_action`, `find_path`) should appear under the
tool/connector picker.

### Option B: Antigravity IDE (Automatic on Launch)

Antigravity IDE automatically starts stdio MCP servers configured in `/home/gb/.gemini/antigravity-ide/mcp_config.json`.

Create or edit `/home/gb/.gemini/antigravity-ide/mcp_config.json`:
```json
{
  "mcpServers": {
    "ui-map-agent": {
      "command": "node",
      "args": ["/media/gb/projects/Web2Map/adapters/bridge/server.js"]
    }
  }
}
```
Whenever Antigravity starts up, it automatically launches the `ui-map-agent` bridge server and connects all 5 MCP tools (`list_tabs`, `capture_ui_map`, `resolve_intent`, `execute_action`, `find_path`).


### Option C: Verify without any real client first

If you want to confirm everything works before touching a real MCP client
config:
```bash
cd adapters/bridge
node test-e2e.js
```
This spawns the real MCP server and drives it with the real MCP SDK client,
but talks to a **mock** extension instead of Chrome — so it proves the
MCP+bridge wiring is correct even before step 4/5. If this passes but the
real extension doesn't connect, the problem is isolated to Chrome/CDP, not
the MCP layer.

---

## 7. Run a real capture, end to end

With the bridge running, extension loaded, and an MCP client connected,
open a real tab (any page) and call the tools in order:

1. **`list_tabs`** → find the `tabId` of the page you want
2. **`capture_ui_map`** with that `tabId` → returns the page's interactive
   elements
3. **`resolve_intent`** with `tabId` + `labelContains: "..."` (or `role`)
   → returns the matching element, no exploration needed
4. **`execute_action`** with `tabId`, the resolved `elementId`, `action:
   "click"`, and `nextUrlPattern` (what you expect the URL to become) →
   clicks it for real via CDP, recaptures the result, and records the
   transition in the graph
5. Repeat on more pages — after the same element leads to the same target
   from 2+ different pages, it auto-promotes to a global transition (see
   `core/demo-recorder.js` for the exact mechanic)
6. **`find_path`** between any two tabs' last-captured states to see the
   graph in action

---

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Extension console shows repeated "retrying in 2s" | Bridge isn't running, or wrong port |
| `capture_ui_map` times out | No tab matches the `tabId`, page has heavy shadow DOM/iframes not yet walked (see CHECKLIST.md), or the tab is a special page (`chrome://`, `about:`) content scripts can't run on |
| `execute_action` clicks the wrong spot | Page scrolled/resized between capture and execute — box coordinates are only valid for the state they were captured in; re-capture before executing if the page may have changed |
| MCP client doesn't show the tools | Check the client's logs for the config path; confirm `node server.js` runs cleanly on its own first (step 3) |
| Works on Chrome/Brave/Edge but not Firefox | Check Firefox version (needs 109+ for manifest v3 `service_worker`); older Firefox needs `"background": {"scripts": [...]}` instead |

---

## What's still manual (see CHECKLIST.md)

- Shadow DOM / iframe traversal isn't wired into `cdp-capture.js` yet
- Vision fallback (`core/vision.js`) still uses a mocked classifier
