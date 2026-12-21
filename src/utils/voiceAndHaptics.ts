import { CompanionId } from '../types';

export type VisemeKey = 'a' | 'e' | 'i' | 'o' | 'u' | 'ou' | 'ch' | 'mbp';

export interface SpeechAnimationState {
  isSpeaking: boolean;
  viseme: VisemeKey;
  companionId: CompanionId | null;
}

type SpeechListener = (state: SpeechAnimationState) => void;

const speechListeners = new Set<SpeechListener>();
let currentSpeechState: SpeechAnimationState = {
  isSpeaking: false,
  viseme: 'mbp',
  companionId: null,
};

let visemeIntervalId: ReturnType<typeof setInterval> | null = null;
let fallbackEndTimeoutId: ReturnType<typeof setTimeout> | null = null;
let activeAudioElement: HTMLAudioElement | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeStreamSources: AudioBufferSourceNode[] = [];
let activeAbortController: AbortController | null = null;
let speechGenerationId = 0;

let sharedAudioCtx: AudioContext | null = null;
let audioUnlockAttached = false;

let activeVoiceCompanion: CompanionId = 'nesma';
let voiceOfflineMode = false;
let globalVoiceEnabled = true;
let globalSpeechRate = 0.92;
let serverTtsCooldownUntil = 0;
let cachedSpeechVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;

export function setGlobalSpeechRate(rate: number): void {
  const clamped = Math.min(Math.max(rate, 0.7), 1.3);
  globalSpeechRate = Number.isFinite(clamped) ? clamped : 0.92;
}

export function getGlobalSpeechRate(): number {
  return globalSpeechRate;
}

function refreshSpeechVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    cachedSpeechVoices = voices;
  }
  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      const updated = window.speechSynthesis.getVoices();
      if (updated.length > 0) cachedSpeechVoices = updated;
    });
  }
  return cachedSpeechVoices;
}

// Client-side memory cache of raw WAV ArrayBuffers (copied via .slice(0) on decode)
// keyed by `${companionId}:${text}`
interface CachedAudioEntry {
  buffer: ArrayBuffer;
  mimeType: string;
}

const clientAudioBufferCache = new Map<string, CachedAudioEntry>();
const inFlightPrefetchKeys = new Set<string>();
const TTS_PERSISTENT_CACHE_NAME = 'morafiqi-tts-v2';
let prefetchRateLimitedUntil = 0;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioCtx) return sharedAudioCtx;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockAudioPlayback(): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    // Play a 1-sample silent buffer to unlock iOS/Safari/Chrome iframe audio synchronously
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore
  }
}

if (typeof window !== 'undefined' && !audioUnlockAttached) {
  audioUnlockAttached = true;
  const unlockOnce = () => {
    unlockAudioPlayback();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('touchstart', unlockOnce);
    window.removeEventListener('click', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('touchstart', unlockOnce, { passive: true });
  window.addEventListener('click', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });
}

function hashCacheKey(key: string): string {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return window.btoa(binary);
}

async function readPersistentWav(cacheKey: string): Promise<CachedAudioEntry | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(TTS_PERSISTENT_CACHE_NAME);
    const url = `/__tts_cache__/${hashCacheKey(cacheKey)}.audio`;
    const match = await cache.match(url);
    if (!match) return null;
    const buffer = await match.arrayBuffer();
    const mimeType = match.headers.get('Content-Type') || 'audio/wav';
    return { buffer, mimeType };
  } catch {
    return null;
  }
}

async function writePersistentWav(
  cacheKey: string,
  audioBuffer: ArrayBuffer,
  mimeType = 'audio/wav'
): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(TTS_PERSISTENT_CACHE_NAME);
    const url = `/__tts_cache__/${hashCacheKey(cacheKey)}.audio`;
    const response = new Response(audioBuffer.slice(0), {
      headers: { 'Content-Type': mimeType },
    });
    await cache.put(url, response);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function wrapPcm16AsWav(pcmBytes: Uint8Array, sampleRate = 24000): ArrayBuffer {
  const wav = new ArrayBuffer(44 + pcmBytes.byteLength);
  const view = new DataView(wav);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes.byteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmBytes.byteLength, true);
  new Uint8Array(wav, 44).set(pcmBytes);
  return wav;
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function storeMemoryWav(cacheKey: string, buffer: ArrayBuffer, mimeType = 'audio/wav'): void {
  if (clientAudioBufferCache.size > 80) {
    const firstKey = clientAudioBufferCache.keys().next().value;
    if (firstKey) clientAudioBufferCache.delete(firstKey);
  }
  clientAudioBufferCache.set(cacheKey, { buffer, mimeType });
}

