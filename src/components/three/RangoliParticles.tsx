import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RangoliShade } from '../../data/shades';
import { SceneScrollState } from '../../types/scene';

const PARTICLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aBurstFlag;
  attribute vec3 aBurstDir;
  attribute float aShadeMix;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBurstTime;
  uniform vec3 uCursorWorld;
  uniform float uCursorStrength;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uSparkle;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    vec3 pos = position;

    // Ambient suspended dust particles gently float & orbit in warm obsidian air
    if (aBurstFlag < 0.5) {
      float drift = uTime * 0.22 + aPhase * 6.2831;
      pos.x += sin(drift * 0.8 + pos.y * 0.5) * 0.24;
      pos.y += cos(drift * 0.55 + pos.x * 0.4) * 0.22;
      pos.z += sin(drift * 0.65 + pos.x * 0.6) * 0.18;

      // Soft cursor parting & vortex swirl physics (safe pow & normalize guards)
      vec3 toParticle = pos - uCursorWorld;
      float dist = length(toParticle);
      float radius = 2.6;
      if (dist < radius && dist > 0.001) {
        float fBase = max(1.0 - dist / radius, 0.0001);
        float force = pow(fBase, 2.0) * uCursorStrength;
        vec3 pushDir = toParticle / max(dist, 0.001);
        vec3 swirlDir = vec3(-pushDir.y, pushDir.x, pushDir.z * 0.25);
        pos += pushDir * force * 0.85 + swirlDir * force * 0.42;
      }

      vec3 tint = mix(uColorA, uColorB, aShadeMix);
      float spark = step(0.84, fract(aPhase * 13.7));
      vColor = mix(tint, uSparkle, spark * 0.72);
      vTwinkle = 0.55 + 0.45 * sin(uTime * (2.2 + aPhase * 3.0) + aPhase * 41.0);
      vAlpha = (0.34 + 0.42 * spark) * vTwinkle;
    } else {
      // Shade transition radial burst grains from behind the hero pouch
      float bt = clamp(uBurstTime, 0.0, 2.4);
      float eased = 1.0 - exp(-bt * 2.7);
      pos = aBurstDir * (0.35 + eased * 4.8);
      pos.y -= bt * bt * 0.42; // gentle feather-light gravity settle
      // Swirling helical tail
      float twist = bt * (1.2 + aPhase * 1.4);
      float cs = cos(twist);
      float sn = sin(twist);
      pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
      pos.z -= 0.45;

      float fadeIn = smoothstep(0.0, 0.08, bt);
      float fadeOut = 1.0 - smoothstep(0.45, 2.35, bt);
      vAlpha = fadeIn * fadeOut * (0.65 + 0.35 * aShadeMix);
      vColor = mix(uColorA, uSparkle, 0.4 + 0.6 * fract(aPhase * 9.3));
      vTwinkle = 0.7 + 0.3 * sin(uTime * 12.0 + aPhase * 28.0);
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float baseSize = aSize * (aBurstFlag > 0.5 ? 1.4 : 0.92);
    gl_PointSize = clamp(baseSize * uPixelRatio * (165.0 / max(1.0, -mvPos.z)), 1.5, 16.0);
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.06, d);
    float sparkle = smoothstep(0.24, 0.0, d);
    vec3 col = clamp(vColor * (1.0 + sparkle * 0.55 * vTwinkle), 0.0, 2.5);
    gl_FragColor = vec4(col, clamp(core * vAlpha * 0.85, 0.0, 1.0));
  }
