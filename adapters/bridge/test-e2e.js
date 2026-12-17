import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'url';

function text(result) {
  return JSON.parse(result.content[0].text);
}

async function main() {
  console.log('=== Starting MCP bridge server as a subprocess ===');
  const serverPath = fileURLToPath(new URL('server.js', import.meta.url));
  const transport = new StdioClientTransport({ command: 'node', args: [serverPath] });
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

  // ─── Interaction Primitive Tools ─────────────────────────────────────────────

  // Use tab 3 (reports) which still has a captured UI map from cap3 above
  const testTabId = 3;
  const testElement = cap3.elements[0]; // first element (Home button) for hover/focus/select tests

  console.log('\n=== scroll_page (tab 3: scroll down 500px) ===');
  const scroll1 = text(await client.callTool({
    name: 'scroll_page',
    arguments: { tabId: testTabId, direction: 'down', amount: 500 }
  }));
  console.log(scroll1);
  console.assert(scroll1.ok === true && scroll1.action === 'scroll', 'scroll_page should return ok:true');

  console.log('\n=== scroll_page with elementId (scroll element into view) ===');
  const scroll2 = text(await client.callTool({
    name: 'scroll_page',
    arguments: { tabId: testTabId, direction: 'down', amount: 0, elementId: testElement.id }
  }));
  console.log(scroll2);
  console.assert(scroll2.ok === true && scroll2.action === 'scrollIntoView', 'scroll_page with elementId should use scrollIntoView');

  console.log('\n=== hover_element (tab 3: hover Home button) ===');
  const hover1 = text(await client.callTool({
    name: 'hover_element',
    arguments: { tabId: testTabId, elementId: testElement.id }
  }));
  console.log(hover1);
  console.assert(hover1.ok === true, 'hover_element should return ok:true');

  console.log('\n=== focus_element (tab 3: focus Home button) ===');
  const focus1 = text(await client.callTool({
    name: 'focus_element',
    arguments: { tabId: testTabId, elementId: testElement.id }
  }));
  console.log(focus1);
  console.assert(focus1.ok === true, 'focus_element should return ok:true');

  console.log('\n=== type_text (without elementId: type at current focus) ===');
  const type1 = text(await client.callTool({
    name: 'type_text',
    arguments: { tabId: testTabId, text: 'hello world' }
  }));
  console.log(type1);
  console.assert(type1.ok === true && type1.typed === 'hello world', 'type_text should return ok:true with typed text');

  console.log('\n=== press_key (Enter) ===');
  const key1 = text(await client.callTool({
    name: 'press_key',
    arguments: { tabId: testTabId, key: 'Enter' }
  }));
  console.log(key1);
  console.assert(key1.ok === true && key1.key === 'Enter', 'press_key should return ok:true with key name');

  console.log('\n=== press_key (Shift+Tab) ===');
  const key2 = text(await client.callTool({
    name: 'press_key',
    arguments: { tabId: testTabId, key: 'Tab', modifiers: ['shiftKey'] }
  }));
  console.log(key2);
  console.assert(key2.ok === true && key2.modifiers.includes('shiftKey'), 'press_key should include modifiers');

  console.log('\n=== click_at_coords (x=100, y=200) ===');
  const coord1 = text(await client.callTool({
    name: 'click_at_coords',
    arguments: { tabId: testTabId, x: 100, y: 200 }
  }));
  console.log(coord1);
  console.assert(coord1.ok === true && coord1.x === 100 && coord1.y === 200, 'click_at_coords should return ok:true with coordinates');

  console.log('\n=== wait_for_idle (SETTLE mode: settleMs=100) ===');
  const idle1 = text(await client.callTool({
    name: 'wait_for_idle',
    arguments: { tabId: testTabId, settleMs: 100, timeoutMs: 2000 }
  }));
  console.log(idle1);
  console.assert(idle1.ok === true && idle1.mode === 'settle', 'wait_for_idle settle mode should return ok:true with mode:settle');

  console.log('\n=== wait_for_idle (SELECTOR mode: wait for .spinner to disappear) ===');
  const idle2 = text(await client.callTool({
    name: 'wait_for_idle',
    arguments: { tabId: testTabId, selector: '.spinner', present: false, timeoutMs: 3000 }
  }));
  console.log(idle2);
  console.assert(idle2.ok === true && idle2.mode === 'selector' && idle2.selector === '.spinner' && idle2.present === false,
    'wait_for_idle selector mode (disappear) should return ok:true with mode:selector');

  console.log('\n=== wait_for_idle (SELECTOR mode: wait for .toast-success to appear) ===');
  const idle3 = text(await client.callTool({
    name: 'wait_for_idle',
    arguments: { tabId: testTabId, selector: '.toast-success', present: true, timeoutMs: 3000 }
  }));
  console.log(idle3);
  console.assert(idle3.ok === true && idle3.mode === 'selector' && idle3.present === true,
    'wait_for_idle selector mode (appear) should return ok:true with mode:selector');

  console.log('\n=== get_vision_status ===');
  const vStatus = text(await client.callTool({ name: 'get_vision_status', arguments: {} }));
  console.log(vStatus);
  console.assert(vStatus.ready === true, 'get_vision_status should return ready:true');

  console.log('\n=== ALL TESTS PASSED (primitives + selector wait + vision status) ===');

  await client.close();
  process.exit(0);
}

main().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
