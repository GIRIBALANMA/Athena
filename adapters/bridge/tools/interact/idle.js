import { z } from 'zod';

/**
 * Idle and settling MCP tool.
 */
export function registerIdleTool(server, { bridge }) {
  server.registerTool(
    'wait_for_idle',
    {
      title: 'Wait for page idle or element condition',
      description:
        'Waits for the page to finish rendering/network activity before continuing. ' +
        'Supports two modes:\n' +
        '  1. Settle mode (default): Waits until no DOM mutations or active network requests occur for settleMs.\n' +
        '  2. Selector mode: Waits until a specific CSS selector appears in or disappears from the DOM (max timeoutMs).\n' +
        'Use after clicks that trigger async data loads, page navigations, or animated transitions.',
      inputSchema: {
        tabId: z.number(),
        settleMs: z.number().default(500)
          .describe('Quiet period in milliseconds with no DOM/network activity before considering the page settled'),
        timeoutMs: z.number().default(5000)
          .describe('Maximum time to wait before returning in either mode'),
        selector: z.string().optional()
          .describe('If provided, wait for this CSS selector instead of general page settle'),
        present: z.boolean().default(true)
          .describe('When selector is set: true = wait for element to appear; false = wait for it to disappear')
      }
    },
    async ({ tabId, settleMs, timeoutMs, selector, present }) => {
      const result = await bridge.callExtension('waitForIdle', { tabId, settleMs, timeoutMs, selector, present });
      return { content: [{ type: 'text', text: JSON.stringify(result ?? { ok: true, settled: true }) }] };
    }
  );
}
