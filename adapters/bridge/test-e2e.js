import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

function text(result) {
  return JSON.parse(result.content[0].text);
}

async function main() {
  console.log('=== Starting MCP bridge server as a subprocess ===');
  const transport = new StdioClientTransport({ command: 'node', args: ['server.js'] });
  const client = new Client({ name: 'test-mcp-client', version: '1.0.0' });
  await client.connect(transport);
  console.log('MCP client connected.');

  console.log('\n=== Connecting mock extension over WebSocket (stands in for the real Chrome extension) ===');
  await import('./mock-extension.js');
  await new Promise((r) => setTimeout(r, 500)); // let the ws handshake settle

  console.log('\n=== list_tabs ===');
  const tabs = text(await client.callTool({ name: 'list_tabs', arguments: {} }));
  console.log(tabs);

  console.log('\n=== capture_ui_map (tab 1: dashboard) ===');
  const cap1 = text(await client.callTool({ name: 'capture_ui_map', arguments: { tabId: 1 } }));
  console.log(cap1);

  console.log('\n=== resolve_intent (tab 1, "Home") ===');
  const el1 = text(await client.callTool({ name: 'resolve_intent', arguments: { tabId: 1, labelContains: 'Home' } }));
  console.log(el1);

  console.log('\n=== execute_action (tab 1: click Home -> home page) ===');
  const exec1 = text(await client.callTool({
    name: 'execute_action',
    arguments: { tabId: 1, elementId: el1.id, action: 'click', nextUrlPattern: 'https://example.com/home', recapture: true }
  }));
  console.log(exec1, '(promoted should be false -- only 1 distinct source so far)');

  console.log('\n=== capture_ui_map (tab 2: settings) ===');
  const cap2 = text(await client.callTool({ name: 'capture_ui_map', arguments: { tabId: 2 } }));
  console.log(cap2);

  const el2 = text(await client.callTool({ name: 'resolve_intent', arguments: { tabId: 2, labelContains: 'Home' } }));
  console.log('\n=== execute_action (tab 2: click Home -> home page) ===');
  const exec2 = text(await client.callTool({
    name: 'execute_action',
    arguments: { tabId: 2, elementId: el2.id, action: 'click', nextUrlPattern: 'https://example.com/home', recapture: true }
  }));
  console.log(exec2, '(promoted should now be TRUE -- 2 distinct source pages sent Home to the same target)');

  console.log('\n=== capture_ui_map (tab 3: reports -- NEVER given an execute_action call) ===');
  const cap3 = text(await client.callTool({ name: 'capture_ui_map', arguments: { tabId: 3 } }));
  console.log(cap3);

  console.log('\n=== find_path(reports tab -> tab that is now on the home page) ===');
  const path = text(await client.callTool({ name: 'find_path', arguments: { fromTabId: 3, toTabId: 1 } }));
  console.log(path);
  console.log(
    path.path && path.path.length
      ? 'SUCCESS: found a path from a page that was never explicitly linked, via the auto-promoted global transition.'
      : 'FAILED: no path found.'
  );

  await client.close();
  process.exit(0);
}

main().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
