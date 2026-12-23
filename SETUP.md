# SETUP.md — Running Athena as an MCP Server

This guide walks through installing Athena, verifying your environment, loading the browser extension (or using CDP), and connecting an MCP client.

---

## 1. Prerequisites

- **Node.js 18.17+** (`node -v`) — recommended Node 20+ or 22+
- **A Chromium-based browser** (Brave, Google Chrome, Microsoft Edge, Chromium) or **Firefox 109+**
- **An MCP-compatible client** (Antigravity IDE, Claude Desktop, Cursor, etc.)

---

## 2. Automated Setup

Run the idempotent setup command from the repository root:

```bash
npm run setup
```

> **Windows PowerShell note:** If PowerShell blocks `npm.ps1` (`PSSecurityException`), run `node scripts/setup.js` and `node scripts/doctor.js` directly, use `npm.cmd run setup`, or allow local scripts once with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

This will:
1. Verify your Node.js version.
2. Install root and `adapters/bridge` dependencies.
3. Create `.env` from `.env.example` (if `.env` does not already exist; existing files are never overwritten).
4. Validate your configuration and print a ready-to-paste MCP client snippet with your machine's exact path.

Then run the environment health check:

```bash
npm run doctor
```

---

## 3. Sanity-Check & Run Tests

Run the full test suite (unit tests, core demos, sync checks, and end-to-end MCP bridge tests):

```bash
npm test
```

You can also start the bridge standalone to verify it listens cleanly:

```bash
npm run bridge
```

Expected stderr output:
```
[Athena bridge] MCP server on stdio, extension WebSocket on ws://localhost:8787
```

---

## 4. Connect a Browser

You can connect Athena to your browser in **either** of two ways:

### Option A: Browser Extension (Chrome, Brave, Edge, Opera, Vivaldi, Firefox)

1. **Chromium browsers**: Open `chrome://extensions` (or `brave://extensions`, `edge://extensions`), enable **Developer mode**, click **Load unpacked**, and select the `adapters/extension/` folder.
2. **Firefox 109+**: Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `adapters/extension/manifest.json`.

The extension connects automatically to `ws://127.0.0.1:8787` and retries every 2 seconds if the bridge is started later.

### Option B: Direct CDP Fallback (No Extension Needed)

Launch a browser with remote debugging enabled:

```bash
npm run browser
```

When no extension socket is connected, the Athena bridge automatically falls back to CDP on `CDP_HOST` (default `http://127.0.0.1:9222`).

---

## 5. Connect an MCP Client

Use the JSON snippet printed by `npm run setup`:

```json
{
  "mcpServers": {
    "Athena": {
      "command": "node",
      "args": ["/path/to/Athena/adapters/bridge/server.js"]
    }
  }
}
```

- **Claude Desktop**:
  - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
  - Windows: `%APPDATA%\Claude\claude_desktop_config.json`
  - Linux: `~/.config/Claude/claude_desktop_config.json`
- **Antigravity IDE**: See [docs/ANTIGRAVITY_GUIDE.md](docs/ANTIGRAVITY_GUIDE.md) for full Antigravity MCP registration and the `.agents/rules/athena.md` agent rule template.
- **Cursor / Other MCP Clients**: Add the `Athena` entry to your MCP servers configuration file.

---

## 6. Configuration

Copy `.env.example` to `.env` (done automatically by `npm run setup`) and adjust as needed. All environment variables are validated at startup. See `.env.example` for full documentation.

---

## 7. Upgrading & Uninstalling

### Upgrade
```bash
git pull
npm run setup
npm test
```

### Uninstall
1. Remove the `Athena` entry from your MCP client config.
2. Remove the unpacked extension from your browser's extensions page.
3. Delete the cloned `Athena` directory.
