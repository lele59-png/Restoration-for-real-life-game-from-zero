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

export function createPcbUndersideTexture(
  variant: 'dark' | 'green' | 'amber' | 'matte_black',
  label: string,
  anisotropy: number,
  thtPadMarkers?: Array<{ u: number; v: number; polarity?: '-' | '+' | '' }>,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.75, 0.75);

  const palette =
    variant === 'green'
      ? { base: '#07361d', trace: '#198754', bus: '#22a367', silk: '#f1f5f9' }
      : variant === 'amber'
        ? { base: '#573610', trace: '#9b6724', bus: '#c28534', silk: '#fef3c7' }
        : variant === 'matte_black'
          ? { base: '#0a0d12', trace: '#1d2636', bus: '#2a364b', silk: '#e2e8f0' }
          : { base: '#0c131d', trace: '#1e2f47', bus: '#2b4263', silk: '#e2e8f0' };

  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, 1024, 1024);

  // Etched heavy copper bus planes
  ctx.fillStyle = palette.trace;
  ctx.beginPath();
  ctx.roundRect(42, 42, 410, 400, 18);
  ctx.roundRect(520, 42, 460, 420, 18);
  ctx.roundRect(48, 500, 926, 460, 18);
  ctx.fill();

  // Crisp 45-degree routed solder-side traces
  ctx.strokeStyle = palette.bus;
  ctx.lineWidth = 6;
  for (let i = 0; i < 40; i++) {
    const y = 52 + i * 23;
    ctx.beginPath();
    ctx.moveTo(28, y);
    const mid = 220 + ((i * 89) % 520);
    ctx.lineTo(mid, y);
    ctx.lineTo(mid + 36, y + (i % 2 === 0 ? 22 : -22));
    ctx.lineTo(996, y + (i % 2 === 0 ? 22 : -22));
    ctx.stroke();
  }

  // Grid of through-hole vias and test points
  for (let i = 0; i < 64; i++) {
    const vx = 68 + ((i * 151) % 880);
    const vy = 68 + ((i * 197) % 880);
    ctx.fillStyle = '#d4a64a';
    ctx.beginPath();
    ctx.arc(vx, vy, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(vx, vy, 3.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highlighted THT component through-hole annular copper pads + polarity silkscreen
  if (thtPadMarkers && thtPadMarkers.length > 0) {
    for (const marker of thtPadMarkers) {
      const px = marker.u * 1024;
      const py = marker.v * 1024;
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(px, py, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();

      if (marker.polarity) {
        ctx.fillStyle = marker.polarity === '-' ? '#f8fafc' : '#fca5a5';
        ctx.font = 'bold 26px "JetBrains Mono", monospace';
        ctx.fillText(marker.polarity, px + 26, py + 8);
      }
    }
  }

  ctx.fillStyle = palette.silk;
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.fillText(`${label} · BOTTOM COPPER SIDE`, 58, 982);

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

  const resolvedModel: PhoneModelId =
    osOrModel === 'android'
      ? 'redmi_note_11'
      : osOrModel === 'android_4g'
        ? 'realme_c15'
        : osOrModel === 'ios'
          ? 'iphone_15_pro'
          : osOrModel;

  const isIos = resolvedModel === 'iphone_xr' || resolvedModel === 'iphone_15_pro';

  // 1. Model-specific distinct wallpaper backgrounds
  if (resolvedModel === 'redmi_note_11') {
    // Xiaomi MIUI Twilight Blue + Coral Ribbon Aurora
    const grad = ctx.createLinearGradient(0, 0, 512, 1024);
    grad.addColorStop(0, '#071426');
    grad.addColorStop(0.45, '#1d4ed8');
    grad.addColorStop(1, '#0c2340');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);

    // Sweeping MIUI fluid coral & cyan ribbon waves
    ctx.fillStyle = 'rgba(251, 146, 60, 0.34)';
    ctx.beginPath();
    ctx.moveTo(0, 460);
    ctx.bezierCurveTo(180, 290, 340, 620, 512, 340);
    ctx.lineTo(512, 620);
    ctx.bezierCurveTo(320, 760, 140, 520, 0, 680);
    ctx.closePath();
    ctx.fill();

    const orb = ctx.createRadialGradient(360, 320, 10, 360, 320, 250);
    orb.addColorStop(0, 'rgba(34, 211, 238, 0.55)');
    orb.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, 512, 1024);
  } else if (resolvedModel === 'galaxy_a54') {
    // Samsung One UI Awesome Violet Silk Waves
    const grad = ctx.createLinearGradient(0, 0, 512, 1024);
    grad.addColorStop(0, '#1e0b36');
    grad.addColorStop(0.5, '#6d28d9');
    grad.addColorStop(1, '#2e1065');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);

    const bloomA = ctx.createRadialGradient(160, 380, 15, 160, 380, 290);
    bloomA.addColorStop(0, 'rgba(232, 121, 249, 0.55)');
    bloomA.addColorStop(0.55, 'rgba(168, 85, 247, 0.25)');
    bloomA.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = bloomA;
    ctx.fillRect(0, 0, 512, 1024);

    const bloomB = ctx.createRadialGradient(410, 650, 20, 410, 650, 260);
    bloomB.addColorStop(0, 'rgba(192, 132, 252, 0.45)');
    bloomB.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = bloomB;
    ctx.fillRect(0, 0, 512, 1024);
  } else if (resolvedModel === 'oppo_a57') {
    // OPPO ColorOS Sunset Glowing Gold Aquamorphic Horizon
    const grad = ctx.createLinearGradient(0, 0, 512, 1024);
    grad.addColorStop(0, '#361605');
    grad.addColorStop(0.45, '#b45309');
    grad.addColorStop(0.8, '#d97706');
    grad.addColorStop(1, '#451a03');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);

    const sunOrb = ctx.createRadialGradient(256, 420, 20, 256, 420, 280);
    sunOrb.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
    sunOrb.addColorStop(0.45, 'rgba(251, 113, 133, 0.32)');
    sunOrb.addColorStop(1, 'rgba(251, 113, 133, 0)');
    ctx.fillStyle = sunOrb;
    ctx.fillRect(0, 0, 512, 1024);
  } else if (resolvedModel === 'realme_c15') {
    // realme UI Geometric Marine Teal & Cyber Yellow Facets
    const grad = ctx.createLinearGradient(0, 0, 512, 1024);
    grad.addColorStop(0, '#042f2e');
    grad.addColorStop(0.55, '#0f766e');
    grad.addColorStop(1, '#022c22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
    ctx.beginPath();
    ctx.moveTo(0, 240);
    ctx.lineTo(512, 80);
    ctx.lineTo(512, 340);
    ctx.lineTo(0, 540);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(45, 212, 191, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(512, 420);
    ctx.lineTo(512, 820);
    ctx.lineTo(0, 740);
    ctx.closePath();
    ctx.fill();
  } else if (resolvedModel === 'iphone_xr') {
    // iPhone XR Iconic Coral Red Luminous 3D Bubbles
    const grad = ctx.createLinearGradient(0, 0, 512, 1024);
    grad.addColorStop(0, '#450a0a');
    grad.addColorStop(0.45, '#dc2626');
    grad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);

    const coralA = ctx.createRadialGradient(170, 330, 15, 170, 330, 210);
    coralA.addColorStop(0, 'rgba(253, 186, 116, 0.85)');
    coralA.addColorStop(0.6, 'rgba(251, 113, 133, 0.45)');
    coralA.addColorStop(1, 'rgba(251, 113, 133, 0)');
    ctx.fillStyle = coralA;
    ctx.fillRect(0, 0, 512, 1024);

    const coralB = ctx.createRadialGradient(340, 620, 15, 340, 620, 220);
    coralB.addColorStop(0, 'rgba(244, 63, 94, 0.72)');
    coralB.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = coralB;
    ctx.fillRect(0, 0, 512, 1024);
  } else {
    // iPhone 15 Pro Natural Titanium Sculpted Ribbon Wave
    const grad = ctx.createLinearGradient(0, 0, 512, 1024);
    grad.addColorStop(0, '#0c0a09');
    grad.addColorStop(0.48, '#292524');
    grad.addColorStop(1, '#1c1917');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);

    const titWave = ctx.createRadialGradient(256, 460, 18, 256, 460, 290);
    titWave.addColorStop(0, 'rgba(214, 211, 209, 0.55)');
    titWave.addColorStop(0.42, 'rgba(56, 189, 248, 0.28)');
    titWave.addColorStop(0.75, 'rgba(168, 162, 158, 0.14)');
    titWave.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = titWave;
    ctx.fillRect(0, 0, 512, 1024);
  }

  // 2. Status bar: iOS vs Android brand look
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px sans-serif';
  if (isIos) {
    ctx.textAlign = 'left';
    ctx.fillText('12:45', 38, 48);
    ctx.textAlign = 'right';
    ctx.fillText('5G  100%', 474, 48);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(
      resolvedModel === 'realme_c15' ? '4G LTE' : resolvedModel === 'oppo_a57' ? '4G+ VoLTE' : '5G Wi-Fi',
      34,
      46,
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = '#86efac';
    ctx.fillText('100% ⚡', 476, 46);
  }

  // 3. Brand Clock & OS Signature Header
  const brandSublabel =
    resolvedModel === 'redmi_note_11'
      ? 'Xiaomi HyperOS · MIUI 14'
      : resolvedModel === 'galaxy_a54'
        ? 'Samsung One UI 6 · Android'
        : resolvedModel === 'oppo_a57'
          ? 'OPPO ColorOS 13 · Android'
          : resolvedModel === 'realme_c15'
            ? 'realme UI · Android'
            : resolvedModel === 'iphone_xr'
              ? 'iOS 17 · iPhone XR'
              : 'iOS 17 · iPhone 15 Pro';

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  if (resolvedModel === 'redmi_note_11') {
    // MIUI stacked bold clock
    ctx.font = 'bold 88px sans-serif';
    ctx.fillText('12', 256, 178);
    ctx.fillStyle = '#fde68a';
    ctx.fillText('45', 256, 260);
  } else if (isIos) {
    ctx.font = 'bold 110px sans-serif';
    ctx.fillText('12:45', 256, 224);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('Isnin, 1 Disember', 256, 134);
  } else {
    ctx.font = 'bold 104px sans-serif';
    ctx.fillText('12:45', 256, 232);
  }
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(brandSublabel, 256, 304);

  // 4. OS App Grid + Brand Widgets
  if (isIos) {
    // iOS glass widget + app icon grid + frosted dock
    ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(48, 344, 416, 152, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('iOS DIAGNOSTIC PASS', 256, 392);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 20px sans-serif';
    ctx.fillText('Battery 100%  •  TrueDepth OK  •  34°C', 256, 444);

    // 4x2 iOS rounded-square icons
    const iosIcons = ['#22c55e', '#38bdf8', '#f59e0b', '#ec4899', '#6366f1', '#14b8a6', '#f97316', '#64748b'];
    iosIcons.forEach((col, i) => {
      const r = Math.floor(i / 4);
      const c = i % 4;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(66 + c * 98, 540 + r * 110, 74, 74, 18);
      ctx.fill();
    });

    // Frosted iOS bottom dock + Home Indicator pill
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.roundRect(44, 850, 424, 102, 34);
    ctx.fill();
    ['#22c55e', '#0ea5e9', '#10b981', '#ef4444'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(74 + i * 98, 868, 68, 66, 17);
      ctx.fill();
    });
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(184, 976, 144, 8, 4);
    ctx.fill();
  } else {
    // Android brand home card + Google search pill + squircle/circle icons
    ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
    ctx.strokeStyle =
      resolvedModel === 'galaxy_a54'
        ? 'rgba(192, 132, 252, 0.72)'
        : resolvedModel === 'oppo_a57'
          ? 'rgba(251, 191, 36, 0.72)'
          : resolvedModel === 'realme_c15'
            ? 'rgba(250, 204, 21, 0.78)'
            : 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(48, 344, 416, 162, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('ANDROID SYSTEM PASS', 256, 396);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 20px sans-serif';
    ctx.fillText('VBUS 5.06V  •  Touch OK  •  100%', 256, 448);

    // Search bar pill
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(52, 540, 408, 52, 26);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('G   Cari aplikasi & web...', 78, 573);
    ctx.textAlign = 'center';

    // Brand icons
    const iconRadius = resolvedModel === 'galaxy_a54' ? 24 : resolvedModel === 'realme_c15' ? 36 : 18;
    const andIcons = ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#14b8a6', '#8b5cf6', '#f97316', '#64748b'];
    andIcons.forEach((col, i) => {
      const r = Math.floor(i / 4);
      const c = i % 4;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(66 + c * 98, 628 + r * 102, 72, 72, iconRadius);
      ctx.fill();
    });

    // Android bottom dock + gesture pill
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.beginPath();
    ctx.roundRect(48, 858, 416, 94, 30);
    ctx.fill();
    ['#22c55e', '#0ea5e9', '#f59e0b', '#38bdf8'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(78 + i * 96, 875, 62, 60, iconRadius > 30 ? 30 : 18);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.roundRect(192, 976, 128, 7, 3.5);
    ctx.fill();
  }

  // Ceramic bezel & camera cutout
  const isThickBezel =
    resolvedModel === 'realme_c15' || resolvedModel === 'iphone_xr';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = isThickBezel ? 18 : 10;
  ctx.strokeRect(10, 10, 492, 1004);

  if (resolvedModel === 'iphone_xr') {
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.roundRect(126, 8, 260, 58, [0, 0, 26, 26]);
    ctx.fill();
  } else if (resolvedModel === 'iphone_15_pro') {
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.roundRect(172, 38, 168, 42, 21);
    ctx.fill();
  } else if (resolvedModel === 'realme_c15' || resolvedModel === 'oppo_a57') {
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

export function createMonitorOffScreenTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 432;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 768, 432);
  grad.addColorStop(0, '#070b12');
  grad.addColorStop(0.5, '#0c1320');
  grad.addColorStop(1, '#04070d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 432);

  // Subtle matte IPS anti-glare sheen
  ctx.fillStyle = 'rgba(148, 163, 184, 0.04)';
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(420, 0);
  ctx.lineTo(590, 0);
  ctx.lineTo(0, 260);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 758, 422);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createMonitorPoweredScreenTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 432;
  const ctx = canvas.getContext('2d')!;

  // Vivid IPS diagnostic desktop gradient
  const grad = ctx.createLinearGradient(0, 0, 768, 432);
  grad.addColorStop(0, '#082f49');
  grad.addColorStop(0.45, '#0284c7');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 432);

  const glow = ctx.createRadialGradient(384, 210, 20, 384, 210, 320);
  glow.addColorStop(0, 'rgba(125, 211, 252, 0.35)');
  glow.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 768, 432);

  // Top bar
  ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.fillRect(14, 14, 740, 36);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillText('HDMI 1 · 1920×1080 @ 75Hz', 28, 38);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4ade80';
  ctx.fillText('BACKLIGHT 100% · PASS', 740, 38);
  ctx.textAlign = 'left';

  // Color calibration bar strip
  const swatchColors = ['#ef4444', '#f59e0b', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ffffff'];
  swatchColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(42 + i * 98, 72, 90, 24);
  });

  // Main calibration & test card
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(42, 118, 684, 258, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.fillText('MONITOR DISPLAY TEST · SYSTEM PASS', 384, 174);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText('LED BACKLIGHT RAIL: +42.0V DC   |   T-CON LVDS: LOCKED', 384, 224);
  ctx.fillText('UNIFORMITY: 99.4%   |   DEAD PIXELS: 0   |   SCALER TEMP: 38°C', 384, 264);

  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('zer0 IPS CALIBRATION SUITE · READY FOR DELIVERY', 384, 326);
  ctx.textAlign = 'left';

  // Thin bezel frame
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 758, 422);

  return finalizeColorTexture(canvas, anisotropy);
}
