import React, { useEffect, useRef } from 'react';

interface CursorDustProps {
  /** Active pouch shade primary hex */
  colorHex: string;
  /** Lighter sparkle highlight hex for micro-shimmer grains */
  sparkleHex: string;
}

interface DustGrain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
  color: string;
  alpha: number;
  twinklePhase: number;
  twinkleFreq: number;
}

const MAX_GRAINS = 140;
const SPAWN_MIN_DIST = 6; // throttle movement delta so stationary/slow mouse never blobs

/**
 * Lightweight 2D canvas falling rangoli dust overlay.
 * Emits tiny circular shade-matched grains just beneath the native OS cursor,
 * caps particle count at 140, and pauses rAF completely when idle.
 */
export const CursorDust: React.FC<CursorDustProps> = ({ colorHex, sparkleHex }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paletteRef = useRef({ colorHex, sparkleHex });

  // Sync latest shade colors without resetting live falling grains
  useEffect(() => {
    paletteRef.current = { colorHex, sparkleHex };
  }, [colorHex, sparkleHex]);

  useEffect(() => {
    // Only enable on fine pointer (mouse/trackpad) devices
    if (!window.matchMedia('(pointer: fine)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const grains: DustGrain[] = [];
    let rafId = 0;
    let running = false;
    let lastTime = 0;
    let lastSpawnX = -999;
    let lastSpawnY = -999;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.045);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = grains.length - 1; i >= 0; i--) {
        const g = grains[i];
        g.age += dt;
        if (g.age >= g.life) {
          grains.splice(i, 1);
          continue;
        }

        // Gentle falling rangoli powder physics
        g.vy += 125 * dt;
        g.vx *= 0.985;
        g.x += g.vx * dt;
        g.y += g.vy * dt;

        const lifeRatio = 1 - g.age / g.life;
        const twinkle = 0.72 + 0.28 * Math.sin(g.age * g.twinkleFreq + g.twinklePhase);
        const fade = lifeRatio * lifeRatio * g.alpha * twinkle;

        ctx.globalAlpha = fade;
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (grains.length > 0) {
        rafId = requestAnimationFrame(step);
      } else {
        running = false;
        ctx.clearRect(0, 0, width, height);
      }
    };

    const ensureRunning = () => {
      if (!running) {
        running = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const dx = e.clientX - lastSpawnX;
      const dy = e.clientY - lastSpawnY;
      const dist = Math.hypot(dx, dy);
      if (dist < SPAWN_MIN_DIST) return;

      lastSpawnX = e.clientX;
      lastSpawnY = e.clientY;

      // Spawn 2–4 tiny grains right below the cursor tip
      const count = dist > 26 ? 4 : dist > 14 ? 3 : 2;
      const { colorHex: mainCol, sparkleHex: glintCol } = paletteRef.current;

      for (let i = 0; i < count; i++) {
        if (grains.length >= MAX_GRAINS) {
          grains.shift();
        }
        const isSparkle = Math.random() < 0.28;
        grains.push({
          x: e.clientX + (Math.random() - 0.5) * 9,
          y: e.clientY + 6 + Math.random() * 5,
          vx: (Math.random() - 0.5) * 32 + dx * 0.22,
          vy: 14 + Math.random() * 24,
          r: isSparkle ? 0.95 + Math.random() * 0.75 : 1.15 + Math.random() * 1.25,
          age: 0,
          life: 0.72 + Math.random() * 0.38, // ~0.72s–1.1s smooth fall & fade
          color: isSparkle ? glintCol : mainCol,
          alpha: isSparkle ? 0.92 : 0.78,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleFreq: 10 + Math.random() * 8,
        });
      }

      ensureRunning();
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70] h-full w-full"
    />
  );
};
