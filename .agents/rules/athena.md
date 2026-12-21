# Athena Browser Automation — Agent Enforcement Rule

Copy this rule to your workspace (`.agents/rules/athena.md`) or global Antigravity rules (`~/.gemini/config/rules/athena.md`) to enforce Athena as the agent's browser automation brain.

## 1. Mandatory Athena-First Browser Control

- **Never** launch visual `browser_subagent` sessions or capture screenshots when the `Athena` MCP server is available.
- **Always** drive live browser tabs through Athena's structured DOM/AX tools.

## 2. Single-Pass Query-First Protocol

1. **`list_tabs`**: Call once at the start of a browser task to get the target `tabId`, then reuse it.
2. **`query_ui` (Default Lookup)**: Search by keywords and/or `role` with a small `limit` (e.g. `5–10`). `query_ui` auto-captures and caches the page without dumping the full DOM. Reserve `capture_ui_map` for `summaryOnly: true` or small unfamiliar pages.
3. **Act (`click_by_intent` / `execute_action`)**: Always set `recapture: false` to avoid redundant full-page captures.
4. **Verify Once & Stop**: Run at most **one** post-action check (`query_ui` or `resolve_intent`) to confirm the state change, then stop.

## 3. Zero-Screenshot Verification

- Verify UI state, form inputs, and navigation outcomes using structured AX/DOM text only.
- Never request or inspect screenshots unless the user explicitly asks for one.

## 4. Circuit Breakers

- If `query_ui` / `resolve_intent` does not find an element on the first try, fall back to a broader text label or `search_ui_map` — do not loop `capture_ui_map` or `wait_for_idle`.
- Keep all configuration in `.env` and never hardcode local paths or credentials.
