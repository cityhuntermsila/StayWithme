import { GoogleGenAI } from '@google/genai';

export interface ApiRequest {
  method?: string;
  body?: unknown;
  on?: (event: string, listener: () => void) => void;
}

export interface ApiResponse {
  headersSent: boolean;
  writableEnded?: boolean;
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
  flushHeaders?: () => void;
  write: (chunk: string) => boolean;
  end: () => void;
}

export const TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
export const ttsModelCooldownUntil = new Map<string, number>();

export const MASCOT_VOICES: Record<string, { voice: string; style: string }> = {
  nesma: {
    voice: 'Zephyr',
    style: 'Soft, airy, deeply soothing calm female voice speaking reassuring Arabic slowly and tenderly',
  },
  hakim: {
    voice: 'Charon',
    style: 'Warm, wise, steady, deeply calming male voice speaking gentle Arabic slowly',
  },
  loulou: {
    voice: 'Kore',
    style: 'Warm, cheerful, gentle, encouraging young female voice speaking friendly Arabic',
  },
  wafi: {
    voice: 'Puck',
    style: 'Warm, loyal, affectionate, comforting friendly voice speaking tender reassuring Arabic',
  },
};

const ttsCache = new Map<string, { base64: string; mimeType: string }>();
const MAX_TTS_CACHE_ITEMS = 120;

export function getCachedTts(key: string): { base64: string; mimeType: string } | undefined {
  return ttsCache.get(key);
}

export function setCachedTts(key: string, base64: string, mimeType = 'audio/wav'): void {
  if (ttsCache.size >= MAX_TTS_CACHE_ITEMS) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, { base64, mimeType });
}

export function getGeminiTextClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function getGeminiAudioClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: 12000,
      retryOptions: { attempts: 1 },
    },
  });
}

export function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; code?: number; message?: string };
  if (e.status === 429 || e.code === 429) return true;
  if (typeof e.message === 'string' && /429|rate limit|quota/i.test(e.message)) return true;
  return false;
}

export function parseRetryCooldownMs(err: unknown): number {
  const msg = err && typeof err === 'object' ? String((err as { message?: unknown }).message || '') : '';
  if (/per day|daily/i.test(msg)) {
    const hMatch = msg.match(/(\d+)h/);
    const mMatch = msg.match(/(\d+)m/);
    const hours = hMatch ? Number(hMatch[1]) : 0;
    const mins = mMatch ? Number(mMatch[1]) : 15;
    const ms = (hours * 60 + mins) * 60 * 1000;
    return Math.min(Math.max(ms, 60_000), 12 * 60 * 60 * 1000);
  }
  return 60_000;
}

export function wrapPcmAsWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitDepth = 16): Buffer {
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function splitTtsTextChunks(text: string, maxLen = 170): string[] {
  if (text.length <= maxLen) return [text];
  const parts = text.split(/(?<=[.!?؟،\n])\s+/);
  const chunks: string[] = [];
  let current = '';
  for (const part of parts) {
    const p = part.trim();
    if (!p) continue;
    if (current && current.length + p.length + 1 > maxLen) {
      chunks.push(current);
      current = p;
    } else {
      current = current ? `${current} ${p}` : p;
    }
  }
  if (current) chunks.push(current);

  const finalChunks: string[] = [];
  for (const chunk of chunks) {
    if (chunk.length <= maxLen) {
      finalChunks.push(chunk);
      continue;
    }
    const words = chunk.split(/\s+/);
    let buf = '';
    for (const w of words) {
      if (buf && buf.length + w.length + 1 > maxLen) {
        finalChunks.push(buf);
        buf = w;
      } else {
        buf = buf ? `${buf} ${w}` : w;
      }
    }
    if (buf) finalChunks.push(buf);
  }
  return finalChunks.length > 0 ? finalChunks : [text.slice(0, maxLen)];
}

export async function synthesizeFallbackArabicTts(
  text: string
): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const chunks = splitTtsTextChunks(text, 170);
    const buffers: Buffer[] = [];
    for (const chunk of chunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
        chunk
      )}&tl=ar&client=tw-ob`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return null;
      const arrBuf = await response.arrayBuffer();
      if (arrBuf.byteLength === 0) return null;
      buffers.push(Buffer.from(arrBuf));
    }
    if (buffers.length === 0) return null;
    return {
      base64: Buffer.concat(buffers).toString('base64'),
      mimeType: 'audio/mpeg',
    };
  } catch (err) {
    console.warn('Fallback Arabic TTS failed:', err);
    return null;
  }
}
