import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  ClipboardList,
  Droplets,
  Eye,
  Headphones,
  Heart,
  MessageSquare,
  PauseCircle,
  PhoneCall,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
  Wind,
} from 'lucide-react';
import {
  AppScreen,
  COMPANIONS,
  CustomCopingSkill,
  PersonalCrisisPlan,
  UserProfile,
} from '../types';
import { CompanionAvatar } from '../components/CompanionAvatar';
import { speakArabic, stopArabicSpeech } from '../utils/voiceAndHaptics';

interface DbtCrisisHubScreenProps {
  profile: UserProfile;
  currentTension: number;
  onChangeTension: (value: number) => void;
  customSkills: CustomCopingSkill[];
  crisisPlan: PersonalCrisisPlan;
  onAddCustomSkill: (title: string, category: CustomCopingSkill['category']) => void;
  onToggleFavoriteSkill: (id: string) => void;
  onRemoveCustomSkill: (id: string) => void;
  onLogSkillUsed: (skillName: string) => void;
  onNavigate: (screen: AppScreen) => void;
  onBack: () => void;
}

interface DbtSkillCardData {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  minTension: number;
  audioScript: string;
  steps: string[];
}

const DBT_SKILLS: DbtSkillCardData[] = [
  {
    id: 'tipp',
    code: 'TIPP',
    title: 'مهارة TIPP لتهدئة الجسد فوراً',
    subtitle: 'مثالية عند اشتداد التوتر (7–10)',
    minTension: 7,
    audioScript:
      'مهارة تيب لتهدئة الجسد سريعاً. أولاً: ضعي ماءً بارداً على وجهكِ لثلاثين ثانية لتهدئة النبض. ثانياً: شدّي عضلات الكتفين لخمس ثوانٍ ثم أرخيها تماماً. ثالثاً: خذي شهيقاً لأربع ثوانٍ وزفيراً بطيئاً لست ثوانٍ.',
    steps: [
      'الحرارة (T): غسل الوجه بماء بارد أو وضع كمادة باردة على الوجنتين لمدة 30 ثانية لتهدئة النبض.',
      'حركة قصيرة (I): هزّ اليدين أو المشي السريع في المكان لمدة دقيقة لتفريغ الأدرينالين.',
      'التنفّس المنتظم (P): زفير أطول من الشهيق (4-2-6) لتنشيط الاسترخاء.',
      'إرخاء العضلات (P): شدّ الكتفين 5 ثوانٍ ثم إرخاؤهما بالكامل مع الزفير.',
    ],
  },
  {
    id: 'stop',
    code: 'STOP',
    title: 'مهارة STOP لإيقاف دوّامة القلق',
    subtitle: 'مثالية للتوتر المتوسط (4–7)',
    minTension: 4,
    audioScript:
      'مهارة ستوب. توقّفي لحظة ولا تتسرّعي في رد الفعل. تراجعي خطوة وخذي نفساً عميقاً. لاحظي ما تشعرين به في جسمكِ وما يدور في ذهنكِ دون حكم. ثم اختاري خطوة صغيرة هادئة ومفيدة الآن.',
    steps: [
      'توقّف (S): تجمّد للحظة واحدة؛ لا تتبع الفكرة المقلقة فوراً.',
      'تراجع خطوة (T): خذ نفساً عميقاً وافصل نفسك ذهنياً عن الموقف لثوانٍ.',
      'لاحظ (O): ما الإحساس الجسدي الآن؟ وما الفكرة التي تمر في بالي دون إصدار حكم؟',
      'تصرّف بوعي (P): اختر خطوة صغيرة واحدة تساعدك الآن بدل الهروب أو المقاومة.',
    ],
  },
  {
    id: 'accept',
    code: 'القبول',
    title: 'القبول الجذري لموجة القلق',
    subtitle: 'للتخفيف من مقاومة الأعراض الجسدية',
    minTension: 0,
    audioScript:
      'القلق يشبه موجة في البحر. كلما قاومتِ الموجة اشتد التوتر، وكلما سمحتِ لها بالمرور هدأت أسرع. ردّدي بهدوء: هذا شعور مزعج لكنه آمن وسيمر خلال دقائق.',
    steps: [
      'تذكّري: القبول لا يعني الاستسلام، بل التوقف عن محاربة إحساس جسدي مؤقت.',
      'سمّي الشعور بهدوء: «أنا ألاحظ أن قلبي متسارع الآن، وهذه استجابة حماية طبيعية».',
      'أرخي فكّكِ وكفّيكِ (مهارة اليدين المفتوحتين لتخفيف الإشارات الدفاعية للمخ).',
    ],
  },
];

