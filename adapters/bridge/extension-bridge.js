import { WebSocketServer } from 'ws';
import { execSync } from 'child_process';

/**
 * Frees the specified port by killing any process currently listening on it.
 * This prevents EADDRINUSE errors when restarting the server.
 */
function freePort(port) {
  try {
    const stdout = execSync(`lsof -t -i:${port}`).toString().trim();
    if (stdout) {
      const pids = stdout.split('\n').map(p => parseInt(p.trim(), 10)).filter(p => !isNaN(p) && p !== process.pid);
      if (pids.length > 0) {
        console.warn(`[ui-map-agent bridge] Port ${port} is in use by PID(s): ${pids.join(', ')}. Terminating old process...`);
        for (const pid of pids) {
          try {
            process.kill(pid, 'SIGKILL');
          } catch (err) {
            // Ignore if we fail to kill a specific process
          }
        }
        // Small delay to let the port release
        execSync('sleep 0.5');
      }
    }
  } catch (e) {
    // lsof exits with code 1 if no process is found, which throws in execSync. We safely ignore it.
  }
}

/**
 * Runs the local WebSocket server the extension's background.js connects
 * to. Exposes callExtension(method, params) which sends a request over the
 * socket and resolves when the matching response arrives -- turning the
 * async message-passing into a normal awaitable call for the MCP tools.
 */
function createExtensionBridge(port = 8787) {
  freePort(port);
  const wss = new WebSocketServer({ port, host: '127.0.0.1' });
  
  wss.on('error', (err) => {
    console.error(`[ui-map-agent bridge] WebSocketServer error:`, err);
  });

  let activeSocket = null;
  let nextId = 1;
  const pending = new Map(); // id -> { resolve, reject }

  wss.on('connection', (socket) => {
    activeSocket = socket;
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
      if (error) waiter.reject(new Error(error));
      else waiter.resolve(result);
    });
    socket.on('close', () => {
      if (activeSocket === socket) activeSocket = null;
    });
  });

  function callExtension(method, params, timeoutMs = 15000) {
    if (!activeSocket) {
      return Promise.reject(new Error('no extension connected to bridge'));
    }
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`extension call "${method}" timed out`));
      }, timeoutMs);
      pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); }
      });
      activeSocket.send(JSON.stringify({ id, method, params }));
    });
  }

  function isConnected() {
    return !!activeSocket;
  }

  return { callExtension, isConnected, wss };
}

export { createExtensionBridge };
