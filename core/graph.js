/**
 * StateGraph links UIMaps together into a navigable graph:
 *   node  = a page state (urlPattern + domHash)
 *   edge  = an action (e.g. "click:el_xxx") that moves from one state to another
 *
 * Built once by a scripted crawl (or accumulated live as the agent explores).
 * Once built, known flows (e.g. login -> dashboard) can be traversed by
 * looking up a path instead of re-deriving the map at every step.
 */
class StateGraph {
  constructor() {
    this.nodes = new Map(); // stateId -> { uiMap, urlPattern }
    this.edges = new Map(); // stateId -> [{ action, elementId, to }]
    this.globalEdges = []; // [{ semanticKey, action, to }] -- apply from ANY state that contains this element
  }

  stateId(urlPattern, domHash) {
    return `${urlPattern}::${domHash}`;
  }

  addState(uiMap) {
    const id = this.stateId(uiMap.urlPattern, uiMap.domHash);
    if (!this.nodes.has(id)) {
      this.nodes.set(id, { uiMap, urlPattern: uiMap.urlPattern });
      this.edges.set(id, []);
    }
    return id;
  }

  addTransition(fromUiMap, action, elementId, toUiMap) {
    const fromId = this.addState(fromUiMap);
    const toId = this.addState(toUiMap);
    const list = this.edges.get(fromId);
    if (!list.some((e) => e.action === action && e.elementId === elementId && e.to === toId)) {
      list.push({ action, elementId, to: toId });
    }
    return { fromId, toId };
  }

  /**
   * Registers a transition keyed by semanticKey instead of a specific
   * state+elementId. Because the element is identified by what it IS
   * (role/label/id), not where it sits, this single registration applies
   * on every page that happens to contain it -- e.g. "Logout" always leads
   * to the login state, regardless of which page you clicked it from.
   */
  addGlobalTransition(semanticKey, action, toUiMap) {
    const toId = this.addState(toUiMap);
    if (!this.globalEdges.some((e) => e.semanticKey === semanticKey && e.action === action && e.to === toId)) {
      this.globalEdges.push({ semanticKey, action, to: toId });
    }
    return { toId };
  }

  getState(id) {
    return this.nodes.get(id) || null;
  }

  /**
   * Combines this state's explicit edges with any global edges whose
   * semanticKey is actually present in this state's uiMap -- so a global
   * edge only "activates" on pages where that element really exists.
   */
  outgoingEdges(stateId) {
    const explicit = this.edges.get(stateId) || [];
    const state = this.nodes.get(stateId);
    if (!state) return explicit;
    const activated = this.globalEdges
      .map((ge) => {
        const el = state.uiMap.elements.find((e) => e.semanticKey === ge.semanticKey);
        if (!el) return null;
        return { action: ge.action, elementId: el.id, to: ge.to, global: true };
      })
      .filter(Boolean);
    return [...explicit, ...activated];
  }

  /**
   * BFS shortest path (fewest actions) from one state to another.
   * Returns an ordered list of steps: [{ action, elementId, toStateId }, ...]
   * or null if no known path exists yet -- in that case the agent falls
   * back to live map generation (capture.js) for the unseen state.
   */
  findPath(fromId, toId) {
    if (fromId === toId) return [];
    const visited = new Set([fromId]);
    const queue = [[fromId, []]];

    while (queue.length) {
      const [current, path] = queue.shift();
      const outgoing = this.outgoingEdges(current);
      for (const edge of outgoing) {
        if (visited.has(edge.to)) continue;
        const nextPath = [...path, { action: edge.action, elementId: edge.elementId, toStateId: edge.to }];
        if (edge.to === toId) return nextPath;
        visited.add(edge.to);
        queue.push([edge.to, nextPath]);
      }
    }
    return null; // no known path -- caller should fall back to live capture
  }

  size() {
    return { states: this.nodes.size, edges: [...this.edges.values()].reduce((a, l) => a + l.length, 0), globalEdges: this.globalEdges.length };
  }
}

module.exports = { StateGraph };