const CATEGORY_LABELS: Record<'all' | 'favorites' | CustomCopingSkill['category'], string> = {
  all: 'الكل',
  favorites: 'المفضّلة',
  body: 'جسدي',
  senses: 'حسي',
  mind: 'ذهني',
  social: 'اجتماعي',
};

export const DbtCrisisHubScreen: React.FC<DbtCrisisHubScreenProps> = ({
  profile,
  currentTension,
  onChangeTension,
  customSkills,
  crisisPlan,
  onAddCustomSkill,
  onToggleFavoriteSkill,
  onRemoveCustomSkill,
  onLogSkillUsed,
  onNavigate,
  onBack,
}) => {
  const [expandedSkillId, setExpandedSkillId] = useState<string>('tipp');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [newSkillText, setNewSkillText] = useState('');
  const [newSkillCategory, setNewSkillCategory] =
    useState<CustomCopingSkill['category']>('body');
  const [skillFilter, setSkillFilter] = useState<
    'all' | 'favorites' | CustomCopingSkill['category']
  >('all');
  const [checkedCustomIds, setCheckedCustomIds] = useState<Record<string, boolean>>({});
  const [speakingSkillId, setSpeakingSkillId] = useState<string | null>(null);

  const companionMeta = COMPANIONS[profile.companion];
  const isHighPeak = currentTension >= 8;
  const isModerate = currentTension >= 4 && currentTension <= 7;

  const tensionInfo = useMemo(() => {
    if (currentTension >= 8) {
      return {
        label: 'ذروة عالية (8–10) — التنفّس أو الصوت أولاً دون حوار',
        tone: 'text-[#B83B14]',
        bg: 'bg-[#FCE7DF] border-[#F2C3B2]',
        guidance:
          'في هذا المستوى لا نرهق الذهن بالكلام. ابدئي مباشرةً بالتنفّس 4-2-6 أو التمرين الصوتي بعينين مغمضتين.',
      };
    }
    if (currentTension >= 4) {
      return {
        label: 'توتر متوسط (4–7) — التأريض ومهارات التهدئة',
        tone: 'text-[var(--c-accent)]',
        bg: 'bg-[var(--c-soft)] border-[var(--c-border-soft)]',
        guidance:
          'يمكنكِ الآن استخدام التأريض 5-4-3-2-1، خطتكِ الشخصية، مهارة STOP، أو التحدّث الهادئ مع مرافقكِ.',
      };
    }
    return {
      label: 'هدوء نسبي (0–3) — وقت ممتاز للتحضير والوقاية',
      tone: 'text-[#1E7A4C]',
      bg: 'bg-[#EAF7F0] border-[#BCE3CE]',
      guidance:
        'استثمري هذه اللحظة الهادئة في تحديث خطتكِ الشخصية للأزمات أو قراءة فصل قصير من «افهم نوبتك».',
    };
  }, [currentTension]);

  const filteredCustomSkills = useMemo(() => {
    if (skillFilter === 'all') return customSkills;
    if (skillFilter === 'favorites') return customSkills.filter((s) => s.favorite);
    return customSkills.filter((s) => s.category === skillFilter);
  }, [customSkills, skillFilter]);

  const toggleAudio = (skill: DbtSkillCardData) => {
    if (speakingSkillId === skill.id) {
      stopArabicSpeech();
      setSpeakingSkillId(null);
      return;
    }
    setSpeakingSkillId(skill.id);
    speakArabic(skill.audioScript, true);
    onLogSkillUsed(skill.code);
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSkillText.trim();
    if (!trimmed) return;
    onAddCustomSkill(trimmed, newSkillCategory);
    setNewSkillText('');
  };

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-ink)]">رافقني · فضاء الأزمة</h1>
          <p className="text-xs text-[var(--c-muted)] mt-0.5">
            مقياس الشدّة 0–10 · خطة الأزمة · التمارين الصوتية · المهارات
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            stopArabicSpeech();
            onBack();
          }}
          aria-label="العودة للرئيسية"
          className="w-11 h-11 rounded-full bg-white shadow-xs border border-[var(--c-border)] flex items-center justify-center text-[var(--c-ink)] hover:bg-[var(--c-soft)]"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </header>

      {/* Crisis Thermometer (0-10) with clinical routing */}
      <section
        aria-label="مقياس شدة الأزمة من 0 إلى 10"
        className={`rounded-[22px] p-4 border space-y-3.5 transition-colors ${tensionInfo.bg}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CompanionAvatar
              companion={profile.companion}
              mood={currentTension >= 8 ? 'worried' : currentTension <= 3 ? 'happy' : 'calm'}
              action={currentTension >= 8 ? 'breathing-out' : currentTension <= 3 ? 'celebrate' : 'idle'}
              speaking={speakingSkillId !== null}
              size={54}
            />
            <div>
              <div className="text-xs font-medium text-[var(--c-muted)]">مقياس شدّة النوبة الآن</div>
              <div className={`text-sm font-bold leading-snug ${tensionInfo.tone}`}>
                {tensionInfo.label}
              </div>
            </div>
          </div>

          <div className="text-left shrink-0">
            <span className={`text-3xl font-bold tabular-nums-western ${tensionInfo.tone}`}>
              {currentTension}
            </span>
            <span className="text-xs text-[var(--c-muted)] tabular-nums-western">/10</span>
          </div>
        </div>

        <div className="space-y-2">
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={currentTension}
            onChange={(e) => onChangeTension(Number(e.target.value))}
            aria-label="اختيار شدة التوتر من 0 إلى 10"
            className="w-full accent-[var(--c-accent)] h-2 cursor-pointer"
          />
          <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--c-muted)] tabular-nums-western">
            <span>0 هادئ</span>
            <span>4–7 متوسط</span>
            <span>8–10 ذروة</span>
          </div>
        </div>

        <p className="bg-white/90 rounded-xl px-3.5 py-2.5 text-xs text-[var(--c-ink)] leading-relaxed">
          {tensionInfo.guidance}
        </p>

        {/* Adaptive Level-Matched Primary Actions */}
        {isHighPeak ? (
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => {
                stopArabicSpeech();
                onLogSkillUsed('تنفّس 4-2-6 (ذروة 8+)');
                onNavigate('breathe');
              }}
              className="w-full min-h-[60px] rounded-2xl bg-[var(--c-calm)] hover:bg-[var(--c-calm-hover)] text-white px-4 py-3 flex items-center justify-between shadow-sm transition-colors"
            >
              <div className="flex items-center gap-3 text-right">
                <Wind className="w-6 h-6 text-[#C7E8EA] shrink-0" />
                <div>
                  <div className="text-base font-bold tabular-nums-western">
                    ابدئي التنفّس 4-2-6 فوراً
                  </div>
                  <div className="text-xs text-white/85">تهدئة جسدية مباشرة دون أسئلة</div>
                </div>
              </div>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  stopArabicSpeech();
                  onNavigate('audioExercises');
                }}
                className="min-h-[50px] rounded-2xl bg-white text-[var(--c-ink)] border border-[var(--c-border-input)] px-3 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Headphones className="w-4 h-4 text-[var(--c-calm)]" />
                <span>صوت بعينين مغمضتين</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopArabicSpeech();
                  onNavigate('sos');
                }}
                className="min-h-[50px] rounded-2xl bg-[#B83B14] text-white px-3 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <PhoneCall className="w-4 h-4" />
                <span>اتصال طارئ</span>
              </button>
            </div>
          </div>
        ) : isModerate ? (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                stopArabicSpeech();
                onLogSkillUsed('تأريض 5-4-3-2-1');
                onNavigate('ground');
              }}
              className="min-h-[54px] rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white px-3 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Eye className="w-4 h-4 text-[#FDE4D8]" />
              <span className="tabular-nums-western">تأريض 5-4-3-2-1</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopArabicSpeech();
                onNavigate('audioExercises');
              }}
              className="min-h-[54px] rounded-2xl bg-white text-[var(--c-ink)] border border-[var(--c-border-input)] px-3 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Headphones className="w-4 h-4 text-[var(--c-calm)]" />
              <span>تمارين صوتية</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopArabicSpeech();
                onNavigate('breathe');
              }}
              className="min-h-[50px] rounded-2xl bg-white text-[var(--c-ink)] border border-[var(--c-border-input)] px-3 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Wind className="w-4 h-4 text-[var(--c-calm)]" />
              <span className="tabular-nums-western">تنفّس 4-2-6</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopArabicSpeech();
                onNavigate('companion');
              }}
              className="min-h-[50px] rounded-2xl bg-white text-[var(--c-ink)] border border-[var(--c-border-input)] px-3 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <MessageSquare className="w-4 h-4 text-[var(--c-accent)]" />
              <span>تحدّث مع {companionMeta.name}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('crisisPlan')}
              className="min-h-[52px] rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white px-3 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <ClipboardList className="w-4 h-4 text-[#FDE4D8]" />
              <span>تحديث خطتي للأزمات</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('psychoeducation')}
              className="min-h-[52px] rounded-2xl bg-white text-[var(--c-ink)] border border-[var(--c-border-input)] px-3 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-[#B57208]" />
              <span>افهم نوبتك</span>
            </button>
          </div>
        )}
      </section>

      {/* Quick Personal Crisis Plan Strip */}
      <button
        type="button"
        onClick={() => onNavigate('crisisPlan')}
        className="w-full bg-white hover:bg-[var(--c-recessed)] rounded-[20px] border border-[var(--c-border)] p-4 flex items-center justify-between gap-3 text-right shadow-xs transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-11 h-11 rounded-2xl bg-[var(--c-soft)] text-[var(--c-accent)] flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[var(--c-ink)]">خطتي الشخصية للأزمات</div>
            <div className="text-xs text-[var(--c-muted)] truncate mt-0.5 tabular-nums-western">
              {crisisPlan.warningSigns.length} علامات إنذار · {crisisPlan.whatHelpsMe.length} خطوات مهدّئة مُعدّة مسبقاً
            </div>
          </div>
        </div>
        <span className="text-xs font-bold text-[var(--c-accent)] shrink-0">فتح</span>
      </button>

      {/* Interactive DBT Distress Tolerance Skills */}
      <section aria-label="مهارات التحمّل الانفعالي DBT" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--c-ink)]">مهارات الطوارئ (DBT)</h2>
          <span className="text-xs text-[var(--c-muted)]">مع توجيه صوتي</span>
        </div>

        <div className="space-y-2.5">
          {DBT_SKILLS.map((skill) => {
            const isOpen = expandedSkillId === skill.id;
            const isSpeaking = speakingSkillId === skill.id;

            return (
              <div
                key={skill.id}
                className="bg-white rounded-[20px] border border-[var(--c-border)] overflow-hidden shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setExpandedSkillId(isOpen ? '' : skill.id)}
                  className="w-full min-h-[62px] px-4 py-3 flex items-center justify-between gap-3 text-right hover:bg-[var(--c-recessed)] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        skill.id === 'tipp'
                          ? 'bg-[var(--c-calm-soft)] text-[var(--c-calm)]'
                          : skill.id === 'stop'
                            ? 'bg-[var(--c-soft)] text-[var(--c-accent)]'
                            : 'bg-[#FEF4DC] text-[#B57208]'
                      }`}
                    >
                      {skill.id === 'tipp' ? (
                        <Droplets className="w-5 h-5" />
                      ) : skill.id === 'stop' ? (
                        <Heart className="w-5 h-5" />
                      ) : (
                        <Sparkles className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--c-ink)] leading-snug">
                        {skill.title}
                      </div>
                      <div className="text-xs text-[var(--c-muted)] mt-0.5">{skill.subtitle}</div>
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-1 space-y-3 border-t border-[var(--c-soft)]">
                    <button
                      type="button"
                      onClick={() => toggleAudio(skill)}
                      className={`w-full min-h-[44px] rounded-xl px-3.5 text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                        isSpeaking
                          ? 'bg-[var(--c-dark)] text-white'
                          : 'bg-[var(--c-calm-soft)] text-[var(--c-calm-hover)] hover:bg-[#D2ECEE]'
                      }`}
                    >
                      {isSpeaking ? (
                        <>
                          <PauseCircle className="w-4 h-4" />
                          <span>إيقاف الصوت</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4 text-[var(--c-calm)]" />
                          <span>استماع للتوجيه الصوتي الهادئ</span>
                        </>
                      )}
                    </button>

                    <div className="space-y-2">
                      {skill.steps.map((stepText, idx) => {
                        const key = `${skill.id}-${idx}`;
                        const done = !!checkedSteps[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
                              if (!done) onLogSkillUsed(skill.code);
                            }}
                            className={`w-full min-h-[44px] rounded-xl p-3 text-right flex items-start gap-2.5 text-xs leading-relaxed transition-colors ${
                              done
                                ? 'bg-[#EAF7F0] text-[#165A38]'
                                : 'bg-[var(--c-recessed)] text-[var(--c-ink)] hover:bg-[var(--c-soft)]'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                                done
                                  ? 'bg-[#1E7A4C] text-white'
                                  : 'bg-white border border-[var(--c-border-soft)]'
                              }`}
                            >
                              {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </span>
                            <span>{stepText}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Personal Custom Coping Library: "ما يساعدني أنا" with Favorites & Filters */}
      <section
        aria-label="ما يساعدني أنا - أدواتي المخصّصة"
        className="bg-white rounded-[20px] border border-[var(--c-border)] p-4 space-y-3 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--c-ink)]">ما يساعدني أنا (أدواتي المخصّصة)</h2>
            <p className="text-xs text-[var(--c-muted)] mt-0.5 tabular-nums-western">
              {customSkills.length} أدوات · {customSkills.filter((s) => s.favorite).length} مفضّلة
            </p>
          </div>
        </div>

        {/* Category Filter Bar styled like DBT-Mind Skills filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['all', 'favorites', 'body', 'senses', 'mind'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSkillFilter(cat)}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                skillFilter === cat
                  ? 'bg-[var(--c-accent)] text-white'
                  : 'bg-[var(--c-recessed)] text-[var(--c-muted)] hover:bg-[var(--c-soft)]'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {filteredCustomSkills.map((item) => {
            const done = !!checkedCustomIds[item.id];
            return (
              <div
                key={item.id}
                className={`min-h-[48px] rounded-xl px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                  done ? 'bg-[#EAF7F0]' : 'bg-[var(--c-recessed)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setCheckedCustomIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                    if (!done) onLogSkillUsed(item.title);
                  }}
                  className="flex items-center gap-2.5 text-right flex-1 min-h-[40px]"
                >
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                      done ? 'bg-[#1E7A4C] text-white' : 'bg-white border border-[var(--c-border-soft)]'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-sm leading-snug ${
                        done ? 'line-through text-[#1E7A4C]' : 'text-[var(--c-ink)]'
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[var(--c-muted)]">
                      {CATEGORY_LABELS[item.category]}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteSkill(item.id)}
                    aria-label={item.favorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                    className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white transition-colors"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        item.favorite
                          ? 'fill-[var(--c-accent)] text-[var(--c-accent)]'
                          : 'text-[var(--c-muted)]'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveCustomSkill(item.id)}
                    aria-label={`حذف ${item.title}`}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--c-muted)] hover:text-[#B83B14] hover:bg-white transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredCustomSkills.length === 0 && (
            <p className="text-xs text-center text-[var(--c-muted)] py-3">
              لا توجد أدوات في هذا التصنيف بعد.
            </p>
          )}
        </div>

        <form onSubmit={handleAddSkill} className="space-y-2 pt-1">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newSkillText}
              onChange={(e) => setNewSkillText(e.target.value)}
              placeholder="أضيفي ما يساعدكِ شخصياً..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm text-[var(--c-ink)] placeholder:text-[var(--c-muted)]/70 focus:outline-2 focus:outline-[var(--c-accent)]"
            />
            <button
              type="submit"
              aria-label="إضافة أداة مهدئة"
              className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white flex items-center justify-center transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {(['body', 'senses', 'mind', 'social'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setNewSkillCategory(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  newSkillCategory === cat
                    ? 'bg-[var(--c-soft)] text-[var(--c-accent)]'
                    : 'text-[var(--c-muted)] hover:bg-[var(--c-recessed)]'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </form>
      </section>
    </div>
  );
};
