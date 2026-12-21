const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseDotEnv, loadDotEnv, loadConfig, redactConfig } = require('../core/config');

describe('core/config', () => {
  it('loads safe defaults when no env vars are set', () => {
    const cfg = loadConfig({}, { loadFile: false });
    assert.equal(cfg.athenaPort, 8787);
    assert.equal(cfg.cdpPort, 9222);
    assert.equal(cfg.cdpHost, 'http://127.0.0.1:9222');
    assert.equal(cfg.visionProvider, 'auto');
    assert.equal(cfg.localVisionHost, 'http://127.0.0.1:11434');
    assert.equal(cfg.localVisionModel, 'qwen3-vl:2b');
    assert.equal(cfg.geminiVisionModel, 'gemini-2.5-flash');
    assert.equal(cfg.geminiApiKey, '');
  });

  it('parses .env content with comments and quotes', () => {
    const parsed = parseDotEnv(`
      # Comment line
      ATHENA_PORT=9123
      LOCAL_VISION_MODEL="qwen3-vl:4b"
      GEMINI_VISION_MODEL='gemini-2.5-pro'
    `);
    assert.equal(parsed.ATHENA_PORT, '9123');
    assert.equal(parsed.LOCAL_VISION_MODEL, 'qwen3-vl:4b');
    assert.equal(parsed.GEMINI_VISION_MODEL, 'gemini-2.5-pro');
  });

  it('does not overwrite existing environment variables when loading .env', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'athena-cfg-'));
    const envPath = path.join(tmpDir, '.env');
    fs.writeFileSync(envPath, 'ATHENA_PORT=9001\nLOCAL_VISION_MODEL=from-file\n');
    try {
      const targetEnv = { ATHENA_PORT: '8888' };
      loadDotEnv(envPath, targetEnv);
      assert.equal(targetEnv.ATHENA_PORT, '8888');
      assert.equal(targetEnv.LOCAL_VISION_MODEL, 'from-file');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects invalid ports and URLs', () => {
    assert.throws(() => loadConfig({ ATHENA_PORT: '99999' }, { loadFile: false }), /Invalid ATHENA_PORT/);
    assert.throws(() => loadConfig({ CDP_HOST: 'ftp://127.0.0.1:9222' }, { loadFile: false }), /Protocol must be http/);
    assert.throws(() => loadConfig({ ATHENA_VISION_PROVIDER: 'unknown' }, { loadFile: false }), /Invalid ATHENA_VISION_PROVIDER/);
  });

  it('requires GEMINI_API_KEY when gemini provider is forced', () => {
    assert.throws(
      () => loadConfig({ ATHENA_VISION_PROVIDER: 'gemini' }, { loadFile: false }),
      /GEMINI_API_KEY is missing/
    );
  });

  it('redacts sensitive fields in redactConfig', () => {
    const cfg = loadConfig({ ATHENA_VISION_PROVIDER: 'gemini', GEMINI_API_KEY: 'secret-key' }, { loadFile: false });
    const safe = redactConfig(cfg);
    assert.equal(safe.geminiApiKey, '[REDACTED]');
  });
});
