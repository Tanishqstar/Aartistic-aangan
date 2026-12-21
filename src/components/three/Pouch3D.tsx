import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { RangoliShade } from '../../data/shades';
import {
  POUCH,
  createLabelPatchGeometry,
  createPowderMeshGeometry,
  createPouchShellGeometry,
  pouchSurfaceZ,
} from '../../three/pouchGeometry';
import {
  createCrinkleNormalMap,
  createHeatSealRoughnessMap,
  createLabelTexture,
  renderLabelCanvas,
} from '../../three/proceduralTextures';

// Shared singleton GPU buffers & textures across hero + orbiting siblings
let sharedShellGeo: THREE.BufferGeometry | null = null;
let sharedShellGeoLow: THREE.BufferGeometry | null = null;
let sharedPowderGeo: THREE.BufferGeometry | null = null;
let sharedPowderGeoLow: THREE.BufferGeometry | null = null;
let sharedLabelGeo: THREE.BufferGeometry | null = null;
let sharedCrinkleNormal: THREE.CanvasTexture | null = null;
let sharedSealRoughness: THREE.CanvasTexture | null = null;
let sharedZipGeo: THREE.CylinderGeometry | null = null;
let sharedLotusImg: HTMLImageElement | null = null;
let sharedLotusLoaded = false;
const lotusListeners = new Set<() => void>();

function ensureSharedAssets() {
  if (!sharedShellGeo) sharedShellGeo = createPouchShellGeometry(72, 104);
  if (!sharedShellGeoLow) sharedShellGeoLow = createPouchShellGeometry(28, 42);
  if (!sharedPowderGeo) sharedPowderGeo = createPowderMeshGeometry(64, 72);
  if (!sharedPowderGeoLow) sharedPowderGeoLow = createPowderMeshGeometry(24, 30);
  if (!sharedLabelGeo) sharedLabelGeo = createLabelPatchGeometry(40, 28);
  if (!sharedCrinkleNormal) sharedCrinkleNormal = createCrinkleNormalMap(512);
  if (!sharedSealRoughness) sharedSealRoughness = createHeatSealRoughnessMap(1024);
  if (!sharedZipGeo) {
    sharedZipGeo = new THREE.CylinderGeometry(0.011, 0.011, POUCH.width * 0.84, 12, 1);
    sharedZipGeo.rotateZ(Math.PI / 2);
  }
  if (!sharedLotusImg) {
    sharedLotusImg = new Image();
    sharedLotusImg.crossOrigin = 'anonymous';
    sharedLotusImg.onload = () => {
      sharedLotusLoaded = true;
      lotusListeners.forEach((fn) => fn());
    };
    sharedLotusImg.src = '/assets/brand/lotus-mark-dark.png';
  }
  return {
    shellGeo: sharedShellGeo,
    shellGeoLow: sharedShellGeoLow,
    powderGeo: sharedPowderGeo,
    powderGeoLow: sharedPowderGeoLow,
    labelGeo: sharedLabelGeo,
    crinkleNormal: sharedCrinkleNormal,
    sealRoughness: sharedSealRoughness,
    zipGeo: sharedZipGeo,
    lotusImg: sharedLotusImg,
  };
}

/**
 * Resolution-independent 3D Simplex Noise GLSL crystal-grain powder shader.
 * Eliminates ALL floor()-based grid cell squares — produces true fine sand granularity
 * with 1–2px twinkling quartz micro-glitter pinpoints and powdery subsurface depth.
 */
