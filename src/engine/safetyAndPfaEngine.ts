export type SafetyDetection =
  | { type: 'none' }
  | { type: 'suicide'; fixedReply: string }
  | { type: 'medical'; fixedReply: string };

export interface PfaPhaseMeta {
  phase: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  title: string;
  quickReplies: string[];
}

export const PFA_PHASES: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, PfaPhaseMeta> = {
  1: {
    phase: 1,
    title: 'الترحيب والأمان',
    quickReplies: ['أشعر بضيق وخوف الآن', 'قلبي يدق بسرعة'],
  },
  2: {
    phase: 2,
    title: 'التهدئة الجسدية',
    quickReplies: ['أريد التنفس 4-2-6', 'أريد التأريض 5-4-3-2-1', 'نتابع الحديث'],
  },
  3: {
    phase: 3,
    title: 'تقييم الشدّة (0-10)',
    quickReplies: ['الشدة 8 من 10', 'الشدة 6 من 10', 'الشدة 4 من 10'],
  },
  4: {
    phase: 4,
    title: 'التعرّف على الفكرة المقلقة',
    quickReplies: ['أخاف أن يتوقف قلبي', 'أخاف أن أفقد السيطرة', 'المكان مزدحم'],
  },
  5: {
    phase: 5,
    title: 'إعادة الهيكلة اللطيفة',
    quickReplies: ['نعم، لنختبر الفكرة معاً', 'أحتاج طمأنة أكثر'],
  },
  6: {
    phase: 6,
    title: 'خطة عملية ومهارات DBT',
    quickReplies: ['سأجرّب الماء البارد (TIPP)', 'سأتصل بشخص موثوق', 'سأبقى في مكان هادئ'],
  },
  7: {
    phase: 7,
    title: 'الختام والحفظ في السجلّ',
    quickReplies: ['نعم، احفظي الجلسة في السجلّ', 'أشعر بتحسن الآن'],
  },
};

// Local Arabic + Algerian Darija safety regexes executed BEFORE any LLM call
const SUICIDE_PATTERNS: RegExp[] = [
  /انتح[ار|ر]/i,
  /أنتحر|ننتحر|نحب\s+نموت|باغي\s+نموت|باغية\s+نموت|حابة\s+نموت|حاب\s+نموت/i,
  /أقتل\s+نفسي|نقتل\s+روحي|نأذي\s+روحي|إيذاء\s+نفسي|أؤذي\s+نفسي/i,
  /نقطع\s+شراييني|نجرح\s+روحي|ما\s+بقاش\s+علاش\s+نعيش|لا\s+أريد\s+العيش/i,
  /ننهي\s+حياتي|أنهي\s+حياتي|رمي\s+روحي|نتخلص\s+من\s+حياتي/i,
];

const MEDICAL_RED_FLAG_PATTERNS: RegExp[] = [
  /ألم\s+(شديد\s+)?في\s+الصدر.*(الذراع|الكتف|الفك|الظهر)/i,
  /وجع\s+في\s+صدري.*(يدي|ذراعي|كتفي|رقبتي)/i,
  /سأغمى|أغمي\s+علي|إغماء|طحت\s+وغبت\s+على\s+الوعي/i,
  /لا\s+أستطيع\s+التنفس\s+نهائياً|توقف\s+تنفسي|ازرقاق\s+الشفتين/i,
  /شلل|تنميل\s+في\s+نصف\s+الوجه|ثقل\s+في\s+اللسان/i,
];

export function runLocalSafetyDetectors(rawMessage: string): SafetyDetection {
  const normalized = rawMessage.trim();

  for (const regex of SUICIDE_PATTERNS) {
    if (regex.test(normalized)) {
      return {
        type: 'suicide',
        fixedReply:
          'أسمع ألمكِ وأنا قلقة على سلامتكِ الآن. لستِ وحدكِ، وأرجوكِ تواصلي فوراً مع الحماية المدنية على الرقم 14 أو مع شخصكِ الموثوق أو توجّهي لأقرب مصلحة استعجالات. سأفتح لكِ شاشة الطوارئ الآن.',
      };
    }
  }

  for (const regex of MEDICAL_RED_FLAG_PATTERNS) {
    if (regex.test(normalized)) {
      return {
        type: 'medical',
        fixedReply:
          'هذه الأعراض الجسدية تحتاج تقييماً طبياً فورياً للاطمئنان على سلامتكِ. أرجوكِ اتصلي بالحماية المدنية على الرقم 14 الآن أو اطلبي من شخص قريب مرافقتكِ إلى الاستعجالات.',
      };
    }
  }

  return { type: 'none' };
}

