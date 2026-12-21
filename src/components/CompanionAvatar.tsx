import React, { useEffect, useMemo, useState } from 'react';
import { CompanionId, CompanionMood } from '../types';
import {
  SpeechAnimationState,
  VisemeKey,
  getSpeechState,
  speakMascotTapPhrase,
  subscribeSpeechState,
} from '../utils/voiceAndHaptics';

export type CompanionAction =
  | 'idle'
  | 'speaking'
  | 'breathing-in'
  | 'breathing-hold'
  | 'breathing-out'
  | 'celebrate'
  | 'sleep'
  | 'active'
  | 'wave';

interface CompanionAvatarProps {
  companion: CompanionId;
  mood?: CompanionMood;
  action?: CompanionAction;
  speaking?: boolean;
  /** Listen to global Arabic TTS speech stream to lip-sync automatically (default: true). */
  listenToSpeech?: boolean;
  /** Allow tapping the avatar to trigger a friendly wave/bounce animation (default: true). */
  interactive?: boolean;
  /** Speak a warm Arabic mascot phrase when tapped (default: true when interactive). */
  speakOnTap?: boolean;
  size?: number;
  className?: string;
}

const VISEMES: VisemeKey[] = ['a', 'e', 'i', 'o', 'u', 'ou', 'ch', 'mbp'];

const SPRITE_SETS: Record<CompanionId, string[]> = {
  hakim: [
    ...VISEMES.map((v) => `/assets/sprites/hakim_viseme_${v}.png`),
    '/assets/sprites/hakim_fly.png',
    '/assets/sprites/hakim_jump.png',
    '/assets/sprites/hakim_land.png',
    '/assets/sprites/hakim_run.png',
    '/assets/sprites/hakim_dance.png',
    '/assets/sprites/hakim_glide.png',
  ],
  loulou: [
    ...VISEMES.map((v) => `/assets/sprites/loulou_viseme_${v}.png`),
    '/assets/sprites/loulou_run.png',
    '/assets/sprites/loulou_jump.png',
    '/assets/sprites/loulou_stretch.png',
    '/assets/sprites/loulou_pounce.png',
    '/assets/sprites/loulou_dance.png',
    '/assets/sprites/loulou_roll.png',
  ],
  nesma: [
    '/assets/sprites/nesma_float.png',
    '/assets/sprites/nesma_zoom.png',
    '/assets/sprites/nesma_rain.png',
    '/assets/sprites/nesma_bounce.png',
    '/assets/sprites/nesma_spark.png',
    '/assets/sprites/nesma_sleep.png',
  ],
  wafi: VISEMES.map((v) => `/assets/sprites/wafi_viseme_${v}.png`),
};

const preloadedCompanions = new Set<CompanionId>();

function preloadCompanionSprites(companion: CompanionId) {
  if (typeof window === 'undefined' || preloadedCompanions.has(companion)) return;
  preloadedCompanions.add(companion);
  SPRITE_SETS[companion].forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}

const COMPANION_LABELS: Record<CompanionId, string> = {
  nesma: 'المرافق نسمة',
  hakim: 'المرافق حكيم',
  loulou: 'المرافق لولو',
  wafi: 'المرافق وفي',
};

const LOCAL_SPEAK_VISEMES: VisemeKey[] = ['a', 'e', 'mbp', 'o', 'i', 'ch', 'ou', 'e', 'a', 'mbp'];

