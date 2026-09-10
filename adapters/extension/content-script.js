/**
 * Runs in the page as a content script -- standard DOM APIs only, no
 * chrome.debugger/CDP. This is what makes the extension browser-independent:
 * every Chromium browser (Chrome, Brave, Edge, Opera, Vivaldi) AND Firefox
 * support content scripts with getBoundingClientRect() and dispatching
 * native events. CDP is a Chromium-only debugging protocol; this file
 * intentionally avoids it.
 *
 * The capture/resolve logic mirrors core/capture.js + core/planner.js.
 * It's not require()'d directly because content scripts across browsers
 * most reliably load as plain classic scripts sharing one global scope,
 * not as ES modules importing across extension files -- so the relevant
 * logic is reproduced here rather than imported. If core/capture.js's
 * matching/labeling rules change, mirror the change here too.
 */

const browserAPI = typeof browser !== 'undefined' ? browser : chrome; // Firefox exposes `browser` (promise-based); Chromium exposes `chrome`

const INTERACTABLE_TAGS = new Set(['a', 'button', 'input', 'select', 'textarea']);
const TEXT_BEARING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'label', 'a', 'button']);

function isInteractable(node) {
  const tag = node.tagName.toLowerCase();
  if (INTERACTABLE_TAGS.has(tag)) return true;
  if (node.getAttribute('role') === 'button') return true;
  if (node.hasAttribute('onclick')) return true;
  if (node.tabIndex >= 0) return true;
  return false;
}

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

function quickHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return 'h' + (h >>> 0).toString(16);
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
  const tag = node.tagName.toLowerCase();
  const role = node.getAttribute('role') || tag;
  const explicitId = node.id || '';
  const label = labelFor(node) || '';
  return 'sem_' + quickHash(`${role}::${explicitId}::${label}`.toLowerCase());
}

/** Real box coordinates via the standard DOM -- no CDP needed. */
function boxFor(node) {
  const rect = node.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null; // not rendered
  return {
    x: rect.left + window.scrollX,
    y: rect.top + window.scrollY,
    w: rect.width,
    h: rect.height
  };
}

function captureUiMap(urlPattern) {
  const elements = [];
  const structuralParts = [];

  function walk(node) {
    if (!node || node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag !== 'script' && tag !== 'style') {
      structuralParts.push(tag + (node.id ? '#' + node.id : ''));
      const interactable = isInteractable(node);
      const label = labelFor(node);
      if (interactable || label) {
        const box = boxFor(node);
        if (box) {
          const path = domPath(node);
          elements.push({
            id: 'el_' + quickHash(path),
            semanticKey: semanticKey(node),
            role: node.getAttribute('role') || tag,
            label,
            box,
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
    }
    for (const child of node.children) walk(child);
  }

  walk(document.body);

  return {
    urlPattern: urlPattern || location.href,
    domHash: 'sha_' + quickHash(structuralParts.join('|')),
    capturedAt: new Date().toISOString(),
    elements
  };
}

function executeAction(element, action) {
  if (!element) return { ok: false, reason: 'no_element' };
  let node = document.querySelector(`[data-uimap-marker="${element.id}"]`) || findByDomPath(element.domPath);
  if (!node) {
    try {
      let query = element.role || '*';
      if (query && !['button', 'input', 'select', 'textarea', 'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'label'].includes(query)) {
        query = `[role="${query}"]`;
      }
      const candidates = document.querySelectorAll(query);
      for (const cand of candidates) {
        if (labelFor(cand) === element.label) {
          node = cand;
          break;
        }
      }
    } catch (e) {}
  }
  if (!node) {
    try {
      const all = document.querySelectorAll('*');
      for (const cand of all) {
        if (labelFor(cand) === element.label) {
          node = cand;
          break;
        }
      }
    } catch (e) {}
  }
  if (!node) return { ok: false, reason: 'node_not_found' };

  if (action === 'click') {
    node.click(); // native DOM click -- works identically in every browser
    return { ok: true, elementId: element.id, action };
  }
  if (action === 'type') {
    node.focus();
    const value = element.__typeText || '';
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    if (nativeSetter) {
      nativeSetter.call(node, value);
    } else {
      node.value = value;
    }
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true, elementId: element.id, action };
  }
  if (action === 'scroll') {
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return { ok: true, elementId: element.id, action };
  }
  return { ok: false, reason: 'unsupported_action' };
}

function findByDomPath(path) {
  const segments = path.split('>');
  let ctx = document.body;
  outer: for (let i = 2; i < segments.length; i++) {
    const seg = segments[i];
    for (const c of ctx.children) {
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

browserAPI.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.method === 'ping') {
    sendResponse({ ok: true });
    return true;
  }
  if (msg.method === 'capture') {
    sendResponse(captureUiMap(msg.params && msg.params.urlPattern));
    return true;
  }
  if (msg.method === 'execute') {
    sendResponse(executeAction(msg.params.element, msg.params.action));
    return true;
  }
  return false;
});

// Send a ping to wake up the background service worker on page load
try {
  browserAPI.runtime.sendMessage({ method: 'ping' }).catch(() => {});
} catch (e) {}
