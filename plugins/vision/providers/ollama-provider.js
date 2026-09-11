/**
 * plugins/vision/providers/ollama-provider.js
 *
 * Local Vision Language Model provider powered by Ollama.
 * Enables zero-cloud, 100% offline, privacy-first vision grounding when
 * local hardware (GPU or fast CPU) is available.
 *
 * Default model: qwen3-vl:2b
 */

const { VisionProvider } = require('./base');

class OllamaVisionProvider extends VisionProvider {
  constructor({
    host = process.env.LOCAL_VISION_HOST || 'http://127.0.0.1:11434',
    model = process.env.LOCAL_VISION_MODEL || 'qwen3-vl:2b',
    debug = false
  } = {}) {
    super('ollama');
    this.host = host.replace(/\/$/, '');
    this.model = model;
    this.debug = debug;
    this._verified = null;
  }

  async isAvailable() {
    if (this._verified !== null) return this._verified;
    try {
      const res = await fetch(`${this.host}/api/tags`, {
        signal: AbortSignal.timeout ? AbortSignal.timeout(1500) : undefined
      });
      if (!res.ok) {
        this._verified = false;
        return false;
      }
      const data = await res.json();
      const models = (data.models || []).map((m) => m.name);
      const isModelAvailable = models.some(
        (name) => name === this.model || name.startsWith(`${this.model}:`)
      );
      this._verified = isModelAvailable;
      return isModelAvailable;
    } catch {
      this._verified = false;
      return false;
    }
  }

  async classify(crop, intent) {
    if (!crop.imageBase64) return null;

    const query = intent.labelContains || intent.role || 'interactive button or link';
    const systemPrompt = `You are a precise UI visual grounding model.
Given an image crop and an element description, detect the requested element.
Return ONLY valid JSON with this exact schema:
{
  "label": "<detected label>",
  "box": [ymin, xmin, ymax, xmax]
}
Where coordinates are normalized integers between 0 and 1000.
If the element is not found, return:
{
  "label": null,
  "box": null
}`;

    const prompt = `Locate the UI element: "${query}". Return only the JSON object.`;

    try {
      const res = await fetch(`${this.host}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          messages: [
            {
              role: 'system',
              content: systemPrompt
            },
            {
              role: 'user',
              content: prompt,
              images: [crop.imageBase64]
            }
          ],
          stream: false,
          options: {
            temperature: 0.1,
            num_predict: 1024
          }
        })
      });

      if (!res.ok) {
        if (this.debug) console.warn(`[OllamaVisionProvider] HTTP error: ${res.status}`);
        return null;
      }

      const data = await res.json();
      let rawText = data?.message?.content || '';

      if (this.debug) {
        console.log(`[OllamaVisionProvider] raw response:`, rawText);
      }

      const jsonMatch = rawText.match(/\{[\s\S]*?\}/);
      if (!jsonMatch) return null;

      const parsed = JSON.parse(jsonMatch[0]);
      const box = parsed.box || parsed.box_2d;
      if (!box || !Array.isArray(box) || box.length !== 4) {
        return null;
      }

      // Qwen normalized coordinates: [ymin, xmin, ymax, xmax] in 0..1000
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
    } catch (err) {
      if (this.debug) console.error(`[OllamaVisionProvider] classify error:`, err);
      return null;
    }
  }

  getStatus() {
    return {
      provider: 'ollama',
      ready: this._verified === true,
      model: this.model,
      host: this.host,
      offline: true,
      localGPU: true
    };
  }
}

module.exports = { OllamaVisionProvider };
