const {
  INTERACTABLE_TAGS,
  TEXT_BEARING_TAGS,
  isInteractable,
  labelFor,
  domPath,
  semanticKey,
  stableId
} = require('./element');

/**
 * Walks the DOM and produces UIElement records.
 *
 * NOTE ON BOX COORDINATES:
 * jsdom has no real layout/rendering engine, so there is no true box model
 * here. Positions below are a deterministic placeholder (simulated top-down
 * flow layout) purely so the demo has coordinates to click on.
 *
 * In production this function is replaced 1:1 by two CDP calls:
 *   Accessibility.getFullAXTree()  -> role/label/attributes
 *   DOM.getBoxModel(nodeId)        -> real x/y/w/h
 * The rest of the pipeline (hash, store, watcher, planner) is unchanged.
 */
function captureMap(document, urlPattern, domHashFn) {
  const elements = [];
  let simulatedY = 0;

  function walk(node) {
    if (!node || node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag !== 'script' && tag !== 'style') {
      const interactable = isInteractable(node);
      const label = labelFor(node);
      if (interactable || label) {
        const path = domPath(node);
        simulatedY += 40;
        elements.push({
          id: stableId(path),
          semanticKey: semanticKey(node),
          role: node.getAttribute('role') || tag,
          label,
          box: { x: 20, y: simulatedY, w: 200, h: 32 }, // simulated, see note above
          visible: true,
          interactable,
          attributes: {
            disabled: node.disabled === true || node.getAttribute('aria-disabled') === 'true',
            href: node.getAttribute('href') || null
          },
          domPath: path
        });
      }
    }
    const children = node.children || [];
    for (let i = 0; i < children.length; i++) walk(children[i]);
  }

  walk(document.body);

  return {
    urlPattern,
    domHash: domHashFn(document.documentElement),
    capturedAt: new Date().toISOString(),
    elements
  };
}

module.exports = {
  captureMap,
  isInteractable,
  labelFor,
  domPath,
  stableId,
  semanticKey,
  INTERACTABLE_TAGS,
  TEXT_BEARING_TAGS
};
