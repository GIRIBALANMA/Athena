/**
 * core/vision/local-classifier.js
 *
 * Local lightweight vision classifier factory using an offline Ollama daemon.
 * Defaults to qwen3-vl:2b (1.9 GB), engineered for 4 GB VRAM laptop GPUs.
 */

/**
 * Factory that returns a local offline visionClassifier, or null if the
 * local daemon is unreachable or the requested model is not downloaded.
 *
 * @param {object} [options]
 * @param {string} [options.host] - Ollama host (default: process.env.LOCAL_VISION_HOST || 'http://127.0.0.1:11434')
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
      return null;
    }
  } catch {
    return null;
  }

  return async function localVisionClassifier(crop, intent) {
    if (!crop.imageBase64) {
      return null;
    }

    const label = intent.labelContains || intent.label || 'interactive element';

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
  createLocalVisionClassifier
};
