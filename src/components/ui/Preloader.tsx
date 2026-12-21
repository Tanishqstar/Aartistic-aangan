import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface PreloaderProps {
  /** Real deterministic loading percentage (0..100) driven by assets + fonts + shader compile */
  progress: number;
  ready: boolean;
  accentHex: string;
  onComplete: () => void;
}

/**
 * Minimal, deterministic SVG lotus/mandala preloader.
 * Tracks real asset preload & `gl.compile` progress (0% -> 100%) and lifts cleanly
 * with a short smooth fade-out once ready (<= 1.2s total).
 */
export const Preloader: React.FC<PreloaderProps> = ({
  progress,
  ready,
  accentHex,
  onComplete,
}) => {
  const [displayProgress, setDisplayProgress] = useState(0);
  const [hidden, setHidden] = useState(false);

  // Smoothly ease visual meter toward real deterministic milestone progress
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setDisplayProgress((prev) => {
        const target = ready ? 100 : Math.min(96, progress);
        if (Math.abs(target - prev) < 0.8) return target;
        return prev + (target - prev) * 0.22;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress, ready]);

  // Quick, crisp curtain lift once ready and display progress reaches 100%
  useEffect(() => {
    if (ready && displayProgress >= 99) {
      const timer = window.setTimeout(() => {
        setHidden(true);
        onComplete();
      }, 240);
      return () => window.clearTimeout(timer);
    }
  }, [ready, displayProgress, onComplete]);

  const ratio = Math.min(1, Math.max(0, displayProgress / 100));
  const rounded = Math.round(displayProgress);
  const petals8 = Array.from({ length: 8 }, (_, i) => i * 45);
  const dots16 = Array.from({ length: 16 }, (_, i) => i * 22.5);

  return (
    <AnimatePresence>
      {!hidden && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0D0908]"
          aria-live="polite"
        >
          <div
            className="pointer-events-none absolute h-[360px] w-[360px] rounded-full opacity-18 blur-[100px] transition-colors duration-500"
            style={{ background: accentHex }}
          />

          <div className="relative h-36 w-36 sm:h-40 sm:w-40">
            <svg viewBox="0 0 200 200" className="h-full w-full overflow-visible">
              <defs>
                <linearGradient id="mandalaGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFF6E5" />
                  <stop offset="55%" stopColor="#FFD9A0" />
                  <stop offset="100%" stopColor={accentHex} />
                </linearGradient>
              </defs>

              <circle
                cx="100"
                cy="100"
                r="86"
                fill="none"
                stroke="rgba(255,217,160,0.14)"
                strokeWidth="0.9"
              />
              <circle
                cx="100"
                cy="100"
                r="86"
                fill="none"
                stroke="url(#mandalaGold)"
                strokeWidth="1.5"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - ratio}
                style={{ transformOrigin: '100px 100px', transform: 'rotate(-90deg)' }}
              />

              {dots16.map((deg, idx) => {
                const rad = (deg * Math.PI) / 180;
                const on = ratio > idx / 18;
                return (
                  <circle
                    key={`d-${deg}`}
                    cx={100 + Math.cos(rad) * 74}
                    cy={100 + Math.sin(rad) * 74}
                    r={on ? 2.1 : 0}
                    fill="#FFD9A0"
                    style={{ transition: 'r 0.2s ease' }}
                  />
                );
              })}

              <g style={{ transformOrigin: '100px 100px', transform: `rotate(${ratio * 18}deg)` }}>
                {petals8.map((deg) => (
                  <path
                    key={`p-${deg}`}
                    d="M100 100 C 86 78, 86 48, 100 32 C 118 46, 118 76, 100 100 Z"
                    transform={`rotate(${deg} 100 100)`}
                    fill="none"
                    stroke="url(#mandalaGold)"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                    pathLength={1}
                    strokeDasharray="1"
                    strokeDashoffset={Math.max(0, 1 - ratio * 1.12)}
                  />
                ))}
              </g>

              <circle cx="100" cy="100" r={ratio * 5.5} fill="#FFD9A0" />
            </svg>
          </div>

          <div className="mt-6 text-center">
            <p className="font-serif text-[22px] font-normal tracking-[-0.015em] text-[#F5F1EA]">
              Artistic Aangan
            </p>
            <p className="type-eyebrow mt-2 text-[#B8AFA3]">
              Loading Studio · {String(rounded).padStart(2, '0')}%
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
