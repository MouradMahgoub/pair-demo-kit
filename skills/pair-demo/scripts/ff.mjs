// ffmpeg/ffprobe for the demo scripts. On macOS, Homebrew's ffmpeg-full (which has subtitle support) is not on PATH,
// so look for it first. Override with FFMPEG / FFPROBE.
import fs from 'node:fs';
const brew = ['/opt/homebrew/opt/ffmpeg-full/bin', '/usr/local/opt/ffmpeg-full/bin'].find(d => fs.existsSync(`${d}/ffmpeg`));
export const FFMPEG = process.env.FFMPEG || (brew ? `${brew}/ffmpeg` : 'ffmpeg');
export const FFPROBE = process.env.FFPROBE || (brew ? `${brew}/ffprobe` : 'ffprobe');
export const SUB_FONT = process.platform === 'darwin' ? 'Helvetica Neue' : 'Noto Sans';
