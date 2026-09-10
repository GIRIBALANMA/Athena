import { z } from 'zod';

export function registerCaptureTools(server, { bridge, state }) {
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
}
