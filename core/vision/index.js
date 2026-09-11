/**
 * core/vision/index.js
 *
 * Unified entry point for Athena's vision subsystem.
 */

const { findOpaqueSurfaces, pathOf } = require('./surfaces');
const { resolveViaVision } = require('./resolver');
const { createLocalVisionClassifier } = require('./local-classifier');
const { createGeminiVisionClassifier } = require('./gemini-classifier');

module.exports = {
  findOpaqueSurfaces,
  pathOf,
  resolveViaVision,
  createLocalVisionClassifier,
  createGeminiVisionClassifier
};
