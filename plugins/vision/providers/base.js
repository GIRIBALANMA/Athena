/**
 * plugins/vision/providers/base.js
 *
 * Base interface contract for Athena Vision Providers.
 * Any pluggable vision backend (Ollama, Gemini, Cloud, Mock, Custom)
 * implements this contract.
 */

class VisionProvider {
  constructor(name = 'base') {
    this.name = name;
  }

  /**
   * Returns whether this provider is currently available on the host system.
   * E.g. checks if GPU/daemon/API key is present.
   * @returns {Promise<boolean>}
   */
  async isAvailable() {
    return false;
  }

  /**
   * Classifies an opaque surface crop against a natural language intent.
   * @param {{ imageBase64?: string, region: { x: number, y: number, w: number, h: number } }} crop
   * @param {{ labelContains?: string, role?: string, semanticKey?: string }} intent
   * @returns {Promise<{ label: string, x: number, y: number, w: number, h: number } | null>}
   */
  async classify(crop, intent) {
    throw new Error(`classify() not implemented in ${this.constructor.name}`);
  }

  /**
   * Diagnostic status report for the provider.
   * @returns {object}
   */
  getStatus() {
    return {
      provider: this.name,
      ready: false
    };
  }
}

module.exports = { VisionProvider };
