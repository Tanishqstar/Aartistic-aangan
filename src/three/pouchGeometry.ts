import * as THREE from 'three';

/**
 * Stand-up 250g pouch proportions closely matching real Artistic Aangan photos (~1:1.49).
 */
export const POUCH = {
  width: 1.92,
  height: 2.86,
  halfW: 0.96,
  halfH: 1.43,
  cornerRadius: 0.145,
  sideFlange: 0.148,
  topHeader: 0.42,
  bottomFlange: 0.16,
  zipY: 0.94,
  notchY: 1.15,
  bellyDepth: 0.38, // fuller softly rounded bottom gusset tapering cleanly upward
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Outer half-width silhouette with gently flared stand-up base,
 * rounded outer corners, and dual side tear notches above the zip-lock.
 */
function halfWidthAtV(v: number): number {
  const y = (v - 0.5) * POUCH.height;
  let hw = POUCH.halfW;

  // Authentic subtle bottom gusset flare tapering into sleeker upper seal
  hw *= 0.98 + (1 - v) * 0.036;

  // Rounded outer corners
  const topDist = POUCH.halfH - y;
  if (topDist < POUCH.cornerRadius) {
    const d = POUCH.cornerRadius - topDist;
    hw -=
      POUCH.cornerRadius -
      Math.sqrt(Math.max(0, POUCH.cornerRadius * POUCH.cornerRadius - d * d));
  }
  const botDist = y + POUCH.halfH;
  if (botDist < POUCH.cornerRadius) {
    const d = POUCH.cornerRadius - botDist;
    hw -=
      POUCH.cornerRadius -
      Math.sqrt(Math.max(0, POUCH.cornerRadius * POUCH.cornerRadius - d * d));
  }

  // Crisp side tear notches
  const notchDist = Math.abs(y - POUCH.notchY);
  const notchHalfH = 0.048;
  if (notchDist < notchHalfH) {
    const cut = 1.0 - notchDist / notchHalfH;
    hw -= cut * 0.056;
  }

  return hw;
}

/**
 * Outer shell front Z surface: flat heat-sealed flanges, embossed zip-lock ribs,
 * and fuller softly rounded bottom gusset tapering cleanly into flatter upper section.
 */
export function pouchSurfaceZ(u: number, v: number): number {
  const absU = Math.abs(u);
  const y = (v - 0.5) * POUCH.height;

  const sideMask = 1.0 - smoothstep(0.75, 0.905, absU);
  const topMask = 1.0 - smoothstep(0.76, 0.85, v);
  const botMask = smoothstep(0.038, 0.145, v);
  const bellyMask = sideMask * topMask * botMask;

  // Cushion dome across X
  const xProfile = Math.pow(Math.max(0, 1.0 - Math.pow(absU / 0.905, 2.25)), 0.6);

  // Fuller lower gusset tapering gracefully into flatter upper belly near zip-lock
  const vNorm = Math.max(0, Math.min(1, (v - 0.05) / 0.78));
  const gravityBulge = 0.34 + 0.86 * Math.pow(1.0 - vNorm, 0.92);
  const bottomTuck = smoothstep(0.045, 0.21, v);

  let z = POUCH.bellyDepth * bellyMask * xProfile * gravityBulge * bottomTuck;

  // Softly curved D-gusset cradle crease along bottom base
  if (v < 0.25) {
    const cornerGusset = Math.exp(-Math.pow((v - 0.095) / 0.058, 2)) * (1 - absU * 0.62);
    z += cornerGusset * 0.026;
  }

  // Gentle organic tension ripples on clear pillowed film
  const microRipple =
    Math.sin(y * 9.8 + absU * 4.0) * 0.0038 * bellyMask +
    Math.cos(y * 16.5 - u * 5.6) * 0.002 * bellyMask;
  z += microRipple;

  // Embossed horizontal double-rib zip-lock seal ridge
  const zipInnerMask = 1.0 - smoothstep(0.84, 0.9, absU);
  const zip1 = Math.exp(-Math.pow((y - (POUCH.zipY + 0.022)) / 0.015, 2));
  const zip2 = Math.exp(-Math.pow((y - (POUCH.zipY - 0.024)) / 0.015, 2));
  const zipGroove = -Math.exp(-Math.pow((y - POUCH.zipY) / 0.011, 2)) * 0.007;
  z += (zip1 * 0.028 + zip2 * 0.024 + zipGroove) * zipInnerMask;

  // Minimum half-thickness on flat heat-sealed flange border so front & back never z-fight
  return z + 0.014;
}

/**
 * Watertight sculpted double-sided stand-up pouch shell geometry.
 */
export function createPouchShellGeometry(segX = 72, segY = 104): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addFace = (side: 1 | -1) => {
    const baseIdx = positions.length / 3;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const y = (v - 0.5) * POUCH.height;
      const hw = halfWidthAtV(v);
      for (let ix = 0; ix <= segX; ix++) {
        const s = ix / segX;
        const u = s * 2 - 1;
        const x = u * hw;
        const z = pouchSurfaceZ(u, v) * side;
        positions.push(x, y, z);
        uvs.push(s, v);
      }
    }
    const row = segX + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = baseIdx + iy * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        if (side === 1) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }
    return baseIdx;
  };

  const frontBase = addFace(1);
  const backBase = addFace(-1);
  const row = segX + 1;

  for (let iy = 0; iy < segY; iy++) {
    const f0 = frontBase + iy * row;
    const f1 = f0 + row;
    const b0 = backBase + iy * row;
    const b1 = b0 + row;
    indices.push(f0, f1, b1, f0, b1, b0);

    const fr0 = f0 + segX;
    const fr1 = f1 + segX;
    const br0 = b0 + segX;
    const br1 = b1 + segX;
    indices.push(fr0, br1, fr1, fr0, br0, br1);
  }
  for (let ix = 0; ix < segX; ix++) {
    const fb0 = frontBase + ix;
    const fb1 = fb0 + 1;
    const bb0 = backBase + ix;
    const bb1 = bb0 + 1;
    indices.push(fb0, bb1, fb1, fb0, bb0, bb1);

    const ft0 = frontBase + segY * row + ix;
    const ft1 = ft0 + 1;
    const bt0 = backBase + segY * row + ix;
    const bt1 = bt0 + 1;
    indices.push(ft0, ft1, bt1, ft0, bt1, bt0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Inner crystalline rangoli powder volume strictly inset inside the shell
 * (zero clipping/z-fighting during 360° rotation) with an organic sloped/settled top mound.
 */
export function createPowderMeshGeometry(segX = 64, segY = 72): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const innerMaxHW = POUCH.halfW - POUCH.sideFlange - 0.032; // clean gap inside side seals
  const bottomY = -POUCH.halfH + POUCH.bottomFlange + 0.042;
  const topBaseY = POUCH.zipY - 0.165;

  const getPowderBounds = (v: number): { yBase: number; hw: number } => {
    const ySpan = topBaseY - bottomY;
    const y = bottomY + v * ySpan;
    let hw = innerMaxHW;

    // Authentic rounded D-curved bottom gusset leaving clear plastic corner pockets
    const arcHeight = 0.58;
    if (v * ySpan < arcHeight) {
      const t = 1 - (v * ySpan) / arcHeight;
      const curve = Math.sqrt(Math.max(0.04, 1 - t * t * 0.94));
      hw *= curve;
    }

    if (v > 0.85) {
      const t = (v - 0.85) / 0.15;
      hw *= 1 - t * 0.045;
    }
    return { yBase: y, hw };
  };

  // Organic softly undulating gravity-settled top line (natural gentle slope + soft central mound)
  const getPowderTopWave = (u: number): number => {
    return (
      u * -0.042 +
      Math.cos(u * Math.PI * 0.68) * 0.056 +
      Math.sin(u * Math.PI * 2.15 + 0.65) * 0.022 +
      Math.sin(u * Math.PI * 4.3 - 0.5) * 0.008
    );
  };

  const getPowderZ = (u: number, v: number): number => {
    const { yBase, hw } = getPowderBounds(v);
    const x = u * hw;
    const pouchU = Math.max(-0.96, Math.min(0.96, x / POUCH.halfW));
    const pouchV = Math.max(0.06, Math.min(0.83, yBase / POUCH.height + 0.5));
    const shellZ = pouchSurfaceZ(pouchU, pouchV);
    const edgeTaper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 3.1)), 0.48);
    const botTaper = smoothstep(0.0, 0.15, v);
    const topTaper = 1.0 - smoothstep(0.88, 1.0, v) * 0.42;
    // Strict radial inset (>= 0.030 behind shell surface) to eliminate all z-fighting
    return Math.max(0.008, (shellZ - 0.036) * edgeTaper * botTaper * topTaper + 0.004);
  };

  const addSide = (side: 1 | -1) => {
    const base = positions.length / 3;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const { yBase, hw } = getPowderBounds(v);
      for (let ix = 0; ix <= segX; ix++) {
        const s = ix / segX;
        const u = s * 2 - 1;
        const x = u * hw;
        const wave = v > 0.58 ? getPowderTopWave(u) * smoothstep(0.58, 1.0, v) : 0;
        const y = yBase + wave;
        const z = getPowderZ(u, v) * side;
        positions.push(x, y, z);
        uvs.push(s, v);
      }
    }
    const row = segX + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = base + iy * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        if (side === 1) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }
    return base;
  };

  const fBase = addSide(1);
  const bBase = addSide(-1);
  const row = segX + 1;

  for (let iy = 0; iy < segY; iy++) {
    const fl0 = fBase + iy * row;
    const fl1 = fl0 + row;
    const bl0 = bBase + iy * row;
    const bl1 = bl0 + row;
    indices.push(fl0, fl1, bl1, fl0, bl1, bl0);

    const fr0 = fl0 + segX;
    const fr1 = fl1 + segX;
    const br0 = bl0 + segX;
    const br1 = bl1 + segX;
    indices.push(fr0, br1, fr1, fr0, br0, br1);
  }

  // Sealed settled top powder surface & bottom gusset cap
  for (let ix = 0; ix < segX; ix++) {
    const f0 = fBase + segY * row + ix;
    const f1 = f0 + 1;
    const b0 = bBase + segY * row + ix;
    const b1 = b0 + 1;
    indices.push(f0, f1, b1, f0, b1, b0);

    const fb0 = fBase + ix;
    const fb1 = fb0 + 1;
    const bb0 = bBase + ix;
    const bb1 = bb0 + 1;
    indices.push(fb0, bb1, fb1, fb0, bb0, bb1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved front packaging label patch strictly offset +0.020 proud of the outer shell
 * (~2mm visual clearance) to eliminate any z-fighting or flickering at 360° angles.
 */
export function createLabelPatchGeometry(segX = 40, segY = 28): THREE.BufferGeometry {
  const labelW = 1.44;
  const labelH = 0.9;
  const centerY = 0.08;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const ty = iy / segY;
    const y = centerY + (ty - 0.5) * labelH;
    const v = y / POUCH.height + 0.5;
    const hw = halfWidthAtV(v);

    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      const x = (tx - 0.5) * labelW;
      const u = Math.max(-0.98, Math.min(0.98, x / hw));
      // Explicit ~2mm clearance proud of the outer shell
      const z = pouchSurfaceZ(u, v) + 0.02;
      positions.push(x, y, z);
      uvs.push(tx, ty);
    }
  }

  const row = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function getPouchAnchorPoints() {
  return {
    ziplock: new THREE.Vector3(
      0.42,
      POUCH.zipY,
      pouchSurfaceZ(0.45, POUCH.zipY / POUCH.height + 0.5) + 0.045
    ),
    belly: new THREE.Vector3(
      -0.36,
      -0.58,
      pouchSurfaceZ(-0.38, -0.58 / POUCH.height + 0.5) + 0.038
    ),
    gusset: new THREE.Vector3(
      0.38,
      -1.14,
      pouchSurfaceZ(0.4, -1.14 / POUCH.height + 0.5) + 0.038
    ),
    pourSpout: new THREE.Vector3(0.56, 1.06, 0.06),
  };
}
