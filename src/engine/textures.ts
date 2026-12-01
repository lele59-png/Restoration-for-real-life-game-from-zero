import * as THREE from 'three';
import { PhoneModelId } from '../types/repair';
import { PHONE_MODELS } from '../data/phoneModels';

function finalizeColorTexture(canvas: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(canvas: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createESDMatTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Silicone ESD dark slate-teal anti-static mat
  ctx.fillStyle = '#152533';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Fine matte silicone stipple grain
  for (let i = 0; i < 2400; i++) {
    const x = (i * 197) % canvas.width;
    const y = (i * 313) % canvas.height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.016)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer raised lip shadow border
  ctx.strokeStyle = '#335975';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  // Top magnetic screw & part organizer trays
  const binW = 110;
  const binH = 74;
  ctx.lineWidth = 2;
  const binLabels = ['P2 / #000', 'M1.4 / M2', 'EMI / CLIP', 'SMD / FUSE', 'CAP / RES', 'FLEX / IC'];
  for (let i = 0; i < 6; i++) {
    const bx = 42 + i * (binW + 12);
    ctx.fillStyle = '#0f1c27';
    ctx.fillRect(bx, 34, binW, binH);
    ctx.strokeStyle = '#477699';
    ctx.strokeRect(bx, 34, binW, binH);
    ctx.fillStyle = '#89b4d4';
    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    ctx.fillText(`BIN ${i + 1}`, bx + 12, 56);
    ctx.fillStyle = '#5b8aad';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(binLabels[i], bx + 12, 84);
  }

  // Main precision metric grid area
  const gx0 = 42;
  const gy0 = 132;
  const gw = canvas.width - 84;
  const gh = canvas.height - 178;

  ctx.strokeStyle = 'rgba(123, 166, 199, 0.14)';
  ctx.lineWidth = 1;
  for (let x = gx0; x <= gx0 + gw; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, gy0);
    ctx.lineTo(x, gy0 + gh);
    ctx.stroke();
  }
  for (let y = gy0; y <= gy0 + gh; y += 32) {
    ctx.beginPath();
    ctx.moveTo(gx0, y);
    ctx.lineTo(gx0 + gw, y);
    ctx.stroke();
  }

  // Fine millimeter ticks + cm markings along bottom edge
  ctx.fillStyle = '#89b4d4';
  ctx.font = '13px "JetBrains Mono", monospace';
  for (let cm = 0; cm <= 28; cm++) {
    const rx = gx0 + cm * 32;
    if (rx > gx0 + gw) break;
    ctx.fillRect(rx, gy0 + gh - 14, 2, 14);
    if (cm < 28) {
      ctx.fillRect(rx + 16, gy0 + gh - 8, 1, 8);
    }
    if (cm % 2 === 0) {
      ctx.fillText(`${cm}`, rx + 4, gy0 + gh - 18);
    }
  }

  // Center alignment crosshairs
  const cx = gx0 + gw / 2;
  const cy = gy0 + gh / 2;
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(gx0, gy0, gw, gh);
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy);
  ctx.lineTo(cx + 24, cy);
  ctx.moveTo(cx, cy - 24);
  ctx.lineTo(cx, cy + 24);
  ctx.stroke();

  ctx.fillStyle = '#6f9bbd';
  ctx.font = 'bold 17px "Chakra Petch", sans-serif';
  ctx.fillText('ESD SAFE SILICONE MAT · 500°C SOLDER RESISTANT · 1MΩ GROUND', 44, canvas.height - 22);
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('GND SNAP 10mm', canvas.width - 184, 76);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createPcbRoughnessMap(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Matte FR4 solder mask ~ 0.68 roughness (RGB 175)
  ctx.fillStyle = '#afafaf';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle satin copper traces beneath mask (slightly glossier ~ 0.45)
  ctx.strokeStyle = '#737373';
  ctx.lineWidth = 3;
  for (let i = 0; i < 42; i++) {
    const y = 20 + i * 11.5;
    ctx.beginPath();
    ctx.moveTo(12, y);
    const mid = 110 + ((i * 37) % 260);
    ctx.lineTo(mid, y);
    ctx.lineTo(mid + 18, y + (i % 2 === 0 ? 12 : -12));
    ctx.lineTo(500, y + (i % 2 === 0 ? 12 : -12));
    ctx.stroke();
  }

  // Exposed shiny ENIG gold/tin pads ~ 0.20 roughness (RGB 52)
  ctx.fillStyle = '#343434';
  for (let i = 0; i < 72; i++) {
    const vx = 26 + ((i * 69) % 455);
    const vy = 26 + ((i * 107) % 455);
    ctx.beginPath();
    ctx.arc(vx, vy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeDataTexture(canvas, anisotropy);
}

export function createBrushedRoughnessMap(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#525252';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const v = 58 + Math.floor((Math.sin(y * 1.9) * 0.5 + 0.5) * 44);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  return finalizeDataTexture(canvas, anisotropy);
}

export function createPcbTexture(
  variant: 'dark' | 'green' | 'amber' | 'matte_black',
  label: string,
  anisotropy: number,
  extraRefs?: string[],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.75, 0.75);

  const palette =
    variant === 'green'
      ? { base: '#0b4426', pour: '#105732', trace: '#1c7d4b', silk: '#e2e8f0' }
      : variant === 'amber'
        ? { base: '#6b4619', pour: '#7d521f', trace: '#a36f2b', silk: '#f8fafc' }
        : variant === 'matte_black'
          ? { base: '#0c0f15', pour: '#131822', trace: '#202938', silk: '#cbd5e1' }
          : { base: '#101722', pour: '#172130', trace: '#28384f', silk: '#cbd5e1' };

  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, 1024, 1024);

  // Ground plane copper pours
  ctx.fillStyle = palette.pour;
  ctx.fillRect(36, 36, 420, 420);
  ctx.fillRect(540, 60, 440, 380);
  ctx.fillRect(60, 520, 890, 400);

  // High-density 45-degree differential & bus traces
  ctx.strokeStyle = palette.trace;
  ctx.lineWidth = 4;
  for (let i = 0; i < 54; i++) {
    const y = 38 + i * 17.5;
    ctx.beginPath();
    ctx.moveTo(22, y);
    const midX = 180 + ((i * 73) % 560);
    ctx.lineTo(midX, y);
    ctx.lineTo(midX + 30, y + (i % 2 === 0 ? 18 : -18));
    ctx.lineTo(1002, y + (i % 2 === 0 ? 18 : -18));
    ctx.stroke();
  }

  // Dense SMD MLCC ceramic caps & 0402/0603 resistors
  for (let i = 0; i < 90; i++) {
    const px = 64 + ((i * 179) % 880);
    const py = 72 + ((i * 127) % 840);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(px, py, 11, 9);
    ctx.fillRect(px + 20, py, 11, 9);
    ctx.fillStyle = i % 4 === 0 ? '#0f172a' : i % 3 === 0 ? '#92400e' : '#b45309';
    ctx.fillRect(px + 9, py + 1, 13, 7);
  }

  // Gold ENIG plated vias & test points
  for (let i = 0; i < 110; i++) {
    const vx = 48 + ((i * 137) % 920);
    const vy = 48 + ((i * 211) % 920);
    ctx.fillStyle = '#d4a64a';
    ctx.beginPath();
    ctx.arc(vx, vy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(vx, vy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (variant === 'amber' || variant === 'green') {
    const capPositions = [
      [760, 220],
      [760, 340],
      [220, 680],
    ];
    capPositions.forEach(([cx, cy], idx) => {
      ctx.strokeStyle = palette.silk;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = palette.silk;
      ctx.beginPath();
      ctx.arc(cx, cy, 38, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      ctx.fillText('+', cx + 18, cy - 32);
      ctx.fillText(`C${12 + idx * 2}`, cx - 18, cy + 62);
    });
  }

  // Silkscreen component outlines & custom references
  ctx.strokeStyle = palette.silk;
  ctx.lineWidth = 2;
  ctx.font = 'bold 17px "JetBrains Mono", monospace';
  ctx.fillStyle = palette.silk;

  const refs =
    extraRefs ?? ['U1', 'PMIC', 'Q1', 'F1 5A', 'L1', 'D1', 'R10', 'TP_5V', 'TP_MAIN', 'GND'];
  refs.forEach((ref, idx) => {
    const rx = 92 + (idx % 5) * 176;
    const ry = 130 + Math.floor(idx / 5) * 380;
    ctx.strokeRect(rx, ry, 108, 60);
    ctx.fillText(ref, rx + 6, ry - 9);
  });

  // Corner brass/gold mounting fiducial pads
  for (const [fx, fy] of [
    [32, 32],
    [992, 32],
    [32, 992],
    [992, 992],
  ]) {
    ctx.fillStyle = '#d4a64a';
    ctx.beginPath();
    ctx.arc(fx, fy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(fx, fy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = palette.silk;
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.fillText(label, 62, 978);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createBrushedMetalTexture(baseHex: string, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const alpha = (Math.sin(y * 0.7) * 0.5 + 0.5) * 0.085;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.fillRect(0, y, 512, 1);
  }
  return finalizeColorTexture(canvas, anisotropy);
}

export function createBatteryTexture(
  style: 'android' | 'android_4g' | 'ios' | 'laptop',
  anisotropy: number,
  phoneModelId?: PhoneModelId,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const spec = phoneModelId ? PHONE_MODELS[phoneModelId] : null;

  if (style === 'ios') {
    const mah = spec?.batteryMah ?? 4422;
    const code = spec?.batteryCode ?? 'A2866';
    const wh = ((mah * 3.85) / 1000).toFixed(2);
    // Sleek matte charcoal-black iPhone pouch wrap with crisp light-grey safety print
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#2c313d';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 492);

    ctx.fillStyle = '#d1d5db';
    ctx.font = 'bold 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Li-ion Battery · 3.85V ${wh}Wh`, 28, 72);
    ctx.fillStyle = '#9ca3af';
    ctx.font = '18px "JetBrains Mono", monospace';
    ctx.fillText(`${spec?.name ?? 'iPhone'} · ${code} · ${mah} mAh`, 28, 106);

    // Subtle warning strip & Authorized Service print
    ctx.fillStyle = '#1d222c';
    ctx.fillRect(28, 140, 456, 82);
    ctx.strokeStyle = '#3b4252';
    ctx.strokeRect(28, 140, 456, 82);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 17px "Chakra Petch", sans-serif';
    ctx.fillText('WARNING · DO NOT PUNCTURE OR INCINERATE', 42, 174);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Potential for fire or burning. Authorized Service Provider Only.', 42, 202);

    // Stretch-release pull tab arrows
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.fillText('PULL TABS ▼        CE · UKCA · UL2054', 28, 458);
  } else if (style === 'android') {
    const mah = spec?.batteryMah ?? 5000;
    const code = spec?.batteryCode ?? 'BN5D';
    const wh = ((mah * 3.87) / 1000).toFixed(1);
    const hdr =
      phoneModelId === 'galaxy_a54'
        ? '#7c3aed'
        : phoneModelId === 'oppo_a57'
          ? '#d97706'
          : '#0284c7';
    ctx.fillStyle = '#1a212e';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = hdr;
    ctx.fillRect(0, 0, 512, 56);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px "Chakra Petch", sans-serif';
    ctx.fillText(`LI-POLYMER · ${spec?.name?.toUpperCase() ?? '5G CELL'}`, 24, 38);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 23px "JetBrains Mono", monospace';
    ctx.fillText(`3.87V === ${mah}mAh / ${wh}Wh`, 24, 120);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Model ${code} · Max 4.45V · Dual-Cell BMS`, 24, 158);
    ctx.fillText('Unplug B2B FPC connector before servicing', 24, 192);

    // Polarity + and - pad markings near top
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText('+ VBAT', 350, 260);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('- GND', 350, 294);
  } else if (style === 'android_4g') {
    const mah = spec?.batteryMah ?? 6000;
    const code = spec?.batteryCode ?? 'BLP793';
    const wh = ((mah * 3.87) / 1000).toFixed(1);
    ctx.fillStyle = '#152033';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, 512, 56);
    ctx.fillStyle = '#07101f';
    ctx.font = 'bold 24px "Chakra Petch", sans-serif';
    ctx.fillText(`${spec?.name?.toUpperCase() ?? '4G MEGA'} · ${mah}mAh`, 24, 38);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 23px "JetBrains Mono", monospace';
    ctx.fillText(`3.87V === ${mah}mAh / ${wh}Wh`, 24, 120);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Charge Limit: 4.40V · Model ${code}`, 24, 158);
    ctx.fillText('Unplug FPC before touching Micro-USB board', 24, 192);

    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText('+ VBAT', 350, 260);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('- GND', 350, 294);
  } else {
    // Laptop 3-cell pack with individual cell ribs
    ctx.fillStyle = '#0d1118';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#161d29';
    ctx.fillRect(14, 14, 152, 484);
    ctx.fillRect(180, 14, 152, 484);
    ctx.fillRect(346, 14, 152, 484);

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 0, 512, 54);
    ctx.fillStyle = '#080c12';
    ctx.font = 'bold 25px "Chakra Petch", sans-serif';
    ctx.fillText('3-CELL LI-ION BATTERY PACK', 24, 37);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText('11.4V === 54Wh · 4730mAh', 24, 120);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DISCONNECT BEFORE TOUCHING HEATSINK!', 24, 165);
  }

  // Stylized recycling & no-trash icons bottom corner
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 360, 54, 54);
  ctx.strokeRect(96, 360, 54, 54);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText('Li-ion', 31, 392);
  ctx.fillText('CE', 112, 392);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createPhoneScreenTexture(
  osOrModel: 'android' | 'android_4g' | 'ios' | PhoneModelId,
  anisotropy: number,
  cracked = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.75, 0.75);

  // Deep glossy OLED / IPS black screen panel with subtle ambient gradient reflection
  const grad = ctx.createLinearGradient(0, 0, 512, 1024);
  grad.addColorStop(0, '#070b12');
  grad.addColorStop(0.45, '#0d1422');
  grad.addColorStop(1, '#05080d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle diagonal glass anti-reflective sheen
  ctx.fillStyle = 'rgba(186, 230, 253, 0.035)';
  ctx.beginPath();
  ctx.moveTo(0, 140);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 240);
  ctx.lineTo(0, 380);
  ctx.closePath();
  ctx.fill();

  if (cracked) {
    // Black-purple OLED/LCD ink bleed patches near bottom-right impact corner
    const inkGrad = ctx.createRadialGradient(356, 680, 14, 356, 680, 210);
    inkGrad.addColorStop(0, 'rgba(3, 5, 10, 0.96)');
    inkGrad.addColorStop(0.42, 'rgba(59, 7, 100, 0.58)');
    inkGrad.addColorStop(0.75, 'rgba(29, 78, 216, 0.28)');
    inkGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = inkGrad;
    ctx.fillRect(90, 420, 420, 540);

    // Dead RGB vertical glitch strips
    const glitchLines = [
      { x: 332, w: 4, col: 'rgba(34, 211, 238, 0.65)' },
      { x: 340, w: 3, col: 'rgba(244, 63, 94, 0.72)' },
      { x: 352, w: 6, col: 'rgba(163, 230, 53, 0.6)' },
      { x: 364, w: 2, col: 'rgba(255, 255, 255, 0.55)' },
    ];
    for (const gLine of glitchLines) {
      ctx.fillStyle = gLine.col;
      ctx.fillRect(gLine.x, 18, gLine.w, 988);
    }

    // Radial tempered-glass spiderweb shatter lines
    const cx = 356;
    const cy = 680;
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.lineWidth = 2.4;
    const rayAngles = [0.2, 0.65, 1.15, 1.75, 2.25, 2.75, 3.3, 3.85, 4.35, 4.9, 5.45, 5.95];
    rayAngles.forEach((ang, idx) => {
      const len = 180 + ((idx * 97) % 340);
      const midX = cx + Math.cos(ang + 0.08) * (len * 0.45);
      const midY = cy + Math.sin(ang + 0.08) * (len * 0.45);
      const endX = cx + Math.cos(ang) * len;
      const endY = cy + Math.sin(ang) * len;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(midX, midY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    });

    // Concentric fracture rings
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.45)';
    ctx.lineWidth = 1.6;
    [32, 74, 128, 195].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0.4, 5.7);
      ctx.stroke();
    });

    // Crushed white glass dust at impact epicenter
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle ceramic bezel line
  const isThickBezel =
    osOrModel === 'android_4g' || osOrModel === 'realme_c15' || osOrModel === 'iphone_xr';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = isThickBezel ? 18 : 10;
  ctx.strokeRect(10, 10, 492, 1004);

  if (osOrModel === 'iphone_xr') {
    // Classic wide iPhone XR Face ID notch + Liquid Retina chin
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.roundRect(126, 8, 260, 58, [0, 0, 26, 26]);
    ctx.fill();
    // Earpiece mesh
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(216, 24, 80, 7);
    // TrueDepth selfie lens
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(322, 34, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (osOrModel === 'ios' || osOrModel === 'iphone_15_pro') {
    // Dynamic Island pill & subtle TrueDepth optical glass reflections
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.roundRect(172, 38, 168, 42, 21);
    ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(308, 59, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (osOrModel === 'android_4g' || osOrModel === 'realme_c15' || osOrModel === 'oppo_a57') {
    // Mini-drop / Waterdrop U-notch + bottom chin bezel
    ctx.fillStyle = '#020408';
    ctx.fillRect(10, 962, 492, 52);
    ctx.beginPath();
    ctx.moveTo(212, 10);
    ctx.quadraticCurveTo(256, 84, 300, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1e40af';
    ctx.beginPath();
    ctx.arc(256, 36, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Centered AMOLED punch-hole camera (Redmi Note 11 / Galaxy A54)
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.arc(256, 46, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e40af';
    ctx.beginPath();
    ctx.arc(256, 46, 7.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy);
}

export function createPhonePoweredScreenTexture(
  osOrModel: 'android' | 'android_4g' | 'ios' | PhoneModelId,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.75, 0.75);

  const isIos = osOrModel === 'ios' || osOrModel === 'iphone_15_pro' || osOrModel === 'iphone_xr';
  const grad = ctx.createLinearGradient(0, 0, 512, 1024);
  if (isIos) {
    grad.addColorStop(0, '#0f2544');
    grad.addColorStop(0.5, '#1d4ed8');
    grad.addColorStop(1, '#091428');
  } else {
    grad.addColorStop(0, '#0a262c');
    grad.addColorStop(0.5, '#0369a1');
    grad.addColorStop(1, '#081b2e');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle wallpaper glow orb
  const orb = ctx.createRadialGradient(256, 360, 20, 256, 360, 280);
  orb.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
  orb.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, 512, 1024);

  // Status bar: Signal + 100% battery
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(isIos ? '5G' : '4G LTE', 34, 48);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4ade80';
  ctx.fillText('100% ⚡', 476, 48);

  // Lock screen digital clock
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 104px sans-serif';
  ctx.fillText('12:45', 256, 255);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '600 24px sans-serif';
  ctx.fillText('zer0 OS · RECOVERY VERIFIED', 256, 304);

  // Diagnostic pass card on lit display
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(52, 380, 408, 280, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('SYSTEM PASS · NORMAL', 256, 438);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 22px sans-serif';
  ctx.fillText('• Display & Touch       OK', 86, 496);
  ctx.fillText('• Charging / VBUS     5.06V', 86, 540);
  ctx.fillText('• Battery Health       100%', 86, 584);
  ctx.fillText('• Thermal Load         34°C', 86, 628);

  // Quick app dock
  ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.beginPath();
  ctx.roundRect(48, 860, 416, 98, 30);
  ctx.fill();
  const dockColors = ['#22c55e', '#0ea5e9', '#f59e0b', '#ec4899'];
  dockColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(78 + i * 96, 879, 64, 60, 16);
    ctx.fill();
  });

  // Ceramic bezel & camera cutout
  const isThickBezel =
    osOrModel === 'android_4g' || osOrModel === 'realme_c15' || osOrModel === 'iphone_xr';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = isThickBezel ? 18 : 10;
  ctx.strokeRect(10, 10, 492, 1004);

  if (osOrModel === 'iphone_xr') {
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.roundRect(126, 8, 260, 58, [0, 0, 26, 26]);
    ctx.fill();
  } else if (osOrModel === 'ios' || osOrModel === 'iphone_15_pro') {
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.roundRect(172, 38, 168, 42, 21);
    ctx.fill();
  } else if (osOrModel === 'android_4g' || osOrModel === 'realme_c15' || osOrModel === 'oppo_a57') {
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.moveTo(212, 10);
    ctx.quadraticCurveTo(256, 84, 300, 10);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.arc(256, 46, 15, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy);
}

export function createPhoneBackCoverTexture(
  phoneModelId: PhoneModelId,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.75, 0.75);

  if (phoneModelId === 'redmi_note_11') {
    // Twilight Blue AG frosted matte glass gradient
    const g = ctx.createLinearGradient(0, 0, 512, 1024);
    g.addColorStop(0, '#2c5588');
    g.addColorStop(0.55, '#1e3d66');
    g.addColorStop(1, '#162b4a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);
    // Frosted micro-sparkle grain
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect((i * 173) % 512, (i * 257) % 1024, 2, 2);
    }
    ctx.save();
    ctx.translate(82, 875);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = 'bold 34px "Chakra Petch", sans-serif';
    ctx.fillText('Redmi', 0, 0);
    ctx.restore();
    ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.fillText('50MP AI QUAD CAMERA', 44, 412);
  } else if (phoneModelId === 'realme_c15') {
    // Iconic Realme C15 Geometric Split Marine Blue Polycarbonate shell
    ctx.fillStyle = '#183b66';
    ctx.fillRect(0, 0, 512, 1024);
    // 3 sharp geometric diagonal facets radiating from sensor area
    ctx.fillStyle = '#1f4f87';
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.lineTo(512, 120);
    ctx.lineTo(512, 680);
    ctx.lineTo(0, 520);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#132d4f';
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.lineTo(512, 680);
    ctx.lineTo(512, 1024);
    ctx.lineTo(0, 1024);
    ctx.closePath();
    ctx.fill();

    // Subtle diagonal grip micro-lines
    ctx.strokeStyle = 'rgba(148, 197, 255, 0.08)';
    ctx.lineWidth = 2;
    for (let y = -200; y < 1200; y += 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y + 180);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(86, 865);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.8)';
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('realme', 0, 0);
    ctx.restore();
  } else if (phoneModelId === 'galaxy_a54') {
    // Awesome Violet glossy glass sheen
    const g = ctx.createLinearGradient(0, 0, 512, 1024);
    g.addColorStop(0, '#7c6fc2');
    g.addColorStop(0.5, '#6457a6');
    g.addColorStop(1, '#50458c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
    ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SAMSUNG', 256, 845);
    ctx.textAlign = 'left';
  } else if (phoneModelId === 'oppo_a57') {
    // Sunset Glowing Gold OPPO Glow crystal texture
    const g = ctx.createLinearGradient(0, 0, 512, 1024);
    g.addColorStop(0, '#d8a662');
    g.addColorStop(0.5, '#c18744');
    g.addColorStop(1, '#9c662e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = 'rgba(255, 248, 220, 0.045)';
      ctx.fillRect((i * 131) % 512, (i * 223) % 1024, 2, 2);
    }
    ctx.save();
    ctx.translate(428, 865);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.78)';
    ctx.font = 'bold 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('OPPO', 0, 0);
    ctx.restore();
  } else if (phoneModelId === 'iphone_xr') {
    // Glossy Coral Red iPhone XR back glass
    const g = ctx.createLinearGradient(0, 0, 512, 1024);
    g.addColorStop(0, '#ee6554');
    g.addColorStop(0.5, '#e25141');
    g.addColorStop(1, '#cc4133');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 400, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('iPhone', 256, 840);
    ctx.textAlign = 'left';
  } else {
    // Natural Titanium frosted matte glass (iPhone 15 Pro)
    const g = ctx.createLinearGradient(0, 0, 512, 1024);
    g.addColorStop(0, '#7c7870');
    g.addColorStop(0.5, '#68655e');
    g.addColorStop(1, '#58554f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(256, 512, 118, 0, Math.PI * 2);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, anisotropy);
}

export function createPsuSpecLabelTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, 512, 46);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px "Chakra Petch", sans-serif';
  ctx.fillText('ATX-500W 80+ · CAUTION 400V DC', 16, 31);

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 58, 484, 128);

  // Output rail table
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillText('AC INPUT: 220-240V~ 5A 50Hz', 24, 84);
  ctx.fillStyle = '#facc15';
  ctx.fillText('+12V: 38A | +5V: 20A | +3.3V: 20A', 24, 118);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px "JetBrains Mono", monospace';
  ctx.fillText('+5VSB: 2.5A | -12V: 0.3A | MAX: 500W', 24, 150);

  ctx.fillStyle = '#fca5a5';
  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DISCHARGE 400V PRIMARY ELCO BEFORE SERVICE!', 24, 224);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createAmpFaceplateTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 1024, 192);
  for (let y = 0; y < 192; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, 1024, 1);
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px "Chakra Petch", sans-serif';
  ctx.fillText('HI-FI STEREO AMPLIFIER · TDA2030', 36, 46);

  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillText('VOLUME', 385, 168);
  ctx.fillText('BASS', 535, 168);
  ctx.fillText('TREBLE', 672, 168);
  ctx.fillText('RCA L / R', 845, 168);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createMonitorDiffuserTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // White optical reflector sheet behind LED backlight bars
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let x = 32; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 320);
    ctx.stroke();
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillText('OPTICAL REFLECTOR · 24" IPS BACKLIGHT BAY', 24, 28);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createWarningLabelTexture(
  title: string,
  line1: string,
  line2: string,
  bgColor: string,
  accentColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 512, 56);

  ctx.fillStyle = '#0b0f17';
  ctx.font = 'bold 26px "Chakra Petch", sans-serif';
  ctx.fillText(title, 20, 38);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.fillText(line1, 20, 112);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(line2, 20, 165);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 248);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createCapacitorTopTexture(isFaulty: boolean, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isFaulty ? '#9a846b' : '#d5dde7';
  ctx.fillRect(0, 0, 256, 256);

  // Outer crimped aluminum rim
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, Math.PI * 2);
  ctx.stroke();

  // K-style safety vent score lines
  ctx.strokeStyle = isFaulty ? '#422006' : '#64748b';
  ctx.lineWidth = isFaulty ? 10 : 6;
  ctx.beginPath();
  ctx.moveTo(46, 128);
  ctx.lineTo(210, 128);
  ctx.moveTo(128, 46);
  ctx.lineTo(128, 210);
  ctx.moveTo(74, 74);
  ctx.lineTo(182, 182);
  ctx.stroke();

  if (isFaulty) {
    ctx.fillStyle = 'rgba(92, 45, 12, 0.85)';
    ctx.beginPath();
    ctx.arc(128, 128, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(217, 119, 6, 0.45)';
    ctx.beginPath();
    ctx.arc(146, 112, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy);
}

export function createThermalPasteTexture(
  state: 'dry' | 'clean' | 'fresh',
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(0.45, '#64748b');
  grad.addColorStop(0.55, '#94a3b8');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 24; x < 232; x += 28) {
    ctx.strokeRect(x, 24, 22, 92);
    ctx.strokeRect(x, 140, 22, 92);
  }

  if (state === 'dry') {
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(24, 24, 208, 208);
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 5;
    for (let i = 0; i < 11; i++) {
      ctx.beginPath();
      ctx.moveTo(26 + i * 20, 24);
      ctx.lineTo(44 + ((i * 31) % 170), 232);
      ctx.stroke();
    }
  } else if (state === 'fresh') {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(128, 128, 76, 66, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(116, 118, 38, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy);
}

export function createThermalCamScreenTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 82, 8, 128, 82, 110);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.25, '#f97316');
  grad.addColorStop(0.6, '#7e22ce');
  grad.addColorStop(1, '#0f0728');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 160);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 82, 18, 0, Math.PI * 2);
  ctx.moveTo(100, 82);
  ctx.lineTo(156, 82);
  ctx.moveTo(128, 54);
  ctx.lineTo(128, 110);
  ctx.stroke();

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(8, 8, 124, 24);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText('IR 84.5°C', 14, 25);

  const bar = ctx.createLinearGradient(0, 140, 0, 20);
  bar.addColorStop(0, '#1e1b4b');
  bar.addColorStop(0.5, '#ef4444');
  bar.addColorStop(1, '#fef08a');
  ctx.fillStyle = bar;
  ctx.fillRect(234, 16, 12, 128);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createCeramicResistorTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText('5W 2.2KΩ J', 22, 62);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText('HV DISCHARGE', 44, 100);

  return finalizeColorTexture(canvas, anisotropy);
}
