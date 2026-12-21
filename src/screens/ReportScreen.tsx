import React, { useMemo, useState } from 'react';
import { Check, ChevronRight, FileText, Lock, Printer, Send } from 'lucide-react';
import { DiaryCardEntry, PanicEpisode, UserProfile } from '../types';

interface ReportScreenProps {
  profile: UserProfile;
  episodes: PanicEpisode[];
  diaryEntries: DiaryCardEntry[];
  onToggleShareBiometrics: () => void;
  onBack: () => void;
}

export const ReportScreen: React.FC<ReportScreenProps> = ({
  profile,
  episodes,
  diaryEntries,
  onToggleShareBiometrics,
  onBack,
}) => {
  const [sentNotice, setSentNotice] = useState(false);

  const avgAnticipatory = useMemo(() => {
    if (diaryEntries.length === 0) return 4.2;
    const sum = diaryEntries.reduce(
      (acc, d) => acc + (d.anticipatoryAnxiety ?? d.distressLevel),
      0
    );
    return Number((sum / diaryEntries.length).toFixed(1));
  }, [diaryEntries]);

  const chartData = useMemo(() => {
    const peaks =
      episodes.length >= 2
        ? [...episodes].reverse().slice(-5).map((e) => e.peakHeartRate)
        : [128, 124, 112, 118, 108];

    const minVal = Math.min(...peaks) - 8;
    const maxVal = Math.max(...peaks) + 8;
    const range = Math.max(10, maxVal - minVal);
    const width = 260;
    const height = 80;

    return peaks.map((val, idx) => {
      const x = 18 + (idx * (width - 36)) / Math.max(1, peaks.length - 1);
      const y = height - 14 - ((val - minVal) / range) * (height - 28);
      return { x, y, val };
    });
  }, [episodes]);

  const thoughtsSummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ep of episodes) {
      if (ep.automaticThought) {
        counts.set(ep.automaticThought, (counts.get(ep.automaticThought) || 0) + 1);
      }
    }
    if (counts.size === 0) {
      return [
        { text: '«قلبي سيتوقف»', count: 3 },
        { text: '«سأفقد السيطرة أمام الناس»', count: 2 },
      ];
    }
    return Array.from(counts.entries())
      .slice(0, 4)
      .map(([text, count]) => ({ text: `«${text}»`, count }));
  }, [episodes]);

  const handleSendReport = () => {
    setSentNotice(true);
    window.setTimeout(() => setSentNotice(false), 3200);
  };

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-ink)]">تقرير للأخصائي</h1>
          <p className="text-xs text-[var(--c-muted)] mt-0.5 tabular-nums-western">
            ملخّص آخر 30 يوماً · متابعة عيادية
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          aria-label="العودة للسجل"
          className="w-11 h-11 rounded-full bg-white shadow-xs border border-[var(--c-border)] flex items-center justify-center text-[var(--c-ink)] hover:bg-[var(--c-soft)]"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </header>

      {/* Recipient Card */}
      <div className="bg-white rounded-[20px] p-4 shadow-xs border border-[var(--c-border)] flex items-center gap-3">
        <span className="w-11 h-11 rounded-full bg-[var(--c-soft)] text-[var(--c-accent)] flex items-center justify-center shrink-0">
          <FileText className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <div className="text-xs text-[var(--c-muted)]">يُرسل إلى</div>
          <div className="text-sm font-bold text-[var(--c-ink)] truncate">
            {profile.psychologist.name}
          </div>
        </div>
      </div>

      {/* Peak HR Line Chart */}
      <section className="bg-white rounded-[22px] p-4 shadow-xs border border-[var(--c-border)] space-y-3">
        <h2 className="text-base font-bold text-[var(--c-ink)]">ذروة النبض في كل نوبة (ن/د)</h2>

        {profile.settings.shareBiometrics ? (
          <div className="pt-1">
            <svg viewBox="0 0 260 90" className="w-full h-24 overflow-visible">
              <line x1="12" y1="78" x2="248" y2="78" stroke="var(--c-border)" strokeWidth="1.2" />
              <polyline
                fill="none"
                stroke="var(--c-accent)"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartData.map((p) => `${p.x},${p.y}`).join(' ')}
              />
              {chartData.map((p, idx) => (
                <g key={idx}>
                  <circle cx={p.x} cy={p.y} r="4.5" fill="var(--c-accent)" />
                  <text
                    x={p.x}
                    y={p.y - 9}
                    textAnchor="middle"
                    className="fill-[var(--c-muted)] text-[10px] font-semibold tabular-nums-western"
                  >
                    {p.val}
                  </text>
                </g>
              ))}
            </svg>
            <p className="text-xs font-semibold text-[#1E7A4C] mt-1">
              الذروة تنخفض، والنوبات أقصر منذ بدء تمارين التنفّس والتأريض.
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--c-muted)] bg-[var(--c-recessed)] rounded-xl p-3">
            مشاركة البيانات الحيوية متوقفة حالياً — لن تُضمّن قياسات النبض في التقرير المرسل.
          </p>
        )}
      </section>

      {/* Daily Mood & Anticipatory Anxiety Between Crises */}
      <section className="bg-white rounded-[22px] p-4 shadow-xs border border-[var(--c-border)] space-y-2">
        <h2 className="text-base font-bold text-[var(--c-ink)]">المزاج وقلق الترقّب بين النوبات</h2>
        <div className="flex items-center justify-between text-sm">
          <span className="text-[var(--c-muted)]">متوسط قلق الترقّب اليومي ({diaryEntries.length} أيام مسجّلة)</span>
          <span className="font-bold text-[var(--c-accent)] tabular-nums-western">{avgAnticipatory} / 10</span>
        </div>
      </section>

      {/* Recurring Automatic Thoughts */}
      <section className="bg-white rounded-[22px] p-4 shadow-xs border border-[var(--c-border)] space-y-2.5">
        <h2 className="text-base font-bold text-[var(--c-ink)]">الأفكار التلقائية المتكررة</h2>
        <div className="space-y-2">
          {thoughtsSummary.map((item) => (
            <div key={item.text} className="flex items-center justify-between text-sm">
              <span className="text-[var(--c-ink)]">{item.text}</span>
              <span className="font-bold text-[var(--c-muted)] tabular-nums-western">
                {item.count} {item.count === 1 ? 'مرة' : item.count === 2 ? 'مرتان' : 'مرات'}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Tool Effectiveness */}
      <section className="bg-white rounded-[22px] p-4 shadow-xs border border-[var(--c-border)] space-y-2.5">
        <h2 className="text-base font-bold text-[var(--c-ink)]">الأدوات الأكثر فاعلية</h2>
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[var(--c-ink)] tabular-nums-western">التنفس 4-2-6</span>
            <span className="font-bold text-[var(--c-calm)] tabular-nums-western">النبض -22 ن/د</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--c-ink)] tabular-nums-western">التأريض 5-4-3-2-1</span>
            <span className="font-bold text-[var(--c-calm)] tabular-nums-western">النبض -15 ن/د</span>
          </div>
        </div>
      </section>

      {/* Biometric Consent Toggle */}
      <button
        type="button"
        onClick={onToggleShareBiometrics}
        aria-pressed={profile.settings.shareBiometrics}
        className="w-full min-h-[54px] bg-[var(--c-soft)] rounded-[18px] px-4 py-3 flex items-center justify-between gap-3"
      >
        <span className="flex items-center gap-2.5 text-sm font-semibold text-[var(--c-ink)]">
          <Lock className="w-4 h-4 text-[var(--c-accent)]" />
          <span>مشاركة البيانات الحيوية</span>
        </span>
        <span
          className={`w-6 h-6 rounded-md flex items-center justify-center ${
            profile.settings.shareBiometrics
              ? 'bg-[var(--c-accent)] text-white'
              : 'bg-white border-2 border-[var(--c-border-strong)]'
          }`}
        >
          {profile.settings.shareBiometrics && <Check className="w-4 h-4 stroke-[3]" />}
        </span>
      </button>

      {sentNotice && (
        <div className="bg-[#EAF7F0] text-[#1E7A4C] rounded-2xl px-4 py-3 text-xs font-bold text-center">
          تم تجهيز التقرير بموافقتكِ الصريحة للمشاركة مع {profile.psychologist.name}.
        </div>
      )}

      {/* Bottom Export & Send Actions */}
      <div className="grid grid-cols-3 gap-2.5 pt-1">
        <button
          type="button"
          onClick={handleSendReport}
          className="col-span-2 min-h-[54px] rounded-full bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <Send className="w-4 h-4" />
          <span>إرسال التقرير</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[54px] rounded-full bg-white border-2 border-[var(--c-calm)] text-[var(--c-calm)] hover:bg-[var(--c-calm-soft)] font-bold text-sm flex items-center justify-center gap-1.5 transition-colors"
        >
          <Printer className="w-4 h-4" />
          <span>PDF</span>
        </button>
      </div>
    </div>
  );
};
