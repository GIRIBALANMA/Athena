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

  const targetTab = tabs.find(t => t.url.includes('localhost:5173'));
  if (!targetTab) {
    console.error('FAILED: Could not find tab pointing to localhost:5173.');
    process.exit(1);
  }
  const tabId = targetTab.tabId;
  console.log(`Using tabId: ${tabId} for localhost:5173`);

  // Bypass Login Screen
  console.log('\n=== Bypassing Login Screen ===');
  await client.callTool({ name: 'capture_ui_map', arguments: { tabId } });
  const skipAuthBtn = text(await client.callTool({
    name: 'resolve_intent',
    arguments: { tabId, labelContains: 'Skip Auth' }
  }));
  await client.callTool({
    name: 'execute_action',
    arguments: {
      tabId,
      elementId: skipAuthBtn.id,
      action: 'click',
      nextUrlPattern: 'http://localhost:5173/'
    }
  });

  await new Promise(r => setTimeout(r, 2000)); // wait for Home screen load

  // Capture the Home Screen once to find all categories
  console.log('\n=== Resolving Category Buttons for Rapid Clicks ===');
  const uiMap = text(await client.callTool({ name: 'capture_ui_map', arguments: { tabId } }));
  
  const categoryLabels = ['Baked', 'Crafts', 'Organic', 'Décor', 'All'];
  const categoryButtons = [];
  for (const label of categoryLabels) {
    const btn = text(await client.callTool({
      name: 'resolve_intent',
      arguments: { tabId, labelContains: label }
    }));
    if (btn) {
      categoryButtons.push({ label, id: btn.id });
    }
  }
  console.log('Resolved category buttons:', categoryButtons);

  // Perform Rapid Clicks
  console.log('\n=== Performing RAPID CLICKS on Categories (200ms interval) ===');
  for (const btn of categoryButtons) {
    console.log(`Clicking category: "${btn.label}"`);
    const clickRes = text(await client.callTool({
      name: 'execute_action',
      arguments: {
        tabId,
        elementId: btn.id,
        action: 'click',
        nextUrlPattern: 'http://localhost:5173/'
      }
    }));
    console.log(`Click "${btn.label}" result:`, clickRes.execResult);
    await new Promise(r => setTimeout(r, 200)); // 200ms delay between clicks
  }

  // Perform Rapid Scrolls
  console.log('\n=== Performing RAPID SCROLLS ===');
  // Find a product near the bottom
  const bottomProduct = text(await client.callTool({
    name: 'resolve_intent',
    arguments: { tabId, labelContains: 'Wall Hanging' }
  }));
  // Find a header near the top
  const topHeader = text(await client.callTool({
    name: 'resolve_intent',
    arguments: { tabId, labelContains: 'Chain' }
  }));

  if (bottomProduct && topHeader) {
    for (let loop = 1; loop <= 3; loop++) {
      console.log(`\nScroll Loop ${loop}/3: Scrolling down to "Wall Hanging"...`);
      const scrollDown = text(await client.callTool({
        name: 'execute_action',
        arguments: {
          tabId,
          elementId: bottomProduct.id,
          action: 'scroll',
          nextUrlPattern: 'http://localhost:5173/'
        }
      }));
      console.log('Scroll down result:', scrollDown.execResult);
      await new Promise(r => setTimeout(r, 200));

      console.log(`Scroll Loop ${loop}/3: Scrolling back up to "FreshChain" title...`);
      const scrollUp = text(await client.callTool({
        name: 'execute_action',
        arguments: {
          tabId,
          elementId: topHeader.id,
          action: 'scroll',
          nextUrlPattern: 'http://localhost:5173/'
        }
      }));
      console.log('Scroll up result:', scrollUp.execResult);
      await new Promise(r => setTimeout(r, 200));
    }
  }

  // Perform Navigating Back and Forth (Back Button Testing)
  console.log('\n=== Performing Navigation Back & Forth (Back Button Testing) ===');
  for (let loop = 1; loop <= 2; loop++) {
    console.log(`\nNavigation Loop ${loop}/2: Clicking "Seller View"...`);
    const sellerBtn = text(await client.callTool({
      name: 'resolve_intent',
      arguments: { tabId, labelContains: 'Seller View' }
    }));
    await client.callTool({
      name: 'execute_action',
      arguments: {
        tabId,
        elementId: sellerBtn.id,
        action: 'click',
        nextUrlPattern: 'http://localhost:5173/seller'
      }
    });
    await new Promise(r => setTimeout(r, 1000));

    console.log('Resolved Seller screen, finding Discover tab...');
    await client.callTool({ name: 'capture_ui_map', arguments: { tabId } });
    const backBtn = text(await client.callTool({
      name: 'resolve_intent',
      arguments: { tabId, labelContains: 'Discover' }
    }));
    
    console.log('Clicking "Discover" tab...');
    await client.callTool({
      name: 'execute_action',
      arguments: {
        tabId,
        elementId: backBtn.id,
        action: 'click',
        nextUrlPattern: 'http://localhost:5173/'
      }
    });
    await new Promise(r => setTimeout(r, 1000));
    console.log('Successfully navigated back to Home Screen.');
  }

  console.log('\n=== Closing Client ===');
  await client.close();
  console.log('SUCCESS: Stress testing completed.');
  process.exit(0);
}

main().catch(err => {
  console.error('STRESS TEST FAILED:', err);
  process.exit(1);
});
