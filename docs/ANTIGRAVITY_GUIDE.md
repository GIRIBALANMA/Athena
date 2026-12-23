# Antigravity IDE Setup & Agent Rule Guide

This guide explains how to connect **Athena** as an MCP server in **Antigravity** and how to install the **Agent Rule** that enforces Athena as your browser automation brain across projects.

---

## Part 1: Install & Validate Athena

```bash
git clone https://github.com/GIRIBALANMA/Athena.git
cd Athena
npm run setup
npm run doctor
```

> **Windows PowerShell note:** If you see `npm.ps1 cannot be loaded because running scripts is disabled on this system`, run `node scripts/setup.js` and `node scripts/doctor.js` directly (no policy change needed), use `npm.cmd run setup`, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once in PowerShell.

`npm run setup` installs all dependencies, creates `.env` from `.env.example`, validates your configuration, and prints a ready-to-paste `mcpServers` JSON block with your exact local path.

---

## Part 2: Register Athena MCP in Antigravity

Add the `Athena` entry printed by `npm run setup` to your Antigravity MCP configuration file:

- **Linux / macOS**: `~/.gemini/antigravity/mcp_config.json`
- **Windows**: `%USERPROFILE%\.gemini\antigravity\mcp_config.json`

```json
{
  "mcpServers": {
    "Athena": {
      "command": "node",
      "args": ["/absolute/path/to/Athena/adapters/bridge/server.js"]
    }
  }
}
```

> Replace `/absolute/path/to/Athena/...` with the exact path printed by `npm run setup`.

Restart or reload MCP servers in Antigravity. You should now see Athena tools such as `list_tabs`, `query_ui`, `resolve_intent`, `click_by_intent`, `execute_action`, `type_text`, `press_key`, `scroll_page`, `wait_for_idle`, `find_path`, and `get_vision_status`.

---

## Part 3: Connect Your Browser

Choose **either** option:

1. **Browser Extension (No remote debugging needed)**:
   - Open `chrome://extensions` (or `brave://extensions` / `edge://extensions`), enable **Developer mode**, click **Load unpacked**, and select `adapters/extension/`.
   - On Firefox 109+, open `about:debugging#/runtime/this-firefox` and load `adapters/extension/manifest.json`.
2. **Remote Debugging Fallback**:
   - Run `npm run browser` to launch your detected browser with remote debugging on port `9222`.

---

## Part 4: Enforce Athena with the Agent Rule ("Brain")

Installing the MCP server gives Antigravity the *tools*, while an **Agent Rule** acts as the *brain* that enforces how the agent uses them (preventing slow screenshot loops or redundant full-page dumps).

Copy [.agents/rules/athena.md](../.agents/rules/athena.md) to one of two places:

- **Global (applies to every workspace)**:
  - Linux / macOS: `~/.gemini/config/rules/athena.md`
  - Windows: `%USERPROFILE%\.gemini\config\rules\athena.md`
- **Per-project (applies only to one repo)**:
  - `<your-project>/.agents/rules/athena.md`

### What the Rule Enforces

1. **Athena-First**: Uses Athena DOM/AX tools instead of visual browser subagents.
2. **Query-First**: Defaults to `query_ui` (ranked matches) instead of dumping the full page.
3. **Single-Pass Execution**: Uses `recapture: false` on clicks/actions and caps verification to one check.
4. **Zero Screenshots**: Verifies UI state via structured accessibility/DOM data unless you explicitly ask for a screenshot.

---

## Part 5: One-Click Antigravity Prompt (Copy & Paste)

Want Antigravity to set up the MCP server and global rule for you automatically? Open Antigravity inside your cloned `Athena` folder and paste this prompt:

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
