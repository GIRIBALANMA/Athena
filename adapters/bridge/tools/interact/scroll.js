import { z } from 'zod';

/**
 * Viewport scroll MCP tool.
 */
export function registerScrollTool(server, { bridge, state }) {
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
}
