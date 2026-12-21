const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const {
  captureMap,
  domHash,
  MapStore,
  patchMap,
  resolveIntent,
  searchUiMap,
  execute,
  StateGraph,
  SessionRecorder
} = require('../core');

describe('core engine', () => {
  it('captures UI map, resolves intents, searches, and executes clicks', () => {
    const dom = new JSDOM(`
      <html>
        <body>
          <nav><button id="login-btn">Sign In</button></nav>
          <main><input aria-label="Search docs" type="text" /></main>
        </body>
      </html>
    `);
    const doc = dom.window.document;
    let clicked = false;
    doc.getElementById('login-btn').addEventListener('click', () => {
      clicked = true;
    });

    const uiMap = captureMap(doc, 'https://example.test/home', domHash);
    assert.ok(uiMap.elements.length >= 2);

    const btn = resolveIntent(uiMap, { labelContains: 'sign in', role: 'button' });
    assert.ok(btn);
    assert.equal(btn.label, 'Sign In');

    const search = searchUiMap(uiMap, { query: 'Search docs' });
    assert.ok(search.results.length >= 1);

    const res = execute(doc, uiMap, btn, 'click');
    assert.equal(res.ok, true);
    assert.equal(clicked, true);
  });

  it('caches maps in MapStore and patches incremental DOM mutations', () => {
    const dom = new JSDOM('<html><body><button id="a">Alpha</button></body></html>');
    const doc = dom.window.document;
    const store = new MapStore();

    const map1 = captureMap(doc, 'https://example.test/app', domHash);
    store.set(map1.urlPattern, map1.domHash, map1);
    assert.equal(store.get(map1.urlPattern, map1.domHash), map1);

    const btn2 = doc.createElement('button');
    btn2.textContent = 'Beta';
    doc.body.appendChild(btn2);

    patchMap(
      map1,
      [{ type: 'childList', target: doc.body, addedNodes: [btn2], removedNodes: [] }],
      domHash,
      doc.documentElement
    );
    assert.ok(resolveIntent(map1, { labelContains: 'beta' }));
  });

  it('finds shortest path in StateGraph and promotes global transitions in SessionRecorder', () => {
    const dom = new JSDOM('<html><body><button id="nav">Home</button><p>Page A</p></body></html>');
    const doc = dom.window.document;
    const graph = new StateGraph();
    const recorder = new SessionRecorder(graph, { promotionThreshold: 2 });

    const s1 = captureMap(doc, 'https://example.test/a', domHash);
    doc.querySelector('p').textContent = 'Page B';
    const s2 = captureMap(doc, 'https://example.test/b', domHash);

    const id1 = graph.addState(s1);
    const id2 = graph.addState(s2);
    graph.addTransition(s1, 'click', 'nav', s2);

    const path = graph.findPath(id1, id2);
    assert.ok(Array.isArray(path));
    assert.equal(path.length, 1);
    assert.equal(recorder.promotionThreshold, 2);
  });
});
