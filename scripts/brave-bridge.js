#!/usr/bin/env node
/**
 * scripts/brave-bridge.js
 *
 * Lightweight CDP Bridge connecting Athena's MCP bridge (ws://127.0.0.1:8787)
 * directly to the active Brave browser running on remote debugging port 9222.
 */

const fs = require('fs');
const path = require('path');

const WebSocketClient = globalThis.WebSocket || (() => {
  try {
    return require('ws');
  } catch {
    throw new Error('WebSocket is not available. Please use Node.js 22+ or install ws via npm install ws');
  }
})();

const BRIDGE_URL = process.env.ATHENA_BRIDGE_URL || 'ws://127.0.0.1:8787';
const CDP_HOST = process.env.CDP_HOST || 'http://127.0.0.1:9222';
const contentScriptSource = fs.readFileSync(
  path.join(__dirname, '../adapters/extension/content-script.js'),
  'utf8'
);

let bridgeWs = null;
const tabWsCache = new Map(); // targetId -> { ws, send }

async function getTabs() {
  const res = await fetch(`${CDP_HOST}/json`);
  const tabs = await res.json();
  return tabs
    .filter((t) => t.type === 'page' && !t.url.startsWith('chrome-devtools://'))
    .map((t, idx) => ({
      tabId: idx + 1,
      targetId: t.id,
      url: t.url,
      title: t.title || t.url,
      webSocketDebuggerUrl: t.webSocketDebuggerUrl
    }));
}

async function getTabConnection(targetWsUrl, targetId) {
  if (tabWsCache.has(targetId)) {
    const conn = tabWsCache.get(targetId);
    if (conn.ws.readyState === 1 /* OPEN */) return conn;
  }

  const ws = new WebSocketClient(targetWsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let msgId = 1;
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = msgId++;
      const handler = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.id === id) {
          ws.removeEventListener('message', handler);
          if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else resolve(msg.result);
        }
      };
      ws.addEventListener('message', handler);
      ws.send(JSON.stringify({ id, method, params }));
    });

  // Always inject the latest content script functions into the page context
  await send('Runtime.evaluate', {
    expression: `
      var browser = window.browser || { runtime: { onMessage: { addListener: function(){} } } };
      var chrome = window.chrome || browser;
      ${contentScriptSource}
      window.__athenaInjected = true;
    `
  });

  const conn = { ws, send };
  tabWsCache.set(targetId, conn);
  return conn;
}

async function handle(method, params = {}) {
  const tabs = await getTabs();

  if (method === 'listTabs') {
    return tabs.map((t) => ({
      tabId: t.tabId,
      url: t.url,
      title: t.title
    }));
  }

  // Find target tab
  const tab =
    tabs.find((t) => t.tabId === params.tabId) ||
    tabs.find((t) => params.urlPattern && t.url.includes(params.urlPattern)) ||
    tabs.find((t) => t.url.includes('3000')) ||
    tabs[0];

  if (!tab) throw new Error('No open page tab found in Brave.');

  const conn = await getTabConnection(tab.webSocketDebuggerUrl, tab.targetId);

  if (method === 'capture') {
    const res = await conn.send('Runtime.evaluate', {
      expression: `captureUiMap(${JSON.stringify(params.urlPattern || tab.url)})`,
      returnByValue: true
    });
    return res?.result?.value || { elements: [] };
  }

  if (method === 'execute') {
    const { element, action } = params;
    const res = await conn.send('Runtime.evaluate', {
      expression: `executeAction(${JSON.stringify(element)}, ${JSON.stringify(action || 'click')})`,
      returnByValue: true
    });
    const val = res?.result?.value;
    console.log(`[BraveBridge] execute result:`, JSON.stringify(val));
    return val || { ok: true };
  }

  if (method === 'scrollPage') {
    const res = await conn.send('Runtime.evaluate', {
      expression: `scrollPage(${JSON.stringify(params)})`,
      returnByValue: true
    });
    return res?.result?.value || { ok: true };
  }

  if (method === 'typeAtFocus') {
    const res = await conn.send('Runtime.evaluate', {
      expression: `typeAtFocus(${JSON.stringify(params)})`,
      returnByValue: true
    });
    const val = res?.result?.value;
    console.log(`[BraveBridge] typeAtFocus result:`, JSON.stringify(val));
    return val || { ok: true };
  }

  if (method === 'pressKey') {
    const res = await conn.send('Runtime.evaluate', {
      expression: `pressKey(${JSON.stringify(params)})`,
      returnByValue: true
    });
    return res?.result?.value || { ok: true };
  }

  if (method === 'clickAtCoords') {
    const res = await conn.send('Runtime.evaluate', {
      expression: `clickAtCoords(${JSON.stringify(params)})`,
      returnByValue: true
    });
    return res?.result?.value || { ok: true };
  }

  if (method === 'waitForIdle') {
    const res = await conn.send('Runtime.evaluate', {
      expression: `waitForIdle(${JSON.stringify(params)})`,
      returnByValue: true,
      awaitPromise: true
    });
    return res?.result?.value || { ok: true };
  }

  throw new Error(`Unsupported method: ${method}`);
}

function connect() {
  console.log(`[BraveBridge] Connecting to Athena bridge at ${BRIDGE_URL}...`);
  bridgeWs = new WebSocketClient(BRIDGE_URL);

  bridgeWs.onopen = () => {
    console.log(`[BraveBridge] Connected to Athena bridge! Live browser ready.`);
  };

  bridgeWs.onmessage = async (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch (e) {
      return;
    }
    const { id, method, params } = msg;
    try {
      const result = await handle(method, params);
      bridgeWs.send(JSON.stringify({ id, result: result ?? { ok: true } }));
    } catch (err) {
      bridgeWs.send(JSON.stringify({ id, error: String(err?.message || err) }));
    }
  };

  bridgeWs.onclose = () => {
    console.log(`[BraveBridge] Disconnected. Reconnecting in 2s...`);
    setTimeout(connect, 2000);
  };

  bridgeWs.onerror = () => {};
}

connect();
