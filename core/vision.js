/**
 * Vision fallback: used ONLY when the DOM/AX tree gives us nothing for a
 * region -- typically a <canvas> or WebGL surface where controls are drawn
 * as pixels, not real elements. Crucially this is scoped to just the
 * canvas's bounding box, not a full-page screenshot, to keep it cheap.
 *
 * visionClassifier is injected so this stays swappable:
 *  - In production (GOOGLE_API_KEY set): createGeminiVisionClassifier()
 *    returns a real Gemini-powered classifier.
 *  - In tests/demos: pass your own mockVisionClassifier.
 *  - createGeminiVisionClassifier() returns null if no key is set,
 *    so callers can: const classify = await createGeminiVisionClassifier() ?? mockClassifier;
 */

/**
 * Finds canvas/WebGL nodes in the DOM -- these have no meaningful AX tree
 * content, so captureMap() intentionally skips them, and the planner should
 * treat them as vision-fallback candidates instead.
 */
function findOpaqueSurfaces(document) {
  const canvases = Array.from(document.querySelectorAll('canvas'));
  return canvases.map((node) => ({
    domPath: pathOf(node),
    tag: 'canvas',
    // real box model would come from CDP DOM.getBoxModel; jsdom has no
    // layout engine so this is a placeholder like the rest of the demo
    box: { x: 0, y: 0, w: node.width || 300, h: node.height || 150 }
  }));
}

function pathOf(node) {
  const parts = [];
  let cur = node;
  while (cur && cur.nodeType === 1) {
    let part = cur.tagName.toLowerCase();
    if (cur.id) part += `#${cur.id}`;
    parts.unshift(part);
    cur = cur.parentElement;
  }
  return parts.join('>');
}

/**
 * Runs the fallback: crops to the surface's box, calls the classifier,
 * returns a UIElement-shaped result so it can merge into the same planner
 * flow as normal DOM-sourced elements.
 */
async function resolveViaVision(surface, intent, visionClassifier) {
  const crop = { region: surface.box, note: 'cropped to canvas only, not full page' };
  const result = await visionClassifier(crop, intent);
  if (!result) return null;
  return {
    id: 'vision_' + Buffer.from(surface.domPath).toString('hex').slice(0, 8),
    role: 'canvas-region',
    label: result.label || intent.labelContains || null,
    box: {
      x: surface.box.x + result.x,
      y: surface.box.y + result.y,
      w: result.w || 20,
      h: result.h || 20
    },
    visible: true,
    interactable: true,
    source: 'vision-fallback',
    domPath: surface.domPath
  };
}

// ─── Real Gemini Vision Classifier ──────────────────────────────────────────

/**
 * Factory that returns a real Gemini-powered visionClassifier, or null if no
 * API key is configured (so the caller can fall back to a mock).
 *
 * Usage:
 *   const classify = await createGeminiVisionClassifier() ?? myMockClassifier;
 *   const element  = await resolveViaVision(surface, intent, classify);
 *
 * The classifier expects `crop.imageBase64` to contain a base64-encoded PNG/JPEG
 * of the canvas region. In a real extension environment this comes from a CDP
 * Page.captureScreenshot call cropped to `surface.box`. In jsdom/tests there
 * is no pixel data, so the mock path is used automatically.
 *
 * Gemini model: gemini-2.0-flash (fast, vision-capable, cheap per-token).
 *
 * @returns {Function|null} async (crop, intent) => { label, x, y, w, h } | null
 */
async function createGeminiVisionClassifier() {
  const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  return async function geminiVisionClassifier(crop, intent) {
    if (!crop.imageBase64) {
      // No pixel data available (jsdom / test environment). Signal clearly
      // so the caller knows to switch to the mock rather than silently failing.
      return null;
    }

    const label = intent.labelContains || intent.label || 'interactive element';

    const prompt =
      `You are a precise UI element detector. ` +
      `In this image (a cropped region of a browser canvas), find the UI element ` +
      `whose label or visual text most closely matches: "${label}". ` +
      `Reply ONLY with a JSON object in this exact format — no markdown, no explanation:\n` +
      `{"label":"<text>","x":<number>,"y":<number>,"w":<number>,"h":<number>}\n` +
      `All coordinates are pixels relative to the top-left of this image. ` +
      `If you cannot find any matching element, reply with exactly: null`;

    let response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: crop.imageMimeType || 'image/png',
                    data: crop.imageBase64
                  }
                }
              ]
            }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 128,
              responseMimeType: 'application/json'
            }
          })
        }
      );
    } catch (networkErr) {
      console.warn('[vision] Gemini API network error:', networkErr.message);
      return null;
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => '(unreadable)');
      console.warn(`[vision] Gemini API returned HTTP ${response.status}: ${errText}`);
      return null;
    }

    let json;
    try {
      json = await response.json();
    } catch {
      console.warn('[vision] Gemini API returned non-JSON response');
      return null;
    }

    // Extract the text from the first candidate
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text || text === 'null') return null;

    try {
      const parsed = JSON.parse(text);
      // Validate required numeric fields
      if (
        typeof parsed.x === 'number' &&
        typeof parsed.y === 'number' &&
        typeof parsed.w === 'number' &&
        typeof parsed.h === 'number'
      ) {
        return {
          label: parsed.label || label,
          x: parsed.x,
          y: parsed.y,
          w: parsed.w,
          h: parsed.h
        };
      }
      console.warn('[vision] Gemini returned malformed coordinates:', parsed);
      return null;
    } catch {
      console.warn('[vision] Gemini returned non-parseable JSON:', text);
      return null;
    }
  };
}

