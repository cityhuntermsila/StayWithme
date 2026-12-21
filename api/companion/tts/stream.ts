import {
  ApiRequest,
  ApiResponse,
  MASCOT_VOICES,
  TTS_MODELS,
  getCachedTts,
  getGeminiAudioClient,
  isRateLimitError,
  parseRetryCooldownMs,
  setCachedTts,
  synthesizeFallbackArabicTts,
  ttsModelCooldownUntil,
  wrapPcmAsWav,
} from '../../_lib/ttsHelper.js';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
    return;
  }

  const { text, companionId = 'nesma' } = (req.body || {}) as {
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
  const cached = getCachedTts(cacheKey);
  if (cached) {
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.write(
      `${JSON.stringify({ type: 'wav', data: cached.base64, mimeType: cached.mimeType, cached: true })}\n`
    );
    res.end();
    return;
  }

  const audioAi = getGeminiAudioClient();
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

  req.on?.('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  const ensureStreamHeaders = () => {
    if (!headersFlushed && !res.headersSent) {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.flushHeaders?.();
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
            setCachedTts(cacheKey, fullWav.toString('base64'), 'audio/wav');
            res.write(`${JSON.stringify({ type: 'done', model })}\n`);
            res.end();
          }
          return;
        }
      } catch (err) {
        lastError = err;
        if (sentAnyChunk) {
          if (!res.writableEnded) {
            res.write(`${JSON.stringify({ type: 'error', code: 'STREAM_INTERRUPTED' })}\n`);
            res.end();
          }
          return;
        }
        if (isRateLimitError(err)) {
          sawRateLimit = true;
          ttsModelCooldownUntil.set(model, Date.now() + parseRetryCooldownMs(err));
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
      setCachedTts(cacheKey, fallbackAudio.base64, fallbackAudio.mimeType);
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

  console.error('Mascot TTS stream failed:', lastError);
  res.status(502).json({ error: 'TTS_UPSTREAM_ERROR' });
}
