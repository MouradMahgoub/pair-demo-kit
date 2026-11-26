// Saves a signed-in browser session for headless recording. Opens a visible window; the user signs in;
// once the page shows <readyText> on <url>'s host, the session is saved and the window closes (10 min limit).
//   node login.mjs <url> <readyText> <statePath>        e.g. node login.mjs http://localhost:3000/ Dashboard state.json
import { chromium, browserOptions } from './pw.mjs';
const [url, readyText, out] = process.argv.slice(2);
if (!url || !readyText || !out) { console.error('usage: node login.mjs <url> <readyText> <statePath>'); process.exit(1); }

const host = new URL(url).host;
const browser = await chromium.launch({ headless: false, ...browserOptions });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await page.goto(url);
await page.waitForURL(u => u.host === host && !/signin|login|callback/i.test(u.pathname), { timeout: 600000 });
await page.getByText(readyText).first().waitFor({ timeout: 600000 });
await ctx.storageState({ path: out });
console.log('saved', out);
await browser.close();
