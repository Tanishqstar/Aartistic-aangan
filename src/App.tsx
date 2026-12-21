import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import {
  DEFAULT_SHADE_ID,
  HERO_SHADES,
  getShadeById,
} from './data/shades';
import { ActiveSection, createInitialSceneState } from './types/scene';
import { StudioCanvas } from './components/three/StudioCanvas';
import { Preloader } from './components/ui/Preloader';
import { CursorDust } from './components/ui/CursorDust';
import { FloatingHeader } from './components/ui/FloatingHeader';
import { MacroCraftOverlay } from './components/sections/MacroCraftOverlay';
import { ShadeStudio } from './components/sections/ShadeStudio';
import { FlatlayGallery } from './components/sections/FlatlayGallery';
import { FooterStory } from './components/sections/FooterStory';

gsap.registerPlugin(ScrollTrigger);

const CRITICAL_PRELOAD_ASSETS = [
  '/assets/brand/lotus-mark-dark.png',
  '/assets/brand/lotus-mark-gold.png',
  '/assets/brand/logo-full-cream.png',
  '/assets/pouches/thumbs/IMG_0833.jpg',
];

export function App() {
  const [activeShadeId, setActiveShadeId] = useState(DEFAULT_SHADE_ID);
  const [activeSection, setActiveSection] = useState<ActiveSection>('hero');
  const [sceneReady, setSceneReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState(12);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [paletteIds, setPaletteIds] = useState<string[]>(['magenta', 'blue', 'orange', 'yellow']);
  const [studioResetNonce, setStudioResetNonce] = useState(0);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const scrollRef = useRef(createInitialSceneState());
  const lenisRef = useRef<Lenis | null>(null);
  const activeSectionRef = useRef<ActiveSection>('hero');
  const assetsDoneRef = useRef(false);
  const fontsDoneRef = useRef(false);
  const sceneDoneRef = useRef(false);

  const activeShade = useMemo(() => getShadeById(activeShadeId), [activeShadeId]);

  const recomputeLoadProgress = useCallback(() => {
    const p =
      (assetsDoneRef.current ? 35 : 0) +
      (fontsDoneRef.current ? 25 : 0) +
      (sceneDoneRef.current ? 40 : 0);
    setLoadProgress((prev) => Math.max(prev, p));
  }, []);

  const assetsReady =
    loadProgress >= 100 || (sceneReady && assetsDoneRef.current && fontsDoneRef.current);

  useEffect(() => {
    let alive = true;
    let loaded = 0;

    const bumpAssets = () => {
      if (!alive) return;
      loaded += 1;
      if (loaded >= CRITICAL_PRELOAD_ASSETS.length) {
        assetsDoneRef.current = true;
      }
      const assetFrac = (loaded / CRITICAL_PRELOAD_ASSETS.length) * 35;
      const total =
        assetFrac + (fontsDoneRef.current ? 25 : 0) + (sceneDoneRef.current ? 40 : 0);
      setLoadProgress((prev) => Math.max(prev, Math.round(total)));
    };

    CRITICAL_PRELOAD_ASSETS.forEach((src) => {
      const img = new Image();
      img.onload = bumpAssets;
      img.onerror = bumpAssets;
      img.src = src;
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!alive) return;
        fontsDoneRef.current = true;
        recomputeLoadProgress();
      });
    } else {
      fontsDoneRef.current = true;
      recomputeLoadProgress();
    }

    const cap = window.setTimeout(() => {
      if (!alive) return;
      assetsDoneRef.current = true;
      fontsDoneRef.current = true;
      sceneDoneRef.current = true;
      setSceneReady(true);
      setLoadProgress(100);
    }, 1500);

    return () => {
      alive = false;
      window.clearTimeout(cap);
    };
  }, [recomputeLoadProgress]);

  const handleSceneReady = useCallback(() => {
    scrollRef.current.assetsReady = true;
    sceneDoneRef.current = true;
    setSceneReady(true);
    recomputeLoadProgress();
  }, [recomputeLoadProgress]);

  const setSectionSafe = useCallback((next: ActiveSection) => {
    if (activeSectionRef.current !== next) {
      activeSectionRef.current = next;
      setActiveSection(next);
    }
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent-shade', activeShade.hex);
    document.documentElement.style.setProperty('--accent-rim', activeShade.rimHex);
  }, [activeShade]);

  const selectShade = useCallback((shadeId: string) => {
    setActiveShadeId((prev) => {
      if (prev !== shadeId) {
        scrollRef.current.burstNonce += 1;
      }
      return shadeId;
    });
  }, []);

  const togglePaletteShade = useCallback((shadeId: string) => {
    setPaletteIds((prev) => {
      if (prev.includes(shadeId)) return prev.filter((id) => id !== shadeId);
      if (prev.length >= 6) return prev;
      return [...prev, shadeId];
    });
  }, []);

  const clearPalette = useCallback(() => setPaletteIds([]), []);

  const scrollToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { duration: 1.15 });
    } else {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const handleInspectIn3D = useCallback(
    (shadeId: string) => {
      selectShade(shadeId);
      scrollToSection('studio');
    },
    [selectShade, scrollToSection]
  );

  const handleSelectAndTop = useCallback(
    (shadeId: string) => {
      selectShade(shadeId);
      scrollToSection('hero');
    },
    [selectShade, scrollToSection]
  );

  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      touchMultiplier: 1.35,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const tickerFn = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: '#hero',
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          scrollRef.current.heroExit = self.progress;
          if (self.isActive && self.progress < 0.7) setSectionSafe('hero');
        },
      });

      ScrollTrigger.create({
        trigger: '#craft',
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          scrollRef.current.craftProgress = gsap.utils.clamp(0, 1, (p - 0.14) / 0.72);
          const env =
            p < 0.16
              ? gsap.utils.clamp(0, 1, p / 0.16)
              : p > 0.84
                ? gsap.utils.clamp(0, 1, (1 - p) / 0.16)
                : 1;
          scrollRef.current.craftActive = env;
          if (env > 0.55) setSectionSafe('craft');
        },
      });

      ScrollTrigger.create({
        trigger: '#pour',
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          scrollRef.current.pourProgress = gsap.utils.clamp(0, 1, (p - 0.18) / 0.64);
          const env =
            p < 0.2
              ? gsap.utils.clamp(0, 1, p / 0.2)
              : p > 0.84
                ? gsap.utils.clamp(0, 1, (1 - p) / 0.16)
                : 1;
          scrollRef.current.pourActive = env;
          // Do not steal activeSection once Studio has entered the viewport
          if (env > 0.55 && scrollRef.current.studioActive < 0.2) {
            setSectionSafe('pour');
          }
        },
      });

      ScrollTrigger.create({
        trigger: '#studio',
        start: 'top 65%',
        end: 'bottom 35%',
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          const env =
            p < 0.18
              ? gsap.utils.clamp(0, 1, p / 0.18)
              : p > 0.82
                ? gsap.utils.clamp(0, 1, (1 - p) / 0.18)
                : 1;
          scrollRef.current.studioActive = env;
          if (env > 0.25 && self.isActive) {
            setSectionSafe('studio');
          }
        },
        onEnter: () => setSectionSafe('studio'),
        onEnterBack: () => setSectionSafe('studio'),
      });

      ScrollTrigger.create({
        trigger: '#gallery',
        start: 'top 45%',
        end: 'bottom 25%',
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          scrollRef.current.galleryActive =
            p < 0.15 ? p / 0.15 : p > 0.88 ? (1 - p) / 0.12 : 1;
        },
        onEnter: () => setSectionSafe('gallery'),
        onEnterBack: () => setSectionSafe('gallery'),
      });

      ScrollTrigger.create({
        trigger: '#story',
        start: 'top 80%',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          scrollRef.current.storyActive = self.progress;
        },
        onEnter: () => setSectionSafe('story'),
        onEnterBack: () => setSectionSafe('story'),
      });

      ScrollTrigger.create({
        start: 0,
        end: 'max',
        scrub: true,
        onUpdate: (self) => {
          scrollRef.current.globalProgress = self.progress;
        },
      });
    });

    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 220);

    return () => {
      window.clearTimeout(refreshId);
      ctx.revert();
      gsap.ticker.remove(tickerFn);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [setSectionSafe]);

  return (
    <div className="relative min-h-screen w-full bg-[#0D0908] text-[#F5F1EA]">
      <div className="grain-overlay" />

      <Preloader
        progress={loadProgress}
        ready={assetsReady}
        accentHex={activeShade.hex}
        onComplete={() => setPreloaderDone(true)}
      />

      {/* Native OS cursor preserved; lightweight falling rangoli dust synced to active shade */}
      <CursorDust colorHex={activeShade.hex} sparkleHex={activeShade.sparkleHex} />

      <StudioCanvas
        activeShade={activeShade}
        activeSection={activeSection}
        scrollRef={scrollRef}
        studioResetNonce={studioResetNonce}
        isMobile={isMobile}
        onSceneReady={handleSceneReady}
      />

      <FloatingHeader
        activeShadeHex={activeShade.hex}
        activeSection={activeSection}
        onNavigate={scrollToSection}
      />

      <main className="relative z-10 w-full">
        {/* ================================================================
            SECTION 1: HERO (Uncluttered luxury header with generous breathing room)
           ================================================================ */}
        <section
          id="hero"
          className="relative flex min-h-screen w-full flex-col items-center justify-between px-5 pb-5 pt-[72px] sm:px-9 sm:pb-6 sm:pt-[74px]"
          aria-label="Artistic Aangan Hero Showcase"
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[58vh] opacity-[0.09] blur-[120px] transition-colors duration-700"
            style={{
              background: `radial-gradient(ellipse at 50% 42%, ${activeShade.glowHex}, transparent 70%)`,
            }}
          />

          {/* Clean, uncluttered Newsreader title — zero pill badge */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={preloaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none flex flex-col items-center text-center"
          >
            <h1 className="type-hero select-none">Artistic Aangan</h1>
            <p className="mt-2 font-sans text-[15px] font-normal tracking-[0.02em] text-[#DDD6CC] sm:text-[16px]">
              Tradition in Every Grain
            </p>
          </motion.div>

          {/* Dedicated clear center window for the 3D pouch */}
          <div className="pointer-events-none min-h-[280px] flex-1 sm:min-h-[360px]" />

          {/* Understated bottom shade selector */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={preloaderDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="flex w-full max-w-2xl flex-col items-center gap-2.5"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeShade.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-2 text-center"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: activeShade.hex }}
                />
                <span className="text-[15px] font-medium text-[#F5F1EA]">
                  {activeShade.name}
                </span>
                <span className="text-[12px] text-[#B8AFA3]">
                  · {activeShade.packWeight}
                </span>
              </motion.div>
            </AnimatePresence>

            <div className="surface-bar flex max-w-full items-center gap-2 overflow-x-auto rounded-full px-3 py-2 no-scrollbar sm:gap-2.5 sm:px-4">
              {HERO_SHADES.map((shade) => {
                const isActive = shade.id === activeShade.id;
                return (
                  <button
                    key={shade.id}
                    onClick={() => selectShade(shade.id)}
                    aria-label={`Select ${shade.name} shade`}
                    title={shade.name}
                    className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-200 ${isActive ? 'scale-105' : 'opacity-80 hover:scale-105 hover:opacity-100'
                      }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="heroSwatchRing"
                        className="absolute inset-0 rounded-full border border-[#F5F1EA]"
                        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      />
                    )}
                    <span
                      className="h-5 w-5 rounded-full"
                      style={{
                        background: `radial-gradient(circle at 32% 28%, ${shade.sparkleHex}, ${shade.hex} 60%, ${shade.deepHex})`,
                      }}
                    />
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => scrollToSection('craft')}
              className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#B8AFA3] transition-colors hover:text-[#F5F1EA]"
            >
              Scroll to Inspect
              <ChevronDown size={13} />
            </button>
          </motion.div>
        </section>

        {/* SECTION 2: MACRO DETAIL & CRAFTSMANSHIP */}
        <MacroCraftOverlay scrollRef={scrollRef} activeShade={activeShade} />

        {/* SECTION 3: THE POUR & LIVING MANDALA (Lower-left safe column below tilted pouch) */}
        <section
          id="pour"
          className="pointer-events-none relative z-10 min-h-[240vh] w-full"
          aria-label="The Pour and Living Geometric Mandala"
        >
          <div className="sticky top-0 flex h-screen w-full items-end px-5 pb-12 pt-24 sm:px-10 sm:pb-16 lg:px-14">
            {/* Soft dark radial scrim ensuring crisp contrast without colliding with tilted pouch */}
            <div
              className="pointer-events-none absolute bottom-0 left-0 -z-10 h-[62vh] w-full max-w-[540px]"
              style={{
                background:
                  'radial-gradient(ellipse at 18% 76%, rgba(13, 9, 8, 0.90) 0%, rgba(13, 9, 8, 0.62) 48%, rgba(13, 9, 8, 0) 80%)',
              }}
            />

            <div className="max-w-[360px]">
              <p className="type-eyebrow">Flow &amp; Radiance</p>
              <h2 className="type-h2 mt-3">
                Watch every grain bloom into mandala.
              </h2>
              <p className="type-body mt-4">
                Finely sifted crystalline quartz glides steadily from the spout, building crisp symmetry ring by ring in {activeShade.name}.
              </p>

              <div className="pointer-events-auto mt-6 inline-flex items-center gap-2 border-t border-[#F5F1EA]/[0.14] pt-4">
                {activeShade.mandalaPalette.map((hex, i) => (
                  <span
                    key={`${hex}-${i}`}
                    className="h-3 w-3 rounded-full ring-1 ring-white/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <span className="ml-1.5 text-[12px] text-[#DDD6CC]">
                  {activeShade.labelText} harmony
                </span>
              </div>

              <p className="mt-4 text-[11px] uppercase tracking-[0.14em] text-[#B8AFA3]">
                Scroll down for 360° Studio ↓
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 4: INTERACTIVE 360° SHADE STUDIO & FESTIVE COMBO BUILDER */}
        <ShadeStudio
          activeShade={activeShade}
          onSelectShade={selectShade}
          paletteIds={paletteIds}
          onTogglePaletteShade={togglePaletteShade}
          onClearPalette={clearPalette}
          onResetCamera={() => setStudioResetNonce((n) => n + 1)}
          onInquirePalette={() => scrollToSection('story')}
        />

        {/* SECTION 5: REAL-WORLD FESTIVE FLATLAY GALLERY */}
        <FlatlayGallery
          activeShadeHex={activeShade.hex}
          onInspectIn3D={handleInspectIn3D}
        />

        {/* SECTION 6: BRAND STORY & FOOTER */}
        <FooterStory
          activeShade={activeShade}
          paletteIds={paletteIds}
          onSelectShadeAndTop={handleSelectAndTop}
        />
      </main>
    </div>
  );
}

export default App;
