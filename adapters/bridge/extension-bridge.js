import { WebSocketServer } from 'ws';
import { execSync } from 'child_process';

/**
 * Frees the specified port by killing any process currently listening on it.
 * Cross-platform: works on Windows, macOS, and Linux without crashing on missing shell commands.
 */
function freePort(port) {
  try {
    const isWin = process.platform === 'win32';
    const pids = [];

    if (isWin) {
      try {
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
      } catch {}
    } else {
      try {
        const stdout = execSync(`lsof -t -i:${port}`).toString().trim();
        if (stdout) {
          for (const raw of stdout.split('\n')) {
            const pid = parseInt(raw.trim(), 10);
            if (!isNaN(pid) && pid !== process.pid && !pids.includes(pid)) {
              pids.push(pid);
            }
          }
        }
      } catch {}
    }

    if (pids.length > 0) {
      console.warn(`[Athena bridge] Port ${port} is in use by PID(s): ${pids.join(', ')}. Terminating old process...`);
      for (const pid of pids) {
        try {
          if (isWin) {
            execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
          } else {
            process.kill(pid, 'SIGKILL');
          }
        } catch {}
      }

      // Cross-platform synchronous delay to let the OS socket release
      try {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
      } catch {
        const start = Date.now();
        while (Date.now() - start < 500) {}
      }
    }
  } catch (e) {
    // Non-fatal: if port freeing fails, WebSocketServer will throw standard EADDRINUSE if occupied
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
    console.error(`[Athena bridge] WebSocketServer error:`, err);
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
