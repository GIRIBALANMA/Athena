import { z } from 'zod';

/**
 * Keyboard interaction MCP tools (type_text, press_key).
 */
export function registerKeyboardTools(server, { bridge, state }) {
  // ─── Type text ──────────────────────────────────────────────────────────────

  server.registerTool(
    'type_text',
    {
      title: 'Type text into an element or the focused element',
      description:
        'Types text into the browser. If elementId is provided, focuses that element first then types. ' +
        'If omitted, types at whatever element currently has focus. ' +
        'Fires native input and change events so React/Vue/Angular reactive bindings update correctly.',
      inputSchema: {
        tabId: z.number(),
        text: z.string().describe('The text to type'),
        elementId: z.string().optional().describe('Element to focus before typing. Omit to type at current focus.'),
        append: z.boolean().default(false).describe('If true, appends to existing value. If false (default), replaces it.')
      }
    },
    async ({ tabId, text, elementId, append }) => {
      let element = null;
      if (elementId) {
        const uiMap = state.lastUiMapByTab.get(tabId);
        element = uiMap?.elements.find(e => e.id === elementId) || null;
        if (!element) {
          return { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason: 'element_not_in_last_capture' }) }] };
        }
        // Focus the element first via existing execute pathway
        await bridge.callExtension('execute', { tabId, element, action: 'focus' });
      }
      const result = await bridge.callExtension('typeAtFocus', { tabId, text, append, element });
      return { content: [{ type: 'text', text: JSON.stringify(result ?? { ok: true }) }] };
    }
  );

  // ─── Key press ──────────────────────────────────────────────────────────────

  server.registerTool(
    'press_key',
    {
      title: 'Press a keyboard key',
      description:
        'Dispatches a keydown + keyup event pair for the given key on the active element or document. ' +
        'Use for Enter (submit forms), Tab (move focus), Escape (close modals/dropdowns), ' +
        'Arrow keys (navigate lists/menus), Backspace, Delete, etc.',
      inputSchema: {
        tabId: z.number(),
        key: z.string().describe('Key name, e.g. Enter, Tab, Escape, ArrowDown, ArrowUp, Backspace, Delete, Space'),
        modifiers: z.array(z.enum(['ctrlKey', 'shiftKey', 'altKey', 'metaKey'])).default([])
          .describe('Optional modifier keys to hold while pressing, e.g. ["shiftKey"] for Shift+Tab')
      }
    },
    async ({ tabId, key, modifiers }) => {
      const result = await bridge.callExtension('pressKey', { tabId, key, modifiers });
      return { content: [{ type: 'text', text: JSON.stringify(result ?? { ok: true }) }] };
    }
  );
}
