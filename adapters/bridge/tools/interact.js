import { z } from 'zod';

/**
 * Low-level browser interaction primitive MCP tools.
 *
 * These tools give the agent a direct execution layer without taking over
 * decision-making. The agent decides WHAT to do; these tools handle HOW
 * the browser physically performs each interaction.
 *
 * Contrast with execute_action / click_by_intent (action.js, intent.js):
 *  - Those are "smart" element-scoped tools that resolve, execute, and
 *    optionally record graph transitions in one shot.
 *  - These are raw primitives: no element resolution, no graph recording.
 *    The agent uses them when it already knows exactly what low-level
 *    operation is needed.
 */
export function registerInteractTools(server, { bridge, state }) {

  // ─── Viewport scroll ────────────────────────────────────────────────────────

  server.registerTool(
    'scroll_page',
    {
      title: 'Scroll the page',
      description:
        'Scrolls the browser viewport or a specific element in the given direction by the given pixel amount. ' +
        'Use for revealing off-screen content, lazy-loaded items, or infinite-scroll feeds. ' +
        'Does NOT require a prior capture or element resolution.',
      inputSchema: {
        tabId: z.number(),
        direction: z.enum(['up', 'down', 'left', 'right']).default('down'),
        amount: z.number().default(300).describe('Pixels to scroll'),
        elementId: z.string().optional().describe('If given, scroll this element into view instead of the viewport')
      }
    },
    async ({ tabId, direction, amount, elementId }) => {
      const element = elementId ? state.lastUiMapByTab.get(tabId)?.elements.find(e => e.id === elementId) : null;
      const result = await bridge.callExtension('scrollPage', { tabId, direction, amount, element: element || null });
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    }
  );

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
      const result = await bridge.callExtension('typeAtFocus', { tabId, text, append });
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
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
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    }
  );

  // ─── Hover ──────────────────────────────────────────────────────────────────

  server.registerTool(
    'hover_element',
    {
      title: 'Hover over an element',
      description:
        'Dispatches mouseenter + mouseover events on the element. ' +
        'Use to reveal tooltips, open dropdown menus, trigger CSS :hover states, ' +
        'or activate hover-based UI components before clicking a revealed child.',
      inputSchema: {
        tabId: z.number(),
        elementId: z.string().describe('Element ID from the last capture_ui_map result')
      }
    },
    async ({ tabId, elementId }) => {
      const uiMap = state.lastUiMapByTab.get(tabId);
      const element = uiMap?.elements.find(e => e.id === elementId);
      if (!element) {
        return { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason: 'element_not_in_last_capture' }) }] };
      }
      const result = await bridge.callExtension('execute', { tabId, element, action: 'hover' });
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    }
  );

  // ─── Focus ──────────────────────────────────────────────────────────────────

  server.registerTool(
    'focus_element',
    {
      title: 'Focus an element',
      description:
        'Moves keyboard focus to the specified element. ' +
        'Use before press_key for keyboard navigation, before type_text when elementId is not provided, ' +
        'or to set focus to a specific field without changing its value.',
      inputSchema: {
        tabId: z.number(),
        elementId: z.string().describe('Element ID from the last capture_ui_map result')
      }
    },
    async ({ tabId, elementId }) => {
      const uiMap = state.lastUiMapByTab.get(tabId);
      const element = uiMap?.elements.find(e => e.id === elementId);
      if (!element) {
        return { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason: 'element_not_in_last_capture' }) }] };
      }
      const result = await bridge.callExtension('execute', { tabId, element, action: 'focus' });
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    }
  );

  // ─── Click at coordinates ────────────────────────────────────────────────────

  server.registerTool(
    'click_at_coords',
    {
      title: 'Click at viewport coordinates',
      description:
        'Clicks at the given (x, y) viewport coordinates. ' +
        'Use for canvas elements, WebGL surfaces, custom-drawn widgets, image maps, ' +
        'or any UI region that has no DOM element in the captured UI map. ' +
        'Coordinates are relative to the viewport (not the document scroll position).',
      inputSchema: {
        tabId: z.number(),
        x: z.number().describe('X coordinate relative to the viewport'),
        y: z.number().describe('Y coordinate relative to the viewport')
      }
    },
    async ({ tabId, x, y }) => {
      const result = await bridge.callExtension('clickAtCoords', { tabId, x, y });
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    }
  );

  // ─── Select option ──────────────────────────────────────────────────────────

  server.registerTool(
    'select_option',
    {
      title: 'Select an option in a <select> element',
      description:
        'Sets the value of a native <select> dropdown and fires the change event. ' +
        'The value should match the option\'s value attribute (not the display text). ' +
        'Triggers reactive framework bindings (React, Vue, Angular) correctly.',
      inputSchema: {
        tabId: z.number(),
        elementId: z.string().describe('Element ID of the <select> element from capture_ui_map'),
        value: z.string().describe('The option value to select (the value= attribute, not the display label)')
      }
    },
    async ({ tabId, elementId, value }) => {
      const uiMap = state.lastUiMapByTab.get(tabId);
      const element = uiMap?.elements.find(e => e.id === elementId);
      if (!element) {
        return { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason: 'element_not_in_last_capture' }) }] };
      }
      // Attach the value onto the element object so content-script can read it
      const elementWithValue = { ...element, __selectValue: value };
      const result = await bridge.callExtension('execute', { tabId, element: elementWithValue, action: 'select' });
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    }
  );

  // ─── Wait for idle ──────────────────────────────────────────────────────────

  server.registerTool(
    'wait_for_idle',
    {
      title: 'Wait for the page to settle',
      description:
        'Waits for the page to reach a stable state before the next interaction or capture. ' +
        'Two modes:\n' +
        '  SETTLE mode (default, no selector): waits until the DOM stops mutating for settleMs.\n' +
        '    Use after normal navigation or form submissions.\n' +
        '  SELECTOR mode (selector given): waits until a CSS selector appears (present=true)\n' +
        '    or disappears (present=false). Use for real-time dashboards, spinners, loading\n' +
        '    skeletons, or any page that never fully stops mutating.\n' +
        'Examples:\n' +
        '  Wait for a spinner to disappear: { selector: ".spinner", present: false }\n' +
        '  Wait for a success toast to appear: { selector: ".toast-success", present: true }\n' +
        '  Wait for DOM to quiet down: { settleMs: 300 }',
      inputSchema: {
        tabId: z.number(),
        settleMs: z.number().default(500)
          .describe('SETTLE mode only. How long (ms) the DOM must be mutation-free before resolving. Default: 500.'),
        timeoutMs: z.number().default(5000)
          .describe('Maximum time to wait before giving up. Applies to both modes. Default: 5000.'),
        selector: z.string().optional()
          .describe('SELECTOR mode: CSS selector to watch. Activates selector mode when provided.'),
        present: z.boolean().default(true)
          .describe('SELECTOR mode: true = wait until selector appears in DOM. false = wait until it disappears.')
      }
    },
    async ({ tabId, settleMs, timeoutMs, selector, present }) => {
      const result = await bridge.callExtension('waitForIdle', { tabId, settleMs, timeoutMs, selector, present });
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    }
  );
}