const MASCOT_BROWSER_VOICE_TUNING: Record<CompanionId, { rate: number; pitch: number }> = {
  nesma: { rate: 0.88, pitch: 1.12 },
  hakim: { rate: 0.86, pitch: 0.88 },
  loulou: { rate: 0.96, pitch: 1.2 },
  wafi: { rate: 0.94, pitch: 1.04 },
};

const MASCOT_TAP_PHRASES: Record<CompanionId, string[]> = {
  nesma: [
    'مرحباً، أنا نسمة. خذي نفساً لطيفاً، أنا معكِ بكل هدوء.',
    'القلق مثل سحابة عابرة، سيمرّ بسلام وأنتِ بأمان.',
    'أرخي كتفيكِ بلطف، نفسٌ هادئ واحد يكفي الآن.',
  ],
  hakim: [
    'أهلاً بكِ، أنا حكيم. جسمكِ يحميكِ فقط، لنتنفّس معاً بهدوء.',
    'كل موجة لها قمة ثم تهبط دائماً، وأنتِ قادرة على عبورها.',
    'خطوة صغيرة واحدة في اللحظة الحالية تكفي تماماً.',
  ],
  loulou: [
    'مرحباً يا صديقتي، أنا لولو! أنتِ أقوى مما تظنّين، وأنا أشجّعكِ دائماً.',
    'أحسنتِ! لنأخذ نفساً عميقاً معاً، سنعبر هذه اللحظة بلطف.',
    'أنا فخورة بكِ، تذكّري أنني بجانبكِ في كل وقت.',
  ],
  wafi: [
    'أهلاً بكِ، أنا وفيّ. بجانبكِ دائماً ولن أترككِ وحدكِ، أنتِ بأمان.',
    'خذي وقتكِ بهدوء، أنا أرافقكِ بكل دفء وثبات الآن.',
    'تنفّسي معي ببطء، كل شيء سيكون على ما يرام خطوة بخطوة.',
  ],
};

const MASCOT_PICKER_GREETING: Record<CompanionId, string> = {
  nesma: 'مرحباً، أنا نسمة، سأرافقكِ بصوت هادئ ولطيف.',
  hakim: 'أهلاً بكِ، أنا حكيم، سأساعدكِ على فهم ما تشعرين به بهدوء.',
  loulou: 'مرحباً! أنا لولو، سأشجّعكِ دائماً لنعبر كل موجة معاً.',
  wafi: 'أهلاً بكِ، أنا وفيّ، سأبقى بجانبكِ بكل دفء ووفاء.',
};

const phraseCursor: Record<CompanionId, number> = {
  nesma: 0,
  hakim: 0,
  loulou: 0,
  wafi: 0,
};

export function setActiveVoiceCompanion(companion: CompanionId): void {
  activeVoiceCompanion = companion;
}

export function setVoiceOfflineMode(offline: boolean): void {
  voiceOfflineMode = offline;
}

export function setGlobalVoiceEnabled(enabled: boolean): void {
  globalVoiceEnabled = enabled;
  if (!enabled) {
    stopArabicSpeech();
  }
}

export function isGlobalVoiceEnabled(): boolean {
  return globalVoiceEnabled;
}

function emitSpeechState(next: SpeechAnimationState) {
  currentSpeechState = next;
  speechListeners.forEach((listener) => listener(next));
}

export function getSpeechState(): SpeechAnimationState {
  return currentSpeechState;
}

export function subscribeSpeechState(listener: SpeechListener): () => void {
  speechListeners.add(listener);
  listener(currentSpeechState);
  return () => {
    speechListeners.delete(listener);
  };
}

