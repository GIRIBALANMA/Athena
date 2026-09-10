const { JSDOM } = require('jsdom');
const { captureMap } = require('./core/capture');
const { domHash } = require('./core/hash');
const { MapStore } = require('./core/store');
const { patchMap } = require('./core/watcher');
const { resolveIntent, execute } = require('./core/planner');

const HTML = `
<!doctype html>
<html>
<body>
  <div class="form">
    <input type="text" placeholder="Email" />
    <input type="password" placeholder="Password" />
    <button id="login-btn">Log In</button>
  </div>
</body>
</html>`;

function main() {
  console.log('=== STEP 1: Capture Phase (page load) ===');
  const dom = new JSDOM(HTML, { runScripts: 'outside-only' });
  const { document } = dom.window;
  let clicked = false;
  document.getElementById('login-btn').addEventListener('click', () => {
    clicked = true;
  });

  const store = new MapStore();
  const urlPattern = 'https://example.com/login';

  let t0 = Date.now();
  const uiMap = captureMap(document, urlPattern, domHash);
  console.log(`Captured ${uiMap.elements.length} elements in ${Date.now() - t0}ms`);
  console.log('Elements:', uiMap.elements.map((e) => `${e.role}:"${e.label}"`).join(', '));
  console.log('domHash:', uiMap.domHash);
  store.set(urlPattern, uiMap.domHash, uiMap);

  console.log('\n=== STEP 2: Cache Check (same page, no structural change) ===');
  t0 = Date.now();
  const rehash = domHash(document.documentElement);
  const cached = store.get(urlPattern, rehash);
  console.log(cached ? `CACHE HIT (${Date.now() - t0}ms, skipped full re-capture)` : 'CACHE MISS');

  console.log('\n=== STEP 3: Live DOM mutation + incremental patch ===');
  const newBtn = document.createElement('button');
  newBtn.setAttribute('aria-label', 'Forgot Password');
  document.querySelector('.form').appendChild(newBtn);

  // Simulate what a MutationObserver callback would receive: a minimal
  // record describing the single added node (jsdom's MutationObserver
  // works too, but this keeps the demo deterministic and dependency-light).
  const fakeMutationRecord = [
    { type: 'childList', addedNodes: [newBtn], removedNodes: [] }
  ];
  t0 = Date.now();
  const { touched } = patchMap(uiMap, fakeMutationRecord, domHash, document.documentElement);
  console.log(`Patched ${touched} element(s) in ${Date.now() - t0}ms (no full re-walk)`);
  console.log('Elements now:', uiMap.elements.map((e) => `${e.role}:"${e.label}"`).join(', '));
  console.log('New domHash (structural change -> cache key changes):', uiMap.domHash);
  store.set(urlPattern, uiMap.domHash, uiMap);
  console.log('Store size after patch:', store.size());

  console.log('\n=== STEP 4: Planner resolves intent directly from the map (no exploration) ===');
  t0 = Date.now();
  const target = resolveIntent(uiMap, { role: 'button', labelContains: 'Log In' });
  const resolveTime = Date.now() - t0;
  console.log(`Resolved "${target && target.label}" in ${resolveTime}ms via map lookup`);

  const result = execute(document, uiMap, target, 'click');
  console.log('Execution result:', result);
  console.log('Click handler fired:', clicked);

  console.log('\n=== SUMMARY ===');
  console.log('- No screenshot taken, no vision model called.');
  console.log('- Element resolved and clicked purely from precomputed map + live DOM patch.');
  console.log('- Structural mutation was patched incrementally, not by re-walking the whole page.');
}

main();
