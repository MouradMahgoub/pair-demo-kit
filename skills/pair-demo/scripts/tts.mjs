// Narration clips with Kokoro (local, free, no API key): one WAV per line, plus each clip's length.
//   node tts.mjs <narration.json> <audioDir> [voice]     voice default af_heart
// Writes <audioDir>/<id>.wav and <audioDir>/narration-timed.json (the file demo-kit's startDemo({ narration }) reads).
// kokoro-js lives in ~/.cache/demo-tts (see setup.sh), apart from these scripts.
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { FFPROBE } from './ff.mjs';

const [narrationFile, audioDir, voice = 'af_heart'] = process.argv.slice(2);
if (!narrationFile || !audioDir) { console.error('usage: node tts.mjs <narration.json> <audioDir> [voice]'); process.exit(1); }
fs.mkdirSync(audioDir, { recursive: true });

const deps = createRequire(`${os.homedir()}/.cache/demo-tts/package.json`);
const { KokoroTTS } = await import(pathToFileURL(deps.resolve('kokoro-js')).href);
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });

const lines = JSON.parse(fs.readFileSync(narrationFile, 'utf8'));
for (const line of lines) {
    const file = `${audioDir}/${line.id}.wav`;
    const audio = await tts.generate(line.say, { voice, speed: line.speed || 1.0 });
    await audio.save(file);
    line.audio = file;
    line.seconds = parseFloat(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString());
    console.log(`${line.id.padEnd(12)} ${line.seconds.toFixed(2)}s  ${line.say}`);
}
fs.writeFileSync(`${audioDir}/narration-timed.json`, JSON.stringify(lines, null, 1));
