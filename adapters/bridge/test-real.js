import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import WebSocket from 'ws';

function text(result) {
  return JSON.parse(result.content[0].text);
}

async function reloadTab() {
  console.log('=== Attempting to reload browser tab via DevTools Protocol ===');
  try {
    const res = await fetch('http://localhost:9222/json');
    const targets = await res.json();
    const target = targets.find(t => t.url.includes('localhost:5173'));
    if (!target) {
      console.log('No localhost:5173 target found in DevTools.');
      return;
    }
    const wsUrl = target.webSocketDebuggerUrl;
    console.log(`Connecting to page DevTools WebSocket: ${wsUrl}`);
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.on('open', () => {
        ws.send(JSON.stringify({ id: 1, method: 'Page.reload' }));
        console.log('Sent Page.reload command.');
        setTimeout(() => {
          ws.close();
          resolve();
        }, 500);
      });
      ws.on('error', (err) => {
        reject(err);
      });
    });
  } catch (err) {
    console.error('Failed to reload tab:', err.message);
  }
}

async function main() {
  console.log('=== Starting MCP bridge server as a subprocess ===');
  const transport = new StdioClientTransport({ command: 'node', args: ['server.js'] });
  const client = new Client({ name: 'test-mcp-client', version: '1.0.0' });
  await client.connect(transport);
  console.log('MCP client connected.');

  // Reload the tab to wake up the extension service worker
  await reloadTab();

  console.log('\n=== Waiting for extension to connect to the bridge WebSocket... ===');
  let tabs = null;
  for (let i = 0; i < 20; i++) {
    try {
      const res = await client.callTool({ name: 'list_tabs', arguments: {} });
      tabs = text(res);
      if (tabs && tabs.length > 0) {
        break;
      }
    } catch (e) {
      console.log('Extension not connected yet, retrying... (' + e.message + ')');
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  if (!tabs || tabs.length === 0) {
    console.error('FAILED: No tabs found or extension not connected.');
    process.exit(1);
  }

  console.log('Open tabs:', tabs);

  // Find the tab pointing to our React app on localhost:5173
  const targetTab = tabs.find(t => t.url.includes('localhost:5173'));
  if (!targetTab) {
    console.error('FAILED: Could not find tab pointing to localhost:5173.');
    process.exit(1);
  }
  const tabId = targetTab.tabId;
  console.log(`Using tabId: ${tabId} for localhost:5173`);

  console.log('\n=== capture_ui_map (Login Screen) ===');
  let uiMap = text(await client.callTool({ name: 'capture_ui_map', arguments: { tabId } }));
  console.log('Captured elements count:', uiMap.elements.length);

  // Find and click "Skip Auth (Dev Sandbox Explorer)"
  console.log('\n=== resolve_intent ("Skip Auth") ===');
  const skipAuthBtn = text(await client.callTool({
    name: 'resolve_intent',
    arguments: { tabId, labelContains: 'Skip Auth' }
  }));
  console.log('Resolved Skip Auth button:', skipAuthBtn);

  if (!skipAuthBtn || !skipAuthBtn.id) {
    console.error('FAILED: Could not resolve "Skip Auth" button.');
    process.exit(1);
  }

  console.log('\n=== execute_action (Click "Skip Auth") ===');
  const clickSkipRes = text(await client.callTool({
    name: 'execute_action',
    arguments: {
      tabId,
      elementId: skipAuthBtn.id,
      action: 'click',
      nextUrlPattern: 'http://localhost:5173/'
    }
  }));
  console.log('Click Skip Auth result:', clickSkipRes);

  await new Promise(r => setTimeout(r, 2000)); // wait for home screen load

  console.log('\n=== capture_ui_map (Home Screen) ===');
  uiMap = text(await client.callTool({ name: 'capture_ui_map', arguments: { tabId } }));
  console.log('Captured elements count on Home:', uiMap.elements.length);
  console.log('Home elements:', uiMap.elements.map(e => ({ id: e.id, role: e.role, label: e.label })));

  // Find the Seller View button
  console.log('\n=== resolve_intent ("Seller View") ===');
  const sellerBtn = text(await client.callTool({
    name: 'resolve_intent',
    arguments: { tabId, labelContains: 'Seller View' }
  }));
  console.log('Resolved Seller View button:', sellerBtn);

  if (!sellerBtn || !sellerBtn.id) {
    console.error('FAILED: Could not resolve "Seller View" button.');
    process.exit(1);
  }

  console.log('\n=== execute_action (Click "Seller View") ===');
  const clickRes = text(await client.callTool({
    name: 'execute_action',
    arguments: {
      tabId,
      elementId: sellerBtn.id,
      action: 'click',
      nextUrlPattern: 'http://localhost:5173/seller'
    }
  }));
  console.log('Click result:', clickRes);

  await new Promise(r => setTimeout(r, 2000)); // wait for transition

  console.log('\n=== capture_ui_map (Seller Dashboard) ===');
  uiMap = text(await client.callTool({ name: 'capture_ui_map', arguments: { tabId } }));
  console.log('Captured elements on Seller page count:', uiMap.elements.length);
  console.log(uiMap.elements.slice(0, 10).map(e => ({ id: e.id, role: e.role, label: e.label })));

  // Resolve "listings" button (or "Listings" tab)
  console.log('\n=== resolve_intent ("listings") ===');
  const listingsBtn = text(await client.callTool({
    name: 'resolve_intent',
    arguments: { tabId, labelContains: 'listings' }
  }));
  console.log('Resolved listings button:', listingsBtn);

  if (listingsBtn && listingsBtn.id) {
    console.log('\n=== execute_action (Click "listings") ===');
    const clickListings = text(await client.callTool({
      name: 'execute_action',
      arguments: {
        tabId,
        elementId: listingsBtn.id,
        action: 'click',
        nextUrlPattern: 'http://localhost:5173/seller#listings'
      }
    }));
    console.log('Click listings result:', clickListings);
    await new Promise(r => setTimeout(r, 1000));
  }

  // Scroll to the Scan Buyer QR button
  console.log('\n=== resolve_intent ("Scan Buyer") ===');
  const scanQrBtn = text(await client.callTool({
    name: 'resolve_intent',
    arguments: { tabId, labelContains: 'Scan Buyer' }
  }));
  console.log('Resolved Scan Buyer button:', scanQrBtn);

  if (scanQrBtn && scanQrBtn.id) {
    console.log('\n=== execute_action (Scroll to "Scan Buyer" button) ===');
    const scrollRes = text(await client.callTool({
      name: 'execute_action',
      arguments: {
        tabId,
        elementId: scanQrBtn.id,
        action: 'scroll',
        nextUrlPattern: 'http://localhost:5173/seller'
      }
    }));
    console.log('Scroll result:', scrollRes);
    await new Promise(r => setTimeout(r, 1500));
  }

  console.log('\n=== Closing Client ===');
  await client.close();
  console.log('SUCCESS: All MCP testing steps completed.');
  process.exit(0);
}

main().catch(err => {
  console.error('TEST RUNNER FAILED:', err);
  process.exit(1);
});
