import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  FileText,
  MapPin,
  MessageSquare,
  Phone,
  PhoneCall,
  X,
} from 'lucide-react';
import { ALGERIA_EMERGENCY_NUMBERS, UserProfile } from '../types';

interface SosScreenProps {
  profile: UserProfile;
  onToggleShareGps: () => void;
  onBack: () => void;
}

interface PendingCall {
  label: string;
  phone: string;
  subtitle: string;
  allowSms?: boolean;
}

export const SosScreen: React.FC<SosScreenProps> = ({
  profile,
  onToggleShareGps,
  onBack,
}) => {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
  const [pendingCall, setPendingCall] = useState<PendingCall | null>(null);

  useEffect(() => {
    if (!profile.settings.shareGpsOnSos) {
      setGeoStatus('idle');
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeoStatus('unavailable');
      return;
    }

    setGeoStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
        });
        setGeoStatus('ready');
      },
      () => {
        setGeoStatus('unavailable');
      },
      { enableHighAccuracy: false, timeout: 5000 }
    );
  }, [profile.settings.shareGpsOnSos]);

  const smsBody = encodeURIComponent(
    coords
      ? `مرحباً، أنا ${profile.firstName} وأمرّ بنوبة قلق الآن وأحتاج مساعدة. موقعي الحالي: https://maps.google.com/?q=${coords.lat},${coords.lng}`
      : `مرحباً، أنا ${profile.firstName} وأمرّ بنوبة قلق الآن وأحتاج مساعدة.`
  );

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-ink)]">الطوارئ</h1>
          <p className="text-sm text-[var(--c-muted)] mt-0.5">مساعدة فورية</p>
        </div>

        <button
          type="button"
          onClick={onBack}
          aria-label="العودة للرئيسية"
          className="w-11 h-11 rounded-full bg-white shadow-xs border border-[var(--c-border)] flex items-center justify-center text-[var(--c-ink)] hover:bg-[var(--c-soft)] transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </header>

      {/* Primary Trusted Person Card */}
      <button
        type="button"
        onClick={() =>
          setPendingCall({
            label: `الاتصال بـ ${profile.trustedContact.name}`,
            phone: profile.trustedContact.phone,
            subtitle: profile.trustedContact.relationLabel,
            allowSms: true,
          })
        }
        className="w-full min-h-[96px] bg-[#B83B14] hover:bg-[#982E0E] active:scale-[0.99] text-white rounded-[22px] px-5 py-4 flex items-center gap-4 text-right shadow-md shadow-[#B83B14]/20 transition-all"
      >
        <span className="w-14 h-14 rounded-full bg-white/18 flex items-center justify-center shrink-0">
          <PhoneCall className="w-7 h-7 text-white" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm text-white/90">{profile.trustedContact.relationLabel}</div>
          <div className="text-2xl font-bold leading-snug mt-0.5">
            اتصلي بـ{profile.trustedContact.name}
          </div>
        </div>
      </button>

      {/* Warm Charcoal Psychologist Card */}
      <button
        type="button"
        onClick={() =>
          setPendingCall({
            label: 'التواصل مع الأخصائي النفسي',
            phone: profile.psychologist.phone,
            subtitle: profile.psychologist.name,
            allowSms: true,
          })
        }
        className="w-full min-h-[78px] bg-[var(--c-dark)] hover:bg-[var(--c-dark-2)] active:scale-[0.99] text-white rounded-[22px] px-5 py-4 flex items-center gap-3.5 text-right transition-all"
      >
        <FileText className="w-6 h-6 text-[var(--c-dark-accent)] shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-lg font-bold leading-snug">اتصلي بأخصائيتي</div>
          <div className="text-xs text-[var(--c-border-soft)] mt-0.5">أو أرسلي لها رسالة قصيرة</div>
        </div>
      </button>

      {/* Algerian Emergency Numbers */}
      <section aria-label="أرقام الطوارئ في الجزائر" className="space-y-2.5 pt-1">
        <h2 className="text-base font-bold text-[var(--c-ink)]">أرقام الطوارئ في الجزائر</h2>

        <div className="space-y-2.5">
          {ALGERIA_EMERGENCY_NUMBERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                setPendingCall({
                  label: `${item.title} (${item.number})`,
                  phone: item.number,
                  subtitle: item.subtitle,
                })
              }
              className="w-full min-h-[70px] bg-white hover:bg-[var(--c-recessed)] active:scale-[0.99] rounded-[18px] px-3.5 py-2.5 shadow-xs border border-[var(--c-border)] flex items-center justify-between gap-3 text-right transition-all"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="min-w-[68px] h-12 px-2 rounded-xl bg-[#FCE7DF] text-[#B83B14] font-bold text-xl tabular-nums-western flex items-center justify-center shrink-0">
                  {item.number}
                </span>
                <div className="min-w-0">
                  <div className="text-base font-bold text-[var(--c-ink)] leading-snug">
                    {item.title}
                  </div>
                  <div className="text-xs text-[var(--c-muted)] mt-0.5">{item.subtitle}</div>
                </div>
              </div>

              <span className="w-11 h-11 rounded-full flex items-center justify-center text-[#B83B14] shrink-0">
                <Phone className="w-5 h-5" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* GPS Sharing Toggle */}
      <div className="bg-[var(--c-soft)] rounded-[18px] px-4 py-3 space-y-1.5">
        <button
          type="button"
          onClick={onToggleShareGps}
          aria-pressed={profile.settings.shareGpsOnSos}
          className="w-full min-h-[44px] flex items-center justify-between gap-3 text-right"
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--c-ink)]">
            <MapPin className="w-5 h-5 text-[var(--c-accent)] shrink-0" />
            <span>إرسال موقعي مع كل اتصال</span>
          </div>

          <span
            className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors shrink-0 ${
              profile.settings.shareGpsOnSos
                ? 'bg-[var(--c-accent)] text-white'
                : 'bg-white border-2 border-[var(--c-border-strong)]'
            }`}
          >
            {profile.settings.shareGpsOnSos && <Check className="w-4 h-4 stroke-[3]" />}
          </span>
        </button>

        {profile.settings.shareGpsOnSos && (
          <p className="text-xs text-[var(--c-muted)] pr-7 tabular-nums-western">
            {geoStatus === 'loading' && 'جاري تحديد الموقع الجغرافي (GPS)...'}
            {geoStatus === 'ready' && coords && `الموقع جاهز للإرفاق: ${coords.lat}, ${coords.lng}`}
            {geoStatus === 'unavailable' &&
              'لم يتم منح إذن الموقع في المتصفح؛ سيُرسل تنبيه الطوارئ دون إحداثيات.'}
          </p>
        )}
      </div>

      {/* Permanent Self-Harm Safety Banner */}
      <div
        role="note"
        className="bg-[#FCE7DF] rounded-[18px] px-4 py-3.5 text-sm font-medium text-[#982E0E] leading-relaxed"
      >
        إذا راودتكِ أفكار بإيذاء نفسك، اتصلي بالرقم 14 فوراً أو توجّهي إلى أقرب مصلحة استعجالات.
      </div>

      {/* In-App Call / SMS Confirmation Sheet */}
      {pendingCall && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--c-dark)]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد الاتصال الطارئ"
        >
          <div className="w-full max-w-md bg-white rounded-t-[24px] sm:rounded-[24px] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[var(--c-ink)]">{pendingCall.label}</h3>
                <p className="text-xs text-[var(--c-muted)] mt-0.5">{pendingCall.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPendingCall(null)}
                aria-label="إغلاق"
                className="w-10 h-10 rounded-full bg-[var(--c-recessed)] flex items-center justify-center text-[var(--c-ink)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[var(--c-recessed)] rounded-2xl p-4 text-center">
              <div className="text-xs text-[var(--c-muted)]">الرقم المحدد</div>
              <div
                className="text-3xl font-bold text-[#B83B14] tabular-nums-western mt-1"
                dir="ltr"
              >
                {pendingCall.phone}
              </div>
              {profile.settings.shareGpsOnSos && coords && (
                <div className="text-xs text-[var(--c-calm)] mt-2 tabular-nums-western">
                  مع إرفاق موقعك: {coords.lat}, {coords.lng}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <a
                href={`tel:${pendingCall.phone}`}
                onClick={() => setPendingCall(null)}
                className="w-full min-h-[52px] rounded-2xl bg-[#B83B14] hover:bg-[#982E0E] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <PhoneCall className="w-4 h-4" />
                <span>اتصال مباشر الآن</span>
              </a>

              {pendingCall.allowSms && (
                <a
                  href={`sms:${pendingCall.phone}?body=${smsBody}`}
                  onClick={() => setPendingCall(null)}
                  className="w-full min-h-[48px] rounded-2xl bg-[var(--c-dark)] hover:bg-[var(--c-dark-2)] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>إرسال رسالة قصيرة {coords ? 'مع موقعي' : ''}</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setPendingCall(null)}
                className="w-full min-h-[44px] rounded-2xl border border-[var(--c-border-input)] text-[var(--c-muted)] font-semibold text-sm hover:bg-[var(--c-recessed)] transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
