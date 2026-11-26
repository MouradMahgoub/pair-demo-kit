#!/usr/bin/env bash
# One command for a narrated demo: voice (tts.mjs) -> paced recording (your scene) -> MP4 + captions (build.mjs).
#   run.sh <narration.json> <out.mp4> <scene.mjs> [scene args...]
# Env: VOICE (default af_heart), PLAYWRIGHT_CORE, CHROME, KEEP=1 to keep the work folder (frames, audio) for a rebuild.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
narration="$1" out="$2" scene="$3"; shift 3
work="$(mktemp -d "${TMPDIR:-/tmp}/pair-demo.XXXXXX")"
export DEMO_AUDIO_DIR="$work/audio" DEMO_WORK_DIR="$work/frames"

node "$here/tts.mjs" "$narration" "$DEMO_AUDIO_DIR" "${VOICE:-af_heart}"
node "$scene" "$@"
node "$here/build.mjs" "$DEMO_WORK_DIR" "$out"
echo "done: $out"
if [ "${KEEP:-0}" = 1 ]; then echo "work folder kept: $work"; else rm -rf "$work"; fi