const POWDER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vPosWorld = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal + vec3(1e-5));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const POWDER_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uDeepColor;
  uniform vec3 uSparkleColor;
  uniform vec3 uKeyColor;
  uniform vec3 uRimColor;
  uniform float uTime;
  uniform float uSparkleIntensity;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;

  // Classic isotropic 3D Simplex noise (smooth, zero grid artifacts, zero square cells)
  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  void main() {
    // Safe zero-length guarded normalize calls to guarantee zero NaN pixels
    vec3 N = normalize(vNormalWorld + vec3(1e-5));
    vec3 V = normalize(cameraPosition - vPosWorld + vec3(1e-5));

    // Resolution-independent fine sand/crystal granularity in 3D local space
    vec3 p = vLocalPos;
    float gMacro = snoise(p * 18.0);
    float gMid   = snoise(p * 56.0 + vec3(3.1, 1.7, 4.9));
    float gFine  = snoise(p * 145.0 + vec3(11.3, 7.2, 2.5));

    // Analytic-style micro-bump normal perturbation from continuous simplex derivatives
    float eps = 0.008;
    float gx = snoise((p + vec3(eps, 0.0, 0.0)) * 96.0) - snoise((p - vec3(eps, 0.0, 0.0)) * 96.0);
    float gy = snoise((p + vec3(0.0, eps, 0.0)) * 96.0) - snoise((p - vec3(0.0, eps, 0.0)) * 96.0);
    float gz = snoise((p + vec3(0.0, 0.0, eps)) * 96.0) - snoise((p - vec3(0.0, 0.0, eps)) * 96.0);
    vec3 grainN = normalize(N - vec3(gx, gy, gz) * 0.42 + vec3(1e-5));

    // Studio light directions
    vec3 keyDir  = normalize(vec3(0.55, 0.72, 0.78));
    vec3 fillDir = normalize(vec3(-0.78, 0.14, 0.48));
    vec3 rimDir  = normalize(vec3(-0.32, 0.52, -0.82));

    float wrapKey  = max((dot(grainN, keyDir) + 0.42) / 1.42, 0.0);
    float diffFill = max((dot(grainN, fillDir) + 0.35) / 1.35, 0.0);
    float rimBase  = max(1.0 - clamp(dot(N, V), 0.0, 1.0), 0.0001);
    float rim      = pow(rimBase, 2.5);
    float backRim  = max(dot(N, rimDir), 0.0);

    // Rich tonal depth: darker settled pigment at bottom gusset & seams, brighter powdery top contour
    float settleShade = smoothstep(0.0, 0.96, vUv.y);
    float edgeAO = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
    edgeAO *= smoothstep(0.0, 0.09, vUv.y);
    float topCatch = smoothstep(0.78, 0.99, vUv.y) * max(N.y * 0.7 + 0.35, 0.0);

    vec3 baseTint = mix(uDeepColor, uColor, 0.30 + settleShade * 0.70);
    float grainTone = 0.92 + gMacro * 0.06 + gMid * 0.075 + gFine * 0.065;
    baseTint *= grainTone * (0.74 + edgeAO * 0.26);

    vec3 color = baseTint * (0.26 + wrapKey * 0.80 * uKeyColor + diffFill * 0.26);
    color += mix(uColor, uKeyColor, 0.42) * topCatch * 0.20;
    color += uColor * rim * 0.22;
    color += uRimColor * backRim * rim * 0.18;

    // View-dependent rounded 1–2px micro-glitter pinpoints — ALL pow() bases clamped >= 0.0001
    vec3 H = normalize(keyDir + V + vec3(1e-5));
    vec3 viewShift = V * 1.45 + H * 1.15;
    float sPeak1 = snoise(p * 168.0 + viewShift * 1.8);
    float sPeak2 = snoise(p * 224.0 - viewShift * 1.3 + vec3(19.4, 8.7, 5.2));
    float twk = 0.72 + 0.28 * sin(uTime * 2.1 + snoise(p * 28.0) * 9.0);
    float glintA = max(smoothstep(0.72, 0.94, sPeak1) * smoothstep(0.45, 0.88, sPeak2 + 0.32), 0.0001);
    float specBase = max(dot(grainN, H), 0.0001);
    float specGate = pow(specBase, 4.0) * 0.65 + 0.35;
    float microPinpoint = pow(glintA, 1.8) * specGate * twk * uSparkleIntensity;

    vec3 H2 = normalize(normalize(vec3(-0.5, 0.42, 0.82)) + V + vec3(1e-5));
    float sPeak3 = snoise(p * 195.0 + H2 * 2.2 + vec3(7.1, 29.3, 14.2));
    float glintB = smoothstep(0.78, 0.96, sPeak3) * 0.62 * uSparkleIntensity;

    color += mix(uSparkleColor, vec3(1.0, 0.96, 0.88), 0.52) * (microPinpoint * 1.9 + glintB * 1.25);

    // Final hard finite clamp so zero NaN/Inf values can ever reach Bloom or screen
    color = clamp(color, 0.0, 3.0);
    gl_FragColor = vec4(color, clamp(uOpacity, 0.0, 1.0));
  }
