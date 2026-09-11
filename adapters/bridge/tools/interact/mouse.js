import { z } from 'zod';

/**
 * Mouse interaction MCP tools (hover_element, focus_element, click_at_coords).
 */
export function registerMouseTools(server, { bridge, state }) {
  // ─── Hover ──────────────────────────────────────────────────────────────────

  server.registerTool(
    'hover_element',
    {
      title: 'Hover over an element',
      description:
        'Dispatches pointerenter, pointerover, mouseenter, mouseover events at the given element center. ' +
        'Use for triggering hover menus, flyouts, tooltips, and interactive previews.',
      inputSchema: {
        tabId: z.number(),
        elementId: z.string().describe('ID of the element to hover (from a prior capture)')
      }
    },
    async ({ tabId, elementId }) => {
      const uiMap = state.lastUiMapByTab.get(tabId);
      const element = uiMap?.elements.find(e => e.id === elementId);
      if (!element) {
        return { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason: 'element_not_in_last_capture' }) }] };
      }
      const result = await bridge.callExtension('execute', { tabId, element, action: 'hover' });
      return { content: [{ type: 'text', text: JSON.stringify(result ?? { ok: true }) }] };
    }
  );

  // ─── Focus ──────────────────────────────────────────────────────────────────

  server.registerTool(
    'focus_element',
    {
      title: 'Focus an element',
      description:
        'Calls .focus() on the target element and fires focus/focusin events. ' +
        'Use to prepare an input for keyboard commands or check focus rings.',
      inputSchema: {
        tabId: z.number(),
        elementId: z.string().describe('ID of the element to focus (from a prior capture)')
      }
    },
    async ({ tabId, elementId }) => {
      const uiMap = state.lastUiMapByTab.get(tabId);
      const element = uiMap?.elements.find(e => e.id === elementId);
      if (!element) {
        return { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason: 'element_not_in_last_capture' }) }] };
      }
      const result = await bridge.callExtension('execute', { tabId, element, action: 'focus' });
      return { content: [{ type: 'text', text: JSON.stringify(result ?? { ok: true }) }] };
    }
  );

  // ─── Direct coordinate click ────────────────────────────────────────────────

  server.registerTool(
    'click_at_coords',
    {
      title: 'Click at viewport coordinates',
      description:
        'Dispatches a full mouse click sequence (mousedown, mouseup, click) at the given (x, y) viewport coordinates. ' +
        'Use for clicking non-DOM canvas regions, SVG shapes, or coordinates derived from a vision model. ' +
        'Bypasses element resolution and fires directly at document.elementFromPoint(x, y).',
      inputSchema: {
        tabId: z.number(),
        x: z.number().describe('X coordinate in viewport pixels'),
        y: z.number().describe('Y coordinate in viewport pixels'),
        button: z.enum(['left', 'middle', 'right']).default('left').describe('Mouse button to click')
      }
    },
    async ({ tabId, x, y, button }) => {
      const result = await bridge.callExtension('clickAtCoords', { tabId, x, y, button });
      return { content: [{ type: 'text', text: JSON.stringify(result ?? { ok: true }) }] };
    }
  );
}