/**
 * Converts an Arabic (or Latin) text string into a rhythmic sequence of mouth visemes
 * matching the 8 character mouth frames (A, E, I, O, U, OU, CH, M/B/P).
 */
export function textToVisemeSequence(text: string): VisemeKey[] {
  const seq: VisemeKey[] = [];
  const cleaned = text.trim();
  if (!cleaned) return ['e', 'a', 'o', 'mbp'];

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (/\s|[،,.!؟?;:]/.test(ch)) {
      if (seq[seq.length - 1] !== 'mbp') {
        seq.push('mbp');
      }
      continue;
    }
    if (/[مبفپmbp]/i.test(ch)) {
      seq.push('mbp');
    } else if (/[شجصسزثذظضc]/i.test(ch)) {
      seq.push('ch');
    } else if (/[وؤُ]/.test(ch)) {
      seq.push(seq.length % 2 === 0 ? 'ou' : 'u');
    } else if (/[اأإآعحقهـa]/i.test(ch)) {
      seq.push('a');
    } else if (/[يىئِi]/i.test(ch)) {
      seq.push('i');
    } else if (/[طضدقo]/i.test(ch)) {
      seq.push('o');
    } else if (/[u]/i.test(ch)) {
      seq.push('u');
    } else {
      seq.push(seq.length % 3 === 0 ? 'e' : 'a');
    }
  }

  return seq.length > 0 ? seq : ['a', 'e', 'i', 'o', 'mbp'];
}

export function startSpeechVisemePulse(
  text: string,
  durationMs?: number,
  companionId: CompanionId = activeVoiceCompanion
): void {
  stopSpeechVisemePulse();
  const sequence = textToVisemeSequence(text);
  let cursor = 0;

  emitSpeechState({ isSpeaking: true, viseme: sequence[0], companionId });

  visemeIntervalId = setInterval(() => {
    cursor = (cursor + 1) % sequence.length;
    emitSpeechState({ isSpeaking: true, viseme: sequence[cursor], companionId });
  }, 115);

  if (durationMs && durationMs > 0) {
    fallbackEndTimeoutId = setTimeout(() => {
      stopSpeechVisemePulse();
    }, durationMs);
  }
}

export function stopSpeechVisemePulse(): void {
  if (visemeIntervalId !== null) {
    clearInterval(visemeIntervalId);
    visemeIntervalId = null;
  }
  if (fallbackEndTimeoutId !== null) {
    clearTimeout(fallbackEndTimeoutId);
    fallbackEndTimeoutId = null;
  }
  if (currentSpeechState.isSpeaking || currentSpeechState.viseme !== 'mbp') {
    emitSpeechState({ isSpeaking: false, viseme: 'mbp', companionId: null });
  }
}

function playSoftMascotChime(companionId: CompanionId): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const notes: Record<CompanionId, [number, number]> = {
      nesma: [523.25, 659.25], // soft C5 -> E5
      hakim: [349.23, 440.0],  // warm F4 -> A4
      loulou: [587.33, 783.99], // playful D5 -> G5
      wafi: [440.0, 554.37],   // bright A4 -> C#5
    };
    const [f1, f2] = notes[companionId];
    const now = ctx.currentTime;
    [f1, f2].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.11 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.38);
    });
  } catch {
    // Ignore autoplay restriction
  }
}

function pickPreferredArabicVoice(companionId: CompanionId): SpeechSynthesisVoice | undefined {
  const voices = refreshSpeechVoices();
  const arabicVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ar'));
  if (arabicVoices.length === 0) return undefined;

  const prefersFemale = companionId === 'nesma' || companionId === 'loulou';
  const genderMatch = arabicVoices.find((v) => {
    const n = v.name.toLowerCase();
    return prefersFemale
      ? /hoda|salma|laila|rana|amira|mariam|female|woman|ليلى|سلمى|هدى/.test(n)
      : /naayf|shakir|tarek|majed|hamza|male|man|طارق|شاكر|ماجد/.test(n);
  });
  if (genderMatch) return genderMatch;

  return (
    arabicVoices.find((v) => v.lang.toLowerCase().startsWith('ar-dz')) ||
    arabicVoices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
    arabicVoices[0]
  );
}

