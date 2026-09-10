# Browser Automation Rules for Antigravity Agent

1. **NEVER call `browser_subagent` or visual screenshot tools for browser interaction.**
2. **ALWAYS use `ui-map-agent` MCP tools**:
   - `list_tabs` to find browser tabs
   - `capture_ui_map` to get structural DOM elements without screenshots
   - `click_by_intent` for instant fast clicks
   - `execute_action` (with `recapture: false`) for fast element execution
3. **No Screenshots**: The agent must perform all web navigation via DOM/AX tree lookups, without capturing or requesting browser screenshots.
