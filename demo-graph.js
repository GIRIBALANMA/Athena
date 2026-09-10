const { JSDOM } = require('jsdom');
const { captureMap } = require('./core/capture');
const { domHash } = require('./core/hash');
const { StateGraph } = require('./core/graph');
const { execute } = require('./core/planner');

const LOGIN_HTML = `
<!doctype html>
<html><body>
  <div class="form">
    <input type="text" placeholder="Email" />
    <input type="password" placeholder="Password" />
    <button id="login-btn">Log In</button>
  </div>
</body></html>`;

const DASHBOARD_HTML = `
<!doctype html>
<html><body>
  <div class="dash">
    <h1>Dashboard</h1>
    <button id="logout-btn">Log Out</button>
  </div>
</body></html>`;

function main() {
  console.log('=== SCRIPTED CRAWL: capture login state ===');
  const dom = new JSDOM(LOGIN_HTML, { runScripts: 'outside-only' });
  const { document } = dom.window;

  // Wire the real transition: clicking Log In swaps in the dashboard markup
  // (simulating an SPA route change / server navigation).
  document.getElementById('login-btn').addEventListener('click', () => {
    document.body.innerHTML = DASHBOARD_HTML.match(/<body>([\s\S]*)<\/body>/)[1];
  });

  const loginMap = captureMap(document, 'https://example.com/login', domHash);
  console.log('Login state elements:', loginMap.elements.map((e) => e.label).join(', '));

  console.log('\n=== SCRIPTED CRAWL: perform the transition, capture dashboard state ===');
  const loginBtn = loginMap.elements.find((e) => e.label === 'Log In');
  execute(document, loginMap, loginBtn, 'click');
  const dashboardMap = captureMap(document, 'https://example.com/dashboard', domHash);
  console.log('Dashboard state elements:', dashboardMap.elements.map((e) => e.label).join(', '));

  console.log('\n=== BUILD GRAPH: record the observed transition ===');
  const graph = new StateGraph();
  const { fromId, toId } = graph.addTransition(loginMap, 'click', loginBtn.id, dashboardMap);
  console.log('Graph size:', graph.size());
  console.log('fromId:', fromId);
  console.log('toId:  ', toId);

  console.log('\n=== TRAVERSE: find path from login state to dashboard state ===');
  const path = graph.findPath(fromId, toId);
  console.log('Path found:', JSON.stringify(path));

  console.log('\n=== RE-RUN THE FLOW USING ONLY THE GRAPH (fresh page load, no exploration) ===');
  const dom2 = new JSDOM(LOGIN_HTML, { runScripts: 'outside-only' });
  const document2 = dom2.window.document;
  document2.getElementById('login-btn').addEventListener('click', () => {
    document2.body.innerHTML = DASHBOARD_HTML.match(/<body>([\s\S]*)<\/body>/)[1];
  });
  const freshLoginMap = captureMap(document2, 'https://example.com/login', domHash);
  const freshFromId = graph.stateId(freshLoginMap.urlPattern, freshLoginMap.domHash);
  console.log('Fresh page state matches known graph node:', freshFromId === fromId);

  for (const step of path) {
    const state = graph.getState(freshFromId);
    const el = state.uiMap.elements.find((e) => e.id === step.elementId);
    const result = execute(document2, state.uiMap, el, 'click');
    console.log(`Executed ${step.action} on "${el.label}" ->`, result.ok ? 'ok' : result.reason);
  }
  const finalHash = domHash(document2.documentElement);
  console.log('Resulting state matches expected dashboard state:', finalHash === dashboardMap.domHash);

  console.log('\n=== SUMMARY ===');
  console.log('- Login -> Dashboard flow traversed via known graph edges, zero live exploration.');
  console.log('- Unknown states (no edge found) would fall back to a fresh captureMap() call.');
}

main();