function splitArabicSentences(text: string): string[] {
  if (text.length <= 130) return [text];
  const rawParts = text.split(/(?<=[.!?؟،\n])\s+/);
  const chunks: string[] = [];
  let current = '';
  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (current && current.length + trimmed.length + 1 > 130) {
      chunks.push(current);
      current = trimmed;
    } else {
      current = current ? `${current} ${trimmed}` : trimmed;
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

function speakWithBrowserFallback(
  text: string,
  companionId: CompanionId,
  genId: number,
  onEnd?: () => void
): void {
  const estimatedMs = Math.min(Math.max(text.length * 75, 1600), 15000);
  startSpeechVisemePulse(text, estimatedMs, companionId);

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    playSoftMascotChime(companionId);
    if (onEnd) {
      setTimeout(() => {
        if (genId === speechGenerationId) onEnd();
      }, Math.min(estimatedMs, 2200));
    }
    return;
  }

  try {
    const voices = refreshSpeechVoices();
    const preferredVoice = pickPreferredArabicVoice(companionId);

    // If voices are loaded and no Arabic voice is installed on this browser/OS,
    // play a clear soft companion chime rather than staying completely silent.
    if (!preferredVoice && voices.length > 0) {
      playSoftMascotChime(companionId);
      setTimeout(() => {
        if (genId === speechGenerationId) {
          stopSpeechVisemePulse();
          onEnd?.();
        }
      }, Math.min(estimatedMs, 2200));
      return;
    }

    const chunks = splitArabicSentences(text);
    const tuning = MASCOT_BROWSER_VOICE_TUNING[companionId];
    const effectiveRate = Math.min(Math.max(tuning.rate * (globalSpeechRate / 0.92), 0.65), 1.35);

    const startSpeaking = () => {
      if (genId !== speechGenerationId) return;
      window.speechSynthesis.resume();

      let idx = 0;
      let startedAny = false;
      let finished = false;

      const finish = () => {
        if (finished || genId !== speechGenerationId) return;
        finished = true;
        stopSpeechVisemePulse();
        onEnd?.();
      };

      const startWatchdog = setTimeout(() => {
        if (!startedAny && genId === speechGenerationId) {
          playSoftMascotChime(companionId);
        }
      }, 900);

      const speakNextChunk = () => {
        if (genId !== speechGenerationId || finished) return;
        if (idx >= chunks.length) {
          clearTimeout(startWatchdog);
          finish();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[idx]);
        if (preferredVoice) {
          utterance.voice = preferredVoice;
          utterance.lang = preferredVoice.lang;
        } else {
          utterance.lang = 'ar-SA';
        }
        utterance.rate = effectiveRate;
        utterance.pitch = tuning.pitch;

        utterance.onstart = () => {
          startedAny = true;
          clearTimeout(startWatchdog);
        };
        utterance.onend = () => {
          idx += 1;
          speakNextChunk();
        };
        utterance.onerror = () => {
          clearTimeout(startWatchdog);
          if (!startedAny) {
            playSoftMascotChime(companionId);
            setTimeout(finish, Math.min(estimatedMs, 2000));
          } else {
            finish();
          }
        };

        window.speechSynthesis.speak(utterance);
      };

      speakNextChunk();
    };

    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      // Small delay prevents Chrome from dropping the next utterance in the same tick
      setTimeout(startSpeaking, 45);
    } else {
      startSpeaking();
    }
  } catch {
    playSoftMascotChime(companionId);
    setTimeout(() => {
      if (genId === speechGenerationId) {
        stopSpeechVisemePulse();
        onEnd?.();
      }
    }, Math.min(estimatedMs, 2000));
  }
}

export interface SpeakOptions {
  companionId?: CompanionId;
  onEnd?: () => void;
}

