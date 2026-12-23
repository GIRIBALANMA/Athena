<p align="center">
  <img src="logo.png" alt="Athena Logo" width="220" />
</p>

# Athena

**Deterministic Precomputed UI Map Engine for Browser AI Agents**

Instead of an AI agent screenshotting and vision-guessing its way through every webpage turn, **Athena** captures a structured map of the page once (DOM/accessibility tree + bounding box coordinates), caches it, keeps it patched incrementally via MutationObserver, and lets agents query *"where is element X?"* and *"click Y"* in a single turn at **~1ms latency and 0 tokens**.

---

## ⚡ Core Philosophy: 100% Platform Independent & Zero GPU by Default

- **Runs on Literally Any System**: Windows, macOS, and Linux out of the box with zero external shell dependencies.
- **Zero GPU Required by Default**: Core Athena operates purely on DOM and Accessibility (AX) trees. It consumes **0 MB VRAM** and **0 AI tokens** for 99% of web applications.
- **Pluggable Vision ("Plugged in when available")**: For opaque surfaces (HTML5 `<canvas>`, WebGL games, complex SVG drawings) where no DOM nodes exist, Athena provides an independent, pluggable Vision Plugin (`plugins/vision/`).
  - **No GPU?** Athena runs cleanly in pure DOM/AX mode without errors. Or plug in the **Gemini Cloud Provider** with an API key.
  - **Local GPU available?** Plug in the **Ollama Provider** (e.g. `qwen3-vl:2b`) for 100% offline, local vision grounding.

---

## 🏛 Architecture

```
   Antigravity / Claude / Cursor / any MCP Agent
                     │  MCP Tool Calls (stdio)
                     ▼
         adapters/bridge (McpServer)
         ├── StateGraph & ActionRecorder
         ├── Cross-Platform WebSocket Bridge (ws://127.0.0.1:8787)
         └── Pluggable Vision Provider (plugins/vision)
                     │
         ┌───────────┴────────────┐
         ▼                        ▼
  adapters/extension     scripts/brave-bridge.js
  (Chrome/Brave/Edge)    (Direct CDP bridge)
         │                        │
         └───────────┬────────────┘
                     ▼
             Active Browser Tab
```

- **`core/`** — Framework-agnostic engine: capture, element extraction, semantic keys, hashing, cache, mutation watcher, planner, state graph, and session recorder.
- **`plugins/vision/`** — Decoupled pluggable vision engine. Supports `NullVisionProvider` (0 GPU default), `OllamaVisionProvider` (local Qwen3-VL), `GeminiVisionProvider` (cloud API), and `CustomVisionProvider`.
- **`adapters/bridge/`** — Official MCP Server (`@modelcontextprotocol/sdk`) exposing DOM navigation and action tools over stdio.
- **`adapters/extension/`** — Standard WebExtension content script providing universal browser compatibility (Chrome, Brave, Edge, Firefox).
- **`scripts/launch-browser.js`** — Universal browser launcher automatically detecting Brave, Chrome, Edge, and Chromium across Windows, macOS, and Linux.

---

## 🚀 Quickstart

### 1. Install & Verify (Cross-Platform)
```bash
git clone https://github.com/GIRIBALANMA/Athena.git
cd Athena
npm run setup
npm run doctor
```
`npm run setup` is idempotent: it installs root and MCP bridge dependencies, creates `.env` from `.env.example` without overwriting existing settings, validates configuration, and prints your MCP client config.

> **Windows PowerShell:** If `npm.ps1` is blocked by execution policy, run `node scripts/setup.js` and `node scripts/doctor.js` directly, or use `npm.cmd`.

### 2. Run the Full Test Suite (No Browser Needed)
```bash
npm test
```
Runs unit tests (`tests/`), core demos (`demos/`), extension-core sync checks, and end-to-end MCP bridge tests.

### 3. Launch Any Browser with Remote Debugging (Cross-Platform)
```bash
npm run browser
```
Automatically finds your installed browser (Brave, Chrome, Edge, Chromium) on Windows, macOS, or Linux, and opens it with remote debugging enabled on port `9222`.

### 4. Connect Athena MCP to Your Live Browser
```bash
# Terminal 1: Launch Athena MCP server
npm run bridge

# Terminal 2 (optional): Connect standalone CDP bridge
npm run bridge:brave
```

See [SETUP.md](SETUP.md) for general MCP client setup, or [docs/ANTIGRAVITY_GUIDE.md](docs/ANTIGRAVITY_GUIDE.md) for the complete **Antigravity IDE MCP & Agent Rule ("Brain")** setup guide.

### 5. One-Click Antigravity Setup & Global Rule (Copy & Paste)
Open Antigravity inside your cloned `Athena` folder and paste this prompt to automatically register the MCP server and enforce the global Athena Agent Rule:

