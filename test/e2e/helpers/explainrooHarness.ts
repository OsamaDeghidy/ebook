import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const EXPLAINROO_DIR = path.resolve(process.cwd(), 'explainroo');

export interface SyntheticSceneSpec {
  id: string;
  title?: string;
  durationSec?: number;
  narration?: string;
  marks?: Record<string, number>;
  drawBody: string;
}

export interface TempExplainrooProjectOptions {
  videoConfig?: Record<string, any>;
  scenes: SyntheticSceneSpec[];
  assets?: Array<{ name: string; sourcePath: string }>;
}

export interface TempExplainrooProject {
  dir: string;
  cleanup: () => void;
}

export function createSilentWavBuffer(durationSec: number, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const numSamples = Math.max(1, Math.floor(durationSec * sampleRate));
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  return buffer;
}

export function createTempExplainrooProject(
  opts: TempExplainrooProjectOptions
): TempExplainrooProject {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'explainroo-e2e-'));
  const voiceDir = path.join(dir, 'build', 'voice');
  const assetsDir = path.join(dir, 'assets');
  fs.mkdirSync(voiceDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  const defaultConfig = {
    title: 'Explainroo E2E Synthetic Lesson',
    theme: 'paper',
    size: 'youtube',
    fps: 30,
    language: 'en',
    voice: 'af_heart',
    speed: 1,
    watermark: false,
    music: false,
    sfx: false,
    captions: false,
    transition: 'fade',
    end: 0.4,
  };
  const finalConfig = { ...defaultConfig, ...(opts.videoConfig || {}) };
  fs.writeFileSync(path.join(dir, 'video.json'), JSON.stringify(finalConfig, null, 2), 'utf8');

  const scriptSections: string[] = [];
  const sceneFns: string[] = [];

  for (let i = 0; i < opts.scenes.length; i++) {
    const sc = opts.scenes[i];
    const dur = sc.durationSec ?? 3.5;
    const narration = sc.narration ?? `شرح المفهوم العلمي رقم ${i + 1}`;
    const marks = sc.marks ?? { m1: 0.4, m2: Number((dur * 0.4).toFixed(2)), m3: Number((dur * 0.7).toFixed(2)) };

    scriptSections.push(`## ${sc.id}\n${narration}`);
    sceneFns.push(
      `${JSON.stringify(sc.id)}: async (s) => {\n${sc.drawBody}\n}`
    );

    fs.writeFileSync(path.join(voiceDir, `${sc.id}.wav`), createSilentWavBuffer(dur));
    fs.writeFileSync(
      path.join(voiceDir, `${sc.id}.json`),
      JSON.stringify(
        {
          hash: `e2e_${sc.id}_${i}`,
          id: sc.id,
          duration: dur,
          words: [{ text: 'شرح', spoken: 'شرح', start: 0, end: 0.6, matched: true }],
          marks,
          chunks: [{ gapBefore: 0, text: narration }],
          transcript: narration,
          matchRate: 1,
          unmatched: [],
        },
        null,
        2
      ),
      'utf8'
    );
  }

  fs.writeFileSync(path.join(dir, 'script.md'), scriptSections.join('\n\n') + '\n', 'utf8');
  fs.writeFileSync(
    path.join(dir, 'scenes.js'),
    `export default {\n${sceneFns.join(',\n')}\n};\n`,
    'utf8'
  );

  if (opts.assets) {
    for (const asset of opts.assets) {
      fs.copyFileSync(asset.sourcePath, path.join(assetsDir, asset.name));
    }
  }

  return {
    dir,
    cleanup: () => {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        // Best-effort temp cleanup
      }
    },
  };
}

export interface ExplainrooCliResult {
  code: number;
  stdout: string;
  stderr: string;
  json: any;
  durationMs: number;
}

export async function runExplainrooCli(
  args: string[],
  timeoutMs = 120_000
): Promise<ExplainrooCliResult> {
  const start = performance.now();
  return new Promise((resolve, reject) => {
    const child = spawn('node', ['bin/explainroo.js', ...args], {
      cwd: EXPLAINROO_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`explainroo CLI timed out after ${timeoutMs}ms: ${args.join(' ')}`));
    }, timeoutMs);

    child.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      let json: any = null;
      const trimmed = stdout.trim();
      if (trimmed) {
        try {
          json = JSON.parse(trimmed);
        } catch {
          // Leave null if non-JSON stdout
        }
      }
      resolve({
        code: code ?? -1,
        stdout,
        stderr,
        json,
        durationMs: Math.round(performance.now() - start),
      });
    });
  });
}

export interface VideoProbeResult {
  format: any;
  streams: any[];
  videoStream: any;
  audioStream: any;
  durationSec: number;
  width: number;
  height: number;
}

export async function probeVideo(mp4Path: string): Promise<VideoProbeResult> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'error',
    '-show_streams',
    '-show_format',
    '-of',
    'json',
    mp4Path,
  ]);
  const parsed = JSON.parse(stdout);
  const streams: any[] = parsed.streams || [];
  const videoStream = streams.find((s) => s.codec_type === 'video');
  const audioStream = streams.find((s) => s.codec_type === 'audio');
  return {
    format: parsed.format,
    streams,
    videoStream,
    audioStream,
    durationSec: Number(parsed.format?.duration || 0),
    width: Number(videoStream?.width || 0),
    height: Number(videoStream?.height || 0),
  };
}

export async function detectBlackSegments(mp4Path: string): Promise<string[]> {
  const { stderr } = await execFileAsync('ffmpeg', [
    '-v',
    'info',
    '-i',
    mp4Path,
    '-vf',
    'blackdetect=d=0.5:pix_th=0.10',
    '-f',
    'null',
    '-',
  ]);
  const matches = stderr.match(/black_start:[^\n]+/g);
  return matches || [];
}

export async function samplePngRegionStats(
  pngPath: string,
  rect: { x: number; y: number; w: number; h: number }
): Promise<{ pixelCount: number; meanLuma: number; stdDevLuma: number; nonBackgroundRatio: number }> {
  const { stdout } = await execFileAsync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      pngPath,
      '-vf',
      `crop=${rect.w}:${rect.h}:${rect.x}:${rect.y}`,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      'pipe:1',
    ],
    { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 }
  );

  const buf = stdout as unknown as Buffer;
  const pixelCount = Math.floor(buf.length / 4);
  if (pixelCount === 0) {
    return { pixelCount: 0, meanLuma: 0, stdDevLuma: 0, nonBackgroundRatio: 0 };
  }

  let sum = 0;
  let sumSq = 0;
  let nonWhiteCount = 0;
  for (let i = 0; i < pixelCount; i++) {
    const r = buf[i * 4];
    const g = buf[i * 4 + 1];
    const b = buf[i * 4 + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    sum += luma;
    sumSq += luma * luma;
    if (r < 240 || g < 240 || b < 240) {
      nonWhiteCount += 1;
    }
  }
  const meanLuma = sum / pixelCount;
  const variance = Math.max(0, sumSq / pixelCount - meanLuma * meanLuma);
  return {
    pixelCount,
    meanLuma,
    stdDevLuma: Math.sqrt(variance),
    nonBackgroundRatio: nonWhiteCount / pixelCount,
  };
}
