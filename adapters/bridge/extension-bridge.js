import { WebSocketServer, WebSocket } from 'ws';
import { execSync } from 'child_process';
import { isCdpAvailable, handleCdpCall, closeAllCdpConnections } from './cdp-bridge.js';

/**
 * Returns PIDs of processes listening on the specified port.
 */
function getPidsOnPort(port) {
  const isWin = process.platform === 'win32';
  const pids = [];
  try {
    if (isWin) {
      const stdout = execSync(`netstat -ano | findstr :${port}`).toString();
      for (const line of stdout.split('\n')) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 5 && parts[1].includes(`:${port}`) && parts[parts.length - 2] === 'LISTENING') {
          const pid = parseInt(parts[parts.length - 1], 10);
          if (!isNaN(pid) && pid > 0 && pid !== process.pid && !pids.includes(pid)) {
            pids.push(pid);
          }
        }
      }
    } else {
      const stdout = execSync(`lsof -t -i:${port}`).toString().trim();
      if (stdout) {
        for (const raw of stdout.split('\n')) {
          const pid = parseInt(raw.trim(), 10);
          if (!isNaN(pid) && pid !== process.pid && !pids.includes(pid)) {
            pids.push(pid);
          }
        }
      }
    }
  } catch {}
  return pids;
}

/**
 * Checks if a healthy Athena WebSocket server is currently responding on the port.
 */
function testPortHealth(port, timeoutMs = 300) {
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

/**
 * Gracefully terminates a dead/zombie process that holds the port without responding.
 */
function freeZombiePort(port) {
  const pids = getPidsOnPort(port);
  if (pids.length === 0) return;

  console.warn(`[Athena bridge] Port ${port} occupied by unresponsive PID(s): ${pids.join(', ')}. Cleaning up...`);
  for (const pid of pids) {
    try {
      if (process.platform === 'win32') {
        execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
      } else {
        process.kill(pid, 'SIGTERM');
      }
    } catch {}
  }

  // Brief pause to allow OS socket release
  const start = Date.now();
  while (Date.now() - start < 300) {}

  // Check if any PID is still lingering
  const remaining = getPidsOnPort(port);
  for (const pid of remaining) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {}
  }
}

/**
 * Creates or connects to the Athena Extension Bridge.
 * - In Server mode: listens on ws://127.0.0.1:port for extensions and client MCP processes.
 * - In Client mode: connects to the already running Athena server on ws://127.0.0.1:port.
 * - Falls back to native Brave CDP (port 9222) if no extension socket is connected.
 */
export async function createExtensionBridge(port = 8787) {
  let isServer = true;
  let wss = null;
  let clientWs = null;
  const extensionSockets = new Set();
  let nextId = 1;
  const pending = new Map(); // id -> { resolve, reject, timer }

  // Check if port is already in use
  const pids = getPidsOnPort(port);
  if (pids.length > 0) {
    const isHealthy = await testPortHealth(port, 350);
    if (isHealthy) {
      // Connect as secondary MCP client to the existing Athena bridge
      console.error(`[Athena bridge] Active Athena bridge detected on port ${port}. Operating in shared client mode.`);
      isServer = false;
    } else {
      // Unresponsive process holding port: clean it up
      freeZombiePort(port);
    }
  }

  if (isServer) {
    try {
      wss = new WebSocketServer({ port, host: '127.0.0.1' });
    } catch (e) {
      if (e.code === 'EADDRINUSE') {
        freeZombiePort(port);
        wss = new WebSocketServer({ port, host: '127.0.0.1' });
      } else {
        throw e;
      }
    }

    wss.on('error', (err) => {
      console.error(`[Athena bridge] WebSocketServer error:`, err);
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
        // Connected from another Antigravity window / MCP instance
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

      // Browser extension or test mock extension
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
    // Client mode: connect to running server
    function setupClient() {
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
        // Attempt reconnect after delay
        setTimeout(setupClient, 2000);
      });
    }
    setupClient();
  }

  async function callExtension(method, params = {}, timeoutMs = 15000) {
    // 1. If in Client mode, forward over clientWs to primary Athena server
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

    // 2. If extension socket is connected, execute via extension
    const activeSocket = Array.from(extensionSockets).reverse().find(s => s.readyState === WebSocket.OPEN);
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

    // 3. Fallback to native Brave CDP if available
    const cdpAvailable = await isCdpAvailable(600);
    if (cdpAvailable) {
      return await handleCdpCall(method, params);
    }

    throw new Error('No browser extension or Brave CDP (port 9222) connected to Athena bridge');
  }

  async function isConnected() {
    if (activeSocket && activeSocket.readyState === WebSocket.OPEN) return true;
    if (!isServer && clientWs && clientWs.readyState === WebSocket.OPEN) return true;
    return await isCdpAvailable(300);
  }

  async function close() {
    for (const [id, waiter] of pending.entries()) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error('Athena bridge closed'));
    }
    pending.clear();

    if (clientWs) {
      try { clientWs.close(); } catch {}
      clientWs = null;
    }
    if (wss) {
      try {
        wss.close();
      } catch {}
      wss = null;
    }
    closeAllCdpConnections();
  }

  return { callExtension, isConnected, wss, close };
}
