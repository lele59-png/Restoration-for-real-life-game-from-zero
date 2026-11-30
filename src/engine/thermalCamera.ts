import * as THREE from 'three';
import { DeviceId, RepairDifficulty, ThermalPalette, ThermalProbeState } from '../types/repair';
import { DEVICE_CASES } from '../data/devices';
import { BuiltDeviceAssembly } from './deviceModels';

export interface ThermalHotspot {
  partId: string;
  localOffset: THREE.Vector3;
  worldPos: THREE.Vector3;
  tempC: number;
  radius: number;
}

export interface PartThermalInfo {
  spotTempC: number;
  status: ThermalProbeState['status'];
  diagnosis: string;
}

const MAX_HOTSPOTS = 5;

const THERMAL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormalView;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const THERMAL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uHotspots[${MAX_HOTSPOTS}];
  uniform float uHotTemps[${MAX_HOTSPOTS}];
  uniform float uHotRadii[${MAX_HOTSPOTS}];
  uniform float uAmbientTemp;
  uniform float uPartBaseTemp;
  uniform float uHoverBoost;
  uniform float uPalette;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vNormalView;

  vec3 paletteIronbow(float t) {
    vec3 c0 = vec3(0.03, 0.02, 0.14); // 24C deep midnight
    vec3 c1 = vec3(0.29, 0.05, 0.45); // 40C royal purple
    vec3 c2 = vec3(0.78, 0.12, 0.22); // 58C crimson red
    vec3 c3 = vec3(0.98, 0.48, 0.05); // 75C bright orange
    vec3 c4 = vec3(0.99, 0.90, 0.30); // 88C yellow
    vec3 c5 = vec3(1.00, 1.00, 1.00); // 100C+ white hot
    if (t < 0.22) return mix(c0, c1, t / 0.22);
    if (t < 0.46) return mix(c1, c2, (t - 0.22) / 0.24);
    if (t < 0.70) return mix(c2, c3, (t - 0.46) / 0.24);
    if (t < 0.88) return mix(c3, c4, (t - 0.70) / 0.18);
    return mix(c4, c5, (t - 0.88) / 0.12);
  }

  vec3 paletteLava(float t) {
    vec3 c0 = vec3(0.04, 0.04, 0.06);
    vec3 c1 = vec3(0.45, 0.05, 0.05);
    vec3 c2 = vec3(0.88, 0.24, 0.04);
    vec3 c3 = vec3(0.99, 0.75, 0.12);
    vec3 c4 = vec3(1.00, 1.00, 0.92);
    if (t < 0.28) return mix(c0, c1, t / 0.28);
    if (t < 0.56) return mix(c1, c2, (t - 0.28) / 0.28);
    if (t < 0.82) return mix(c2, c3, (t - 0.56) / 0.26);
    return mix(c3, c4, (t - 0.82) / 0.18);
  }

  vec3 paletteArctic(float t) {
    vec3 c0 = vec3(0.03, 0.08, 0.22);
    vec3 c1 = vec3(0.04, 0.45, 0.65);
    vec3 c2 = vec3(0.18, 0.82, 0.72);
    vec3 c3 = vec3(0.98, 0.84, 0.22);
    vec3 c4 = vec3(0.98, 0.24, 0.18);
    if (t < 0.28) return mix(c0, c1, t / 0.28);
    if (t < 0.55) return mix(c1, c2, (t - 0.28) / 0.27);
    if (t < 0.80) return mix(c2, c3, (t - 0.55) / 0.25);
    return mix(c3, c4, (t - 0.80) / 0.20);
  }

  void main() {
    float temp = max(uAmbientTemp, uPartBaseTemp);

    for (int i = 0; i < ${MAX_HOTSPOTS}; i++) {
      float hTemp = uHotTemps[i];
      if (hTemp > uAmbientTemp + 0.5) {
        float dist = distance(vWorldPos, uHotspots[i]);
        float r = max(0.08, uHotRadii[i]);
        float falloff = exp(-(dist * dist) / (2.0 * r * r));
        float pulse = hTemp > 68.0 ? (1.0 + 0.025 * sin(uTime * 3.5 + float(i))) : 1.0;
        float contrib = uAmbientTemp + (hTemp * pulse - uAmbientTemp) * falloff;
        temp = max(temp, contrib);
      }
    }

    // Subtle spatial micro-variation along PCB traces
    float micro = sin(vWorldPos.x * 16.0) * cos(vWorldPos.z * 16.0) * 0.8;
    float normTemp = clamp((temp + micro - 24.0) / 76.0, 0.0, 1.0);

    vec3 col;
    if (uPalette < 0.5) {
      col = paletteIronbow(normTemp);
    } else if (uPalette < 1.5) {
      col = paletteLava(normTemp);
    } else {
      col = paletteArctic(normTemp);
    }

    // Preserve 3D component silhouette & depth via view-space normal shading
    float ndv = abs(normalize(vNormalView).z);
    float contour = 0.78 + 0.26 * ndv;
    col *= contour;

    // Hover crosshair highlight
    if (uHoverBoost > 0.5) {
      col = mix(col, vec3(0.95, 0.98, 1.0), 0.16);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createThermalMaterial(palette: ThermalPalette): THREE.ShaderMaterial {
  const hotspots: THREE.Vector3[] = [];
  const hotTemps: number[] = [];
  const hotRadii: number[] = [];
  for (let i = 0; i < MAX_HOTSPOTS; i++) {
    hotspots.push(new THREE.Vector3(0, -10, 0));
    hotTemps.push(24);
    hotRadii.push(0.35);
  }

  return new THREE.ShaderMaterial({
    uniforms: {
      uHotspots: { value: hotspots },
      uHotTemps: { value: hotTemps },
      uHotRadii: { value: hotRadii },
      uAmbientTemp: { value: 25.5 },
      uPartBaseTemp: { value: 27.0 },
      uHoverBoost: { value: 0.0 },
      uPalette: { value: palette === 'ironbow' ? 0 : palette === 'lava' ? 1 : 2 },
      uTime: { value: 0.0 },
    },
    vertexShader: THERMAL_VERTEX_SHADER,
    fragmentShader: THERMAL_FRAGMENT_SHADER,
  });
}

export interface ThermalSimulationContext {
  deviceId: DeviceId;
  difficulty: RepairDifficulty;
  cleanedParts: Set<string>;
  repairedParts: Set<string>;
  hvDischarged: boolean;
  batteryDisconnected: boolean;
  poweredOn: boolean;
  assembly: BuiltDeviceAssembly | null;
}

export interface ComputedThermalSnapshot {
  hotspots: ThermalHotspot[];
  maxBoardTempC: number;
  ambientTempC: number;
  partReadings: Map<string, PartThermalInfo>;
}

export function computeThermalSnapshot(ctx: ThermalSimulationContext): ComputedThermalSnapshot {
  const ambientTempC = ctx.difficulty === 'hard' ? 27.2 : 25.4;
  const hardBoost = ctx.difficulty === 'hard' ? 6.8 : 0;
  const partReadings = new Map<string, PartThermalInfo>();
  const hotspots: ThermalHotspot[] = [];
  const deviceCase = DEVICE_CASES[ctx.deviceId];

  const isRemoved = (partId: string) => {
    const node = ctx.assembly?.parts.get(partId);
    return node ? node.targetRemoved > 0.5 : false;
  };

  const addHotspot = (partId: string, lx: number, ly: number, lz: number, tempC: number, radius: number) => {
    const node = ctx.assembly?.parts.get(partId);
    const worldPos = new THREE.Vector3(lx, ly, lz);
    if (node) {
      worldPos.add(node.group.position);
    }
    hotspots.push({
      partId,
      localOffset: new THREE.Vector3(lx, ly, lz),
      worldPos,
      tempC,
      radius,
    });
  };

  const setReading = (
    partId: string,
    spotTempC: number,
    diagnosis: string,
    coverBlocked = false,
  ) => {
    const status: ThermalProbeState['status'] = coverBlocked
      ? 'cover_blocked'
      : spotTempC >= 65
        ? 'hotspot'
        : spotTempC >= 40
          ? 'warm'
          : 'normal';
    partReadings.set(partId, { spotTempC, status, diagnosis });
  };

  if (ctx.deviceId === 'smartphone') {
    const usbClean = ctx.cleanedParts.has('sm_usbc_board') || ctx.repairedParts.has('sm_usbc_board');
    const batReplaced = ctx.repairedParts.has('sm_battery');

    const usbTemp = usbClean ? 31.2 : 79.6 + hardBoost;
    const batTemp = batReplaced ? (ctx.poweredOn ? 35.4 : 29.8) : ctx.batteryDisconnected ? 28.4 : 48.2 + hardBoost * 0.6;
    const pmicTemp = !usbClean || !batReplaced ? 56.4 + hardBoost : ctx.poweredOn ? 39.6 : 33.0;

    addHotspot('sm_usbc_board', 0.0, 0.15, 1.35, usbTemp, 0.42);
    addHotspot('sm_mainboard', 0.36, 0.15, -0.92, pmicTemp, 0.38);
    addHotspot('sm_battery', -0.34, 0.16, -0.68, batTemp, 0.44);

    setReading(
      'sm_usbc_board',
      usbTemp,
      usbClean
        ? 'Normal (31.2°C) — Pin USB-C bersih dari korosi, tidak ada kebocoran arus.'
        : 'HOTSPOT 79.6°C! Kerak korosi pada pin VBUS menyebabkan resistansi tinggi & panas berlebih saat charger mencoba masuk.',
    );
    setReading(
      'sm_battery',
      batTemp,
      batReplaced
        ? 'Normal — Sel baterai Li-Po baru stabil tanpa beban proteksi BMS.'
        : ctx.batteryDisconnected
          ? 'Dingin karena konektor baterai telah diputus dengan aman.'
          : 'Hangat abnormal (48.2°C) pada papan proteksi BMS akibat sel baterai drop 2.08V.',
    );
    setReading(
      'sm_mainboard',
      pmicTemp,
      !usbClean
        ? 'PMIC menghangat (56.4°C) karena terus mencoba negosiasi pengisian daya yang bocor.'
        : 'Normal — Suhu kerja SoC & PMIC stabil.',
    );
    setReading(
      'sm_backcover',
      !usbClean ? 33.8 : 27.1,
      'Panel kaca belakang memantulkan sebagian radiasi IR. Buka penutup belakang untuk melihat hotspot PCB langsung!',
      !isRemoved('sm_backcover'),
    );
    setReading('sm_screws', 26.2, 'Sekrup logam dalam suhu ruang.');
  } else if (ctx.deviceId === 'laptop') {
    const fanClean = ctx.cleanedParts.has('lp_fan');
    const dieClean = ctx.cleanedParts.has('lp_cpu_die');
    const pasteApplied = ctx.repairedParts.has('lp_cpu_die');

    const cpuTemp = pasteApplied ? (ctx.poweredOn ? 52.4 : 38.6) : dieClean ? 68.5 : 98.4 + hardBoost;
    const hsTemp = pasteApplied ? 41.2 : 72.8 + hardBoost * 0.7;
    const fanTemp = fanClean ? 31.8 : 58.6 + hardBoost * 0.6;

    addHotspot('lp_cpu_die', -0.15, 0.19, -0.42, cpuTemp, 0.56);
    addHotspot('lp_heatsink', 0.25, 0.24, -0.58, hsTemp, 0.62);
    addHotspot('lp_fan', 0.95, 0.22, -0.62, fanTemp, 0.48);

    setReading(
      'lp_cpu_die',
      cpuTemp,
      pasteApplied
        ? 'Normal — Pasta termal baru menyalurkan panas CPU ke heatsink secara optimal.'
        : 'OVERHEAT KRITIS (98.4°C)! Pasta termal kering menyebabkan panas terjebak di die CPU/GPU.',
    );
    setReading(
      'lp_heatsink',
      hsTemp,
      pasteApplied
        ? 'Suhu pipa tembaga merata & sehat.'
        : 'Sirip tembaga sangat panas (72.8°C) karena aliran udara pembuangan tersumbat debu.',
    );
    setReading(
      'lp_fan',
      fanTemp,
      fanClean
        ? 'Normal — Motor kipas berputar bebas tanpa hambatan debu.'
        : 'Motor kipas hangat (58.6°C) karena bilah kipas tertahan gumpalan debu.',
    );
    setReading('lp_battery', 30.4, 'Suhu baterai 3-cell dalam batas normal.');
    setReading(
      'lp_cover',
      pasteApplied ? 29.4 : 44.2,
      'Penutup aluminium menyebarkan panas secara samar. Buka tutup bawah untuk pembacaan IR akurat pada die CPU.',
      !isRemoved('lp_cover'),
    );
    setReading('lp_screws', 26.4, 'Sekrup sasis suhu ruang.');
  } else if (ctx.deviceId === 'psu') {
    const capsFixed = ctx.repairedParts.has('psu_out_caps');
    const fuseFixed = ctx.repairedParts.has('psu_fuse');

    const capTemp = capsFixed ? 34.4 : 84.5 + hardBoost;
    const hvTemp = ctx.hvDischarged ? 26.6 : 41.2 + hardBoost * 0.5;
    const pcbTemp = capsFixed && fuseFixed ? 39.2 : 52.8 + hardBoost;
    const fuseTemp = fuseFixed ? 31.4 : 25.8;

    addHotspot('psu_out_caps', 0.85, 0.52, 0.04, capTemp, 0.52);
    addHotspot('psu_hv_cap', -0.82, 0.53, -0.45, hvTemp, 0.45);
    addHotspot('psu_pcb', 0.05, 0.45, -0.1, pcbTemp, 0.65);

    setReading(
      'psu_out_caps',
      capTemp,
      capsFixed
        ? 'Normal (34.4°C) — Elco output baru memiliki ESR rendah dan tetap dingin.'
        : 'HOTSPOT 84.5°C! Elco kembung mengalami ESR tinggi & kebocoran arus riak yang memanaskan bodinya.',
    );
    setReading(
      'psu_hv_cap',
      hvTemp,
      ctx.hvDischarged
        ? 'Aman (26.6°C) — Kapasitor primer 400V sudah dikosongkan.'
        : 'Resistor bleeder hangat (41.2°C) — Menandakan masih ada muatan 308V DC tersimpan di Elco 400V!',
    );
    setReading(
      'psu_fuse',
      fuseTemp,
      fuseFixed
        ? 'Normal — Sekring 250V 5A menghantarkan arus stabil.'
        : 'Dingin (25.8°C) — Sekring putus total (Open Circuit), tidak ada arus lewat.',
    );
    setReading('psu_pcb', pcbTemp, 'Area trafo switching & bridge rectifier dalam suhu operasional.');
    setReading(
      'psu_cover',
      28.5,
      'Casing baja memblokir radiasi IR PCB. Buka tutup baja untuk memindai Elco & trafo.',
      !isRemoved('psu_cover'),
    );
    setReading('psu_screws', 25.9, 'Sekrup casing suhu ruang.');
  } else if (ctx.deviceId === 'monitor') {
    const ledFixed = ctx.repairedParts.has('mon_led_strip');

    const ledTemp = ledFixed ? (ctx.poweredOn ? 40.8 : 29.2) : 76.4 + hardBoost;
    const driverTemp = ledFixed ? 42.5 : 71.8 + hardBoost;
    const tconTemp = 36.8 + (ledFixed ? 0 : hardBoost * 0.6);

    addHotspot('mon_led_strip', 0.26, 0.18, 0.48, ledTemp, 0.46);
    addHotspot('mon_driver_board', -0.95, 0.25, 0.0, driverTemp, 0.56);
    addHotspot('mon_tcon', 0.95, 0.24, 0.12, tconTemp, 0.42);

    setReading(
      'mon_led_strip',
      ledTemp,
      ledFixed
        ? 'Normal (40.8°C) — Ke-12 manik LED menyala seimbang dengan suhu merata.'
        : 'HOTSPOT 76.4°C pada Manik LED #4 yang terbakar & memicu putusnya rangkaian seri strip backlight!',
    );
    setReading(
      'mon_driver_board',
      driverTemp,
      ledFixed
        ? 'Normal (42.5°C) — IC Driver Backlight menyuplai arus konstan stabil.'
        : 'IC Boost Driver LIPS panas (71.8°C) karena terus mencoba menaikkan tegangan proteksi akibat strip LED putus.',
    );
    setReading('mon_tcon', tconTemp, 'Normal — IC Scaler HDMI & T-Con bekerja normal.');
    setReading(
      'mon_cover',
      27.8,
      'Penutup plastik ABS memblokir pandangan termal board LIPS & strip LED.',
      !isRemoved('mon_cover'),
    );
    setReading('mon_screws', 25.8, 'Sekrup belakang suhu ruang.');
  } else {
    // AMPLIFIER AUDIO HI-FI
    const icReflowed = ctx.repairedParts.has('amp_ic_solder');
    const potCleaned = ctx.cleanedParts.has('amp_pot');

    const icTemp = icReflowed ? (ctx.poweredOn ? 45.6 : 31.2) : 91.2 + hardBoost;
    const potTemp = potCleaned ? 27.4 : 36.4 + hardBoost * 0.5;
    const capTemp = ctx.hvDischarged ? 26.8 : 38.2 + hardBoost * 0.5;

    addHotspot('amp_ic_solder', 0.68, 0.3, -0.52, icTemp, 0.54);
    addHotspot('amp_pot', 0.15, 0.24, 0.78, potTemp, 0.36);
    addHotspot('amp_filter_caps', -0.22, 0.48, -0.15, capTemp, 0.45);

    setReading(
      'amp_ic_solder',
      icTemp,
      icReflowed
        ? 'Normal (45.6°C) — Solderan solid, panas tersalur rapi ke heatsink tanpa osilasi.'
        : 'HOTSPOT 91.2°C! Solderan pin ground retak (cold joint) membuat IC TDA2030 berosilasi dan bocor DC offset tinggi!',
    );
    setReading(
      'amp_pot',
      potTemp,
      potCleaned
        ? 'Normal — Lintasan karbon potensiometer bersih.'
        : 'Sedikit hangat (36.4°C) akibat resistansi kontak debu oksidasi.',
    );
    setReading(
      'amp_filter_caps',
      capTemp,
      ctx.hvDischarged
        ? 'Aman — Kapasitor suplai 4700µF sudah di-discharge.'
        : 'Masih tersimpan muatan ±24.6V DC — wajib discharge sebelum menyolder!',
    );
    setReading(
      'amp_cover',
      28.2,
      'Pelat aluminium memblokir pembacaan IR langsung ke IC TDA2030.',
      !isRemoved('amp_cover'),
    );
    setReading('amp_screws', 25.7, 'Sekrup pelat belakang suhu ruang.');
  }

  // Fallback for any part not explicitly set
  for (const partId of Object.keys(deviceCase.parts)) {
    if (!partReadings.has(partId)) {
      setReading(partId, ambientTempC, 'Komponen dalam suhu ruang normal.');
    }
  }

  let maxBoardTempC = ambientTempC;
  hotspots.forEach((h) => {
    if (h.tempC > maxBoardTempC) maxBoardTempC = h.tempC;
  });

  return {
    hotspots,
    maxBoardTempC,
    ambientTempC,
    partReadings,
  };
}
