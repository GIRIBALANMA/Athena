/**
 * core/config.js
 *
 * Centralized, zero-dependency configuration loader and validator for Athena.
 * Reads environment variables (and an optional root .env file) and validates
 * ports, URLs, and provider settings at startup.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const VALID_VISION_PROVIDERS = new Set(['auto', 'null', 'none', 'off', 'ollama', 'local', 'gemini', 'cloud']);

/**
 * Parses a .env file into a plain key/value object without mutating process.env.
 */
function parseDotEnv(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

/**
 * Loads .env from project root if present, without overriding existing env vars.
 */
function loadDotEnv(envPath = path.join(ROOT_DIR, '.env'), targetEnv = process.env) {
  if (!fs.existsSync(envPath)) return {};
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    const parsed = parseDotEnv(content);
    for (const [k, v] of Object.entries(parsed)) {
      if (targetEnv[k] === undefined) {
        targetEnv[k] = v;
      }
    }
    return parsed;
  } catch (err) {
    throw new Error(`Failed to read configuration file at ${envPath}: ${err.message}`);
  }
}

function parsePort(raw, name, defaultPort) {
  if (raw === undefined || raw === '') return defaultPort;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > 65535) {
    throw new Error(`Invalid ${name}="${raw}". Expected an integer port between 1 and 65535.`);
  }
  return num;
}

function validateHttpUrl(raw, name) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid ${name}="${raw}". Expected a valid http:// or https:// URL.`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid ${name}="${raw}". Protocol must be http: or https:.`);
  }
  return raw.replace(/\/$/, '');
}

/**
 * Loads and validates Athena configuration.
 * @param {NodeJS.ProcessEnv} [env=process.env]
 * @param {{ loadFile?: boolean, envPath?: string }} [options]
 */
function loadConfig(env = process.env, options = {}) {
  const { loadFile = true, envPath } = options;
  if (loadFile) {
    loadDotEnv(envPath, env);
  }

  const athenaPort = parsePort(env.ATHENA_PORT, 'ATHENA_PORT', 8787);
  const cdpPort = parsePort(env.CDP_PORT, 'CDP_PORT', 9222);
  const cdpHost = validateHttpUrl(env.CDP_HOST || `http://127.0.0.1:${cdpPort}`, 'CDP_HOST');
  const localVisionHost = validateHttpUrl(
    env.LOCAL_VISION_HOST || 'http://127.0.0.1:11434',
    'LOCAL_VISION_HOST'
  );

  const rawProvider = env.ATHENA_VISION_PROVIDER || (env.ATHENA_VISION_ENABLED === 'false' ? 'null' : 'auto');
  const visionProvider = String(rawProvider).toLowerCase().trim();
  if (!VALID_VISION_PROVIDERS.has(visionProvider)) {
    throw new Error(
      `Invalid ATHENA_VISION_PROVIDER="${rawProvider}". Valid values: ${Array.from(VALID_VISION_PROVIDERS).join(', ')}.`
    );
  }

  const localVisionModel = (env.LOCAL_VISION_MODEL || 'qwen3-vl:2b').trim();
  const geminiVisionModel = (env.GEMINI_VISION_MODEL || 'gemini-2.5-flash').trim();
  const geminiApiKey = env.GEMINI_API_KEY ? env.GEMINI_API_KEY.trim() : '';

  if (visionProvider === 'gemini' && !geminiApiKey) {
    throw new Error(
      'ATHENA_VISION_PROVIDER is set to "gemini", but GEMINI_API_KEY is missing. Set GEMINI_API_KEY or switch to "null" / "auto".'
    );
  }

  const browserPath = env.BROWSER_PATH ? env.BROWSER_PATH.trim() : '';
  if (browserPath && !fs.existsSync(browserPath)) {
    throw new Error(`BROWSER_PATH="${browserPath}" does not exist on disk.`);
  }

  return {
    athenaPort,
    cdpPort,
    cdpHost,
    visionProvider,
    localVisionHost,
    localVisionModel,
    geminiVisionModel,
    geminiApiKey,
    browserPath,
    bridgeUrl: env.ATHENA_BRIDGE_URL || `ws://127.0.0.1:${athenaPort}`
  };
}

/**
 * Returns a redacted copy of config safe for logging or diagnostics.
 */
function redactConfig(config) {
  return {
    ...config,
    geminiApiKey: config.geminiApiKey ? '[REDACTED]' : ''
  };
}

module.exports = {
  parseDotEnv,
  loadDotEnv,
  loadConfig,
  redactConfig,
  VALID_VISION_PROVIDERS
};