`;

export interface RangoliPouchProps {
  shade: RangoliShade;
  glbUrl?: string;
  isHero?: boolean;
  simplified?: boolean;
  groupRef?: React.RefObject<THREE.Group>;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  distanceFade?: number; // 1 = crisp foreground, 0.35..0.7 = soft distant sibling
  onLabelReady?: () => void;
}

function CustomGlbPouch({ glbUrl }: { glbUrl: string }) {
  const { scene } = useGLTF(glbUrl);
  return <primitive object={scene} />;
}

/**
 * High-craft lightweight clear stand-up pouch material:
 * Zero multi-pass transmission glitching — uses crisp physical clearcoat +
 * injected Fresnel rim sheen & milky frosted heat-seal border flanges in a single pass.
 */
function useClearPouchMaterial(
  sealRoughness: THREE.CanvasTexture,
  crinkleNormal: THREE.CanvasTexture,
  isHero: boolean,
  distanceFade = 1
) {
  return useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fffbf6'),
      transparent: true,
      opacity: (isHero ? 0.085 : 0.075) * distanceFade,
      roughness: 1.0, // roughnessMap drives glossy belly (~0.05) vs frosted seal (~0.40..0.58)
      roughnessMap: sealRoughness,
      metalness: 0.03,
      ior: 1.48,
      reflectivity: 0.96,
      clearcoat: 1.0,
      clearcoatRoughness: isHero ? 0.06 : 0.1,
      normalMap: isHero ? crinkleNormal : null,
      normalScale: new THREE.Vector2(0.14, 0.14),
      envMapIntensity: isHero ? 1.65 : 1.3,
      specularIntensity: 1.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });

    mat.customProgramCacheKey = () => `aangan-plastic-fresnel-${isHero ? 'hero' : 'sib'}`;
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        /* glsl */ `
        // Ultra-clear single-pass Fresnel rim sheen — crisp edge glints, zero milky veil over powder
        vec3 _fN = normalize(normal + vec3(1e-5));
        vec3 _fV = normalize(vViewPosition + vec3(1e-5));
        float _fresBase = max(1.0 - clamp(abs(dot(_fN, _fV)), 0.0, 1.0), 0.0001);
        float _fres = pow(_fresBase, 3.8);
        float _frosted = smoothstep(0.20, 0.44, roughnessFactor);
        vec3 _rimTint = mix(vec3(1.0, 0.98, 0.95), vec3(0.95, 0.91, 0.87), _frosted);
        gl_FragColor.rgb += _rimTint * (_fres * ${isHero ? '0.48' : '0.34'} + _frosted * 0.07);
        gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 3.0);
        gl_FragColor.a = clamp(gl_FragColor.a + _fres * ${isHero ? '0.34' : '0.24'} + _frosted * 0.13, 0.0, 0.62);
        #include <dithering_fragment>
        `
      );
    };

    return mat;
  }, [sealRoughness, crinkleNormal, isHero, distanceFade]);
}

export const RangoliPouch: React.FC<RangoliPouchProps> = ({
  shade,
  glbUrl,
  isHero = false,
  simplified = false,
  groupRef,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  distanceFade = 1,
  onLabelReady,
}) => {
  const { gl } = useThree();
  const internalRef = useRef<THREE.Group>(null);
  const activeGroupRef = groupRef ?? internalRef;

  const assets = useMemo(() => ensureSharedAssets(), []);
  const maxAnisotropy = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  const shellMaterial = useClearPouchMaterial(
    assets.sealRoughness,
    assets.crinkleNormal,
    isHero && !simplified,
    distanceFade
  );

  // Memoized zip-lock specular strip materials (zero per-render allocation)
  const zipMaterials = useMemo(() => {
    const mk = (opacity: number, roughness: number, env: number) =>
      new THREE.MeshPhysicalMaterial({
        color: '#fff8f0',
        transparent: true,
        opacity,
        roughness,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        metalness: 0.06,
        envMapIntensity: env,
        depthWrite: false,
      });
    return {
      frontTop: mk(0.34, 0.14, 1.85),
      frontBot: mk(0.26, 0.18, 1.65),
      backTop: mk(0.22, 0.16, 1.45),
    };
  }, []);

  // Dedicated 1024×1024 high-DPI label texture per pouch instance
  const labelState = useMemo(() => {
    return createLabelTexture(
      shade,
      sharedLotusLoaded ? assets.lotusImg : null,
      maxAnisotropy
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assets, maxAnisotropy]);

  // Dedicated glossy laminated sticker material for the curved front label
  const labelMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      map: labelState.texture,
      transparent: true,
      opacity: distanceFade,
      alphaTest: 0.08,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.4,
      depthWrite: distanceFade >= 0.99,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      side: THREE.FrontSide,
    });
  }, [labelState.texture, distanceFade]);

  const targetColors = useMemo(
    () => ({
      color: new THREE.Color(shade.hex),
      deep: new THREE.Color(shade.deepHex),
      sparkle: new THREE.Color(shade.sparkleHex),
      rim: new THREE.Color(shade.rimHex),
    }),
    [shade]
  );

  const powderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: POWDER_VERTEX,
      fragmentShader: POWDER_FRAGMENT,
      transparent: distanceFade < 0.99,
      uniforms: {
        uColor: { value: new THREE.Color(shade.hex) },
        uDeepColor: { value: new THREE.Color(shade.deepHex) },
        uSparkleColor: { value: new THREE.Color(shade.sparkleHex) },
        uKeyColor: { value: new THREE.Color('#FFD9A0') },
        uRimColor: { value: new THREE.Color(shade.rimHex) },
        uTime: { value: 0 },
        uSparkleIntensity: { value: isHero ? 1.15 : 0.65 },
        uOpacity: { value: distanceFade },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHero]);

  useEffect(() => {
    powderMaterial.uniforms.uOpacity.value = distanceFade;
  }, [distanceFade, powderMaterial]);

  // Redraw crisp 1024×1024 label when shade changes, fonts finish loading, or lotus PNG arrives
  useEffect(() => {
    let alive = true;
    const draw = () => {
      if (!alive) return;
      renderLabelCanvas(
        labelState.canvas,
        shade,
        sharedLotusLoaded ? assets.lotusImg : null
      );
      labelState.texture.needsUpdate = true;
      onLabelReady?.();
    };

    draw();
    lotusListeners.add(draw);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(draw);
    }
    return () => {
      alive = false;
      lotusListeners.delete(draw);
    };
  }, [shade, labelState, assets, onLabelReady]);

  // Dispose per-instance GPU allocations cleanly
  useEffect(() => {
    return () => {
      labelState.texture.dispose();
      powderMaterial.dispose();
      shellMaterial.dispose();
      zipMaterials.frontTop.dispose();
      zipMaterials.frontBot.dispose();
      zipMaterials.backTop.dispose();
      labelMaterial.dispose();
    };
  }, [labelState, powderMaterial, shellMaterial, zipMaterials, labelMaterial]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const lerpSpeed = Math.min(1, dt * 4.5);
    const u = powderMaterial.uniforms;
    u.uTime.value += dt;
    u.uColor.value.lerp(targetColors.color, lerpSpeed);
    u.uDeepColor.value.lerp(targetColors.deep, lerpSpeed);
    u.uSparkleColor.value.lerp(targetColors.sparkle, lerpSpeed);
    u.uRimColor.value.lerp(targetColors.rim, lerpSpeed);
  });

  if (glbUrl) {
    return (
      <group ref={activeGroupRef} position={position} rotation={rotation} scale={scale}>
        <CustomGlbPouch glbUrl={glbUrl} />
      </group>
    );
  }

  const frontZipZ = pouchSurfaceZ(0, POUCH.zipY / POUCH.height + 0.5) + 0.014;

  return (
    <group ref={activeGroupRef} position={position} rotation={rotation} scale={scale}>
      {/* 1. Inner Crystalline Rangoli Powder Volume (strictly inset >= 0.030 behind shell) */}
      <mesh
        geometry={simplified ? assets.powderGeoLow : assets.powderGeo}
        material={powderMaterial}
        renderOrder={1}
      />

      {/* 2. Outer Lightweight Clear Plastic Shell (Fresnel sheen + frosted heat-seal edges) */}
      <mesh
        geometry={simplified ? assets.shellGeoLow : assets.shellGeo}
        material={shellMaterial}
        renderOrder={2}
      />

      {/* 3. Embossed Double Zip-Lock Track Bars */}
      {!simplified && (
        <>
          <mesh
            geometry={assets.zipGeo}
            material={zipMaterials.frontTop}
            position={[0, POUCH.zipY + 0.022, frontZipZ]}
            renderOrder={3}
          />
          <mesh
            geometry={assets.zipGeo}
            material={zipMaterials.frontBot}
            position={[0, POUCH.zipY - 0.022, frontZipZ - 0.002]}
            renderOrder={3}
          />
          <mesh
            geometry={assets.zipGeo}
            material={zipMaterials.backTop}
            position={[0, POUCH.zipY + 0.022, -frontZipZ]}
            renderOrder={3}
          />
        </>
      )}

      {/* 4. Curved Front Packaging Label (2048×1024 glossy laminated sticker material) */}
      <mesh geometry={assets.labelGeo} material={labelMaterial} renderOrder={4} />
    </group>
  );
};
