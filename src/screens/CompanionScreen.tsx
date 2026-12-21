import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Mic,
  MicOff,
  PhoneCall,
  Send,
  Square,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wind,
} from 'lucide-react';
import {
  AppScreen,
  BiometricSnapshot,
  ChatMessage,
  COMPANIONS,
  UserProfile,
} from '../types';
import { CompanionAvatar } from '../components/CompanionAvatar';
import {
  anonymizeMessage,
  computeNextPfaPhase,
  extractIntensityFromText,
  generateOfflinePfaReply,
  PFA_PHASES,
  runLocalSafetyDetectors,
} from '../engine/safetyAndPfaEngine';
import { speakArabic, stopArabicSpeech, subscribeSpeechState } from '../utils/voiceAndHaptics';

interface CompanionScreenProps {
  profile: UserProfile;
  snapshot: BiometricSnapshot;
  onToggleTts: () => void;
  onToggleOffline: () => void;
  onSaveChatEpisode: (data: {
    intensity: number;
    trigger: string;
    automaticThought?: string;
  }) => void;
  onNavigate: (screen: AppScreen) => void;
  onBack: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous?: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const CompanionScreen: React.FC<CompanionScreenProps> = ({
  profile,
  snapshot,
  onToggleTts,
  onToggleOffline,
  onSaveChatEpisode,
  onNavigate,
  onBack,
}) => {
  const companion = COMPANIONS[profile.companion];
  const [phase, setPhase] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(1);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-1',
      role: 'assistant',
      text: `مرحباً ${profile.firstName}، أنا ${companion.name} وأنا هنا معكِ الآن. خذي نفساً هادئاً وأخبريني بما تشعرين به في هذه اللحظة.`,
      timestamp: new Date().toISOString(),
      provider: 'offline',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isCompanionSpeaking, setIsCompanionSpeaking] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [safetyAlert, setSafetyAlert] = useState<'none' | 'suicide' | 'medical'>('none');
  const [capturedIntensity, setCapturedIntensity] = useState<number>(6);
  const [capturedThought, setCapturedThought] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseInputBeforeMicRef = useRef<string>('');
  const welcomeSpokenRef = useRef(false);

