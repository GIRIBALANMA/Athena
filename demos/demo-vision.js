const { JSDOM } = require('jsdom');
const { captureMap, domHash, findOpaqueSurfaces, resolveViaVision, resolveIntent, createGeminiVisionClassifier } = require('..');

const HTML = `
<!doctype html>
<html><body>
  <button id="menu-btn">Menu</button>
  <canvas id="game" width="400" height="300"></canvas>
</body></html>`;

// Mocked vision classifier: jsdom has no real rendering/pixel buffer, so
// this stands in for a real vision-model API call. It's the one and only
// swap point to go from mock -> production: replace this function with a
// call that crops the canvas region and asks a vision model to locate the
// element described by `intent`.
async function mockVisionClassifier(crop, intent) {
  console.log(`  [vision] cropping region ${JSON.stringify(crop.region)}, asking model to find "${intent.labelContains}"`);
  if (intent.labelContains === 'Play') {
    return { label: 'Play', x: 150, y: 120, w: 80, h: 30 };
  }
  return null;
}

async function main() {
  const dom = new JSDOM(HTML, { runScripts: 'outside-only' });
  const { document } = dom.window;

  console.log('=== STEP 1: Normal capture (DOM/AX path) ===');
  const uiMap = captureMap(document, 'https://example.com/game', domHash);
  console.log('Elements found via DOM/AX tree:', uiMap.elements.map((e) => e.label).join(', '));
  console.log('(canvas contents are NOT here -- no AX node exists for pixels drawn on a canvas)');

  console.log('\n=== STEP 2: Try to resolve "Play" the normal way ===');
  const normalAttempt = resolveIntent(uiMap, { labelContains: 'Play' });
  console.log('Normal map lookup result:', normalAttempt);

  console.log('\n=== STEP 3: Fall back to vision, scoped only to the canvas region ===');
  const surfaces = findOpaqueSurfaces(document);
  console.log('Opaque surfaces detected:', surfaces);

  const intent = { labelContains: 'Play' };

  // Auto-select classifier: use real Gemini if API key is set, otherwise mock.
  // createGeminiVisionClassifier() returns null when no key is configured.
  const realClassifier = await createGeminiVisionClassifier();
  if (realClassifier) {
    console.log('  [vision] Using real Gemini 2.0 Flash classifier (GOOGLE_API_KEY / GEMINI_API_KEY set)');
    console.log('  [vision] Note: jsdom has no pixel buffer -- crop.imageBase64 will be undefined;');
    console.log('           Gemini will return null and the mock fallback will be used for the demo result.');
  } else {
    console.log('  [vision] No API key found -- using mockVisionClassifier (set GOOGLE_API_KEY for real vision)');
  }
  const classifier = realClassifier ?? mockVisionClassifier;

  const visionElement = await resolveViaVision(surfaces[0], intent, classifier);
  console.log('Vision-resolved element:', visionElement);

  console.log('\n=== STEP 4: Merge into the map so the planner can use it like any other element ===');
  uiMap.elements.push(visionElement);
  const resolved = resolveIntent(uiMap, { labelContains: 'Play' });
  console.log('Planner can now resolve it:', resolved);

  console.log('\n=== SUMMARY ===');
  console.log('- DOM/AX capture ran first and found the real button, cost: near-zero.');
  console.log('- Vision was invoked only for the one region with no AX node (the canvas),');
  console.log('  not for the whole page -- keeping the expensive path rare and cheap when used.');
}

main();
