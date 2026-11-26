// Reusable recorder for narrated demo videos: sharp 2x frame capture, visible cursor with click ripples,
// title cards, and steps paced to the narration (each line finishes before the next one starts).
//
//   const demo = await startDemo({ url, workDir, narration, statePath });
//   await demo.card('Title', 'subtitle', ['point', ...]); await demo.speak('intro'); await demo.untilSpoken(900); await demo.hideCard();
//   await demo.speak('step1'); await demo.click(locator); ...
//   await demo.finish();   // writes <workDir>/timeline.json for build.mjs
//
// Environment (optional): PLAYWRIGHT_CORE (another playwright-core), CHROME (a browser binary). See pw.mjs.
import fs from 'node:fs';

import { chromium, browserOptions } from './pw.mjs';

const OVERLAY_CSS = `
  #demo-cursor { position: fixed; left: 0; top: 0; width: 26px; height: 26px; z-index: 2147483647; pointer-events: none;
    transform: translate(-3px, -2px); }
  .demo-ripple { position: fixed; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; z-index: 2147483646;
    pointer-events: none; border: 3px solid rgba(62,151,255,0.9); animation: demo-ripple 0.6s ease-out forwards; }
  @keyframes demo-ripple { from { transform: scale(0.3); opacity: 1; } to { transform: scale(1.6); opacity: 0; } }
  #demo-card { position: fixed; inset: 0; z-index: 2147483644; pointer-events: none; display: flex; align-items: center; justify-content: center;
    background: #0b1a3d; color: #fff; font-family: Inter, system-ui, sans-serif; opacity: 0; transition: opacity 0.5s; }
  #demo-card.on { opacity: 1; }
  #demo-card .box { max-width: 900px; padding: 0 40px; }
  #demo-card h1 { font-size: 44px; margin: 0 0 8px; font-weight: 700; color: #fff !important; }
  #demo-card .sub { font-size: 20px; color: #a5b4fc; margin-bottom: 28px; }
  #demo-card ul { font-size: 24px; line-height: 1.7; margin: 0; padding-left: 28px; color: #fff; }
  #demo-ghost { position: fixed; z-index: 2147483646; pointer-events: none; background: #fff; color: #252f4a; border: 1px solid #dbdfe9;
    box-shadow: 0 10px 30px rgba(0,0,0,0.25); border-radius: 10px; padding: 10px 14px; font: 600 15px Inter, system-ui, sans-serif;
    transition: left 1.4s ease-in-out, top 1.4s ease-in-out; }`;

