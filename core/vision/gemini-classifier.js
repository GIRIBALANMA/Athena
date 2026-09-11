/**
 * core/vision/gemini-classifier.js
 *
 * Cloud Gemini vision classifier using the Google GenAI Interactions / REST API.
 */

/**
 * Factory that returns a real Gemini-powered visionClassifier, or null if no
 * API key is configured (so the caller can fall back to a mock or local model).
 *
 * @param {object} [options]
 * @param {string} [options.apiKey] - Google AI Studio API key (default: process.env.GEMINI_API_KEY)
 * @param {string} [options.model]  - Gemini model name (default: 'gemini-2.0-flash')
 * @returns {Promise<Function|null>} async (crop, intent) => { label, x, y, w, h } | null
 */
async function createGeminiVisionClassifier(options = {}) {
  const apiKey = options.apiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = options.model || 'gemini-2.0-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  return async function geminiVisionClassifier(crop, intent) {
    if (!crop.imageBase64) {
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
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: 'image/png',
                    data: crop.imageBase64
                  }
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json'
          }
        }),
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) return null;
      const json = await response.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!rawText || rawText === 'null') return null;

      const parsed = JSON.parse(rawText);
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return {
          label: parsed.label || label,
          x: Math.round(parsed.x),
          y: Math.round(parsed.y),
          w: Math.round(parsed.w || 20),
          h: Math.round(parsed.h || 20)
        };
      }
      return null;
    } catch {
      return null;
    }
  };
}

module.exports = {
  createGeminiVisionClassifier
};
