#!/usr/bin/env node
/**
 * scripts/setup.js
 *
 * Idempotent cross-platform setup script for Athena.
 * Validates Node.js runtime, installs root and bridge dependencies,
 * initializes .env from .env.example if missing, validates configuration,
 * and prints ready-to-use MCP client configuration.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadConfig } = require('../core/config');

const ROOT_DIR = path.resolve(__dirname, '..');
const BRIDGE_DIR = path.join(ROOT_DIR, 'adapters', 'bridge');
const ENV_EXAMPLE = path.join(ROOT_DIR, '.env.example');
const ENV_FILE = path.join(ROOT_DIR, '.env');
const MIN_NODE = [18, 17, 0];

function checkNodeVersion() {
  const parts = process.versions.node.split('.').map((n) => parseInt(n, 10));
  for (let i = 0; i < 3; i++) {
    if ((parts[i] || 0) > MIN_NODE[i]) return true;
    if ((parts[i] || 0) < MIN_NODE[i]) return false;
  }
  return true;
}

function runNpmInstall(cwd, label) {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const hasLock = fs.existsSync(path.join(cwd, 'package-lock.json'));
  const args = hasLock ? ['ci', '--no-audit', '--no-fund'] : ['install', '--no-audit', '--no-fund'];

  // Use `install` if node_modules already exists to stay fast and idempotent
  const finalArgs = fs.existsSync(path.join(cwd, 'node_modules'))
    ? ['install', '--no-audit', '--no-fund']
    : args;

  console.log(`[setup] Installing ${label} dependencies (${npmCmd} ${finalArgs.join(' ')})...`);
  const res = spawnSync(npmCmd, finalArgs, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });
  if (res.status !== 0) {
    throw new Error(`Failed to install ${label} dependencies (exit code ${res.status ?? 'unknown'}).`);
  }
}

function main() {
  console.log('======================================================');
  console.log(' Athena Setup');
  console.log('======================================================');
  console.log(`Platform: ${process.platform} (${process.arch})`);
  console.log(`Node.js:  v${process.versions.node}`);

  if (!checkNodeVersion()) {
    console.error(`\n[ERROR] Node.js >= ${MIN_NODE.join('.')} is required (found v${process.versions.node}).`);
    process.exit(1);
  }

  // 1. Install root & bridge dependencies
  if (!fs.existsSync(path.join(ROOT_DIR, 'node_modules'))) {
    runNpmInstall(ROOT_DIR, 'root');
  } else {
    console.log('[setup] Root dependencies already installed.');
  }
  runNpmInstall(BRIDGE_DIR, 'MCP bridge');

  // 2. Initialize .env safely without overwriting existing config
  if (!fs.existsSync(ENV_FILE) && fs.existsSync(ENV_EXAMPLE)) {
    fs.copyFileSync(ENV_EXAMPLE, ENV_FILE);
    console.log('[setup] Created .env from .env.example.');
  } else if (fs.existsSync(ENV_FILE)) {
    console.log('[setup] Existing .env preserved.');
  }

  // 3. Validate configuration
  const config = loadConfig();
  console.log(`[setup] Configuration validated (bridge port: ${config.athenaPort}, vision: ${config.visionProvider}).`);

  // 4. Print MCP client snippet with portable resolved path
  const serverPath = path.join(BRIDGE_DIR, 'server.js');
  const mcpSnippet = {
    mcpServers: {
      Athena: {
        command: 'node',
        args: [serverPath]
      }
    }
  };

  console.log('\n[setup] Ready! Add this to your MCP client configuration:');
  console.log(JSON.stringify(mcpSnippet, null, 2));
  console.log('\nNext steps:');
  console.log('  1. Run `npm run doctor` to verify environment health.');
  console.log('  2. Run `npm test` to run unit, demo, and bridge tests.');
  console.log('  3. Run `npm run browser` (or load adapters/extension/) to connect a browser.');
  console.log('======================================================\n');
}

try {
  main();
} catch (err) {
  console.error(`\n[setup] ERROR: ${err.message}`);
  process.exit(1);
}
