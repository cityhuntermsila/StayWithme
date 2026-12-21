import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Edit3,
  Heart,
  PhoneCall,
  Plus,
  Trash2,
  Volume2,
} from 'lucide-react';
import { AppScreen, PersonalCrisisPlan, UserProfile } from '../types';
import { speakArabic } from '../utils/voiceAndHaptics';

interface CrisisPlanScreenProps {
  profile: UserProfile;
  crisisPlan: PersonalCrisisPlan;
  onUpdateCrisisPlan: (updater: (prev: PersonalCrisisPlan) => PersonalCrisisPlan) => void;
  onNavigate: (screen: AppScreen) => void;
  onBack: () => void;
}

export const CrisisPlanScreen: React.FC<CrisisPlanScreenProps> = ({
  profile,
  crisisPlan,
  onUpdateCrisisPlan,
  onNavigate,
  onBack,
}) => {
  const [mode, setMode] = useState<'use' | 'edit'>('use');
  const [checkedHelp, setCheckedHelp] = useState<Record<number, boolean>>({});
  const [newWarning, setNewWarning] = useState('');
  const [newHelp, setNewHelp] = useState('');
  const [newNote, setNewNote] = useState('');

  const addItem = (
    field: 'warningSigns' | 'whatHelpsMe' | 'reassuringNotes',
    value: string,
    clear: () => void
  ) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    onUpdateCrisisPlan((prev) => ({
      ...prev,
      [field]: [...prev[field], trimmed],
    }));
    clear();
  };

  const removeItem = (
    field: 'warningSigns' | 'whatHelpsMe' | 'reassuringNotes',
    index: number
  ) => {
    onUpdateCrisisPlan((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-ink)]">خطتي الشخصية للأزمات</h1>
          <p className="text-xs text-[var(--c-muted)] mt-0.5 tabular-nums-western">
            مُعدّة بهدوء مع الأخصائي النفسي · آخر تحديث {crisisPlan.preparedWithPsychologistAt || 'اليوم'}
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          aria-label="العودة"
          className="w-11 h-11 rounded-full bg-white shadow-xs border border-[var(--c-border)] flex items-center justify-center text-[var(--c-ink)] hover:bg-[var(--c-soft)]"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </header>

      {/* Switch: Crisis Step-by-Step Mode vs Calm Preparation Mode */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--c-soft)] rounded-2xl">
        <button
          type="button"
          onClick={() => setMode('use')}
          className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
            mode === 'use'
              ? 'bg-[var(--c-accent)] text-white shadow-xs'
              : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
          }`}
        >
          تطبيق الخطة الآن
        </button>
        <button
          type="button"
          onClick={() => setMode('edit')}
          className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors ${
            mode === 'edit'
              ? 'bg-[var(--c-accent)] text-white shadow-xs'
              : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          <span>إعداد وتعديل بهدوء</span>
        </button>
      </div>

      {/* Step 1: Early Warning Signs */}
      <section className="bg-white rounded-[22px] p-4 border border-[var(--c-border)] shadow-xs space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-[#FCE7DF] text-[#B83B14] font-bold text-sm tabular-nums-western flex items-center justify-center shrink-0">
            1
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--c-ink)]">علامات الإنذار المبكّر لديّ</h2>
            <p className="text-xs text-[var(--c-muted)]">كيف أعرف أن النوبة بدأت تقترب؟</p>
          </div>
        </div>

        <ul className="space-y-2">
          {crisisPlan.warningSigns.map((sign, idx) => (
            <li
              key={idx}
              className="rounded-xl bg-[var(--c-recessed)] px-3.5 py-2.5 text-sm text-[var(--c-ink)] flex items-center justify-between gap-2"
            >
              <span className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--c-accent)] shrink-0 mt-0.5" />
                <span>{sign}</span>
              </span>
              {mode === 'edit' && (
                <button
                  type="button"
                  onClick={() => removeItem('warningSigns', idx)}
                  aria-label="حذف العلامة"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--c-muted)] hover:text-[#B83B14]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </li>
          ))}
        </ul>

        {mode === 'edit' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addItem('warningSigns', newWarning, () => setNewWarning(''));
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={newWarning}
              onChange={(e) => setNewWarning(e.target.value)}
              placeholder="أضيفي علامة إنذار مبكّر..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm focus:outline-2 focus:outline-[var(--c-accent)]"
            />
            <button
              type="submit"
              aria-label="إضافة علامة"
              className="w-11 h-11 rounded-xl bg-[var(--c-accent)] text-white flex items-center justify-center shrink-0"
            >
              <Plus className="w-5 h-5" />
            </button>
          </form>
        )}
      </section>

      {/* Step 2: What Helps Me Personally */}
      <section className="bg-white rounded-[22px] p-4 border border-[var(--c-border)] shadow-xs space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-[var(--c-calm-soft)] text-[var(--c-calm)] font-bold text-sm tabular-nums-western flex items-center justify-center shrink-0">
            2
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--c-ink)]">ما يساعدني أنا شخصياً</h2>
            <p className="text-xs text-[var(--c-muted)]">خطوات عملية مجرّبة لتخفيف شدّة النوبة</p>
          </div>
        </div>

        <div className="space-y-2">
          {crisisPlan.whatHelpsMe.map((step, idx) => {
            const done = !!checkedHelp[idx];
            return (
              <div
                key={idx}
                className={`rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                  done ? 'bg-[#EAF7F0]' : 'bg-[var(--c-recessed)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setCheckedHelp((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  className="flex items-start gap-2.5 text-right flex-1"
                >
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                      done ? 'bg-[#1E7A4C] text-white' : 'bg-white border border-[var(--c-border-soft)]'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                  <span className={`text-sm ${done ? 'line-through text-[#1E7A4C]' : 'text-[var(--c-ink)]'}`}>
                    {step}
                  </span>
                </button>
                {mode === 'edit' && (
                  <button
                    type="button"
                    onClick={() => removeItem('whatHelpsMe', idx)}
                    aria-label="حذف الخطوة"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--c-muted)] hover:text-[#B83B14]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {mode === 'edit' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addItem('whatHelpsMe', newHelp, () => setNewHelp(''));
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={newHelp}
              onChange={(e) => setNewHelp(e.target.value)}
              placeholder="أضيفي خطوة تساعدكِ..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--c-recessed)] border border-[var(--c-border-input)] text-sm focus:outline-2 focus:outline-[var(--c-accent)]"
            />
            <button
              type="submit"
              aria-label="إضافة خطوة"
              className="w-11 h-11 rounded-xl bg-[var(--c-accent)] text-white flex items-center justify-center shrink-0"
            >
              <Plus className="w-5 h-5" />
            </button>
          </form>
        )}
      </section>

      {/* Step 3: Reassuring Support Notes */}
      <section className="bg-[var(--c-soft)] rounded-[22px] p-4 border border-[var(--c-border-soft)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-[var(--c-accent)] text-white font-bold text-sm tabular-nums-western flex items-center justify-center shrink-0">
              3
            </span>
            <div>
              <h2 className="text-base font-bold text-[var(--c-ink)]">رسائل طمأنة أذكّر بها نفسي</h2>
              <p className="text-xs text-[var(--c-muted)]">مكتوبة مع أخصائيّتي أو شخصي الموثوق</p>
            </div>
          </div>
          <Heart className="w-5 h-5 text-[var(--c-accent)]" />
        </div>

        <div className="space-y-2">
          {crisisPlan.reassuringNotes.map((note, idx) => (
            <div
              key={idx}
              className="bg-white/95 rounded-2xl p-3.5 text-sm text-[var(--c-ink)] leading-relaxed flex items-start justify-between gap-2"
            >
              <p className="flex-1">{note}</p>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => speakArabic(note, true)}
                  aria-label="قراءة الرسالة صوتياً"
                  className="w-9 h-9 rounded-xl bg-[var(--c-calm-soft)] text-[var(--c-calm)] flex items-center justify-center"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                {mode === 'edit' && (
                  <button
                    type="button"
                    onClick={() => removeItem('reassuringNotes', idx)}
                    aria-label="حذف الرسالة"
                    className="w-9 h-9 rounded-xl text-[var(--c-muted)] hover:text-[#B83B14] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {mode === 'edit' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addItem('reassuringNotes', newNote, () => setNewNote(''));
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="اكتبي رسالة مطمئنة لنفسكِ..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white border border-[var(--c-border-soft)] text-sm focus:outline-2 focus:outline-[var(--c-accent)]"
            />
            <button
              type="submit"
              aria-label="إضافة رسالة"
              className="w-11 h-11 rounded-xl bg-[var(--c-accent)] text-white flex items-center justify-center shrink-0"
            >
              <Plus className="w-5 h-5" />
            </button>
          </form>
        )}
      </section>

      {/* Step 4: Who to Call Immediately */}
      <section className="bg-white rounded-[22px] p-4 border border-[var(--c-border)] shadow-xs space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-[var(--c-dark)] text-white font-bold text-sm tabular-nums-western flex items-center justify-center shrink-0">
            4
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--c-ink)]">من أتصل به إذا احتجتُ مساعدة</h2>
            <p className="text-xs text-[var(--c-muted)]">تواصل مباشر بضغطة واحدة</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={`tel:${profile.trustedContact.phone}`}
            className="min-h-[54px] rounded-2xl bg-[#B83B14] hover:bg-[#982E0E] text-white px-3 flex items-center justify-center gap-2 text-xs font-bold transition-colors"
          >
            <PhoneCall className="w-4 h-4" />
            <span>اتصلي بـ{profile.trustedContact.name}</span>
          </a>
          <button
            type="button"
            onClick={() => onNavigate('sos')}
            className="min-h-[54px] rounded-2xl bg-[var(--c-dark)] hover:bg-[var(--c-dark-2)] text-white px-3 flex items-center justify-center gap-2 text-xs font-bold transition-colors"
          >
            <PhoneCall className="w-4 h-4 text-[var(--c-dark-accent)]" />
            <span>الأخصائية والطوارئ 14</span>
          </button>
        </div>
      </section>
    </div>
  );
};