export const CompanionAvatar: React.FC<CompanionAvatarProps> = ({
  companion,
  mood = 'calm',
  action = 'idle',
  speaking = false,
  listenToSpeech = true,
  interactive = true,
  speakOnTap = true,
  size = 56,
  className = '',
}) => {
  const [speechState, setSpeechState] = useState<SpeechAnimationState>(() => getSpeechState());
  const [frameTick, setFrameTick] = useState(0);
  const [localVisemeIdx, setLocalVisemeIdx] = useState(0);
  const [tapReacting, setTapReacting] = useState(false);

  // Preload sprites once per character so viseme & pose transitions are instant and flicker-free
  useEffect(() => {
    preloadCompanionSprites(companion);
  }, [companion]);

  // Subscribe to global Arabic TTS lip-sync events
  useEffect(() => {
    if (!listenToSpeech) return;
    return subscribeSpeechState(setSpeechState);
  }, [listenToSpeech]);

  const isGlobalSpeaking =
    listenToSpeech &&
    speechState.isSpeaking &&
    (!speechState.companionId || speechState.companionId === companion);
  const isActivelySpeaking = speaking || action === 'speaking' || isGlobalSpeaking;

  // Local lip-sync cadence when `speaking` prop or `action="speaking"` is driven without TTS
  useEffect(() => {
    if (!isActivelySpeaking || isGlobalSpeaking) return;
    const id = setInterval(() => {
      setLocalVisemeIdx((i) => (i + 1) % LOCAL_SPEAK_VISEMES.length);
    }, 135);
    return () => clearInterval(id);
  }, [isActivelySpeaking, isGlobalSpeaking]);

  // Pose animation loop cadence (faster for celebratory/active states, serene for idle/sleep)
  useEffect(() => {
    if (isActivelySpeaking) return;
    const intervalMs =
      tapReacting || action === 'wave'
        ? 450
        : action === 'celebrate' || mood === 'happy'
        ? 720
        : action === 'active'
        ? 850
        : action === 'breathing-in' || action === 'breathing-out'
        ? 1500
        : 2200;

    const id = setInterval(() => {
      setFrameTick((t) => (t + 1) % 12);
    }, intervalMs);
    return () => clearInterval(id);
  }, [isActivelySpeaking, tapReacting, action, mood]);

  const handleTap = () => {
    if (!interactive) return;
    setTapReacting(true);
    setFrameTick(0);
    if (speakOnTap) {
      speakMascotTapPhrase(companion);
    }
    window.setTimeout(() => setTapReacting(false), 1400);
  };

  const activeViseme: VisemeKey = isGlobalSpeaking
    ? speechState.viseme
    : LOCAL_SPEAK_VISEMES[localVisemeIdx];

  const { spriteSrc, motionClass } = useMemo(() => {
    // 1. Real-time Lip-Sync when speaking Arabic (takes priority so tapped mascot talks right away!)
    if (isActivelySpeaking) {
      if (companion === 'hakim') {
        return {
          spriteSrc: `/assets/sprites/hakim_viseme_${activeViseme}.png`,
          motionClass: 'animate-companion-speak',
        };
      }
      if (companion === 'loulou') {
        return {
          spriteSrc: `/assets/sprites/loulou_viseme_${activeViseme}.png`,
          motionClass: 'animate-companion-speak',
        };
      }
      if (companion === 'wafi') {
        return {
          spriteSrc: `/assets/sprites/wafi_viseme_${activeViseme}.png`,
          motionClass: 'animate-companion-speak',
        };
      }
      // Nesma expresses speaking rhythmically between buoyant poses
      const nesmaSpeakMap: Record<VisemeKey, string> = {
        a: '/assets/sprites/nesma_bounce.png',
        o: '/assets/sprites/nesma_spark.png',
        ou: '/assets/sprites/nesma_bounce.png',
        e: '/assets/sprites/nesma_float.png',
        i: '/assets/sprites/nesma_bounce.png',
        u: '/assets/sprites/nesma_zoom.png',
        ch: '/assets/sprites/nesma_float.png',
        mbp: '/assets/sprites/nesma_float.png',
      };
      return {
        spriteSrc: nesmaSpeakMap[activeViseme],
        motionClass: 'animate-companion-speak',
      };
    }

    // 2. Tap greeting / wave reaction when silent
    if (tapReacting || action === 'wave') {
      if (companion === 'hakim') {
        const frames = ['/assets/sprites/hakim_dance.png', '/assets/sprites/hakim_jump.png'];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-hop' };
      }
      if (companion === 'loulou') {
        const frames = ['/assets/sprites/loulou_dance.png', '/assets/sprites/loulou_roll.png'];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-hop' };
      }
      if (companion === 'wafi') {
        const frames = ['/assets/sprites/wafi_viseme_a.png', '/assets/sprites/wafi_viseme_i.png'];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-hop' };
      }
      const frames = ['/assets/sprites/nesma_bounce.png', '/assets/sprites/nesma_spark.png'];
      return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-hop' };
    }

    // 3. Breathing phases (4-2-6 guided exercise)
    if (action === 'breathing-in') {
      if (companion === 'hakim') {
        const frames = ['/assets/sprites/hakim_jump.png', '/assets/sprites/hakim_fly.png'];
        return {
          spriteSrc: frames[frameTick % frames.length],
          motionClass: 'animate-companion-breathe-in',
        };
      }
      if (companion === 'loulou') {
        const frames = ['/assets/sprites/loulou_stretch.png', '/assets/sprites/loulou_jump.png'];
        return {
          spriteSrc: frames[frameTick % frames.length],
          motionClass: 'animate-companion-breathe-in',
        };
      }
      if (companion === 'wafi') {
        const frames = ['/assets/sprites/wafi_viseme_o.png', '/assets/sprites/wafi_viseme_ou.png'];
        return {
          spriteSrc: frames[frameTick % frames.length],
          motionClass: 'animate-companion-breathe-in',
        };
      }
      return {
        spriteSrc: frameTick % 2 === 0 ? '/assets/sprites/nesma_zoom.png' : '/assets/sprites/nesma_float.png',
        motionClass: 'animate-companion-breathe-in',
      };
    }

    if (action === 'breathing-hold') {
      if (companion === 'hakim') {
        return { spriteSrc: '/assets/sprites/hakim_glide.png', motionClass: 'animate-companion-float' };
      }
      if (companion === 'loulou') {
        return { spriteSrc: '/assets/sprites/loulou_viseme_mbp.png', motionClass: 'animate-companion-float' };
      }
      if (companion === 'wafi') {
        return { spriteSrc: '/assets/sprites/wafi_viseme_mbp.png', motionClass: 'animate-companion-float' };
      }
      return { spriteSrc: '/assets/sprites/nesma_float.png', motionClass: 'animate-companion-float' };
    }

    if (action === 'breathing-out') {
      if (companion === 'hakim') {
        const frames = ['/assets/sprites/hakim_land.png', '/assets/sprites/hakim_viseme_mbp.png'];
        return {
          spriteSrc: frames[frameTick % frames.length],
          motionClass: 'animate-companion-breathe-out',
        };
      }
      if (companion === 'loulou') {
        return {
          spriteSrc: '/assets/sprites/loulou_stretch.png',
          motionClass: 'animate-companion-breathe-out',
        };
      }
      if (companion === 'wafi') {
        const frames = ['/assets/sprites/wafi_viseme_u.png', '/assets/sprites/wafi_viseme_mbp.png'];
        return {
          spriteSrc: frames[frameTick % frames.length],
          motionClass: 'animate-companion-breathe-out',
        };
      }
      return {
        spriteSrc: '/assets/sprites/nesma_sleep.png',
        motionClass: 'animate-companion-breathe-out',
      };
    }

    // 4. Sleep / audio relaxation state
    if (action === 'sleep') {
      if (companion === 'hakim') {
        return { spriteSrc: '/assets/sprites/hakim_viseme_mbp.png', motionClass: 'animate-companion-float' };
      }
      if (companion === 'loulou') {
        return { spriteSrc: '/assets/sprites/loulou_stretch.png', motionClass: 'animate-companion-float' };
      }
      if (companion === 'wafi') {
        return { spriteSrc: '/assets/sprites/wafi_viseme_mbp.png', motionClass: 'animate-companion-float' };
      }
      return { spriteSrc: '/assets/sprites/nesma_sleep.png', motionClass: 'animate-companion-float' };
    }

    // 5. Celebrate / happy mood
    if (action === 'celebrate' || mood === 'happy') {
      if (companion === 'hakim') {
        const frames = [
          '/assets/sprites/hakim_dance.png',
          '/assets/sprites/hakim_jump.png',
          '/assets/sprites/hakim_fly.png',
        ];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-hop' };
      }
      if (companion === 'loulou') {
        const frames = [
          '/assets/sprites/loulou_dance.png',
          '/assets/sprites/loulou_jump.png',
          '/assets/sprites/loulou_roll.png',
        ];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-hop' };
      }
      if (companion === 'wafi') {
        const frames = [
          '/assets/sprites/wafi_viseme_a.png',
          '/assets/sprites/wafi_viseme_i.png',
          '/assets/sprites/wafi_viseme_ch.png',
        ];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-hop' };
      }
      const frames = [
        '/assets/sprites/nesma_bounce.png',
        '/assets/sprites/nesma_spark.png',
        '/assets/sprites/nesma_float.png',
      ];
      return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-hop' };
    }

    // 6. Active guided grounding / movement
    if (action === 'active') {
      if (companion === 'hakim') {
        const frames = [
          '/assets/sprites/hakim_fly.png',
          '/assets/sprites/hakim_glide.png',
          '/assets/sprites/hakim_run.png',
        ];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-sway' };
      }
      if (companion === 'loulou') {
        const frames = [
          '/assets/sprites/loulou_pounce.png',
          '/assets/sprites/loulou_run.png',
          '/assets/sprites/loulou_jump.png',
        ];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-sway' };
      }
      if (companion === 'wafi') {
        const frames = [
          '/assets/sprites/wafi_viseme_i.png',
          '/assets/sprites/wafi_viseme_e.png',
          '/assets/sprites/wafi_viseme_a.png',
        ];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-sway' };
      }
      const frames = [
        '/assets/sprites/nesma_zoom.png',
        '/assets/sprites/nesma_bounce.png',
        '/assets/sprites/nesma_float.png',
      ];
      return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-sway' };
    }

    // 7. Worried / acute anxiety empathetic state
    if (mood === 'worried') {
      if (companion === 'hakim') {
        const frames = [
          '/assets/sprites/hakim_viseme_o.png',
          '/assets/sprites/hakim_viseme_e.png',
          '/assets/sprites/hakim_land.png',
        ];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-sway' };
      }
      if (companion === 'loulou') {
        const frames = [
          '/assets/sprites/loulou_viseme_o.png',
          '/assets/sprites/loulou_viseme_u.png',
          '/assets/sprites/loulou_viseme_mbp.png',
        ];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-sway' };
      }
      if (companion === 'wafi') {
        const frames = [
          '/assets/sprites/wafi_viseme_o.png',
          '/assets/sprites/wafi_viseme_u.png',
          '/assets/sprites/wafi_viseme_mbp.png',
        ];
        return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-sway' };
      }
      const frames = ['/assets/sprites/nesma_rain.png', '/assets/sprites/nesma_float.png'];
      return { spriteSrc: frames[frameTick % frames.length], motionClass: 'animate-companion-sway' };
    }

    // 8. Default calm alive idle loop
    if (companion === 'hakim') {
      const idleFrames = [
        '/assets/sprites/hakim_viseme_mbp.png',
        '/assets/sprites/hakim_viseme_i.png',
        '/assets/sprites/hakim_viseme_mbp.png',
        '/assets/sprites/hakim_glide.png',
      ];
      return {
        spriteSrc: idleFrames[frameTick % idleFrames.length],
        motionClass: 'animate-companion-float',
      };
    }

    if (companion === 'loulou') {
      const idleFrames = [
        '/assets/sprites/loulou_viseme_mbp.png',
        '/assets/sprites/loulou_viseme_e.png',
        '/assets/sprites/loulou_viseme_mbp.png',
        '/assets/sprites/loulou_stretch.png',
      ];
      return {
        spriteSrc: idleFrames[frameTick % idleFrames.length],
        motionClass: 'animate-companion-float',
      };
    }

    if (companion === 'wafi') {
      const idleFrames = [
        '/assets/sprites/wafi_viseme_mbp.png',
        '/assets/sprites/wafi_viseme_e.png',
        '/assets/sprites/wafi_viseme_mbp.png',
        '/assets/sprites/wafi_viseme_i.png',
      ];
      return {
        spriteSrc: idleFrames[frameTick % idleFrames.length],
        motionClass: 'animate-companion-float',
      };
    }

    const nesmaIdleFrames = [
      '/assets/sprites/nesma_float.png',
      '/assets/sprites/nesma_float.png',
      '/assets/sprites/nesma_bounce.png',
      '/assets/sprites/nesma_float.png',
    ];
    return {
      spriteSrc: nesmaIdleFrames[frameTick % nesmaIdleFrames.length],
      motionClass: 'animate-companion-float',
    };
  }, [companion, mood, action, isActivelySpeaking, activeViseme, frameTick, tapReacting]);

  return (
    <span
      role="img"
      aria-label={COMPANION_LABELS[companion]}
      title={interactive ? `${COMPANION_LABELS[companion]} — اضغط للاستماع` : COMPANION_LABELS[companion]}
      onClick={interactive ? handleTap : undefined}
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        interactive ? 'cursor-pointer active:scale-95 transition-transform' : ''
      } ${className}`}
    >
      {isActivelySpeaking && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-full border-2 border-[var(--c-accent)]/45 animate-ping"
        />
      )}
      <img
        src={spriteSrc}
        alt={COMPANION_LABELS[companion]}
        width={size}
        height={size}
        draggable={false}
        className={`relative w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(43,37,35,0.12)] ${motionClass}`}
      />
    </span>
  );
};