export function speakArabic(text: string, enabled: boolean, options?: SpeakOptions): void {
  const trimmed = text.trim();
  if (!trimmed || !enabled) {
    options?.onEnd?.();
    return;
  }

  stopArabicSpeech();
  // Synchronously unlock shared AudioContext within the caller's user gesture stack
  unlockAudioPlayback();

  const genId = ++speechGenerationId;
  const companionId = options?.companionId ?? activeVoiceCompanion;

  if (voiceOfflineMode || typeof window === 'undefined' || Date.now() < serverTtsCooldownUntil) {
    speakWithBrowserFallback(trimmed, companionId, genId, options?.onEnd);
    return;
  }

  const cacheKey = `${companionId}:${trimmed}`;

  const playWavWithElementFallback = (audioBuffer: ArrayBuffer, mimeType = 'audio/wav') => {
    if (genId !== speechGenerationId) return;
    try {
      const dataUrl = `data:${mimeType};base64,${arrayBufferToBase64(audioBuffer)}`;
      const audio = new Audio(dataUrl);
      audio.playbackRate = Math.min(Math.max(globalSpeechRate / 0.92, 0.75), 1.3);
      activeAudioElement = audio;

      const cleanup = () => {
        if (activeAudioElement === audio) {
          activeAudioElement = null;
        }
        if (genId === speechGenerationId) {
          stopSpeechVisemePulse();
          options?.onEnd?.();
        }
      };

      audio.onplay = () => {
        if (genId !== speechGenerationId) {
          audio.pause();
          return;
        }
        startSpeechVisemePulse(trimmed, 20000, companionId);
      };
      audio.onended = cleanup;
      audio.onerror = () => {
        if (genId === speechGenerationId) {
          speakWithBrowserFallback(trimmed, companionId, genId, options?.onEnd);
        }
      };

      audio.play().catch(() => {
        if (genId === speechGenerationId) {
          speakWithBrowserFallback(trimmed, companionId, genId, options?.onEnd);
        }
      });
    } catch {
      if (genId === speechGenerationId) {
        speakWithBrowserFallback(trimmed, companionId, genId, options?.onEnd);
      }
    }
  };

  const playWavBuffer = async (audioBuffer: ArrayBuffer, mimeType = 'audio/wav') => {
    if (genId !== speechGenerationId) return;
    const ctx = getSharedAudioContext();
    if (!ctx) {
      playWavWithElementFallback(audioBuffer, mimeType);
      return;
    }

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (genId !== speechGenerationId) return;

      // decodeAudioData detaches the passed buffer, so always pass a copy
      const decoded = await ctx.decodeAudioData(audioBuffer.slice(0));
      if (genId !== speechGenerationId) return;

      const source = ctx.createBufferSource();
      source.buffer = decoded;
      const playbackRate = Math.min(Math.max(globalSpeechRate / 0.92, 0.75), 1.3);
      source.playbackRate.value = playbackRate;
      source.connect(ctx.destination);
      activeBufferSource = source;

      const durationMs = Math.max(400, Math.round((decoded.duration / playbackRate) * 1000));
      startSpeechVisemePulse(trimmed, durationMs + 150, companionId);

      source.onended = () => {
        if (activeBufferSource === source) {
          activeBufferSource = null;
        }
        if (genId === speechGenerationId) {
          stopSpeechVisemePulse();
          options?.onEnd?.();
        }
      };

      source.start(0);
    } catch {
      playWavWithElementFallback(audioBuffer, mimeType);
    }
  };

  const memoryCached = clientAudioBufferCache.get(cacheKey);
  if (memoryCached) {
    void playWavBuffer(memoryCached.buffer, memoryCached.mimeType);
    return;
  }

  // Start subtle lip-sync anticipation immediately while TTS WAV loads
  startSpeechVisemePulse(trimmed, 15000, companionId);

  const controller = new AbortController();
  activeAbortController = controller;

  void (async () => {
    let scheduledAnyChunk = false;
    try {
      const persisted = await readPersistentWav(cacheKey);
      if (genId !== speechGenerationId) return;
      if (persisted && persisted.buffer.byteLength > 44) {
        storeMemoryWav(cacheKey, persisted.buffer, persisted.mimeType);
        await playWavBuffer(persisted.buffer, persisted.mimeType);
        return;
      }

      const res = await fetch('/api/companion/tts/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, companionId }),
        signal: controller.signal,
      });

      if (!res.ok) {
        if (res.status === 404 || res.status === 503 || res.status === 429) {
          serverTtsCooldownUntil = Date.now() + (res.status === 429 ? 5 * 60_000 : 2 * 60_000);
        }
        throw new Error(`TTS stream HTTP ${res.status}`);
      }
      if (!res.body) throw new Error('ReadableStream unavailable');

      const ctx = getSharedAudioContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let lineBuffer = '';
      let sampleRate = 24000;
      let nextStartTime = 0;
      let oddByteCarry: number | null = null;
      let lastScheduledSource: AudioBufferSourceNode | null = null;
      let streamFinished = false;
      const rawPcmChunks: Uint8Array[] = [];

      const finalizeIfDone = () => {
        if (genId !== speechGenerationId) return;
        stopSpeechVisemePulse();
        options?.onEnd?.();
      };

      const schedulePcmChunk = (bytes: Uint8Array, rate: number) => {
        if (!ctx || genId !== speechGenerationId) return;

        let aligned: Uint8Array;
        if (oddByteCarry !== null) {
          aligned = new Uint8Array(bytes.byteLength + 1);
          aligned[0] = oddByteCarry;
          aligned.set(bytes, 1);
          oddByteCarry = null;
        } else {
          aligned = bytes;
        }

        if (aligned.byteLength % 2 === 1) {
          oddByteCarry = aligned[aligned.byteLength - 1];
          aligned = aligned.subarray(0, aligned.byteLength - 1);
        }
        if (aligned.byteLength < 2) return;

        const sampleCount = aligned.byteLength >> 1;
        const view = new DataView(aligned.buffer, aligned.byteOffset, aligned.byteLength);
        const audioBuffer = ctx.createBuffer(1, sampleCount, rate);
        const channelData = audioBuffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) {
          channelData[i] = view.getInt16(i * 2, true) / 32768;
        }

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        const playbackRate = Math.min(Math.max(globalSpeechRate / 0.92, 0.75), 1.3);
        source.playbackRate.value = playbackRate;
        source.connect(ctx.destination);

        const now = ctx.currentTime;
        if (!scheduledAnyChunk || nextStartTime < now + 0.02) {
          nextStartTime = now + 0.04;
        }

        source.start(nextStartTime);
        nextStartTime += audioBuffer.duration / playbackRate;
        activeStreamSources.push(source);
        lastScheduledSource = source;

        if (!scheduledAnyChunk) {
          scheduledAnyChunk = true;
          startSpeechVisemePulse(trimmed, 30000, companionId);
        }

        source.onended = () => {
          activeStreamSources = activeStreamSources.filter((s) => s !== source);
          if (streamFinished && source === lastScheduledSource) {
            finalizeIfDone();
          }
        };
      };

      const processLine = async (rawLine: string) => {
        const line = rawLine.trim();
        if (!line || genId !== speechGenerationId) return;
        const msg = JSON.parse(line) as {
          type: 'wav' | 'pcm' | 'done' | 'error';
          data?: string;
          mimeType?: string;
          sampleRate?: number;
          code?: string;
        };

        if (msg.type === 'wav' && msg.data) {
          const mimeType = msg.mimeType || 'audio/wav';
          const audioBuffer = base64ToArrayBuffer(msg.data);
          storeMemoryWav(cacheKey, audioBuffer, mimeType);
          void writePersistentWav(cacheKey, audioBuffer, mimeType);
          scheduledAnyChunk = true;
          await playWavBuffer(audioBuffer, mimeType);
          return;
        }

        if (msg.type === 'pcm' && msg.data) {
          if (msg.sampleRate) sampleRate = msg.sampleRate;
          const pcmBytes = new Uint8Array(base64ToArrayBuffer(msg.data));
          rawPcmChunks.push(pcmBytes);
          if (ctx) {
            schedulePcmChunk(pcmBytes, sampleRate);
          }
          return;
        }

        if (msg.type === 'error') {
          throw new Error(msg.code || 'TTS_STREAM_ERROR');
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (genId !== speechGenerationId) {
          void reader.cancel().catch(() => {});
          return;
        }
        if (done) break;
        lineBuffer += decoder.decode(value, { stream: true });
        const lines = lineBuffer.split('\n');
        lineBuffer = lines.pop() ?? '';
        for (const line of lines) {
          await processLine(line);
        }
      }

      if (lineBuffer.trim()) {
        await processLine(lineBuffer);
      }

      if (genId !== speechGenerationId) return;

      if (rawPcmChunks.length > 0) {
        const fullPcm = concatUint8Arrays(rawPcmChunks);
        const fullWav = wrapPcm16AsWav(fullPcm, sampleRate);
        storeMemoryWav(cacheKey, fullWav);
        void writePersistentWav(cacheKey, fullWav);

        if (!ctx) {
          await playWavBuffer(fullWav);
          return;
        }

        streamFinished = true;
        if (!lastScheduledSource || activeStreamSources.length === 0) {
          finalizeIfDone();
        }
      } else if (!scheduledAnyChunk) {
        throw new Error('Empty TTS stream');
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || genId !== speechGenerationId) {
        return;
      }
      if (!scheduledAnyChunk) {
        speakWithBrowserFallback(trimmed, companionId, genId, options?.onEnd);
      }
    }
  })();
}

