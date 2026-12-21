import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Ear,
  Eye,
  Hand,
  Sparkles,
  Utensils,
  Volume2,
  Wind,
} from 'lucide-react';
import { UserProfile } from '../types';
import { CompanionAvatar } from '../components/CompanionAvatar';
import { speakArabic, stopArabicSpeech } from '../utils/voiceAndHaptics';

interface GroundScreenProps {
  profile: UserProfile;
  currentHr: number;
  onCompleteGrounding: (summaryItems: string[]) => void;
  onBack: () => void;
  onGoToBreathe: () => void;
}

interface GroundStepConfig {
  count: number;
  shortLabel: string;
  heading: string;
  placeholder: string;
  encouragement: string;
  voicePrompt: string;
  icon: React.FC<{ className?: string }>;
}

const STEPS: GroundStepConfig[] = [
  {
    count: 5,
    shortLabel: 'أشياء تراها',
    heading: '5 أشياء تستطيعين رؤيتها',
    placeholder: 'مثلاً: النافذة، الكوب الأزرق، الساعة',
    encouragement: 'انظري حولكِ ببطء. لاحظي الألوان والأشكال القريبة منكِ الآن.',
    voicePrompt: 'لنبدأ بالتأريض. انظري حولكِ بهدوء وسمّي خمسة أشياء ترينها الآن.',
    icon: Eye,
  },
  {
    count: 4,
    shortLabel: 'أشياء تلمسها',
    heading: '4 أشياء تستطيعين لمسها',
    placeholder: 'مثلاً: برودة الطاولة، قماش القميص، ملمس الكرسي',
    encouragement: 'خذي وقتكِ. لاحظي الحرارة والملمس والوزن تحت يديكِ.',
    voicePrompt: 'أحسنتِ. الآن لاحظي أربعة أشياء يمكنكِ لمسها والشعور بملمسها.',
    icon: Hand,
  },
  {
    count: 3,
    shortLabel: 'أصوات تسمعها',
    heading: '3 أصوات تسمعينها الآن',
    placeholder: 'مثلاً: صوت المكيّف، حركة في الخارج، أنفاسكِ',
    encouragement: 'أنصتي للأصوات القريبة والبعيدة دون تحليل. مجرد استماع هادئ.',
    voicePrompt: 'استمعي بلطف إلى ثلاثة أصوات مختلفة حولكِ في هذه اللحظة.',
    icon: Ear,
  },
  {
    count: 2,
    shortLabel: 'روائح تشمّها',
    heading: '2 روائح تشمّينها أو تتذكرينها',
    placeholder: 'مثلاً: رائحة القهوة، الهواء المنعش',
    encouragement: 'تنفّسي بهدوء عبر أنفكِ ولاحظي أي رائحة لطيفة في المكان.',
    voicePrompt: 'لاحظي رائحتين حولكِ أو رائحة مريحة تفضلينها.',
    icon: Sparkles,
  },
  {
    count: 1,
    shortLabel: 'شيء تتذوقه',
    heading: '1 شيء تتذوقينه الآن',
    placeholder: 'مثلاً: طعم الماء البارد، النعناع',
    encouragement: 'ممتازة. اشربي رشفة ماء إن أمكن، وأنتِ الآن عائدة بالكامل إلى اللحظة.',
    voicePrompt: 'خطوة أخيرة: لاحظي طعماً واحداً في فمكِ أو اشربي رشفة ماء بارد.',
    icon: Utensils,
  },
];

