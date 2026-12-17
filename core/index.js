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
const { resolveIntent, searchUiMap, execute } = require('./planner');
const { StateGraph } = require('./graph');
const { SessionRecorder } = require('./recorder');
const {
  findOpaqueSurfaces,
  resolveViaVision,
  createLocalVisionClassifier,
  createGeminiVisionClassifier,
  createVisionPlugin,
  NullVisionProvider,
  VisionProvider
} = require('./vision');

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
  searchUiMap,
  execute,

  // State Graph & Action Recording
  StateGraph,
  SessionRecorder,
  ActionRecorder: SessionRecorder,

  // Pluggable Vision System (Decoupled, Zero-GPU Default)
  findOpaqueSurfaces,
  resolveViaVision,
  visionFallback: resolveViaVision,
  createVisionPlugin,
  NullVisionProvider,
  VisionProvider,
  createLocalVisionClassifier,
  createGeminiVisionClassifier
};
