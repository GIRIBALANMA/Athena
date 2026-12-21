import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createExtensionBridge } from './extension-bridge.js';
import { BridgeState } from './state.js';
import { registerAllTools } from './tools/index.js';
import configModule from '../../core/config.js';
import visionModule from '../../plugins/vision/index.js';
const { loadConfig } = configModule;
const { createVisionPlugin } = visionModule;

// Global error boundary to prevent sudden crashes
process.on('uncaughtException', (err) => {
  console.error('[Athena error] Uncaught exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Athena error] Unhandled rejection:', reason);
});

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(`[Athena config error] ${err.message}`);
  process.exit(1);
}

const WS_PORT = config.athenaPort;
const bridge = await createExtensionBridge(WS_PORT);

// Pluggable Vision: defaults to 0 GPU Pure DOM/AX mode unless explicitly configured
const visionProvider = await createVisionPlugin();
const state = new BridgeState({ promotionThreshold: 2, visionProvider });

const server = new McpServer({ name: 'Athena', version: '1.0.0' });

registerAllTools(server, { bridge, state });

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`[Athena bridge] MCP server on stdio, extension WebSocket on ws://localhost:${WS_PORT}`);

// Graceful shutdown on Antigravity exit, reload, or SIGTERM/SIGINT
let isShuttingDown = false;
async function gracefulShutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.error(`[Athena bridge] Clean shutdown initiated (${signal})`);
  try {
    if (bridge && typeof bridge.close === 'function') {
      await bridge.close();
    }
  } catch {}
  try {
    if (server && typeof server.close === 'function') {
      await server.close();
    }
  } catch {}
  process.exit(0);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGBREAK', () => gracefulShutdown('SIGBREAK'));
process.on('SIGHUP', () => gracefulShutdown('SIGHUP'));
process.stdin.on('close', () => gracefulShutdown('stdin close'));
process.stdin.on('end', () => gracefulShutdown('stdin end'));