export const GroundScreen: React.FC<GroundScreenProps> = ({
  profile,
  onCompleteGrounding,
  onBack,
  onGoToBreathe,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<string[][]>(() =>
    STEPS.map((s) => Array.from({ length: s.count }, () => ''))
  );
  const [completed, setCompleted] = useState(false);

  const currentStep = STEPS[stepIndex];
  const StepIcon = currentStep.icon;

  const previousFilled =
    stepIndex > 0
      ? answers[stepIndex - 1].map((s) => s.trim()).filter(Boolean)
      : [];

  const handleInputChange = (fieldIdx: number, val: string) => {
    setAnswers((prev) =>
      prev.map((row, rIdx) =>
        rIdx === stepIndex ? row.map((item, cIdx) => (cIdx === fieldIdx ? val : item)) : row
      )
    );
  };

  const handleNext = () => {
    stopArabicSpeech();
    if (stepIndex < STEPS.length - 1) {
      const nextIdx = stepIndex + 1;
      setStepIndex(nextIdx);
      speakArabic(STEPS[nextIdx].voicePrompt, profile.settings.ttsEnabled);
    } else {
      setCompleted(true);
      const allItems = answers.flat().map((s) => s.trim()).filter(Boolean);
      onCompleteGrounding(allItems);
      speakArabic('أحسنتِ، أكملتِ تمرين التأريض خمسة أربعة ثلاثة اثنان واحد بنجاح.', profile.settings.ttsEnabled);
    }
  };

  const nextButtonLabel =
    stepIndex < STEPS.length - 1
      ? `التالي: ${STEPS[stepIndex + 1].count} ${STEPS[stepIndex + 1].shortLabel}`
      : 'إنهاء التمرين وحفظه في السجلّ';

  return (
    <div className="min-h-[680px] flex flex-col justify-between px-4 pt-5 pb-6 space-y-4">
      <div className="space-y-4">
        {/* Header */}
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--c-ink)]">تمرين التأريض</h1>
            <p className="text-sm text-[var(--c-muted)] mt-0.5">عُد إلى هنا والآن</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => speakArabic(currentStep.voicePrompt, true)}
              aria-label="قراءة التعليمات صوتياً"
              className="w-11 h-11 rounded-full bg-white shadow-xs border border-[var(--c-border)] flex items-center justify-center text-[var(--c-calm)] hover:bg-[var(--c-calm-soft)]"
            >
              <Volume2 className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                stopArabicSpeech();
                onBack();
              }}
              aria-label="العودة"
              className="w-11 h-11 rounded-full bg-white shadow-xs border border-[var(--c-border)] flex items-center justify-center text-[var(--c-ink)] hover:bg-[var(--c-soft)]"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* 5 Circular Step Indicators */}
        <div className="grid grid-cols-5 gap-1.5 text-center" aria-label="خطوات التأريض الخمس">
          {STEPS.map((step, idx) => {
            const isDone = completed || idx < stepIndex;
            const isCurrent = !completed && idx === stepIndex;

            return (
              <button
                key={step.count}
                type="button"
                onClick={() => {
                  setCompleted(false);
                  setStepIndex(idx);
                }}
                className="flex flex-col items-center gap-1.5 min-h-[64px]"
              >
                <span
                  className={`w-11 h-11 rounded-full font-bold text-base tabular-nums-western flex items-center justify-center transition-colors ${
                    isCurrent
                      ? 'bg-[var(--c-accent)] text-white shadow-sm'
                      : isDone
                        ? 'bg-[var(--c-calm)] text-white'
                        : 'bg-[var(--c-soft)] text-[var(--c-muted)]'
                  }`}
                >
                  {step.count}
                </span>
                <span
                  className={`text-[11px] leading-tight ${
                    isCurrent ? 'font-bold text-[var(--c-ink)]' : 'text-[var(--c-muted)]'
                  }`}
                >
                  {step.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Completed previous step summary strip */}
        {!completed && previousFilled.length > 0 && (
          <div className="bg-[var(--c-calm-soft)] rounded-2xl px-4 py-2.5 flex items-center gap-2 text-xs text-[var(--c-calm-hover)]">
            <Check className="w-4 h-4 text-[var(--c-calm)] shrink-0" />
            <span className="truncate">
              الخطوة السابقة: {previousFilled.join('، ')}
            </span>
          </div>
        )}

        {completed ? (
          <div className="bg-white rounded-[24px] p-6 text-center shadow-xs border border-[var(--c-border)] space-y-4">
            <div className="flex justify-center">
              <CompanionAvatar companion={profile.companion} mood="happy" action="celebrate" size={88} />
            </div>
            <div className="inline-flex items-center gap-1.5 text-base font-bold text-[#1E7A4C]">
              <CheckCircle2 className="w-5 h-5" />
              <span>أحسنتِ يا {profile.firstName}، أنتِ هنا والآن!</span>
            </div>
            <p className="text-sm text-[var(--c-muted)] leading-relaxed">
              تواصلتِ مع حواسكِ الخمس بنجاح وتم تسجيل التمرين في سجلّكِ اليومي.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={onGoToBreathe}
                className="min-h-[48px] rounded-2xl bg-[var(--c-calm-soft)] text-[var(--c-calm-hover)] font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Wind className="w-4 h-4 text-[var(--c-calm)]" />
                <span>تنفّس 4-2-6</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="min-h-[48px] rounded-2xl bg-[var(--c-accent)] text-white font-bold text-xs"
              >
                العودة للرئيسية
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Main White Card with Numbered Inputs */}
            <section className="bg-white rounded-[24px] p-4 shadow-xs border border-[var(--c-border)] space-y-3.5">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-[var(--c-soft)] text-[var(--c-accent)] flex items-center justify-center shrink-0">
                  <StepIcon className="w-5 h-5" />
                </span>
                <h2 className="text-lg font-bold text-[var(--c-ink)] tabular-nums-western">
                  {currentStep.heading}
                </h2>
              </div>

              <div className="space-y-2.5">
                {answers[stepIndex].map((val, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <span className="w-6 text-center text-sm font-semibold text-[var(--c-muted)] tabular-nums-western shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => handleInputChange(idx, e.target.value)}
                      placeholder={currentStep.placeholder}
                      className={`flex-1 min-h-[46px] px-4 rounded-2xl text-sm text-[var(--c-ink)] placeholder:text-[var(--c-muted)]/60 transition-colors focus:outline-2 focus:outline-[var(--c-accent)] ${
                        val.trim()
                          ? 'bg-white border-2 border-[var(--c-accent-soft)]'
                          : 'bg-[var(--c-recessed)] border border-[var(--c-border-input)]'
                      }`}
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Companion Encouragement */}
            <div className="flex items-center gap-3">
              <div className="shrink-0">
                <CompanionAvatar companion={profile.companion} mood="calm" action="active" size={60} />
              </div>
              <div className="flex-1 bg-white rounded-[18px] px-4 py-3 text-sm text-[var(--c-ink)] shadow-xs border border-[var(--c-border)] leading-relaxed">
                {currentStep.encouragement}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bottom CTA */}
      {!completed && (
        <button
          type="button"
          onClick={handleNext}
          className="w-full min-h-[54px] rounded-full bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] active:scale-[0.99] text-white font-bold text-base shadow-sm transition-all tabular-nums-western"
        >
          {nextButtonLabel}
        </button>
      )}
    </div>
  );
};
