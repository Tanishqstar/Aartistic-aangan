import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RangoliShade } from '../../data/shades';
import { ActiveSection, SceneScrollState } from '../../types/scene';

/**
 * Cascading sparkling pour stream vertex shader:
 * Continuous parabolic gravity arc from the tilted 45° pouch spout corner
 * splashing downward onto the obsidian floor plane (y = -2.2).
 */
const STREAM_VERT = /* glsl */ `
  attribute float aLifeOffset;
  attribute float aSpread;
  attribute float aAngle;
  attribute float aSize;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uIntensity;
  uniform vec3 uSpoutPos;
  uniform vec3 uMandalaCenter;
  uniform float uFloorY;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float t = fract(uTime * 0.92 + aLifeOffset);
    float s = t;

    // Exact parabolic gravity arc from tilted spout corner straight to Mandala bindu center
    vec3 start = uSpoutPos;
    float spreadX = (aSpread - 0.35) * 0.28 * cos(aAngle);
    float spreadZ = (aSpread - 0.35) * 0.28 * sin(aAngle);
    vec3 pos;
    float arcEase = pow(max(s, 0.0001), 0.78);
    pos.x = mix(start.x, uMandalaCenter.x + spreadX, arcEase);
    pos.z = mix(start.z, uMandalaCenter.z + spreadZ, arcEase);
    float dropH = max(0.5, start.y - uFloorY);
    pos.y = start.y - dropH * (0.14 * s + 0.86 * s * s);

    // Subtle micro-scatter splash right when grains hit floor
    float splash = smoothstep(0.86, 1.0, t);
    pos.x += cos(aAngle * 3.0) * splash * 0.55 * aSpread;
    pos.z += sin(aAngle * 3.0) * splash * 0.55 * aSpread;
    pos.y = max(uFloorY + 0.02, pos.y + sin(splash * 3.14159) * 0.12 * aSpread);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (210.0 / max(1.0, -mvPos.z)), 1.5, 16.0);

    float fadeEnds = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.90, 1.0, t));
    vAlpha = fadeEnds * uIntensity * (0.72 + 0.28 * fract(aLifeOffset * 17.3));
    vColor = mix(uColorA, uColorB, fract(aLifeOffset * 11.7));
  }
`;

const STREAM_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.05, d);
    vec3 col = clamp(vColor * (1.1 + glow * 0.45), 0.0, 2.6);
    gl_FragColor = vec4(col, clamp(glow * vAlpha, 0.0, 1.0));
  }
`;

/**
 * Living procedural 3D geometric Mandala bloom shader:
 * Thousands of colored crystalline particles bloom radially from the center bindu
 * outward ring-by-ring as `uBloom` advances from 0 -> 1.
 */
const MANDALA_VERT = /* glsl */ `
  attribute float aRingRadius;
  attribute float aColorIdx;
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBloom;
  uniform float uOpacity;
  uniform vec3 uPal0;
  uniform vec3 uPal1;
  uniform vec3 uPal2;
  uniform vec3 uPal3;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Each particle blooms outward radially as uBloom crosses its ring radius
    float normR = clamp(aRingRadius / 3.4, 0.0, 1.0);
    float ringReveal = smoothstep(normR * 0.78, normR * 0.78 + 0.24, uBloom);

    // Subtle rising shimmer wave from center bindu
    float wave = sin(uTime * 2.4 - aRingRadius * 2.6 + aPhase * 6.28) * 0.035;
    vec3 pos = position * mix(0.08, 1.0, ringReveal);
    pos.y += (wave + (1.0 - ringReveal) * 0.16) * (0.4 + ringReveal * 0.6);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (240.0 / max(1.0, -mvPos.z)) * (0.5 + 0.5 * ringReveal), 1.5, 18.0);

    vec3 c = uPal0;
    if (aColorIdx > 0.75) c = uPal3;
    else if (aColorIdx > 0.5) c = uPal2;
    else if (aColorIdx > 0.25) c = uPal1;

    float glint = 0.75 + 0.35 * sin(uTime * 3.1 + aPhase * 37.0);
    vColor = c * glint;
    vAlpha = ringReveal * uOpacity * (0.68 + 0.32 * glint);
  }
