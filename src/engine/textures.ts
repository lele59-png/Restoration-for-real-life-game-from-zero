import * as THREE from 'three';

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
  canvas.width = 512;
  canvas.height = 512;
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
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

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
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (style === 'ios') {
    // Sleek matte charcoal-black iPhone pouch wrap with crisp light-grey safety print
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#2c313d';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 492);

    ctx.fillStyle = '#d1d5db';
    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Li-ion Battery · 3.87V 17.1Wh', 28, 72);
    ctx.fillStyle = '#9ca3af';
    ctx.font = '18px "JetBrains Mono", monospace';
    ctx.fillText('Model A2866 · 4422 mAh · Li-ion 00', 28, 106);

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
    ctx.fillStyle = '#1a212e';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 512, 56);
    ctx.fillStyle = '#090d14';
    ctx.font = 'bold 26px "Chakra Petch", sans-serif';
    ctx.fillText('LI-POLYMER · FLAGSHIP 5G CELL', 24, 38);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText('3.85V === 4500mAh / 17.3Wh', 24, 120);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Max Charge Voltage: 4.45V · Dual-Cell BMS', 24, 158);
    ctx.fillText('Unplug B2B FPC connector before servicing', 24, 192);

    // Polarity + and - pad markings near top
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText('+ VBAT', 350, 260);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('- GND', 350, 294);
  } else if (style === 'android_4g') {
    ctx.fillStyle = '#152033';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, 0, 512, 56);
    ctx.fillStyle = '#07101f';
    ctx.font = 'bold 25px "Chakra Petch", sans-serif';
    ctx.fillText('LI-ION · 4G LTE 4000mAh', 24, 38);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText('3.8V === 4000mAh / 15.2Wh', 24, 120);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Charge Limit: 4.35V · Model BN4G-40', 24, 158);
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
  os: 'android' | 'android_4g' | 'ios',
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Deep glossy OLED / IPS black screen panel
  const grad = ctx.createLinearGradient(0, 0, 512, 1024);
  grad.addColorStop(0, '#070b12');
  grad.addColorStop(0.5, '#0b101b');
  grad.addColorStop(1, '#05080d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle ceramic bezel line
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = os === 'android_4g' ? 16 : 10;
  ctx.strokeRect(10, 10, 492, 1004);

  if (os === 'ios') {
    // Dynamic Island pill & subtle TrueDepth optical glass reflections
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.roundRect(172, 38, 168, 42, 21);
    ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(308, 59, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (os === 'android_4g') {
    // Classic 4G waterdrop U-notch + thicker chin bezel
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
    // Centered AMOLED punch-hole camera
    ctx.fillStyle = '#020408';
    ctx.beginPath();
    ctx.arc(256, 46, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e40af';
    ctx.beginPath();
    ctx.arc(256, 46, 8, 0, Math.PI * 2);
    ctx.fill();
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
