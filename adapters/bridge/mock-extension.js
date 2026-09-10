import { WebSocket } from 'ws';

/**
 * Simulates what adapters/extension/background.js would send back for
 * capture/execute/listTabs requests, using fake-but-correctly-shaped CDP
 * results (so this exercises the exact same message protocol the real
 * extension uses -- just without a real chrome.debugger session).
 *
 * Two fake pages are modeled: a "dashboard" page and a "settings" page,
 * each with a persistent "Home" nav element (same semanticKey, different
 * box), plus a click on Home takes you to a "home" page -- mirroring the
 * persistent-element scenario proven earlier in core/demo-persistent.js
 * and core/demo-recorder.js, but now flowing through the real MCP+bridge
 * wiring instead of jsdom.
 */

const PAGES = {
  'https://example.com/dashboard': {
    domHash: 'sha_dashboard',
    elements: [
      { id: 'el_dash_home', semanticKey: 'sem_home', role: 'button', label: 'Home', box: { x: 20, y: 20, w: 60, h: 30 }, visible: true, interactable: true, attributes: {}, domPath: 'button#nav-home' },
      { id: 'el_dash_title', semanticKey: 'sem_dash_title', role: 'heading', label: 'Dashboard', box: { x: 20, y: 80, w: 200, h: 30 }, visible: true, interactable: false, attributes: {}, domPath: 'h1' }
    ]
  },
  'https://example.com/settings': {
    domHash: 'sha_settings',
    elements: [
      { id: 'el_set_home', semanticKey: 'sem_home', role: 'button', label: 'Home', box: { x: 400, y: 10, w: 60, h: 30 }, visible: true, interactable: true, attributes: {}, domPath: 'aside>nav>button#nav-home' },
      { id: 'el_set_title', semanticKey: 'sem_set_title', role: 'heading', label: 'Settings', box: { x: 20, y: 80, w: 200, h: 30 }, visible: true, interactable: false, attributes: {}, domPath: 'h1' }
    ]
  },
  'https://example.com/home': {
    domHash: 'sha_home',
    elements: [
      { id: 'el_home_home', semanticKey: 'sem_home', role: 'button', label: 'Home', box: { x: 20, y: 20, w: 60, h: 30 }, visible: true, interactable: true, attributes: {}, domPath: 'button#nav-home' },
      { id: 'el_home_title', semanticKey: 'sem_home_title', role: 'heading', label: 'Welcome', box: { x: 20, y: 80, w: 200, h: 30 }, visible: true, interactable: false, attributes: {}, domPath: 'h1' }
    ]
  },
  'https://example.com/reports': {
    domHash: 'sha_reports',
    elements: [
      { id: 'el_rep_home', semanticKey: 'sem_home', role: 'button', label: 'Home', box: { x: 500, y: 300, w: 60, h: 30 }, visible: true, interactable: true, attributes: {}, domPath: 'div.shell>div.sidebar>button#nav-home' },
      { id: 'el_rep_title', semanticKey: 'sem_rep_title', role: 'heading', label: 'Reports', box: { x: 20, y: 80, w: 200, h: 30 }, visible: true, interactable: false, attributes: {}, domPath: 'h1' }
    ]
  }
};

// tabId -> which page URL it currently "shows" (mutated by fake clicks)
const tabState = new Map([
  [1, 'https://example.com/dashboard'],
  [2, 'https://example.com/settings'],
  [3, 'https://example.com/reports']
]);

function connectMockExtension() {
  const socket = new WebSocket('ws://localhost:8787');

  socket.on('open', () => console.log('[mock-extension] connected'));

  socket.on('message', (raw) => {
    const { id, method, params } = JSON.parse(raw.toString());
    let result;
    try {
      result = handle(method, params);
      socket.send(JSON.stringify({ id, result }));
    } catch (err) {
      socket.send(JSON.stringify({ id, error: String(err.message || err) }));
    }
  });

  return socket;
}

function handle(method, params) {
  if (method === 'listTabs') {
    return [...tabState.entries()].map(([tabId, url]) => ({ tabId, url, title: url }));
  }

  if (method === 'capture') {
    const { tabId, urlPattern } = params;
    const url = urlPattern || tabState.get(tabId);
    const page = PAGES[url];
    if (!page) throw new Error(`mock: no page for url ${url}`);
    return {
      urlPattern: url,
      domHash: page.domHash,
      capturedAt: new Date().toISOString(),
      elements: page.elements
    };
  }

  if (method === 'execute') {
    const { tabId, element } = params;
    // Fake navigation: clicking the Home element always navigates this tab to /home
    if (element.semanticKey === 'sem_home') {
      tabState.set(tabId, 'https://example.com/home');
    }
    return { ok: true, elementId: element.id, coordsUsed: { x: element.box.x, y: element.box.y } };
  }

  // ─── Interaction primitive passthrough mocks ─────────────────────────────

  if (method === 'scrollPage') {
    const { direction = 'down', amount = 300, element } = params;
    if (element) return { ok: true, action: 'scrollIntoView', elementId: element.id };
    return { ok: true, action: 'scroll', direction, amount };
  }

  if (method === 'typeAtFocus') {
    const { text, append = false } = params;
    return { ok: true, action: 'typeAtFocus', typed: text, append };
  }

  if (method === 'pressKey') {
    const { key, modifiers = [] } = params;
    return { ok: true, action: 'pressKey', key, modifiers };
  }

  if (method === 'clickAtCoords') {
    const { x, y } = params;
    return { ok: true, action: 'clickAtCoords', x, y, tag: 'div' };
  }

  if (method === 'waitForIdle') {
    const { settleMs = 500, selector, present = true } = params;
    if (selector) {
      // Mock: always report selector condition satisfied immediately
      return { ok: true, settled: true, elapsedMs: 10, mode: 'selector', selector, present };
    }
    return { ok: true, settled: true, elapsedMs: settleMs, mode: 'settle' };
  }

  throw new Error(`mock: unknown method ${method}`);
}

connectMockExtension();
