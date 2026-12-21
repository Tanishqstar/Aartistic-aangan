import React, { Component, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { RangoliShade } from '../../data/shades';
import { ActiveSection, SceneScrollState } from '../../types/scene';
import { SceneRig } from './SceneRig';

interface ErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<
  { children: React.ReactNode; fallbackShade: RangoliShade },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(err: unknown) {
    console.warn('WebGL Canvas fallback triggered:', err);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-0 flex items-center justify-center bg-[#0D0908]">
          <div
            className="h-[60vh] w-[60vh] rounded-full opacity-35 blur-3xl transition-colors duration-700"
            style={{ background: this.props.fallbackShade.glowHex }}
          />
          <img
            src={this.props.fallbackShade.photo}
            alt={this.props.fallbackShade.name}
            className="absolute max-h-[60vh] rounded-3xl object-cover opacity-55 shadow-2xl"
          />
        </div>
      );
    }
    return this.props.children;
  }
}

interface StudioCanvasProps {
  activeShade: RangoliShade;
  activeSection: ActiveSection;
  scrollRef: React.MutableRefObject<SceneScrollState>;
  studioResetNonce: number;
  isMobile: boolean;
  onSceneReady: () => void;
}

export const StudioCanvas: React.FC<StudioCanvasProps> = ({
  activeShade,
  activeSection,
  scrollRef,
  studioResetNonce,
  isMobile,
  onSceneReady,
}) => {
  const [contextLost, setContextLost] = useState(false);

  // Clean pointer tracking for hero tilt & particle cursor physics
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      scrollRef.current.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      scrollRef.current.pointerY = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [scrollRef]);

  const interactiveStudio = activeSection === 'studio';

  return (
    <CanvasErrorBoundary fallbackShade={activeShade}>
      <div
        className={`fixed inset-0 z-0 bg-[#0D0908] transition-opacity duration-500 ${
          interactiveStudio
            ? 'pointer-events-auto cursor-grab active:cursor-grabbing touch-pan-y'
            : 'pointer-events-none'
        }`}
        aria-label="Interactive 3D Artistic Aangan Rangoli Pouch"
      >
        {contextLost ? (
          <div className="flex h-full w-full items-center justify-center bg-[#0D0908] text-sm text-[#FFD9A0]/70">
            Restoring 3D canvas…
          </div>
        ) : (
          <Canvas
            shadows="percentage"
            dpr={[1, 1.5]}
            resize={{ scroll: false }}
            camera={{ fov: 35, near: 0.1, far: 45, position: [0, 0.0, 5.45] }}
            gl={{
              antialias: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.0,
            }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              canvas.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setContextLost(true);
              });
              canvas.addEventListener('webglcontextrestored', () => {
                setContextLost(false);
              });
            }}
          >
            <SceneRig
              activeShade={activeShade}
              activeSection={activeSection}
              scrollRef={scrollRef}
              studioResetNonce={studioResetNonce}
              isMobile={isMobile}
              onSceneReady={onSceneReady}
            />
          </Canvas>
        )}
      </div>
    </CanvasErrorBoundary>
  );
};
