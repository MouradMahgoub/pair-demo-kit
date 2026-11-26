# Demo video kit

Narrated demo videos of a web app, generated from a short script: the real app in a browser, a natural voice,
subtitles at the bottom, and a sharp MP4. Everything runs on your laptop: free, no API keys, nothing leaves it.

**What is AI here:** only the voice, Kokoro, a small open-source model that runs locally. Playwright (the
browser steps) and ffmpeg (the video) are regular tools. You write each demo's steps yourself or with a
coding assistant; running them costs nothing.

## Needs
- **Mac:** [Homebrew](https://brew.sh), then `brew install node`, plus Google Chrome. Setup installs the rest.
- **Linux:** Node 20+, Google Chrome, and ffmpeg (`sudo apt install ffmpeg`).

## 1. Set up (once)
```bash
bash scripts/setup.sh
```
Installs the voice and Playwright into `~/.cache/demo-tts` (about 700 MB, mostly the voice engine). On a Mac it
also installs `ffmpeg-full` (the regular Homebrew ffmpeg has no subtitle support). The voice model itself
downloads on the first run.

## 2. Sign in (once per app)
```bash
node scripts/login.mjs http://localhost:3000/ Dashboard state.json
```
A browser opens; sign in. When the page shows "Dashboard", the session is saved to `state.json` and the
window closes. Recordings reuse it. Keep `state.json` private, and don't commit it.

## 3. Write what to say: `narration.json`
One entry per step. `text` and `sub` are the subtitle lines; `say` is what the voice reads.
```json
[
  { "id": "intro", "text": "", "say": "Here's what's new. You can now upload many documents at once." },
  { "id": "browse", "text": "Select all the files at once", "sub": "PDFs, images and Word files",
    "say": "Now select all the files at once. PDFs, images, Word files, all in one go." }
]
```

## 4. Write what to do: `scene.mjs`
Each step speaks, then acts. `speak()` waits for the previous line to finish, so the voice is never cut off.
```js
import { startDemo } from './scripts/demo-kit.mjs';
const demo = await startDemo({ url: 'http://localhost:3000/some/page', statePath: 'state.json' });
const { page, speak, click, typeSlow, wait } = demo;

await demo.card('Upload many documents at once', 'Documents page', ['Pick many files', 'A type per file']);
await speak('intro');
await demo.untilSpoken(900);
await demo.hideCard();

await speak('browse');
await click(page.getByText('browse'));
// ...
console.log(await demo.finish());
```
A full, working example is in `examples/todo-list/` (a public demo app, no sign-in). Try it first:
```bash
bash scripts/run.sh examples/todo-list/narration.json todo-demo.mp4 examples/todo-list/demo.mjs
```

## 5. Make the video
```bash
bash scripts/run.sh narration.json demo.mp4 scene.mjs
```
Out come `demo.mp4` (1920x1200 picture, subtitles band, voice) and `demo-captions.srt`.
Other voices: `VOICE=am_michael bash scripts/run.sh ...` (see the Kokoro voice list).

## Tips
- Agree the steps with whoever will watch. Cover every piece of the change, including what users see when
  something is refused.
- One feature per video, one to two minutes, with a title card first and a summary card last.
- Use test data on a local or test environment, never production, and reset it between takes.
- Write for the ear: short, friendly sentences; spell out what a voice would misread ("ten megabytes", not "10MB").
- Check a few frames before sharing. Players auto-load `demo.srt` next to `demo.mp4`, which is why the
  captions file is named `demo-captions.srt`.

## Files
| File | Job |
|---|---|
| `scripts/setup.sh` | One-time install of the voice and Playwright |
| `scripts/login.mjs` | Save a signed-in session |
| `scripts/demo-kit.mjs` | Recorder: sharp 2x capture, cursor and clicks, cards, voice pacing |
| `scripts/tts.mjs` | Voice clips from `narration.json` |
| `scripts/build.mjs` | MP4 with subtitles and voice, plus the captions file |
| `scripts/run.sh` | All of the above in one command |
| `SKILL.md` | Instructions for Claude Code (or any agent that reads skills) |

