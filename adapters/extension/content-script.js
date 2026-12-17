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
  if (rect.width === 0 && rect.height === 0) {
    if (node.offsetWidth > 0 || node.offsetHeight > 0) {
      return {
        x: node.offsetLeft + window.scrollX,
        y: node.offsetTop + window.scrollY,
        w: node.offsetWidth,
        h: node.offsetHeight
      };
    }
    // Background tab or hidden layout container with visible text/action
    if (node.textContent && node.textContent.trim().length > 0) {
      return { x: 0, y: 0, w: 1, h: 1 };
    }
    return null;
  }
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
    structuralCount: structuralParts.length,
    structuralSample: structuralParts.slice(0, 20),
    capturedAt: new Date().toISOString(),
    elements
  };
}

function executeAction(element, action) {
  if (!element) return { ok: false, reason: 'no_element' };

  if (action === 'navigate') {
    const targetUrl = element.__typeText || element.attributes?.href;
    if (targetUrl) {
      window.location.href = targetUrl;
      return { ok: true, action: 'navigate', url: targetUrl };
    }
    return { ok: false, reason: 'no_target_url' };
  }

  if (action === 'reload') {
    window.location.reload();
    return { ok: true, action: 'reload' };
  }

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
  if (action === 'navigate') {
    const targetUrl = element.__typeText || element.attributes?.href;
    if (targetUrl) {
      window.location.href = targetUrl;
      return { ok: true, action: 'navigate', url: targetUrl };
    }
    return { ok: false, reason: 'no_target_url' };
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

    try {
      const script = document.createElement('script');
      script.textContent = `
        (() => {
          const el = document.activeElement;
          if (el && el._valueTracker) {
            el._valueTracker.setValue('');
          }
        })();
      `;
      (document.head || document.documentElement).appendChild(script);
      script.remove();
    } catch (e) {}

    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true, elementId: element.id, action };
  }
  if (action === 'scroll') {
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return { ok: true, elementId: element.id, action };
  }
  if (action === 'hover') {
    node.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true, cancelable: true }));
    node.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true }));
    return { ok: true, elementId: element.id, action };
  }
  if (action === 'focus') {
    try { node.focus(); } catch (e) {}
    return { ok: true, elementId: element.id, action };
  }
  if (action === 'select') {
    const value = element.__selectValue;
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set;
    if (nativeSetter) {
      nativeSetter.call(node, value);
    } else {
      node.value = value;
    }
    node.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true, elementId: element.id, action, selectedValue: value };
  }
  return { ok: false, reason: 'unsupported_action' };
}

/**
 * Scrolls the viewport or scrolls a specific element into view.
 * direction: 'up'|'down'|'left'|'right', amount: pixels
 */
function scrollPage({ direction, amount, element }) {
  if (element) {
    const node = findByDomPath(element.domPath);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      return { ok: true, action: 'scrollIntoView', elementId: element.id };
    }
  }
  const deltaX = direction === 'left' ? -amount : direction === 'right' ? amount : 0;
  const deltaY = direction === 'up' ? -amount : direction === 'down' ? amount : 0;
  window.scrollBy({ top: deltaY, left: deltaX, behavior: 'smooth' });
  return { ok: true, action: 'scroll', direction, amount };
}

/**
 * Types text at the currently focused element.
 * If append=true, appends to the existing value; otherwise replaces it.
 */
function typeAtFocus({ text, append, element }) {
  let node = null;
  if (element) {
    node = document.querySelector(`[data-uimap-marker="${element.id}"]`) || findByDomPath(element.domPath);
    if (!node && element.label) {
      const candidates = document.querySelectorAll(element.role || 'input, textarea');
      for (const cand of candidates) {
        if (labelFor(cand) === element.label) {
          node = cand;
          break;
        }
      }
    }
  }
  if (!node) {
    node = document.activeElement;
  }
  if (!node || node === document.body) {
    return { ok: false, reason: 'no_focused_element' };
  }
  try { node.focus(); } catch (e) {}
  const currentValue = append ? (node.value || '') : '';
  const newValue = currentValue + text;

  let nativeSetter = null;
  if (typeof HTMLTextAreaElement !== 'undefined' && node instanceof HTMLTextAreaElement) {
    nativeSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  } else if (typeof HTMLInputElement !== 'undefined' && node instanceof HTMLInputElement) {
    nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  }

  if (nativeSetter) {
    try {
      nativeSetter.call(node, newValue);
    } catch {
      node.value = newValue;
    }
  } else {
    node.value = newValue;
  }

  try {
    const script = document.createElement('script');
    script.textContent = `
      (() => {
        const el = document.activeElement;
        if (el && el._valueTracker) {
          el._valueTracker.setValue('');
        }
      })();
    `;
    (document.head || document.documentElement).appendChild(script);
    script.remove();
  } catch (e) {}

  node.dispatchEvent(new Event('input', { bubbles: true }));
  node.dispatchEvent(new Event('change', { bubbles: true }));
  return { ok: true, action: 'typeAtFocus', typed: text, append: !!append };
}

