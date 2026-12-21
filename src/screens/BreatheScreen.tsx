import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BiometricSnapshot,
  BreathingPhase,
  BreathingSessionState,
  UserProfile,
} from '../types';
import { CompanionAvatar } from '../components/CompanionAvatar';
import {
  preloadArabicPhrases,
  speakArabic,
  stopArabicSpeech,
  triggerHaptic,
} from '../utils/voiceAndHaptics';

type BreathingMode = 'sip' | 'calm426';

interface StepSpec {
  id: string;
  phase: BreathingPhase;
  labelShort: string;
  cueTitle: string;
  cueSub: string;
  voiceCue: string;
  startSec: number;
  durationSec: number;
  startLevel: number;
  endLevel: number;
  hapticPattern: number[];
}

interface ModeSpec {
  id: BreathingMode;
  tabLabel: string;
  eyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  totalSec: number;
  steps: StepSpec[];
}

const MODE_SPECS: Record<BreathingMode, ModeSpec> = {
  sip: {
    id: 'sip',
    tabLabel: 'شهيق ثلاثي',
    eyebrow: 'الزفير الفيزيولوجي المهدّئ',
    heroTitle: 'رشفة، رشفة، رشفة... ازفري',
    heroSubtitle: '3 رشفات شهيق صغيرة · زفير واحد طويل وبطيء',
    totalSec: 10.5,
    steps: [
      {
        id: 'sip1',
        phase: 'inhale',
        labelShort: 'رشفة',
        cueTitle: 'خذي رشفة شهيق لطيفة',
        cueSub: 'املئي ثلث الرئتين بهدوء عبر الأنف',
        voiceCue: 'رشفة أولى',
        startSec: 0,
        durationSec: 1.5,
        startLevel: 0.05,
        endLevel: 0.36,
        hapticPattern: [70],
      },
      {
        id: 'sip2',
        phase: 'inhale',
        labelShort: 'رشفة',
        cueTitle: 'رشفة ثانية عبر الأنف',
        cueSub: 'ارفعي الهواء بهدوء إلى المستوى الثاني',
        voiceCue: 'رشفة ثانية',
        startSec: 1.5,
        durationSec: 1.5,
        startLevel: 0.36,
        endLevel: 0.7,
        hapticPattern: [80],
      },
      {
        id: 'sip3',
        phase: 'inhale',
        labelShort: 'رشفة',
        cueTitle: 'رشفة ثالثة كاملة',
        cueSub: 'لمسة شهيق أخيرة تملأ الرئتين بالكامل',
        voiceCue: 'رشفة ثالثة',
        startSec: 3.0,
        durationSec: 1.5,
        startLevel: 0.7,
        endLevel: 1.0,
        hapticPattern: [95],
      },
      {
        id: 'exhale',
        phase: 'exhale',
        labelShort: 'ازفري',
        cueTitle: 'أخرجي كل الهواء، ببطء',
        cueSub: 'زفير طويل وناعم يرخي الكتفين ويهدّئ القلب',
        voiceCue: 'أخرجي كل الهواء ببطء',
        startSec: 4.5,
        durationSec: 6.0,
        startLevel: 1.0,
        endLevel: 0.05,
        hapticPattern: [200],
      },
    ],
  },
  calm426: {
    id: 'calm426',
    tabLabel: 'تنفّس 4-2-6',
    eyebrow: 'إيقاع التوازن القلبي',
    heroTitle: 'شهيق... ثبات... زفير طويل',
    heroSubtitle: '4 ثوانٍ شهيق · ثانيتان ثبات · 6 ثوانٍ زفير',
    totalSec: 12.0,
    steps: [
      {
        id: 'inhale4',
        phase: 'inhale',
        labelShort: 'شهيق',
        cueTitle: 'شهيق عميق وهادئ',
        cueSub: 'تنفّسي ببطء عبر أنفكِ لأربع ثوانٍ',
        voiceCue: 'شهيق عميق وهادئ لأربع ثوانٍ',
        startSec: 0,
        durationSec: 4.0,
        startLevel: 0.05,
        endLevel: 1.0,
        hapticPattern: [120],
      },
      {
        id: 'hold2',
        phase: 'hold',
        labelShort: 'احبسي',
        cueTitle: 'احبسي النفس بلطف',
        cueSub: 'أرخي فكّكِ وكتفيكِ لثانيتين',
        voiceCue: 'احبسي النفس بهدوء لثانيتين',
        startSec: 4.0,
        durationSec: 2.0,
        startLevel: 1.0,
        endLevel: 1.0,
        hapticPattern: [60, 60, 60],
      },
      {
        id: 'exhale6',
        phase: 'exhale',
        labelShort: 'زفير',
        cueTitle: 'أخرجي كل الهواء، ببطء',
        cueSub: 'زفير طويل لست ثوانٍ يرسل إشارة هدوء للقلب',
        voiceCue: 'زفير طويل وبطيء لست ثوانٍ',
        startSec: 6.0,
        durationSec: 6.0,
        startLevel: 1.0,
        endLevel: 0.05,
        hapticPattern: [220],
      },
    ],
  },
};

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutSine(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

function sampleLevelAtNormalizedTime(mode: ModeSpec, uRaw: number): number {
  const u = ((uRaw % 1) + 1) % 1;
  const sec = u * mode.totalSec;
  for (const step of mode.steps) {
    if (sec >= step.startSec && sec < step.startSec + step.durationSec) {
      const localT = (sec - step.startSec) / step.durationSec;
      const eased =
        step.phase === 'inhale'
          ? easeOutCubic(localT)
          : step.phase === 'exhale'
            ? easeInOutSine(localT)
            : 1;
      return step.startLevel + (step.endLevel - step.startLevel) * eased;
    }
  }
  return 0.05;
}

function getStepAtSeconds(mode: ModeSpec, secRaw: number): StepSpec {
  const sec = ((secRaw % mode.totalSec) + mode.totalSec) % mode.totalSec;
  for (const step of mode.steps) {
    if (sec >= step.startSec && sec < step.startSec + step.durationSec) {
      return step;
    }
  }
  return mode.steps[0];
}

// Geometry constants for wave graph
const WAVE_W = 380;
const WAVE_H = 114;
const WAVE_TOP = 28;
const WAVE_BOTTOM = 104;
const WAVE_AMP = WAVE_BOTTOM - WAVE_TOP;
const PLAYHEAD_X = 148;
const CYCLE_PX = 290;

// Geometry constants for minimalist lungs SVG
const LUNG_LEFT_PATH =
  'M 122 86 C 95 72, 64 82, 58 118 C 52 152, 58 184, 82 192 C 102 198, 120 186, 124 166 C 127 148, 128 106, 122 86 Z';
const LUNG_RIGHT_PATH =
  'M 158 86 C 185 72, 216 82, 222 118 C 228 152, 222 184, 198 192 C 178 198, 160 186, 156 166 C 153 148, 152 106, 158 86 Z';
const LUNG_TOP_Y = 74;
const LUNG_BOTTOM_Y = 196;
const LUNG_RANGE = LUNG_BOTTOM_Y - LUNG_TOP_Y;

// Ambient faint star positions (subtle, calm night-sky depth)
const AMBIENT_STARS = [
  { x: 14, y: 12, r: 1.0, o: 0.28 },
  { x: 86, y: 9, r: 1.1, o: 0.22 },
  { x: 32, y: 24, r: 0.8, o: 0.2 },
  { x: 74, y: 20, r: 0.9, o: 0.26 },
  { x: 92, y: 38, r: 1.0, o: 0.24 },
  { x: 9, y: 46, r: 0.9, o: 0.25 },
  { x: 21, y: 66, r: 0.8, o: 0.18 },
  { x: 88, y: 62, r: 1.1, o: 0.22 },
  { x: 16, y: 80, r: 0.9, o: 0.2 },
  { x: 79, y: 78, r: 0.8, o: 0.25 },
  { x: 48, y: 14, r: 0.7, o: 0.18 },
  { x: 64, y: 54, r: 0.7, o: 0.16 },
];

interface BreatheScreenProps {
  profile: UserProfile;
  snapshot: BiometricSnapshot;
  breathing: BreathingSessionState;
  setBreathing: React.Dispatch<React.SetStateAction<BreathingSessionState>>;
  onHapticPulse: () => void;
  onToggleTts: () => void;
  onCompleteSession: (startHr: number, endHr: number) => void;
  onClose: () => void;
  onGoToGrounding: () => void;
}

export const BreatheScreen: React.FC<BreatheScreenProps> = ({
  profile,
  snapshot,
  breathing,
  setBreathing,
  onHapticPulse,
  onToggleTts,
  onCompleteSession,
  onClose,
  onGoToGrounding,
}) => {
  const [modeId, setModeId] = useState<BreathingMode>('sip');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isIntro, setIsIntro] = useState(true);
  const mode = MODE_SPECS[modeId];

  const savedCompletionRef = useRef(false);
  const lastSpokenStepKeyRef = useRef('');
  const introSpokenRef = useRef(false);
  const lastFrameTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const totalCycles = breathing.totalCycles || 5;
  const totalSessionSec = mode.totalSec * totalCycles;

  // Initialize breathing session paused on the warm encouragement intro
  useEffect(() => {
    savedCompletionRef.current = false;
    lastSpokenStepKeyRef.current = '';
    const initialHr = Math.max(snapshot.heartRateBpm, 96);
    setElapsedMs(0);
    setIsIntro(true);
    setBreathing({
      active: false,
      phase: 'inhale',
      secondsRemaining: Math.ceil(MODE_SPECS.sip.steps[0].durationSec),
      currentCycle: 1,
      totalCycles: 5,
      isPaused: true,
      completed: false,
      startHr: initialHr,
      liveHr: initialHr,
    });

    if (!introSpokenRef.current && profile.settings.ttsEnabled) {
      introSpokenRef.current = true;
      speakArabic('أنا هنا من أجلكِ، سنتنفّس معاً.', true, {
        companionId: profile.companion,
      });
    }

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      stopArabicSpeech();
      setBreathing((prev) => ({ ...prev, active: false }));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Preload active breathing cues quietly in the background so each step starts with 0ms delay
  useEffect(() => {
    if (!profile.settings.ttsEnabled) return;
    preloadArabicPhrases(
      mode.steps.map((s) => s.voiceCue),
      profile.companion
    );
  }, [mode.steps, profile.companion, profile.settings.ttsEnabled]);

  const handleStartBreathing = useCallback(() => {
    stopArabicSpeech();
    savedCompletionRef.current = false;
    lastSpokenStepKeyRef.current = '';
    lastFrameTimeRef.current = null;
    const startHr = snapshot.heartRateBpm;
    setElapsedMs(0);
    setIsIntro(false);
    setBreathing({
      active: true,
      phase: 'inhale',
      secondsRemaining: Math.ceil(mode.steps[0].durationSec),
      currentCycle: 1,
      totalCycles: 5,
      isPaused: false,
      completed: false,
      startHr,
      liveHr: startHr,
    });
  }, [mode.steps, setBreathing, snapshot.heartRateBpm]);

  // Derived real-time playback metrics
  const elapsedSec = elapsedMs / 1000;
  const clampedSec = Math.min(elapsedSec, totalSessionSec);
  const cycleIndex = Math.min(totalCycles, Math.floor(clampedSec / mode.totalSec) + 1);
  const cycleSec = clampedSec % mode.totalSec;
  const normalizedU = cycleSec / mode.totalSec;
  const activeStep = getStepAtSeconds(mode, cycleSec);
  const stepRemainingSec = Math.max(
    1,
    Math.ceil(activeStep.startSec + activeStep.durationSec - cycleSec)
  );
  const lungLevel = breathing.completed
    ? 0.25
    : sampleLevelAtNormalizedTime(mode, normalizedU);

  // Smooth 60fps animation loop for scrolling curve & rising lung fill
  useEffect(() => {
    if (!breathing.active || breathing.isPaused || breathing.completed) {
      lastFrameTimeRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const delta = Math.min(now - lastFrameTimeRef.current, 120);
      lastFrameTimeRef.current = now;

      setElapsedMs((prev) => {
        const next = prev + delta;
        if (next >= totalSessionSec * 1000) {
          return totalSessionSec * 1000;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [breathing.active, breathing.isPaused, breathing.completed, totalSessionSec]);

  // Sync phase, cycle, and completion into shared store state
  useEffect(() => {
    if (!breathing.active || breathing.completed) return;

    if (elapsedSec >= totalSessionSec) {
      setBreathing((prev) => ({
        ...prev,
        completed: true,
        isPaused: true,
        secondsRemaining: 0,
        currentCycle: totalCycles,
      }));
      return;
    }

    setBreathing((prev) => {
      if (
        prev.phase === activeStep.phase &&
        prev.currentCycle === cycleIndex &&
        prev.secondsRemaining === stepRemainingSec
      ) {
        return prev;
      }
      return {
        ...prev,
        phase: activeStep.phase,
        currentCycle: cycleIndex,
        secondsRemaining: stepRemainingSec,
      };
    });
  }, [
    activeStep.phase,
    breathing.active,
    breathing.completed,
    cycleIndex,
    elapsedSec,
    setBreathing,
    stepRemainingSec,
    totalCycles,
    totalSessionSec,
  ]);

  // Voice & haptic cue at each sip / phase transition
  useEffect(() => {
    if (!breathing.active || breathing.isPaused || breathing.completed) return;
    const key = `${modeId}-${cycleIndex}-${activeStep.id}`;
    if (lastSpokenStepKeyRef.current === key) return;
    lastSpokenStepKeyRef.current = key;

    speakArabic(activeStep.voiceCue, profile.settings.ttsEnabled, {
      companionId: profile.companion,
    });
    triggerHaptic(activeStep.hapticPattern, profile.settings.hapticsEnabled);
    onHapticPulse();
  }, [
    activeStep.hapticPattern,
    activeStep.id,
    activeStep.voiceCue,
    breathing.active,
    breathing.completed,
    breathing.isPaused,
    cycleIndex,
    modeId,
    onHapticPulse,
    profile.companion,
    profile.settings.hapticsEnabled,
    profile.settings.ttsEnabled,
  ]);

  // Save completed session once
  useEffect(() => {
    if (breathing.completed && !savedCompletionRef.current) {
      savedCompletionRef.current = true;
      speakArabic(
        'أحسنتِ، أنهيتِ خمس دورات تنفس بنجاح. نبضكِ أصبح أهدأ الآن.',
        profile.settings.ttsEnabled,
        { companionId: profile.companion }
      );
      onCompleteSession(breathing.startHr, breathing.liveHr);
    }
  }, [
    breathing.completed,
    breathing.liveHr,
    breathing.startHr,
    onCompleteSession,
    profile.companion,
    profile.settings.ttsEnabled,
  ]);

  const handleSwitchMode = useCallback(
    (nextMode: BreathingMode) => {
      if (nextMode === modeId) return;
      stopArabicSpeech();
      savedCompletionRef.current = false;
      lastSpokenStepKeyRef.current = '';
      lastFrameTimeRef.current = null;
      setModeId(nextMode);
      setElapsedMs(0);
      setBreathing((prev) => ({
        ...prev,
        active: true,
        phase: 'inhale',
        secondsRemaining: Math.ceil(MODE_SPECS[nextMode].steps[0].durationSec),
        currentCycle: 1,
        isPaused: false,
        completed: false,
      }));
    },
    [modeId, setBreathing]
  );

  const handleRestart = useCallback(() => {
    stopArabicSpeech();
    savedCompletionRef.current = false;
    lastSpokenStepKeyRef.current = '';
    lastFrameTimeRef.current = null;
    const startHr = snapshot.heartRateBpm;
    setElapsedMs(0);
    setBreathing({
      active: true,
      phase: 'inhale',
      secondsRemaining: Math.ceil(mode.steps[0].durationSec),
      currentCycle: 1,
      totalCycles: 5,
      isPaused: false,
      completed: false,
      startHr,
      liveHr: startHr,
    });
  }, [mode.steps, setBreathing, snapshot.heartRateBpm]);

  // Build scrolling wave SVG paths & floating labels anchored tightly to playhead
  const waveData = useMemo(() => {
    const stepPx = 3;
    const ptsFull: string[] = [];
    const ptsFilled: string[] = [];
    let playheadY = WAVE_BOTTOM - sampleLevelAtNormalizedTime(mode, normalizedU) * WAVE_AMP;

    for (let x = 0; x <= WAVE_W; x += stepPx) {
      const uAtX = normalizedU + (x - PLAYHEAD_X) / CYCLE_PX;
      const lvl = sampleLevelAtNormalizedTime(mode, uAtX);
      const y = WAVE_BOTTOM - lvl * WAVE_AMP;
      const cmd = x === 0 ? 'M' : 'L';
      ptsFull.push(`${cmd} ${x.toFixed(1)} ${y.toFixed(1)}`);
      if (x <= PLAYHEAD_X) {
        ptsFilled.push(`${cmd} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    }

    playheadY = WAVE_BOTTOM - sampleLevelAtNormalizedTime(mode, normalizedU) * WAVE_AMP;
    ptsFilled.push(`L ${PLAYHEAD_X} ${playheadY.toFixed(1)}`);

    const fullPath = ptsFull.join(' ');
    const filledLinePath = ptsFilled.join(' ');
    const filledAreaPath = `${filledLinePath} L ${PLAYHEAD_X} ${WAVE_BOTTOM} L 0 ${WAVE_BOTTOM} Z`;

    // Floating step labels riding across visible cycle offsets (-1, 0, +1)
    const labels: Array<{
      key: string;
      x: number;
      y: number;
      text: string;
      isCurrent: boolean;
    }> = [];

    for (const cycleOffset of [-1, 0, 1]) {
      mode.steps.forEach((step) => {
        const anchorSec =
          step.phase === 'exhale'
            ? step.startSec + step.durationSec * 0.25
            : step.startSec + step.durationSec * 0.65;
        const stepU = anchorSec / mode.totalSec + cycleOffset;
        const x = PLAYHEAD_X + (stepU - normalizedU) * CYCLE_PX;
        if (x < -12 || x > WAVE_W + 12) return;
        const yVal = WAVE_BOTTOM - sampleLevelAtNormalizedTime(mode, stepU) * WAVE_AMP;
        labels.push({
          key: `${cycleOffset}-${step.id}`,
          x,
          y: Math.max(15, yVal - 11),
          text: step.labelShort,
          isCurrent: cycleOffset === 0 && activeStep.id === step.id,
        });
      });
    }

    return { fullPath, filledLinePath, filledAreaPath, playheadY, labels };
  }, [activeStep.id, mode, normalizedU]);

  // Lungs fluid level coordinates
  const fluidSurfaceY = LUNG_BOTTOM_Y - lungLevel * LUNG_RANGE;
  const level1Y = LUNG_BOTTOM_Y - 0.36 * LUNG_RANGE;
  const level2Y = LUNG_BOTTOM_Y - 0.7 * LUNG_RANGE;
  const level3Y = LUNG_BOTTOM_Y - 1.0 * LUNG_RANGE;
  const lungScale = 1 + lungLevel * 0.032;

  const hrDiff = breathing.startHr - breathing.liveHr;

  // Dynamic gentle crest ripple inside the lungs
  const waveOffsetX = (elapsedMs * 0.025) % 40;
  const meniscusPath = `M 38 ${fluidSurfaceY.toFixed(1)} Q ${(70 - waveOffsetX * 0.25).toFixed(1)} ${(
    fluidSurfaceY - 2.6
  ).toFixed(1)}, 102 ${fluidSurfaceY.toFixed(1)} T 166 ${fluidSurfaceY.toFixed(1)} T 238 ${fluidSurfaceY.toFixed(1)} L 238 ${LUNG_BOTTOM_Y + 8} L 38 ${LUNG_BOTTOM_Y + 8} Z`;

  return (
    <div
      dir="rtl"
      className="relative min-h-[710px] lg:min-h-[780px] flex flex-col justify-between overflow-hidden px-4 pt-4 pb-5 text-[var(--c-ink)] transition-colors duration-300"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, var(--c-calm-soft) 0%, var(--c-canvas) 54%, var(--c-soft) 100%)',
      }}
    >
      {/* Subtle ambient background dots */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
      >
        {AMBIENT_STARS.map((s, idx) => (
          <circle key={idx} cx={s.x} cy={s.y} r={s.r * 0.28} fill="var(--c-calm-mid)" opacity={s.o + 0.15} />
        ))}
      </svg>

      {/* Top Header Bar */}
      <header className="relative z-10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق تمرين التنفس"
          className="w-10 h-10 rounded-full bg-white hover:bg-[var(--c-soft)] border border-[var(--c-border)] shadow-xs flex items-center justify-center text-[var(--c-ink)] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <span className="text-[11px] font-semibold tracking-wide text-[var(--c-muted)]">
          {mode.eyebrow}
        </span>

        <button
          type="button"
          onClick={() => {
            if (profile.settings.ttsEnabled) stopArabicSpeech();
            onToggleTts();
          }}
          aria-label={profile.settings.ttsEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
          className="w-10 h-10 rounded-full bg-white hover:bg-[var(--c-soft)] border border-[var(--c-border)] shadow-xs flex items-center justify-center text-[var(--c-ink)] transition-colors"
        >
          {profile.settings.ttsEnabled ? (
            <Volume2 className="w-4 h-4 text-[var(--c-calm)]" />
          ) : (
            <VolumeX className="w-4 h-4 text-[var(--c-muted)]" />
          )}
        </button>
      </header>

      {/* Main Content */}
      {isIntro ? (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center my-4">
          <div className="w-full bg-white/90 backdrop-blur-sm border border-[var(--c-border)] rounded-[28px] px-6 py-8 text-center shadow-xs space-y-5">
            <div className="flex justify-center">
              <div className="w-32 h-32 rounded-full bg-[var(--c-calm-soft)] border border-[var(--c-calm-mid)]/60 flex items-center justify-center">
                <CompanionAvatar
                  companion={profile.companion}
                  mood="calm"
                  action="wave"
                  size={104}
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-[26px] font-bold text-[var(--c-ink)] leading-snug">
                أنا هنا من أجلكِ،
                <br />
                سنتنفّس معاً
              </h1>
              <p className="text-sm text-[var(--c-muted)] leading-relaxed">
                خذي لحظة مريحة وأرخي كتفيكِ... أنتِ بأمان، ولن نبدأ إلا حين تكونين مستعدة.
              </p>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() =>
                  speakArabic('أنا هنا من أجلكِ، سنتنفّس معاً.', true, {
                    companionId: profile.companion,
                  })
                }
                className="min-h-[38px] px-4 rounded-full bg-[var(--c-soft)] hover:bg-[var(--c-soft-hover)] border border-[var(--c-border-soft)] text-[var(--c-accent)] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>استمعي للرسالة</span>
              </button>
            </div>

            <div className="pt-1 space-y-2">
              <p className="text-[11px] font-medium text-[var(--c-muted)]">اختاري إيقاع التنفّس</p>
              <div
                role="tablist"
                aria-label="نمط التنفس"
                className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--c-recessed)] border border-[var(--c-border)]"
              >
                {(['sip', 'calm426'] as BreathingMode[]).map((id) => {
                  const active = modeId === id;
                  return (
                    <button
                      key={id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setModeId(id)}
                      className={`min-h-[36px] px-4 rounded-full text-xs font-semibold transition-all ${
                        active
                          ? 'bg-[var(--c-calm)] text-white shadow-xs'
                          : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
                      }`}
                    >
                      {MODE_SPECS[id].tabLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[var(--c-muted)] tabular-nums-western">
                {mode.heroSubtitle}
              </p>
            </div>
          </div>
        </div>
      ) : breathing.completed ? (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center my-6">
          <div className="w-full bg-white border border-[var(--c-border)] rounded-[26px] p-6 text-center shadow-xs space-y-4">
            <div className="flex justify-center">
              <CompanionAvatar companion={profile.companion} mood="happy" action="celebrate" size={94} />
            </div>
            <div className="inline-flex items-center gap-1.5 text-base font-bold text-[#1E7A4C]">
              <CheckCircle2 className="w-5 h-5" />
              <span>أحسنتِ يا {profile.firstName}!</span>
            </div>
            <p className="text-sm text-[var(--c-muted)] leading-relaxed">
              أنهيتِ {totalCycles} دورات كاملة من «{mode.tabLabel}» وتم حفظ الجلسة في سجلّكِ المحلي.
            </p>
            <div className="bg-[var(--c-recessed)] border border-[var(--c-border-soft)] rounded-2xl p-3.5 text-sm font-semibold text-[var(--c-ink)] tabular-nums-western">
              النبض خلال التمرين: {breathing.startHr} ← {breathing.liveHr} نبضة/د
            </div>
            <button
              type="button"
              onClick={handleRestart}
              className="w-full min-h-[48px] rounded-full bg-[var(--c-calm-soft)] hover:bg-[var(--c-calm-mid)]/45 border border-[var(--c-calm)] text-[var(--c-calm)] font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة التمرين {totalCycles} دورات أخرى</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-between py-2 gap-2">
          {/* Expressive Title & Compact Mode Toggle */}
          <div className="text-center space-y-2.5 w-full">
            <div>
              <h1 className="text-[25px] font-bold tracking-tight text-[var(--c-ink)] leading-tight">
                {mode.heroTitle}
              </h1>
              <p className="text-xs text-[var(--c-muted)] mt-1 tabular-nums-western">
                {mode.heroSubtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="نمط التنفس"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-white/85 border border-[var(--c-border)] shadow-xs"
            >
              {(['sip', 'calm426'] as BreathingMode[]).map((id) => {
                const active = modeId === id;
                return (
                  <button
                    key={id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => handleSwitchMode(id)}
                    className={`min-h-[34px] px-4 rounded-full text-xs font-semibold transition-all ${
                      active
                        ? 'bg-[var(--c-calm)] text-white shadow-xs'
                        : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
                    }`}
                  >
                    {MODE_SPECS[id].tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* CENTERPIECE 1: Smooth Scrolling Breathing Wave Graph */}
          <div className="w-full -mx-4 px-0 select-none" dir="ltr">
            <svg
              viewBox={`0 0 ${WAVE_W} ${WAVE_H}`}
              className="w-full h-[112px] overflow-visible"
              aria-label="منحنى إيقاع التنفس المباشر"
            >
              <defs>
                <linearGradient id="waveAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--c-calm-mid)" stopOpacity="0.58" />
                  <stop offset="65%" stopColor="var(--c-dark-accent)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--c-canvas)" stopOpacity="0" />
                </linearGradient>
                <filter id="playheadGlow" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Dashed horizontal reference tracks */}
              {[WAVE_TOP, (WAVE_TOP + WAVE_BOTTOM) / 2, WAVE_BOTTOM].map((gy, idx) => (
                <line
                  key={idx}
                  x1="0"
                  x2={WAVE_W}
                  y1={gy}
                  y2={gy}
                  stroke="var(--c-border-strong)"
                  strokeOpacity={idx === 2 ? '0.5' : '0.35'}
                  strokeDasharray={idx === 2 ? 'none' : '3 5'}
                  strokeWidth="1"
                />
              ))}

              {/* Shaded progress area behind playhead */}
              <path d={waveData.filledAreaPath} fill="url(#waveAreaFill)" />

              {/* Full upcoming subtle curve */}
              <path
                d={waveData.fullPath}
                fill="none"
                stroke="var(--c-muted)"
                strokeOpacity="0.26"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Highlighted passed curve */}
              <path
                d={waveData.filledLinePath}
                fill="none"
                stroke="var(--c-calm)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Vertical guide cursor at playhead */}
              <line
                x1={PLAYHEAD_X}
                x2={PLAYHEAD_X}
                y1={waveData.playheadY}
                y2={WAVE_BOTTOM}
                stroke="var(--c-calm)"
                strokeOpacity="0.24"
                strokeWidth="1"
              />

              {/* Floating step labels anchored to curve peaks */}
              {waveData.labels.map((lbl) => (
                <text
                  key={lbl.key}
                  x={lbl.x}
                  y={lbl.y}
                  textAnchor="middle"
                  fill={lbl.isCurrent ? 'var(--c-ink)' : 'var(--c-muted)'}
                  fillOpacity={lbl.isCurrent ? 0.96 : 0.55}
                  fontSize={lbl.isCurrent ? '12' : '10.5'}
                  fontWeight={lbl.isCurrent ? '700' : '500'}
                  style={{ fontFamily: 'IBM Plex Sans Arabic, sans-serif' }}
                >
                  {lbl.text}
                </text>
              ))}

              {/* Glowing circular playhead marker */}
              <g filter="url(#playheadGlow)">
                <circle
                  cx={PLAYHEAD_X}
                  cy={waveData.playheadY}
                  r="8"
                  fill="#FFFFFF"
                  stroke="var(--c-calm)"
                  strokeWidth="2.2"
                />
                <circle cx={PLAYHEAD_X} cy={waveData.playheadY} r="3.4" fill="var(--c-calm)" />
              </g>
            </svg>
          </div>

          {/* CENTERPIECE 2: Minimalist Anatomical Lungs Fill Indicator */}
          <div className="relative w-full max-w-[290px] flex items-center justify-center -mt-1" dir="ltr">
            <svg
              viewBox="0 0 280 210"
              className="w-full max-h-[214px]"
              aria-label="رسم توضيحي للرئتين يمتلئ مع الشهيق ويفرغ مع الزفير"
            >
              <defs>
                {/* Clip shape for both lung lobes */}
                <clipPath id="lungsClip">
                  <path d={LUNG_LEFT_PATH} />
                  <path d={LUNG_RIGHT_PATH} />
                </clipPath>

                {/* Harmonized companion-adaptive fill blending calm aqua into soft companion warmth */}
                <linearGradient id="lungHorizonFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--c-calm)" stopOpacity="0.82" />
                  <stop offset="48%" stopColor="var(--c-calm-mid)" stopOpacity="0.92" />
                  <stop offset="88%" stopColor="var(--c-dark-accent)" stopOpacity="0.88" />
                  <stop offset="100%" stopColor="var(--c-accent-soft)" stopOpacity="0.72" />
                </linearGradient>

                <linearGradient id="lungInnerAura" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
                  <stop offset="100%" stopColor="var(--c-soft)" stopOpacity="0.65" />
                </linearGradient>
              </defs>

              {/* Dashed Horizontal Gauge Lines (1, 2, 3) */}
              {[
                { y: level1Y, label: '1' },
                { y: level2Y, label: '2' },
                { y: level3Y, label: '3' },
              ].map((line) => (
                <g key={line.label}>
                  <line
                    x1="34"
                    x2="244"
                    y1={line.y}
                    y2={line.y}
                    stroke="var(--c-muted)"
                    strokeOpacity="0.28"
                    strokeDasharray="3.5 4.5"
                    strokeWidth="1"
                  />
                  <text
                    x="256"
                    y={line.y + 4}
                    fill="var(--c-muted)"
                    fillOpacity="0.85"
                    fontSize="11.5"
                    fontWeight="600"
                    className="tabular-nums-western"
                    style={{ fontFamily: 'IBM Plex Sans Arabic, sans-serif' }}
                  >
                    {line.label}
                  </text>
                </g>
              ))}

              {/* Subtle breathing scale group for trachea + bronchi + lungs */}
              <g
                style={{
                  transformOrigin: '140px 134px',
                  transform: `scale(${lungScale.toFixed(4)})`,
                  transition: breathing.isPaused ? 'transform 300ms ease' : 'none',
                }}
              >
                {/* Clean soft glass lung fill */}
                <path d={LUNG_LEFT_PATH} fill="url(#lungInnerAura)" />
                <path d={LUNG_RIGHT_PATH} fill="url(#lungInnerAura)" />

                {/* Animated rising/draining liquid air fill clipped inside lungs */}
                <g clipPath="url(#lungsClip)">
                  <path d={meniscusPath} fill="url(#lungHorizonFill)" />
                  <line
                    x1="40"
                    x2="240"
                    y1={fluidSurfaceY}
                    y2={fluidSurfaceY}
                    stroke="#FFFFFF"
                    strokeOpacity="0.72"
                    strokeWidth="1.5"
                  />
                </g>

                {/* Crisp Trachea tube + cartilage rings */}
                <path
                  d="M 134 10 L 134 62 C 134 78, 124 88, 104 104"
                  fill="none"
                  stroke="var(--c-ink)"
                  strokeOpacity="0.68"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M 146 10 L 146 62 C 146 78, 156 88, 176 104"
                  fill="none"
                  stroke="var(--c-ink)"
                  strokeOpacity="0.68"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {[18, 26, 34, 42, 50, 58].map((ry) => (
                  <line
                    key={ry}
                    x1="134"
                    x2="146"
                    y1={ry}
                    y2={ry}
                    stroke="var(--c-ink)"
                    strokeOpacity="0.5"
                    strokeWidth="1.4"
                  />
                ))}

                {/* Delicate bronchial inner fork line */}
                <path
                  d="M 140 62 C 138 78, 128 89, 114 99"
                  fill="none"
                  stroke="var(--c-ink)"
                  strokeOpacity="0.34"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <path
                  d="M 140 62 C 142 78, 152 89, 166 99"
                  fill="none"
                  stroke="var(--c-ink)"
                  strokeOpacity="0.34"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />

                {/* Clean lung outer strokes */}
                <path
                  d={LUNG_LEFT_PATH}
                  fill="none"
                  stroke="var(--c-ink)"
                  strokeOpacity="0.72"
                  strokeWidth="2.1"
                />
                <path
                  d={LUNG_RIGHT_PATH}
                  fill="none"
                  stroke="var(--c-ink)"
                  strokeOpacity="0.72"
                  strokeWidth="2.1"
                />
              </g>
            </svg>
          </div>

          {/* Large Serene Phase Cue */}
          <div className="text-center space-y-1 px-2">
            <h2 className="text-[22px] font-bold text-[var(--c-ink)] leading-snug">
              {breathing.isPaused ? 'الجلسة متوقفة مؤقتاً' : activeStep.cueTitle}
            </h2>
            <p className="text-xs text-[var(--c-muted)] leading-relaxed tabular-nums-western">
              {breathing.isPaused
                ? 'اضغطي استئناف للمتابعة حين تشعرين بالراحة'
                : `${activeStep.cueSub} · الدورة ${cycleIndex} من ${totalCycles}`}
            </p>
          </div>

          {/* Compact Companion + Live Watch HR Strip */}
          <div className="w-full bg-white border border-[var(--c-border)] rounded-[20px] px-3.5 py-2.5 shadow-xs flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <CompanionAvatar
                companion={profile.companion}
                mood="calm"
                action={
                  breathing.isPaused
                    ? 'idle'
                    : activeStep.phase === 'inhale'
                      ? 'breathing-in'
                      : activeStep.phase === 'hold'
                        ? 'breathing-hold'
                        : 'breathing-out'
                }
                size={46}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[var(--c-muted)]">
                  <Heart className="w-3.5 h-3.5 text-[var(--c-accent)] shrink-0" />
                  <span>النبض من الساعة</span>
                </div>
                <div className="text-sm font-bold text-[var(--c-ink)] tabular-nums-western" dir="ltr">
                  {breathing.liveHr} ← {breathing.startHr}{' '}
                  <span className="text-[11px] font-normal text-[var(--c-muted)]">نبضة/د</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end shrink-0">
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                  hrDiff > 2
                    ? 'bg-[#EAF7F0] text-[#1E7A4C] border border-[#BCE3CE]'
                    : 'bg-[var(--c-calm-soft)] text-[var(--c-calm)] border border-[var(--c-calm-mid)]/60'
                }`}
              >
                {hrDiff > 2 ? 'ينخفض' : 'يتوازن'}
              </span>
              <span className="text-[11px] text-[var(--c-muted)] mt-1 tabular-nums-western">
                {stepRemainingSec} ث
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Dual Pill Controls */}
      <div className="relative z-10 grid grid-cols-2 gap-3 pt-2">
        {isIntro ? (
          <button
            type="button"
            onClick={handleStartBreathing}
            className="min-h-[52px] rounded-full bg-[var(--c-calm)] hover:bg-[var(--c-calm-hover)] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <Play className="w-4 h-4" />
            <span>ابدئي التنفّس معي</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (!breathing.isPaused) stopArabicSpeech();
              setBreathing((prev) => ({ ...prev, isPaused: !prev.isPaused }));
            }}
            disabled={breathing.completed}
            className="min-h-[50px] rounded-full bg-white hover:bg-[var(--c-calm-soft)] border-2 border-[var(--c-calm)] text-[var(--c-calm)] font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-45 transition-colors"
          >
            {breathing.isPaused ? (
              <>
                <Play className="w-4 h-4" />
                <span>استئناف</span>
              </>
            ) : (
              <>
                <Pause className="w-4 h-4" />
                <span>إيقاف مؤقت</span>
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onGoToGrounding}
          className="min-h-[50px] rounded-full bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <span>التأريض</span>
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
