#!/usr/bin/env node
/**
 * scripts/launch-browser.js
 *
 * Cross-platform browser launcher for Athena.
 * Automatically discovers Brave, Chrome, Edge, or Chromium on Windows, macOS,
 * or Linux, and launches it with remote debugging enabled.
 */

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { loadConfig } = require('../core/config');

function findInPath(binaries) {
  const cmd = process.platform === 'win32' ? 'where.exe' : 'which';
  for (const { name, bin } of binaries) {
    try {
      const res = spawnSync(cmd, [bin], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      if (res.status === 0 && res.stdout) {
        const firstLine = res.stdout.split(/\r?\n/)[0].trim();
        if (firstLine && fs.existsSync(firstLine)) {
          return { name, path: firstLine };
        }
      }
    } catch {}
  }
  return null;
}

function findBrowserBinary(customPath = process.env.BROWSER_PATH) {
  if (customPath && fs.existsSync(customPath)) {
    return { name: 'Custom Browser', path: customPath };
  }

  const platform = process.platform;

  if (platform === 'win32') {
    const localApp = process.env.LOCALAPPDATA || '';
    const progFiles = process.env['ProgramFiles'] || 'C:\\Program Files';
    const progFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

    const candidates = [
      { name: 'Brave Browser', path: path.join(localApp, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe') },
      { name: 'Brave Browser', path: path.join(progFiles, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe') },
      { name: 'Brave Browser', path: path.join(progFilesX86, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe') },
      { name: 'Google Chrome', path: path.join(progFiles, 'Google', 'Chrome', 'Application', 'chrome.exe') },
      { name: 'Google Chrome', path: path.join(progFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe') },
      { name: 'Google Chrome', path: path.join(localApp, 'Google', 'Chrome', 'Application', 'chrome.exe') },
      { name: 'Microsoft Edge', path: path.join(progFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
      { name: 'Microsoft Edge', path: path.join(progFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe') }
    ];

    for (const c of candidates) {
      if (fs.existsSync(c.path)) return c;
    }

    return findInPath([
      { name: 'Brave Browser', bin: 'brave.exe' },
      { name: 'Google Chrome', bin: 'chrome.exe' },
      { name: 'Microsoft Edge', bin: 'msedge.exe' }
    ]);
  }

  if (platform === 'darwin') {
    const home = process.env.HOME || '';
    const candidates = [
      { name: 'Brave Browser', path: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser' },
      { name: 'Brave Browser (User)', path: path.join(home, 'Applications/Brave Browser.app/Contents/MacOS/Brave Browser') },
      { name: 'Google Chrome', path: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' },
      { name: 'Google Chrome (User)', path: path.join(home, 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome') },
      { name: 'Microsoft Edge', path: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' },
      { name: 'Microsoft Edge (User)', path: path.join(home, 'Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge') },
      { name: 'Chromium', path: '/Applications/Chromium.app/Contents/MacOS/Chromium' },
      { name: 'Chromium (User)', path: path.join(home, 'Applications/Chromium.app/Contents/MacOS/Chromium') }
    ];

    for (const c of candidates) {
      if (fs.existsSync(c.path)) return c;
    }
    return null;
  }

  // Linux / BSD / Unix
  const home = process.env.HOME || '';
  const candidates = [
    { name: 'Brave Browser', path: '/usr/bin/brave-browser' },
    { name: 'Brave Browser', path: '/usr/bin/brave' },
    { name: 'Google Chrome', path: '/usr/bin/google-chrome' },
    { name: 'Google Chrome', path: '/usr/bin/google-chrome-stable' },
    { name: 'Chromium', path: '/usr/bin/chromium' },
    { name: 'Chromium', path: '/usr/bin/chromium-browser' },
    { name: 'Microsoft Edge', path: '/usr/bin/microsoft-edge' },
    { name: 'Brave Browser (snap)', path: '/snap/bin/brave' },
    { name: 'Chromium (snap)', path: '/snap/bin/chromium' },
    { name: 'Brave Browser (flatpak)', path: '/var/lib/flatpak/exports/bin/com.brave.Browser' },
    { name: 'Brave Browser (user flatpak)', path: path.join(home, '.local/share/flatpak/exports/bin/com.brave.Browser') },
    { name: 'Google Chrome (flatpak)', path: '/var/lib/flatpak/exports/bin/com.google.Chrome' },
    { name: 'Chromium (flatpak)', path: '/var/lib/flatpak/exports/bin/org.chromium.Chromium' }
  ];

  for (const c of candidates) {
    if (fs.existsSync(c.path)) return c;
  }

  return findInPath([
    { name: 'Brave Browser', bin: 'brave-browser' },
    { name: 'Brave Browser', bin: 'brave' },
    { name: 'Google Chrome', bin: 'google-chrome' },
    { name: 'Chromium', bin: 'chromium' },
    { name: 'Chromium', bin: 'chromium-browser' },
    { name: 'Microsoft Edge', bin: 'microsoft-edge' }
  ]);
}

function main() {
  const config = loadConfig();
  const cdpPort = config.cdpPort;
  const browser = findBrowserBinary(config.browserPath || undefined);

  console.log('======================================================');
  console.log(' Athena Cross-Platform Browser Launcher');
  console.log('======================================================');
  console.log(`OS / Arch:      ${process.platform} (${process.arch})`);
  console.log(`Debugging Port: ${cdpPort}`);

  if (!browser) {
    console.error('\n[ERROR] No supported Chromium-based browser found on this system.');
    console.error('Supported browsers: Brave, Google Chrome, Microsoft Edge, Chromium.');
    console.error('\nTo specify a browser manually, set BROWSER_PATH in .env or environment.');
    process.exit(1);
  }

  console.log(`Browser Found:  ${browser.name}`);
  console.log(`Binary Path:    ${browser.path}`);
  console.log('\nLaunching browser with remote debugging enabled...');

  const args = [
    `--remote-debugging-port=${cdpPort}`,
    '--remote-allow-origins=*'
  ];

  try {
    const child = spawn(browser.path, args, {
      detached: true,
      stdio: 'ignore'
    });
    child.unref();

    console.log(`\n[SUCCESS] ${browser.name} launched!`);
    console.log(`CDP endpoint active at: http://127.0.0.1:${cdpPort}`);
    console.log('======================================================\n');
  } catch (err) {
    console.error(`\n[ERROR] Failed to launch browser: ${err.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { findBrowserBinary };
