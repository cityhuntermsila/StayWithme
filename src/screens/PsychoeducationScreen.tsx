import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  HeartPulse,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { speakArabic, stopArabicSpeech } from '../utils/voiceAndHaptics';

interface PsychoeducationScreenProps {
  completedChapters: string[];
  onToggleChapterComplete: (chapterId: string) => void;
  onBack: () => void;
}

interface Chapter {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  readTime: string;
  summary: string;
  keyPoints: string[];
  takeaway: string;
  hasClarkDiagram?: boolean;
  hasSymptomTable?: boolean;
}

const CHAPTERS: Chapter[] = [
  {
    id: 'ch-1',
    number: 1,
    title: 'الحلقة المفرغة للهلع (نموذج كلارك)',
    subtitle: 'كيف تتحوّل إشارة جسدية بسيطة إلى نوبة هلع؟',
    readTime: 'دقيقتان',
    summary:
      'يفسّر عالم النفس العيادي ديفيد كلارك (Clark, 1986) نوبة الهلع بأنها حلقة مفرغة تبدأ بإحساس جسدي طبيعي (كتسارع بسيط في النبض أو ضيق تنفس عابر)، ثم تأويله بشكل كارثي («قلبي سيتوقف»)، ما يطلق إنذار الخوف والأدرينالين فيشتد الإحساس أكثر.',
    keyPoints: [
      'المثير ليس دائماً خطراً حقيقياً؛ قد يكون تعباً، قهوة، حرارة، أو فكرة مقلقة.',
      'التأويل الكارثي للأعراض هو المحرّك الرئيسي الذي يضخّم الخوف.',
      'كسر حلقة واحدة فقط (عبر التنفّس أو إعادة تفسير العَرَض) يكفي لإيقاف التصاعد.',
    ],
    takeaway: 'النوبة ليست خللاً في قلبكِ، بل إنذار خوف مبالغ فيه يمكن تهدئته.',
    hasClarkDiagram: true,
  },
  {
    id: 'ch-2',
    number: 2,
    title: 'لماذا أعراض الهلع مزعجة لكنها ليست خطيرة؟',
    subtitle: 'فهم ما يفعله جسمكِ لحمايتكِ أثناء النوبة',
    readTime: '3 دقائق',
    summary:
      'كل عرض تشعرين به خلال النوبة له تفسير فسيولوجي طبيعي ناتج عن استجابة «الكرّ والفرّ» التي صُمّمت لحماية الإنسان، لا لإيذائه.',
    keyPoints: [
      'تسارع النبض يضخّ الدم للعضلات بشكل سليم تماماً كما يحدث عند صعود الدرج.',
      'ضيق النفس ناتج غالباً عن فرط التنفّس السريع، وجسمكِ يملك ما يكفي من الأكسجين.',
      'الدوار أو الغرابة (تبدّد الواقع) سببه تغيّر مؤقت في توازن الغازات ويزول فور تباطؤ التنفّس.',
    ],
    takeaway: 'الشعور بالخطر لا يعني وجود خطر حقيقي. جسمكِ يحميكِ، ولا يؤذيكِ.',
    hasSymptomTable: true,
  },
  {
    id: 'ch-3',
    number: 3,
    title: 'موجة القلق: لماذا تهبط دائماً وحدها؟',
    subtitle: 'كيف يتدخل الجهاز العصبي المهدّئ تلقائياً',
    readTime: 'دقيقتان',
    summary:
      'تصل نوبة الهلع عادةً إلى ذروتها خلال 5 إلى 10 دقائق، ثم تبدأ بالانخفاض تلقائياً لأن الجسم يستنزف الأدرينالين المؤقت ويفعّل الجهاز العصبي الباراسمبثاوي المسؤول عن التهدئة.',
    keyPoints: [
      'من المستحيل فسيولوجياً أن يستمر القلق في التصاعد إلى ما لا نهاية.',
      'مقاومة الموجة بعنف تزيد التوتر، بينما مرافقتها بالتنفّس الهادئ تسرّع هبوطها.',
    ],
    takeaway: 'القلق موجة: له صعود، وقمة قصيرة، وهبوط مضمون دائماً.',
  },
  {
    id: 'ch-4',
    number: 4,
    title: 'فخّ قلق الترقّب والتجنّب بين النوبات',
    subtitle: 'لماذا نراقب نبضنا باستمرار بعد النوبة؟',
    readTime: 'دقيقتان',
    summary:
      'بين النوبات، يظهر «قلق الترقّب» (الخوف من حدوث نوبة جديدة)، فيدفع الشخص لتجنّب الحافلات أو الأماكن المزدحمة. التجنّب يريح مؤقتاً لكنه يقوّي الخوف على المدى البعيد.',
    keyPoints: [
      'تتبّع المزاج وقلق الترقّب يومياً يكشف لكِ التحسّن الحقيقي بين النوبات.',
      'العودة التدريجية والآمنة للمواقف بمساعدة الأخصائي النفسي تعيد الثقة بجسمكِ.',
    ],
    takeaway: 'متابعة أيامكِ الهادئة لا تقل أهمية عن تسجيل النوبات نفسها.',
  },
  {
    id: 'ch-5',
    number: 5,
    title: 'كيف تعمل مهارات التنفّس والتأريض و TIPP؟',
    subtitle: 'العلم وراء التهدئة السريعة للعصب الحائر',
    readTime: 'دقيقتان',
    summary:
      'عندما تصل الشدّة إلى 8/10 فأكثر، يصعب التفكير المنطقي؛ لذلك نستخدم مهارات جسدية مباشرة تخاطب الجهاز العصبي قبل الحوار.',
    keyPoints: [
      'الزفير الأطول من الشهيق (4-2-6) يبطئ نبض القلب عبر تنشيط العصب الحائر.',
      'الماء البارد على الوجه (مهارة TIPP) يفعّل «منعكس الغوص» فيخفض النبض سريعاً.',
      'التأريض 5-4-3-2-1 يسحب الانتباه من الأفكار الكارثية نحو الحواس الواقعية.',
    ],
    takeaway: 'عندما يهدأ الجسد أولاً، يصبح العقل قادراً على التفكير بوضوح.',
  },
  {
    id: 'ch-6',
    number: 6,
    title: 'خطة الوقاية والعمل مع الأخصائي النفسي',
    subtitle: 'كيف تستفيدين من «مرافقي» بين الجلسات العلاجية؟',
    readTime: 'دقيقتان',
    summary:
      'تطبيق «مرافقي» هو جسر داعم بين جلسات العلاج النفسي العيادي. إعداد «خطتكِ الشخصية للأزمات» ومشاركة تقرير PDF مع أخصائيّتكِ يمنحكما صورة دقيقة لتطوّركِ.',
    keyPoints: [
      'أعدّي خطة الأزمة وأنتِ في حالة هدوء، وليس أثناء النوبة.',
      'دوّني الأفكار التلقائية المتكررة لمناقشتها في الجلسة العلاجية.',
      'تذكّري دائماً: التطبيق أداة مساعدة ذاتية ولا يعوّض المتابعة العيادية.',
    ],
    takeaway: 'أنتِ شريكة فاعلة في تعافيكِ، وكل مهارة تتدرّبين عليها تبني مرونة أكبر.',
  },
];

