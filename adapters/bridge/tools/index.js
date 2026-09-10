import { registerTabsTools } from './tabs.js';
import { registerCaptureTools } from './capture.js';
import { registerIntentTools } from './intent.js';
import { registerActionTools } from './action.js';
import { registerGraphTools } from './graph.js';

export function registerAllTools(server, { bridge, state }) {
  registerTabsTools(server, { bridge });
  registerCaptureTools(server, { bridge, state });
  registerIntentTools(server, { bridge, state });
  registerActionTools(server, { bridge, state });
  registerGraphTools(server, { state });
}