`;

const MANDALA_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.06, d);
    vec3 col = clamp(vColor * (1.0 + smoothstep(0.2, 0.0, d) * 0.5), 0.0, 2.6);
    gl_FragColor = vec4(col, clamp(core * vAlpha, 0.0, 1.0));
  }
`;

interface MandalaPourProps {
  shade: RangoliShade;
  activeSection: ActiveSection;
  scrollRef: React.MutableRefObject<SceneScrollState>;
  spoutPosRef: React.MutableRefObject<THREE.Vector3>;
  isMobile: boolean;
}

export const MandalaPour: React.FC<MandalaPourProps> = ({
  shade,
  activeSection,
  scrollRef,
  spoutPosRef,
  isMobile,
}) => {
  const streamPointsRef = React.useRef<THREE.Points>(null);
  const mandalaGroupRef = React.useRef<THREE.Group>(null);
  const floorGlowRef = React.useRef<THREE.Mesh>(null);

  const palTargets = useMemo(
    () => shade.mandalaPalette.map((hex) => new THREE.Color(hex)),
    [shade.mandalaPalette]
  );

  // Build stream particles
  const stream = useMemo(() => {
    const count = isMobile ? 750 : 1750;
    const pos = new Float32Array(count * 3);
    const life = new Float32Array(count);
    const spread = new Float32Array(count);
    const angle = new Float32Array(count);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      life[i] = Math.random();
      spread[i] = 0.12 + Math.random() * 0.88;
      angle[i] = Math.random() * Math.PI * 2;
      size[i] = 0.055 + Math.pow(Math.random(), 2.0) * 0.14;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aLifeOffset', new THREE.BufferAttribute(life, 1));
    geo.setAttribute('aSpread', new THREE.BufferAttribute(spread, 1));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(angle, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: STREAM_VERT,
      fragmentShader: STREAM_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
        uIntensity: { value: 0 },
        uSpoutPos: { value: new THREE.Vector3(-0.92, 0.25, 0.12) },
        uMandalaCenter: { value: new THREE.Vector3(0.45, -2.18, 0.25) },
        uFloorY: { value: -2.18 },
        uColorA: { value: new THREE.Color(shade.hex) },
        uColorB: { value: new THREE.Color('#FFD9A0') },
      },
    });
    return { geo, mat };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  // Build intricate layered Indian geometric Mandala particle cloud on XZ plane
  const mandala = useMemo(() => {
    const pts: number[] = [];
    const radii: number[] = [];
    const cIdx: number[] = [];
    const sizes: number[] = [];
    const phases: number[] = [];

    const addPt = (x: number, z: number, colorSlot: number, sz: number, yOff = 0) => {
      pts.push(x, yOff, z);
      radii.push(Math.sqrt(x * x + z * z));
      cIdx.push(colorSlot);
      sizes.push(sz);
      phases.push(Math.random());
    };

    const density = isMobile ? 0.55 : 1.0;

    // 1. Center Bindu Star & tight halo
    const binduN = Math.round(140 * density);
    for (let i = 0; i < binduN; i++) {
      const a = (i / binduN) * Math.PI * 2;
      const r = Math.random() * 0.24;
      addPt(Math.cos(a) * r, Math.sin(a) * r, 0.85, 0.09 + Math.random() * 0.07, 0.03);
    }

    // 2. Inner 8-petal lotus ring (classic Artistic Aangan emblem echo!)
    const lotusN = Math.round(780 * density);
    for (let i = 0; i < lotusN; i++) {
      const a = (i / lotusN) * Math.PI * 2;
      const petal = Math.abs(Math.sin(a * 4.0));
      const r = 0.42 + petal * 0.72 + (Math.random() - 0.5) * 0.06;
      addPt(Math.cos(a) * r, Math.sin(a) * r, 0.1, 0.08 + petal * 0.04, 0.02);
    }

    // 3. Swirling inner filigree ring (solid circle + golden dots)
    const ring1N = Math.round(420 * density);
    for (let i = 0; i < ring1N; i++) {
      const a = (i / ring1N) * Math.PI * 2;
      const r = 1.24 + (Math.random() - 0.5) * 0.05;
      addPt(Math.cos(a) * r, Math.sin(a) * r, 0.62, 0.085, 0.015);
    }

    // 4. 16-petal scalloped rangoli band
    const midN = Math.round(1250 * density);
    for (let i = 0; i < midN; i++) {
      const a = (i / midN) * Math.PI * 2;
      const scallop = Math.pow(Math.abs(Math.cos(a * 8.0)), 0.75);
      const r = 1.48 + scallop * 0.68 + (Math.random() - 0.5) * 0.05;
      const slot = scallop > 0.6 ? 0.35 : 0.9;
      addPt(Math.cos(a) * r, Math.sin(a) * r, slot, 0.075 + scallop * 0.045, 0.01);
    }

    // 5. Outer 12-arch lotus lace + radiating diya diamond tips
    const outerN = Math.round(1500 * density);
    for (let i = 0; i < outerN; i++) {
      const a = (i / outerN) * Math.PI * 2;
      const arch = Math.abs(Math.sin(a * 6.0));
      const tip = Math.pow(arch, 3.0);
      const r = 2.38 + arch * 0.56 + tip * 0.34 + (Math.random() - 0.5) * 0.05;
      const slot = tip > 0.65 ? 0.62 : 0.12;
      addPt(Math.cos(a) * r, Math.sin(a) * r, slot, 0.07 + tip * 0.07, 0.01);
    }

    // 6. Crisp beaded outer dot clusters (24 auspicious dots)
    const dots = 24;
    for (let d = 0; d < dots; d++) {
      const a = (d / dots) * Math.PI * 2;
      const cx = Math.cos(a) * 3.22;
      const cz = Math.sin(a) * 3.22;
      const clusterN = Math.round(14 * density);
      for (let j = 0; j < clusterN; j++) {
        const ja = Math.random() * Math.PI * 2;
        const jr = Math.random() * 0.085;
        addPt(cx + Math.cos(ja) * jr, cz + Math.sin(ja) * jr, 0.62, 0.09, 0.02);
      }
    }

    // 7. Gentle crystalline floor dust bed inside the mandala
    const bedN = Math.round(600 * density);
    for (let i = 0; i < bedN; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 3.35;
      addPt(Math.cos(a) * r, Math.sin(a) * r, Math.random(), 0.04 + Math.random() * 0.045, 0.0);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute('aRingRadius', new THREE.Float32BufferAttribute(radii, 1));
    geo.setAttribute('aColorIdx', new THREE.Float32BufferAttribute(cIdx, 1));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: MANDALA_VERT,
      fragmentShader: MANDALA_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
        uBloom: { value: 0 },
        uOpacity: { value: 0 },
        uPal0: { value: new THREE.Color(shade.mandalaPalette[0]) },
        uPal1: { value: new THREE.Color(shade.mandalaPalette[1]) },
        uPal2: { value: new THREE.Color(shade.mandalaPalette[2]) },
        uPal3: { value: new THREE.Color(shade.mandalaPalette[3]) },
      },
    });
    return { geo, mat };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  useEffect(() => {
    return () => {
      stream.geo.dispose();
      stream.mat.dispose();
      mandala.geo.dispose();
      mandala.mat.dispose();
    };
  }, [stream, mandala]);

  const targetA = useMemo(() => new THREE.Color(shade.hex), [shade.hex]);
  const targetB = useMemo(() => new THREE.Color('#FFD9A0'), []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const st = scrollRef.current;

    const pourEnv = st.pourActive;
    const pourP = st.pourProgress;

    // Strictly scope pour emitter & floor mandala ONLY to the Pour section
    // As soon as user enters Studio (or leaves Pour), immediately hide & hard-reset emitter!
    const inPourOnly =
      activeSection === 'pour' &&
      st.studioActive < 0.04 &&
      pourEnv > 0.08;

    const streamActive = inPourOnly && pourP > 0.02 && pourP < 0.94;

    if (!inPourOnly) {
      // Immediate clean shutoff: zero falling particles or lingering floor mandala in Studio!
      stream.mat.uniforms.uIntensity.value = 0;
      stream.mat.uniforms.uTime.value = 0;
      if (streamPointsRef.current) streamPointsRef.current.visible = false;

      mandala.mat.uniforms.uOpacity.value = 0;
      mandala.mat.uniforms.uBloom.value = 0;
      if (mandalaGroupRef.current) mandalaGroupRef.current.visible = false;
      if (floorGlowRef.current) {
        (floorGlowRef.current.material as THREE.MeshBasicMaterial).opacity = 0;
        floorGlowRef.current.visible = false;
      }
      return;
    }

    if (streamActive) {
      stream.mat.uniforms.uTime.value += dt;
      stream.mat.uniforms.uSpoutPos.value.copy(spoutPosRef.current);
      // Clean fade-in and complete shutoff (0.0!) before exiting Pour
      const streamGate =
        pourEnv *
        THREE.MathUtils.smoothstep(pourP, 0.04, 0.22) *
        (1.0 - THREE.MathUtils.smoothstep(pourP, 0.78, 0.94));
      stream.mat.uniforms.uIntensity.value = streamGate;
      if (streamPointsRef.current) streamPointsRef.current.visible = streamGate > 0.005;
    } else {
      stream.mat.uniforms.uIntensity.value = 0;
      stream.mat.uniforms.uTime.value = 0;
      if (streamPointsRef.current) streamPointsRef.current.visible = false;
    }

    stream.mat.uniforms.uColorA.value.lerp(targetA, Math.min(1, dt * 4));
    stream.mat.uniforms.uColorB.value.lerp(targetB, Math.min(1, dt * 4));

    // Mandala blooms smoothly across Section 3 and fades cleanly at bottom of Pour
    const targetBloom = THREE.MathUtils.clamp(pourP * 1.32, 0, 1);
    const mandalaFade =
      pourEnv *
      THREE.MathUtils.smoothstep(pourP, 0.02, 0.14) *
      (1.0 - THREE.MathUtils.smoothstep(pourP, 0.88, 1.0));
    mandala.mat.uniforms.uTime.value += dt;
    mandala.mat.uniforms.uBloom.value +=
      (targetBloom - mandala.mat.uniforms.uBloom.value) * Math.min(1, dt * 4.5);
    mandala.mat.uniforms.uOpacity.value = mandalaFade;

    mandala.mat.uniforms.uPal0.value.lerp(palTargets[0], Math.min(1, dt * 4));
    mandala.mat.uniforms.uPal1.value.lerp(palTargets[1], Math.min(1, dt * 4));
    mandala.mat.uniforms.uPal2.value.lerp(palTargets[2], Math.min(1, dt * 4));
    mandala.mat.uniforms.uPal3.value.lerp(palTargets[3], Math.min(1, dt * 4));

    if (mandalaGroupRef.current) {
      mandalaGroupRef.current.rotation.y += dt * 0.16;
      mandalaGroupRef.current.visible = mandalaFade > 0.01;
    }

    if (floorGlowRef.current) {
      const m = floorGlowRef.current.material as THREE.MeshBasicMaterial;
      m.opacity = mandalaFade * 0.16 * mandala.mat.uniforms.uBloom.value;
      m.color.lerp(targetA, Math.min(1, dt * 4));
      floorGlowRef.current.visible = m.opacity > 0.004;
    }
  });

  return (
    <group>
      {/* Continuous cascading pour particle stream — strictly hidden outside Pour */}
      <points
        ref={streamPointsRef}
        visible={false}
        geometry={stream.geo}
        material={stream.mat}
        frustumCulled={false}
      />

      {/* Floor plane & blooming rotating geometric 3D particle Mandala */}
      <group ref={mandalaGroupRef} visible={false} position={[0.45, -2.18, 0.25]}>
        <points geometry={mandala.geo} material={mandala.mat} frustumCulled={false} />
        <mesh ref={floorGlowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <circleGeometry args={[3.9, 64]} />
          <meshBasicMaterial
            color={shade.hex}
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
};