const SYMPTOM_FACTS = [
  {
    symptom: 'تسارع وخفقان القلب',
    fear: '«قلبي سيتوقف أو أصبتُ بنوبة قلبية»',
    reality: 'القلب عضلة قوية تستجيب للأدرينالين لثوانٍ أو دقائق فقط، تماماً مثل الرياضة.',
  },
  {
    symptom: 'ضيق الصدر وصعوبة التنفّس',
    fear: '«سأختنق الآن»',
    reality: 'التنفّس السريع يزيد الأكسجين مؤقتاً؛ إبطاء الزفير يعيد الإحساس الطبيعي فوراً.',
  },
  {
    symptom: 'دوار وخفّة في الرأس',
    fear: '«سأُغمى عليّ أمام الناس»',
    reality: 'ضغط الدم يرتفع قليلاً في الهلع بينما الإغماء يحتاج هبوطاً في الضغط؛ نادراً جداً ما يحدث إغماء.',
  },
];

const CLARK_NODES = [
  { id: 1, title: '1. مثير داخلي أو خارجي', desc: 'تعب، حافلة مزدحمة، حرّ، أو فكرة مقلقة' },
  { id: 2, title: '2. إحساس جسدي طبيعي', desc: 'تسارع خفيف في النبض أو ضيق نفس عابر' },
  { id: 3, title: '3. تأويل كارثي (كلارك)', desc: '«قلبي سيتوقف!» أو «سأفقد السيطرة!»' },
  { id: 4, title: '4. خوف وأدرينالين أعلى', desc: 'تزداد الأعراض الجسدية فتغذي الحلقة من جديد' },
];