/**
 * Quietly preloads a short list of key Arabic phrases into memory and Cache API
 * so breathing cues and greetings play with zero latency. Deduplicates requests
 * and backs off immediately if rate-limited.
 */
export function preloadArabicPhrases(
  phrases: string[],
  companionId: CompanionId = activeVoiceCompanion,
  maxItems = 30
): void {
  refreshSpeechVoices();
  if (typeof window === 'undefined' || voiceOfflineMode || !globalVoiceEnabled) return;
  if (Date.now() < prefetchRateLimitedUntil || Date.now() < serverTtsCooldownUntil) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const unique = Array.from(new Set(phrases.map((p) => p.trim()).filter(Boolean))).slice(0, maxItems);
  if (unique.length === 0) return;

  void (async () => {
    for (const phrase of unique) {
      if (voiceOfflineMode || !globalVoiceEnabled || Date.now() < prefetchRateLimitedUntil) break;
      const cacheKey = `${companionId}:${phrase}`;
      if (clientAudioBufferCache.has(cacheKey) || inFlightPrefetchKeys.has(cacheKey)) {
        continue;
      }

      const persisted = await readPersistentWav(cacheKey);
      if (persisted && persisted.buffer.byteLength > 44) {
        storeMemoryWav(cacheKey, persisted.buffer, persisted.mimeType);
        continue;
      }

      inFlightPrefetchKeys.add(cacheKey);
      try {
        const res = await fetch('/api/companion/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: phrase, companionId }),
        });

        if (res.status === 404 || res.status === 429 || res.status === 503) {
          prefetchRateLimitedUntil = Date.now() + (res.status === 429 ? 5 * 60_000 : 2 * 60_000);
          serverTtsCooldownUntil = prefetchRateLimitedUntil;
          break;
        }
        if (!res.ok) continue;
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) continue;

        const mimeType = data.mimeType || 'audio/wav';
        const audioBuffer = base64ToArrayBuffer(data.audioBase64);
        storeMemoryWav(cacheKey, audioBuffer, mimeType);
        void writePersistentWav(cacheKey, audioBuffer, mimeType);
      } catch {
        // Ignore transient prefetch errors
      } finally {
        inFlightPrefetchKeys.delete(cacheKey);
      }

      await new Promise((r) => setTimeout(r, 220));
    }
  })();
}

