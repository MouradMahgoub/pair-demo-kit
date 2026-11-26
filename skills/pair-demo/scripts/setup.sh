#!/usr/bin/env bash
# One-time setup: the Kokoro voice and Playwright, in their own folder (~/.cache/demo-tts).
# Needs Node 20+, ffmpeg (with libass, for subtitles) and Google Chrome.
# The GPU add-on is skipped: without that, onnxruntime-node downloads a 118 MB+ CUDA library (slow, unused on CPU),
# and stopping it makes npm roll back the whole install.
set -euo pipefail
dir="$HOME/.cache/demo-tts"
mkdir -p "$dir" && cd "$dir"
[ -f package.json ] || npm init -y >/dev/null
ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm install --no-audit --no-fund kokoro-js@1 playwright-core@1.58.1
if [ "$(uname)" = Darwin ]; then
  command -v brew >/dev/null || { echo "Install Homebrew first: https://brew.sh"; exit 1; }
  brew list ffmpeg-full >/dev/null 2>&1 || brew install ffmpeg-full   # the regular ffmpeg formula lacks subtitle support
  ff="$(brew --prefix ffmpeg-full)/bin/ffmpeg"
else
  ff=ffmpeg
fi
"$ff" -hide_banner -filters 2>/dev/null | grep -q ' ass ' || echo "warning: $ff has no subtitle support (libass)"
echo "ready:"; npm ls kokoro-js playwright-core --depth=0 | tail -3