function overlay(css) {
    const ready = () => {
        if (document.getElementById('demo-cursor')) return;
        const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
        const cur = document.createElement('div'); cur.id = 'demo-cursor';
        cur.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1.2L9 21z" fill="#111827" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
        document.body.appendChild(cur);
        const card = document.createElement('div'); card.id = 'demo-card'; document.body.appendChild(card);
        document.addEventListener('mousemove', e => { cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'; }, true);
        document.addEventListener('mousedown', e => {
            const r = document.createElement('div'); r.className = 'demo-ripple';
            r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
            document.body.appendChild(r); setTimeout(() => r.remove(), 700);
        }, true);
    };
    window.__demo = {
        card(title, sub, items) {
            const c = document.getElementById('demo-card'); if (!c) return;
            const cur = document.getElementById('demo-cursor');
            if (!title) { c.classList.remove('on'); if (cur) cur.style.visibility = 'visible'; return; }
            c.innerHTML = '<div class="box"><h1></h1><div class="sub"></div><ul></ul></div>';
            c.querySelector('h1').textContent = title; c.querySelector('.sub').textContent = sub || '';
            (items || []).forEach(i => { const li = document.createElement('li'); li.textContent = i; c.querySelector('ul').appendChild(li); });
            c.classList.add('on'); if (cur) cur.style.visibility = 'hidden';
        }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
}

export async function startDemo({
    url, statePath, width = 1440, height = 900, extraCss = '',
    workDir = process.env.DEMO_WORK_DIR,                                   // set by run.sh
    narration = `${process.env.DEMO_AUDIO_DIR}/narration-timed.json`      // written by tts.mjs
}) {
    fs.rmSync(workDir, { recursive: true, force: true });
    fs.mkdirSync(workDir, { recursive: true });
    const lines = Object.fromEntries(JSON.parse(fs.readFileSync(narration, 'utf8')).map(l => [l.id, l]));

    const browser = await chromium.launch({ headless: true, ...browserOptions });
    const ctx = await browser.newContext({ storageState: statePath, viewport: { width, height }, deviceScaleFactor: 2 });
    await ctx.addInitScript(overlay, OVERLAY_CSS + extraCss);
    const page = await ctx.newPage();

    // Every frame Chrome paints, at 2x pixel density, with its timestamp (sharper than recordVideo).
    const frames = [], cues = [];
    const cdp = await ctx.newCDPSession(page);
    cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
        const f = `${workDir}/f${String(frames.length).padStart(6, '0')}.jpg`;
        fs.writeFileSync(f, Buffer.from(data, 'base64'));
        frames.push({ f, t: metadata.timestamp });
        await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: width * 2, maxHeight: height * 2, everyNthFrame: 1 });
    if (url) await page.goto(url, { waitUntil: 'networkidle' });
    const startTs = Date.now() / 1000; // the video starts here; anything before (page load) is cut

    const wait = (ms) => page.waitForTimeout(ms);
    let speakingUntil = 0;
    const untilSpoken = async (extraMs = 0) => { const left = speakingUntil - Date.now() + extraMs; if (left > 0) await wait(left); };

    const demo = {
        page, wait, untilSpoken,
        /** Starts a narration line (and its subtitle) once the previous line has finished. */
        async speak(id, holdMs = 0) {
            const l = lines[id];
            if (!l) throw new Error(`No narration line "${id}"`);
            await untilSpoken(350);
            cues.push({ t: Date.now() / 1000, text: l.text || '', sub: l.sub || '', audio: l.audio });
            speakingUntil = Date.now() + (l.seconds || 0) * 1000;
            if (holdMs) await wait(holdMs);
        },
        async card(title, sub, items, holdMs = 400) {
            await page.evaluate(([t, s, i]) => window.__demo.card(t, s, i), [title, sub, items]);
            await wait(holdMs);
        },
        async hideCard() {
            await page.evaluate(() => window.__demo.card(null));
            await page.mouse.move(width / 2, height / 2);
            await wait(600);
        },
        async moveTo(locator, steps = 28) {
            await locator.scrollIntoViewIfNeeded();
            const b = await locator.boundingBox();
            await page.mouse.move(b.x + Math.min(b.width / 2, 120), b.y + b.height / 2, { steps });
        },
        async click(locator, pauseMs = 350) {
            await demo.moveTo(locator);
            await wait(pauseMs);
            await page.mouse.down(); await page.mouse.up();
        },
        async typeSlow(locator, text, delay = 95) { await locator.pressSequentially(text, { delay }); },
        /** Animates a file "chip" into a drop zone, then drops a generated file of that name and size on it. */
        async dragFileInto(zoneLocator, fileName, sizeBytes, mime = 'application/octet-stream') {
            const z = await zoneLocator.boundingBox();
            const zx = z.x + z.width / 2, zy = z.y + z.height / 2;
            await page.evaluate(([name, x, y]) => {
                const g = document.createElement('div'); g.id = 'demo-ghost'; g.textContent = '📄  ' + name;
                g.style.left = (window.innerWidth - 260) + 'px'; g.style.top = '160px'; document.body.appendChild(g);
                requestAnimationFrame(() => requestAnimationFrame(() => { g.style.left = (x - 70) + 'px'; g.style.top = (y - 18) + 'px'; }));
            }, [fileName, zx, zy]);
            await page.mouse.move(width - 140, 175, { steps: 10 });
            await page.mouse.move(zx + 60, zy, { steps: 45 });
            await wait(900);
            await zoneLocator.evaluate((el, [name, size, type]) => {
                const dt = new DataTransfer();
                dt.items.add(new File([new Uint8Array(size)], name, { type }));
                el.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
                document.getElementById('demo-ghost')?.remove();
            }, [fileName, sizeBytes, mime]);
        },
        async finish(tailMs = 1500) {
            await untilSpoken(tailMs);
            await cdp.send('Page.stopScreencast');
            const endTs = Date.now() / 1000;
            fs.writeFileSync(`${workDir}/timeline.json`, JSON.stringify({ startTs, endTs, frames, cues }));
            await ctx.close();
            await browser.close();
            return { frames: frames.length, cues: cues.length, seconds: +(endTs - startTs).toFixed(1) };
        }
    };
    return demo;
}
