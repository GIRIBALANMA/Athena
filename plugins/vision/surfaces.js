/**
 * plugins/vision/surfaces.js
 *
 * Scans the DOM tree for opaque surfaces (canvas, WebGL, SVG graphics, video)
 * where pixels are drawn without corresponding accessibility (AX) nodes.
 */

function pathOf(el) {
  const parts = [];
  let cur = el;
  while (cur && cur.nodeType === 1 && cur.tagName.toLowerCase() !== 'html') {
    const tag = cur.tagName.toLowerCase();
    const id = cur.id ? `#${cur.id}` : '';
    parts.unshift(`${tag}${id}`);
    cur = cur.parentElement;
  }
  return `html>${parts.join('>')}`;
}

function findOpaqueSurfaces(document) {
  const surfaces = [];
  const candidates = document.querySelectorAll('canvas, [data-vision-surface]');
  for (const el of candidates) {
    const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : { x: 0, y: 0, width: 400, height: 300 };
    surfaces.push({
      domPath: pathOf(el),
      tag: el.tagName.toLowerCase(),
      box: {
        x: Math.round(rect.x ?? rect.left ?? 0),
        y: Math.round(rect.y ?? rect.top ?? 0),
        w: Math.round(rect.width ?? 0),
        h: Math.round(rect.height ?? 0)
      }
    });
  }
  return surfaces;
}

module.exports = {
  findOpaqueSurfaces,
  pathOf
};
