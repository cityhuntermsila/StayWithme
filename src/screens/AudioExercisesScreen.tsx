import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { UserProfile } from '../types';
import { CompanionAvatar } from '../components/CompanionAvatar';
import { speakArabic, stopArabicSpeech } from '../utils/voiceAndHaptics';

interface AudioExercisesScreenProps {
  profile: UserProfile;
  onLogAudioCompleted: (title: string) => void;
  onBack: () => void;
}

interface AudioTrack {
  id: string;
  title: string;
  subtitle: string;
  duration: string;
  category: string;
  cues: Array<{ text: string; pauseMs: number }>;
}

const AUDIO_TRACKS: AudioTrack[] = [
  {
    id: 'audio-breathe',
    title: 'تنفّس هادئ دون النظر للشاشة',
    subtitle: 'إيقاع صوتي بطيء (4-2-6) مع رنّة هادئة بين كل مرحلة',
    duration: '2 د',
    category: 'تهدئة فورية',
    cues: [
      { text: 'أغمضي عينيكِ الآن، واتركي الهاتف جانباً. أنتِ آمنة وأنا معكِ.', pauseMs: 2500 },
      { text: 'خذي شهيقاً هادئاً عبر أنفكِ... واحد... اثنان... ثلاثة... أربعة.', pauseMs: 1800 },
      { text: 'احبسي النفس بلطف لثانيتين.', pauseMs: 2000 },
      { text: 'والآن زفير طويل وبطيء عبر الفم... أرخي كتفيكِ مع خروج الهواء.', pauseMs: 4200 },
      { text: 'مرّة أخرى... شهيق عميق وهادئ لأربع ثوانٍ.', pauseMs: 2400 },
      { text: 'احبسي النفس لثانيتين.', pauseMs: 2000 },
      { text: 'وزفير أطول وأبطأ... دعي نبض قلبكِ يهدأ تدريجياً.', pauseMs: 4500 },
      { text: 'أحسنتِ جداً. استمري بهذا الإيقاع اللطيف حتى تشعري بالراحة.', pauseMs: 1500 },
    ],
  },
  {
    id: 'audio-ground',
    title: 'تأريض صوتي بالحواس الخمس',
    subtitle: 'عودة لطيفة للحظة الحالية دون الحاجة للقراءة أو الكتابة',
    duration: '3 د',
    category: 'تأريض',
    cues: [
      { text: 'ضعي قدميكِ بثبات على الأرض، واشعري بثقلهما المستقر تحتكِ.', pauseMs: 3200 },
      { text: 'لاحظي أربعة أشياء يلامسها جسمكِ الآن: المقعد، ملابسكِ، أو برودة الهواء على يديكِ.', pauseMs: 4500 },
      { text: 'الآن استمعي لثلاثة أصوات مختلفة حولكِ... صوت قريب، وصوت بعيد، وصوت أنفاسكِ.', pauseMs: 4500 },
      { text: 'تنفّسي ببطء عبر أنفكِ ولاحظي رائحة المكان أو الهواء المنعش.', pauseMs: 3800 },
      { text: 'أنتِ هنا، في هذا المكان الآمن، وفي هذه اللحظة فقط. موجة الخوف تتراجع الآن.', pauseMs: 2000 },
    ],
  },
  {
    id: 'audio-bodyscan',
    title: 'مسح الجسد وإرخاء التوتر (Body Scan)',
    subtitle: 'تحرير الشدّ العضلي من الفك والكتفين حتى القدمين',
    duration: '3 د',
    category: 'استرخاء جسدي',
    cues: [
      { text: 'اجلسي بوضعية مريحة وأغمضي عينيكِ. سنرخي عضلات جسمكِ عضلة بعد أخرى.', pauseMs: 2800 },
      { text: 'ابدئي بجبهتكِ وفكّكِ... فكّي أسنانكِ بلطف واتركي لسانكِ يستريح.', pauseMs: 3800 },
      { text: 'أنزلي كتفيكِ بعيداً عن أذنيكِ... اشعري بثقلهما يرتخي مع الزفير.', pauseMs: 4000 },
      { text: 'افتحي كفّيكِ بالكامل واتركي أصابعكِ لينة ومسترخية.', pauseMs: 3600 },
      { text: 'لاحظي صدركِ وبطنكِ يرتفعان وينخفضان بهدوء مع كل نفس طبيعي.', pauseMs: 4000 },
      { text: 'أحسنتِ. جسمكِ الآن يستعيد توازنه الهادئ خطوة بخطوة.', pauseMs: 1800 },
    ],
  },
  {
    id: 'audio-wave',
    title: 'طمأنة موجة الهلع — صوت هادئ',
    subtitle: 'رسائل علمية مطمئنة تذكّركِ أن الأعراض مؤقتة وآمنة',
    duration: '2 د',
    category: 'طمأنة',
    cues: [
      { text: 'أعرف أن ما تشعرين به الآن مزعج وقوي، لكنه ليس خطراً على حياتكِ.', pauseMs: 3200 },
      { text: 'قلبُكِ ينبض بسرعة لأن جسمكِ أطلق إنذار حماية مؤقت، وليس لأن قلبكِ سيتوقف.', pauseMs: 3600 },
      { text: 'موجة الهلع لها قمة ثم تهبط دائماً وحدها... جسمكِ لا يستطيع البقاء في هذا التوتر طويلاً.', pauseMs: 3800 },
      { text: 'لستِ مضطرة لمحاربة الشعور... اسمحي للموجة أن تمر بينما تتنفسين ببطء.', pauseMs: 3500 },
      { text: 'كل دقيقة تمر تقرّبكِ من الهدوء. أنتِ تفعلين رائعاً الآن.', pauseMs: 1800 },
    ],
  },
];

