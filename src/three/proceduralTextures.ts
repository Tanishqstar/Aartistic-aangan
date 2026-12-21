import * as THREE from 'three';
import { RangoliShade } from '../data/shades';

// Deterministic fast hash for repeatable procedural textures
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return v;
}

/**
 * Smooth micro-crinkle normal map for the clear LDPE/PET stand-up pouch shell,
 * so studio rim-lights bend organically across realistic plastic tension creases.
 */
export function createCrinkleNormalMap(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const diag1 = Math.sin((u * 4.2 + v * 2.6) * Math.PI * 2 + fbm(u * 6, v * 6, 3) * 2.8) * 0.14;
      const diag2 = Math.cos((u * 3.0 - v * 4.8) * Math.PI * 2 + fbm(u * 8 + 4, v * 8, 3) * 2.4) * 0.1;
      const micro = (fbm(u * 14 + 2.1, v * 14 + 7.4, 4) - 0.5) * 0.34;
      const ridge = 1.0 - Math.abs(fbm(u * 6.5 + 1.3, v * 5.0 + 2.7, 3) * 2.0 - 1.0);
      heights[y * size + x] = diag1 + diag2 + micro + ridge * 0.2;
    }
  }

  const strength = 2.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const i = (y * size + x) * 4;
      img.data[i] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1024×1024 roughness map mirroring the real Artistic Aangan pouches:
 * crystal-glossy clear center belly (roughness ~0.05) vs
 * frosted heat-sealed perimeter flanges with fine dot/diamond embossing (~0.40..0.58).
 */
