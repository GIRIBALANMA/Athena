const { isInteractable, labelFor, domPath, stableId, semanticKey } = require('./capture');

/**
 * Builds a single UIElement record for one node (used for incremental patch,
 * not full-tree walk).
 */
function elementFromNode(node) {
  const tag = node.tagName.toLowerCase();
  if (tag === 'script' || tag === 'style') return null;
  const interactable = isInteractable(node);
  const label = labelFor(node);
  if (!interactable && !label) return null;
  const path = domPath(node);
  return {
    id: stableId(path),
    semanticKey: semanticKey(node),
    role: node.getAttribute('role') || tag,
    label,
    box: { x: 20, y: 0, w: 200, h: 32 }, // simulated placeholder, see capture.js note
    visible: true,
    interactable,
    attributes: {
      disabled: node.disabled === true || node.getAttribute('aria-disabled') === 'true',
      href: node.getAttribute('href') || null
    },
    domPath: path
  };
}

function collectElements(node, out) {
  if (!node || node.nodeType !== 1) return;
  const el = elementFromNode(node);
  if (el) out.push(el);
  const children = node.children || [];
  for (let i = 0; i < children.length; i++) collectElements(children[i], out);
}

/**
 * Applies a MutationObserver record list to an existing UIMap in place.
 * Only touches elements under added/removed/changed nodes -- does NOT
 * re-walk the whole document. This is the core cost saving vs. full rebuild.
 */
function patchMap(uiMap, mutations, domHashFn, documentElement) {
  let touched = 0;

  for (const m of mutations) {
    for (const removed of m.removedNodes) {
      if (removed.nodeType !== 1) continue;
      const removedPath = domPath(removed);
      const before = uiMap.elements.length;
      uiMap.elements = uiMap.elements.filter(
        (el) => !el.domPath.startsWith(removedPath)
      );
      touched += before - uiMap.elements.length;
    }

    for (const added of m.addedNodes) {
      if (added.nodeType !== 1) continue;
      const found = [];
      collectElements(added, found);
      for (const el of found) {
        const idx = uiMap.elements.findIndex((e) => e.id === el.id);
        if (idx >= 0) uiMap.elements[idx] = el;
        else uiMap.elements.push(el);
        touched++;
      }
    }

    if (m.type === 'attributes' && m.target.nodeType === 1) {
      const el = elementFromNode(m.target);
      if (el) {
        const idx = uiMap.elements.findIndex((e) => e.domPath === el.domPath);
        if (idx >= 0) uiMap.elements[idx] = el;
        else uiMap.elements.push(el);
        touched++;
      }
    }
  }

  uiMap.domHash = domHashFn(documentElement);
  uiMap.capturedAt = new Date().toISOString();
  return { touched };
}

module.exports = { patchMap, elementFromNode, collectElements };
