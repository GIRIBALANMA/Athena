/**
 * plugins/vision/resolver.js
 *
 * Resolves visual provider/classifier findings back into standard
 * Athena UI-map element nodes with precise viewport bounding boxes.
 */

/**
 * Resolves an element inside an opaque surface using a vision provider or classifier function.
 * @param {object} surface The opaque surface node ({ domPath, tag, box })
 * @param {object} intent Natural language intent ({ labelContains, role, ... })
 * @param {object|Function} visionTarget VisionProvider instance or classifier function
 * @returns {Promise<object|null>} Standard Athena UI-map element
 */
async function resolveViaVision(surface, intent, visionTarget) {
  if (!surface || !surface.box) return null;
  if (!visionTarget) return null;

  const crop = {
    region: surface.box,
    note: 'cropped to canvas only, not full page'
  };

  let result = null;
  if (typeof visionTarget.classify === 'function') {
    result = await visionTarget.classify(crop, intent);
  } else if (typeof visionTarget === 'function') {
    result = await visionTarget(crop, intent);
  } else {
    return null;
  }

  if (!result) return null;

  return {
    id: 'vision_' + Buffer.from(surface.domPath).toString('hex').slice(0, 8),
    role: 'canvas-region',
    label: result.label || intent.labelContains || null,
    box: {
      x: surface.box.x + (result.x || 0),
      y: surface.box.y + (result.y || 0),
      w: result.w || 20,
      h: result.h || 20
    },
    visible: true,
    interactable: true,
    source: 'vision-fallback',
    domPath: surface.domPath
  };
}

module.exports = {
  resolveViaVision
};
