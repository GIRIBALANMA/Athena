import { z } from 'zod';

export function registerActionTools(server, { bridge, state }) {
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

      if ((action === 'type' || action === 'navigate') && text !== undefined) {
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
}