const STANDARD_SITE_PHRASES: string[] = [
  // Breathing (3-sip & 4-2-6)
  'أنا هنا من أجلكِ، سنهدأ معاً خطوة بخطوة.',
  'رشفة أولى',
  'رشفة ثانية',
  'رشفة ثالثة',
  'أخرجي كل الهواء ببطء',
  'شهيق عميق وهادئ لأربع ثوانٍ',
  'احبسي النفس بهدوء لثانيتين',
  'زفير طويل وبطيء لست ثوانٍ',
  // Grounding 5-4-3-2-1
  'لنبدأ بالتأريض. انظري حولكِ بهدوء وسمّي خمسة أشياء ترينها الآن.',
  'أحسنتِ. الآن لاحظي أربعة أشياء يمكنكِ لمسها والشعور بملمسها.',
  'استمعي بلطف إلى ثلاثة أصوات مختلفة حولكِ في هذه اللحظة.',
  'لاحظي رائحتين حولكِ أو رائحة مريحة تفضلينها.',
  'خطوة أخيرة: لاحظي طعماً واحداً في فمكِ أو اشربي رشفة ماء بارد.',
  'أحسنتِ، أكملتِ تمرين التأريض خمسة أربعة ثلاثة اثنان واحد بنجاح.',
  // DBT Crisis Hub scripts
  'مهارة تيب لتهدئة الجسد سريعاً. أولاً: ضعي ماءً بارداً على وجهكِ لثلاثين ثانية لتهدئة النبض. ثانياً: شدّي عضلات الكتفين لخمس ثوانٍ ثم أرخيها تماماً. ثالثاً: خذي شهيقاً لأربع ثوانٍ وزفيراً بطيئاً لست ثوانٍ.',
  'مهارة ستوب. توقّفي لحظة ولا تتسرّعي في رد الفعل. تراجعي خطوة وخذي نفساً عميقاً. لاحظي ما تشعرين به في جسمكِ وما يدور في ذهنكِ دون حكم. ثم اختاري خطوة صغيرة هادئة ومفيدة الآن.',
  'القلق يشبه موجة في البحر. كلما قاومتِ الموجة اشتد التوتر، وكلما سمحتِ لها بالمرور هدأت أسرع. ردّدي بهدوء: هذا شعور مزعج لكنه آمن وسيمر خلال دقائق.',
];

