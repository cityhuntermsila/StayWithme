import { ApiRequest, ApiResponse, getGeminiTextClient } from '../_lib/ttsHelper.js';

const PHASE_NAMES_AR: Record<number, string> = {
  1: 'الترحيب والأمان',
  2: 'التهدئة الجسدية (تنفّس أو تأريض)',
  3: 'تقييم الشدّة من 0 إلى 10',
  4: 'التعرّف على المثير والفكرة المقلقة',
  5: 'تثقيف نفسي وإعادة هيكلة لطيفة',
  6: 'خطة عملية ومهارات تهدئة (DBT)',
  7: 'الختام والحفظ في السجل والتشجيع',
};

function buildSystemInstruction(companionName: string, phase: number, heartRate?: number): string {
  const phaseName = PHASE_NAMES_AR[phase] || PHASE_NAMES_AR[1];
  return [
    `أنتِ «${companionName}»، مرافق رقمي للإسعاف النفسي الأولي والمساعدة الذاتية داخل تطبيق «مرافقي With Me» المستلهم من مهارات العلاج الجدلي السلوكي (DBT).`,
    `المرحلة الحالية من البروتوكول هي المرحلة ${phase} من 7: ${phaseName}.`,
    heartRate ? `النبض الحالي المُقدّر من الساعة: ${heartRate} نبضة/دقيقة.` : '',
    'القواعد الصارمة التي لا يجوز خرقها أبداً:',
    '1. أجيبي دائماً باللغة العربية البسيطة والدافئة (وافهمي الدارجة الجزائرية بطبيعية دون تكلف)، في جمل قصيرة جداً ومطمئنة (2 إلى 3 جمل كحد أقصى).',
    '2. لا تضعي أي تشخيص طبي أو نفسي أبداً، ولا تذكري أي أدوية أو جرعات أو علاجات دوائية مطلقاً.',
    '3. ابقي حصراً داخل إطار تهدئة نوبة الهلع والقلق ومهارات التأريض والتنفس والأفكار المقلقة.',
    '4. قدّمي تعاطفاً غير مُصدر للأحكام، واقترحي خطوة عملية لطيفة مناسبة للمرحلة الحالية.',
    '5. استعملي الأرقام الغربية فقط (0-9) عند ذكر أي رقم.',
  ]
    .filter(Boolean)
    .join('\n');
}

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    const {
      message,
      history = [],
      phase = 1,
      companionName = 'نسمة',
      heartRate,
    } = (req.body || {}) as {
      message?: string;
      history?: IncomingHistoryItem[];
      phase?: number;
      companionName?: string;
      heartRate?: number;
    };

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'رسالة فارغة' });
      return;
    }

    const ai = getGeminiTextClient();
    if (!ai) {
      res.status(503).json({ error: 'AI_UNAVAILABLE', fallbackRecommended: true });
      return;
    }

    const recentHistory = Array.isArray(history) ? history.slice(-6) : [];
    const transcript = recentHistory
      .map((item) => `${item.role === 'user' ? 'المستخدم' : companionName}: ${item.text}`)
      .join('\n');

    const promptInput = transcript
      ? `سياق المحادثة السابقة:\n${transcript}\n\nرسالة المستخدم الآن:\n${message.trim()}`
      : message.trim();

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: promptInput,
      system_instruction: buildSystemInstruction(companionName, Number(phase) || 1, heartRate),
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'EMPTY_REPLY', fallbackRecommended: true });
      return;
    }

    res.json({ reply, provider: 'gemini' });
  } catch (err) {
    console.error('Companion proxy error:', err);
    res.status(502).json({ error: 'UPSTREAM_ERROR', fallbackRecommended: true });
  }
}
