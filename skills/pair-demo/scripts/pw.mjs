// Loads Playwright for the demo scripts: PLAYWRIGHT_CORE if set, else the copy setup.sh installed in ~/.cache/demo-tts.
// Browser: CHROME (a binary path) if set, else the installed Google Chrome (Playwright finds it on Linux, macOS, Windows).
import os from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const spec = process.env.PLAYWRIGHT_CORE
    || pathToFileURL(createRequire(`${os.homedir()}/.cache/demo-tts/package.json`).resolve('playwright-core')).href;
const mod = await import(spec);
export const chromium = mod.chromium ?? mod.default?.chromium;
export const browserOptions = process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' };
