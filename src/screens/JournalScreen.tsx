import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  FileText,
  Plus,
  X,
} from 'lucide-react';
import { DailyMoodLevel, DiaryCardEntry, PanicEpisode } from '../types';

interface JournalScreenProps {
  episodes: PanicEpisode[];
  diaryEntries: DiaryCardEntry[];
  initialTab?: 'episodes' | 'diary';
  onAddEpisode: (episode: Omit<PanicEpisode, 'id'>) => void;
  onAddDiaryEntry: (entry: Omit<DiaryCardEntry, 'id'>) => void;
  onOpenReport: () => void;
  onBack: () => void;
}

const TOOL_LABELS: Record<PanicEpisode['toolUsed'], string> = {
  breathe: 'التنفس 4-2-6',
  ground: 'التأريض 5-4-3-2-1',
  chat: 'المرافق',
  sos: 'الطوارئ',
  none: 'دون أداة',
};

const MOOD_OPTIONS: Array<{ id: DailyMoodLevel; label: string }> = [
  { id: 'calm', label: 'هادئ' },
  { id: 'balanced', label: 'متوازن' },
  { id: 'anxious', label: 'قلق خفيف' },
  { id: 'tense', label: 'متوتّر' },
  { id: 'exhausted', label: 'مُرهق' },
];

const MOOD_LABEL_MAP: Record<DailyMoodLevel, string> = {
  calm: 'هادئ',
  balanced: 'متوازن',
  anxious: 'قلق خفيف',
  tense: 'متوتّر',
  exhausted: 'مُرهق',
};

const EMOTION_OPTIONS = ['قلق', 'خوف', 'توتّر', 'إرهاق', 'طمأنينة', 'هدوء'];
const SKILL_OPTIONS = ['تنفّس 4-2-6', 'تأريض 5-4-3-2-1', 'TIPP', 'STOP', 'القبول الجذري'];

