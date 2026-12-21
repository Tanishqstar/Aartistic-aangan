import React, { useEffect, useRef } from 'react';
import { SceneScrollState } from '../../types/scene';
import { RangoliShade } from '../../data/shades';

interface MacroCraftOverlayProps {
  scrollRef: React.MutableRefObject<SceneScrollState>;
  activeShade: RangoliShade;
}

/**
 * Section 2 — Macro Detail & Craftsmanship.
 * Projects 3 exact 3D pouch anchors (zip-lock, powder belly, stand-up gusset)
 * directly to clean frosted callout cards at 60fps.
 */
export const MacroCraftOverlay: React.FC<MacroCraftOverlayProps> = ({
  scrollRef,
  activeShade,
}) => {
  const pinZipRef = useRef<HTMLDivElement>(null);
  const pinBellyRef = useRef<HTMLDivElement>(null);
  const pinGussetRef = useRef<HTMLDivElement>(null);
  const stepLabelRef = useRef<HTMLSpanElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const isDesktop = () => window.innerWidth >= 768;

    const placePin = (
      el: HTMLDivElement | null,
      pt: { x: number; y: number; visible: boolean },
      side: 'left' | 'right'
    ) => {
      if (!el) return;
      if (!pt.visible) {
        el.style.opacity = '0';
        el.style.transform = 'translate3d(-9999px, -9999px, 0) scale(0.95)';
        return;
      }
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (isDesktop()) {
        const clampedX = Math.max(
          28,
          Math.min(w - 328, side === 'right' ? pt.x + 28 : pt.x - 310)
        );
        const clampedY = Math.max(96, Math.min(h - 190, pt.y - 46));
        el.style.opacity = '1';
        el.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0) scale(1)`;
      } else {
        el.style.opacity = '1';
        el.style.transform = `translate3d(16px, ${h - 208}px, 0) scale(1)`;
      }
    };

    const tick = () => {
      const st = scrollRef.current;
      placePin(pinZipRef.current, st.callouts.ziplock, 'right');
      placePin(pinBellyRef.current, st.callouts.belly, 'left');
      placePin(pinGussetRef.current, st.callouts.gusset, 'right');

      if (stepLabelRef.current) {
        const idx = st.craftProgress < 0.34 ? '01' : st.craftProgress < 0.68 ? '02' : '03';
        stepLabelRef.current.textContent = `${idx} / 03`;
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleY(${Math.max(
          0.05,
          Math.min(1, st.craftProgress)
        )})`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scrollRef]);

  const cardClass =
    'pointer-events-none fixed left-0 top-0 z-20 w-[calc(100vw-32px)] max-w-[300px] rounded-2xl border border-white/10 bg-[#120F0D]/80 p-5 backdrop-blur-md transition-opacity duration-300';

  return (
    <section
      id="craft"
      className="relative z-10 min-h-[300vh] w-full"
      aria-label="Macro Detail and Craftsmanship"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* Clean upright editorial heading */}
        <div className="pointer-events-none absolute left-6 top-24 max-w-md sm:left-12 sm:top-28">
          <p className="type-eyebrow">Engineered Packaging</p>
          <h2 className="type-h2 mt-3">
            Crafted down to
            <span className="block">the last crystal.</span>
          </h2>
        </div>

        {/* Minimal vertical step rail */}
        <div className="pointer-events-none absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col items-center gap-3 sm:right-10 sm:flex">
          <span ref={stepLabelRef} className="type-eyebrow text-[#DDD6CC]">
            01 / 03
          </span>
          <div className="relative h-24 w-px overflow-hidden bg-white/15">
            <div
              ref={progressBarRef}
              className="h-full w-full origin-top transition-colors duration-500"
              style={{ backgroundColor: activeShade.rimHex }}
            />
          </div>
        </div>

        {/* Callout Card 1 — Top Zip-Lock Track */}
        <div ref={pinZipRef} className={cardClass} style={{ opacity: 0 }}>
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: activeShade.rimHex }}
            />
            <span className="type-eyebrow">Top Zip-Lock Track</span>
          </div>
          <h3 className="mt-2.5 font-serif text-[18px] font-medium leading-snug text-[#F5F1EA]">
            Airtight Fresh-Lock Seal
          </h3>
          <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#DDD6CC]">
            Dual embossed ribs and clean tear notches lock out humidity so every pigment stays dry and clump-free.
          </p>
        </div>

        {/* Callout Card 2 — Powder Belly */}
        <div ref={pinBellyRef} className={cardClass} style={{ opacity: 0 }}>
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: activeShade.rimHex }}
            />
            <span className="type-eyebrow">Powder Belly</span>
          </div>
          <h3 className="mt-2.5 font-serif text-[18px] font-medium leading-snug text-[#F5F1EA]">
            Ultra-Fine Crystalline Grain
          </h3>
          <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#DDD6CC]">
            Precision-sifted quartz sparkle flows smoothly through fingertips for crisp mandala lines and even fills.
          </p>
        </div>

        {/* Callout Card 3 — 250g Stand-Up Gusset */}
        <div ref={pinGussetRef} className={cardClass} style={{ opacity: 0 }}>
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: activeShade.rimHex }}
            />
            <span className="type-eyebrow">250g Stand-Up Gusset</span>
          </div>
          <h3 className="mt-2.5 font-serif text-[18px] font-medium leading-snug text-[#F5F1EA]">
            Zero-Mess Stand-Up Design
          </h3>
          <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#DDD6CC]">
            Frosted heat-sealed flanges with a rounded D-gusset base that stands upright—easy to hold, pour, and store.
          </p>
        </div>
      </div>
    </section>
  );
};