export function createHeatSealRoughnessMap(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = 1 - y / size;

      const sideFlange = Math.min(u, 1 - u) < 0.086;
      const topFlange = v > 0.858;
      const bottomFlange = v < 0.066;

      const sideEdge = Math.max(0, 1 - Math.min(u, 1 - u) / 0.094);
      const topEdge = Math.max(0, (v - 0.844) / 0.028);
      const botEdge = Math.max(0, (0.076 - v) / 0.024);
      const isSeal = Math.min(1, Math.max(sideEdge * 2.5, topEdge, botEdge));

      // Fine rounded stipple emboss on frosted heat-sealed border flanges
      const stipple =
        0.5 + 0.5 * Math.sin(u * 185 * Math.PI) * Math.sin(v * 270 * Math.PI);
      let rough = 0.05 + fbm(u * 10, v * 10, 2) * 0.035;

      if (sideFlange || topFlange || bottomFlange) {
        rough = 0.38 + stipple * 0.2 + (topFlange ? 0.03 : 0);
      } else if (isSeal > 0.02) {
        rough = rough * (1 - isSeal) + (0.38 + stipple * 0.16) * isSeal;
      }

      // Embossed zip-lock track specular ridge around v = 0.806..0.842
      if (v > 0.804 && v < 0.844) {
        const zBand = Math.abs(Math.sin(((v - 0.804) / 0.04) * Math.PI * 2));
        rough = Math.min(rough, 0.06 + (1 - zBand) * 0.12);
      }

      const val = Math.round(Math.max(0, Math.min(1, rough)) * 255);
      const i = (y * size + x) * 4;
      img.data[i] = val;
      img.data[i + 1] = val;
      img.data[i + 2] = val;
      img.data[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws the intricate colorful left-edge half-mandala motif inspired directly
 * by Artistic Aangan's authentic printed pouch label (IMG_0828 close-up).
 * Drawn in isotropic coordinates inside a pre-aspect-compensated canvas context.
 */
function drawHalfMandala(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  maxR: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  const bgGlow = ctx.createRadialGradient(0, 0, maxR * 0.1, 0, 0, maxR * 1.08);
  bgGlow.addColorStop(0, 'rgba(255,255,255,0.68)');
  bgGlow.addColorStop(0.84, 'rgba(255,255,255,0.24)');
  bgGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bgGlow;
  ctx.beginPath();
  ctx.arc(0, 0, maxR * 1.08, -Math.PI / 2, Math.PI / 2);
  ctx.fill();

  const drawSemicircleFill = (r: number, fill: string) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  // Ring 1 (outermost) — coral-vermilion scalloped lotus arches
  const outerCount = 16;
  ctx.strokeStyle = '#E5354A';
  ctx.lineWidth = 3.6;
  for (let i = 0; i < outerCount; i++) {
    const a = -Math.PI * 0.52 + (i / (outerCount - 1)) * Math.PI * 1.04;
    const px = Math.cos(a) * maxR * 0.9;
    const py = Math.sin(a) * maxR * 0.9;
    ctx.beginPath();
    ctx.arc(px, py, maxR * 0.088, a - Math.PI * 0.6, a + Math.PI * 0.6);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(Math.cos(a) * maxR * 0.915, Math.sin(a) * maxR * 0.915, maxR * 0.018, 0, Math.PI * 2);
    ctx.fillStyle = '#D92A4C';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(Math.cos(a) * maxR * 1.005, Math.sin(a) * maxR * 1.005, maxR * 0.014, 0, Math.PI * 2);
    ctx.fillStyle = '#F25C43';
    ctx.fill();
  }

  // Ring 2 — bright golden-yellow lace band
  drawSemicircleFill(maxR * 0.84, '#FFE538');
  ctx.strokeStyle = '#D93B43';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, maxR * 0.84, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.stroke();

  const yellowPetals = 12;
  ctx.strokeStyle = '#1E1418';
  ctx.lineWidth = 2.8;
  for (let i = 0; i < yellowPetals; i++) {
    const a = -Math.PI * 0.49 + (i / (yellowPetals - 1)) * Math.PI * 0.98;
    const bx = Math.cos(a) * maxR * 0.72;
    const by = Math.sin(a) * maxR * 0.72;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-maxR * 0.04, -maxR * 0.055);
    ctx.quadraticCurveTo(maxR * 0.11, 0, -maxR * 0.04, maxR * 0.055);
    ctx.quadraticCurveTo(maxR * 0.01, 0, -maxR * 0.04, -maxR * 0.055);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(maxR * 0.042, 0, maxR * 0.015, 0, Math.PI * 2);
    ctx.fillStyle = '#1E1418';
    ctx.fill();
    ctx.restore();
  }

  // Ring 3 — royal purple medallion band with crisp white lotus lace
  drawSemicircleFill(maxR * 0.65, '#6C1BA8');
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.arc(0, 0, maxR * 0.65, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.stroke();

  const purpleDots = 11;
  for (let i = 0; i < purpleDots; i++) {
    const a = -Math.PI * 0.48 + (i / (purpleDots - 1)) * Math.PI * 0.96;
    ctx.save();
    ctx.translate(Math.cos(a) * maxR * 0.55, Math.sin(a) * maxR * 0.55);
    ctx.rotate(a);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-maxR * 0.045, -maxR * 0.042);
    ctx.quadraticCurveTo(maxR * 0.075, 0, -maxR * 0.045, maxR * 0.042);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(maxR * 0.025, 0, maxR * 0.016, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD166';
    ctx.fill();
    ctx.restore();
  }

  // Ring 4 — lush green scalloped crown
  drawSemicircleFill(maxR * 0.44, '#18A058');
  ctx.strokeStyle = '#FFF7D6';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI * 0.48 + (i / 9) * Math.PI * 0.96;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * maxR * 0.44, Math.sin(a) * maxR * 0.44, maxR * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = '#25BA68';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * maxR * 0.4, Math.sin(a) * maxR * 0.4, maxR * 0.014, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  }

  // Ring 5 — bright royal-blue inner bullseye
  drawSemicircleFill(maxR * 0.28, '#2864C8');
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * 0.5 + (i / 11) * Math.PI;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * maxR * 0.22, Math.sin(a) * maxR * 0.22, maxR * 0.015, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE57F';
    ctx.fill();
  }

  // Ring 6 — warm coral & aqua core center
  drawSemicircleFill(maxR * 0.145, '#F45B46');
  drawSemicircleFill(maxR * 0.085, '#3BC3D8');
  drawSemicircleFill(maxR * 0.038, '#FFD166');

  ctx.fillStyle = '#D93B43';
  for (let i = 0; i < 24; i++) {
    const a = -Math.PI * 0.5 + (i / 23) * Math.PI;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * maxR * 0.84, Math.sin(a) * maxR * 0.84, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  ry: number
) {
  ctx.beginPath();
  ctx.moveTo(x + rx, y);
  ctx.lineTo(x + w - rx, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + ry);
  ctx.lineTo(x + w, y + h - ry);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rx, y + h);
  ctx.lineTo(x + rx, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - ry);
  ctx.lineTo(x, y + ry);
  ctx.quadraticCurveTo(x, y, x + rx, y);
  ctx.closePath();
}

