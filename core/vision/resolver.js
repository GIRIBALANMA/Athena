/**
 * core/vision/resolver.js
 *
 * Resolves visual classifier findings back into standard Athena UI-map element nodes.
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

module.exports = {
  resolveViaVision
};
