/**
 * adapters/bridge/cdp-bridge.js
 *
 * Native CDP Bridge connecting Athena directly to active Brave / Chromium browser
 * running on remote debugging port 9222 (or configured CDP_HOST).
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CDP_HOST = process.env.CDP_HOST || 'http://127.0.0.1:9222';

let contentScriptSource = '';
try {
  const contentScriptPath = path.join(__dirname, '../extension/content-script.js');
  contentScriptSource = fs.readFileSync(contentScriptPath, 'utf8');
} catch (e) {
  console.warn('[Athena CDP] Warning: Could not load content-script.js:', e.message);
}

const tabWsCache = new Map(); // targetId -> { ws, send }

export async function isCdpAvailable(timeoutMs = 500) {
  try {
    const res = await fetch(`${CDP_HOST}/json/version`, {
      signal: AbortSignal.timeout(timeoutMs)
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getTabs() {
  const res = await fetch(`${CDP_HOST}/json`, {
    signal: AbortSignal.timeout(2000)
  });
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

export async function getTabConnection(targetWsUrl, targetId) {
  if (tabWsCache.has(targetId)) {
    const conn = tabWsCache.get(targetId);
    if (conn.ws.readyState === WebSocket.OPEN) return conn;
    try { conn.ws.close(); } catch {}
    tabWsCache.delete(targetId);
  }

  const ws = new WebSocket(targetWsUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('CDP tab connection timed out')), 4000);
    ws.onopen = () => { clearTimeout(timer); resolve(); };
    ws.onerror = (e) => { clearTimeout(timer); reject(e); };
  });

  const cleanup = () => {
    if (tabWsCache.get(targetId)?.ws === ws) {
      tabWsCache.delete(targetId);
    }
  };
  ws.addEventListener('close', cleanup);
  ws.addEventListener('error', cleanup);

  let msgId = 1;
  const send = (method, params = {}, timeoutMs = 15000) =>
    new Promise((resolve, reject) => {
      if (ws.readyState !== WebSocket.OPEN) {
        reject(new Error('CDP WebSocket is not open'));
        return;
      }
      const id = msgId++;
      const finish = (fn, val) => {
        clearTimeout(timer);
        ws.removeEventListener('message', handler);
        ws.removeEventListener('close', onClose);
        fn(val);
      };
      const timer = setTimeout(() => {
        finish(reject, new Error(`CDP command "${method}" timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      const onClose = () => {
        finish(reject, new Error(`CDP WebSocket closed during "${method}"`));
      };
      const handler = (e) => {
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (msg.id === id) {
          if (msg.error) finish(reject, new Error(msg.error.message || JSON.stringify(msg.error)));
          else finish(resolve, msg.result);
        }
      };
      ws.addEventListener('message', handler);
      ws.addEventListener('close', onClose);
      ws.send(JSON.stringify({ id, method, params }));
    });

  // Always inject the latest content script functions into the page context
  if (contentScriptSource) {
    try {
      await send('Runtime.evaluate', {
        expression: `
          var browser = window.browser || { runtime: { onMessage: { addListener: function(){} } } };
          var chrome = window.chrome || browser;
          ${contentScriptSource}
          window.__athenaInjected = true;
        `
      });
    } catch (err) {
      console.warn('[Athena CDP] Content script injection warning:', err.message);
    }
  }

  const conn = { ws, send };
  tabWsCache.set(targetId, conn);
  return conn;
}

export async function handleCdpCall(method, params = {}) {
  const tabs = await getTabs();

  if (method === 'listTabs') {
    return tabs.map((t) => ({
      tabId: t.tabId,
      url: t.url,
      title: t.title
    }));
  }

  const tab =
    tabs.find((t) => t.tabId === params.tabId) ||
    tabs.find((t) => params.urlPattern && t.url.includes(params.urlPattern)) ||
    tabs.find((t) => t.url.includes('3000')) ||
    tabs[0];

  if (!tab) throw new Error('No open page tab found in Brave.');

  const conn = await getTabConnection(tab.webSocketDebuggerUrl, tab.targetId);

  if (contentScriptSource) {
    try {
      await conn.send('Runtime.evaluate', {
        expression: `if (typeof captureUiMap !== 'function') {
          var browser = window.browser || { runtime: { onMessage: { addListener: function(){} } } };
          var chrome = window.chrome || browser;
          ${contentScriptSource}
          window.__athenaInjected = true;
        }`
      });
    } catch {}
  }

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

export function closeAllCdpConnections() {
  for (const [targetId, conn] of tabWsCache.entries()) {
    try {
      conn.ws.close();
    } catch {}
  }
  tabWsCache.clear();
}