export const PsychoeducationScreen: React.FC<PsychoeducationScreenProps> = ({
  completedChapters,
  onToggleChapterComplete,
  onBack,
}) => {
  const [openChapterId, setOpenChapterId] = useState<string>('ch-1');
  const [selectedClarkNode, setSelectedClarkNode] = useState<number>(3);

  const progressPct = Math.round((completedChapters.length / CHAPTERS.length) * 100);

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-ink)]">افهم نوبتك</h1>
          <p className="text-xs text-[var(--c-muted)] mt-0.5 tabular-nums-western">
            تثقيف نفسي في 6 فصول · نموذج كلارك للهلع
          </p>
        </div>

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
      </header>

      {/* Structured Learning Progress Card (DBT-Mind Honey Amber & Terracotta) */}
      <section className="bg-[#FEF4DC] border border-[#F3D89A] rounded-[22px] p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[var(--c-ink)] flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-[#B57208]" />
            مسار الفهم والاطمئنان
          </span>
          <span className="font-bold text-[#B57208] tabular-nums-western">
            {completedChapters.length} من {CHAPTERS.length} فصول ({progressPct}%)
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-white/85 overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--c-accent)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

      {/* 6 Chapters Accordion */}
      <div className="space-y-3">
        {CHAPTERS.map((chapter) => {
          const isOpen = openChapterId === chapter.id;
          const isDone = completedChapters.includes(chapter.id);

          return (
            <article
              key={chapter.id}
              className="bg-white rounded-[22px] border border-[var(--c-border)] shadow-xs overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenChapterId(isOpen ? '' : chapter.id)}
                className="w-full min-h-[70px] px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-[var(--c-recessed)] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-full font-bold text-sm tabular-nums-western flex items-center justify-center shrink-0 ${
                      isDone
                        ? 'bg-[#1E7A4C] text-white'
                        : isOpen
                          ? 'bg-[var(--c-accent)] text-white'
                          : 'bg-[var(--c-soft)] text-[var(--c-accent)]'
                    }`}
                  >
                    {isDone ? <Check className="w-5 h-5" /> : chapter.number}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[var(--c-ink)] leading-snug">
                      {chapter.title}
                    </h2>
                    <p className="text-xs text-[var(--c-muted)] mt-0.5 truncate">
                      {chapter.subtitle} · {chapter.readTime}
                    </p>
                  </div>
                </div>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[var(--c-soft)] space-y-3.5">
                  <p className="text-sm text-[var(--c-ink)] leading-relaxed">{chapter.summary}</p>

                  {/* Interactive Clark Vicious Circle Diagram in Chapter 1 */}
                  {chapter.hasClarkDiagram && (
                    <div className="bg-[var(--c-recessed)] rounded-2xl p-3.5 space-y-3 border border-[var(--c-border-soft)]">
                      <div className="flex items-center gap-2 text-xs font-bold text-[var(--c-ink)]">
                        <HeartPulse className="w-4 h-4 text-[var(--c-accent)]" />
                        <span>الحلقة المفرغة للهلع (اضغطي على كل مرحلة)</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {CLARK_NODES.map((node) => {
                          const active = selectedClarkNode === node.id;
                          return (
                            <button
                              key={node.id}
                              type="button"
                              onClick={() => setSelectedClarkNode(node.id)}
                              className={`p-2.5 rounded-xl text-right transition-all border ${
                                active
                                  ? 'bg-[var(--c-accent)] text-white border-[var(--c-accent)]'
                                  : 'bg-white text-[var(--c-ink)] border-[var(--c-border-input)] hover:border-[var(--c-border-strong)]'
                              }`}
                            >
                              <div className="text-xs font-bold tabular-nums-western">
                                {node.title}
                              </div>
                              <div
                                className={`text-[11px] mt-1 leading-snug ${
                                  active ? 'text-white/90' : 'text-[var(--c-muted)]'
                                }`}
                              >
                                {node.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <div className="bg-[#EAF7F0] text-[#165A38] rounded-xl px-3 py-2 text-xs font-medium leading-relaxed">
                        أين نكسر الحلقة؟ عند المرحلة 2 بالتنفّس 4-2-6، وعند المرحلة 3 بتذكير نفسكِ أن العَرَض مزعج لكنه آمن!
                      </div>
                    </div>
                  )}

                  {/* Myth vs. Physiological Reality Table in Chapter 2 */}
                  {chapter.hasSymptomTable && (
                    <div className="space-y-2">
                      {SYMPTOM_FACTS.map((item) => (
                        <div
                          key={item.symptom}
                          className="bg-[var(--c-recessed)] rounded-2xl p-3 space-y-1 border border-[var(--c-border)]"
                        >
                          <div className="text-xs font-bold text-[var(--c-ink)]">{item.symptom}</div>
                          <div className="text-xs text-[#B83B14]">الفكرة المقلقة: {item.fear}</div>
                          <div className="text-xs text-[#1E7A4C] font-medium">
                            الحقيقة العلمية: {item.reality}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <ul className="space-y-1.5 text-xs text-[var(--c-muted)] list-disc pr-4 leading-relaxed">
                    {chapter.keyPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>

                  <div className="bg-[var(--c-soft)] rounded-xl px-3.5 py-2.5 text-xs font-bold text-[var(--c-ink)] flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--c-accent)] shrink-0 mt-0.5" />
                    <span>الخلاصة: {chapter.takeaway}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        speakArabic(`${chapter.title}. ${chapter.summary} ${chapter.takeaway}`, true)
                      }
                      className="min-h-[44px] rounded-xl bg-[var(--c-calm-soft)] hover:bg-[#D2ECEE] text-[var(--c-calm-hover)] text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Volume2 className="w-4 h-4 text-[var(--c-calm)]" />
                      <span>استماع صوتي</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleChapterComplete(chapter.id)}
                      className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        isDone
                          ? 'bg-[#EAF7F0] text-[#1E7A4C] border border-[#BCE3CE]'
                          : 'bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                      <span>{isDone ? 'تمّت القراءة' : 'أتممتُ الفصل'}</span>
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};
