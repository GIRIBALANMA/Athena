# Browser Automation Rules for Antigravity Agent

1. **NEVER call `browser_subagent` or visual screenshot tools for browser interaction.**
2. **ALWAYS use `Athena` MCP tools (Query-First)**:
   - `list_tabs` to find browser tabs
   - `query_ui` as the **mandatory default** to search the page by keywords/role (auto-captures and caches on the server without dumping the whole page)
   - `capture_ui_map` only with `summaryOnly: true` for background indexing, or rarely when a full overview of a small unfamiliar page is strictly needed
   - `click_by_intent` for instant fast clicks
   - `execute_action` (with `recapture: false`) for fast element execution
3. **No Screenshots**: The agent must perform all web navigation via DOM/AX tree lookups, without capturing or requesting browser screenshots.
