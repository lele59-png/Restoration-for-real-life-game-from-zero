import * as THREE from 'three';

export interface CharacterFaceTextureOptions {
  skinHex: number;
  hairHex: number;
  accentHex?: number;
  isFemale?: boolean;
  isTechnician?: boolean;
  seed?: number;
}

export interface ShirtTextureOptions {
  shirtHex: number;
  accentHex: number;
  isTechnician?: boolean;
  isFemale?: boolean;
}

function hexNumToRgb(hex: number): { r: number; g: number; b: number } {
  const clean = Math.max(0, Math.min(0xffffff, Math.round(hex)));
  return {
    r: (clean >> 16) & 0xff,
    g: (clean >> 8) & 0xff,
    b: clean & 0xff,
  };
}

function rgbToCss(r: number, g: number, b: number, alpha = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return alpha >= 1
    ? `rgb(${cr}, ${cg}, ${cb})`
    : `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
}

function shadeRgb(
  base: { r: number; g: number; b: number },
  deltaR: number,
  deltaG: number,
  deltaB: number,
) {
  return {
    r: Math.max(0, Math.min(255, base.r + deltaR)),
    g: Math.max(0, Math.min(255, base.g + deltaG)),
    b: Math.max(0, Math.min(255, base.b + deltaB)),
  };
}

function mixRgb(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
  t: number,
) {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

function makePrng(seed: number) {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function hashStringSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generates a realistic 512x512 equirectangular face & head skin texture.
 * Designed for SphereGeometry(r, segW, segH, -Math.PI / 2, Math.PI * 2) so u = 0.5 (x = 256)
 * aligns directly with local +Z (front of face), and v = 0.5 (y = 256) sits at eye level.
 */
export function createRealisticFaceTexture(
  opts: CharacterFaceTextureOptions,
): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const rand = makePrng(opts.seed ?? 42);
  const baseSkin = hexNumToRgb(opts.skinHex);
  const hairRgb = hexNumToRgb(opts.hairHex);
  const highlightSkin = shadeRgb(baseSkin, 24, 18, 12);
  const shadowSkin = shadeRgb(baseSkin, -32, -34, -30);
  const warmBlush = mixRgb(baseSkin, { r: 214, g: 92, b: 92 }, opts.isFemale ? 0.34 : 0.22);

  // 1. Base skin tone + subsurface radial gradient centered on face
  ctx.fillStyle = rgbToCss(baseSkin.r, baseSkin.g, baseSkin.b);
  ctx.fillRect(0, 0, W, H);

  // Subtle side-of-head & jawline ambient shadow
  const sideGrad = ctx.createLinearGradient(0, 0, W, 0);
  sideGrad.addColorStop(0, rgbToCss(shadowSkin.r, shadowSkin.g, shadowSkin.b, 0.38));
  sideGrad.addColorStop(0.28, rgbToCss(baseSkin.r, baseSkin.g, baseSkin.b, 0));
  sideGrad.addColorStop(0.5, rgbToCss(highlightSkin.r, highlightSkin.g, highlightSkin.b, 0.24));
  sideGrad.addColorStop(0.72, rgbToCss(baseSkin.r, baseSkin.g, baseSkin.b, 0));
  sideGrad.addColorStop(1, rgbToCss(shadowSkin.r, shadowSkin.g, shadowSkin.b, 0.38));
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, W, H);

  // Under-chin & neck shadow gradient
  const vertGrad = ctx.createLinearGradient(0, 120, 0, H);
  vertGrad.addColorStop(0, rgbToCss(highlightSkin.r, highlightSkin.g, highlightSkin.b, 0.22));
  vertGrad.addColorStop(0.45, rgbToCss(baseSkin.r, baseSkin.g, baseSkin.b, 0));
  vertGrad.addColorStop(0.84, rgbToCss(shadowSkin.r, shadowSkin.g, shadowSkin.b, 0.36));
  vertGrad.addColorStop(1, rgbToCss(shadowSkin.r - 18, shadowSkin.g - 18, shadowSkin.b - 15, 0.6));
  ctx.fillStyle = vertGrad;
  ctx.fillRect(0, 120, W, H - 120);

  // Fine natural skin grain/pores (organic surface variation)
  for (let i = 0; i < 1100; i++) {
    const px = rand() * W;
    const py = 120 + rand() * 340;
    const isLight = rand() > 0.5;
    const col = isLight ? highlightSkin : shadowSkin;
    ctx.fillStyle = rgbToCss(col.r, col.g, col.b, 0.045);
    ctx.fillRect(px, py, 2, 2);
  }

  // 2. Anatomical Facial Plane Modeling (forehead, temples, cheekbones, sub-malar hollow, jawline)
  const paintSoftGlow = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    col: { r: number; g: number; b: number },
    alpha: number,
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
    g.addColorStop(0, rgbToCss(col.r, col.g, col.b, alpha));
    g.addColorStop(1, rgbToCss(col.r, col.g, col.b, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Temple & lateral jaw plane shadows (gives sculpted non-round silhouette depth)
  paintSoftGlow(188, 224, 18, 38, shadowSkin, 0.36);
  paintSoftGlow(324, 224, 18, 38, shadowSkin, 0.36);
  paintSoftGlow(192, 344, 22, 46, shadowSkin, 0.42);
  paintSoftGlow(320, 344, 22, 46, shadowSkin, 0.42);

  // Forehead bone plane highlight
  paintSoftGlow(256, 194, 34, 28, highlightSkin, 0.44);
  // Zygomatic cheekbone highlights + warm subsurface tone
  paintSoftGlow(215, 280, 17, 13, highlightSkin, 0.34);
  paintSoftGlow(297, 280, 17, 13, highlightSkin, 0.34);
  paintSoftGlow(216, 294, 20, 20, warmBlush, 0.32);
  paintSoftGlow(296, 294, 20, 20, warmBlush, 0.32);
  // Sub-malar cheek hollow shadow beneath cheekbones
  paintSoftGlow(212, 326, 16, 26, shadowSkin, 0.28);
  paintSoftGlow(300, 326, 16, 26, shadowSkin, 0.28);
  // Recessed eye-socket & brow-ridge modeling
  paintSoftGlow(232, 252, 18, 22, shadowSkin, 0.42);
  paintSoftGlow(280, 252, 18, 22, shadowSkin, 0.42);
  paintSoftGlow(233, 232, 13, 8, highlightSkin, 0.28);
  paintSoftGlow(279, 232, 13, 8, highlightSkin, 0.28);
  // Subtle nasolabial fold lines
  ctx.strokeStyle = rgbToCss(shadowSkin.r - 12, shadowSkin.g - 14, shadowSkin.b - 12, 0.22);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(244, 304);
  ctx.quadraticCurveTo(234, 324, 232, 345);
  ctx.moveTo(268, 304);
  ctx.quadraticCurveTo(278, 324, 280, 345);
  ctx.stroke();
  // Chin highlight & jawline crisp shadow border
  paintSoftGlow(256, 386, 15, 18, highlightSkin, 0.32);
  ctx.strokeStyle = rgbToCss(shadowSkin.r - 24, shadowSkin.g - 24, shadowSkin.b - 22, 0.38);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(192, 338);
  ctx.quadraticCurveTo(212, 396, 256, 412);
  ctx.quadraticCurveTo(300, 396, 320, 338);
  ctx.stroke();

  // Subtle freckles for some characters
  if (!opts.isTechnician && rand() < 0.25) {
    ctx.fillStyle = rgbToCss(shadowSkin.r - 18, shadowSkin.g - 22, shadowSkin.b - 22, 0.32);
    for (let f = 0; f < 16; f++) {
      const side = f % 2 === 0 ? -1 : 1;
      const fx = 256 + side * (14 + rand() * 24);
      const fy = 282 + rand() * 22;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.1 + rand() * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Hairline & Back-of-head hairline fade (covers top & back of sphere smoothly)
  const hairTopGrad = ctx.createLinearGradient(0, 0, 0, 195);
  hairTopGrad.addColorStop(0, rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 1));
  hairTopGrad.addColorStop(0.76, rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0.96));
  hairTopGrad.addColorStop(1, rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0));
  ctx.fillStyle = hairTopGrad;
  ctx.fillRect(0, 0, W, 195);

  // Back of head hair coverage (left & right edges of texture map u < 0.19 and u > 0.81)
  const backGradL = ctx.createLinearGradient(0, 0, 125, 0);
  backGradL.addColorStop(0, rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0.98));
  backGradL.addColorStop(0.62, rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0.85));
  backGradL.addColorStop(1, rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0));
  ctx.fillStyle = backGradL;
  ctx.fillRect(0, 0, 125, 360);

  const backGradR = ctx.createLinearGradient(W, 0, W - 125, 0);
  backGradR.addColorStop(0, rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0.98));
  backGradR.addColorStop(0.62, rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0.85));
  backGradR.addColorStop(1, rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0));
  ctx.fillStyle = backGradR;
  ctx.fillRect(W - 125, 0, 125, 360);

  // Sideburn accents near ears (x ~ 142 and x ~ 370)
  if (!opts.isFemale) {
    ctx.fillStyle = rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0.55);
    ctx.fillRect(148, 200, 12, 62);
    ctx.fillRect(352, 200, 12, 62);
  }

  // Subtle ear inner shadow at u = 0.25 (x = 128) & u = 0.75 (x = 384)
  paintSoftGlow(130, 268, 12, 26, shadowSkin, 0.5);
  paintSoftGlow(382, 268, 12, 26, shadowSkin, 0.5);

  // 4. Nose bridge highlight + nostrils + philtrum shading (center x = 256)
  // Remember on equirectangular sphere map: horizontal pixel scale is 2x vertical angular density (1px X = 2px Y).
  paintSoftGlow(256, 274, 6, 28, highlightSkin, 0.45);
  paintSoftGlow(247, 280, 4, 24, shadowSkin, 0.26);
  paintSoftGlow(265, 280, 4, 24, shadowSkin, 0.26);
  paintSoftGlow(256, 304, 12, 11, shadowSkin, 0.34); // under-nose shadow
  paintSoftGlow(256, 297, 8, 9, highlightSkin, 0.35); // nose tip shine
  // Nostril accents
  ctx.fillStyle = rgbToCss(shadowSkin.r - 36, shadowSkin.g - 38, shadowSkin.b - 36, 0.55);
  ctx.beginPath();
  ctx.ellipse(251, 304, 2.2, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(261, 304, 2.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Philtrum dip
  paintSoftGlow(256, 320, 3.5, 11, shadowSkin, 0.25);

  // 5. Realistic Eyes (left eye center x = 232, right eye center x = 280, y = 254)
  // Horizontal radius vs vertical radius ~ 1 : 2 so spherical UV projection renders crisp natural eyes!
  const irisPalette = [
    { outer: '#2f1e14', inner: '#6b4226' },
    { outer: '#1d1410', inner: '#4a2c1d' },
    { outer: '#1e293b', inner: '#475569' },
    { outer: '#27301e', inner: '#556b2f' },
  ];
  const irisTone = opts.isTechnician
    ? irisPalette[0]
    : irisPalette[Math.floor(rand() * irisPalette.length)];

  const drawEye = (ex: number, ey: number, isLeft: boolean) => {
    // Eye white (sclera) clipped almond shape
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex - 13, ey + 1);
    ctx.quadraticCurveTo(ex, ey - 14, ex + 13, ey + 1);
    ctx.quadraticCurveTo(ex, ey + 12, ex - 13, ey + 1);
    ctx.closePath();
    ctx.clip();

    const scleraGrad = ctx.createRadialGradient(ex, ey - 1, 2, ex, ey, 14);
    scleraGrad.addColorStop(0, '#ffffff');
    scleraGrad.addColorStop(0.72, '#f1f5f9');
    scleraGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = scleraGrad;
    ctx.fillRect(ex - 15, ey - 16, 30, 32);

    // Subtle upper eyelid cast shadow across sclera & iris
    const lidShadow = ctx.createLinearGradient(ex, ey - 14, ex, ey - 2);
    lidShadow.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    lidShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = lidShadow;
    ctx.fillRect(ex - 15, ey - 14, 30, 14);

    // Iris (aspect 1 : 1.9 for sphere UV correction)
    ctx.save();
    ctx.translate(ex, ey - 1);
    ctx.scale(1, 1.85);
    const irisGrad = ctx.createRadialGradient(0, 0, 1.4, 0, 0, 6.2);
    irisGrad.addColorStop(0, '#09090b');
    irisGrad.addColorStop(0.42, irisTone.inner);
    irisGrad.addColorStop(0.84, irisTone.outer);
    irisGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#05070b';
    ctx.beginPath();
    ctx.arc(0, 0, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Specular catchlight highlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(isLeft ? 1.8 : 1.6, -1.9, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(-1.6, 1.8, 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // Upper eyelash border + crease line
    ctx.strokeStyle = opts.isFemale ? '#09090b' : '#18181b';
    ctx.lineWidth = opts.isFemale ? 2.6 : 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 13, ey + 1);
    ctx.quadraticCurveTo(ex, ey - 14.5, ex + 13, ey + 1);
    ctx.stroke();

    // Upper eyelid crease
    ctx.strokeStyle = rgbToCss(shadowSkin.r - 22, shadowSkin.g - 24, shadowSkin.b - 22, 0.45);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ex - 11, ey - 8);
    ctx.quadraticCurveTo(ex, ey - 20, ex + 11, ey - 8);
    ctx.stroke();

    // Soft lower lash hint
    ctx.strokeStyle = rgbToCss(shadowSkin.r - 18, shadowSkin.g - 20, shadowSkin.b - 18, 0.42);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ex - 10, ey + 5);
    ctx.quadraticCurveTo(ex, ey + 12, ex + 10, ey + 5);
    ctx.stroke();
  };

  drawEye(233, 254, true);
  drawEye(279, 254, false);

  // 6. Eyebrows with natural hair strokes
  const drawBrow = (bx: number, by: number, dir: number) => {
    ctx.strokeStyle = rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, 0.92);
    ctx.lineCap = 'round';
    ctx.lineWidth = opts.isFemale ? 3.2 : 4.4;
    ctx.beginPath();
    ctx.moveTo(bx - 12 * dir, by + 3);
    ctx.quadraticCurveTo(bx + 2 * dir, by - 8, bx + 13 * dir, by + 1);
    ctx.stroke();
  };
  drawBrow(233, 224, 1);
  drawBrow(279, 224, -1);

  // 7. Realistic Shaded Lips & Subtle Friendly Smile (center x = 256, y = 338)
  const upperLipCol = opts.isFemale
    ? mixRgb(baseSkin, { r: 175, g: 72, b: 84 }, 0.62)
    : mixRgb(baseSkin, { r: 158, g: 82, b: 78 }, 0.46);
  const lowerLipCol = opts.isFemale
    ? mixRgb(baseSkin, { r: 196, g: 88, b: 98 }, 0.56)
    : mixRgb(baseSkin, { r: 176, g: 96, b: 92 }, 0.42);

  // Upper lip with cupid's bow
  ctx.fillStyle = rgbToCss(upperLipCol.r, upperLipCol.g, upperLipCol.b, 0.92);
  ctx.beginPath();
  ctx.moveTo(239, 338);
  ctx.quadraticCurveTo(249, 327, 256, 332);
  ctx.quadraticCurveTo(263, 327, 273, 338);
  ctx.quadraticCurveTo(256, 342, 239, 338);
  ctx.closePath();
  ctx.fill();

  // Lower lip
  ctx.fillStyle = rgbToCss(lowerLipCol.r, lowerLipCol.g, lowerLipCol.b, 0.9);
  ctx.beginPath();
  ctx.moveTo(240, 339);
  ctx.quadraticCurveTo(256, 357, 272, 339);
  ctx.quadraticCurveTo(256, 343, 240, 339);
  ctx.closePath();
  ctx.fill();

  // Lower lip soft sheen + under-lip shadow
  paintSoftGlow(256, 345, 7, 4, { r: 255, g: 235, b: 235 }, 0.25);
  paintSoftGlow(256, 358, 9, 6, shadowSkin, 0.34);

  // Smile parting line & subtle corner dimples
  ctx.strokeStyle = rgbToCss(shadowSkin.r - 58, shadowSkin.g - 66, shadowSkin.b - 64, 0.72);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(238, 337);
  ctx.quadraticCurveTo(256, 344, 274, 337);
  ctx.stroke();

  // 8. Optional light facial stubble on some male customers & technician
  if (!opts.isFemale && (opts.isTechnician || rand() < 0.45)) {
    ctx.fillStyle = rgbToCss(hairRgb.r, hairRgb.g, hairRgb.b, opts.isTechnician ? 0.14 : 0.11);
    for (let s = 0; s < 380; s++) {
      const angle = (rand() - 0.5) * 1.9;
      const sx = 256 + Math.sin(angle) * (12 + rand() * 34);
      const sy = 330 + rand() * 82;
      if (sy > 330 && sy < 356 && Math.abs(sx - 256) < 19) continue;
      ctx.fillRect(sx, sy, 1.3, 1.8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates realistic textured shirt / technician uniform CanvasTexture.
 */
export function createClothingShirtTexture(opts: ShirtTextureOptions): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const base = hexNumToRgb(opts.shirtHex);
  const accent = hexNumToRgb(opts.accentHex);
  const dark = shadeRgb(base, -26, -26, -26);
  const light = shadeRgb(base, 20, 20, 20);

  ctx.fillStyle = rgbToCss(base.r, base.g, base.b);
  ctx.fillRect(0, 0, S, S);

  // Woven pique / cotton cross-weave
  ctx.strokeStyle = rgbToCss(dark.r, dark.g, dark.b, 0.16);
  ctx.lineWidth = 1;
  for (let i = 0; i < S; i += 4) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }
  ctx.strokeStyle = rgbToCss(light.r, light.g, light.b, 0.11);
  for (let i = 0; i < S; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
  }

  // Natural torso vertical shading + side seams
  const grad = ctx.createLinearGradient(0, 0, S, 0);
  grad.addColorStop(0, rgbToCss(dark.r, dark.g, dark.b, 0.35));
  grad.addColorStop(0.5, rgbToCss(light.r, light.g, light.b, 0.14));
  grad.addColorStop(1, rgbToCss(dark.r, dark.g, dark.b, 0.35));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Subtle fabric fold wrinkles near waist & chest
  ctx.strokeStyle = rgbToCss(dark.r, dark.g, dark.b, 0.25);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(46, 170);
  ctx.quadraticCurveTo(128, 184, 210, 168);
  ctx.moveTo(58, 210);
  ctx.quadraticCurveTo(128, 222, 198, 208);
  ctx.stroke();

  if (opts.isTechnician) {
    // Center zip / workshop jacket placket
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(123, 24, 10, 232);
    ctx.strokeStyle = rgbToCss(accent.r, accent.g, accent.b, 0.85);
    ctx.lineWidth = 2;
    ctx.strokeRect(124, 24, 8, 232);

    // Chest workshop utility pocket & amber stripe
    ctx.fillStyle = rgbToCss(dark.r - 12, dark.g - 12, dark.b - 10, 0.9);
    ctx.fillRect(154, 72, 54, 58);
    ctx.fillStyle = rgbToCss(accent.r, accent.g, accent.b, 0.95);
    ctx.fillRect(154, 72, 54, 7);

    // Crisp zer0 TECH emblem patch on right chest (viewer's left)
    ctx.fillStyle = '#090d16';
    ctx.fillRect(46, 74, 62, 26);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.strokeRect(46, 74, 62, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('zer0', 67, 87);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('+', 96, 87);
  } else {
    // Casual collar V-placket + breast pocket accent
    ctx.fillStyle = rgbToCss(dark.r - 14, dark.g - 14, dark.b - 14, 0.55);
    ctx.beginPath();
    ctx.moveTo(106, 0);
    ctx.lineTo(128, 36);
    ctx.lineTo(150, 0);
    ctx.closePath();
    ctx.fill();

    // Accent trim stripe on chest
    ctx.fillStyle = rgbToCss(accent.r, accent.g, accent.b, 0.72);
    ctx.fillRect(42, 82, 34, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates realistic denim / chino pants fabric CanvasTexture.
 */
export function createClothingPantsTexture(pantsHex: number): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const base = hexNumToRgb(pantsHex);
  const dark = shadeRgb(base, -22, -22, -22);
  const light = shadeRgb(base, 18, 18, 18);

  ctx.fillStyle = rgbToCss(base.r, base.g, base.b);
  ctx.fillRect(0, 0, S, S);

  // Diagonal denim twill weave
  ctx.strokeStyle = rgbToCss(light.r, light.g, light.b, 0.13);
  ctx.lineWidth = 1.5;
  for (let i = -S; i < S * 2; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S, S);
    ctx.stroke();
  }

  // Subtle side seam & knee fade
  ctx.strokeStyle = rgbToCss(dark.r, dark.g, dark.b, 0.45);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, S);
  ctx.stroke();

  const kneeFade = ctx.createRadialGradient(128, 132, 10, 128, 132, 74);
  kneeFade.addColorStop(0, rgbToCss(light.r, light.g, light.b, 0.22));
  kneeFade.addColorStop(1, rgbToCss(light.r, light.g, light.b, 0));
  ctx.fillStyle = kneeFade;
  ctx.fillRect(0, 0, S, S);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates organic skin texture for hands, forearms, and neck.
 */
export function createLimbSkinTexture(skinHex: number): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const base = hexNumToRgb(skinHex);
  const warm = shadeRgb(base, 14, 6, 2);
  const shade = shadeRgb(base, -18, -20, -18);

  const g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, rgbToCss(warm.r, warm.g, warm.b));
  g.addColorStop(0.55, rgbToCss(base.r, base.g, base.b));
  g.addColorStop(1, rgbToCss(shade.r, shade.g, shade.b));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  const rand = makePrng(skinHex & 0xffff);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = rgbToCss(shade.r, shade.g, shade.b, 0.05);
    ctx.fillRect(rand() * S, rand() * S, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates sneaker / workshop shoe texture with midsole & lace detail.
 */
export function createShoeTexture(accentHex: number): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const accent = hexNumToRgb(accentHex);
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, S, S);

  // Textured mesh upper
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < S; i += 6) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }

  // Accent side stripe
  ctx.fillStyle = rgbToCss(accent.r, accent.g, accent.b, 0.85);
  ctx.fillRect(0, 74, S, 10);

  // Rubber white/gray sole band
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 96, S, 32);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 96, S, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
