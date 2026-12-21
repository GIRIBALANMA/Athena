#!/usr/bin/env node
/**
 * scripts/download-vision-model.js
 *
 * Downloads / pulls a lightweight vision model to sit safely on your local system.
 * Zero cloud dependency, zero API keys required.
 *
 * Usage:
 *   node scripts/download-vision-model.js [model_name]
 *   npm run model:download
 *
 * Default model: qwen3-vl:2b (~1.9 GB)
 */

const { spawnSync } = require('child_process');

const model = process.argv[2] || process.env.LOCAL_VISION_MODEL || 'qwen3-vl:2b';

console.log(`\n======================================================`);
console.log(` Athena Local Vision Model Downloader`);
console.log(`======================================================`);
console.log(`Target model: ${model}`);
console.log(`Destination:  Local filesystem (Ollama model storage)\n`);

const useShell = process.platform === 'win32';

// 1. Check if ollama CLI is present (cross-platform check for Windows, macOS, Linux)
const checkResult = spawnSync('ollama', ['--version'], { shell: useShell, encoding: 'utf8' });
if (checkResult.status !== 0 && !checkResult.stdout) {
  console.error(`[ERROR] 'ollama' CLI was not found in PATH.`);
  console.error(`Please install Ollama from https://ollama.com and ensure the daemon is running.`);
  process.exit(1);
}

console.log(`[1/2] Pulling model '${model}' via Ollama...`);
console.log(`      (This stores model weights locally on your machine)`);

const pullResult = spawnSync('ollama', ['pull', model], {
  stdio: 'inherit',
  shell: useShell
});

if (pullResult.status !== 0) {
  console.error(`\n[ERROR] Failed to pull model '${model}'.`);
  process.exit(pullResult.status || 1);
}

// 2. Verify model is registered locally
console.log(`\n[2/2] Verifying model availability on local daemon...`);

async function verify() {
  const host = (process.env.LOCAL_VISION_HOST || 'http://127.0.0.1:11434').replace(/\/$/, '');
  try {
    const res = await fetch(`${host}/api/tags`);
    if (!res.ok) {
      console.warn(`[WARN] Local daemon returned status ${res.status}.`);
      return;
    }
    const data = await res.json();
    const found = data.models?.find((m) => m.name === model || m.name.startsWith(`${model}:`));
    if (found) {
      console.log(`[SUCCESS] Model '${found.name}' is verified and ready!`);
      console.log(`          Size: ${(found.size / (1024 * 1024)).toFixed(1)} MB`);
      console.log(`          The model sits safely on your system.\n`);
    } else {
      console.log(`[NOTE] Model pulled, but not listed under exact name in tags. Available models:`);
      data.models?.forEach((m) => console.log(`  - ${m.name}`));
    }
  } catch (err) {
    console.warn(`[NOTE] Model pulled successfully, but could not connect to ${host}/api/tags: ${err.message}`);
  }
}

verify();