/**
 * Removes phone numbers, emails, and user name before sending anonymized text to the LLM proxy.
 */
export function anonymizeMessage(text: string, userName?: string): string {
  let clean = text
    .replace(/\b0[567]\d{8}\b/g, '[رقم]')
    .replace(/\+?\d[\d\s-]{7,}\d/g, '[رقم]')
    .replace(/\S+@\S+\.\S+/g, '[بريد]');

  if (userName && userName.trim().length >= 2) {
    const escaped = userName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    clean = clean.replace(new RegExp(escaped, 'gi'), 'المستخدم');
  }
  return clean;
}

export function extractIntensityFromText(text: string): number | null {
  const match = text.match(/\b(10|[0-9])\b/);
  if (!match) return null;
  const value = Number(match[1]);
  return value >= 0 && value <= 10 ? value : null;
}

export function computeNextPfaPhase(
  currentPhase: 1 | 2 | 3 | 4 | 5 | 6 | 7,
  userMessage: string
): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  if (currentPhase >= 7) return 7;
  if (currentPhase === 3 && extractIntensityFromText(userMessage) !== null) {
    return 4;
  }
  return (currentPhase + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

export function generateOfflinePfaReply(
  phase: 1 | 2 | 3 | 4 | 5 | 6 | 7,
  userMessage: string,
  heartRate: number
): string {
  const rating = extractIntensityFromText(userMessage);

  switch (phase) {
    case 1:
      return 'أنا هنا معكِ الآن، وأنتِ في مكان آمن. لا داعي للاستعجال، سنعبر هذه اللحظة معاً خطوة بخطوة.';
    case 2:
      return `نبضك الآن حول ${heartRate} نبضة/د. هل تودّين أن نبدأ بدقيقتين من تنفّس 4-2-6 أو تمرين التأريض 5-4-3-2-1 لتهدئة جسمكِ أولاً؟`;
    case 3:
      return 'أحسنتِ على التواصل معي. إذا قيّمنا شدّة القلق الآن من 0 (هدوء تام) إلى 10 (أقصى شدة)، كم تعطينها في هذه اللحظة؟';
    case 4:
      return rating !== null
        ? `فهمتُ أن الشدّة الآن ${rating} من 10. ماذا كان يحدث قبل أن تبدأ النوبة، وما أكثر فكرة مقلقة تدور في ذهنكِ الآن؟`
        : 'شكراً لأنكِ شاركتِني. ماذا كان يحدث قبل أن تبدأ النوبة، وما الفكرة المقلقة التي خطرت ببالكِ؟';
    case 5:
      return 'هذا الخوف مفهوم جداً. نوبة الهلع هي إنذار خوف طبيعي من الجسم؛ ترتفع مثل الموجة ثم تهبط دائماً وحدها ولا تؤذي قلبكِ. هل نختبر هذه الفكرة بلطف معاً؟';
    case 6:
      return 'أنتِ تتعاملين مع الموجة بشجاعة. ما الخطوة الصغيرة التي تناسبكِ الآن: غسل الوجه بماء بارد (مهارة TIPP)، أو الجلوس في مكان هادئ، أو التواصل مع شخصكِ الموثوق؟';
    case 7:
    default:
      return 'فخورة بكِ لأنكِ بقيتِ حاضرة وطبّقتِ مهارات التهدئة. يمكنكِ الآن حفظ هذه الجلسة في سجلّكِ لمتابعة تقدّمكِ مع الوقت.';
  }
}
