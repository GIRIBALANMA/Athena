const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const {
  createVisionPlugin,
  NullVisionProvider,
  CustomVisionProvider,
  findOpaqueSurfaces,
  resolveViaVision
} = require('../plugins/vision');

describe('plugins/vision', () => {
  it('creates NullVisionProvider when provider is null', async () => {
    const provider = await createVisionPlugin({ provider: 'null' });
    assert.ok(provider instanceof NullVisionProvider);
    assert.equal(provider.getStatus().provider, 'null');
    assert.equal(provider.getStatus().mode, 'pure-dom-ax');
    assert.equal(await provider.classify({}, { labelContains: 'Play' }), null);
  });

  it('supports CustomVisionProvider functions and resolves opaque surfaces', async () => {
    const dom = new JSDOM('<html><body><canvas id="game" width="300" height="200"></canvas></body></html>');
    const doc = dom.window.document;
    const surfaces = findOpaqueSurfaces(doc);
    assert.equal(surfaces.length, 1);

    const custom = new CustomVisionProvider(async (_crop, intent) => ({
      label: intent.labelContains,
      x: 50,
      y: 40,
      w: 80,
      h: 30
    }));

    const resolved = await resolveViaVision(surfaces[0], { labelContains: 'Play' }, custom);
    assert.ok(resolved);
    assert.equal(resolved.label, 'Play');
    assert.equal(resolved.source, 'vision-fallback');
  });
});
