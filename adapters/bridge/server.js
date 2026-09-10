import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createExtensionBridge } from './extension-bridge.js';
import { BridgeState } from './state.js';

const WS_PORT = 8787;
const bridge = createExtensionBridge(WS_PORT);
const state = new BridgeState({ promotionThreshold: 2 });

const server = new McpServer({ name: 'ui-map-agent-bridge', version: '1.0.0' });

server.registerTool(
  'list_tabs',
  {
    title: 'List browser tabs',
    description: 'Lists open tabs in the browser the extension is running in.',
    inputSchema: {}
  },
  async () => {
    const tabs = await bridge.callExtension('listTabs', {});
    return { content: [{ type: 'text', text: JSON.stringify(tabs) }] };
  }
);

server.registerTool(
  'capture_ui_map',
  {
    title: 'Capture UI map',
    description:
      'Captures the current UI map for a tab (real AX tree + box model via CDP), registers it as a graph state, and returns its interactive elements.',
    inputSchema: {
      tabId: z.number().describe('The tab ID to capture'),
      urlPattern: z.string().optional().describe('Override URL pattern used as the graph state key')
    }
  },
  async ({ tabId, urlPattern }) => {
    const uiMap = await bridge.callExtension('capture', { tabId, urlPattern });
    state.recordCapture(tabId, uiMap);
    const summary = uiMap.elements.map((e) => ({ id: e.id, role: e.role, label: e.label }));
    return { content: [{ type: 'text', text: JSON.stringify({ domHash: uiMap.domHash, elements: summary }) }] };
  }
);

server.registerTool(
  'resolve_intent',
  {
    title: 'Resolve an element by intent',
    description:
      'Finds the element matching a role/label/semanticKey in the most recently captured UI map for a tab -- no exploration, just a map lookup.',
    inputSchema: {
      tabId: z.number(),
      role: z.string().optional(),
      labelContains: z.string().optional(),
      semanticKey: z.string().optional()
    }
  },
  async ({ tabId, role, labelContains, semanticKey }) => {
    const element = state.resolve(tabId, { role, labelContains, semanticKey });
    return { content: [{ type: 'text', text: JSON.stringify(element) }] };
  }
);

server.registerTool(
  'execute_action',
  {
    title: 'Execute an action and auto-record the transition',
    description:
      'Performs an action (e.g. click, type) on a previously resolved element via DOM dispatch. Set recapture=false (default) to skip unnecessary page captures.',
    inputSchema: {
      tabId: z.number(),
      elementId: z.string(),
      action: z.string().default('click'),
      text: z.string().optional().describe('The text to type, required if action is type'),
      nextUrlPattern: z.string().optional().describe('Expected URL pattern after the action'),
      recapture: z.boolean().default(false).describe('Set to true only if explicit post-click DOM capture or graph recording is required.')
    }
  },
  async ({ tabId, elementId, action, text, nextUrlPattern, recapture }) => {
    const beforeUiMap = state.lastUiMapByTab.get(tabId);
    if (!beforeUiMap) {
      return { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason: 'no_captured_state_for_tab' }) }] };
    }
    const element = beforeUiMap.elements.find((e) => e.id === elementId);
    if (!element) {
      return { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason: 'element_not_in_last_capture' }) }] };
    }

    if (action === 'type' && text !== undefined) {
      element.__typeText = text;
    }

    const execResult = await bridge.callExtension('execute', { tabId, element, action });

    let fromId = null;
    let toId = null;
    let promoted = false;

    // Only recapture if explicitly requested or if execution failed and requires verification
    if (recapture || !execResult.ok) {
      const afterUiMap = await bridge.callExtension('capture', { tabId, urlPattern: nextUrlPattern });
      state.recordCapture(tabId, afterUiMap);
      const res = state.recordTransition(beforeUiMap, element, action, afterUiMap);
      fromId = res.fromId;
      toId = res.toId;
      promoted = state.promoted.has(element.semanticKey);
    }

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({ execResult, fromId, toId, promoted, recaptured: recapture || !execResult.ok })
      }]
    };
  }
);

server.registerTool(
  'click_by_intent',
  {
    title: 'Fast click by intent (Zero screenshots / no extra turns)',
    description:
      'Finds an element by label/role in the cached UI map and clicks it immediately in a single step. Bypasses screenshot & DOM recapture overhead.',
    inputSchema: {
      tabId: z.number(),
      labelContains: z.string().optional().describe('Label or text on the button/link'),
      role: z.string().optional().describe('Role of the element, e.g. button, link'),
      semanticKey: z.string().optional().describe('Semantic key if known'),
      recapture: z.boolean().default(false).describe('Set true ONLY if post-click page state needs to be captured immediately.')
    }
  },
  async ({ tabId, labelContains, role, semanticKey, recapture }) => {
    let uiMap = state.lastUiMapByTab.get(tabId);
    if (!uiMap) {
      uiMap = await bridge.callExtension('capture', { tabId });
      state.recordCapture(tabId, uiMap);
    }
    let element = state.resolve(tabId, { role, labelContains, semanticKey });
    if (!element) {
      const freshUiMap = await bridge.callExtension('capture', { tabId });
      state.recordCapture(tabId, freshUiMap);
      element = state.resolve(tabId, { role, labelContains, semanticKey });
      if (!element) {
        return { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason: 'element_not_found', target: { labelContains, role } }) }] };
      }
    }

    const execResult = await bridge.callExtension('execute', { tabId, element, action: 'click' });
    if (recapture || !execResult.ok) {
      const afterUiMap = await bridge.callExtension('capture', { tabId });
      state.recordCapture(tabId, afterUiMap);
    }

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({ ok: execResult.ok, elementId: element.id, label: element.label, recaptured: recapture || !execResult.ok })
      }]
    };
  }
);

server.registerTool(
  'find_path',
  {
    title: 'Find a navigation path between two known tabs\' states',
    description:
      'Uses the graph (including any auto-promoted global transitions) to find the shortest known path between the last captured states of two tabs, without live exploration.',
    inputSchema: { fromTabId: z.number(), toTabId: z.number() }
  },
  async ({ fromTabId, toTabId }) => {
    const fromId = state.lastStateIdByTab.get(fromTabId);
    const toId = state.lastStateIdByTab.get(toTabId);
    if (!fromId || !toId) {
      return { content: [{ type: 'text', text: JSON.stringify({ path: null, reason: 'unknown_tab_state' }) }] };
    }
    const path = state.graph.findPath(fromId, toId);
    return { content: [{ type: 'text', text: JSON.stringify({ path }) }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`[ui-map-agent bridge] MCP server on stdio, extension WebSocket on ws://localhost:${WS_PORT}`);
