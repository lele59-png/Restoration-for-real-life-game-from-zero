import * as THREE from 'three';

function finalizeColorTexture(canvas: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createESDMatTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Silicone ESD dark teal-slate mat base
  ctx.fillStyle = '#182b3a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle silicone micro-grain
  ctx.fillStyle = 'rgba(255,255,255,0.015)';
  for (let i = 0; i < 1600; i++) {
    const x = (i * 197) % canvas.width;
    const y = (i * 313) % canvas.height;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer border & tray dividers
  ctx.strokeStyle = '#3b6482';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Top magnetic screw & part organizer bins
  const binW = 110;
  const binH = 74;
  ctx.lineWidth = 2;
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  for (let i = 0; i < 6; i++) {
    const bx = 42 + i * (binW + 12);
    ctx.fillStyle = '#12222f';
    ctx.fillRect(bx, 34, binW, binH);
    ctx.strokeStyle = '#477699';
    ctx.strokeRect(bx, 34, binW, binH);
    ctx.fillStyle = '#7ba6c7';
    ctx.fillText(`BIN ${i + 1}`, bx + 12, 56);
    ctx.fillStyle = '#4d7899';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(i < 2 ? 'M1.4/M2' : i < 4 ? 'SMD/CAP' : 'FLEX/IC', bx + 12, 86);
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
  }

  // Main precision metric grid area
  const gx0 = 42;
  const gy0 = 132;
  const gw = canvas.width - 84;
  const gh = canvas.height - 178;

  ctx.strokeStyle = 'rgba(123, 166, 199, 0.16)';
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

  // Ruler markings along bottom edge
  ctx.fillStyle = '#89b4d4';
  ctx.font = '13px "JetBrains Mono", monospace';
  for (let cm = 0; cm <= 28; cm++) {
    const rx = gx0 + cm * 32;
    if (rx > gx0 + gw) break;
    ctx.fillRect(rx, gy0 + gh - 12, 2, 12);
    if (cm % 2 === 0) {
      ctx.fillText(`${cm}`, rx + 4, gy0 + gh - 16);
    }
  }

  // Center crosshair & ESD label
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(gx0, gy0, gw, gh);

  ctx.fillStyle = '#6f9bbd';
  ctx.font = 'bold 18px "Chakra Petch", sans-serif';
  ctx.fillText('ESD SAFE WORKSTATION · 500°C HEAT RESISTANT MAT', 44, canvas.height - 24);
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('GND 1MΩ · SNAP', canvas.width - 172, 76);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createPcbTexture(
  variant: 'dark' | 'green' | 'amber',
  label: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const palette =
    variant === 'green'
      ? { base: '#0c4729', pour: '#115834', trace: '#1d7a49', silk: '#e2e8f0' }
      : variant === 'amber'
        ? { base: '#6e491c', pour: '#7d5422', trace: '#a1702c', silk: '#f8fafc' }
        : { base: '#121822', pour: '#182130', trace: '#28364a', silk: '#cbd5e1' };

  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle ground plane copper pours
  ctx.fillStyle = palette.pour;
  ctx.fillRect(36, 36, 420, 420);
  ctx.fillRect(540, 60, 440, 380);
  ctx.fillRect(60, 520, 890, 400);

  // Copper routing traces under solder mask (45-degree bus lines)
  ctx.strokeStyle = palette.trace;
  ctx.lineWidth = 5;
  for (let i = 0; i < 46; i++) {
    const y = 44 + i * 20;
    ctx.beginPath();
    ctx.moveTo(24, y);
    const midX = 220 + ((i * 73) % 520);
    ctx.lineTo(midX, y);
    ctx.lineTo(midX + 34, y + (i % 2 === 0 ? 22 : -22));
    ctx.lineTo(1000, y + (i % 2 === 0 ? 22 : -22));
    ctx.stroke();
  }

  // Soldered SMD resistor/capacitor pad pairs across PCB
  for (let i = 0; i < 48; i++) {
    const px = 70 + ((i * 179) % 860);
    const py = 80 + ((i * 127) % 820);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(px, py, 14, 12);
    ctx.fillRect(px + 28, py, 14, 12);
    ctx.fillStyle = i % 3 === 0 ? '#1e293b' : '#a16207';
    ctx.fillRect(px + 13, py + 1, 16, 10);
  }

  // Gold / tin plated vias & test points
  for (let i = 0; i < 80; i++) {
    const vx = 52 + ((i * 137) % 910);
    const vy = 52 + ((i * 211) % 910);
    ctx.fillStyle = '#d4a64a';
    ctx.beginPath();
    ctx.arc(vx, vy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(vx, vy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Polarity capacitor footprint circles (with hatched - side)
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

  // Silkscreen reference outlines & test points
  ctx.strokeStyle = palette.silk;
  ctx.lineWidth = 2;
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillStyle = palette.silk;

  const refs = ['U1', 'Q1', 'Q2', 'F1 5A', 'L1', 'D1', 'R10', 'TP_5V', 'TP_12V', 'TP_GND'];
  refs.forEach((ref, idx) => {
    const rx = 95 + (idx % 5) * 175;
    const ry = 135 + Math.floor(idx / 5) * 380;
    ctx.strokeRect(rx, ry, 108, 62);
    ctx.fillText(ref, rx + 8, ry - 9);
  });

  // Corner mounting fiducials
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
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText(label, 62, 976);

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
    const alpha = (Math.sin(y * 0.7) * 0.5 + 0.5) * 0.08;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.fillRect(0, y, 512, 1);
  }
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

  ctx.fillStyle = isFaulty ? '#9a846b' : '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);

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
    // Dried brown electrolyte leak crust around burst vent
    ctx.fillStyle = 'rgba(92, 45, 12, 0.82)';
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

  // Silicon mirror die base with subtle lithography reflection sheen
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(0.45, '#64748b');
  grad.addColorStop(0.55, '#94a3b8');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Inner silicon micro-die grid hints
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 24; x < 232; x += 28) {
    ctx.strokeRect(x, 24, 22, 92);
    ctx.strokeRect(x, 140, 22, 92);
  }

  if (state === 'dry') {
    // Cracked chalky old thermal compound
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
    // Smooth silver thermal paste pea dot / spread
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

  // Center measurement reticle
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 82, 18, 0, Math.PI * 2);
  ctx.moveTo(100, 82);
  ctx.lineTo(156, 82);
  ctx.moveTo(128, 54);
  ctx.lineTo(128, 110);
  ctx.stroke();

  // Temperature readout & palette bar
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
