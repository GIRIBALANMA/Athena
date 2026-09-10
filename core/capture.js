const crypto = require('crypto');

const INTERACTABLE_TAGS = new Set(['a', 'button', 'input', 'select', 'textarea']);

function isInteractable(node) {
  const tag = node.tagName.toLowerCase();
  if (INTERACTABLE_TAGS.has(tag)) return true;
  if (node.getAttribute('role') === 'button') return true;
  if (node.hasAttribute('onclick')) return true;
  if (node.tabIndex >= 0) return true;
  return false;
}

const TEXT_BEARING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'label', 'a', 'button']);

/**
 * Label resolution. textContent is only used as a fallback for elements
 * that are interactable or semantically text-bearing (headings, labels,
 * links, buttons) -- NOT for generic containers like <div>/<body>, which
 * would otherwise absorb the text of everything inside them and flood the
 * map with noise.
 */
function labelFor(node) {
  const explicit =
    node.getAttribute('aria-label') ||
    node.getAttribute('placeholder') ||
    node.getAttribute('title') ||
    node.getAttribute('value');
  if (explicit) return explicit;

  const tag = node.tagName.toLowerCase();
  if (isInteractable(node) || TEXT_BEARING_TAGS.has(tag)) {
    const ownText = Array.from(node.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join(' ')
      .trim();
    if (ownText) return ownText.slice(0, 80);
    const full = (node.textContent || '').trim();
    if (full && full.length <= 80) return full;
  }
  return null;
}

function domPath(node) {
  const parts = [];
  let cur = node;
  while (cur && cur.nodeType === 1) {
    let part = cur.tagName.toLowerCase();
    if (cur.id) part += `#${cur.id}`;
    else if (cur.className && typeof cur.className === 'string' && cur.className.trim()) {
      part += `.${cur.className.trim().split(/\s+/).join('.')}`;
    }
    parts.unshift(part);
    cur = cur.parentElement;
  }
  return parts.join('>');
}

function semanticKey(node) {
  // Identity independent of WHERE the element sits in the tree or on the
  // page. A persistent button (e.g. Logout in a nav bar) should resolve to
  // the same semanticKey on every page even if its domPath and box differ,
  // because the tree position and coordinates change per page but the
  // element's role/label/explicit-id do not.
  const tag = node.tagName.toLowerCase();
  const role = node.getAttribute('role') || tag;
  const explicitId = node.id || '';
  const label = labelFor(node) || '';
  const raw = `${role}::${explicitId}::${label}`.toLowerCase();
  return 'sem_' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 8);
}

function stableId(path) {
  return 'el_' + crypto.createHash('sha1').update(path).digest('hex').slice(0, 8);
}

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

module.exports = { captureMap, isInteractable, labelFor, domPath, stableId, semanticKey };
