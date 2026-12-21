import { useCallback, useEffect, useState } from 'react';
import {
  BiometricScenario,
  BiometricSnapshot,
  BreathingSessionState,
  CompanionId,
  CustomCopingSkill,
  DiaryCardEntry,
  PanicEpisode,
  PersonalCrisisPlan,
  UserProfile,
} from '../types';
import {
  computeSimulatedPanicScore,
  createInitialSnapshot,
  getScenarioTargets,
} from '../engine/biometricEngine';

const PROFILE_STORAGE_KEY = 'morafiqi_profile_v1';
const EPISODES_STORAGE_KEY = 'morafiqi_episodes_v1';
const DIARY_STORAGE_KEY = 'morafiqi_diary_v1';
const SKILLS_STORAGE_KEY = 'morafiqi_custom_skills_v1';
const CRISIS_PLAN_STORAGE_KEY = 'morafiqi_crisis_plan_v1';
const CHAPTERS_STORAGE_KEY = 'morafiqi_edu_chapters_v1';

const DEFAULT_PROFILE: UserProfile = {
  firstName: 'هبة',
  companion: 'nesma',
  trustedContact: {
    name: 'أمّي',
    relationLabel: 'شخصي الموثوق',
    phone: '0550123456',
  },
  psychologist: {
    name: 'أ. سارة بن علي — أخصائية نفسية عيادية',
    phone: '0661987654',
  },
  baseline: {
    hrMean: 78,
    gsrMean: 4.1,
    tempMean: 34.2,
    calibratedDays: 7,
  },
  settings: {
    ttsEnabled: true,
    speechRate: 0.92,
    hapticsEnabled: true,
    autoSmsAfter3Min: true,
    shareGpsOnSos: true,
    shareBiometrics: true,
    offlineOnly: false,
    localEncryptionEnabled: true,
    alertThreshold: 0.68,
    consentAcceptedAt: '2026-11-01T09:00:00.000Z',
  },
};

const SEED_EPISODES: PanicEpisode[] = [
  {
    id: 'ep-1',
    startedAt: '2026-11-28T17:40:00.000Z',
    durationMinutes: 6,
    peakHeartRate: 118,
    postToolHeartRate: 96,
    intensity: 6,
    trigger: 'الحافلة مزدحمة قبل الامتحان',
    automaticThought: 'قلبي سيتوقف',
    toolUsed: 'breathe',
    source: 'watch',
  },
  {
    id: 'ep-2',
    startedAt: '2026-11-19T23:15:00.000Z',
    durationMinutes: 9,
    peakHeartRate: 124,
    postToolHeartRate: 109,
    intensity: 7,
    trigger: 'أرق وأفكار عن الصحة',
    automaticThought: 'سأفقد السيطرة أمام الناس',
    toolUsed: 'ground',
    source: 'manual',
  },
];

const SEED_CUSTOM_SKILLS: CustomCopingSkill[] = [
  {
    id: 'cs-1',
    title: 'غسل الوجه بالماء البارد (30 ثانية)',
    category: 'body',
    durationLabel: 'دقيقة',
    favorite: true,
  },
  {
    id: 'cs-2',
    title: 'شرب كوب ماء بارد ببطء',
    category: 'senses',
    durationLabel: 'دقيقتان',
    favorite: true,
  },
  {
    id: 'cs-3',
    title: 'ترديد: هذه موجة قلق آمنة وستمر',
    category: 'mind',
    durationLabel: 'دقيقة',
    favorite: false,
  },
];

const SEED_DIARY: DiaryCardEntry[] = [
  {
    id: 'dc-1',
    date: '2026-12-15',
    mood: 'anxious',
    anticipatoryAnxiety: 6,
    distressLevel: 6,
    emotions: ['قلق', 'توتّر'],
    skillsPracticed: ['تنفّس 4-2-6', 'STOP'],
    note: 'كان هناك قلق ترقّب قبل ركوب الحافلة، وتمرين التنفّس خفّف النبض بسرعة.',
  },
  {
    id: 'dc-2',
    date: '2026-12-16',
    mood: 'balanced',
    anticipatoryAnxiety: 3,
    distressLevel: 3,
    emotions: ['طمأنينة', 'هدوء'],
    skillsPracticed: ['تأريض 5-4-3-2-1'],
    note: 'يوم أهدأ، ساعدتني قراءة فصل الحلقة المفرغة للهلع.',
  },
];

