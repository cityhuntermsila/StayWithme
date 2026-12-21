import { BiometricFeatures, BiometricScenario, BiometricSnapshot, PersonalBaseline } from '../types';

export interface BiometricTargets {
  hr: number;
  gsr: number;
  temp: number;
  motion: number;
  hrv: number;
  spo2: number;
}

export function getScenarioTargets(
  scenario: BiometricScenario,
  baseline: PersonalBaseline,
  breathingProgress?: { active: boolean; cycle: number; totalCycles: number; startHr: number }
): BiometricTargets {
  if (breathingProgress?.active) {
    const progress = Math.min(1, (breathingProgress.cycle - 0.3) / breathingProgress.totalCycles);
    const startHr = Math.max(breathingProgress.startHr, baseline.hrMean + 8);
    const targetHr = Math.round(startHr - (startHr - (baseline.hrMean + 2)) * progress * 0.85);
    return {
      hr: targetHr,
      gsr: Number((7.4 - progress * 2.8).toFixed(1)),
      temp: Number((33.3 + progress * 0.8).toFixed(1)),
      motion: 4,
      hrv: Math.round(28 + progress * 24),
      spo2: 98,
    };
  }

  switch (scenario) {
    case 'panic':
      return {
        hr: 118,
        gsr: 8.2,
        temp: 33.1,
        motion: 6, // Still / not exercising
        hrv: 19,
        spo2: 98,
      };
    case 'exercise':
      return {
        hr: 122,
        gsr: 7.1,
        temp: 34.8,
        motion: 78, // High MPU-6050 movement -> rules out panic
        hrv: 36,
        spo2: 97,
      };
    case 'calm':
    default:
      return {
        hr: baseline.hrMean,
        gsr: baseline.gsrMean,
        temp: baseline.tempMean,
        motion: 8,
        hrv: 52,
        spo2: 99,
      };
  }
}

/**
 * Simulates the 60s sliding-window / 15s step feature extraction & XGBoost probability
 * with MPU-6050 physical-exertion filtering.
 */
export function computeSimulatedPanicScore(
  hr: number,
  gsr: number,
  temp: number,
  motion: number,
  baseline: PersonalBaseline
): { score: number; features: BiometricFeatures; state: 'calm' | 'exercise' | 'alert' } {
  const hrDelta = hr - baseline.hrMean;
  const gsrDelta = gsr - baseline.gsrMean;
  const tempDrop = baseline.tempMean - temp;

  // MPU-6050 physical exertion guard: high motion suppresses panic false positives
  const isPhysicalExertion = motion >= 45;

  let rawScore = 0.08;
  rawScore += Math.max(0, hrDelta / 45) * 0.45;
  rawScore += Math.max(0, gsrDelta / 4.5) * 0.32;
  rawScore += Math.max(0, tempDrop / 1.5) * 0.18;

  if (isPhysicalExertion) {
    rawScore *= 0.18;
  }

  const score = Number(Math.min(0.98, Math.max(0.03, rawScore)).toFixed(2));

  const features: BiometricFeatures = {
    hrMean60s: Number(hr.toFixed(1)),
    hrSlope: Number((hrDelta / 60).toFixed(2)),
    hrvRmssdMs: Math.max(15, Math.round(54 - Math.max(0, hrDelta) * 0.8)),
    gsrMean: Number(gsr.toFixed(1)),
    gsrPeaksPerMin: gsrDelta > 2 ? 6 : gsrDelta > 1 ? 3 : 1,
    tempSlope: Number((-tempDrop / 60).toFixed(3)),
    motionActivity: Math.round(motion),
  };

  let state: 'calm' | 'exercise' | 'alert' = 'calm';
  if (isPhysicalExertion) {
    state = 'exercise';
  } else if (score >= 0.65) {
    state = 'alert';
  }

  return { score, features, state };
}

export function createInitialSnapshot(baseline: PersonalBaseline): BiometricSnapshot {
  const { score, features, state } = computeSimulatedPanicScore(
    baseline.hrMean,
    baseline.gsrMean,
    baseline.tempMean,
    8,
    baseline
  );

  return {
    timestamp: Date.now(),
    heartRateBpm: baseline.hrMean,
    spo2Pct: 99,
    gsrMicroSiemens: baseline.gsrMean,
    skinTempC: baseline.tempMean,
    motionLevel: 8,
    hrvRmssdMs: 52,
    state,
    watchConnected: true,
    watchBatteryPct: 72,
    panicScore: score,
    waveform: [0, 1, -1, 0, 2, -2, 1, 8, -7, 2, 0, -1, 1, 0, 1, 9, -8, 2, 0, 0, 1, -1, 0],
    features,
  };
}