/**
 * Warms up browser speechSynthesis voices and preloads all standard Arabic
 * greetings, breathing cues, grounding prompts, and DBT scripts at app startup.
 */
export function preloadStandardSitePhrases(
  companionId: CompanionId = activeVoiceCompanion,
  firstName?: string,
  companionName?: string
): void {
  refreshSpeechVoices();
  const dynamicGreeting =
    firstName && companionName
      ? [`مرحباً ${firstName}، أنا ${companionName} وأنا هنا معكِ الآن. خذي نفساً هادئاً وأخبريني بما تشعرين به في هذه اللحظة.`]
      : [];

  const allPhrases = [
    MASCOT_PICKER_GREETING[companionId],
    ...MASCOT_TAP_PHRASES[companionId],
    ...dynamicGreeting,
    ...STANDARD_SITE_PHRASES,
  ];
  preloadArabicPhrases(allPhrases, companionId, allPhrases.length);
}

export function speakMascotTapPhrase(companionId: CompanionId, forceEnabled?: boolean): void {
  const enabled = forceEnabled ?? globalVoiceEnabled;
  if (!enabled) return;
  const phrases = MASCOT_TAP_PHRASES[companionId];
  const idx = phraseCursor[companionId] % phrases.length;
  phraseCursor[companionId] = (idx + 1) % phrases.length;
  speakArabic(phrases[idx], true, { companionId });
}

export function speakMascotGreeting(companionId: CompanionId, forceEnabled?: boolean): void {
  const enabled = forceEnabled ?? globalVoiceEnabled;
  if (!enabled) return;
  speakArabic(MASCOT_PICKER_GREETING[companionId], true, { companionId });
}

export function stopArabicSpeech(): void {
  speechGenerationId += 1;

  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  if (activeStreamSources.length > 0) {
    activeStreamSources.forEach((src) => {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Ignore
      }
    });
    activeStreamSources = [];
  }
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // Ignore
    }
    activeBufferSource = null;
  }
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {
      // Ignore
    }
    activeAudioElement = null;
  }
  stopSpeechVisemePulse();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined' || !('vibrate' in navigator)) {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Gracefully ignore unsupported browsers
  }
}
