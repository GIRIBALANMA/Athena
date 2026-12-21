#!/usr/bin/env node
/**
 * scripts/doctor.js
 *
 * Environment health check for Athena.
 * Verifies runtime version, dependencies, configuration, port availability,
 * browser discovery, and vision provider status.
 */

const fs = require('fs');
const net = require('net');
const path = require('path');
const { loadConfig, redactConfig } = require('../core/config');
const { findBrowserBinary } = require('./launch-browser');
const { createVisionPlugin } = require('../plugins/vision');

const ROOT_DIR = path.resolve(__dirname, '..');
const BRIDGE_MODULES = path.join(ROOT_DIR, 'adapters', 'bridge', 'node_modules');

function checkPortFree(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', (err) => resolve({ free: false, code: err.code }));
    srv.once('listening', () => {
      srv.close(() => resolve({ free: true }));
    });
    srv.listen(port, host);
  });
}

async function isCdpReachable(cdpHost) {
  try {
    const res = await fetch(`${cdpHost}/json/version`, {
      signal: AbortSignal.timeout(800)
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  let issues = 0;
  const ok = (label, detail) => console.log(`[OK]   ${label}: ${detail}`);
  const warn = (label, detail) => console.log(`[WARN] ${label}: ${detail}`);
  const fail = (label, detail) => {
    issues++;
    console.error(`[FAIL] ${label}: ${detail}`);
  };

  console.log('======================================================');
  console.log(' Athena Environment Doctor');
  console.log('======================================================');

  // 1. Node & OS
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major > 18 || (major === 18 && minor >= 17)) {
    ok('Runtime', `Node.js v${process.versions.node} on ${process.platform}/${process.arch}`);
  } else {
    fail('Runtime', `Node.js v${process.versions.node} is below minimum >=18.17.0`);
  }

  // 2. Dependencies
  const requiredBridgePkgs = ['@modelcontextprotocol/sdk', 'ws', 'zod'];
  const missingBridge = requiredBridgePkgs.filter(
    (pkg) => !fs.existsSync(path.join(BRIDGE_MODULES, ...pkg.split('/')))
  );
  if (missingBridge.length === 0) {
    ok('Bridge Deps', 'All MCP bridge dependencies installed');
  } else {
    fail('Bridge Deps', `Missing in adapters/bridge: ${missingBridge.join(', ')}. Run: npm run setup`);
  }

  // 3. Configuration
  let config;
  try {
    config = loadConfig();
    ok('Config', `Valid (${JSON.stringify(redactConfig(config))})`);
  } catch (err) {
    fail('Config', err.message);
    process.exit(1);
  }

  // 4. Bridge Port
  const portCheck = await checkPortFree(config.athenaPort);
  if (portCheck.free) {
    ok('Bridge Port', `ws://127.0.0.1:${config.athenaPort} is available`);
  } else {
    warn('Bridge Port', `Port ${config.athenaPort} is currently in use (an Athena bridge may already be running)`);
  }

  // 5. Browser & CDP
  const browser = findBrowserBinary(config.browserPath || undefined);
  if (browser) {
    ok('Browser', `${browser.name} at ${browser.path}`);
  } else {
    warn('Browser', 'No Chromium browser auto-detected (set BROWSER_PATH or load adapters/extension/ manually)');
  }

  const cdpUp = await isCdpReachable(config.cdpHost);
  if (cdpUp) {
    ok('CDP Endpoint', `Reachable at ${config.cdpHost}`);
  } else {
    warn('CDP Endpoint', `Not currently listening at ${config.cdpHost} (run \`npm run browser\` when needed)`);
  }

  // 6. Vision Provider
  try {
    const provider = await createVisionPlugin();
    const status = provider.getStatus();
    ok('Vision', `${status.provider} (${status.mode || (status.ready ? 'ready' : 'not ready')})`);
  } catch (err) {
    warn('Vision', `Could not initialize vision provider: ${err.message}`);
  }

  console.log('======================================================');
  if (issues > 0) {
    console.error(`Doctor finished with ${issues} failure(s).`);
    process.exit(1);
  }
  console.log('Doctor finished: environment is healthy.');
}

main().catch((err) => {
  console.error(`[doctor] Unexpected error: ${err.message}`);
  process.exit(1);
});
