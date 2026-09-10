#!/usr/bin/env node
/**
 * scripts/check-sync.js
 *
 * Asserts that content-script.js and core/element.js stay in sync on the
 * logic they intentionally duplicate. content-script.js cannot import()
 * from core/ because it runs as a plain browser content script, so the
 * duplication is necessary -- but it must not silently drift.
 *
 * Checks:
 *   1. INTERACTABLE_TAGS members are identical
 *   2. TEXT_BEARING_TAGS members are identical
 *   3. isInteractable() normalized body is identical
 *   4. labelFor() normalized body is identical
 *   5. semanticKey() hash prefix token ('sem_') and input composition
 *      format are present in both files
 *
 * Exits 0 if all checks pass, 1 if any mismatch is found (fails npm test).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const CORE = path.join(ROOT, 'core', 'element.js');
const CS   = path.join(ROOT, 'adapters', 'extension', 'content-script.js');

const coreText = fs.readFileSync(CORE, 'utf8');
const csText   = fs.readFileSync(CS,   'utf8');

let failed = false;

function fail(msg) {
  console.error(`[check-sync] FAIL: ${msg}`);
  failed = true;
}

function pass(msg) {
  console.log(`[check-sync] ok  : ${msg}`);
}

// ─── 1 & 2: Tag set membership ──────────────────────────────────────────────

function extractTagSet(src, varName) {
  // Matches: const FOO = new Set(['a', 'button', ...]);
  const re = new RegExp(`const\\s+${varName}\\s*=\\s*new\\s+Set\\(\\[([^\\]]+)\\]\\)`, 's');
  const m = src.match(re);
  if (!m) return null;
  return m[1]
    .split(',')
    .map(s => s.trim().replace(/['"]/g, ''))
    .filter(Boolean)
    .sort()
    .join(',');
}

for (const setName of ['INTERACTABLE_TAGS', 'TEXT_BEARING_TAGS']) {
  const inCore = extractTagSet(coreText, setName);
  const inCs   = extractTagSet(csText,   setName);
  if (inCore === null) { fail(`${setName} not found in core/element.js`); continue; }
  if (inCs   === null) { fail(`${setName} not found in content-script.js`); continue; }
  if (inCore !== inCs) {
    fail(`${setName} mismatch\n  core: [${inCore}]\n    cs: [${inCs}]`);
  } else {
    pass(`${setName} matches [${inCore}]`);
  }
}

// ─── 3 & 4: Function body hash ──────────────────────────────────────────────

function extractFunctionBody(src, fnName) {
  // Find: function fnName( ... ) { ... }
  // Handles multi-line bodies by counting braces.
  const startRe = new RegExp(`function\\s+${fnName}\\s*\\(`);
  const startIdx = src.search(startRe);
  if (startIdx === -1) return null;

  let depth = 0;
  let inside = false;
  let bodyStart = -1;
  let bodyEnd = -1;

  for (let i = startIdx; i < src.length; i++) {
    if (src[i] === '{') {
      depth++;
      inside = true;
      if (bodyStart === -1) bodyStart = i;
    } else if (src[i] === '}') {
      depth--;
      if (inside && depth === 0) {
        bodyEnd = i;
        break;
      }
    }
  }

  if (bodyStart === -1 || bodyEnd === -1) return null;
  // Normalize: collapse all whitespace runs to a single space
  return src.slice(bodyStart, bodyEnd + 1).replace(/\s+/g, ' ').trim();
}

function bodyHash(body) {
  return crypto.createHash('sha256').update(body).digest('hex').slice(0, 16);
}

for (const fnName of ['isInteractable', 'labelFor']) {
  const coreBody = extractFunctionBody(coreText, fnName);
  const csBody   = extractFunctionBody(csText,   fnName);
  if (!coreBody) { fail(`${fnName}() not found in core/element.js`); continue; }
  if (!csBody)   { fail(`${fnName}() not found in content-script.js`); continue; }
  const h1 = bodyHash(coreBody);
  const h2 = bodyHash(csBody);
  if (h1 !== h2) {
    fail(
      `${fnName}() body mismatch (core: ${h1}, cs: ${h2})\n` +
      `  Run: diff <(node -e "const fs=require('fs');console.log(fs.readFileSync('core/element.js','utf8'))") ` +
      `<(node -e "const fs=require('fs');console.log(fs.readFileSync('adapters/extension/content-script.js','utf8'))")`
    );
  } else {
    pass(`${fnName}() body hash ${h1}`);
  }
}

// ─── 5: semanticKey shared logical contract ──────────────────────────────────
//
// core/element.js uses crypto.sha1 (Node.js-only).
// content-script.js uses quickHash (browser-compatible djb2 variant).
// The IMPLEMENTATIONS differ intentionally -- but the CONTRACT must match:
//   - Both produce a 'sem_' prefix
//   - Both compute from the same key composition: role::explicitId::label
//
// We do NOT check the hash algorithm (sha1 vs quickHash) -- that's a
// valid environment adaptation, not a logic drift.

const SEMANTIC_KEY_CONTRACT = [
  { label: 'sem_ prefix',       re: /['"]sem_['"]/ },
  { label: 'key composition',   re: /\$\{role\}::\$\{explicitId\}::\$\{label\}/ },
];

for (const { label, re } of SEMANTIC_KEY_CONTRACT) {
  const inCore = re.test(coreText);
  const inCs   = re.test(csText);
  if (!inCore) fail(`semanticKey [${label}] not found in core/element.js`);
  if (!inCs)   fail(`semanticKey [${label}] not found in content-script.js`);
  if (inCore && inCs) pass(`semanticKey [${label}] present in both files`);
}

// ─── Result ─────────────────────────────────────────────────────────────────

if (failed) {
  console.error('\n[check-sync] FAILED — core/element.js and content-script.js have drifted.');
  console.error('             Mirror the change in both files, then re-run this script.');
  process.exit(1);
} else {
  console.log('\n[check-sync] All checks passed. core/element.js and content-script.js are in sync.');
  process.exit(0);
}