export const JournalScreen: React.FC<JournalScreenProps> = ({
  episodes,
  diaryEntries,
  initialTab = 'episodes',
  onAddEpisode,
  onAddDiaryEntry,
  onOpenReport,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'episodes' | 'diary'>(initialTab);
  const [showAddModal, setShowAddModal] = useState(false);

  // Manual episode form state
  const [duration, setDuration] = useState(6);
  const [peakHr, setPeakHr] = useState(114);
  const [intensity, setIntensity] = useState(6);
  const [trigger, setTrigger] = useState('');
  const [thought, setThought] = useState('');
  const [toolUsed, setToolUsed] = useState<PanicEpisode['toolUsed']>('breathe');

  // Daily Mood & Anticipatory Anxiety Diary Card form state
  const [diaryMood, setDiaryMood] = useState<DailyMoodLevel>('balanced');
  const [anticipatoryAnxiety, setAnticipatoryAnxiety] = useState(4);
  const [diaryDistress, setDiaryDistress] = useState(4);
  const [selectedEmotions, setSelectedEmotions] = useState<string[]>(['قلق']);
  const [selectedSkills, setSelectedSkills] = useState<string[]>(['تنفّس 4-2-6']);
  const [diaryNote, setDiaryNote] = useState('');
  const [diarySavedToast, setDiarySavedToast] = useState(false);

  const stats = useMemo(() => {
    const count = episodes.length;
    if (count === 0) {
      return { count: 0, avgDuration: 0, avgIntensity: 0 };
    }
    const avgDuration = Math.round(
      episodes.reduce((acc, e) => acc + e.durationMinutes, 0) / count
    );
    const avgIntensity = Number(
      (episodes.reduce((acc, e) => acc + e.intensity, 0) / count).toFixed(1)
    );
    return { count, avgDuration, avgIntensity };
  }, [episodes]);

  const weeklyCounts = useMemo(() => {
    const buckets = [1, 0, 2, 1];
    if (episodes.length > 4) {
      buckets[3] += episodes.length - 4;
    }
    return buckets;
  }, [episodes.length]);

  const maxWeek = Math.max(1, ...weeklyCounts);

  const handleCreateEpisode = (e: React.FormEvent) => {
    e.preventDefault();
    onAddEpisode({
      startedAt: new Date().toISOString(),
      durationMinutes: Math.max(1, duration),
      peakHeartRate: Math.max(60, peakHr),
      postToolHeartRate: Math.max(65, peakHr - 18),
      intensity,
      trigger: trigger.trim() || 'موقف يومي مقلق',
      automaticThought: thought.trim() || undefined,
      toolUsed,
      source: 'manual',
    });
    setTrigger('');
    setThought('');
    setShowAddModal(false);
  };

  const handleSaveDiary = (e: React.FormEvent) => {
    e.preventDefault();
    const today = new Date().toISOString().slice(0, 10);
    onAddDiaryEntry({
      date: today,
      mood: diaryMood,
      anticipatoryAnxiety,
      distressLevel: diaryDistress,
      emotions: selectedEmotions,
      skillsPracticed: selectedSkills,
      note: diaryNote.trim(),
    });
    setDiaryNote('');
    setDiarySavedToast(true);
    window.setTimeout(() => setDiarySavedToast(false), 2500);
  };

  const toggleItem = (list: string[], setter: React.Dispatch<React.SetStateAction<string[]>>, val: string) => {
    setter(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

  const formatEpisodeDate = (iso: string) => {
    try {
      const d = new Date(iso);
      const dayMonth = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', {
        day: 'numeric',
        month: 'long',
      }).format(d);
      const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      return `${dayMonth} · ${time}`;
    } catch {
      return iso;
    }
  };

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-ink)]">سجلّ النوبات</h1>
          <p className="text-xs text-[var(--c-muted)] mt-0.5 tabular-nums-western">
            متابعة شخصية محلية · بطاقة DBT اليومية
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenReport}
            className="min-h-[42px] px-3 rounded-xl bg-[var(--c-soft)] hover:bg-[var(--c-soft-hover)] text-[var(--c-ink)] text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <FileText className="w-4 h-4 text-[var(--c-accent)]" />
            <span>تقرير الأخصائي</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            aria-label="العودة"
            className="w-11 h-11 rounded-full bg-white shadow-xs border border-[var(--c-border)] flex items-center justify-center text-[var(--c-ink)] hover:bg-[var(--c-soft)]"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Segmented Switch: Panic Log vs DBT Diary Card */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--c-soft)] rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab('episodes')}
          className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
            activeTab === 'episodes'
              ? 'bg-[var(--c-accent)] text-white shadow-xs'
              : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
          }`}
        >
          سجلّ النوبات
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('diary')}
          className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
            activeTab === 'diary'
              ? 'bg-[var(--c-accent)] text-white shadow-xs'
              : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
          }`}
        >
          بطاقة اليوم (DBT)
        </button>
      </div>

      {activeTab === 'episodes' ? (
        <>
          {/* 3 Monthly KPI Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-[var(--c-dark)] text-white rounded-[20px] p-3.5 text-center shadow-xs">
              <div className="text-2xl font-bold tabular-nums-western">{stats.count}</div>
              <div className="text-xs text-[var(--c-dark-accent)] mt-1">نوبات</div>
            </div>
            <div className="bg-white rounded-[20px] p-3.5 text-center shadow-xs border border-[var(--c-border)]">
              <div className="text-2xl font-bold text-[var(--c-ink)] tabular-nums-western">
                {stats.avgDuration} د
              </div>
              <div className="text-xs text-[var(--c-muted)] mt-1">متوسط المدة</div>
            </div>
            <div className="bg-white rounded-[20px] p-3.5 text-center shadow-xs border border-[var(--c-border)]">
              <div className="text-2xl font-bold text-[var(--c-ink)] tabular-nums-western">
                {stats.avgIntensity}
              </div>
              <div className="text-xs text-[var(--c-muted)] mt-1">متوسط الشدة</div>
            </div>
          </div>

          {/* Weekly Bar Chart */}
          <section className="bg-white rounded-[22px] p-4 shadow-xs border border-[var(--c-border)] space-y-4">
            <h2 className="text-base font-bold text-[var(--c-ink)]">عدد النوبات حسب الأسبوع</h2>
            <div className="grid grid-cols-4 gap-3 items-end h-32 pt-2">
              {weeklyCounts.map((count, idx) => {
                const heightPct = count === 0 ? 16 : Math.max(30, Math.round((count / maxWeek) * 100));
                return (
                  <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div
                      className={`w-9 rounded-xl transition-all ${
                        count === 0 ? 'bg-[var(--c-soft)]' : 'bg-[var(--c-accent)]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-xs text-[var(--c-muted)] tabular-nums-western">أ {idx + 1}</span>
                    <span className="text-xs font-bold text-[var(--c-ink)] tabular-nums-western">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Frequent Triggers */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--c-muted)]">
            <span className="font-bold text-[var(--c-ink)]">أهم المثيرات:</span>
            <span>الامتحانات</span>
            <span aria-hidden="true">·</span>
            <span>الأماكن المزدحمة</span>
            <span aria-hidden="true">·</span>
            <span>قلة النوم</span>
          </div>

          {/* Chronological Episodes List */}
          <div className="space-y-3">
            {episodes.map((ep) => (
              <article
                key={ep.id}
                className="bg-white rounded-[20px] p-4 shadow-xs border border-[var(--c-border)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-[var(--c-ink)] tabular-nums-western">
                    {formatEpisodeDate(ep.startedAt)}
                  </div>
                  <span className="text-xs font-bold text-[#B83B14] tabular-nums-western">
                    الشدة {ep.intensity}/10
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--c-muted)] tabular-nums-western">
                  <span>المدة {ep.durationMinutes} د</span>
                  <span aria-hidden="true">·</span>
                  <span>ذروة النبض {ep.peakHeartRate}</span>
                  <span aria-hidden="true">·</span>
                  <span>{TOOL_LABELS[ep.toolUsed]}</span>
                </div>

                <p className="text-xs text-[var(--c-ink)]">المثير: {ep.trigger}</p>
              </article>
            ))}
          </div>

          {/* Manual Add Dashed Button */}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="w-full min-h-[54px] rounded-[20px] border-2 border-dashed border-[var(--c-border-strong)] hover:bg-[var(--c-soft)]/70 text-[var(--c-accent)] font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة نوبة يدوياً</span>
          </button>
        </>
      ) : (
        /* Daily Mood & Anticipatory Anxiety Diary Card */
        <div className="space-y-4">
          <form
            onSubmit={handleSaveDiary}
            className="bg-white rounded-[22px] p-4 shadow-xs border border-[var(--c-border)] space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-[var(--c-ink)]">
                المزاج اليومي وقلق الترقّب (دقيقة واحدة)
              </h2>
              <p className="text-xs text-[var(--c-muted)] mt-0.5">
                تابعي حالتكِ وقلق الترقّب بين النوبات، وليس أثناء النوبات فقط
              </p>
            </div>

            {/* Daily Mood Selector */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--c-ink)] block">كيف كان مزاجكِ اليوم؟</span>
              <div className="grid grid-cols-5 gap-1.5">
                {MOOD_OPTIONS.map((m) => {
                  const active = diaryMood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDiaryMood(m.id)}
                      className={`min-h-[42px] px-1 rounded-xl text-[11px] font-bold transition-colors ${
                        active
                          ? 'bg-[var(--c-accent)] text-white'
                          : 'bg-[var(--c-recessed)] text-[var(--c-muted)] hover:bg-[var(--c-soft)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Anticipatory Anxiety Slider (between panic attacks) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[var(--c-ink)]">قلق الترقّب بين النوبات (الخوف من حدوث نوبة)</span>
                <span className="text-[#B83B14] font-bold tabular-nums-western">
                  {anticipatoryAnxiety}/10
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={anticipatoryAnxiety}
                onChange={(e) => setAnticipatoryAnxiety(Number(e.target.value))}
                className="w-full accent-[#B83B14]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[var(--c-ink)]">متوسط التوتر العام اليوم</span>
                <span className="text-[var(--c-calm)] font-bold tabular-nums-western">{diaryDistress}/10</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={diaryDistress}
                onChange={(e) => setDiaryDistress(Number(e.target.value))}
                className="w-full accent-[var(--c-calm)]"
              />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--c-ink)] block">المشاعر الأبرز اليوم</span>
              <div className="flex flex-wrap gap-2">
                {EMOTION_OPTIONS.map((em) => {
                  const active = selectedEmotions.includes(em);
                  return (
                    <button
                      key={em}
                      type="button"
                      onClick={() => toggleItem(selectedEmotions, setSelectedEmotions, em)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--c-accent)] text-white'
                          : 'bg-[var(--c-recessed)] text-[var(--c-muted)] hover:bg-[var(--c-soft)]'
                      }`}
                    >
                      {em}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--c-ink)] block">مهارات التهدئة المطبّقة</span>
              <div className="flex flex-wrap gap-2">
                {SKILL_OPTIONS.map((sk) => {
                  const active = selectedSkills.includes(sk);
                  return (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => toggleItem(selectedSkills, setSelectedSkills, sk)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors ${
                        active
                          ? 'bg-[var(--c-calm-soft)] text-[var(--c-calm-hover)] border border-[var(--c-calm)]'
                          : 'bg-[var(--c-recessed)] text-[var(--c-muted)] border border-transparent hover:bg-[var(--c-soft)]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-[var(--c-calm)]" />}
                      <span>{sk}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <textarea
              rows={2}
              value={diaryNote}
              onChange={(e) => setDiaryNote(e.target.value)}
              placeholder="ملاحظة قصيرة ليومك أو ما ساعدكِ اليوم..."
              className="w-full p-3 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm text-[var(--c-ink)] focus:outline-2 focus:outline-[var(--c-accent)]"
            />

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-bold text-sm transition-colors"
            >
              حفظ بطاقة اليوم
            </button>

            {diarySavedToast && (
              <p className="text-xs font-semibold text-center text-[#1E7A4C]">
                تم حفظ بطاقة اليوم في سجلّكِ المحلي وتضمينها في تقرير الأخصائي.
              </p>
            )}
          </form>

          {diaryEntries.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-[var(--c-ink)]">سجلّ المزاج وقلق الترقّب</h3>
              {diaryEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-white rounded-[18px] p-3.5 border border-[var(--c-border)] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--c-ink)] tabular-nums-western">
                      {entry.date}
                      {entry.mood ? ` · ${MOOD_LABEL_MAP[entry.mood]}` : ''}
                    </span>
                    <span className="font-bold text-[#B83B14] tabular-nums-western">
                      قلق الترقّب {entry.anticipatoryAnxiety ?? entry.distressLevel}/10
                    </span>
                  </div>
                  <div className="text-xs text-[var(--c-muted)]">
                    المشاعر: {entry.emotions.join(' · ') || 'غير محدد'}
                  </div>
                  <div className="text-xs text-[var(--c-calm)] font-medium">
                    المهارات: {entry.skillsPracticed.join(' · ') || '—'}
                  </div>
                  {entry.note && <p className="text-xs text-[var(--c-ink)] pt-0.5">{entry.note}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Manual Episode Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--c-dark)]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="إضافة نوبة يدوياً"
        >
          <form
            onSubmit={handleCreateEpisode}
            className="w-full max-w-md bg-white rounded-t-[24px] sm:rounded-[24px] p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[var(--c-ink)]">إضافة نوبة يدوياً</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-10 h-10 rounded-full bg-[var(--c-recessed)] flex items-center justify-center text-[var(--c-ink)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-xs text-[var(--c-muted)]">المدة (د)</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm tabular-nums-western"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[var(--c-muted)]">ذروة النبض</span>
                <input
                  type="number"
                  min={60}
                  max={200}
                  value={peakHr}
                  onChange={(e) => setPeakHr(Number(e.target.value))}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm tabular-nums-western"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[var(--c-muted)]">الشدة (0-10)</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={intensity}
                  onChange={(e) => setIntensity(Number(e.target.value))}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm tabular-nums-western"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs text-[var(--c-muted)]">المثير</span>
              <input
                type="text"
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
                placeholder="مثلاً: مكان مزدحم، قبل الامتحان..."
                className="mt-1 w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs text-[var(--c-muted)]">الفكرة التلقائية (اختياري)</span>
              <input
                type="text"
                value={thought}
                onChange={(e) => setThought(e.target.value)}
                placeholder="مثلاً: سأفقد السيطرة..."
                className="mt-1 w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs text-[var(--c-muted)]">الأداة المستخدمة</span>
              <select
                value={toolUsed}
                onChange={(e) => setToolUsed(e.target.value as PanicEpisode['toolUsed'])}
                className="mt-1 w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm"
              >
                <option value="breathe">التنفس 4-2-6</option>
                <option value="ground">التأريض 5-4-3-2-1</option>
                <option value="chat">الحديث مع المرافق</option>
                <option value="sos">الطوارئ</option>
                <option value="none">دون أداة</option>
              </select>
            </label>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-bold text-sm"
            >
              حفظ في السجلّ
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