/**
 * Dispatches keydown + keyup for the given key name at the currently focused
 * element (or document if no element is focused).
 */
function pressKey({ key, modifiers }) {
  const target = (document.activeElement && document.activeElement !== document.body)
    ? document.activeElement
    : document;
  const opts = {
    key,
    code: key,
    bubbles: true,
    cancelable: true,
    ctrlKey: (modifiers || []).includes('ctrlKey'),
    shiftKey: (modifiers || []).includes('shiftKey'),
    altKey: (modifiers || []).includes('altKey'),
    metaKey: (modifiers || []).includes('metaKey')
  };
  target.dispatchEvent(new KeyboardEvent('keydown', opts));
  target.dispatchEvent(new KeyboardEvent('keyup', opts));
  return { ok: true, action: 'pressKey', key, modifiers: modifiers || [] };
}

/**
 * Clicks at a specific (x, y) viewport coordinate.
 * Uses document.elementFromPoint for a real element click, with a synthetic
 * MouseEvent fallback for custom-drawn surfaces.
 */
function clickAtCoords({ x, y }) {
  const el = document.elementFromPoint(x, y);
  if (el) {
    el.click();
    return { ok: true, action: 'clickAtCoords', x, y, tag: el.tagName.toLowerCase() };
  }
  // Fallback: dispatch synthetic mouse events at the coordinate
  const opts = { clientX: x, clientY: y, bubbles: true, cancelable: true };
  document.dispatchEvent(new MouseEvent('mousedown', opts));
  document.dispatchEvent(new MouseEvent('mouseup', opts));
  document.dispatchEvent(new MouseEvent('click', opts));
  return { ok: true, action: 'clickAtCoords', x, y, tag: null, fallback: true };
}

/**
 * Waits until the DOM stops mutating for settleMs, or timeoutMs elapses.
 * Returns { ok, settled, elapsedMs } so the agent knows whether we hit the
 * timeout or the DOM genuinely went quiet.
 */
function waitForIdle({ settleMs = 500, timeoutMs = 5000, selector, present = true }) {
  return new Promise((resolve) => {
    const start = Date.now();

    // ── Selector mode: resolve when selector appears or disappears ────────────
    if (selector) {
      const check = () => {
        const found = !!document.querySelector(selector);
        return present ? found : !found;
      };

      if (check()) {
        // Already satisfied
        resolve({ ok: true, settled: true, elapsedMs: 0, mode: 'selector', selector, present });
        return;
      }

      let hardTimeout;
      const observer = new MutationObserver(() => {
        if (check()) {
          clearTimeout(hardTimeout);
          observer.disconnect();
          resolve({ ok: true, settled: true, elapsedMs: Date.now() - start, mode: 'selector', selector, present });
        }
      });
      observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true });

      hardTimeout = setTimeout(() => {
        observer.disconnect();
        resolve({ ok: true, settled: false, elapsedMs: Date.now() - start, mode: 'selector', selector, present });
      }, timeoutMs);

      return;
    }

    // ── Settle mode (original): resolve when DOM goes quiet for settleMs ──────
    let settleTimer = null;

    const finish = (settled) => {
      observer.disconnect();
      clearTimeout(settleTimer);
      resolve({ ok: true, settled, elapsedMs: Date.now() - start, mode: 'settle' });
    };

    const resetSettle = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => finish(true), settleMs);
    };

    const observer = new MutationObserver(resetSettle);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });

    // Kick off the settle timer immediately (handles the no-mutation case)
    resetSettle();

    // Hard timeout in case the DOM never settles
    setTimeout(() => finish(false), timeoutMs);
  });
}

function findByDomPath(path) {
  if (!path || typeof path !== 'string') return null;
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
  if (msg.method === 'scrollPage') {
    sendResponse(scrollPage(msg.params));
    return true;
  }
  if (msg.method === 'typeAtFocus') {
    sendResponse(typeAtFocus(msg.params));
    return true;
  }
  if (msg.method === 'pressKey') {
    sendResponse(pressKey(msg.params));
    return true;
  }
  if (msg.method === 'clickAtCoords') {
    sendResponse(clickAtCoords(msg.params));
    return true;
  }
  if (msg.method === 'waitForIdle') {
    // waitForIdle is async -- use the async sendResponse pattern
    waitForIdle(msg.params).then(sendResponse);
    return true; // keep message channel open for async response
  }
  return false;
});

// Send a ping to wake up the background service worker on page load
try {
  browserAPI.runtime.sendMessage({ method: 'ping' }).catch(() => {});
} catch (e) {}
