import { registerScrollTool } from './scroll.js';
import { registerKeyboardTools } from './keyboard.js';
import { registerMouseTools } from './mouse.js';
import { registerIdleTool } from './idle.js';

/**
 * Registers all low-level browser interaction primitive MCP tools.
 */
export function registerInteractTools(server, deps) {
  registerScrollTool(server, deps);
  registerKeyboardTools(server, deps);
  registerMouseTools(server, deps);
  registerIdleTool(server, deps);
}