const DEFAULT_CRISIS_PLAN: PersonalCrisisPlan = {
  warningSigns: [
    'تسارع مفاجئ في نبض القلب وشعور بالضيق في الصدر',
    'تعرّق الكفّين مع إحساس بالدوار أو الخفّة في الرأس',
    'فكرة تلقائية: «سأفقد السيطرة» أو «لن أستطيع التنفّس»',
  ],
  whatHelpsMe: [
    'البدء فوراً بتنفّس 4-2-6 دون محاولة إيقاف الأفكار بالقوة',
    'غسل الوجه أو المعصمين بماء بارد لمدة 30 ثانية',
    'إغماض العينين والاستماع للتمرين الصوتي للتأريض',
    'الجلوس قرب نافذة وإرخاء الكتفين واليدين',
  ],
  reassuringNotes: [
    '«أنا آمنة الآن. هذه مجرد موجة أدرينالين مزعجة وليست خطراً، وتهبط دائماً خلال دقائق.»',
    '«سبق وتجاوزتُ كل النوبات السابقة بنجاح، وسأعبر هذه اللحظة أيضاً.»',
  ],
  preparedWithPsychologistAt: '2026-11-15',
};

function loadStoredJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function useAppStore() {
  const [profile, setProfile] = useState<UserProfile>(() =>
    loadStoredJson<UserProfile>(PROFILE_STORAGE_KEY, DEFAULT_PROFILE)
  );
  const [episodes, setEpisodes] = useState<PanicEpisode[]>(() =>
    loadStoredJson<PanicEpisode[]>(EPISODES_STORAGE_KEY, SEED_EPISODES)
  );
  const [diaryEntries, setDiaryEntries] = useState<DiaryCardEntry[]>(() =>
    loadStoredJson<DiaryCardEntry[]>(DIARY_STORAGE_KEY, SEED_DIARY)
  );
  const [customSkills, setCustomSkills] = useState<CustomCopingSkill[]>(() =>
    loadStoredJson<CustomCopingSkill[]>(SKILLS_STORAGE_KEY, SEED_CUSTOM_SKILLS)
  );
  const [crisisPlan, setCrisisPlan] = useState<PersonalCrisisPlan>(() =>
    loadStoredJson<PersonalCrisisPlan>(CRISIS_PLAN_STORAGE_KEY, DEFAULT_CRISIS_PLAN)
  );
  const [completedChapters, setCompletedChapters] = useState<string[]>(() =>
    loadStoredJson<string[]>(CHAPTERS_STORAGE_KEY, ['ch-1'])
  );

  const [currentTension, setCurrentTension] = useState<number>(6);
  const [scenario, setScenario] = useState<BiometricScenario>('calm');
  const [watchConnected, setWatchConnected] = useState(true);
  const [snapshot, setSnapshot] = useState<BiometricSnapshot>(() =>
    createInitialSnapshot(DEFAULT_PROFILE.baseline)
  );

  const [breathing, setBreathing] = useState<BreathingSessionState>({
    active: false,
    phase: 'inhale',
    secondsRemaining: 4,
    currentCycle: 1,
    totalCycles: 5,
    isPaused: false,
    completed: false,
    startHr: 118,
    liveHr: 118,
  });

  // Persist locally (Law 18-07 local-by-default)
  useEffect(() => {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(EPISODES_STORAGE_KEY, JSON.stringify(episodes));
    } catch {
      // Ignore storage quota errors
    }
  }, [episodes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(diaryEntries));
    } catch {
      // Ignore storage quota errors
    }
  }, [diaryEntries]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(customSkills));
    } catch {
      // Ignore storage quota errors
    }
  }, [customSkills]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CRISIS_PLAN_STORAGE_KEY, JSON.stringify(crisisPlan));
    } catch {
      // Ignore storage quota errors
    }
  }, [crisisPlan]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify(completedChapters));
    } catch {
      // Ignore storage quota errors
    }
  }, [completedChapters]);

  // Real-time physiological telemetry tick (every 1200ms)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSnapshot((prev) => {
        const targets = getScenarioTargets(scenario, profile.baseline, {
          active: breathing.active && !breathing.isPaused,
          cycle: breathing.currentCycle,
          totalCycles: breathing.totalCycles,
          startHr: breathing.startHr,
        });

        const jitterHr = (Math.random() - 0.5) * 1.8;
        const nextHr = Math.round(prev.heartRateBpm + (targets.hr - prev.heartRateBpm) * 0.35 + jitterHr);
        const nextGsr = Number(
          Math.max(1.5, prev.gsrMicroSiemens + (targets.gsr - prev.gsrMicroSiemens) * 0.35 + (Math.random() - 0.5) * 0.12).toFixed(1)
        );
        const nextTemp = Number(
          (prev.skinTempC + (targets.temp - prev.skinTempC) * 0.3 + (Math.random() - 0.5) * 0.04).toFixed(1)
        );
        const nextMotion = Math.round(prev.motionLevel + (targets.motion - prev.motionLevel) * 0.45);

        const { score, features, state } = computeSimulatedPanicScore(
          nextHr,
          nextGsr,
          nextTemp,
          nextMotion,
          profile.baseline
        );

        const nextWave = [...prev.waveform.slice(1)];
        const pulseAmp = state === 'alert' ? 11 : state === 'exercise' ? 9 : 7;
        const tickMod = Math.floor(Date.now() / 1200) % 5;
        const nextPoint =
          tickMod === 0 ? pulseAmp : tickMod === 1 ? -pulseAmp * 0.85 : (Math.random() - 0.5) * 2.2;
        nextWave.push(Number(nextPoint.toFixed(1)));

        return {
          ...prev,
          timestamp: Date.now(),
          heartRateBpm: nextHr,
          spo2Pct: targets.spo2,
          gsrMicroSiemens: nextGsr,
          skinTempC: nextTemp,
          motionLevel: nextMotion,
          hrvRmssdMs: features.hrvRmssdMs,
          state,
          watchConnected,
          panicScore: score,
          waveform: nextWave,
          features,
        };
      });
    }, 1200);

    return () => window.clearInterval(timer);
  }, [scenario, profile.baseline, watchConnected, breathing.active, breathing.isPaused, breathing.currentCycle, breathing.totalCycles, breathing.startHr]);

  useEffect(() => {
    if (breathing.active) {
      setBreathing((prev) => ({
        ...prev,
        liveHr: snapshot.heartRateBpm,
      }));
    }
  }, [snapshot.heartRateBpm, breathing.active]);

  const updateCompanion = useCallback((companion: CompanionId) => {
    setProfile((prev) => ({ ...prev, companion }));
  }, []);

  const updateProfile = useCallback((updater: (prev: UserProfile) => UserProfile) => {
    setProfile(updater);
  }, []);

  const addEpisode = useCallback((episode: Omit<PanicEpisode, 'id'>) => {
    setEpisodes((prev) => [
      {
        ...episode,
        id: `ep-${Date.now()}`,
      },
      ...prev,
    ]);
  }, []);

  const addDiaryEntry = useCallback((entry: Omit<DiaryCardEntry, 'id'>) => {
    setDiaryEntries((prev) => [
      {
        ...entry,
        id: `dc-${Date.now()}`,
      },
      ...prev,
    ]);
  }, []);

  const addCustomSkill = useCallback(
    (title: string, category: CustomCopingSkill['category'] = 'mind') => {
      setCustomSkills((prev) => [
        {
          id: `cs-${Date.now()}`,
          title,
          category,
          durationLabel: 'دقيقتان',
          favorite: true,
        },
        ...prev,
      ]);
    },
    []
  );

  const toggleFavoriteSkill = useCallback((id: string) => {
    setCustomSkills((prev) =>
      prev.map((item) => (item.id === id ? { ...item, favorite: !item.favorite } : item))
    );
  }, []);

  const removeCustomSkill = useCallback((id: string) => {
    setCustomSkills((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateCrisisPlan = useCallback(
    (updater: (prev: PersonalCrisisPlan) => PersonalCrisisPlan) => {
      setCrisisPlan((prev) => ({
        ...updater(prev),
        preparedWithPsychologistAt: new Date().toISOString().slice(0, 10),
      }));
    },
    []
  );

  const toggleChapterComplete = useCallback((chapterId: string) => {
    setCompletedChapters((prev) =>
      prev.includes(chapterId) ? prev.filter((c) => c !== chapterId) : [...prev, chapterId]
    );
  }, []);

  const resetLocalData = useCallback(() => {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    window.localStorage.removeItem(EPISODES_STORAGE_KEY);
    window.localStorage.removeItem(DIARY_STORAGE_KEY);
    window.localStorage.removeItem(SKILLS_STORAGE_KEY);
    window.localStorage.removeItem(CRISIS_PLAN_STORAGE_KEY);
    window.localStorage.removeItem(CHAPTERS_STORAGE_KEY);
    setProfile(DEFAULT_PROFILE);
    setEpisodes(SEED_EPISODES);
    setDiaryEntries(SEED_DIARY);
    setCustomSkills(SEED_CUSTOM_SKILLS);
    setCrisisPlan(DEFAULT_CRISIS_PLAN);
    setCompletedChapters(['ch-1']);
    setScenario('calm');
  }, []);

  return {
    profile,
    episodes,
    diaryEntries,
    customSkills,
    crisisPlan,
    completedChapters,
    currentTension,
    setCurrentTension,
    scenario,
    setScenario,
    watchConnected,
    setWatchConnected,
    snapshot,
    breathing,
    setBreathing,
    updateCompanion,
    updateProfile,
    addEpisode,
    addDiaryEntry,
    addCustomSkill,
    toggleFavoriteSkill,
    removeCustomSkill,
    updateCrisisPlan,
    toggleChapterComplete,
    resetLocalData,
  };
}
