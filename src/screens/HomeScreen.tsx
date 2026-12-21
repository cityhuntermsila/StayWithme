import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  Eye,
  Headphones,
  Heart,
  MessageSquare,
  NotebookPen,
  Settings,
  TrendingUp,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  AppScreen,
  BiometricSnapshot,
  COMPANIONS,
  DAILY_TIPS,
  PanicEpisode,
  UserProfile,
} from '../types';
import { CompanionAvatar } from '../components/CompanionAvatar';
import { speakArabic, speakMascotGreeting, stopArabicSpeech } from '../utils/voiceAndHaptics';

interface HomeScreenProps {
  profile: UserProfile;
  snapshot: BiometricSnapshot;
  episodes: PanicEpisode[];
  completedChaptersCount: number;
  onStartPanicFlow: () => void;
  onOpenDailyMood: () => void;
  onNavigate: (screen: AppScreen) => void;
  onOpenSettings: () => void;
  onToggleTts: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  snapshot,
  episodes,
  completedChaptersCount,
  onStartPanicFlow,
  onOpenDailyMood,
  onNavigate,
  onOpenSettings,
  onToggleTts,
}) => {
  const [tipIndex, setTipIndex] = useState(0);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    return hour < 13 ? 'صباح الخير' : 'مساء الخير';
  }, []);

  const companionMeta = COMPANIONS[profile.companion];
  const companionMood =
    snapshot.state === 'alert' ? 'worried' : 'calm';

  const statusLabel =
    !snapshot.watchConnected
      ? 'الساعة غير متصلة'
      : snapshot.state === 'alert'
        ? 'الحالة: ارتفاع مفاجئ'
        : snapshot.state === 'exercise'
          ? 'الحالة: نشاط بدني'
          : 'الحالة: هادئ';

  // Build SVG polyline from real-time waveform buffer
  const waveformPoints = useMemo(() => {
    const pts = snapshot.waveform;
    const width = 300;
    const midY = 20;
    const step = width / Math.max(1, pts.length - 1);
    return pts
      .map((v, i) => {
        const x = (i * step).toFixed(1);
        const y = Math.max(3, Math.min(37, midY - v * 1.45)).toFixed(1);
        return `${x},${y}`;
      })
      .join(' ');
  }, [snapshot.waveform]);

  const weeklySummary = useMemo(() => {
    const count = episodes.length;
    if (count === 0) return 'لا توجد نوبات مسجّلة';
    if (count === 1) return 'نوبة واحدة مسجّلة';
    if (count === 2) return 'نوبتان مسجّلتان';
    return `${count} نوبات مسجّلة`;
  }, [episodes.length]);

  const currentTip = DAILY_TIPS[tipIndex];

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0">
            <CompanionAvatar companion={profile.companion} mood={companionMood} size={62} />
          </div>
          <div className="min-w-0">
            <p className="text-sm text-[var(--c-muted)] leading-tight">{greeting}</p>
            <h1 className="text-2xl font-bold text-[var(--c-ink)] truncate leading-snug">
              {profile.firstName || 'هبة'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const willEnable = !profile.settings.ttsEnabled;
              onToggleTts();
              if (willEnable) {
                speakMascotGreeting(profile.companion, true);
              } else {
                stopArabicSpeech();
              }
            }}
            aria-label={profile.settings.ttsEnabled ? 'كتم صوت المرافق' : 'تفعيل صوت المرافق'}
            title={profile.settings.ttsEnabled ? 'صوت المرافق مفعّل' : 'صوت المرافق مكتوم'}
            className={`w-11 h-11 rounded-full shadow-xs border flex items-center justify-center transition-colors ${
              profile.settings.ttsEnabled
                ? 'bg-[var(--c-soft)] border-[var(--c-border-soft)] text-[var(--c-accent)] hover:bg-[var(--c-soft-hover)]'
                : 'bg-white border-[var(--c-border)] text-[var(--c-muted)] hover:bg-[var(--c-soft)]'
            }`}
          >
            {profile.settings.ttsEnabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="الإعدادات"
            className="w-11 h-11 rounded-full bg-white shadow-xs border border-[var(--c-border)] flex items-center justify-center text-[var(--c-ink)] hover:bg-[var(--c-soft)] transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Warm Peach Live Biometrics Card */}
      <section
        aria-label="القياسات الحيوية المباشرة من الساعة"
        className="bg-[var(--c-soft)] border border-[var(--c-border-soft)] text-[var(--c-ink)] rounded-[22px] p-4 shadow-xs space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--c-ink)]">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                snapshot.watchConnected ? 'bg-[#1E7A4C]' : 'bg-[#B83B14]'
              }`}
              aria-hidden="true"
            />
            <span className="tabular-nums-western font-semibold">
              {snapshot.watchConnected
                ? `الساعة متصلة · بطارية ${snapshot.watchBatteryPct}%`
                : 'الساعة منفصلة · الوضع اليدوي'}
            </span>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
              snapshot.state === 'alert'
                ? 'bg-[#B83B14]/15 text-[#982E0E]'
                : 'bg-white/85 text-[var(--c-ink)]'
            }`}
          >
            {statusLabel}
          </span>
        </div>

        {/* 3 recessed biometric tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-white/85 rounded-2xl px-2.5 py-3 text-center">
            <div className="text-xs font-medium text-[var(--c-muted)]">النبض</div>
            <div
              className={`mt-1 text-2xl font-bold tabular-nums-western leading-none ${
                snapshot.state === 'alert' ? 'text-[#B83B14]' : 'text-[var(--c-ink)]'
              }`}
            >
              {snapshot.watchConnected ? snapshot.heartRateBpm : '--'}
            </div>
            <div className="mt-1 text-[11px] text-[var(--c-muted)]">نبضة/د</div>
          </div>

          <div className="bg-white/85 rounded-2xl px-2.5 py-3 text-center">
            <div className="text-xs font-medium text-[var(--c-muted)]">التعرّق</div>
            <div
              className={`mt-1 text-2xl font-bold tabular-nums-western leading-none ${
                snapshot.state === 'alert' ? 'text-[#B83B14]' : 'text-[var(--c-ink)]'
              }`}
            >
              {snapshot.watchConnected ? snapshot.gsrMicroSiemens.toFixed(1) : '--'}
            </div>
            <div className="mt-1 text-[11px] text-[var(--c-muted)]" dir="ltr">
              µS
            </div>
          </div>

          <div className="bg-white/85 rounded-2xl px-2.5 py-3 text-center">
            <div className="text-xs font-medium text-[var(--c-muted)]">الحرارة</div>
            <div className="mt-1 text-2xl font-bold tabular-nums-western leading-none text-[var(--c-ink)]">
              {snapshot.watchConnected ? snapshot.skinTempC.toFixed(1) : '--'}
            </div>
            <div className="mt-1 text-[11px] text-[var(--c-muted)]" dir="ltr">
              °C
            </div>
          </div>
        </div>

        {/* Live Mini Waveform */}
        <div className="pt-0.5">
          <svg
            viewBox="0 0 300 40"
            className="w-full h-9 overflow-visible"
            aria-label="منحنى النبض المباشر"
          >
            <polyline
              fill="none"
              stroke={snapshot.state === 'alert' ? '#B83B14' : 'var(--c-accent)'}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={waveformPoints}
            />
          </svg>
        </div>
      </section>

      {/* Primary Companion Crisis Button in DBT-Mind Terracotta */}
      <button
        type="button"
        onClick={onStartPanicFlow}
        className="w-full min-h-[82px] bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] active:scale-[0.99] text-white rounded-[22px] px-5 py-4 flex items-center gap-4 text-right shadow-md shadow-[var(--c-accent)]/25 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-accent)]"
      >
        <span className="w-12 h-12 rounded-full bg-white/18 flex items-center justify-center shrink-0">
          <Heart className="w-6 h-6 text-white" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-xl font-bold leading-snug">رافقني</div>
          <div className="text-sm text-white/90 mt-0.5">مقياس الشدّة 0–10 وفضاء الأزمة</div>
        </div>
      </button>

      {/* 1-Minute Daily Mood & Anticipatory Anxiety Check-in */}
      <button
        type="button"
        onClick={onOpenDailyMood}
        className="w-full bg-white hover:bg-[var(--c-recessed)] rounded-[18px] px-4 py-3 border border-[var(--c-border)] shadow-xs flex items-center justify-between gap-3 text-right transition-colors min-h-[58px]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[var(--c-soft)] text-[var(--c-accent)] flex items-center justify-center shrink-0">
            <NotebookPen className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[var(--c-ink)]">بطاقة مزاج اليوم</div>
            <div className="text-xs text-[var(--c-muted)] truncate">المزاج وقلق الترقّب · دقيقة واحدة</div>
          </div>
        </div>
        <span className="text-xs font-bold text-[var(--c-accent)] shrink-0">تعبئة</span>
      </button>

      {/* 2x2 Quick Shortcuts Grid */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('breathe')}
          className="bg-white hover:bg-[var(--c-recessed)] active:scale-[0.99] rounded-[20px] p-4 text-right shadow-xs border border-[var(--c-border)] transition-all min-h-[108px] flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-[var(--c-calm)]"
        >
          <span className="w-10 h-10 rounded-xl bg-[var(--c-calm-soft)] text-[var(--c-calm)] flex items-center justify-center">
            <Wind className="w-5 h-5" />
          </span>
          <div className="mt-3">
            <div className="text-base font-bold text-[var(--c-ink)] tabular-nums-western">تنفّس 4-2-6</div>
            <div className="text-xs text-[var(--c-muted)] mt-0.5">دقيقتان للتهدئة</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ground')}
          className="bg-white hover:bg-[var(--c-recessed)] active:scale-[0.99] rounded-[20px] p-4 text-right shadow-xs border border-[var(--c-border)] transition-all min-h-[108px] flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-[var(--c-calm)]"
        >
          <span className="w-10 h-10 rounded-xl bg-[var(--c-calm-soft)] text-[var(--c-calm)] flex items-center justify-center">
            <Eye className="w-5 h-5" />
          </span>
          <div className="mt-3">
            <div className="text-base font-bold text-[var(--c-ink)] tabular-nums-western">تأريض 5-4-3-2-1</div>
            <div className="text-xs text-[var(--c-muted)] mt-0.5">عُد إلى اللحظة</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('companion')}
          className="bg-white hover:bg-[var(--c-recessed)] active:scale-[0.99] rounded-[20px] p-4 text-right shadow-xs border border-[var(--c-border)] transition-all min-h-[108px] flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-[var(--c-accent)]"
        >
          <span className="w-10 h-10 rounded-xl bg-[var(--c-soft)] text-[var(--c-accent)] flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </span>
          <div className="mt-3">
            <div className="text-base font-bold text-[var(--c-ink)]">تحدّث مع {companionMeta.name}</div>
            <div className="text-xs text-[var(--c-muted)] mt-0.5">ما الذي يقلقك؟</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('journal')}
          className="bg-white hover:bg-[var(--c-recessed)] active:scale-[0.99] rounded-[20px] p-4 text-right shadow-xs border border-[var(--c-border)] transition-all min-h-[108px] flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-[var(--c-accent)]"
        >
          <span className="w-10 h-10 rounded-xl bg-[#FEF4DC] text-[#B57208] flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </span>
          <div className="mt-3">
            <div className="text-base font-bold text-[var(--c-ink)]">سجلّي</div>
            <div className="text-xs text-[var(--c-muted)] mt-0.5 tabular-nums-western">{weeklySummary}</div>
          </div>
        </button>
      </div>

      {/* 3-Card Clinical Companion Strip: Learn (Amber), Audio (Teal), Crisis Plan (Terracotta) */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate('psychoeducation')}
          className="bg-white hover:bg-[var(--c-recessed)] rounded-[18px] p-3 text-right border border-[var(--c-border)] shadow-xs flex flex-col justify-between min-h-[96px] transition-colors"
        >
          <span className="w-8 h-8 rounded-lg bg-[#FEF4DC] text-[#B57208] flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </span>
          <div className="mt-2">
            <div className="text-xs font-bold text-[var(--c-ink)] leading-snug">افهم نوبتك</div>
            <div className="text-[11px] text-[var(--c-muted)] mt-0.5 tabular-nums-western">
              {completedChaptersCount}/6 فصول
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('audioExercises')}
          className="bg-white hover:bg-[var(--c-recessed)] rounded-[18px] p-3 text-right border border-[var(--c-border)] shadow-xs flex flex-col justify-between min-h-[96px] transition-colors"
        >
          <span className="w-8 h-8 rounded-lg bg-[var(--c-calm-soft)] text-[var(--c-calm)] flex items-center justify-center">
            <Headphones className="w-4 h-4" />
          </span>
          <div className="mt-2">
            <div className="text-xs font-bold text-[var(--c-ink)] leading-snug">تمارين صوتية</div>
            <div className="text-[11px] text-[var(--c-muted)] mt-0.5">دون قراءة</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('crisisPlan')}
          className="bg-white hover:bg-[var(--c-recessed)] rounded-[18px] p-3 text-right border border-[var(--c-border)] shadow-xs flex flex-col justify-between min-h-[96px] transition-colors"
        >
          <span className="w-8 h-8 rounded-lg bg-[var(--c-soft)] text-[var(--c-accent)] flex items-center justify-center">
            <ClipboardList className="w-4 h-4" />
          </span>
          <div className="mt-2">
            <div className="text-xs font-bold text-[var(--c-ink)] leading-snug">خطتي للأزمات</div>
            <div className="text-[11px] text-[var(--c-muted)] mt-0.5">مُعدّة مسبقاً</div>
          </div>
        </button>
      </div>

      {/* Daily Clinical Tip Banner */}
      <div className="w-full bg-[var(--c-soft)] rounded-[20px] px-4 py-3.5 flex items-center gap-3 min-h-[76px]">
        <div className="shrink-0">
          <CompanionAvatar companion="hakim" mood="calm" listenToSpeech={true} interactive={false} size={52} />
        </div>
        <button
          type="button"
          onClick={() => setTipIndex((i) => (i + 1) % DAILY_TIPS.length)}
          className="flex-1 text-right text-sm text-[var(--c-ink)] leading-relaxed hover:opacity-85 transition-opacity"
          aria-label="نصيحة اليوم - اضغط لعرض نصيحة أخرى"
        >
          {currentTip.text}
        </button>
        <button
          type="button"
          onClick={() => speakArabic(currentTip.text, true, { companionId: 'hakim' })}
          aria-label="الاستماع لنصيحة اليوم بصوت حكيم"
          className="w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-[var(--c-border)] flex items-center justify-center text-[var(--c-accent)] shrink-0 transition-colors"
        >
          <Volume2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
