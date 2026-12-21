import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 12000,
        retryOptions: { attempts: 1 },
      },
    })
  : null;

const TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
const ttsModelCooldownUntil = new Map<string, number>();

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; code?: number; message?: string };
  if (e.status === 429 || e.code === 429) return true;
  if (typeof e.message === 'string' && /429|rate limit|quota/i.test(e.message)) return true;
  return false;
}

function parseRetryCooldownMs(err: unknown): number {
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

const MASCOT_VOICES: Record<string, { voice: string; style: string }> = {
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

const PHASE_NAMES_AR: Record<number, string> = {
  1: 'الترحيب والأمان',
  2: 'التهدئة الجسدية (تنفّس أو تأريض)',
  3: 'تقييم الشدّة من 0 إلى 10',
  4: 'التعرّف على المثير والفكرة المقلقة',
  5: 'تثقيف نفسي وإعادة هيكلة لطيفة',
  6: 'خطة عملية ومهارات تهدئة (DBT)',
  7: 'الختام والحفظ في السجل والتشجيع',
};

function buildSystemInstruction(companionName: string, phase: number, heartRate?: number): string {
  const phaseName = PHASE_NAMES_AR[phase] || PHASE_NAMES_AR[1];
  return [
    `أنتِ «${companionName}»، مرافق رقمي للإسعاف النفسي الأولي والمساعدة الذاتية داخل تطبيق «مرافقي With Me» المستلهم من مهارات العلاج الجدلي السلوكي (DBT).`,
    `المرحلة الحالية من البروتوكول هي المرحلة ${phase} من 7: ${phaseName}.`,
    heartRate ? `النبض الحالي المُقدّر من الساعة: ${heartRate} نبضة/دقيقة.` : '',
    'القواعد الصارمة التي لا يجوز خرقها أبداً:',
    '1. أجيبي دائماً باللغة العربية البسيطة والدافئة (وافهمي الدارجة الجزائرية بطبيعية دون تكلف)، في جمل قصيرة جداً ومطمئنة (2 إلى 3 جمل كحد أقصى).',
    '2. لا تضعي أي تشخيص طبي أو نفسي أبداً، ولا تذكري أي أدوية أو جرعات أو علاجات دوائية مطلقاً.',
    '3. ابقي حصراً داخل إطار تهدئة نوبة الهلع والقلق ومهارات التأريض والتنفس والأفكار المقلقة.',
    '4. قدّمي تعاطفاً غير مُصدر للأحكام، واقترحي خطوة عملية لطيفة مناسبة للمرحلة الحالية.',
    '5. استعملي الأرقام الغربية فقط (0-9) عند ذكر أي رقم.',
  ]
    .filter(Boolean)
    .join('\n');
}

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

app.post('/api/companion/chat', async (req, res) => {
  try {
    const {
      message,
      history = [],
      phase = 1,
      companionName = 'نسمة',
      heartRate,
    } = req.body as {
      message?: string;
      history?: IncomingHistoryItem[];
      phase?: number;
      companionName?: string;
      heartRate?: number;
    };

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'رسالة فارغة' });
      return;
    }

    if (!ai) {
      res.status(503).json({ error: 'AI_UNAVAILABLE', fallbackRecommended: true });
      return;
    }

    const recentHistory = Array.isArray(history) ? history.slice(-6) : [];
    const transcript = recentHistory
      .map((item) => `${item.role === 'user' ? 'المستخدم' : companionName}: ${item.text}`)
      .join('\n');

    const promptInput = transcript
      ? `سياق المحادثة السابقة:\n${transcript}\n\nرسالة المستخدم الآن:\n${message.trim()}`
      : message.trim();

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: promptInput,
      system_instruction: buildSystemInstruction(companionName, Number(phase) || 1, heartRate),
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'EMPTY_REPLY', fallbackRecommended: true });
      return;
    }

    res.json({ reply, provider: 'gemini' });
  } catch (err) {
    console.error('Companion proxy error:', err);
    res.status(502).json({ error: 'UPSTREAM_ERROR', fallbackRecommended: true });
  }
});

