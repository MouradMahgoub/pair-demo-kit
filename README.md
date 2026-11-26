# pair-demo

A Claude Code skill that records a narrated demo video of a web app feature: the real app in a browser,
a natural voice, subtitles at the bottom, and a sharp MP4. Everything runs on your laptop: free, no API keys,
nothing leaves it.

You tell Claude what changed; it proposes the steps (what the screen does, the subtitle, the spoken line),
you agree, and it records the video.

## Install

In Claude Code:

```
/plugin marketplace add MouradMahgoub/pair-demo-kit
/plugin install pair-demo@pair-demo-kit
```

Then start a new session and ask for a demo video, or type `/pair-demo:pair-demo`.

## Needs

- Node 20+, Google Chrome, and ffmpeg.
  - Mac: [Homebrew](https://brew.sh), then `brew install node`. Setup installs `ffmpeg-full` (subtitle support).
  - Linux: `sudo apt install ffmpeg`, plus Node and Chrome.
- About 700 MB for the voice engine and Playwright, installed once into `~/.cache/demo-tts`.

On the first demo, Claude checks these and runs `scripts/setup.sh` for you.

## Try it

Ask Claude: "record the pair-demo example video". It records a 30 second demo of a public to-do app
(`skills/pair-demo/examples/todo-list/`), which proves the whole pipeline works on your machine.

## Without the plugin

Copy `skills/pair-demo` into `~/.claude/skills/` (or your agent's skills folder). The kit also works by hand:
see [skills/pair-demo/README.md](skills/pair-demo/README.md).

## How it works

Playwright drives the app in headless Chrome and captures every frame at 2x; Kokoro, a small open-source
voice model, reads the narration locally; ffmpeg builds the video with the subtitles in a band under the picture.
