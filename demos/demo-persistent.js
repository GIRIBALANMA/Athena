const { JSDOM } = require('jsdom');
const { captureMap, semanticKey, domHash, StateGraph, resolveIntent } = require('..');

// Same "Home" nav button on three pages, but nested at DIFFERENT depths/
// positions each time -- simulating how a real site's shared nav often
// isn't in an identical DOM position on every page.
const LOGIN_HTML = `<!doctype html><html><body>
  <nav><button id="nav-home">Home</button></nav>
  <div class="form"><input type="text" placeholder="Email" /><button id="login-btn">Log In</button></div>
</body></html>`;

const DASHBOARD_HTML = `<!doctype html><html><body>
  <div class="layout"><header><div class="topbar"><button id="nav-home">Home</button></div></header>
  <main><h1>Dashboard</h1></main></div>
</body></html>`;

const SETTINGS_HTML = `<!doctype html><html><body>
  <div class="page"><aside><nav><ul><li><button id="nav-home">Home</button></li></ul></nav></aside>
  <section><h1>Settings</h1></section></div>
</body></html>`;

const HOME_HTML = `<!doctype html><html><body>
  <nav><button id="nav-home">Home</button></nav>
  <div class="welcome"><h1>Welcome</h1></div>
</body></html>`;

function capture(html, urlPattern) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  return { document: dom.window.document, uiMap: captureMap(dom.window.document, urlPattern, domHash) };
}

function main() {
  console.log('=== STEP 1: capture the same "Home" button on 3 differently-structured pages ===');
  const login = capture(LOGIN_HTML, 'https://example.com/login');
  const dashboard = capture(DASHBOARD_HTML, 'https://example.com/dashboard');
  const settings = capture(SETTINGS_HTML, 'https://example.com/settings');
  const home = capture(HOME_HTML, 'https://example.com/home');

  const homeOnLogin = login.uiMap.elements.find((e) => e.label === 'Home');
  const homeOnDashboard = dashboard.uiMap.elements.find((e) => e.label === 'Home');
  const homeOnSettings = settings.uiMap.elements.find((e) => e.label === 'Home');

  console.log('domPath on login:    ', homeOnLogin.domPath);
  console.log('domPath on dashboard:', homeOnDashboard.domPath);
  console.log('domPath on settings: ', homeOnSettings.domPath);
  console.log('(all different -- different nesting depth on each page)\n');

  console.log('positional id on login:    ', homeOnLogin.id);
  console.log('positional id on dashboard:', homeOnDashboard.id);
  console.log('positional id on settings: ', homeOnSettings.id);
  console.log('(different too -- id is derived from domPath)\n');

  console.log('semanticKey on login:    ', homeOnLogin.semanticKey);
  console.log('semanticKey on dashboard:', homeOnDashboard.semanticKey);
  console.log('semanticKey on settings: ', homeOnSettings.semanticKey);
  console.log(
    'SAME across all 3 pages:',
    homeOnLogin.semanticKey === homeOnDashboard.semanticKey &&
      homeOnDashboard.semanticKey === homeOnSettings.semanticKey
  );

  // -------------------------------------------------------------------------
  // STEP 2: planner resolves by semanticKey, using THIS page's coordinates
  // -------------------------------------------------------------------------
  console.log('\n=== STEP 2: planner resolves by semanticKey, using THIS page\'s coordinates ===');
  const resolvedOnSettings = resolveIntent(settings.uiMap, { semanticKey: homeOnLogin.semanticKey });
  console.log('Resolved on settings page:', resolvedOnSettings);
  console.log('Box comes from the settings page capture, not a stale position from login.');

  // -------------------------------------------------------------------------
  // STEP 3: register ONE global transition instead of one per page
  // -------------------------------------------------------------------------
  console.log('\n=== STEP 3: register ONE global transition instead of one per page ===');
  const graph = new StateGraph();
  graph.addState(login.uiMap);
  graph.addState(dashboard.uiMap);
  graph.addState(settings.uiMap);
  const { toId: homeStateId } = graph.addGlobalTransition(homeOnLogin.semanticKey, 'click', home.uiMap);
  console.log('Graph size:', graph.size());

  // -------------------------------------------------------------------------
  // STEP 4: find path FROM SETTINGS to home -- no settings-specific edge was ever added ===
  // -------------------------------------------------------------------------
  const settingsId = graph.stateId(settings.uiMap.urlPattern, settings.uiMap.domHash);
  const path = graph.findPath(settingsId, homeStateId);
  console.log('Path from settings to home:', JSON.stringify(path));
  console.log('(this worked purely because settings page contains an element matching the global semanticKey)');

  // -------------------------------------------------------------------------
  console.log('\n=== SUMMARY ===');
  console.log('- Position-based id/domPath correctly differ per page (they should -- position IS different).');
  console.log('- semanticKey correctly stays constant, so the planner recognizes "same button" across pages.');
  console.log('- One addGlobalTransition() covers every page containing that element, instead of N per-page edges.');
}

main();
