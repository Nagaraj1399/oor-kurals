import { useEffect, useRef, useState } from 'react';
import { LANGUAGE_BY_CODE, type VoiceEntry } from '../../shared/constants.ts';

interface FlyingToken {
  id: string;
  text: string;
  scriptClass: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  delayMs: number;
  durationMs: number;
  arcOffset: number;
}

interface FlyingScriptsOverlayProps {
  voices: readonly Omit<VoiceEntry, 'ownerSecretHash'>[];
  animationKey: number;
  active: boolean;
  reducedMotion: boolean;
  onComplete: () => void;
}

function pickKeyPhrase(transcript: string): string {
  const clean = transcript.trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 5) return clean;
  return words.slice(0, 5).join(' ');
}

export function FlyingScriptsOverlay({
  voices,
  animationKey,
  active,
  reducedMotion,
  onComplete,
}: FlyingScriptsOverlayProps) {
  const [tokens, setTokens] = useState<FlyingToken[]>([]);
  const tokenRefs = useRef<Array<HTMLDivElement | null>>([]);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!active || reducedMotion || animationKey === 0) {
      setTokens([]);
      return;
    }

    const counted = voices.filter((v) => v.countsInPetition);
    if (counted.length === 0) {
      onCompleteRef.current();
      return;
    }

    const targetEl = document.getElementById('petition-paper');
    if (!targetEl) {
      onCompleteRef.current();
      return;
    }

    const targetRect = targetEl.getBoundingClientRect();
    const built: FlyingToken[] = [];

    counted.forEach((voice, idx) => {
      const cardEl = document.querySelector(`[data-voice-card-id="${voice.id}"]`);
      const lang = LANGUAGE_BY_CODE[voice.languageCode];
      const phrase = pickKeyPhrase(voice.transcript);

      const startRect = cardEl
        ? cardEl.getBoundingClientRect()
        : {
            left: Math.max(16, window.innerWidth * 0.12),
            top: Math.max(120, window.innerHeight * 0.25 + idx * 70),
            width: 240,
            height: 80,
          };

      const startX = Math.min(window.innerWidth - 180, Math.max(16, startRect.left + 20));
      const startY = Math.min(window.innerHeight - 60, Math.max(64, startRect.top + 28));

      const endX = Math.min(
        window.innerWidth - 180,
        Math.max(24, targetRect.left + Math.min(targetRect.width * 0.28, 120))
      );
      const endY = Math.min(
        window.innerHeight - 80,
        Math.max(90, targetRect.top + 110 + (idx % 4) * 36)
      );

      built.push({
        id: `${animationKey}-${voice.id}`,
        text: phrase,
        scriptClass: lang?.scriptClass ?? 'font-script-en',
        startX,
        startY,
        endX,
        endY,
        delayMs: idx * 320,
        durationMs: 1750,
        arcOffset: (idx % 2 === 0 ? -1 : 1) * 48,
      });
    });

    setTokens(built);

    const startTime = performance.now();
    let rafId = 0;

    const easeInOutCubic = (tVal: number) =>
      tVal < 0.5 ? 4 * tVal * tVal * tVal : 1 - Math.pow(-2 * tVal + 2, 3) / 2;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      let anyStillFlying = false;

      built.forEach((tok, idx) => {
        const el = tokenRefs.current[idx];
        if (!el) return;

        const localElapsed = elapsed - tok.delayMs;
        if (localElapsed <= 0) {
          el.style.opacity = '0';
          el.style.transform = `translate3d(${tok.startX}px, ${tok.startY}px, 0) scale(1)`;
          anyStillFlying = true;
          return;
        }

        const progress = Math.min(1, localElapsed / tok.durationMs);
        if (progress < 1) anyStillFlying = true;

        const e = easeInOutCubic(progress);
        const x = tok.startX + (tok.endX - tok.startX) * e;
        const arcY = Math.sin(progress * Math.PI) * tok.arcOffset;
        const y = tok.startY + (tok.endY - tok.startY) * e + arcY;
        const scale = 1.04 - 0.16 * e;

        let opacity = 1;
        if (progress < 0.14) opacity = progress / 0.14;
        else if (progress > 0.82) opacity = Math.max(0, (1 - progress) / 0.18);

        el.style.opacity = String(opacity);
        el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
      });

      if (anyStillFlying) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTokens([]);
      }
    };

    rafId = requestAnimationFrame(tick);

    // Total signature moment finishes around 6 seconds (flying + line-by-line writing)
    const doneTimer = window.setTimeout(() => {
      setTokens([]);
      onCompleteRef.current();
    }, 6000);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(doneTimer);
    };
  }, [active, animationKey, reducedMotion, voices]);

  if (tokens.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none overflow-hidden no-print"
    >
      {tokens.map((tok, idx) => (
        <div
          key={tok.id}
          ref={(el) => {
            tokenRefs.current[idx] = el;
          }}
          style={{
            opacity: 0,
            transform: `translate3d(${tok.startX}px, ${tok.startY}px, 0)`,
            willChange: 'transform, opacity',
          }}
          className={`fixed top-0 left-0 max-w-[260px] px-3.5 py-2 rounded-lg bg-[#FFFEFA] border border-[#1D3A36] text-[#1D3A36] font-bold text-lg leading-snug ${tok.scriptClass}`}
        >
          {tok.text}
        </div>
      ))}
    </div>
  );
}
