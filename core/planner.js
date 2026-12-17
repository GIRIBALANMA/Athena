/**
 * Given a UIMap and a natural-language-ish intent (role + label text),
 * finds the best matching element -- no page exploration needed, just a
 * lookup against the precomputed map.
 */
/**
 * Given a UIMap and a natural-language-ish intent, finds the best matching
 * element -- no page exploration needed, just a lookup against the
 * precomputed map.
 *
 * `semanticKey` is the preferred match when known: it identifies an element
 * by what it IS (role/label/explicit-id), not where it sits, so a
 * persistent element like a nav-bar Logout button resolves correctly even
 * though its domPath and box differ from page to page. The box coordinates
 * returned always come from THIS uiMap (the current page's state) -- never
 * cached from wherever the element was last seen -- since position is only
 * valid for the state it was captured in.
 */
function resolveIntent(uiMap, { role, labelContains, semanticKey } = {}) {
  if (semanticKey) {
    const match = uiMap.elements.find((el) => el.semanticKey === semanticKey && el.interactable);
    if (match) return match;
    // known element not present on this page -- correct outcome is "not
    // found here", not a stale position from a different page
  }

  const candidates = uiMap.elements.filter((el) => {
    if (role && el.role !== role) return false;
    if (labelContains && !(el.label || '').toLowerCase().includes(labelContains.toLowerCase())) {
      return false;
    }
    return el.interactable;
  });
  candidates.sort((a, b) => (a.label || '').length - (b.label || '').length);
  return candidates[0] || null;
}

/**
 * Searches a captured UIMap using keyword/phrase matching and returns a
 * ranked, bounded slice of matching elements (mirroring `graphify query`)
 * so agents only receive relevant matches instead of the entire page map.
 */
function searchUiMap(uiMap, { query = '', role, interactableOnly = true, limit = 10 } = {}) {
  if (!uiMap || !Array.isArray(uiMap.elements)) {
    return { totalElements: 0, totalMatched: 0, returned: 0, truncated: false, results: [] };
  }

  const maxResults = Math.max(1, Math.min(Number(limit) || 10, 50));
  const normalizedQuery = String(query || '').trim().toLowerCase();
  const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

  const scored = [];
  for (const el of uiMap.elements) {
    if (interactableOnly && !el.interactable) continue;
    if (role && el.role !== role) continue;

    const label = (el.label || '').toLowerCase();
    const elRole = (el.role || '').toLowerCase();
    const href = (el.attributes?.href || '').toLowerCase();
    const path = (el.domPath || '').toLowerCase();

    let score = 0;
    if (tokens.length === 0) {
      if (!el.label) continue;
      score = el.interactable ? 10 : 1;
    } else {
      if (label === normalizedQuery) score += 100;
      else if (label.startsWith(normalizedQuery)) score += 60;
      else if (label.includes(normalizedQuery)) score += 40;

      let tokenHits = 0;
      for (const tok of tokens) {
        if (label.includes(tok)) {
          score += 20;
          tokenHits++;
        } else if (elRole.includes(tok)) {
          score += 10;
          tokenHits++;
        } else if (href.includes(tok) || path.includes(tok)) {
          score += 5;
          tokenHits++;
        }
      }
      if (tokenHits === 0) continue;
      if (el.interactable) score += 5;
    }

    scored.push({ el, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.el.label || '').length - (b.el.label || '').length;
  });

  const sliced = scored.slice(0, maxResults).map(({ el }) => ({
    id: el.id,
    role: el.role,
    label: el.label,
    semanticKey: el.semanticKey,
    interactable: Boolean(el.interactable),
    ...(el.attributes?.href ? { href: el.attributes.href } : {})
  }));

  return {
    totalElements: uiMap.elements.length,
    totalMatched: scored.length,
    returned: sliced.length,
    truncated: scored.length > maxResults,
    results: sliced
  };
}

/**
 * Executes a resolved element against the live document (click/focus/etc).
 * In production this dispatches a native input event via CDP at
 * element.box coordinates instead of calling .click() directly.
 */
function execute(document, uiMap, element, action = 'click') {
  if (!element) return { ok: false, reason: 'no_element_resolved' };
  const node = document.querySelector(
    // rebuild a selector-safe path lookup by domPath's leaf id/class if present,
    // fall back to matching by our own stableId stored during capture
    `[data-uimap-id="${element.id}"]`
  ) || findByDomPath(document, element.domPath);

  if (!node) return { ok: false, reason: 'node_not_found_in_live_dom' };
  if (action === 'click') node.click();
  return { ok: true, elementId: element.id, action, coordsUsed: element.box };
}

function findByDomPath(document, path) {
  // naive resolver: walk path segments against the live tree
  const segments = path.split('>');
  let ctx = document.body;
  outer: for (let i = 2; i < segments.length; i++) {
    const seg = segments[i];
    const children = ctx.children || [];
    for (const c of children) {
      let candidate = c.tagName.toLowerCase();
      if (c.id) candidate += `#${c.id}`;
      else if (c.className && typeof c.className === 'string' && c.className.trim()) {
        candidate += `.${c.className.trim().split(/\s+/).join('.')}`;
      }
      if (candidate === seg) {
        ctx = c;
        continue outer;
      }
    }
    return null;
  }
  return ctx;
}

module.exports = { resolveIntent, searchUiMap, execute };
