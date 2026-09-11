/**
 * plugins/vision/index.js
 *
 * Pluggable Vision Architecture for Athena.
 *
 * Core Athena runs with 0 GPU, 0 tokens, and 0 external model requirements.
 * This plugin can be plugged in when local GPU (Ollama) or cloud multimodal
 * API (Gemini) is available to ground non-DOM canvas/WebGL elements.
 */

const { VisionProvider } = require('./providers/base');
const { NullVisionProvider } = require('./providers/null-provider');
const { OllamaVisionProvider } = require('./providers/ollama-provider');
const { GeminiVisionProvider } = require('./providers/gemini-provider');
const { CustomVisionProvider } = require('./providers/custom-provider');
const { findOpaqueSurfaces, pathOf } = require('./surfaces');
const { resolveViaVision } = require('./resolver');

/**
 * Factory to create a pluggable vision instance.
 *
 * @param {object} [options]
 * @param {'auto'|'null'|'none'|'ollama'|'gemini'|'custom'|Function} [options.provider='auto']
 * @param {string} [options.model]
 * @param {string} [options.host]
 * @param {string} [options.apiKey]
 * @returns {Promise<VisionProvider>}
 */
async function createVisionPlugin(options = {}) {
  const providerType = (
    options.provider ||
    process.env.ATHENA_VISION_PROVIDER ||
    (process.env.ATHENA_VISION_ENABLED === 'false' ? 'null' : 'auto')
  );

  if (typeof providerType === 'function') {
    return new CustomVisionProvider(providerType);
  }

  const normalized = String(providerType).toLowerCase().trim();

  if (normalized === 'null' || normalized === 'none' || normalized === 'off') {
    return new NullVisionProvider();
  }

  if (normalized === 'ollama' || normalized === 'local') {
    return new OllamaVisionProvider(options);
  }

  if (normalized === 'gemini' || normalized === 'cloud') {
    return new GeminiVisionProvider(options);
  }

  if (normalized === 'auto') {
    // 1. Check local Ollama daemon first
    const local = new OllamaVisionProvider(options);
    if (await local.isAvailable()) {
      return local;
    }

    // 2. Check Gemini Cloud API key second
    const gemini = new GeminiVisionProvider(options);
    if (await gemini.isAvailable()) {
      return gemini;
    }

    // 3. Fall back to Zero-GPU NullVisionProvider cleanly
    return new NullVisionProvider();
  }

  // Fallback to Null
  return new NullVisionProvider();
}

/**
 * Backward compatibility helper for createLocalVisionClassifier.
 * Returns a classifier function if Ollama is available, or null if offline.
 */
async function createLocalVisionClassifier(options = {}) {
  const provider = new OllamaVisionProvider(options);
  const ok = await provider.isAvailable();
  if (!ok) return null;
  return async (crop, intent) => provider.classify(crop, intent);
}

/**
 * Backward compatibility helper for createGeminiVisionClassifier.
 */
function createGeminiVisionClassifier(options = {}) {
  const provider = new GeminiVisionProvider(options);
  return async (crop, intent) => provider.classify(crop, intent);
}

module.exports = {
  // Plugin Factory
  createVisionPlugin,

  // Provider Classes
  VisionProvider,
  NullVisionProvider,
  OllamaVisionProvider,
  GeminiVisionProvider,
  CustomVisionProvider,

  // Surface Detection & Resolution
  findOpaqueSurfaces,
  pathOf,
  resolveViaVision,

  // Backward compatibility shims
  createLocalVisionClassifier,
  createGeminiVisionClassifier
};