app.post('/api/companion/tts', async (req, res) => {
  try {
    const { text, companionId = 'nesma' } = req.body as {
      text?: string;
      companionId?: string;
    };

    const trimmed = typeof text === 'string' ? text.trim().slice(0, 420) : '';
    if (!trimmed) {
      res.status(400).json({ error: 'EMPTY_TEXT' });
      return;
    }

    const safeCompanion = MASCOT_VOICES[companionId] ? companionId : 'nesma';
    const cacheKey = `${safeCompanion}:${trimmed}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached.base64, mimeType: cached.mimeType, cached: true });
      return;
    }

    const persona = MASCOT_VOICES[safeCompanion];
    const now = Date.now();
    const availableModels = audioAi
      ? TTS_MODELS.filter((m) => (ttsModelCooldownUntil.get(m) ?? 0) <= now)
      : [];

    let audioData: string | undefined;
    let audioMimeType = 'audio/wav';
    let usedModel = '';
    let lastError: unknown = null;
    let sawRateLimit = false;

    if (audioAi && availableModels.length > 0) {
      for (const model of availableModels) {
        try {
          const interaction = await audioAi.interactions.create(
            {
              model,
              input: [
                {
                  type: 'text',
                  text: trimmed,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      style: persona.style,
                    },
                  ],
                },
              ],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: [
                  {
                    language: 'ar',
                    voice: persona.voice,
                  },
                ],
              },
              store: false,
            },
            {
              timeout_ms: 12000,
              retries: { strategy: 'none' },
              retry_codes: [],
            }
          );

          const data = interaction.output_audio?.data;
          if (data) {
            audioData = data;
            usedModel = model;
            break;
          }
        } catch (err) {
          lastError = err;
          if (isRateLimitError(err)) {
            sawRateLimit = true;
            ttsModelCooldownUntil.set(model, Date.now() + parseRetryCooldownMs(err));
            console.warn(`TTS model ${model} rate-limited; cooling down and trying fallback.`);
            continue;
          }
          console.error(`Mascot TTS error (${model}):`, err);
        }
      }
    }

    if (!audioData) {
      const fallbackAudio = await synthesizeFallbackArabicTts(trimmed);
      if (fallbackAudio) {
        audioData = fallbackAudio.base64;
        audioMimeType = fallbackAudio.mimeType;
        usedModel = 'translate-tts-fallback';
      }
    }

    if (!audioData) {
      if (sawRateLimit) {
        res.status(429).json({ error: 'TTS_RATE_LIMITED' });
        return;
      }
      console.error('Mascot TTS failed for all models:', lastError);
      res.status(502).json({ error: 'TTS_UPSTREAM_ERROR' });
      return;
    }

    storeTtsCache(cacheKey, audioData, audioMimeType);

    res.json({ audioBase64: audioData, mimeType: audioMimeType, cached: false, model: usedModel });
  } catch (err) {
    console.error('Mascot TTS error:', err);
    res.status(502).json({ error: 'TTS_UPSTREAM_ERROR' });
  }
});

function wrapPcmAsWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitDepth = 16): Buffer {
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

function storeTtsCache(key: string, base64: string, mimeType = 'audio/wav'): void {
  if (ttsCache.size >= MAX_TTS_CACHE_ITEMS) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, { base64, mimeType });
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

  // Hard-split any remaining oversized chunk on word boundaries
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

async function synthesizeFallbackArabicTts(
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

app.post('/api/companion/tts/stream', async (req, res) => {
  const { text, companionId = 'nesma' } = req.body as {
    text?: string;
    companionId?: string;
  };

  const trimmed = typeof text === 'string' ? text.trim().slice(0, 420) : '';
  if (!trimmed) {
    res.status(400).json({ error: 'EMPTY_TEXT' });
    return;
  }

  const safeCompanion = MASCOT_VOICES[companionId] ? companionId : 'nesma';
  const cacheKey = `${safeCompanion}:${trimmed}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.write(
      `${JSON.stringify({ type: 'wav', data: cached.base64, mimeType: cached.mimeType, cached: true })}\n`
    );
    res.end();
    return;
  }

  const persona = MASCOT_VOICES[safeCompanion];
  const now = Date.now();
  const availableModels = audioAi
    ? TTS_MODELS.filter((m) => (ttsModelCooldownUntil.get(m) ?? 0) <= now)
    : [];

  let headersFlushed = false;
  let sentAnyChunk = false;
  let clientClosed = false;
  let sawRateLimit = false;
  let lastError: unknown = null;

  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  const ensureStreamHeaders = () => {
    if (!headersFlushed && !res.headersSent) {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();
      headersFlushed = true;
    }
  };

  if (audioAi && availableModels.length > 0) {
    for (const model of availableModels) {
      if (clientClosed) break;
      try {
        const stream = await audioAi.interactions.create(
          {
            model,
            input: [
              {
                type: 'text',
                text: trimmed,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: persona.style,
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [
                {
                  language: 'ar',
                  voice: persona.voice,
                },
              ],
            },
            stream: true,
            store: false,
          },
          {
            timeout_ms: 15000,
            retries: { strategy: 'none' },
            retry_codes: [],
          }
        );

        const pcmChunks: Buffer[] = [];
        for await (const event of stream) {
          if (clientClosed) break;
          if (event.event_type === 'step.delta' && event.delta?.type === 'audio' && event.delta.data) {
            ensureStreamHeaders();
            sentAnyChunk = true;
            pcmChunks.push(Buffer.from(event.delta.data, 'base64'));
            res.write(
              `${JSON.stringify({ type: 'pcm', data: event.delta.data, sampleRate: 24000, model })}\n`
            );
          }
        }

        if (pcmChunks.length > 0) {
          if (!clientClosed) {
            const fullWav = wrapPcmAsWav(Buffer.concat(pcmChunks), 24000);
            storeTtsCache(cacheKey, fullWav.toString('base64'), 'audio/wav');
            res.write(`${JSON.stringify({ type: 'done', model })}\n`);
            res.end();
          }
          return;
        }
      } catch (err) {
        lastError = err;
        if (sentAnyChunk) {
          console.error(`Mascot TTS stream interrupted (${model}):`, err);
          if (!res.writableEnded) {
            res.write(`${JSON.stringify({ type: 'error', code: 'STREAM_INTERRUPTED' })}\n`);
            res.end();
          }
          return;
        }
        if (isRateLimitError(err)) {
          sawRateLimit = true;
          ttsModelCooldownUntil.set(model, Date.now() + parseRetryCooldownMs(err));
          console.warn(`TTS stream model ${model} rate-limited; cooling down and trying fallback.`);
          continue;
        }
        console.error(`Mascot TTS stream error (${model}):`, err);
      }
    }
  }

  if (clientClosed || res.writableEnded) return;

  if (!headersFlushed) {
    const fallbackAudio = await synthesizeFallbackArabicTts(trimmed);
    if (fallbackAudio && !clientClosed && !res.writableEnded) {
      storeTtsCache(cacheKey, fallbackAudio.base64, fallbackAudio.mimeType);
      ensureStreamHeaders();
      res.write(
        `${JSON.stringify({
          type: 'wav',
          data: fallbackAudio.base64,
          mimeType: fallbackAudio.mimeType,
          model: 'translate-tts-fallback',
        })}\n`
      );
      res.end();
      return;
    }
  }

  if (headersFlushed) {
    res.write(
      `${JSON.stringify({ type: 'error', code: sawRateLimit ? 'TTS_RATE_LIMITED' : 'TTS_UPSTREAM_ERROR' })}\n`
    );
    res.end();
    return;
  }

  if (sawRateLimit) {
    res.status(429).json({ error: 'TTS_RATE_LIMITED' });
    return;
  }

  console.error('Mascot TTS stream failed for all models:', lastError);
  res.status(502).json({ error: 'TTS_UPSTREAM_ERROR' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    // Vite 8 middleware mode still injects /@vite/client which attempts a WebSocket
    // connection to port 24678 even when hmr: false and ws: false are set.
    // Serve a lightweight no-op stub with working style injection to avoid unhandled rejections.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const search = (url.match(/\\?([^#]*)/) || [])[1] || '';
  const hash = (url.match(/(#.*)/) || [])[1] || '';
  return pathname + '?' + queryToInject + (search ? '&' + search : '') + hash;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Morafiqi server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
