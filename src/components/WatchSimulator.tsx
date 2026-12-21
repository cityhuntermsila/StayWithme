import React, { useEffect, useState } from 'react';
import { Activity, Bluetooth, BluetoothOff, Heart, ShieldAlert, Vibrate } from 'lucide-react';
import {
  BiometricScenario,
  BiometricSnapshot,
  BreathingSessionState,
  WatchDisplayMode,
} from '../types';

interface WatchSimulatorProps {
  snapshot: BiometricSnapshot;
  scenario: BiometricScenario;
  breathing: BreathingSessionState;
  hapticPulseTick: number;
  onChangeScenario: (scenario: BiometricScenario) => void;
  onToggleBluetooth: () => void;
  onWatchNeedHelp: () => void;
  onWatchImFine: () => void;
  onWatchStartBreathing: () => void;
}

const PHASE_ARABIC: Record<'inhale' | 'hold' | 'exhale', string> = {
  inhale: 'شهيق',
  hold: 'احبس',
  exhale: 'زفير',
};

export const WatchSimulator: React.FC<WatchSimulatorProps> = ({
  snapshot,
  scenario,
  breathing,
  hapticPulseTick,
  onChangeScenario,
  onToggleBluetooth,
  onWatchNeedHelp,
  onWatchImFine,
  onWatchStartBreathing,
}) => {
  const [manualPreview, setManualPreview] = useState<WatchDisplayMode | null>(null);
  const [clockText, setClockText] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });
  const [showRipple, setShowRipple] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      setClockText(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (hapticPulseTick === 0) return;
    setShowRipple(true);
    const t = window.setTimeout(() => setShowRipple(false), 900);
    return () => window.clearTimeout(t);
  }, [hapticPulseTick]);

  // Auto-sync display mode with phone state unless user clicked a manual watch preview
  const effectiveMode: WatchDisplayMode =
    manualPreview ??
    (breathing.active && !breathing.completed
      ? 'breathe'
      : snapshot.state === 'alert'
        ? 'alert'
        : 'normal');

  const dateLabel = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', {
    weekday: 'long',
    day: 'numeric',
  }).format(new Date());

  const watchCircleScale =
    breathing.phase === 'inhale'
      ? 'scale-105'
      : breathing.phase === 'hold'
        ? 'scale-105'
        : 'scale-85';

  return (
    <aside className="bg-white/85 backdrop-blur-sm rounded-[28px] border border-[#DCE6F5] p-6 shadow-sm space-y-5">
      {/* Panel header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0F1B38]">ساعة مرافقي الذكية (ESP32)</h2>
          <p className="text-xs text-[#55627A] mt-0.5">
            متزامنة مباشرة مع الهاتف · حساسات MAX30102 و GSR و MLX90614 و MPU-6050
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleBluetooth}
          className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            snapshot.watchConnected
              ? 'bg-[#E6EFFC] text-[#13224A] hover:bg-[#D6E6FC]'
              : 'bg-[#FEE2E2] text-[#991B1B]'
          }`}
        >
          {snapshot.watchConnected ? (
            <>
              <Bluetooth className="w-3.5 h-3.5 text-[#2F6FD0]" />
              <span>BLE متصل</span>
            </>
          ) : (
            <>
              <BluetoothOff className="w-3.5 h-3.5" />
              <span>منفصل</span>
            </>
          )}
        </button>
      </div>

      {/* Physical Watch Bezel & OLED Screen matching Mockup 10 */}
      <div className="flex flex-col items-center py-2">
        <div className="relative flex items-center justify-center">
          {/* Visual Haptic Wave Ring */}
          {showRipple && (
            <span
              className="pointer-events-none absolute inset-[-12px] rounded-[54px] border-2 border-[#2F6FD0]/70 animate-haptic-ripple"
              aria-hidden="true"
            />
          )}

          {/* Side watch crown */}
          <span
            className="absolute -left-2 top-16 w-2 h-10 rounded-l-md bg-[#1D3162]"
            aria-hidden="true"
          />

          {/* Outer Navy Bezel */}
          <div className="w-[236px] h-[274px] rounded-[48px] bg-[#13224A] p-3.5 shadow-xl shadow-[#13224A]/20 flex items-center justify-center">
            {/* Pure Black OLED Display */}
            <div className="w-full h-full rounded-[36px] bg-black text-white px-4 py-5 flex flex-col items-center justify-between text-center relative overflow-hidden">
              {!snapshot.watchConnected ? (
                <div className="my-auto space-y-2">
                  <BluetoothOff className="w-8 h-8 text-[#9CC3F5]/60 mx-auto" />
                  <p className="text-sm font-semibold text-white">في انتظار البلوتوث</p>
                  <p className="text-xs text-[#9CC3F5]/75">أعد الاتصال لمزامنة القياسات</p>
                </div>
              ) : effectiveMode === 'breathe' ? (
                /* Mode 3: Wrist Breathing (التنفس على المعصم) */
                <div className="flex flex-col items-center justify-between h-full w-full py-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#9CC3F5]">
                    <Vibrate className="w-3.5 h-3.5" />
                    <span>اهتزاز مع كل مرحلة</span>
                  </div>

                  <div className="relative flex items-center justify-center my-1">
                    <div
                      className={`w-32 h-32 rounded-full bg-[#1E3A7A]/70 flex items-center justify-center transition-transform duration-1000 ease-in-out ${watchCircleScale}`}
                    >
                      <div className="w-24 h-24 rounded-full bg-[#2F6FD0] flex flex-col items-center justify-center shadow-inner">
                        <span className="text-xs font-medium text-white/95">
                          {PHASE_ARABIC[breathing.phase]}
                        </span>
                        <span className="text-3xl font-bold tabular-nums-western leading-none mt-1">
                          {breathing.secondsRemaining}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-[#9CC3F5] tabular-nums-western">
                    الدورة {breathing.currentCycle} من {breathing.totalCycles}
                  </div>
                </div>
              ) : effectiveMode === 'alert' ? (
                /* Mode 2: Panic Alert (تنبيه النوبة) */
                <div className="flex flex-col items-center justify-between h-full w-full py-1">
                  <div className="text-xs font-semibold text-[#FB923C] tabular-nums-western">
                    ↑ نبضك {snapshot.heartRateBpm}
                  </div>
                  <div className="text-lg font-bold text-white leading-snug">هل أنتِ بخير؟</div>

                  <div className="w-full space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setManualPreview(null);
                        onWatchNeedHelp();
                      }}
                      className="w-full min-h-[42px] rounded-full bg-[#C2410C] hover:bg-[#D44A10] text-white text-xs font-bold transition-colors"
                    >
                      أحتاج مساعدة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualPreview(null);
                        onWatchImFine();
                      }}
                      className="w-full min-h-[38px] rounded-full border border-[#64748B] hover:border-white text-white/90 text-xs font-medium transition-colors"
                    >
                      أنا بخير
                    </button>
                  </div>
                </div>
              ) : (
                /* Mode 1: Normal Mode (الوضع العادي) */
                <div className="flex flex-col items-center justify-between h-full w-full py-2">
                  <div>
                    <div className="text-[40px] font-bold tracking-tight tabular-nums-western leading-none">
                      {clockText}
                    </div>
                    <div className="text-xs text-[#9CC3F5] mt-1.5">{dateLabel}</div>
                  </div>

                  <div className="flex items-center justify-center gap-2">
                    <Heart className="w-5 h-5 text-[#C2410C]" />
                    <span className="text-3xl font-bold tabular-nums-western leading-none">
                      {snapshot.heartRateBpm}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        snapshot.state === 'exercise' ? 'bg-[#60A5FA]' : 'bg-[#34D399]'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={
                        snapshot.state === 'exercise' ? 'text-[#93C5FD]' : 'text-[#4ADE80]'
                      }
                    >
                      {snapshot.state === 'exercise' ? 'نشاط بدني' : 'هادئ'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Watch display mode quick switcher */}
        <div className="mt-4 flex items-center gap-1.5 bg-[#F4F7FD] p-1 rounded-xl border border-[#E2E8F4]">
          {(
            [
              { id: 'normal', label: 'الوضع العادي' },
              { id: 'alert', label: 'تنبيه النوبة' },
              { id: 'breathe', label: 'تنفس المعصم' },
            ] as const
          ).map((mode) => {
            const isSelected = effectiveMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  if (mode.id === 'breathe') {
                    setManualPreview(null);
                    onWatchStartBreathing();
                  } else if (mode.id === 'alert') {
                    setManualPreview(null);
                    onChangeScenario('panic');
                  } else {
                    setManualPreview(null);
                    onChangeScenario('calm');
                  }
                }}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#13224A] text-white'
                    : 'text-[#55627A] hover:text-[#0F1B38]'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Physiological Scenario Simulator Controls */}
      <div className="space-y-2.5 pt-2 border-t border-[#E6EFFC]">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#0F1B38] flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-[#2F6FD0]" />
            محاكاة الحساسات (نافذة 60ث / خطوة 15ث)
          </span>
          <span className="text-[#55627A] tabular-nums-western">
            احتمال النوبة: {Math.round(snapshot.panicScore * 100)}%
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setManualPreview(null);
              onChangeScenario('calm');
            }}
            className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold border transition-colors ${
              scenario === 'calm'
                ? 'bg-[#E6EFFC] border-[#2F6FD0] text-[#13224A]'
                : 'bg-white border-[#DCE6F5] text-[#55627A] hover:border-[#9CC3F5]'
            }`}
          >
            خط أساس هادئ
          </button>

          <button
            type="button"
            onClick={() => {
              setManualPreview(null);
              onChangeScenario('exercise');
            }}
            className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold border transition-colors ${
              scenario === 'exercise'
                ? 'bg-[#E6EFFC] border-[#2F6FD0] text-[#13224A]'
                : 'bg-white border-[#DCE6F5] text-[#55627A] hover:border-[#9CC3F5]'
            }`}
          >
            صعود الدرج
          </button>

          <button
            type="button"
            onClick={() => {
              setManualPreview(null);
              onChangeScenario('panic');
            }}
            className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold border transition-colors ${
              scenario === 'panic'
                ? 'bg-[#FFF0E8] border-[#C2410C] text-[#C2410C]'
                : 'bg-white border-[#DCE6F5] text-[#55627A] hover:border-[#C2410C]/50'
            }`}
          >
            بداية نوبة هلع
          </button>
        </div>

        {/* Clean unboxed feature readout */}
        <div className="bg-[#F4F7FD] rounded-2xl p-3 text-xs text-[#55627A] space-y-1.5">
          <div className="flex items-center justify-between tabular-nums-western">
            <span>تغيّرية النبض HRV (RMSSD):</span>
            <span className="font-semibold text-[#0F1B38]">{snapshot.hrvRmssdMs} ms</span>
          </div>
          <div className="flex items-center justify-between tabular-nums-western">
            <span>حركة المعصم (MPU-6050):</span>
            <span className="font-semibold text-[#0F1B38]">
              {snapshot.motionLevel}% {snapshot.motionLevel >= 45 ? '· مجهود بدني (مُستبعد)' : '· سكون'}
            </span>
          </div>
          <div className="flex items-center justify-between tabular-nums-western">
            <span>الأكسجة SpO2 (MAX30102):</span>
            <span className="font-semibold text-[#0F1B38]">{snapshot.spo2Pct}%</span>
          </div>
        </div>

        <p className="text-[11px] text-[#55627A] flex items-start gap-1.5 leading-relaxed">
          <ShieldAlert className="w-3.5 h-3.5 text-[#C2410C] shrink-0 mt-0.5" />
          <span>
            نموذج الكشف التلقائي مُحاكى على بيانات تجريبية فقط. مرافقي أداة مساعدة ذاتية ولا يعوّض الأخصائي النفسي.
          </span>
        </p>
      </div>
    </aside>
  );
};
