---
name: pair-demo
description: Record a narrated demo video of a finished feature or bug fix (clear steps, natural voice, readable subtitles, sharp picture), fully local. Use when a change is done and the user agrees it needs a demo, or asks for a demo video.
---

# Narrated demo video

A demo shows the people who asked for a change that it works and how to use it. It walks through every
piece of the change in clear steps, with a natural voice and subtitles, so it works with or without sound.

## When

After a feature or bug fix is done (usually right after the PR), recommend whether it needs a demo and why;
the user decides. Visible behavior, a new workflow, or a fix people will want to see usually does; a
backend-only or one-line change usually does not.

## Agree the steps first

Before recording, propose the step list for the user's OK: for each step, what the screen does, the
subtitle (short, one or two lines), and the spoken line (plain, upbeat, one or two sentences). Cover every
piece of the change, including what users see when something is refused or fails. Start with a title card
(what is new, in three or four points) and end with a summary card. Aim for one to two minutes.

## Pipeline (all local, free, nothing leaves the machine)

Playwright drives the real app in headless Chrome; Kokoro (local voice) reads the narration; ffmpeg builds
the video. Chosen after comparing Argo, Testreel, playwright-recast, HyperFrames, Remotion and cloud
tools: each part here is the most used in its role, it runs on localhost behind a login, has no
license cost, and sends no screens or user data anywhere. Argo is the packaged alternative (adds
auto-zoom); HyperFrames is the step up for animated titles.

- `scripts/setup.sh`: one-time; installs `kokoro-js` and `playwright-core` in `~/.cache/demo-tts` (GPU add-on skipped).
- `scripts/login.mjs <url> <readyText> <state.json>`: the user signs in once in a visible window; the
  saved session lets recordings run headless.
- `scripts/demo-kit.mjs`: `startDemo()` returns `speak`, `card`, `hideCard`, `click`, `moveTo`,
  `typeSlow`, `dragFileInto`, `wait`, `untilSpoken`, `finish`. Pass `extraCss` to hide an app's dev toolbars
  or overlays. It captures every painted frame at 2x
  (Chrome screencast, sharper than Playwright's `recordVideo`), draws a cursor with click ripples, and
  paces steps so each spoken line finishes before the next starts.
- `scripts/tts.mjs`: one WAV per line (`narration.json`: `id`, `text`, `sub`, `say`).
- `scripts/build.mjs`: 1920x1200 picture, subtitles burned into a band under it (never over the app),
  voice mixed at -16 LUFS, plus `<name>-captions.srt`.
- `scripts/run.sh <narration.json> <out.mp4> <scene.mjs> [args]`: all of the above in one command.
- `examples/todo-list/`: a complete scene and narration to copy from (a public demo app, no sign-in).

## First run

`scripts/` sits next to this file. Before the first recording on a machine, check that
`~/.cache/demo-tts/node_modules/kokoro-js` exists. If not: check Node 20+, Google Chrome and ffmpeg
(`node -v`, `ffmpeg -version`); name any that is missing and how to install it for the user's OS
(ask before installing system packages); then run `bash scripts/setup.sh` (about 700 MB, a few minutes;
do not interrupt it). The voice model downloads on the first recording. To check the whole pipeline,
record the example: `bash scripts/run.sh examples/todo-list/narration.json /tmp/todo-demo.mp4 examples/todo-list/demo.mjs`.

## Steps

1. Agree the steps (above). Write `narration.json` and a scene file modeled on the example.
2. Use clearly marked test data on a local or test environment, never production. Reset it between takes
   so each take starts from the same state.
3. `run.sh narration.json out.mp4 scene.mjs ...`, then check frames at several points (title card,
   each key step, the end) and the voice timing before showing the user.
4. Deliver the MP4 path; the user attaches it to the team message (chat connectors cannot attach files
   to drafts).

## Traps seen

- Players auto-load `name.srt` next to `name.mp4` and draw a second, huge subtitle layer: keep the
  sidecar named `-captions.srt`.
- App heading styles can override overlay text color: use `!important` in overlay CSS.
- Mixing many delayed clips with `apad` and `-shortest` in the video pass failed with a misleading
  "No space left on device"; build.mjs makes the voice track first, then muxes it.
- Do not stop `npm install` of kokoro-js midway: npm rolls the whole install back.
- Fast steps (local uploads) can be slowed with `page.route` so progress is visible; say so if asked.
- A `pgrep -f` pattern can match the shell running it; stop processes by PID.
