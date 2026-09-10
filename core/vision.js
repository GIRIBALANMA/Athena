/**
 * Vision fallback: used ONLY when the DOM/AX tree gives us nothing for a
 * region -- typically a <canvas> or WebGL surface where controls are drawn
 * as pixels, not real elements. Crucially this is scoped to just the
 * canvas's bounding box, not a full-page screenshot, to keep it cheap.
 *
 * visionClassifier is injected so this stays swappable: in production it
 * would crop the canvas region and call a real vision model; here it's a
 * pluggable function so the module can be tested without one.
 */

/**
 * Finds canvas/WebGL nodes in the DOM -- these have no meaningful AX tree
 * content, so captureMap() intentionally skips them, and the planner should
 * treat them as vision-fallback candidates instead.
 */
function findOpaqueSurfaces(document) {
  const canvases = Array.from(document.querySelectorAll('canvas'));
  return canvases.map((node) => ({
    domPath: pathOf(node),
    tag: 'canvas',
    // real box model would come from CDP DOM.getBoxModel; jsdom has no
    // layout engine so this is a placeholder like the rest of the demo
    box: { x: 0, y: 0, w: node.width || 300, h: node.height || 150 }
  }));
}

function pathOf(node) {
  const parts = [];
  let cur = node;
  while (cur && cur.nodeType === 1) {
    let part = cur.tagName.toLowerCase();
    if (cur.id) part += `#${cur.id}`;
    parts.unshift(part);
    cur = cur.parentElement;
  }
  return parts.join('>');
}

/**
 * Runs the fallback: crops to the surface's box, calls the classifier,
 * returns a UIElement-shaped result so it can merge into the same planner
 * flow as normal DOM-sourced elements.
 */
async function resolveViaVision(surface, intent, visionClassifier) {
  const crop = { region: surface.box, note: 'cropped to canvas only, not full page' };
  const result = await visionClassifier(crop, intent);
  if (!result) return null;
  return {
    id: 'vision_' + Buffer.from(surface.domPath).toString('hex').slice(0, 8),
    role: 'canvas-region',
    label: result.label || intent.labelContains || null,
    box: {
      x: surface.box.x + result.x,
      y: surface.box.y + result.y,
      w: result.w || 20,
      h: result.h || 20
    },
    visible: true,
    interactable: true,
    source: 'vision-fallback',
    domPath: surface.domPath
  };
}

module.exports = { findOpaqueSurfaces, resolveViaVision };
