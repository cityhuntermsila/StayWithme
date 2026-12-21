import React from 'react';
import { ChevronRight, PhoneCall, Wind } from 'lucide-react';
import { AppScreen, COMPANIONS, UserProfile } from '../types';
import { CompanionAvatar } from '../components/CompanionAvatar';

interface StagePlaceholderScreenProps {
  screen: 'companion' | 'journal' | 'ground';
  profile: UserProfile;
  episodesCount: number;
  onNavigate: (screen: AppScreen) => void;
}

export const StagePlaceholderScreen: React.FC<StagePlaceholderScreenProps> = ({
  screen,
  profile,
  episodesCount,
  onNavigate,
}) => {
  const companion = COMPANIONS[profile.companion];

  const meta = {
    companion: {
      title: `المرافق ${companion.name}`,
      subtitle: 'بروتوكول الإسعاف النفسي الأولي (7 مراحل) — جاهز للمرحلة 2',
      description:
        'في المرحلة القادمة سنفعّل المحادثة التفاعلية ذات المراحل السبع مع وكيل Gemini، كاشفات الخطر المحلية، والوضع الكامل دون إنترنت.',
    },
    ground: {
      title: 'تمرين التأريض 5-4-3-2-1',
      subtitle: 'العودة إلى هنا والآن — جاهز للمرحلة 2',
      description:
        'في المرحلة القادمة سنضيف الخطوات الخمس التفاعلية (5 أشياء تراها، 4 تلمسها، 3 أصوات، 2 روائح، 1 طعم) مع تشجيعات المرافق.',
    },
    journal: {
      title: 'سجلّ النوبات وتقرير الأخصائي',
      subtitle: `تم حفظ ${episodesCount} جلسات محلياً — جاهز للمرحلة 3`,
      description:
        'تُحفظ جلسات التنفس المكتملة من المرحلة 1 محلياً بالفعل، وفي المرحلة 3 سنضيف الإحصائيات الشهرية، الرسم البياني الأسبوعي، وتصدير تقرير PDF للأخصائي.',
    },
  }[screen];

  return (
    <div className="px-4 pt-5 pb-6 space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F1B38]">{meta.title}</h1>
          <p className="text-xs text-[#55627A] mt-0.5 tabular-nums-western">{meta.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="العودة للرئيسية"
          className="w-11 h-11 rounded-full bg-white shadow-xs border border-[#E2E8F4] flex items-center justify-center text-[#0F1B38] hover:bg-[#E6EFFC]"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </header>

      <div className="bg-white rounded-[22px] p-6 text-center shadow-xs border border-[#E6EFFC] space-y-4">
        <div className="flex justify-center">
          <CompanionAvatar companion={profile.companion} mood="calm" size={76} />
        </div>
        <p className="text-sm text-[#55627A] leading-relaxed">{meta.description}</p>

        <div className="pt-2 space-y-2.5">
          <button
            type="button"
            onClick={() => onNavigate('breathe')}
            className="w-full min-h-[48px] rounded-2xl bg-[#2F6FD0] hover:bg-[#255EB8] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Wind className="w-4 h-4" />
            <span>جرّب تمرين التنفس 4-2-6 الآن</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('sos')}
            className="w-full min-h-[48px] rounded-2xl bg-[#FFF0E8] hover:bg-[#FDE4D6] text-[#C2410C] font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <PhoneCall className="w-4 h-4" />
            <span>الانتقال إلى شاشة الطوارئ</span>
          </button>
        </div>
      </div>

      <p className="text-center text-xs text-[#55627A]">
        مرافقي لا يعوّض الأخصائي النفسي · في خطر؟ اضغطي «الطوارئ»
      </p>
    </div>
  );
};
