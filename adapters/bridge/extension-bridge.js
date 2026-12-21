import { WebSocketServer, WebSocket } from 'ws';
import { isCdpAvailable, handleCdpCall, closeAllCdpConnections } from './cdp-bridge.js';

/**
 * Checks if a healthy Athena WebSocket server is currently responding on the port.
 */
function testPortHealth(port, timeoutMs = 400) {
  return new Promise((resolve) => {
    let resolved = false;
    let ws;
    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        if (ws) {
          try { ws.terminate(); } catch {}
        }
        resolve(false);
      }
    }, timeoutMs);

    try {
      ws = new WebSocket(`ws://127.0.0.1:${port}?role=ping`);
      ws.on('open', () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          try { ws.close(); } catch {}
          resolve(true);
        }
      });
      ws.on('error', () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          resolve(false);
        }
      });
    } catch {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        resolve(false);
      }
    }
  });
}

function bindWebSocketServer(port) {
  return new Promise((resolve, reject) => {
    const server = new WebSocketServer({ port, host: '127.0.0.1' });
    const onError = (err) => {
      server.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      resolve(server);
    };
    server.once('error', onError);
    server.once('listening', onListening);
  });
}

/**
 * Creates or connects to the Athena Extension Bridge.
 * - In Server mode: listens on ws://127.0.0.1:port for extensions and client MCP processes.
 * - In Client mode: connects to the already running Athena server on ws://127.0.0.1:port.
 * - Falls back to native CDP (port 9222) if no extension socket is connected.
 */
export async function createExtensionBridge(port = 8787) {
  let isServer = true;
  let wss = null;
  let clientWs = null;
  let closed = false;
  let reconnectTimer = null;
  const extensionSockets = new Set();
  let nextId = 1;
  const pending = new Map(); // id -> { resolve, reject, timer }

  // Socket-first health probe: works identically on Windows, macOS, and Linux without lsof/netstat
  const existingHealthy = await testPortHealth(port, 400);
  if (existingHealthy) {
    console.error(`[Athena bridge] Active Athena bridge detected on port ${port}. Operating in shared client mode.`);
    isServer = false;
  }

  if (isServer) {
    try {
      wss = await bindWebSocketServer(port);
    } catch (e) {
      if (e.code === 'EADDRINUSE') {
        const becameHealthy = await testPortHealth(port, 400);
        if (becameHealthy) {
          console.error(`[Athena bridge] Active Athena bridge detected on port ${port}. Operating in shared client mode.`);
          isServer = false;
          wss = null;
        } else {
          throw new Error(
            `Port ${port} is already in use by another process. Stop the conflicting process or set ATHENA_PORT to an unused port.`
          );
        }
      } else {
        throw e;
      }
    }
  }

  if (isServer && wss) {
    wss.on('error', (err) => {
      console.error('[Athena bridge] WebSocketServer error:', err.message);
    });

    wss.on('connection', (socket, req) => {
      const url = req?.url || '';
      const isPeerClient = url.includes('role=client');
      const isPing = url.includes('role=ping');

      if (isPing) {
        socket.close();
        return;
      }

      if (isPeerClient) {
        socket.on('message', async (raw) => {
          let msg;
          try {
            msg = JSON.parse(raw.toString());
          } catch {
            return;
          }
          const { id, method, params } = msg;
          try {
            const result = await callExtension(method, params);
            socket.send(JSON.stringify({ id, result: result ?? { ok: true } }));
          } catch (err) {
            socket.send(JSON.stringify({ id, error: String(err?.message || err) }));
          }
        });
        return;
      }

      extensionSockets.add(socket);

      socket.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch {
          return;
        }
        const { id, result, error } = msg;
        const waiter = pending.get(id);
        if (!waiter) return;
        pending.delete(id);
        clearTimeout(waiter.timer);
        if (error) waiter.reject(new Error(error));
        else waiter.resolve(result);
      });

      socket.on('close', () => {
        extensionSockets.delete(socket);
      });

      socket.on('error', () => {
        extensionSockets.delete(socket);
      });
    });
  } else {
    function setupClient() {
      if (closed) return;
      clientWs = new WebSocket(`ws://127.0.0.1:${port}?role=client`);
      clientWs.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch {
          return;
        }
        const { id, result, error } = msg;
        const waiter = pending.get(id);
        if (!waiter) return;
        pending.delete(id);
        clearTimeout(waiter.timer);
        if (error) waiter.reject(new Error(error));
        else waiter.resolve(result);
      });
      clientWs.on('error', () => {});
      clientWs.on('close', () => {
        if (!closed) {
          reconnectTimer = setTimeout(setupClient, 2000);
        }
      });
    }
    setupClient();
  }

  async function callExtension(method, params = {}, timeoutMs = 15000) {
    if (!isServer && clientWs && clientWs.readyState === WebSocket.OPEN) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`Athena call "${method}" timed out`));
        }, timeoutMs);
        pending.set(id, { resolve, reject, timer });
        clientWs.send(JSON.stringify({ id, method, params }));
      });
    }

    const activeSocket = Array.from(extensionSockets).reverse().find((s) => s.readyState === WebSocket.OPEN);
    if (activeSocket) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`extension call "${method}" timed out`));
        }, timeoutMs);
        pending.set(id, { resolve, reject, timer });
        activeSocket.send(JSON.stringify({ id, method, params }));
      });
    }

    const cdpAvailable = await isCdpAvailable(600);
    if (cdpAvailable) {
      return await handleCdpCall(method, params);
    }

    throw new Error(
      `No browser extension or CDP browser connected to Athena bridge. Load adapters/extension/ or run \`npm run browser\`.`
    );
  }

  async function isConnected() {
    const hasOpenExtension = Array.from(extensionSockets).some((s) => s.readyState === WebSocket.OPEN);
    if (hasOpenExtension) return true;
    if (!isServer && clientWs && clientWs.readyState === WebSocket.OPEN) return true;
    return await isCdpAvailable(300);
  }

  async function close() {
    closed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    for (const [, waiter] of pending.entries()) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error('Athena bridge closed'));
    }
    pending.clear();

    if (clientWs) {
      try { clientWs.close(); } catch {}
      clientWs = null;
    }
    if (wss) {
      try { wss.close(); } catch {}
      wss = null;
    }
    closeAllCdpConnections();
  }

  return { callExtension, isConnected, wss, close };
}