```text
Set up Athena MCP and its global Agent Rule for me on this machine:
1. Run `node scripts/setup.js` and `node scripts/doctor.js` in this repository to install dependencies and verify the environment.
2. Open (or create) my Antigravity MCP JSON config file (`~/.gemini/antigravity/mcp_config.json` on Linux/macOS or `%USERPROFILE%\.gemini\antigravity\mcp_config.json` on Windows) and add the `Athena` entry under `"mcpServers"` without removing any existing servers:
   {
     "mcpServers": {
       "Athena": {
         "command": "node",
         "args": ["<absolute-path-to-Athena>/adapters/bridge/server.js"]
       }
     }
   }
   (Use the exact resolved path printed by `node scripts/setup.js`.)
3. Copy `.agents/rules/athena.md` from this repository to my global Antigravity rules (`~/.gemini/config/rules/athena.md` on Linux/macOS or `%USERPROFILE%\.gemini\config\rules\athena.md` on Windows) so Athena-first, query-first, zero-screenshot browser automation is enforced globally.
4. Confirm both files were updated and remind me to reload MCP servers in Antigravity.
```

---

## 🔌 Pluggable Vision System

Vision is completely decoupled into `plugins/vision/` and works as an optional plug.

| Provider | Hardware / Requirements | Description |
|---|---|---|
| **Null Provider** (Default) | None (0 MB VRAM, 0 tokens) | Clean default. Pure DOM/AX mode. Returns diagnostic if canvas is queried. |
| **Ollama Provider** | Local GPU / CPU + Ollama | 100% offline, private vision grounding using local models (e.g. `qwen3-vl:2b`). |
| **Gemini Provider** | Cloud API Key (`GEMINI_API_KEY`) | Ideal for machines with **NO GPU** that still need canvas vision capabilities. |
| **Custom Provider** | Custom JavaScript function | Plug in any custom inference endpoint or mock function. |

### Enabling Local Vision (Optional)
```bash
# 1. Pull the lightweight 2B vision model (~1.9 GB)
npm run model:download

# 2. Start Athena with Ollama vision enabled
ATHENA_VISION_PROVIDER=ollama npm run bridge
```

---

## 🛠 MCP Tools Exposed

| Tool | Parameters | Purpose |
|---|---|---|
| `list_tabs` | — | Lists all open browser tabs with IDs and URLs |
| `capture_ui_map` | `tabId` | Captures and caches the complete DOM/AX UI map |
| `resolve_intent` | `tabId`, `labelContains`, `role`, `semanticKey` | Instant map lookup for target element without exploration |
| `click_by_intent` | `tabId`, `labelContains`, `role` | Instant single-pass click by label/role (zero screenshots) |
| `execute_action` | `tabId`, `elementId`, `action` | Dispatches click, focus, or hover and auto-records transitions |
| `type_text` | `tabId`, `text`, `elementId?` | Types text into an element or the current active focus |
| `press_key` | `tabId`, `key`, `modifiers?` | Presses keyboard keys (e.g. `Enter`, `Tab`, `Shift+Tab`) |
| `scroll_page` | `tabId`, `direction`, `amount`, `elementId?` | Scrolls viewport or scrolls a specific element into view |
| `click_at_coords` | `tabId`, `x`, `y` | Native coordinates click for non-DOM canvas regions |
| `wait_for_idle` | `tabId`, `settleMs?`, `selector?` | Waits for network settle or DOM selector appearance/removal |
| `find_path` | `fromTabId`, `toTabId` | Shortest path between two known application states in the graph |
| `get_vision_status` | — | Inspects active vision provider (pure DOM mode vs local GPU vs cloud) |

---

## 💻 Environment Variables

| Variable | Default | Description |
|---|---|---|
| `ATHENA_PORT` | `8787` | WebSocket port connecting bridge to browser extension |
| `CDP_PORT` | `9222` | Remote debugging port used by `npm run browser` |
| `CDP_HOST` | `http://127.0.0.1:9222` | Remote debugging endpoint for direct CDP connection |
| `ATHENA_VISION_PROVIDER` | `auto` | Vision provider: `auto` (default), `null`, `ollama`, or `gemini` |
| `LOCAL_VISION_HOST` | `http://127.0.0.1:11434` | Ollama daemon endpoint |
| `LOCAL_VISION_MODEL` | `qwen3-vl:2b` | Model name for local vision classification |
| `GEMINI_API_KEY` | — | Google Gemini API key for zero-GPU cloud vision |
| `GEMINI_VISION_MODEL` | `gemini-2.5-flash` | Gemini model name for cloud vision |
| `BROWSER_PATH` | — | Custom path to browser executable (overrides auto-detection) |

---

## 📄 License & Governance
- **License**: [ISC](LICENSE)
- **Contributing**: See [CONTRIBUTING.md](CONTRIBUTING.md)
- **Security**: See [SECURITY.md](SECURITY.md)
