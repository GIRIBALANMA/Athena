const { captureMap } = require('./capture');
const {
  isInteractable,
  labelFor,
  domPath,
  semanticKey,
  stableId,
  INTERACTABLE_TAGS,
  TEXT_BEARING_TAGS
} = require('./element');
const { domHash } = require('./hash');
const { MapStore } = require('./store');
const { patchMap } = require('./watcher');
const { resolveIntent, execute } = require('./planner');
const { StateGraph } = require('./graph');
const { ActionRecorder } = require('./recorder');
const { findOpaqueSurfaces, visionFallback } = require('./vision');

module.exports = {
  // Capture & Element extraction
  captureMap,
  isInteractable,
  labelFor,
  domPath,
  semanticKey,
  stableId,
  INTERACTABLE_TAGS,
  TEXT_BEARING_TAGS,

  // Hashing & Storage
  domHash,
  MapStore,

  // Watcher / Incremental Patching
  patchMap,

  // Planning & Execution
  resolveIntent,
  execute,

  // State Graph & Action Recording
  StateGraph,
  ActionRecorder,

  // Vision Fallback
  findOpaqueSurfaces,
  visionFallback
};
