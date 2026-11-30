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
  ctx.fillText('GND 1MΩ', canvas.width - 135, 76);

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
      ? { base: '#0e4a2b', trace: '#197043', silk: '#e2e8f0' }
      : variant === 'amber'
        ? { base: '#6e491c', trace: '#946628', silk: '#f8fafc' }
        : { base: '#151b24', trace: '#243040', silk: '#cbd5e1' };

  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, 1024, 1024);

  // Copper routing traces under solder mask
  ctx.strokeStyle = palette.trace;
  ctx.lineWidth = 5;
  for (let i = 0; i < 48; i++) {
    const y = 40 + i * 20;
    ctx.beginPath();
    ctx.moveTo(20, y);
    const midX = 240 + ((i * 73) % 520);
    ctx.lineTo(midX, y);
    ctx.lineTo(midX + 36, y + (i % 2 === 0 ? 22 : -22));
    ctx.lineTo(1004, y + (i % 2 === 0 ? 22 : -22));
    ctx.stroke();
  }

  // Gold / tin plated vias & test points
  for (let i = 0; i < 75; i++) {
    const vx = 60 + ((i * 137) % 900);
    const vy = 60 + ((i * 211) % 900);
    ctx.fillStyle = '#d4a64a';
    ctx.beginPath();
    ctx.arc(vx, vy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(vx, vy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Silkscreen reference outlines & labels
  ctx.strokeStyle = palette.silk;
  ctx.lineWidth = 2;
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillStyle = palette.silk;

  const refs = ['U1', 'Q1', 'Q2', 'C12', 'C14', 'F1', 'L1', 'R10', 'TP_5V', 'TP_GND'];
  refs.forEach((ref, idx) => {
    const rx = 110 + (idx % 5) * 180;
    const ry = 140 + Math.floor(idx / 5) * 380;
    ctx.strokeRect(rx, ry, 110, 68);
    ctx.fillText(ref, rx + 10, ry - 10);
  });

  ctx.fillStyle = palette.silk;
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText(label, 48, 976);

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

  // Radial vent score lines (K or + stamp)
  ctx.strokeStyle = isFaulty ? '#422006' : '#64748b';
  ctx.lineWidth = isFaulty ? 10 : 6;
  ctx.beginPath();
  ctx.moveTo(40, 128);
  ctx.lineTo(216, 128);
  ctx.moveTo(128, 40);
  ctx.lineTo(128, 216);
  ctx.stroke();

  if (isFaulty) {
    // Dried brown electrolyte leak crust
    ctx.fillStyle = 'rgba(92, 45, 12, 0.78)';
    ctx.beginPath();
    ctx.arc(128, 128, 52, 0, Math.PI * 2);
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

  // Silicon mirror die base
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(0.5, '#64748b');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  if (state === 'dry') {
    // Cracked chalky old thermal compound
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(28, 28, 200, 200);
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 4;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(30 + i * 20, 28);
      ctx.lineTo(50 + ((i * 29) % 160), 228);
      ctx.stroke();
    }
  } else if (state === 'fresh') {
    // Smooth silver thermal paste pea dot / spread
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(128, 128, 72, 64, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(118, 118, 36, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy);
}
