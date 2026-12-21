export type CompanionId = 'nesma' | 'hakim' | 'loulou' | 'wafi';
export type CompanionMood = 'calm' | 'happy' | 'worried';

export type AppScreen =
  | 'home'
  | 'dbtHub'
  | 'crisisPlan'
  | 'audioExercises'
  | 'psychoeducation'
  | 'breathe'
  | 'sos'
  | 'companion'
  | 'journal'
  | 'report'
  | 'ground'
  | 'alert';

export type BiometricScenario = 'calm' | 'exercise' | 'panic';

export type WatchDisplayMode = 'normal' | 'alert' | 'breathe';

export type BreathingPhase = 'inhale' | 'hold' | 'exhale';

export interface CompanionMeta {
  id: CompanionId;
  name: string;
  tagline: string;
  roleDescription: string;
  paletteSwatches: [string, string, string];
}

export interface TrustedContact {
  name: string;
  relationLabel: string;
  phone: string;
}

export interface PsychologistContact {
  name: string;
  phone: string;
}

export interface PersonalBaseline {
  hrMean: number;
  gsrMean: number;
  tempMean: number;
  calibratedDays: number;
}

export interface AppSettings {
  ttsEnabled: boolean;
  speechRate?: number;
  hapticsEnabled: boolean;
  autoSmsAfter3Min: boolean;
  shareGpsOnSos: boolean;
  shareBiometrics: boolean;
  offlineOnly: boolean;
  localEncryptionEnabled: boolean;
  alertThreshold: number;
  consentAcceptedAt: string;
}

export interface UserProfile {
  firstName: string;
  companion: CompanionId;
  trustedContact: TrustedContact;
  psychologist: PsychologistContact;
  baseline: PersonalBaseline;
  settings: AppSettings;
}

export interface BiometricFeatures {
  hrMean60s: number;
  hrSlope: number;
  hrvRmssdMs: number;
  gsrMean: number;
  gsrPeaksPerMin: number;
  tempSlope: number;
  motionActivity: number;
}

export interface BiometricSnapshot {
  timestamp: number;
  heartRateBpm: number;
  spo2Pct: number;
  gsrMicroSiemens: number;
  skinTempC: number;
  motionLevel: number; // 0-100 from MPU-6050
  hrvRmssdMs: number;
  state: 'calm' | 'exercise' | 'alert';
  watchConnected: boolean;
  watchBatteryPct: number;
  panicScore: number; // 0..1 simulated XGBoost probability
  waveform: number[];
  features: BiometricFeatures;
}

export interface BreathingSessionState {
  active: boolean;
  phase: BreathingPhase;
  secondsRemaining: number;
  currentCycle: number;
  totalCycles: number;
  isPaused: boolean;
  completed: boolean;
  startHr: number;
  liveHr: number;
}

export interface PanicEpisode {
  id: string;
  startedAt: string;
  durationMinutes: number;
  peakHeartRate: number;
  postToolHeartRate: number;
  intensity: number; // 0..10
  trigger: string;
  automaticThought?: string;
  toolUsed: 'breathe' | 'ground' | 'chat' | 'sos' | 'none';
  source: 'watch' | 'manual';
}

export interface DailyTip {
  id: string;
  text: string;
}

export interface CustomCopingSkill {
  id: string;
  title: string;
  category: 'body' | 'mind' | 'senses' | 'social';
  durationLabel: string;
  favorite?: boolean;
}

export type DailyMoodLevel = 'calm' | 'balanced' | 'anxious' | 'tense' | 'exhausted';

export interface DiaryCardEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mood?: DailyMoodLevel;
  anticipatoryAnxiety?: number; // 0..10 anxiety between panic attacks
  distressLevel: number; // 0..10
  emotions: string[];
  skillsPracticed: string[];
  note: string;
}

export interface PersonalCrisisPlan {
  warningSigns: string[];
  whatHelpsMe: string[];
  reassuringNotes: string[];
  preparedWithPsychologistAt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  provider?: 'gemini' | 'offline' | 'safety';
}

export const COMPANIONS: Record<CompanionId, CompanionMeta> = {
  nesma: {
    id: 'nesma',
    name: 'نسمة',
    tagline: 'هادئة وصوتها ناعم',
    roleDescription: 'سحابة لطيفة تهدّئ نبضك خطوة بخطوة',
    paletteSwatches: ['#2364B5', '#E6F1FC', '#177E89'],
  },
  hakim: {
    id: 'hakim',
    name: 'حكيم',
    tagline: 'يشرح لك بهدوء',
    roleDescription: 'بومة حكيمة تساعدك على فهم ما يحدث لجسمك',
    paletteSwatches: ['#C4572B', '#FAECE4', '#1F7F86'],
  },
  loulou: {
    id: 'loulou',
    name: 'لولو',
    tagline: 'مرحة وتشجّعك',
    roleDescription: 'قطة مشجّعة تذكّرك بقدرتك على تجاوز الموجة',
    paletteSwatches: ['#B83B6B', '#FCEAF1', '#1E7E7E'],
  },
  wafi: {
    id: 'wafi',
    name: 'وفي',
    tagline: 'جرو وفيّ ودافئ',
    roleDescription: 'جرو لطيف يرافقك بدفء وثبات حتى تهدأ النوبة',
    paletteSwatches: ['#A86414', '#FAF0D7', '#1D7D72'],
  },
};

export const DAILY_TIPS: DailyTip[] = [
  {
    id: 'wave',
    text: 'نصيحة اليوم: القلق موجة، ترتفع ثم تهبط دائماً. لست مضطراً لمقاومتها.',
  },
  {
    id: 'exhale',
    text: 'نصيحة اليوم: الزفير الأطول من الشهيق يرسل إشارة مباشرة للقلب كي يهدأ.',
  },
  {
    id: 'safe-body',
    text: 'نصيحة اليوم: تسارع النبض في النوبة مزعج، لكنه استجابة حماية طبيعية ولا يعني خطراً.',
  },
  {
    id: 'present',
    text: 'نصيحة اليوم: العودة إلى حواسك الخمس تسحب انتباهك بلطف من الأفكار المقلقة إلى اللحظة.',
  },
];

export const ALGERIA_EMERGENCY_NUMBERS = [
  {
    id: 'civil-14',
    number: '14',
    title: 'الحماية المدنية',
    subtitle: 'الإسعاف والنجدة',
  },
  {
    id: 'civil-1021',
    number: '1021',
    title: 'الحماية المدنية',
    subtitle: 'الرقم الأخضر',
  },
  {
    id: 'police-17',
    number: '17',
    title: 'الشرطة',
    subtitle: 'الأمن الوطني',
  },
  {
    id: 'gendarmerie-1055',
    number: '1055',
    title: 'الدرك الوطني',
    subtitle: 'خارج المدن',
  },
] as const;