// ─── Local Lightweight Vision Classifier (Offline / On-Device) ──────────────

/**
 * Factory that returns a 100% local, offline visionClassifier powered by a
 * lightweight vision model that sits safely on the user's system.
 *
 * Runs locally against Ollama or any compatible local HTTP endpoint.
 * Zero external cloud calls. Zero API keys.
 *
 * Recommended lightweight models:
 *   - 'moondream' (~829 MB) - default, very fast on CPU or small GPU (~1.2GB VRAM)
 *   - 'qwen2.5-vl:3b' (~1.9 GB) - compact high-precision spatial detection
 *
 * Usage:
 *   const classify = await createLocalVisionClassifier() ?? mockClassifier;
 *   const element  = await resolveViaVision(surface, intent, classify);
 *
 * @param {Object} [options]
 * @param {string} [options.host] - Local server URL (default: process.env.LOCAL_VISION_HOST || 'http://127.0.0.1:11434')
 * @param {string} [options.model] - Local model name (default: process.env.LOCAL_VISION_MODEL || 'qwen3-vl:2b')
 * @returns {Promise<Function|null>} async (crop, intent) => { label, x, y, w, h } | null
 */
async function createLocalVisionClassifier(options = {}) {
  const host = (options.host || process.env.LOCAL_VISION_HOST || 'http://127.0.0.1:11434').replace(/\/$/, '');
  const model = options.model || process.env.LOCAL_VISION_MODEL || 'qwen3-vl:2b';

  // Check if local daemon is reachable and the model exists locally
  try {
    const res = await fetch(`${host}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(1500)
    });
    if (!res.ok) return null;
    const data = await res.json();
    const modelExists = data.models?.some(
      (m) => m.name === model || m.name.startsWith(`${model}:`)
    );
    if (!modelExists) {
      // Daemon running, but this specific model is not downloaded yet
      return null;
    }
  } catch {
    // Daemon not running or unreachable
    return null;
  }

  return async function localVisionClassifier(crop, intent) {
    if (!crop.imageBase64) {
      // No pixel data in test/jsdom environment; signal to use mock
      return null;
    }

    const label = intent.labelContains || intent.label || 'interactive element';

    const prompt =
      `You are a precise UI element detector. ` +
      `In this image crop, locate the UI element or button labeled "${label}". ` +
      `Reply ONLY with a JSON object in this format: ` +
      `{"label":"${label}","x":<number>,"y":<number>,"w":<number>,"h":<number>}. ` +
      `All coordinates are pixels relative to top-left of this image. If not found, reply: null`;

    try {
      const response = await fetch(`${host}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content: 'You are a UI grounding engine. Be concise. Output JSON: {"label": "' + label + '", "box": [ymin, xmin, ymax, xmax]} or {"label": "' + label + '", "x": <number>, "y": <number>, "w": <number>, "h": <number>}.'
            },
            {
              role: 'user',
              content: `Locate the UI element or button labeled "${label}" in this image.`,
              images: [crop.imageBase64]
            }
          ],
          stream: false,
          options: {
            temperature: 0.1,
            num_predict: 1024
          }
        }),
        signal: AbortSignal.timeout(25000)
      });

      if (!response.ok) return null;
      const json = await response.json();
      const rawText = json?.message?.content?.trim() || json?.response?.trim();
      if (!rawText || rawText === 'null') return null;

      // Extract JSON if wrapped in markdown code blocks or text
      const match = rawText.match(/\{[\s\S]*\}/);
      if (!match) return null;

      const parsed = JSON.parse(match[0]);

      // Handle standard { x, y, w, h } format
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return {
          label: parsed.label || label,
          x: Math.round(parsed.x),
          y: Math.round(parsed.y),
          w: Math.round(parsed.w || 20),
          h: Math.round(parsed.h || 20)
        };
      }

      // Handle Qwen-VL bounding box [ymin, xmin, ymax, xmax] format
      if (Array.isArray(parsed.box) && parsed.box.length === 4) {
        const [ymin, xmin, ymax, xmax] = parsed.box;
        const regionW = crop.region?.w || 1000;
        const regionH = crop.region?.h || 1000;

        // If coordinates are normalized to 1000
        const isNormalized1000 = xmax <= 1000 && ymax <= 1000 && (regionW > 1000 || regionH > 1000);
        const x = isNormalized1000 ? (xmin / 1000) * regionW : xmin;
        const y = isNormalized1000 ? (ymin / 1000) * regionH : ymin;
        const w = isNormalized1000 ? ((xmax - xmin) / 1000) * regionW : (xmax - xmin);
        const h = isNormalized1000 ? ((ymax - ymin) / 1000) * regionH : (ymax - ymin);

        return {
          label: parsed.label || label,
          x: Math.round(x),
          y: Math.round(y),
          w: Math.round(Math.max(w, 10)),
          h: Math.round(Math.max(h, 10))
        };
      }

      return null;
    } catch {
      return null;
    }
  };
}

module.exports = {
  findOpaqueSurfaces,
  resolveViaVision,
  createLocalVisionClassifier,
  createGeminiVisionClassifier
};

