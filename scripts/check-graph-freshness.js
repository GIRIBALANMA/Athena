#!/usr/bin/env node
/**
 * scripts/check-graph-freshness.js
 *
 * Warns (non-fatally) when the graphify knowledge graph was built from a
 * different commit than the current HEAD. Does NOT fail the test suite --
 * this is a developer convenience warning, not a hard correctness gate.
 *
 * Why non-fatal:
 *   - CI pipelines that don't have a graphify API key may not have a graph.
 *   - A stale graph is a usability issue, not a code correctness issue.
 *   - The agent can still function; it just gets less accurate query results.
 *
 * Output:
 *   [graph-freshness] ok    : graph is current (commit db6a366)
 *   [graph-freshness] WARN  : graph was built from 1e52cb0, HEAD is db6a366
 *                             Run: graphify update .
 *   [graph-freshness] SKIP  : no graphify-out/GRAPH_REPORT.md found (run graphify first)
 */

const fs   = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT   = path.resolve(__dirname, '..');
const REPORT = path.join(ROOT, 'graphify-out', 'GRAPH_REPORT.md');

// ─── Skip if no graph exists yet ────────────────────────────────────────────

if (!fs.existsSync(REPORT)) {
  console.log('[graph-freshness] SKIP  : no graphify-out/GRAPH_REPORT.md found (run: graphify update .)');
  process.exit(0);
}

// ─── Read the "Built from commit" line ──────────────────────────────────────

const report = fs.readFileSync(REPORT, 'utf8');
const builtFromMatch = report.match(/Built from commit:\s*`([a-f0-9]+)`/);

if (!builtFromMatch) {
  console.log('[graph-freshness] SKIP  : GRAPH_REPORT.md has no "Built from commit" line');
  process.exit(0);
}

const graphCommit = builtFromMatch[1];

// ─── Get current HEAD (short) ────────────────────────────────────────────────

let headCommit;
try {
  headCommit = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['pipe', 'pipe', 'pipe'] })
    .toString()
    .trim();
} catch {
  console.log('[graph-freshness] SKIP  : not a git repository or git not available');
  process.exit(0);
}

// ─── Compare ─────────────────────────────────────────────────────────────────

// Both commits may be different lengths (7 vs 8 chars); compare the shorter prefix
const minLen = Math.min(graphCommit.length, headCommit.length);
const graphShort = graphCommit.slice(0, minLen);
const headShort  = headCommit.slice(0, minLen);

if (graphShort === headShort) {
  console.log(`[graph-freshness] ok    : graph is current (commit ${headCommit})`);
} else {
  console.warn(`[graph-freshness] WARN  : graph was built from ${graphCommit}, HEAD is ${headCommit}`);
  console.warn(`[graph-freshness]         Run: graphify update .`);
  // Non-fatal: exit 0 so npm test is not blocked
}

process.exit(0);
