/**
 * plugins/vision/providers/null-provider.js
 *
 * Default No-GPU Vision Provider for Athena.
 *
 * Ensures Athena runs out-of-the-box on literally ANY system (no GPU, no
 * Ollama, no API keys, no network calls, 0 MB VRAM, 0 tokens).
 *
 * When an opaque surface (like an HTML5 <canvas>) is encountered, NullVisionProvider
 * safely returns null and provides a clear hint without throwing or crashing.
 */

const { VisionProvider } = require('./base');

class NullVisionProvider extends VisionProvider {
  constructor() {
    super('null');
  }

  async isAvailable() {
    // Always available as a graceful zero-dependency fallback
    return true;
  }

  async classify(crop, intent) {
    // Pure DOM/AX mode: no vision model is plugged in.
    return null;
  }

  getStatus() {
    return {
      provider: 'null',
      ready: true,
      mode: 'pure-dom-ax',
      gpuRequired: false,
      description: 'Zero GPU / Pure DOM mode. No vision model plugged in.'
    };
  }
}

module.exports = { NullVisionProvider };
