const { JSDOM } = require('jsdom');
const { captureMap } = require('./core/capture');
const { domHash } = require('./core/hash');
const { StateGraph } = require('./core/graph');
const { resolveIntent } = require('./core/planner');
const { SessionRecorder } = require('./core/recorder');

const HOME_BODY = `<nav><button id="nav-home">Home</button></nav><div class="welcome"><h1>Welcome</h1></div>`;

// Three pages, "Home" nested differently on each, each wired to actually
// navigate to the home page when clicked (like a real site's shared nav).
const DASHBOARD_HTML = `<!doctype html><html><body>
  <div class="layout"><header><div class="topbar"><button id="nav-home">Home</button></div></header>
  <main><h1>Dashboard</h1></main></div>
</body></html>`;

const SETTINGS_HTML = `<!doctype html><html><body>
  <div class="page"><aside><nav><ul><li><button id="nav-home">Home</button></li></ul></nav></aside>
  <section><h1>Settings</h1></section></div>
</body></html>`;

const REPORTS_HTML = `<!doctype html><html><body>
  <div class="shell"><div class="sidebar"><div class="nav-group"><button id="nav-home">Home</button></div></div>
  <article><h1>Reports</h1></article></div>
</body></html>`;

function makePage(html, urlPattern) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  const document = dom.window.document;
  document.getElementById('nav-home').addEventListener('click', () => {
    document.body.innerHTML = HOME_BODY;
  });
  return { document, urlPattern };
}

function main() {
  const graph = new StateGraph();
  const recorder = new SessionRecorder(graph, domHash, { promotionThreshold: 2 });

  console.log('=== VISIT 1: Dashboard -> click Home (recorded automatically) ===');
  const dash = makePage(DASHBOARD_HTML, 'https://example.com/dashboard');
  const dashMap = recorder.captureCurrent(dash.document, dash.urlPattern);
  const dashHome = resolveIntent(dashMap, { labelContains: 'Home' });
  const r1 = recorder.recordAction(dash.document, dashMap, dashHome, 'click', 'https://example.com/home');
  console.log('Edge recorded. Promoted so far:', recorder.promoted.size, '| graph:', graph.size());

  console.log('\n=== VISIT 2: Settings -> click Home (recorded automatically) ===');
  const settings = makePage(SETTINGS_HTML, 'https://example.com/settings');
  const settingsMap = recorder.captureCurrent(settings.document, settings.urlPattern);
  const settingsHome = resolveIntent(settingsMap, { labelContains: 'Home' });
  const r2 = recorder.recordAction(settings.document, settingsMap, settingsHome, 'click', 'https://example.com/home');
  console.log('Edge recorded. Promoted so far:', recorder.promoted.size, '| graph:', graph.size());
  console.log('-> 2 distinct source pages have now sent "Home" to the same target: auto-promoted to a global transition.');

  console.log('\n=== VISIT 3: Reports -- a page the recorder has NEVER seen or linked ===');
  const reports = makePage(REPORTS_HTML, 'https://example.com/reports');
  const reportsMap = recorder.captureCurrent(reports.document, reports.urlPattern);
  const reportsId = graph.stateId(reportsMap.urlPattern, reportsMap.domHash);
  const homeId = graph.stateId('https://example.com/home', r1.afterUiMap.domHash);

  console.log('No recordAction() was ever called from Reports.');
  const path = graph.findPath(reportsId, homeId);
  console.log('findPath(reports -> home):', JSON.stringify(path));
  console.log('It still found a path -- purely via the auto-promoted global transition.');

  console.log('\n=== SUMMARY ===');
  console.log('- Every click is captured/recorded automatically, no manual addTransition() calls.');
  console.log('- Seeing the same element lead to the same target from 2+ different pages');
  console.log('  auto-promotes it to a global rule, so page #3 (and beyond) gets the shortcut for free.');
}

main();
