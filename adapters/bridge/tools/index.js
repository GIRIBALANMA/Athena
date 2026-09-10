import { registerTabsTools } from './tabs.js';
import { registerCaptureTools } from './capture.js';
import { registerIntentTools } from './intent.js';
import { registerActionTools } from './action.js';
import { registerGraphTools } from './graph.js';
import { registerInteractTools } from './interact.js';

export function registerAllTools(server, deps) {
  registerTabsTools(server, deps);
  registerCaptureTools(server, deps);
  registerIntentTools(server, deps);
  registerActionTools(server, deps);
  registerGraphTools(server, deps);
  registerInteractTools(server, deps);
}