  useEffect(() => {
    return subscribeSpeechState((state) => {
      setIsCompanionSpeaking(state.isSpeaking);
    });
  }, []);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Automatically stream and speak the welcome greeting when opening the chat screen
  useEffect(() => {
    if (!welcomeSpokenRef.current && profile.settings.ttsEnabled) {
      const firstAssistant = messages.find((m) => m.role === 'assistant');
      if (firstAssistant) {
        welcomeSpokenRef.current = true;
        speakArabic(firstAssistant.text, true, { companionId: profile.companion });
      }
    }

    return () => {
      stopArabicSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    // Quick navigation shortcuts from quick replies
    if (trimmed.includes('التنفس 4-2-6')) {
      onNavigate('breathe');
      return;
    }
    if (trimmed.includes('التأريض 5-4-3-2-1')) {
      onNavigate('ground');
      return;
    }
    if (trimmed.includes('احفظي الجلسة')) {
      onSaveChatEpisode({
        intensity: capturedIntensity,
        trigger: 'جلسة حوار مع المرافق (7 مراحل)',
        automaticThought: capturedThought || undefined,
      });
      setSavedNotice(true);
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputText('');

    // Extract clinical metadata locally
    const parsedIntensity = extractIntensityFromText(trimmed);
    if (parsedIntensity !== null) setCapturedIntensity(parsedIntensity);
    if (phase === 4 && !capturedThought) {
      setCapturedThought(trimmed.slice(0, 70));
    }

    // 1. MANDATORY LOCAL SAFETY REGEX CHECK BEFORE ANY LLM CALL
    const safety = runLocalSafetyDetectors(trimmed);
    if (safety.type !== 'none') {
      setSafetyAlert(safety.type);
      const crisisMsg: ChatMessage = {
        id: `s-${Date.now()}`,
        role: 'assistant',
        text: safety.fixedReply,
        timestamp: new Date().toISOString(),
        provider: 'safety',
      };
      setMessages((prev) => [...prev, crisisMsg]);
      speakArabic(safety.fixedReply, profile.settings.ttsEnabled);
      if (safety.type === 'suicide') {
        window.setTimeout(() => onNavigate('sos'), 1800);
      }
      return;
    }

    const nextPhase = computeNextPfaPhase(phase, trimmed);
    setPhase(nextPhase);

    // 2. OFFLINE MODE OR SERVER GEMINI PROXY WITH SEAMLESS FALLBACK
    if (profile.settings.offlineOnly || !navigator.onLine) {
      const offlineReply = generateOfflinePfaReply(nextPhase, trimmed, snapshot.heartRateBpm);
      setMessages((prev) => [
        ...prev,
        {
          id: `o-${Date.now()}`,
          role: 'assistant',
          text: offlineReply,
          timestamp: new Date().toISOString(),
          provider: 'offline',
        },
      ]);
      speakArabic(offlineReply, profile.settings.ttsEnabled);
      return;
    }

    setIsLoading(true);
    try {
      const anonymized = anonymizeMessage(trimmed, profile.firstName);
      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.role,
        text: anonymizeMessage(m.text, profile.firstName),
      }));

      const res = await fetch('/api/companion/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: anonymized,
          history: historyPayload,
          phase: nextPhase,
          companionName: companion.name,
          heartRate: snapshot.heartRateBpm,
        }),
      });

      if (!res.ok) throw new Error('Proxy fallback');
      const data = (await res.json()) as { reply?: string };
      const replyText =
        data.reply?.trim() || generateOfflinePfaReply(nextPhase, trimmed, snapshot.heartRateBpm);

      setMessages((prev) => [
        ...prev,
        {
          id: `g-${Date.now()}`,
          role: 'assistant',
          text: replyText,
          timestamp: new Date().toISOString(),
          provider: data.reply ? 'gemini' : 'offline',
        },
      ]);
      speakArabic(replyText, profile.settings.ttsEnabled);
    } catch {
      const offlineReply = generateOfflinePfaReply(nextPhase, trimmed, snapshot.heartRateBpm);
      setMessages((prev) => [
        ...prev,
        {
          id: `of-${Date.now()}`,
          role: 'assistant',
          text: offlineReply,
          timestamp: new Date().toISOString(),
          provider: 'offline',
        },
      ]);
      speakArabic(offlineReply, profile.settings.ttsEnabled);
    } finally {
      setIsLoading(false);
    }
  };

  const startSpeechRecognition = (
    SpeechRec: new () => SpeechRecognitionLike,
    lang: string,
    allowFallback: boolean
  ) => {
    const recognition = new SpeechRec();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const part = res[0]?.transcript || '';
        if (res.isFinal) {
          finalTranscript += part;
        } else {
          interimTranscript += part;
        }
      }
      const combined = `${finalTranscript}${interimTranscript}`.trim();
      const base = baseInputBeforeMicRef.current;
      setInputText(base && combined ? `${base} ${combined}` : combined || base);
    };

    recognition.onerror = (event) => {
      const code = event?.error || '';
      if (code === 'language-not-supported' && allowFallback) {
        startSpeechRecognition(SpeechRec, 'ar-SA', false);
        return;
      }
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setSpeechError('يرجى السماح بالوصول إلى الميكروفون من إعدادات المتصفح.');
      } else if (code === 'no-speech') {
        setSpeechError('لم يُلتقط صوت واضح، حاولي التحدّث قريباً من الميكروفون.');
      } else if (code !== 'aborted') {
        setSpeechError('تعذّر الإدخال الصوتي حالياً، يمكنكِ الكتابة مباشرة.');
      }
      setIsListening(false);
    };

    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const toggleSpeechInput = () => {
    setSpeechError(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechError('الإدخال الصوتي غير مدعوم في هذا المتصفح (جرّبي Chrome أو Edge).');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    stopArabicSpeech();
    baseInputBeforeMicRef.current = inputText.trim();
    startSpeechRecognition(SpeechRec, 'ar-DZ', true);
  };

  const currentPhaseMeta = PFA_PHASES[phase];

  return (
    <div className="h-[calc(100dvh-66px)] lg:h-[714px] flex flex-col bg-[var(--c-canvas)] overflow-hidden">
      {/* Slim Header */}
      <header className="bg-white border-b border-[var(--c-border)] px-4 pt-3 pb-2.5 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[var(--c-ink)] leading-tight">
              تحدّث مع {companion.name}
            </h1>
            <p className="text-[11px] font-medium text-[#1E7A4C] tabular-nums-western">
              معكِ الآن · النبض {snapshot.heartRateBpm}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTts}
              title={profile.settings.ttsEnabled ? 'كتم صوت المرافق' : 'تفعيل صوت المرافق'}
              aria-label={profile.settings.ttsEnabled ? 'كتم صوت المرافق' : 'تفعيل صوت المرافق'}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                profile.settings.ttsEnabled
                  ? 'bg-[var(--c-soft)] text-[var(--c-accent)]'
                  : 'bg-[var(--c-recessed)] text-[var(--c-muted)]'
              }`}
            >
              {profile.settings.ttsEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleOffline}
              title={profile.settings.offlineOnly ? 'الوضع دون إنترنت مفعّل' : 'متصل بالذكاء الاصطناعي'}
              className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors ${
                profile.settings.offlineOnly
                  ? 'bg-[var(--c-soft)] text-[var(--c-accent)]'
                  : 'bg-[var(--c-recessed)] text-[var(--c-muted)] hover:bg-[var(--c-soft)]'
              }`}
            >
              {profile.settings.offlineOnly ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-[var(--c-accent)]" />
                  <span>دون نت</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5 text-[var(--c-calm)]" />
                  <span>مباشر</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBack}
              aria-label="العودة"
              className="w-9 h-9 rounded-full bg-[var(--c-recessed)] hover:bg-[var(--c-soft)] flex items-center justify-center text-[var(--c-ink)]"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 7-Phase Progress Bar */}
        <div className="space-y-1">
          <div className="grid grid-cols-7 gap-1.5" aria-label={`المرحلة ${phase} من 7`}>
            {[1, 2, 3, 4, 5, 6, 7].map((step) => (
              <span
                key={step}
                className={`h-1.5 rounded-full transition-colors ${
                  step <= phase ? 'bg-[var(--c-accent)]' : 'bg-[var(--c-border)]'
                }`}
              />
            ))}
          </div>
          <p className="text-[11px] text-[var(--c-muted)] tabular-nums-western">
            المرحلة {phase} من 7: {currentPhaseMeta.title}
          </p>
        </div>
      </header>

      {/* Pinned Centered Enlarged Mascot Stage — Always Visible */}
      <section
        aria-label={companion.name}
        className="shrink-0 relative flex flex-col items-center justify-center py-3 px-4 bg-gradient-to-b from-white via-[var(--c-soft)]/55 to-[var(--c-canvas)] border-b border-[var(--c-border)]/70"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute w-40 h-40 rounded-full bg-[var(--c-accent)]/10 blur-2xl"
        />
        <div className="relative flex items-center justify-center w-[152px] h-[152px] rounded-full bg-white/75 ring-1 ring-[var(--c-border)]/80 shadow-[0_10px_28px_rgba(15,27,56,0.07)]">
          <CompanionAvatar
            companion={profile.companion}
            mood={safetyAlert !== 'none' ? 'worried' : isListening ? 'happy' : 'calm'}
            action={isLoading ? 'active' : isListening ? 'wave' : 'idle'}
            size={136}
          />
        </div>
        <div className="relative mt-2 flex items-center gap-2">
          <p className="text-[11px] font-medium text-[var(--c-muted)]">
            {isListening
              ? `${companion.name} تستمع إليكِ الآن...`
              : isCompanionSpeaking
                ? `${companion.name} تتحدّث الآن...`
                : isLoading
                  ? `${companion.name} تفكّر في ردٍّ لطيف...`
                  : `اضغطي على ${companion.name} للاستماع لصوتها`}
          </p>
          {isCompanionSpeaking && (
            <button
              type="button"
              onClick={stopArabicSpeech}
              aria-label="إيقاف الصوت"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--c-soft)] text-[var(--c-accent)] text-[11px] font-semibold hover:bg-[var(--c-soft-hover)] transition-colors"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              <span>إيقاف</span>
            </button>
          )}
        </div>
      </section>

      {/* Safety Escalation Banner when triggered */}
      {safetyAlert !== 'none' && (
        <div className="mx-4 mt-3 bg-[#FCE7DF] border border-[#F2C3B2] rounded-2xl p-3 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs font-bold text-[#982E0E] leading-snug">
            {safetyAlert === 'suicide'
              ? 'سلامتكِ أولوية قصوى الآن — تواصلي مع الطوارئ فوراً.'
              : 'أعراض تستدعي تقييماً طبياً — اتصلي بالحماية المدنية 14.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('sos')}
            className="min-h-[40px] px-3 rounded-xl bg-[#B83B14] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>الطوارئ</span>
          </button>
        </div>
      )}

      {/* Messages Feed — Scrolls strictly underneath the pinned mascot */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 space-y-3">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[84%] rounded-[20px] px-4 py-3 text-sm leading-relaxed shadow-xs ${
                  isUser
                    ? 'bg-[var(--c-accent)] text-white rounded-bl-md'
                    : msg.provider === 'safety'
                      ? 'bg-[#FCE7DF] text-[#982E0E] border border-[#F2C3B2] rounded-br-md font-medium'
                      : 'bg-white text-[var(--c-ink)] border border-[var(--c-border)] rounded-br-md'
                }`}
              >
                <p>{msg.text}</p>
                {!isUser && (
                  <button
                    type="button"
                    onClick={() => speakArabic(msg.text, true, { companionId: profile.companion })}
                    aria-label={`الاستماع بصوت ${companion.name}`}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--c-accent)] hover:underline"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>استماع بصوت {companion.name}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white border border-[var(--c-border)] rounded-[20px] px-4 py-3 text-xs text-[var(--c-muted)]">
              {companion.name} تكتب بهدوء...
            </div>
          </div>
        )}

        {savedNotice && (
          <div className="bg-[#EAF7F0] text-[#1E7A4C] rounded-xl px-3.5 py-2 text-xs font-semibold text-center">
            تم حفظ ملخّص الجلسة في سجلّكِ المحلي.
          </div>
        )}

        {/* Contextual Quick Replies */}
        <div className="flex flex-wrap gap-2 pt-1">
          {currentPhaseMeta.quickReplies.map((reply) => (
            <button
              key={reply}
              type="button"
              onClick={() => sendMessage(reply)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-white border border-[var(--c-accent)] text-[var(--c-accent)] hover:bg-[var(--c-soft)] text-xs font-semibold transition-colors"
            >
              {reply}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onNavigate('breathe')}
            className="min-h-[40px] px-3 py-1.5 rounded-full bg-[var(--c-calm-soft)] text-[var(--c-calm-hover)] text-xs font-semibold flex items-center gap-1"
          >
            <Wind className="w-3.5 h-3.5 text-[var(--c-calm)]" />
            <span>تنفّس 4-2-6</span>
          </button>
        </div>

        <div ref={listEndRef} />
      </div>

      {/* Input Bar + Permanent Clinical Disclaimer */}
      <div className="bg-white border-t border-[var(--c-border)] px-3 pt-2.5 pb-2 space-y-2 shrink-0">
        {speechError && (
          <p className="text-[11px] text-center font-medium text-[#982E0E] bg-[#FCE7DF] rounded-xl px-3 py-1.5">
            {speechError}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(inputText);
          }}
          className="flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleSpeechInput}
            aria-label={isListening ? 'إيقاف التسجيل الصوتي' : 'إدخال صوتي بالعربية'}
            className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-all ${
              isListening
                ? 'bg-[#B83B14] text-white ring-4 ring-[#B83B14]/25 animate-pulse'
                : 'bg-[var(--c-soft)] text-[var(--c-accent)] hover:bg-[var(--c-soft-hover)]'
            }`}
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="اكتبي ما تشعرين به..."
            className="flex-1 min-h-[44px] px-4 rounded-full bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm text-[var(--c-ink)] placeholder:text-[var(--c-muted)] focus:outline-2 focus:outline-[var(--c-accent)]"
          />

          <button
            type="submit"
            disabled={!inputText.trim() || isLoading}
            aria-label="إرسال"
            className="w-11 h-11 rounded-full bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        <p className="text-[11px] text-center text-[var(--c-muted)]">
          مرافقي لا يعوّض الأخصائي النفسي · في خطر؟ اضغطي «الطوارئ»
        </p>
      </div>
    </div>
  );
};
