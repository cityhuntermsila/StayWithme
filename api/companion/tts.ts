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
} from '../_lib/ttsHelper.js';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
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
      res.json({ audioBase64: cached.base64, mimeType: cached.mimeType, cached: true });
      return;
    }

    const audioAi = getGeminiAudioClient();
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
      console.error('Mascot TTS failed:', lastError);
      res.status(502).json({ error: 'TTS_UPSTREAM_ERROR' });
      return;
    }

    setCachedTts(cacheKey, audioData, audioMimeType);
    res.json({ audioBase64: audioData, mimeType: audioMimeType, cached: false, model: usedModel });
  } catch (err) {
    console.error('Mascot TTS error:', err);
    res.status(502).json({ error: 'TTS_UPSTREAM_ERROR' });
  }
}
