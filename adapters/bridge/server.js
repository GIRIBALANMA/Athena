import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createExtensionBridge } from './extension-bridge.js';
import { BridgeState } from './state.js';
import { registerAllTools } from './tools/index.js';

const WS_PORT = 8787;
const bridge = createExtensionBridge(WS_PORT);
const state = new BridgeState({ promotionThreshold: 2 });

const server = new McpServer({ name: 'Athena', version: '1.0.0' });

registerAllTools(server, { bridge, state });

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`[Athena bridge] MCP server on stdio, extension WebSocket on ws://localhost:${WS_PORT}`);
