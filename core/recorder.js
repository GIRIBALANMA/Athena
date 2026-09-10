const { captureMap } = require('./capture');
const { execute } = require('./planner');

/**
 * SessionRecorder wraps the manual addTransition()/addGlobalTransition()
 * calls used in the demos so a live agent doesn't have to call them by
 * hand. Every action goes through recordAction(), which:
 *
 *   1. Captures the current page as a graph state (if not already known)
 *   2. Performs the action (click, etc.)
 *   3. Re-captures the resulting page as another graph state
 *   4. Adds a normal edge between the two states
 *   5. Tracks how often that same element (by semanticKey) leads to the
 *      same target from DIFFERENT source states -- if it does so at least
 *      `promotionThreshold` times, it's auto-promoted to a global
 *      transition, so future pages with that element don't need their own
 *      edge recorded at all.
 */
class SessionRecorder {
  constructor(graph, domHashFn, { promotionThreshold = 2 } = {}) {
    this.graph = graph;
    this.domHashFn = domHashFn;
    this.promotionThreshold = promotionThreshold;
    // semanticKey -> targetStateId -> Set(sourceStateIds)
    this.observations = new Map();
    this.promoted = new Set(); // semanticKey values already promoted, don't re-promote
  }

  /** Capture the current live page and register it as a graph state. */
  captureCurrent(document, urlPattern) {
    const uiMap = captureMap(document, urlPattern, this.domHashFn);
    this.graph.addState(uiMap);
    return uiMap;
  }

  /**
   * Performs `element`'s action on the live document, recaptures the
   * resulting page, records the edge, and checks for auto-promotion.
   * `nextUrlPattern` lets the caller say what URL the action navigates to
   * (a real agent would read this from the browser after the action).
   */
  recordAction(document, beforeUiMap, element, action, nextUrlPattern) {
    const beforeId = this.graph.addState(beforeUiMap);
    const result = execute(document, beforeUiMap, element, action);
    const afterUiMap = captureMap(document, nextUrlPattern, this.domHashFn);
    const afterId = this.graph.addState(afterUiMap);

    this.graph.addTransition(beforeUiMap, action, element.id, afterUiMap);
    this._trackForPromotion(element.semanticKey, action, beforeId, afterId);

    return { result, afterUiMap, beforeId, afterId };
  }

  _trackForPromotion(semanticKey, action, sourceId, targetId) {
    if (!semanticKey || this.promoted.has(semanticKey)) return;

    if (!this.observations.has(semanticKey)) this.observations.set(semanticKey, new Map());
    const byTarget = this.observations.get(semanticKey);
    if (!byTarget.has(targetId)) byTarget.set(targetId, new Set());
    byTarget.get(targetId).add(sourceId);

    const distinctSources = byTarget.get(targetId).size;
    if (distinctSources >= this.promotionThreshold) {
      const targetState = this.graph.getState(targetId);
      this.graph.addGlobalTransition(semanticKey, action, targetState.uiMap);
      this.promoted.add(semanticKey);
      return { promoted: true, semanticKey, targetId };
    }
    return { promoted: false };
  }
}

module.exports = { SessionRecorder };