`;

interface RangoliParticlesProps {
  shade: RangoliShade;
  scrollRef: React.MutableRefObject<SceneScrollState>;
  isMobile: boolean;
}

export const RangoliParticles: React.FC<RangoliParticlesProps> = ({
  shade,
  scrollRef,
  isMobile,
}) => {
  const { viewport } = useThree();
  const lastBurstRef = useRef(0);
  const burstClockRef = useRef(10); // starts idle (> 2.4s)
  const cursorSmooth = useRef(new THREE.Vector3(0, 0, 0.5));
  const targetA = useMemo(() => new THREE.Color(shade.hex), [shade.hex]);
  const targetB = useMemo(() => new THREE.Color(shade.rimHex), [shade.rimHex]);
  const targetSparkle = useMemo(() => new THREE.Color('#FFD9A0'), []);

  const count = isMobile ? 1150 : 2800;
  const burstCount = isMobile ? 350 : 750;
  const total = count + burstCount;

  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(total * 3);
    const sizes = new Float32Array(total);
    const phases = new Float32Array(total);
    const burstFlags = new Float32Array(total);
    const burstDirs = new Float32Array(total * 3);
    const shadeMix = new Float32Array(total);

    for (let i = 0; i < total; i++) {
      const isBurst = i >= count;
      burstFlags[i] = isBurst ? 1.0 : 0.0;
      phases[i] = Math.random();
      shadeMix[i] = Math.random();

      if (!isBurst) {
        // Wide theatrical cloud wrapping camera, hero, and background depth
        const radius = 1.6 + Math.pow(Math.random(), 0.75) * 9.5;
        const theta = Math.random() * Math.PI * 2;
        positions[i * 3] = Math.cos(theta) * radius * 1.15;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 10.0;
        positions[i * 3 + 2] = (Math.random() - 0.52) * 11.5 - 0.8;
        sizes[i] = 0.045 + Math.pow(Math.random(), 2.2) * 0.24;
      } else {
        positions[i * 3] = 0;
        positions[i * 3 + 1] = 0;
        positions[i * 3 + 2] = -0.35;
        const u = Math.random();
        const v = Math.random();
        const theta = u * 2.0 * Math.PI;
        const phi = Math.acos(2.0 * v - 1.0);
        const speed = 0.55 + Math.random() * 0.85;
        burstDirs[i * 3] = Math.sin(phi) * Math.cos(theta) * speed * 1.35;
        burstDirs[i * 3 + 1] = (Math.sin(phi) * Math.sin(theta) * 0.9 + 0.22) * speed;
        burstDirs[i * 3 + 2] = Math.cos(phi) * speed * 0.65;
        sizes[i] = 0.08 + Math.random() * 0.20;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aBurstFlag', new THREE.BufferAttribute(burstFlags, 1));
    geo.setAttribute('aBurstDir', new THREE.BufferAttribute(burstDirs, 3));
    geo.setAttribute('aShadeMix', new THREE.BufferAttribute(shadeMix, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
        uBurstTime: { value: 10 },
        uCursorWorld: { value: new THREE.Vector3(0, 0, 0.5) },
        uCursorStrength: { value: isMobile ? 0.25 : 1.0 },
        uColorA: { value: new THREE.Color(shade.hex) },
        uColorB: { value: new THREE.Color(shade.rimHex) },
        uSparkle: { value: new THREE.Color('#FFD9A0') },
      },
    });

    return { geometry: geo, material: mat };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const st = scrollRef.current;

    // Fire radial burst whenever active shade changes
    if (st.burstNonce !== lastBurstRef.current) {
      lastBurstRef.current = st.burstNonce;
      burstClockRef.current = 0;
    } else if (burstClockRef.current < 3.0) {
      burstClockRef.current += dt;
    }

    const u = material.uniforms;
    u.uTime.value += dt;
    u.uBurstTime.value = burstClockRef.current;

    // Smoothly project normalized pointer onto scene mid-plane for dust physics
    const targetX = st.pointerX * (viewport.width * 0.52);
    const targetY = st.pointerY * (viewport.height * 0.52);
    cursorSmooth.current.x += (targetX - cursorSmooth.current.x) * Math.min(1, dt * 6.5);
    cursorSmooth.current.y += (targetY - cursorSmooth.current.y) * Math.min(1, dt * 6.5);
    cursorSmooth.current.z = 0.2;
    u.uCursorWorld.value.copy(cursorSmooth.current);

    // Smooth shade tint transitions
    const cLerp = Math.min(1, dt * 3.8);
    u.uColorA.value.lerp(targetA, cLerp);
    u.uColorB.value.lerp(targetB, cLerp);
    u.uSparkle.value.lerp(targetSparkle, cLerp);
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
};