/**
 * Generates the authentic 2048×1024 high-DPI Artistic Aangan curved packaging label
 * (aspect-compensated for the 1.44×0.90 mesh so circles, lotus & typography stay crisp & round).
 */
export function renderLabelCanvas(
  canvas: HTMLCanvasElement,
  shade: RangoliShade,
  lotusImg: HTMLImageElement | null
) {
  const W = canvas.width; // 2048
  const H = canvas.height; // 1024
  const MESH_ASPECT = 1.44 / 0.9; // 1.6 physical aspect
  const CANVAS_ASPECT = W / H; // 2.0 texture aspect
  // Scale factor along X so virtual space has exact 1.6:1 physical ratio (circles stay round!)
  const X_COMP = CANVAS_ASPECT / MESH_ASPECT; // 1.25
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);

  const cornerRy = 96;
  const cornerRx = cornerRy * X_COMP;

  ctx.save();
  drawRoundedRectPath(ctx, 3, 3, W - 6, H - 6, cornerRx, cornerRy);
  ctx.clip();

  // Soft ivory cotton sticker base
  ctx.fillStyle = '#FDFBF8';
  ctx.fillRect(0, 0, W, H);

  // Authentic pastel watercolor washes matching ./asset/pouches/ photography
  const wash = (x: number, y: number, r: number, c0: string, c1: string) => {
    const g = ctx.createRadialGradient(x, y, r * 0.06, x, y, r);
    g.addColorStop(0, c0);
    g.addColorStop(0.6, c1);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  // Warm peach & sunny yellow top-left
  wash(W * 0.14, H * 0.14, W * 0.36, 'rgba(255, 206, 108, 0.88)', 'rgba(255, 224, 152, 0.46)');
  wash(W * 0.33, H * 0.09, W * 0.25, 'rgba(255, 238, 176, 0.72)', 'rgba(255, 232, 186, 0.24)');
  // Blush pink top-right & bottom-right
  wash(W * 0.87, H * 0.15, W * 0.34, 'rgba(247, 198, 212, 0.88)', 'rgba(247, 212, 222, 0.44)');
  wash(W * 0.88, H * 0.86, W * 0.35, 'rgba(246, 192, 208, 0.84)', 'rgba(249, 215, 224, 0.36)');
  // Diagonal sky-aqua watercolor wash across center & lower-left
  wash(W * 0.49, H * 0.56, W * 0.44, 'rgba(130, 208, 229, 0.86)', 'rgba(155, 219, 236, 0.42)');
  wash(W * 0.22, H * 0.82, W * 0.3, 'rgba(122, 204, 226, 0.82)', 'rgba(165, 225, 240, 0.3)');
  wash(W * 0.72, H * 0.43, W * 0.28, 'rgba(164, 224, 238, 0.66)', 'rgba(195, 236, 245, 0.2)');
  wash(W * 0.42, H * 0.19, W * 0.15, 'rgba(255, 255, 255, 0.52)', 'rgba(255, 255, 255, 0)');

  // Soft circular watercolor blooms (zero pixel/square specks)
  for (let i = 0; i < 48; i++) {
    const bx = hash2(i, 1.3) * W;
    const by = hash2(i, 7.9) * H;
    const br = 36 + hash2(i, 3.1) * 112;
    const palette = [
      'rgba(126,204,224,0.08)',
      'rgba(248,195,210,0.08)',
      'rgba(255,215,125,0.07)',
      'rgba(255,255,255,0.12)',
    ];
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    ctx.ellipse(bx, by, br * X_COMP, br, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enter exact isotropic virtual coordinate space (1638.4 × 1024 = exact 1.6:1 physical ratio)
  ctx.save();
  ctx.scale(X_COMP, 1);
  const VW = W / X_COMP; // 1638.4

  // Crisp intricate multi-ring half-mandala anchored neatly on left border
  drawHalfMandala(ctx, 2, H * 0.56, H * 0.465);

  const textCenterX = VW * 0.595;

  // Artistic Aangan lotus icon from ./asset/
  if (lotusImg && lotusImg.complete && lotusImg.naturalWidth > 0) {
    const markSize = 144;
    ctx.drawImage(lotusImg, textCenterX - markSize / 2, H * 0.105, markSize, markSize);
  } else {
    ctx.save();
    ctx.translate(textCenterX, H * 0.176);
    ctx.strokeStyle = '#181412';
    ctx.lineWidth = 4.6;
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(28, -22, 0, -54);
      ctx.quadraticCurveTo(-28, -22, 0, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.fillStyle = '#1E1A18';
  ctx.font = '600 18px "DM Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TM', textCenterX + 64, H * 0.13);

  // Italic "Artistic Aangan"
  ctx.textAlign = 'center';
  ctx.fillStyle = '#14232E';
  ctx.font = 'italic 500 58px "Fraunces", Georgia, serif';
  ctx.fillText('Artistic Aangan', textCenterX, H * 0.34);

  // Bold high-contrast serif "Rangoli"
  ctx.fillStyle = '#073250';
  ctx.font = '700 188px "Fraunces", Georgia, serif';
  ctx.fillText('Rangoli', textCenterX, H * 0.562);

  // Well-spaced active shade name below "Rangoli"
  ctx.fillStyle = shade.labelAccentHex;
  const labelWord = shade.labelText;
  const shadeFontSize = labelWord.length > 8 ? 82 : 96;
  ctx.font = `500 ${shadeFontSize}px "Fraunces", Georgia, serif`;
  ctx.fillText(labelWord, textCenterX, H * 0.748);

  // Refined underline ornament
  ctx.fillStyle = shade.labelAccentHex;
  ctx.globalAlpha = 0.48;
  ctx.fillRect(textCenterX - 58, H * 0.798, 116, 3);
  ctx.globalAlpha = 1;

  // Crisp "250g" (or variant weight) bottom-right corner
  ctx.textAlign = 'right';
  ctx.fillStyle = '#181513';
  const weightSize = shade.packWeight.length > 4 ? 40 : 50;
  ctx.font = `600 ${weightSize}px "DM Sans", sans-serif`;
  ctx.fillText(shade.packWeight, VW - 68, H - 56);

  ctx.restore();

  // Subtle rounded-edge paper rim vignette
  const innerShadow = ctx.createRadialGradient(
    W * 0.52,
    H * 0.48,
    W * 0.25,
    W * 0.52,
    H * 0.48,
    W * 0.6
  );
  innerShadow.addColorStop(0, 'rgba(0,0,0,0)');
  innerShadow.addColorStop(1, 'rgba(20,14,10,0.08)');
  ctx.fillStyle = innerShadow;
  ctx.fillRect(0, 0, W, H);

  ctx.restore();

  // Clean die-cut rounded-rectangle edge highlight
  ctx.save();
  drawRoundedRectPath(ctx, 3, 3, W - 6, H - 6, cornerRx, cornerRy);
  ctx.strokeStyle = 'rgba(255,255,255,0.58)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

export function createLabelTexture(
  shade: RangoliShade,
  lotusImg: HTMLImageElement | null,
  maxAnisotropy = 16
): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  renderLabelCanvas(canvas, shade, lotusImg);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(16, maxAnisotropy);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { canvas, texture };
}
