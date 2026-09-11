/**
 * plugins/vision/providers/gemini-provider.js
 *
 * Cloud Multimodal API Vision Provider powered by Google Gemini.
 * Perfect for machines with NO local GPU who still want vision capabilities
 * on non-DOM canvas/WebGL surfaces without downloading local model weights.
 */

const { VisionProvider } = require('./base');

class GeminiVisionProvider extends VisionProvider {
  constructor({
    apiKey = process.env.GEMINI_API_KEY,
    model = process.env.GEMINI_VISION_MODEL || 'gemini-2.5-flash'
  } = {}) {
    super('gemini');
    this.apiKey = apiKey;
    this.model = model;
  }

  async isAvailable() {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  async classify(crop, intent) {
    if (!this.apiKey) {
      throw new Error('GeminiVisionProvider: GEMINI_API_KEY environment variable is not set.');
    }
    if (!crop.imageBase64) return null;

    const query = intent.labelContains || intent.role || 'element';
    const prompt = `You are a UI visual grounding model. Locate the element matching "${query}".
Return ONLY a JSON object: {"label": "${query}", "box_2d": [ymin, xmin, ymax, xmax]} with normalized coordinates 0-1000.
If not found, return {"label": null, "box_2d": null}.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    const payload = {
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: 'image/png',
                data: crop.imageBase64.replace(/^data:image\/\w+;base64,/, '')
              }
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.1,
        response_mime_type: 'application/json'
      }
    };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) return null;

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return null;

      const parsed = JSON.parse(rawText);
      const box = parsed.box_2d || parsed.box;
      if (!box || !Array.isArray(box) || box.length !== 4) return null;

      const [ymin, xmin, ymax, xmax] = box;
      const rw = crop.region.w || 100;
      const rh = crop.region.h || 100;

      const localX = Math.round((xmin / 1000) * rw);
      const localY = Math.round((ymin / 1000) * rh);
      const localW = Math.max(1, Math.round(((xmax - xmin) / 1000) * rw));
      const localH = Math.max(1, Math.round(((ymax - ymin) / 1000) * rh));

      return {
        label: parsed.label || query,
        x: localX,
        y: localY,
        w: localW,
        h: localH
      };
    } catch {
      return null;
    }
  }

  getStatus() {
    return {
      provider: 'gemini',
      ready: Boolean(this.apiKey),
      model: this.model,
      offline: false,
      cloudAPI: true,
      gpuRequired: false
    };
  }
}

module.exports = { GeminiVisionProvider };
