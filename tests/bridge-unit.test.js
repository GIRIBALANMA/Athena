const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

describe('adapters/bridge/extension-bridge', () => {
  it('starts server, checks isConnected without ReferenceError, and connects shared client', async () => {
    const modPath = pathToFileURL(path.resolve(__dirname, '../adapters/bridge/extension-bridge.js')).href;
    const { createExtensionBridge } = await import(modPath);
    const port = await getFreePort();

    const primary = await createExtensionBridge(port);
    const secondary = await createExtensionBridge(port);
    try {
      const connected = await primary.isConnected();
      assert.equal(typeof connected, 'boolean');
    } finally {
      await secondary.close();
      await primary.close();
    }
  });
});