function playGentleChime(enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(432, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.75);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.8);
  } catch {
    // Ignore autoplay restriction
  }
}

export const AudioExercisesScreen: React.FC<AudioExercisesScreenProps> = ({
  profile,
  onLogAudioCompleted,
  onBack,
}) => {
  const [selectedId, setSelectedId] = useState<string>(AUDIO_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [cueIndex, setCueIndex] = useState(0);
  const [chimeEnabled, setChimeEnabled] = useState(true);

  const timerRef = useRef<number | null>(null);
  const activeTrack = AUDIO_TRACKS.find((t) => t.id === selectedId) || AUDIO_TRACKS[0];

  const clearScheduled = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    stopArabicSpeech();
  };

  useEffect(() => {
    return () => clearScheduled();
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      clearScheduled();
      return;
    }

    const cue = activeTrack.cues[cueIndex];
    if (!cue) {
      setIsPlaying(false);
      onLogAudioCompleted(activeTrack.title);
      return;
    }

    playGentleChime(chimeEnabled);

    const scheduleNext = () => {
      timerRef.current = window.setTimeout(() => {
        if (cueIndex < activeTrack.cues.length - 1) {
          setCueIndex((i) => i + 1);
        } else {
          setIsPlaying(false);
          setCueIndex(0);
          onLogAudioCompleted(activeTrack.title);
        }
      }, cue.pauseMs);
    };

    speakArabic(cue.text, true, {
      companionId: profile.companion,
      onEnd: scheduleNext,
    });

    return () => clearScheduled();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, cueIndex, selectedId]);

  const handleSelectTrack = (id: string) => {
    clearScheduled();
    setSelectedId(id);
    setCueIndex(0);
    setIsPlaying(false);
  };

  const progressPct = Math.round(((cueIndex + 1) / activeTrack.cues.length) * 100);

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-ink)]">تمارين صوتية للتهدئة</h1>
          <p className="text-xs text-[var(--c-muted)] mt-0.5">
            أغمضي عينيكِ واتبعي الصوت الهادئ دون الحاجة لقراءة الشاشة
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            clearScheduled();
            onBack();
          }}
          aria-label="العودة"
          className="w-11 h-11 rounded-full bg-white shadow-xs border border-[var(--c-border)] flex items-center justify-center text-[var(--c-ink)] hover:bg-[var(--c-soft)]"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </header>

      {/* Eyes-Closed Calm Audio Player Card */}
      <section
        aria-label="مشغّل التمرين الصوتي"
        className="bg-[var(--c-dark)] text-white rounded-[26px] p-5 shadow-md space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <CompanionAvatar
              companion={profile.companion}
              mood="calm"
              action={isPlaying ? 'idle' : 'sleep'}
              size={52}
            />
            <div className="min-w-0">
              <div className="text-xs text-[var(--c-dark-accent)]">{activeTrack.category}</div>
              <h2 className="text-base font-bold text-white truncate">{activeTrack.title}</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setChimeEnabled((v) => !v)}
            aria-label={chimeEnabled ? 'كتم الرنّة الهادئة' : 'تفعيل الرنّة الهادئة'}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-[var(--c-dark-accent)] shrink-0"
          >
            {chimeEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>

        {/* Live Spoken Cue Caption (Large, High Contrast) */}
        <div className="bg-[var(--c-dark-2)] rounded-2xl p-4 min-h-[96px] flex items-center justify-center text-center">
          <p className="text-sm sm:text-base text-[var(--c-dark-text)] leading-relaxed font-medium">
            {activeTrack.cues[cueIndex]?.text}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#39B2B8] rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[var(--c-border-soft)] tabular-nums-western">
            <span>
              الفقرة {cueIndex + 1} من {activeTrack.cues.length}
            </span>
            <span>المدة التقديرية: {activeTrack.duration}</span>
          </div>
        </div>

        {/* Large Eyes-Closed Controls */}
        <div className="flex items-center justify-center gap-5 pt-1">
          <button
            type="button"
            onClick={() => {
              clearScheduled();
              setCueIndex(0);
              setIsPlaying(true);
            }}
            aria-label="إعادة من البداية"
            className="w-12 h-12 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل التمرين الصوتي'}
            className="w-20 h-20 rounded-full bg-[var(--c-calm)] hover:bg-[#27949C] active:scale-95 text-white flex items-center justify-center shadow-lg shadow-[var(--c-calm)]/40 transition-all"
          >
            {isPlaying ? (
              <Pause className="w-9 h-9 fill-white" />
            ) : (
              <Play className="w-9 h-9 fill-white mr-[-3px]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              clearScheduled();
              setCueIndex((i) => (i + 1) % activeTrack.cues.length);
            }}
            aria-label="الفقرة التالية"
            className="w-12 h-12 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <SkipForward className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* Track List */}
      <section aria-label="مكتبة التمارين الصوتية" className="space-y-2.5">
        <h3 className="text-sm font-bold text-[var(--c-ink)]">اختاري التمرين المناسب لكِ</h3>
        {AUDIO_TRACKS.map((track) => {
          const isSelected = track.id === selectedId;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => handleSelectTrack(track.id)}
              className={`w-full min-h-[72px] rounded-[20px] p-3.5 text-right flex items-center justify-between gap-3 transition-all border ${
                isSelected
                  ? 'bg-[var(--c-calm-soft)] border-[var(--c-calm)] text-[var(--c-ink)]'
                  : 'bg-white border-[var(--c-border)] text-[var(--c-ink)] hover:bg-[var(--c-recessed)]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-[var(--c-calm)] text-white' : 'bg-[var(--c-soft)] text-[var(--c-accent)]'
                  }`}
                >
                  <Headphones className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold leading-snug">{track.title}</div>
                  <div className="text-xs text-[var(--c-muted)] mt-0.5 line-clamp-1">{track.subtitle}</div>
                </div>
              </div>
              <span className="text-xs font-bold text-[var(--c-calm)] tabular-nums-western shrink-0">
                {track.duration}
              </span>
            </button>
          );
        })}
      </section>
    </div>
  );
};
