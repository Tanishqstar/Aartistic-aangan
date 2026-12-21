export type ActiveSection = 'hero' | 'craft' | 'pour' | 'studio' | 'gallery' | 'story';

export interface CalloutScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

/**
 * Shared mutable animation state updated at 60fps by GSAP ScrollTrigger
 * and consumed directly inside R3F `useFrame` loops without triggering React re-renders.
 */
export interface SceneScrollState {
  /** Normalized full-page scroll progress (0..1) */
  globalProgress: number;
  /** Section 1 -> 2 transition (0 = full hero, 1 = exited hero) */
  heroExit: number;
  /** Section 2 Macro Craftsmanship local progress (0..1) */
  craftProgress: number;
  /** Section 2 visibility envelope (0..1) */
  craftActive: number;
  /** Section 3 Pour & Living Mandala local progress (0..1) */
  pourProgress: number;
  /** Section 3 visibility envelope (0..1) */
  pourActive: number;
  /** Section 4 360° Studio visibility envelope (0..1) */
  studioActive: number;
  /** Section 5 Gallery visibility envelope (0..1) */
  galleryActive: number;
  /** Section 6 Footer Story visibility envelope (0..1) */
  storyActive: number;
  /** Incremented every time the active shade changes to trigger particle burst + gentle pouch spin */
  burstNonce: number;
  /** Normalized pointer position (-1..1) */
  pointerX: number;
  pointerY: number;
  /** Projected 2D screen coordinates (px) for the 3 macro callout pins */
  callouts: {
    ziplock: CalloutScreenPoint;
    belly: CalloutScreenPoint;
    gusset: CalloutScreenPoint;
  };
  /** Preloader progress (0..1) driven by real shader/texture readiness + gentle ease */
  assetsReady: boolean;
}

export function createInitialSceneState(): SceneScrollState {
  return {
    globalProgress: 0,
    heroExit: 0,
    craftProgress: 0,
    craftActive: 0,
    pourProgress: 0,
    pourActive: 0,
    studioActive: 0,
    galleryActive: 0,
    storyActive: 0,
    burstNonce: 0,
    pointerX: 0,
    pointerY: 0,
    callouts: {
      ziplock: { x: 0, y: 0, visible: false },
      belly: { x: 0, y: 0, visible: false },
      gusset: { x: 0, y: 0, visible: false },
    },
    assetsReady: false,
  };
}
