import React, { useState } from 'react';
import { Check, Info, ShieldCheck, Volume2, VolumeX, X } from 'lucide-react';
import { COMPANIONS, CompanionId, UserProfile } from '../types';
import { CompanionAvatar } from './CompanionAvatar';
import { speakMascotGreeting, setGlobalSpeechRate } from '../utils/voiceAndHaptics';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onResetLocalData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  profile,
  onUpdateProfile,
  onResetLocalData,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'about'>('profile');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--c-dark)]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="الإعدادات والخصوصية"
    >
      <div className="w-full max-w-md max-h-[88vh] bg-[var(--c-canvas)] rounded-t-[24px] sm:rounded-[24px] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[var(--c-border)]">
          <div>
            <h2 className="text-lg font-bold text-[var(--c-ink)]">الإعدادات والخصوصية</h2>
            <p className="text-xs text-[var(--c-muted)]">تخصيص المرافق، جهات الاتصال، وحماية البيانات</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="w-11 h-11 rounded-full bg-[var(--c-recessed)] hover:bg-[var(--c-soft)] flex items-center justify-center text-[var(--c-ink)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--c-soft)] rounded-2xl">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                activeTab === 'profile'
                  ? 'bg-[var(--c-accent)] text-white shadow-xs'
                  : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
              }`}
            >
              التخصيص وجهات الاتصال
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                activeTab === 'about'
                  ? 'bg-[var(--c-accent)] text-white shadow-xs'
                  : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
              }`}
            >
              حول التطبيق والأخلاقيات
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {activeTab === 'profile' ? (
            <>
              {/* Companion picker */}
              <section className="bg-white rounded-[20px] border border-[var(--c-border)] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[var(--c-ink)]">اختر مرافقك</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['nesma', 'hakim', 'loulou', 'wafi'] as CompanionId[]).map((id) => {
                    const meta = COMPANIONS[id];
                    const selected = profile.companion === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onUpdateProfile((p) => ({ ...p, companion: id }));
                          speakMascotGreeting(id, profile.settings.ttsEnabled);
                        }}
                        className={`relative rounded-2xl p-2.5 flex flex-col items-center text-center transition-all border-2 min-h-[112px] justify-center ${
                          selected
                            ? 'border-[var(--c-accent)] bg-[var(--c-soft)]'
                            : 'border-[var(--c-border)] bg-white hover:border-[var(--c-border-strong)]'
                        }`}
                      >
                        {selected && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--c-accent)] text-white flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                        <CompanionAvatar
                          companion={id}
                          mood={selected ? 'happy' : 'calm'}
                          action={selected ? 'wave' : 'idle'}
                          listenToSpeech={true}
                          interactive={false}
                          size={56}
                        />
                        <span className="mt-1.5 text-sm font-bold text-[var(--c-ink)]">{meta.name}</span>
                        <span className="text-[11px] text-[var(--c-muted)] leading-tight mt-0.5">{meta.tagline}</span>
                        <span className="mt-2 inline-flex items-center gap-1" aria-hidden="true">
                          {meta.paletteSwatches.map((hex) => (
                            <span
                              key={hex}
                              style={{ backgroundColor: hex }}
                              className="w-3 h-3 rounded-full border border-black/10"
                            />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Personal & Contacts */}
              <section className="bg-white rounded-[20px] border border-[var(--c-border)] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[var(--c-ink)]">المعلومات وجهات الطوارئ</h3>
                <div className="space-y-2.5">
                  <label className="block">
                    <span className="text-xs font-medium text-[var(--c-muted)]">الاسم الأول</span>
                    <input
                      type="text"
                      value={profile.firstName}
                      onChange={(e) =>
                        onUpdateProfile((p) => ({ ...p, firstName: e.target.value }))
                      }
                      className="mt-1 w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--c-border-input)] bg-[var(--c-recessed)] text-sm text-[var(--c-ink)] focus:outline-2 focus:outline-[var(--c-accent)]"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-xs font-medium text-[var(--c-muted)]">الشخص الموثوق</span>
                      <input
                        type="text"
                        value={profile.trustedContact.name}
                        onChange={(e) =>
                          onUpdateProfile((p) => ({
                            ...p,
                            trustedContact: { ...p.trustedContact, name: e.target.value },
                          }))
                        }
                        className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[var(--c-border-input)] bg-[var(--c-recessed)] text-sm text-[var(--c-ink)] focus:outline-2 focus:outline-[var(--c-accent)]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[var(--c-muted)]">رقم الهاتف</span>
                      <input
                        type="tel"
                        dir="ltr"
                        value={profile.trustedContact.phone}
                        onChange={(e) =>
                          onUpdateProfile((p) => ({
                            ...p,
                            trustedContact: { ...p.trustedContact, phone: e.target.value },
                          }))
                        }
                        className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[var(--c-border-input)] bg-[var(--c-recessed)] text-sm text-left tabular-nums-western text-[var(--c-ink)] focus:outline-2 focus:outline-[var(--c-accent)]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-xs font-medium text-[var(--c-muted)]">الأخصائي النفسي</span>
                      <input
                        type="text"
                        value={profile.psychologist.name}
                        onChange={(e) =>
                          onUpdateProfile((p) => ({
                            ...p,
                            psychologist: { ...p.psychologist, name: e.target.value },
                          }))
                        }
                        className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[var(--c-border-input)] bg-[var(--c-recessed)] text-sm text-[var(--c-ink)] focus:outline-2 focus:outline-[var(--c-accent)]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[var(--c-muted)]">هاتف الأخصائي</span>
                      <input
                        type="tel"
                        dir="ltr"
                        value={profile.psychologist.phone}
                        onChange={(e) =>
                          onUpdateProfile((p) => ({
                            ...p,
                            psychologist: { ...p.psychologist, phone: e.target.value },
                          }))
                        }
                        className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[var(--c-border-input)] bg-[var(--c-recessed)] text-sm text-left tabular-nums-western text-[var(--c-ink)] focus:outline-2 focus:outline-[var(--c-accent)]"
                      />
                    </label>
                  </div>
                </div>
              </section>

              {/* Voice & Privacy toggles */}
              <section className="bg-white rounded-[20px] border border-[var(--c-border)] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[var(--c-ink)]">الصوت والاهتزاز والخصوصية</h3>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile((p) => ({
                      ...p,
                      settings: { ...p.settings, ttsEnabled: !p.settings.ttsEnabled },
                    }))
                  }
                  className="w-full min-h-[48px] flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--c-recessed)] hover:bg-[var(--c-soft)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 text-right">
                    {profile.settings.ttsEnabled ? (
                      <Volume2 className="w-5 h-5 text-[var(--c-calm)]" />
                    ) : (
                      <VolumeX className="w-5 h-5 text-[var(--c-muted)]" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-[var(--c-ink)]">التوجيه الصوتي بالعربية</div>
                      <div className="text-xs text-[var(--c-muted)]">نطق مراحل التنفس والرسائل التهدئوية</div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[var(--c-accent)]">
                    {profile.settings.ttsEnabled ? 'مفعّل' : 'مكتوم'}
                  </span>
                </button>

                {profile.settings.ttsEnabled && (
                  <div className="px-3 py-2.5 rounded-xl bg-[var(--c-recessed)] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--c-ink)]">سرعة الصوت المرافق</span>
                      <button
                        type="button"
                        onClick={() => speakMascotGreeting(profile.companion, true)}
                        className="text-xs font-bold text-[var(--c-accent)] hover:underline"
                      >
                        تجربة الصوت
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { label: 'بطيء جداً', value: 0.78 },
                        { label: 'هادئ', value: 0.92 },
                        { label: 'طبيعي', value: 1.05 },
                      ].map((opt) => {
                        const currentRate = profile.settings.speechRate ?? 0.92;
                        const active = Math.abs(currentRate - opt.value) < 0.04;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setGlobalSpeechRate(opt.value);
                              onUpdateProfile((p) => ({
                                ...p,
                                settings: { ...p.settings, speechRate: opt.value },
                              }));
                              speakMascotGreeting(profile.companion, true);
                            }}
                            className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[var(--c-accent)] text-white shadow-xs'
                                : 'bg-white text-[var(--c-ink)] border border-[var(--c-border)] hover:bg-[var(--c-soft)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile((p) => ({
                      ...p,
                      settings: { ...p.settings, hapticsEnabled: !p.settings.hapticsEnabled },
                    }))
                  }
                  className="w-full min-h-[48px] flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--c-recessed)] hover:bg-[var(--c-soft)] transition-colors"
                >
                  <div className="text-right">
                    <div className="text-sm font-semibold text-[var(--c-ink)]">اهتزاز الساعة مع كل مرحلة تنفس</div>
                    <div className="text-xs text-[var(--c-muted)]">إيقاع لمسي مريح دون النظر للهاتف</div>
                  </div>
                  <span className="text-xs font-bold text-[var(--c-accent)]">
                    {profile.settings.hapticsEnabled ? 'مفعّل' : 'متوقف'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile((p) => ({
                      ...p,
                      settings: {
                        ...p.settings,
                        autoSmsAfter3Min: !p.settings.autoSmsAfter3Min,
                      },
                    }))
                  }
                  className="w-full min-h-[48px] flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--c-recessed)] hover:bg-[var(--c-soft)] transition-colors"
                >
                  <div className="text-right">
                    <div className="text-sm font-semibold text-[var(--c-ink)]">رسالة تلقائية بعد 3 دقائق دون رد</div>
                    <div className="text-xs text-[var(--c-muted)]">تُرسل إلى {profile.trustedContact.name} فقط عند التفعيل</div>
                  </div>
                  <span className="text-xs font-bold text-[var(--c-accent)]">
                    {profile.settings.autoSmsAfter3Min ? 'مفعّل' : 'متوقف'}
                  </span>
                </button>
              </section>
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="bg-white rounded-[20px] border border-[var(--c-border)] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-[var(--c-ink)]">
                  <Info className="w-5 h-5 text-[var(--c-accent)]" />
                  <h3 className="text-sm font-bold">حدود الأداة والإطار العيادي</h3>
                </div>
                <p className="text-sm text-[var(--c-muted)] leading-relaxed">
                  «مرافقي With Me» هو مشروع بحثي في إطار ماستر 2 علم النفس العيادي، صُمّم ليكون أداة إسعاف نفسي أولي ومساعدة ذاتية أثناء نوبات القلق الحاد والهلع.
                </p>
                <p className="text-sm font-semibold text-[#B83B14] leading-relaxed">
                  هذا التطبيق ليس جهازاً طبياً للتشخيص ولا يعوّض أبداً المتابعة لدى الأخصائي النفسي أو الطبيب، ولا يقدّم أي وصفات أو نصائح دوائية.
                </p>
              </div>

              <div className="bg-white rounded-[20px] border border-[var(--c-border)] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-[var(--c-ink)]">
                  <ShieldCheck className="w-5 h-5 text-[var(--c-calm)]" />
                  <h3 className="text-sm font-bold">نموذج الكشف والخصوصية (القانون 18-07)</h3>
                </div>
                <p className="text-sm text-[var(--c-muted)] leading-relaxed">
                  نموذج الكشف التلقائي عن النوبات (نوافذ 60 ثانية بخطوة 15 ثانية مع تصفية المجهود البدني) تم التحقق منه حالياً على بيانات مُحاكاة فقط ويُعرض هنا بغرض التوضيح البحثي.
                </p>
                <p className="text-sm text-[var(--c-muted)] leading-relaxed">
                  تُحفظ بياناتك محلياً على جهازك افتراضياً وفق القانون الجزائري 18-07 المتعلق بحماية الأشخاص الطبيعيين في مجال معالجة المعطيات ذات الطابع الشخصي. لا تتم مشاركة أي بيانات حيوية إلا بموافقتك الصريحة والقابلة للإلغاء في أي وقت.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  onResetLocalData();
                  onClose();
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#B83B14]/35 text-[#B83B14] text-sm font-semibold hover:bg-[#FCE7DF] transition-colors"
              >
                إعادة ضبط البيانات المحلية الافتراضية
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-[var(--c-border)]">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-2xl bg-[var(--c-dark)] hover:bg-[var(--c-dark-2)] text-white font-semibold text-sm transition-colors"
          >
            حفظ وإغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
