const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

const BRIDGE_URL = 'ws://127.0.0.1:8787';
let socket = null;

function logToServer(msg) {
  fetch('http://127.0.0.1:9000/log?msg=' + encodeURIComponent(msg)).catch(() => {});
}

function connect() {
  logToServer('Connecting to ' + BRIDGE_URL);
  try {
    socket = new WebSocket(BRIDGE_URL);

    socket.addEventListener('open', () => {
      logToServer('[ui-map-agent] connected to bridge');
    });

    socket.addEventListener('message', async (event) => {
      logToServer('Received message: ' + event.data);
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch (err) {
        logToServer('JSON parse error: ' + err.message);
        return;
      }
      const { id, method, params } = msg;
      try {
        const result = await handle(method, params || {});
        socket.send(JSON.stringify({ id, result }));
      } catch (err) {
        socket.send(JSON.stringify({ id, error: String((err && err.message) || err) }));
      }
    });

    socket.addEventListener('close', () => {
      logToServer('Connection closed, retrying in 2s');
      setTimeout(connect, 2000);
    });

    socket.addEventListener('error', (err) => {
      logToServer('Socket error: ' + String(err));
      socket.close();
    });
  } catch (err) {
    logToServer('Connect exception: ' + err.stack);
    setTimeout(connect, 2000);
  }
}

// Methods that should be forwarded to the content script in the target tab.
// Capture and execute were here first; interaction primitives are added below.
const CONTENT_SCRIPT_METHODS = new Set([
  'capture',
  'execute',
  'scrollPage',
  'typeAtFocus',
  'pressKey',
  'clickAtCoords',
  'waitForIdle',
]);

async function handle(method, params) {
  if (method === 'listTabs') {
    const tabs = await browserAPI.tabs.query({});
    return tabs.map((t) => ({ tabId: t.id, url: t.url, title: t.title }));
  }

  if (CONTENT_SCRIPT_METHODS.has(method)) {
    const { tabId } = params;
    await ensureContentScript(tabId);
    return await sendToTab(tabId, { method, params });
  }

  throw new Error(`unknown method: ${method}`);
}

async function ensureContentScript(tabId) {
  try {
    await browserAPI.tabs.sendMessage(tabId, { method: 'ping' });
  } catch {
    await browserAPI.scripting.executeScript({ target: { tabId }, files: ['content-script.js'] });
  }
}

function sendToTab(tabId, message) {
  return browserAPI.tabs.sendMessage(tabId, message);
}

connect();
