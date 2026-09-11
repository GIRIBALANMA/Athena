import { z } from 'zod';

export function registerIntentTools(server, { bridge, state }) {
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
    'get_vision_status',
    {
      title: 'Get Athena Vision status',
      description: 'Returns the active Vision provider status (e.g. Pure DOM/AX mode vs Local GPU vs Cloud API).',
      inputSchema: {}
    },
    async () => {
      const status = state.getVisionStatus();
      return { content: [{ type: 'text', text: JSON.stringify(status, null, 2) }] };
    }
  );
}
