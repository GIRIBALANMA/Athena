import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createExtensionBridge } from './extension-bridge.js';
import { BridgeState } from './state.js';
import { registerAllTools } from './tools/index.js';
import visionModule from '../../plugins/vision/index.js';
const { createVisionPlugin } = visionModule;

const WS_PORT = parseInt(process.env.ATHENA_PORT || '8787', 10);
const bridge = createExtensionBridge(WS_PORT);

// Pluggable Vision: defaults to 0 GPU Pure DOM/AX mode unless explicitly configured
const visionProvider = await createVisionPlugin();
const state = new BridgeState({ promotionThreshold: 2, visionProvider });

const server = new McpServer({ name: 'Athena', version: '1.0.0' });

registerAllTools(server, { bridge, state });

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`[Athena bridge] MCP server on stdio, extension WebSocket on ws://localhost:${WS_PORT}`);
