import graphModule from '../../core/graph.js';
import plannerModule from '../../core/planner.js';
import visionModule from '../../plugins/vision/index.js';
const { StateGraph } = graphModule;
const { resolveIntent, searchUiMap } = plannerModule;
const { NullVisionProvider } = visionModule;

/**
 * Same auto-promotion idea as core/recorder.js's SessionRecorder, but the
 * capture/execute steps happen over the WebSocket bridge to a real browser
 * instead of against a jsdom document. Kept separate from core/recorder.js
 * rather than sharing an abstraction, since the two capture/execute
 * signatures (sync jsdom vs. async remote CDP) are different enough that
 * forcing a shared base class would add more indirection than it saves.
 */
class BridgeState {
  constructor({ promotionThreshold = 2, visionProvider = null } = {}) {
    this.graph = new StateGraph();
    this.lastUiMapByTab = new Map(); // tabId -> uiMap
    this.lastStateIdByTab = new Map(); // tabId -> stateId
    this.promotionThreshold = promotionThreshold;
    this.observations = new Map(); // semanticKey -> targetId -> Set(sourceIds)
    this.promoted = new Set();
    this.visionProvider = visionProvider || new NullVisionProvider();
  }

  setVisionProvider(provider) {
    this.visionProvider = provider || new NullVisionProvider();
  }

  getVisionStatus() {
    return this.visionProvider?.getStatus?.() || { provider: 'null', ready: true, mode: 'pure-dom-ax' };
  }

  recordCapture(tabId, uiMap) {
    const stateId = this.graph.addState(uiMap);
    this.lastUiMapByTab.set(tabId, uiMap);
    this.lastStateIdByTab.set(tabId, stateId);
    return stateId;
  }

  resolve(tabId, intent) {
    const uiMap = this.lastUiMapByTab.get(tabId);
    if (!uiMap) return null;
    return resolveIntent(uiMap, intent);
  }

  search(tabId, options) {
    const uiMap = this.lastUiMapByTab.get(tabId);
    if (!uiMap) return null;
    return searchUiMap(uiMap, options);
  }

  /** Call after execute+recapture to add the edge and check for promotion. */
  recordTransition(beforeUiMap, element, action, afterUiMap) {
    const { fromId, toId } = this.graph.addTransition(beforeUiMap, action, element.id, afterUiMap);
    this._trackForPromotion(element.semanticKey, fromId, toId);
    return { fromId, toId };
  }

  _trackForPromotion(semanticKey, sourceId, targetId) {
    if (!semanticKey || this.promoted.has(semanticKey)) return;
    if (!this.observations.has(semanticKey)) this.observations.set(semanticKey, new Map());
    const byTarget = this.observations.get(semanticKey);
    if (!byTarget.has(targetId)) byTarget.set(targetId, new Set());
    byTarget.get(targetId).add(sourceId);

    if (byTarget.get(targetId).size >= this.promotionThreshold) {
      const targetState = this.graph.getState(targetId);
      this.graph.addGlobalTransition(semanticKey, 'click', targetState.uiMap);
      this.promoted.add(semanticKey);
    }
  }
}

export { BridgeState };
