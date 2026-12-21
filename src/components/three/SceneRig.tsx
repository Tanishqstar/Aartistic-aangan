import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { HERO_SHADES, RangoliShade } from '../../data/shades';
import { ActiveSection, SceneScrollState } from '../../types/scene';
import { getPouchAnchorPoints } from '../../three/pouchGeometry';
import { RangoliPouch } from './Pouch3D';
import { RangoliParticles } from './RangoliParticles';
import { MandalaPour } from './MandalaPour';

// Soft obsidian-to-shade radial studio aura backdrop shader (band-free luxury glow)
const AURA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uGold;
  uniform float uStrength;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - vec2(0.5);
    float d = length(p * vec2(1.0, 1.15));
    // Restrained, luxurious dark vignette tint (~55% quieter than previous halo)
    float core = exp(-d * d * 9.5);
    float halo = exp(-d * d * 3.4);
    float goldD = length(p - vec2(0.16, 0.22));
    vec3 col = uColor * (core * 0.17 + halo * 0.065) + uGold * exp(-goldD * 3.1) * 0.055;
    float alpha = clamp((core * 0.46 + halo * 0.20) * uStrength, 0.0, 0.72);
    gl_FragColor = vec4(clamp(col, 0.0, 1.2), alpha);
  }
`;

interface SiblingConfig {
  shade: RangoliShade;
  basePos: [number, number, number];
  baseRot: [number, number, number];
  scale: number;
  distanceFade: number;
  orbitOffset: number;
}

interface SceneRigProps {
  activeShade: RangoliShade;
  activeSection: ActiveSection;
  scrollRef: React.MutableRefObject<SceneScrollState>;
  studioResetNonce: number;
  isMobile: boolean;
  onSceneReady: () => void;
}

export const SceneRig: React.FC<SceneRigProps> = ({
  activeShade,
  activeSection,
  scrollRef,
  studioResetNonce,
  isMobile,
  onSceneReady,
}) => {
  const { camera, gl, scene, size } = useThree();
  const heroGroupRef = useRef<THREE.Group>(null);
  const siblingsGroupRef = useRef<THREE.Group>(null);
  const fillLightRef = useRef<THREE.PointLight>(null);

  // Direct pointer-drag 360° pouch rotation state for Interactive Studio
  const studioDragRef = useRef({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
    targetRotX: 0,
    targetRotY: -0.18,
    velX: 0,
    velY: 0,
  });

  const anchors = useMemo(() => getPouchAnchorPoints(), []);
  const spoutPosRef = useRef(new THREE.Vector3(-0.72, 0.35, 0.15));
  const spinVelocityRef = useRef(0);
  const lastBurstRef = useRef(0);
  const prevStudioActive = useRef(false);

  // Smooth working vectors to avoid allocations inside useFrame
  const tmpCamPos = useRef(new THREE.Vector3(0, 0.1, 6.0));
  const tmpLookAt = useRef(new THREE.Vector3(0, 0.05, 0));
  const currentLookAt = useRef(new THREE.Vector3(0, 0.05, 0));
  const tmpProj = useRef(new THREE.Vector3());
  const targetRimColor = useMemo(() => new THREE.Color(activeShade.rimHex), [activeShade.rimHex]);
  const targetGlowColor = useMemo(() => new THREE.Color(activeShade.glowHex), [activeShade.glowHex]);

  const auraMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: AURA_VERT,
        fragmentShader: AURA_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(activeShade.glowHex) },
          uGold: { value: new THREE.Color('#FFD9A0') },
          uStrength: { value: 1.0 },
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Pick 5 flanking sibling pouches in complementary shades (excluding the active shade)
  const siblingConfigs = useMemo<SiblingConfig[]>(() => {
    const others = HERO_SHADES.filter((s) => s.id !== activeShade.id);
    const chosen = [others[0], others[1], others[2], others[3], others[4]].filter(Boolean);
    const arc: Array<{
      pos: [number, number, number];
      rot: [number, number, number];
      scale: number;
      fade: number;
    }> = [
        // Balanced further back & outward to cleanly frame the closer bold hero pouch
        { pos: [-3.25, 0.05, -4.15], rot: [0.05, 0.42, 0.1], scale: 0.58, fade: 0.62 },
        { pos: [-1.96, 0.72, -5.05], rot: [-0.04, 0.26, -0.07], scale: 0.50, fade: 0.48 },
        { pos: [0.0, 1.04, -5.65], rot: [0.04, 0.0, 0.03], scale: 0.45, fade: 0.38 },
        { pos: [1.98, 0.68, -4.95], rot: [-0.04, -0.28, 0.08], scale: 0.50, fade: 0.48 },
        { pos: [3.28, 0.02, -4.05], rot: [0.06, -0.44, -0.1], scale: 0.58, fade: 0.62 },
      ];
    return chosen.map((shade, idx) => ({
      shade,
      basePos: arc[idx].pos,
      baseRot: arc[idx].rot,
      scale: arc[idx].scale,
      distanceFade: arc[idx].fade,
      orbitOffset: idx * 1.25,
    }));
  }, [activeShade.id]);

  // Pre-compile all Three.js shaders deterministically before lifting preloader curtain
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        gl.compile(scene, camera);
      } catch {
        // graceful no-op if software driver skips precompile
      }
      onSceneReady();
    });
    return () => {
      cancelAnimationFrame(id);
      auraMat.dispose();
    };
  }, [gl, scene, camera, onSceneReady, auraMat]);

  // Reset pouch drag rotation cleanly when requested in 360° Studio
  useEffect(() => {
    const d = studioDragRef.current;
    d.targetRotX = 0;
    d.targetRotY = -0.18;
    d.velX = 0;
    d.velY = 0;
  }, [studioResetNonce]);

  // Bulletproof window-level pointer-drag 360° rotation while Studio is active
  // (ignores Shade Atelier card, header, buttons, gallery, and footer so clicks & scroll stay crisp)
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const inStudio =
        scrollRef.current.studioActive > 0.25 &&
        scrollRef.current.galleryActive < 0.2;
      if (!inStudio) return;

      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[data-studio-card], header, button, a, input, select, textarea, #gallery, #story'
        )
      ) {
        return;
      }

      const d = studioDragRef.current;
      d.active = true;
      d.pointerId = e.pointerId;
      d.lastX = e.clientX;
      d.lastY = e.clientY;
      d.velX = 0;
      d.velY = 0;
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';
    };

    const onMove = (e: PointerEvent) => {
      const d = studioDragRef.current;
      if (!d.active || e.pointerId !== d.pointerId) return;
      const dx = e.clientX - d.lastX;
      const dy = e.clientY - d.lastY;
      d.lastX = e.clientX;
      d.lastY = e.clientY;
      const ry = dx * 0.011;
      const rx = dy * 0.0075;
      d.targetRotY += ry;
      d.targetRotX = THREE.MathUtils.clamp(d.targetRotX + rx, -Math.PI * 0.44, Math.PI * 0.44);
      d.velY = ry;
      d.velX = rx;
    };

    const onUp = (e: PointerEvent) => {
      const d = studioDragRef.current;
      if (!d.active || e.pointerId !== d.pointerId) return;
      d.active = false;
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };

    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [scrollRef]);

  // Project a pouch-local anchor point into 2D screen pixels for glassmorphic macro callout pins
  const projectAnchor = (
    hero: THREE.Group,
    localVec: THREE.Vector3,
    target: { x: number; y: number; visible: boolean },
    show: boolean
  ) => {
    if (!show) {
      target.visible = false;
      return;
    }
    tmpProj.current.copy(localVec);
    hero.localToWorld(tmpProj.current);
    tmpProj.current.project(camera);
    const inFront = tmpProj.current.z < 1 && tmpProj.current.z > -1;
    target.x = (tmpProj.current.x * 0.5 + 0.5) * size.width;
    target.y = (-tmpProj.current.y * 0.5 + 0.5) * size.height;
    target.visible = inFront;
  };

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const st = scrollRef.current;

    // Trigger celebratory spin nudge when user clicks a new shade dot
    if (st.burstNonce !== lastBurstRef.current) {
      lastBurstRef.current = st.burstNonce;
      spinVelocityRef.current = 4.6;
    }
    spinVelocityRef.current *= Math.exp(-dt * 3.8);

    // Lerp studio ambient aura & colored fill light toward active shade
    const cLerp = Math.min(1, dt * 3.5);
    auraMat.uniforms.uColor.value.lerp(targetGlowColor, cLerp);
    const auraVisibility = THREE.MathUtils.clamp(
      1.0 - st.galleryActive * 0.72 + st.studioActive * 0.25,
      0.22,
      1.0
    );
    auraMat.uniforms.uStrength.value +=
      (auraVisibility - auraMat.uniforms.uStrength.value) * Math.min(1, dt * 4);

    if (fillLightRef.current) {
      fillLightRef.current.color.lerp(targetRimColor, cLerp);
      fillLightRef.current.intensity = 1.9 + st.pourActive * 0.7;
    }

    const hero = heroGroupRef.current;
    if (!hero) return;

    const isStudioControlActive =
      (activeSection === 'studio' || st.studioActive > 0.25) && st.galleryActive < 0.2;
    // Framed boldly (~55% viewport height) with generous breathing room below hero subtitle
    const baseHeroScale = isMobile ? 0.62 : 0.66;

    // Sync drag starting orientation smoothly on Studio entry
    if (isStudioControlActive && !prevStudioActive.current) {
      prevStudioActive.current = true;
      const d = studioDragRef.current;
      d.targetRotX = hero.rotation.x;
      d.targetRotY = hero.rotation.y;
      d.velX = 0;
      d.velY = 0;
    } else if (!isStudioControlActive && prevStudioActive.current) {
      prevStudioActive.current = false;
      studioDragRef.current.active = false;
    }

    // --------------------------------------------------------------
    // 1. HERO POSE (Section 1)
    // --------------------------------------------------------------
    // Hero camera framed cleanly so subtitle clears top edge on 1280×800 and 1440×900
    const bob = Math.sin(t * 1.15) * 0.05;
    let hx = 0;
    let hy = bob + (isMobile ? -0.02 : -0.18);
    let hz = 0;
    let hrx = st.pointerY * 0.13;
    let hry = st.pointerX * 0.28 + Math.sin(t * 0.42) * 0.065;
    let hrz = -st.pointerX * 0.035 + Math.cos(t * 0.65) * 0.014;
    let hScale = baseHeroScale;

    let camX = st.pointerX * 0.16;
    let camY = 0.0 + st.pointerY * 0.08;
    let camZ = isMobile ? 6.25 : 5.45;
    let lookX = 0;
    let lookY = isMobile ? 0.0 : 0.0;
    let lookZ = 0;

    // --------------------------------------------------------------
    // 2. MACRO CRAFTSMANSHIP CAMERA INSPECTION (Section 2)
    // --------------------------------------------------------------
    if (st.craftActive > 0.001) {
      const e = st.craftActive;
      const cp = st.craftProgress;
      // Gentle slow inspection rotation of pouch
      const macroRotY = THREE.MathUtils.lerp(-0.22, 0.34, cp) + Math.sin(t * 0.5) * 0.04;
      const macroPosY = THREE.MathUtils.lerp(0.0, 0.06, cp);

      let targetCamX = 0.85;
      let targetCamY = 1.28;
      let targetCamZ = isMobile ? 3.9 : 2.95;
      let targetLookX = 0.12;
      let targetLookY = 0.88;
      let targetLookZ = 0.1;

      if (cp < 0.34) {
        // Station 1: Top Zip-Lock Track & Tear Notches
        const k = cp / 0.34;
        targetCamX = THREE.MathUtils.lerp(0.75, -0.55, k);
        targetCamY = THREE.MathUtils.lerp(1.36, 1.18, k);
        targetCamZ = isMobile ? 4.0 : 2.9;
        targetLookY = THREE.MathUtils.lerp(0.92, 0.84, k);
      } else if (cp < 0.68) {
        // Station 2: Crystalline Powder Belly & Curved Label
        const k = (cp - 0.34) / 0.34;
        targetCamX = THREE.MathUtils.lerp(-0.95, 0.72, k);
        targetCamY = THREE.MathUtils.lerp(0.02, -0.45, k);
        targetCamZ = isMobile ? 3.8 : 2.85;
        targetLookX = THREE.MathUtils.lerp(-0.08, 0.02, k);
        targetLookY = THREE.MathUtils.lerp(-0.25, -0.58, k);
      } else {
        // Station 3: 250g Stand-Up Rounded Bottom Gusset
        const k = (cp - 0.68) / 0.32;
        targetCamX = THREE.MathUtils.lerp(0.92, -0.35, k);
        targetCamY = THREE.MathUtils.lerp(-0.95, -0.68, k);
        targetCamZ = isMobile ? 4.1 : 3.05;
        targetLookX = 0.0;
        targetLookY = THREE.MathUtils.lerp(-0.98, -0.78, k);
      }

      hx = THREE.MathUtils.lerp(hx, isMobile ? 0 : 0.18, e);
      hy = THREE.MathUtils.lerp(hy, macroPosY + Math.sin(t * 1.1) * 0.03, e);
      hrx = THREE.MathUtils.lerp(hrx, 0.06, e);
      hry = THREE.MathUtils.lerp(hry, macroRotY, e);
      hrz = THREE.MathUtils.lerp(hrz, 0.0, e);

      camX = THREE.MathUtils.lerp(camX, targetCamX, e);
      camY = THREE.MathUtils.lerp(camY, targetCamY, e);
      camZ = THREE.MathUtils.lerp(camZ, targetCamZ, e);
      lookX = THREE.MathUtils.lerp(lookX, targetLookX, e);
      lookY = THREE.MathUtils.lerp(lookY, targetLookY, e);
      lookZ = THREE.MathUtils.lerp(lookZ, targetLookZ, e);
    }

    // --------------------------------------------------------------
    // 3. THE POUR & LIVING MANDALA (Section 3)
    // --------------------------------------------------------------
    if (st.pourActive > 0.001) {
      const e = st.pourActive;
      const tiltEase = THREE.MathUtils.smoothstep(st.pourProgress, 0.0, 0.25);
      const px = isMobile ? -0.75 : -1.45;
      const py = isMobile ? 1.15 : 0.92;
      hx = THREE.MathUtils.lerp(hx, px, e);
      hy = THREE.MathUtils.lerp(hy, py + Math.sin(t * 1.4) * 0.04, e);
      hz = THREE.MathUtils.lerp(hz, 0.15, e);
      // Dramatic 45° pouring tilt toward the Mandala center
      hrx = THREE.MathUtils.lerp(hrx, 0.12 * tiltEase, e);
      hry = THREE.MathUtils.lerp(hry, 0.28 * tiltEase, e);
      hrz = THREE.MathUtils.lerp(hrz, -Math.PI * 0.28 * tiltEase, e);
      hScale = THREE.MathUtils.lerp(hScale, isMobile ? 0.62 : 0.82, e);

      camX = THREE.MathUtils.lerp(camX, 0.08, e);
      camY = THREE.MathUtils.lerp(camY, isMobile ? 1.95 : 1.45, e);
      camZ = THREE.MathUtils.lerp(camZ, isMobile ? 9.8 : 7.85, e);
      lookX = THREE.MathUtils.lerp(lookX, 0.12, e);
      lookY = THREE.MathUtils.lerp(lookY, -0.68, e);
      lookZ = THREE.MathUtils.lerp(lookZ, 0.1, e);
    }

    // --------------------------------------------------------------
    // 4. INTERACTIVE 360° SHADE STUDIO (Section 4)
    //    Camera stays centered (camX = 0) while pouch shifts right to clear Shade Atelier card.
    // --------------------------------------------------------------
    if (st.studioActive > 0.001) {
      const e = st.studioActive;
      const sx = isMobile ? 0 : 0.98;
      const sy = isMobile ? 0.55 : -0.02;
      hx = THREE.MathUtils.lerp(hx, sx, e);
      hy = THREE.MathUtils.lerp(hy, sy + Math.sin(t * 1.0) * 0.04, e);
      hz = THREE.MathUtils.lerp(hz, 0.0, e);
      hScale = THREE.MathUtils.lerp(hScale, isMobile ? 0.72 : 0.94, e);

      if (!isStudioControlActive) {
        hrx = THREE.MathUtils.lerp(hrx, 0.0, e);
        hry = THREE.MathUtils.lerp(hry, -0.18 + spinVelocityRef.current * 0.18, e);
        hrz = THREE.MathUtils.lerp(hrz, 0.0, e);
      }

      camX = THREE.MathUtils.lerp(camX, 0.0, e);
      camY = THREE.MathUtils.lerp(camY, 0.16, e);
      camZ = THREE.MathUtils.lerp(camZ, isMobile ? 5.6 : 4.75, e);
      lookX = THREE.MathUtils.lerp(lookX, 0.0, e);
      lookY = THREE.MathUtils.lerp(lookY, sy, e);
    }

    // --------------------------------------------------------------
    // 5 & 6. GALLERY & FOOTER AMBIENT BACKDROP
    // --------------------------------------------------------------
    const recede = Math.min(1, st.galleryActive * 0.9 + st.storyActive * 0.85);
    if (recede > 0.001) {
      hScale = THREE.MathUtils.lerp(hScale, isMobile ? 0.45 : 0.58, recede);
      hz = THREE.MathUtils.lerp(hz, -3.2, recede);
      hy = THREE.MathUtils.lerp(hy, 0.25 + bob, recede);
      hry = THREE.MathUtils.lerp(hry, t * 0.22, recede);
      if (!isStudioControlActive) {
        camX = THREE.MathUtils.lerp(camX, st.pointerX * 0.25, recede);
        camY = THREE.MathUtils.lerp(camY, 0.15, recede);
        camZ = THREE.MathUtils.lerp(camZ, 6.4, recede);
        lookX = THREE.MathUtils.lerp(lookX, 0, recede);
        lookY = THREE.MathUtils.lerp(lookY, 0, recede);
      }
    }

    // Apply silky damped transforms to hero pouch
    const pLerp = Math.min(1, dt * 6.0);
    hero.position.x += (hx - hero.position.x) * pLerp;
    hero.position.y += (hy - hero.position.y) * pLerp;
    hero.position.z += (hz - hero.position.z) * pLerp;
    hero.scale.setScalar(hero.scale.x + (hScale - hero.scale.x) * pLerp);

    if (isStudioControlActive) {
      // Stop scroll/ambient logic from overwriting pouch rotation while in Studio
      const d = studioDragRef.current;
      if (!d.active) {
        d.targetRotY += d.velY;
        d.targetRotX = THREE.MathUtils.clamp(d.targetRotX + d.velX, -Math.PI * 0.42, Math.PI * 0.42);
        const dragDamp = Math.exp(-dt * 5.5);
        d.velX *= dragDamp;
        d.velY *= dragDamp;
      }
      const rotLerp = Math.min(1, dt * 14.0);
      hero.rotation.x += (d.targetRotX - hero.rotation.x) * rotLerp;
      hero.rotation.y += (d.targetRotY - hero.rotation.y) * rotLerp;
      hero.rotation.z += (0 - hero.rotation.z) * rotLerp;
    } else {
      hero.rotation.x += (hrx - hero.rotation.x) * pLerp;
      hero.rotation.y += (hry + spinVelocityRef.current * 0.14 - hero.rotation.y) * pLerp;
      hero.rotation.z += (hrz - hero.rotation.z) * pLerp;
    }
    hero.updateMatrixWorld();

    // Update exact world-space pour spout corner so particle stream connects seamlessly
    spoutPosRef.current.copy(anchors.pourSpout);
    hero.localToWorld(spoutPosRef.current);

    // Move camera smoothly (never hijacked by OrbitControls)
    const camLerp = Math.min(1, dt * 4.5);
    tmpCamPos.current.set(camX, camY, camZ);
    tmpLookAt.current.set(lookX, lookY, lookZ);
    camera.position.lerp(tmpCamPos.current, camLerp);
    currentLookAt.current.lerp(tmpLookAt.current, camLerp);
    camera.lookAt(currentLookAt.current);

    // Orbiting sibling pouches cinematic arc (visible primarily in Hero)
    if (siblingsGroupRef.current) {
      const sibVis = Math.max(0, 1.0 - st.heroExit * 1.45);
      siblingsGroupRef.current.visible = sibVis > 0.02;
      if (siblingsGroupRef.current.visible) {
        siblingsGroupRef.current.children.forEach((child, idx) => {
          const cfg = siblingConfigs[idx];
          if (!cfg) return;
          const phase = t * 0.55 + cfg.orbitOffset;
          const spread = 1.0 + st.heroExit * 1.8;
          child.position.set(
            cfg.basePos[0] * spread + Math.sin(phase) * 0.16,
            cfg.basePos[1] + Math.cos(phase * 0.85) * 0.14 + st.heroExit * 0.7,
            cfg.basePos[2] - st.heroExit * 2.5
          );
          child.rotation.set(
            cfg.baseRot[0] + Math.sin(phase * 0.6) * 0.04,
            cfg.baseRot[1] + st.pointerX * 0.15 + Math.cos(phase * 0.5) * 0.06,
            cfg.baseRot[2]
          );
          child.scale.setScalar(cfg.scale * (isMobile ? 0.62 : 1.0) * Math.min(1, sibVis * 1.15));
        });
      }
    }

    // Update projected screen coordinates for Section 2 glassmorphic callout pins
    const showPins = st.craftActive > 0.35;
    projectAnchor(hero, anchors.ziplock, st.callouts.ziplock, showPins && st.craftProgress < 0.42);
    projectAnchor(
      hero,
      anchors.belly,
      st.callouts.belly,
      showPins && st.craftProgress >= 0.25 && st.craftProgress < 0.78
    );
    projectAnchor(hero, anchors.gusset, st.callouts.gusset, showPins && st.craftProgress >= 0.58);
  });

  return (
    <>
      <color attach="background" args={['#0D0908']} />
      <fogExp2 attach="fog" args={['#0D0908', 0.048]} />

      {/* Studio Procedural HDR Environment with diagonal glossy sticker softbox */}
      <Environment resolution={256} frames={1} environmentIntensity={0.9}>
        <Lightformer
          form="rect"
          intensity={3.0}
          color="#FFD9A0"
          position={[4.5, 3.8, 4.2]}
          scale={[5.5, 4.5, 1]}
          target={[0, 0, 0]}
        />
        {/* Diagonal glossy sticker sweep softbox so specular sheen glides smoothly on tilt/360° */}
        <Lightformer
          form="rect"
          intensity={3.4}
          color="#FFFBF5"
          position={[-2.2, 2.1, 4.8]}
          rotation={[0.15, -0.32, Math.PI / 5]}
          scale={[1.4, 7.5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#FFF3DF"
          position={[-5.2, 2.5, -2.5]}
          scale={[2.2, 8.5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#DCEBFF"
          position={[5.0, 0.8, -3.2]}
          scale={[2.0, 7.0, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#FFE2B8"
          position={[0, -4.2, 1.5]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[5.5, 5.5, 1]}
        />
      </Environment>

      {/* Restrained Moody Studio Rim Lighting (saturated, rich pigment colors) */}
      <ambientLight intensity={0.34} color="#301F1A" />
      <hemisphereLight args={['#FFD9A0', '#180D0B', 0.36]} />
      <directionalLight
        position={[4.2, 5.2, 5.5]}
        intensity={1.95}
        color="#FFD9A0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <spotLight
        position={[-4.5, 3.5, -4.0]}
        angle={0.48}
        penumbra={0.85}
        intensity={12}
        distance={16}
        color="#FFF0D6"
      />
      {/* Dynamic restrained shade fill light */}
      <pointLight
        ref={fillLightRef}
        position={[-3.2, -0.6, 2.4]}
        intensity={1.9}
        distance={10}
        decay={2}
        color={activeShade.rimHex}
      />
      {/* Subtle warm golden accent under-rim for gusset speculars */}
      <pointLight position={[2.2, -2.2, 2.2]} intensity={1.2} distance={7} color="#FFD9A0" />

      {/* Dynamic Soft Ambient Radial Color-Bleed Aura Disc */}
      <mesh position={[0, 0.1, -5.8]}>
        <planeGeometry args={[20, 16]} />
        <primitive object={auraMat} attach="material" />
      </mesh>

      {/* Orbiting Background Sibling Pouches (distance-faded cinematic arc, zero heavy DOF) */}
      <group ref={siblingsGroupRef}>
        {siblingConfigs.map((cfg) => (
          <RangoliPouch
            key={cfg.shade.id}
            shade={cfg.shade}
            simplified
            distanceFade={cfg.distanceFade}
            position={cfg.basePos}
            rotation={cfg.baseRot}
            scale={cfg.scale}
          />
        ))}
      </group>

      {/* Centerpiece Hero 250g Rangoli Pouch */}
      <RangoliPouch
        shade={activeShade}
        isHero
        groupRef={heroGroupRef}
        scale={isMobile ? 0.62 : 0.66}
      />

      {/* GPU Rangoli Dust Particle System + Cursor Physics + Shade Switch Burst */}
      <RangoliParticles shade={activeShade} scrollRef={scrollRef} isMobile={isMobile} />

      {/* Section 3 Showstopper: Strictly Pour-scoped Stream & Rotating 3D Geometric Mandala */}
      <MandalaPour
        shade={activeShade}
        activeSection={activeSection}
        scrollRef={scrollRef}
        spoutPosRef={spoutPosRef}
        isMobile={isMobile}
      />

      {/* Lightweight Restrained Post-Processing (multisampling=0, NaN-proof, subtle Bloom + Vignette) */}
      <EffectComposer multisampling={0} frameBufferType={THREE.HalfFloatType}>
        <Bloom
          mipmapBlur
          luminanceThreshold={1.12}
          luminanceSmoothing={0.18}
          intensity={0.22}
        />
        <Vignette eskil={false} offset={0.35} darkness={0.44} />
      </EffectComposer>
    </>
  );
};
