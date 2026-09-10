import { z } from 'zod';

export function registerGraphTools(server, { state }) {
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
}
