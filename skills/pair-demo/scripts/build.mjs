// Builds the demo MP4 from demo-kit's capture: exact frame timing, 1920x1200 picture, subtitles burned into a band
// below the picture (never over the app), the narration mixed in at -16 LUFS, and a <name>-captions.srt beside it
// (named so players do not auto-load it on top of the burned-in subtitles).
//   node build.mjs <workDir> <out.mp4>
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { FFMPEG, SUB_FONT } from './ff.mjs';

const [DIR, OUT] = process.argv.slice(2);
if (!DIR || !OUT) { console.error('usage: node build.mjs <workDir> <out.mp4>'); process.exit(1); }
const { startTs, endTs, frames, cues } = JSON.parse(fs.readFileSync(`${DIR}/timeline.json`, 'utf8'));
const VW = 1920, VH = 1200, BAND = 170;

// Frames: keep the last frame before the start, then everything after; each lasts until the next one.
let first = frames.findIndex(f => f.t >= startTs);
if (first > 0) first -= 1;
const used = frames.slice(Math.max(first, 0));
let list = 'ffconcat version 1.0\n';
used.forEach((f, i) => {
    const from = Math.max(f.t, startTs);
    const to = i + 1 < used.length ? Math.max(used[i + 1].t, startTs) : endTs;
    list += `file '${f.f}'\nduration ${Math.max(to - from, 0.001).toFixed(4)}\n`;
});
list += `file '${used[used.length - 1].f}'\n`;
fs.writeFileSync(`${DIR}/list.txt`, list);

// Cues: each runs until the next cue (an empty text clears).
const stamp = (s, sep) => {
    const ms = Math.max(0, Math.round(s * 1000));
    const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60, rest = ms % 1000;
    const p = (n, w = 2) => String(n).padStart(w, '0');
    return sep === ',' ? `${p(h)}:${p(m)}:${p(sec)},${p(rest, 3)}` : `${h}:${p(m)}:${p(sec)}.${p(Math.floor(rest / 10))}`;
};
const allCues = cues.map((c, i) => ({ ...c, from: c.t - startTs, to: (i + 1 < cues.length ? cues[i + 1].t : endTs) - startTs }));
const timed = allCues.filter(c => c.text);
const voiced = allCues.filter(c => c.audio);

let srt = '';
timed.forEach((c, i) => { srt += `${i + 1}\n${stamp(c.from, ',')} --> ${stamp(c.to, ',')}\n${c.text}${c.sub ? '\n' + c.sub : ''}\n\n`; });
fs.writeFileSync(OUT.replace(/\.mp4$/, '-captions.srt'), srt);

const esc = (t) => t.replace(/[{}\\]/g, '');
let ass = `[Script Info]
ScriptType: v4.00+
PlayResX: ${VW}
PlayResY: ${VH + BAND}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${SUB_FONT},54,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,2,60,60,28,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
timed.forEach(c => {
    const sub = c.sub ? `\\N{\\fs40\\b0\\c&HFED2C7&}${esc(c.sub)}` : '';
    ass += `Dialogue: 0,${stamp(c.from, '.')},${stamp(c.to, '.')},Default,,0,0,0,,${esc(c.text)}${sub}\n`;
});
fs.writeFileSync(`${DIR}/subs.ass`, ass);

// Voice track first, as one WAV the exact length of the video: each clip starts at its step's time,
// mixed without level changes, then loudness-normalized.
const total = (endTs - startTs).toFixed(3);
const narration = `${DIR}/narration.wav`;
if (voiced.length) {
    const delays = voiced.map((c, i) => `[${i}:a]aresample=48000,adelay=delays=${Math.round(c.from * 1000)}:all=1[a${i}]`);
    const graph = `${delays.join(';')};${voiced.map((_, i) => `[a${i}]`).join('')}amix=inputs=${voiced.length}:normalize=0:dropout_transition=0,`
        + `loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad=whole_dur=${total}[aout]`;
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...voiced.flatMap(c => ['-i', c.audio]),
        '-filter_complex', graph, '-map', '[aout]', '-t', total, '-c:a', 'pcm_s16le', narration], { stdio: 'inherit' });
}

// Video: frames at their exact timing, picture plus subtitle band, with the voice track if there is one.
execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${DIR}/list.txt`,
    ...(voiced.length ? ['-i', narration] : []),
    '-vf', `scale=${VW}:${VH}:flags=lanczos,pad=${VW}:${VH + BAND}:0:0:color=0x0b0f19,fps=30,ass=${DIR}/subs.ass`,
    ...(voiced.length ? ['-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : ['-an']),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
console.log(JSON.stringify({ frames: used.length, cues: timed.length, out: OUT }));
