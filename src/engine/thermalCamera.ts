import * as THREE from 'three';
import { AppLanguage, DeviceId, PhoneFaultType, RepairDifficulty, ThermalPalette, ThermalProbeState } from '../types/repair';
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
  phoneFault?: PhoneFaultType;
  difficulty: RepairDifficulty;
  language?: AppLanguage;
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

const pickLang = (lang: AppLanguage, ms: string, id: string, en: string): string =>
  lang === 'en' ? en : lang === 'id' ? id : ms;

export function computeThermalSnapshot(ctx: ThermalSimulationContext): ComputedThermalSnapshot {
  const lang: AppLanguage = ctx.language ?? 'ms';
  const ambientTempC =
    ctx.difficulty === 'expert' ? 28.0 : ctx.difficulty === 'hard' ? 27.2 : 25.4;
  const hardBoost = ctx.difficulty === 'expert' ? 9.2 : ctx.difficulty === 'hard' ? 6.8 : 0;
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

  if (ctx.deviceId === 'smartphone_android') {
    const fault = ctx.phoneFault ?? 'swollen_battery';
    const usbDone = ctx.cleanedParts.has('sm_usbc_board') || ctx.repairedParts.has('sm_usbc_board');
    const batDone = ctx.repairedParts.has('sm_battery');
    const lcdDone = ctx.repairedParts.has('sm_lcd');
    const pwrDone = ctx.cleanedParts.has('sm_power_btn') || ctx.repairedParts.has('sm_power_btn');
    const mbDone = ctx.repairedParts.has('sm_mainboard');

    const usbTemp = fault === 'charging_port' ? (usbDone ? 31.2 : 84.5 + hardBoost) : usbDone ? 31.0 : 54.0;
    const batTemp = fault === 'swollen_battery'
      ? (batDone ? (ctx.poweredOn ? 34.8 : 29.5) : ctx.batteryDisconnected ? 31.2 : 66.8 + hardBoost * 0.6)
      : batDone ? 33.4 : 41.2;
    const pmicTemp = fault === 'mainboard_short'
      ? (mbDone ? (ctx.poweredOn ? 39.2 : 31.5) : 92.4 + hardBoost)
      : fault === 'broken_trace'
        ? (mbDone ? (ctx.poweredOn ? 38.4 : 31.2) : 33.4)
        : (!usbDone || !batDone ? 55.2 + hardBoost * 0.5 : ctx.poweredOn ? 39.6 : 33.0);
    const lcdTemp = fault === 'lcd_broken' ? (lcdDone ? 31.5 : 64.2 + hardBoost * 0.4) : 29.0;
    const pwrTemp = fault === 'power_button' ? (pwrDone ? 28.4 : 53.6 + hardBoost * 0.4) : 27.5;

    addHotspot('sm_usbc_board', 0.0, 0.15, 1.35, usbTemp, 0.42);
    addHotspot('sm_mainboard', 0.22, 0.17, -0.94, pmicTemp, 0.44);
    addHotspot('sm_battery', -0.34, 0.16, 0.1, batTemp, 0.48);
    if (fault === 'lcd_broken') addHotspot('sm_lcd', -0.68, 0.15, 0.55, lcdTemp, 0.4);
    if (fault === 'power_button') addHotspot('sm_power_btn', 0.85, 0.15, -0.34, pwrTemp, 0.36);

    setReading(
      'sm_usbc_board',
      usbTemp,
      usbDone
        ? pickLang(
            lang,
            'Normal (31.2°C) — Pin USB-C bersih daripada kakisan, tiada kebocoran arus.',
            'Normal (31.2°C) — Pin USB-C bersih dari korosi, tidak ada kebocoran arus.',
            'Normal (31.2°C) — USB-C pins free of corrosion with zero current leakage.',
          )
        : pickLang(
            lang,
            `HOTSPOT ${usbTemp.toFixed(1)}°C! Kerak kakisan pada pin VBUS menyebabkan rintangan tinggi & haba melampau.`,
            `HOTSPOT ${usbTemp.toFixed(1)}°C! Kerak korosi pada pin VBUS menyebabkan resistansi tinggi & panas berlebih.`,
            `HOTSPOT ${usbTemp.toFixed(1)}°C! VBUS pin corrosion creates high resistance & excess heat.`,
          ),
    );
    setReading(
      'sm_battery',
      batTemp,
      batDone
        ? pickLang(
            lang,
            'Normal — Sel bateri Li-Po baharu stabil tanpa haba berlebihan.',
            'Normal — Sel baterai Li-Po baru stabil tanpa panas berlebih.',
            'Normal — New Li-Po cell stable with nominal thermal profile.',
          )
        : ctx.batteryDisconnected
          ? pickLang(
              lang,
              'Suhu menurun selepas penyambung bateri dicabut dengan selamat.',
              'Suhu menurun setelah konektor baterai dicabut dengan aman.',
              'Cooling down after battery FPC connector was safely unplugged.',
            )
          : pickLang(
              lang,
              `Hangat abnormal (${batTemp.toFixed(1)}°C) akibat rintangan dalaman sel bateri tinggi / mengembung.`,
              `Hangat abnormal (${batTemp.toFixed(1)}°C) akibat resistansi internal sel baterai tinggi / kembung.`,
              `Abnormally warm (${batTemp.toFixed(1)}°C) from swollen cell internal resistance.`,
            ),
    );
    setReading(
      'sm_mainboard',
      pmicTemp,
      fault === 'mainboard_short' && !mbDone
        ? pickLang(
            lang,
            `KRITIKAL ${pmicTemp.toFixed(1)}°C! Litar pintas VPH_PWR memanaskan IC PMIC secara mendadak!`,
            `KRITIS ${pmicTemp.toFixed(1)}°C! Short jalur VPH_PWR memanaskan IC PMIC secara ekstrem!`,
            `CRITICAL ${pmicTemp.toFixed(1)}°C! VPH_PWR rail short overheating the PMIC IC!`,
          )
        : fault === 'broken_trace' && !mbDone
          ? pickLang(
              lang,
              `Dingin (${pmicTemp.toFixed(1)}°C) — Laluan litar terputus / pad tercabut, arus tidak mengalir ke litar hilir.`,
              `Dingin (${pmicTemp.toFixed(1)}°C) — Jalur putus / pad terangkat sehingga arus berhenti mengalir ke blok hilir.`,
              `Cool (${pmicTemp.toFixed(1)}°C) — Open broken trace / lifted pad prevents current from feeding downstream load.`,
            )
          : !usbDone
            ? pickLang(
                lang,
                'PMIC menghangat kerana terus mencuba rundingan pengecasan yang bocor.',
                'PMIC menghangat karena terus mencoba negosiasi pengisian daya yang bocor.',
                'PMIC running warm due to repeated leaky charging handshakes.',
              )
            : pickLang(
                lang,
                'Normal — Suhu kerja SoC & PMIC stabil.',
                'Normal — Suhu kerja SoC & PMIC stabil.',
                'Normal — Snapdragon SoC & PMIC temperatures nominal.',
              ),
    );
    setReading(
      'sm_lcd',
      lcdTemp,
      fault === 'lcd_broken' && !lcdDone
        ? pickLang(
            lang,
            `Hangat (${lcdTemp.toFixed(1)}°C) pada IC pemacu lampu latar AMOLED / fleksibel retak.`,
            `Hangat (${lcdTemp.toFixed(1)}°C) pada IC driver backlight AMOLED / fleksibel retak.`,
            `Warm (${lcdTemp.toFixed(1)}°C) on cracked AMOLED backlight boost driver flex.`,
          )
        : pickLang(lang, 'Normal — Paparan AMOLED & flex dalam suhu sihat.', 'Normal — Layar AMOLED & flex bersuhu normal.', 'Normal — Display assembly thermal profile healthy.'),
    );
    setReading(
      'sm_power_btn',
      pwrTemp,
      fault === 'power_button' && !pwrDone
        ? pickLang(
            lang,
            `Hangat (${pwrTemp.toFixed(1)}°C) pada flex butang kuasa akibat rintangan oksida / tertekan berterusan.`,
            `Hangat (${pwrTemp.toFixed(1)}°C) pada flex tombol power akibat oksidasi / kontak bocor.`,
            `Warm (${pwrTemp.toFixed(1)}°C) on power key flex from oxidized continuous contact leak.`,
          )
        : pickLang(lang, 'Normal — Suis butang kuasa sejuk dan bersih.', 'Normal — Tombol power dingin dan bersih.', 'Normal — Power tactile switch cool and clean.'),
    );
    setReading(
      'sm_backcover',
      !usbDone || !mbDone ? 34.2 : 27.1,
      pickLang(
        lang,
        'Panel kaca belakang memantul sebahagian sinar IR. Buka penutup untuk lihat hotspot PCB!',
        'Panel kaca belakang memantulkan sebagian radiasi IR. Buka penutup belakang untuk melihat hotspot PCB langsung!',
        'Rear glass reflects IR radiation. Remove the back panel to inspect direct PCB hotspots!',
      ),
      !isRemoved('sm_backcover'),
    );
    setReading('sm_screws', 26.2, pickLang(lang, 'Skru logam pada suhu bilik.', 'Sekrup logam dalam suhu ruang.', 'Metal screws at room temperature.'));
  } else if (ctx.deviceId === 'smartphone_4g') {
    const fault = ctx.phoneFault ?? 'charging_port';
    const usbDone = ctx.cleanedParts.has('s4g_usb_board') || ctx.repairedParts.has('s4g_usb_board');
    const batDone = ctx.repairedParts.has('s4g_battery');
    const lcdDone = ctx.repairedParts.has('s4g_lcd');
    const pwrDone = ctx.cleanedParts.has('s4g_power_btn') || ctx.repairedParts.has('s4g_power_btn');
    const mbDone = ctx.repairedParts.has('s4g_mainboard');

    const usbTemp = fault === 'charging_port' ? (usbDone ? 30.9 : 82.4 + hardBoost) : usbDone ? 30.8 : 53.0;
    const batTemp = fault === 'swollen_battery'
      ? (batDone ? (ctx.poweredOn ? 34.2 : 29.4) : ctx.batteryDisconnected ? 30.6 : 65.4 + hardBoost * 0.6)
      : batDone ? 33.0 : 42.5;
    const pmicTemp = fault === 'mainboard_short'
      ? (mbDone ? (ctx.poweredOn ? 38.4 : 31.2) : 90.8 + hardBoost)
      : fault === 'broken_trace'
        ? (mbDone ? (ctx.poweredOn ? 37.8 : 30.8) : 32.9)
        : (!usbDone || !batDone ? 57.4 + hardBoost * 0.5 : ctx.poweredOn ? 38.4 : 32.5);
    const lcdTemp = fault === 'lcd_broken' ? (lcdDone ? 31.0 : 62.5 + hardBoost * 0.4) : 28.8;
    const pwrTemp = fault === 'power_button' ? (pwrDone ? 28.2 : 52.8 + hardBoost * 0.4) : 27.4;

    addHotspot('s4g_usb_board', 0.0, 0.15, 1.34, usbTemp, 0.42);
    addHotspot('s4g_mainboard', 0.22, 0.18, -0.94, pmicTemp, 0.43);
    addHotspot('s4g_battery', -0.32, 0.16, 0.1, batTemp, 0.46);
    if (fault === 'lcd_broken') addHotspot('s4g_lcd', -0.68, 0.16, 0.55, lcdTemp, 0.4);
    if (fault === 'power_button') addHotspot('s4g_power_btn', 0.85, 0.16, -0.34, pwrTemp, 0.36);

    setReading(
      's4g_usb_board',
      usbTemp,
      usbDone
        ? pickLang(
            lang,
            'Normal (30.9°C) — Pin Micro-USB bersih daripada oksida & litar VBUS stabil.',
            'Normal (30.9°C) — Pin Micro-USB bersih dari oksida & jalur VBUS stabil.',
            'Normal (30.9°C) — Micro-USB pins clean with zero VBUS current leakage.',
          )
        : pickLang(
            lang,
            `HOTSPOT ${usbTemp.toFixed(1)}°C! Kerak kakisan pada port Micro-USB & laluan VBUS menyebabkan haba melampau.`,
            `HOTSPOT ${usbTemp.toFixed(1)}°C! Kerak korosi di port Micro-USB & jalur VBUS memicu panas berlebih saat dicas.`,
            `HOTSPOT ${usbTemp.toFixed(1)}°C! Oxidation inside Micro-USB pins creates high VBUS resistance & intense heat.`,
          ),
    );
    setReading(
      's4g_battery',
      batTemp,
      batDone
        ? pickLang(
            lang,
            'Normal — Bateri Li-Ion 4000mAh baharu stabil tanpa beban litar BMS.',
            'Normal — Baterai Li-Ion 4000mAh baru stabil tanpa beban proteksi BMS.',
            'Normal — Fresh 4000mAh Li-Ion cell stable without BMS fault load.',
          )
        : ctx.batteryDisconnected
          ? pickLang(
              lang,
              'Sejuk kerana penyambung bateri telah dicabut dengan selamat.',
              'Dingin karena konektor baterai telah dilepas dengan aman.',
              'Cool because battery FPC connector is safely unplugged.',
            )
          : pickLang(
              lang,
              `Hangat abnormal (${batTemp.toFixed(1)}°C) di jalur BMS bateri 4G akibat sel kembung / jatuh.`,
              `Hangat abnormal (${batTemp.toFixed(1)}°C) di jalur BMS baterai 4G akibat sel kembung / drop.`,
              `Abnormally warm (${batTemp.toFixed(1)}°C) along 4G battery BMS strip from swollen / degraded cell.`,
            ),
    );
    setReading(
      's4g_mainboard',
      pmicTemp,
      fault === 'mainboard_short' && !mbDone
        ? pickLang(
            lang,
            `KRITIKAL ${pmicTemp.toFixed(1)}°C! Litar pintas IC PMIC memanaskan papan 4G secara ekstrem!`,
            `KRITIS ${pmicTemp.toFixed(1)}°C! Short IC PMIC memanaskan mainboard 4G secara ekstrem!`,
            `CRITICAL ${pmicTemp.toFixed(1)}°C! PMIC IC short overheating the 4G mainboard!`,
          )
        : fault === 'broken_trace' && !mbDone
          ? pickLang(
              lang,
              `Dingin (${pmicTemp.toFixed(1)}°C) — Laluan litar mainboard 4G terputus / pad tercabut (Open Trace).`,
              `Dingin (${pmicTemp.toFixed(1)}°C) — Jalur PCB mainboard 4G putus / pad terangkat (Open Trace).`,
              `Cool (${pmicTemp.toFixed(1)}°C) — 4G mainboard trace severed / pad lifted (Open Trace).`,
            )
          : !usbDone
            ? pickLang(
                lang,
                'PMIC & penguat isyarat 4G PA hangat (57.4°C) akibat voltan VBUS yang bocor.',
                'PMIC & penguat sinyal 4G PA hangat (57.4°C) akibat tegangan VBUS bocor.',
                'PMIC & 4G RF PA shield running warm (57.4°C) from leaky VBUS charging path.',
              )
            : pickLang(
                lang,
                'Normal — Suhu kerja SoC Helio & modul RF 4G LTE stabil.',
                'Normal — Suhu kerja SoC Helio & modul RF 4G LTE stabil.',
                'Normal — 4G Helio SoC & LTE RF transceiver temperatures nominal.',
              ),
    );
    setReading(
      's4g_lcd',
      lcdTemp,
      fault === 'lcd_broken' && !lcdDone
        ? pickLang(lang, `Hangat (${lcdTemp.toFixed(1)}°C) di litar lampu latar LCD yang retak.`, `Hangat (${lcdTemp.toFixed(1)}°C) di jalur lampu latar LCD retak.`, `Warm (${lcdTemp.toFixed(1)}°C) on cracked IPS LCD backlight rail.`)
        : pickLang(lang, 'Normal — Paparan LCD IPS bersuhu stabil.', 'Normal — Layar LCD IPS bersuhu stabil.', 'Normal — IPS LCD panel temperature nominal.'),
    );
    setReading(
      's4g_power_btn',
      pwrTemp,
      fault === 'power_button' && !pwrDone
        ? pickLang(lang, `Hangat (${pwrTemp.toFixed(1)}°C) pada suis kuasa sisi akibat oksida bocor.`, `Hangat (${pwrTemp.toFixed(1)}°C) di tombol power akibat oksida bocor.`, `Warm (${pwrTemp.toFixed(1)}°C) on power flex from oxidized contact leak.`)
        : pickLang(lang, 'Normal — Suis butang kuasa sejuk.', 'Normal — Tombol power dingin.', 'Normal — Power key flex cool.'),
    );
    setReading(
      's4g_backcover',
      !usbDone || !mbDone ? 34.4 : 26.8,
      pickLang(
        lang,
        'Penutup polikarbonat menutup haba papan litar. Tanggalkan penutup belakang dahulu!',
        'Penutup polikarbonat menghalangi pancaran IR. Buka backcover terlebih dahulu!',
        'Polycarbonate back shell blocks direct IR sightline. Unclip the rear cover first!',
      ),
      !isRemoved('s4g_backcover'),
    );
    setReading('s4g_screws', 26.0, pickLang(lang, 'Skru Phillips #000 pada suhu bilik.', 'Sekrup Phillips #000 suhu ruang.', 'Phillips #000 screws at room temperature.'));
  } else if (ctx.deviceId === 'smartphone_ios') {
    const fault = ctx.phoneFault ?? 'mainboard_short';
    const flexDone = ctx.cleanedParts.has('ios_charge_flex') || ctx.repairedParts.has('ios_charge_flex');
    const batDone = ctx.repairedParts.has('ios_battery');
    const lcdDone = ctx.repairedParts.has('ios_display');
    const pwrDone = ctx.cleanedParts.has('ios_power_btn') || ctx.repairedParts.has('ios_power_btn');
    const mbDone = ctx.repairedParts.has('ios_mainboard');

    const flexTemp = fault === 'charging_port' ? (flexDone ? 30.8 : 85.2 + hardBoost) : flexDone ? 30.6 : 52.0;
    const batTemp = fault === 'swollen_battery'
      ? (batDone ? (ctx.poweredOn ? 34.8 : 29.5) : ctx.batteryDisconnected ? 30.8 : 67.5 + hardBoost * 0.6)
      : batDone ? 33.6 : 42.0;
    const boardTemp = fault === 'mainboard_short'
      ? (mbDone ? (ctx.poweredOn ? 41.0 : 32.0) : 93.6 + hardBoost)
      : fault === 'broken_trace'
        ? (mbDone ? (ctx.poweredOn ? 40.2 : 31.6) : 33.2)
        : (!flexDone || !batDone ? 58.2 + hardBoost * 0.5 : ctx.poweredOn ? 41.0 : 32.8);
    const lcdTemp = fault === 'lcd_broken' ? (lcdDone ? 30.5 : 63.0 + hardBoost * 0.4) : 28.4;
    const pwrTemp = fault === 'power_button' ? (pwrDone ? 28.2 : 54.0 + hardBoost * 0.4) : 27.6;

    addHotspot('ios_charge_flex', 0.0, 0.14, 1.32, flexTemp, 0.44);
    addHotspot('ios_mainboard', 0.3, 0.18, -0.72, boardTemp, 0.45);
    addHotspot('ios_battery', -0.24, 0.16, 0.15, batTemp, 0.46);
    if (fault === 'power_button') addHotspot('ios_power_btn', 0.82, 0.16, -0.34, pwrTemp, 0.36);
    if (fault === 'lcd_broken') addHotspot('ios_display', 0.0, 0.24, 0.0, lcdTemp, 0.44);

    setReading(
      'ios_charge_flex',
      flexTemp,
      flexDone
        ? pickLang(
            lang,
            'Normal (30.8°C) — Pin port pengecas iPhone bersih tanpa pengoksidaan.',
            'Normal (30.8°C) — Pin port charger iPhone bersih tanpa oksidasi.',
            'Normal (30.8°C) — iPhone charging port pins clean with zero oxidation.',
          )
        : pickLang(
            lang,
            `HOTSPOT ${flexTemp.toFixed(1)}°C! Pengoksidaan lembap pada port flex menahan laluan VBUS & membebankan IC Hydra.`,
            `HOTSPOT ${flexTemp.toFixed(1)}°C! Oksidasi lembap pada port flex menahan jalur VBUS & membebani IC Hydra/U2.`,
            `HOTSPOT ${flexTemp.toFixed(1)}°C! Moisture oxidation on charge flex pins pulls VBUS low & stresses Hydra U2.`,
          ),
    );
    setReading(
      'ios_battery',
      batTemp,
      batDone
        ? pickLang(
            lang,
            'Normal — Sel bateri baharu sihat (3.96V) dan stabil.',
            'Normal — Sel baterai baru sehat (3.96V) dan stabil.',
            'Normal — New Li-Ion cell stable at 3.96V.',
          )
        : ctx.batteryDisconnected
          ? pickLang(
              lang,
              'Suhu menurun kerana soket FPC bateri telah dicabut dengan selamat.',
              'Suhu menurun karena soket FPC baterai telah dicabut dengan aman.',
              'Cooling down with battery FPC connector safely unplugged.',
            )
          : pickLang(
              lang,
              `Hangat abnormal (${batTemp.toFixed(1)}°C) di bahagian bateri akibat sel drop / mengembung.`,
              `Hangat abnormal (${batTemp.toFixed(1)}°C) di bagian baterai akibat sel drop / kembung.`,
              `Abnormally warm (${batTemp.toFixed(1)}°C) on battery pack from degraded / swollen cell.`,
            ),
    );
    setReading(
      'ios_mainboard',
      boardTemp,
      fault === 'mainboard_short' && !mbDone
        ? pickLang(
            lang,
            `KRITIKAL ${boardTemp.toFixed(1)}°C! Litar pintas PP_VDD_MAIN membakar IC Hydra / PMIC!`,
            `KRITIS ${boardTemp.toFixed(1)}°C! Short jalur PP_VDD_MAIN membakar IC Hydra / PMIC!`,
            `CRITICAL ${boardTemp.toFixed(1)}°C! PP_VDD_MAIN short overheating Hydra U2 / PMIC!`,
          )
        : fault === 'broken_trace' && !mbDone
          ? pickLang(
              lang,
              `Dingin (${boardTemp.toFixed(1)}°C) — Jalur MIPI/Data logic board iPhone terputus (Open Trace / pad terangkat).`,
              `Dingin (${boardTemp.toFixed(1)}°C) — Jalur data logic board iPhone putus / pad tercabut (Open Trace).`,
              `Cool (${boardTemp.toFixed(1)}°C) — Apple logic board fine trace open / pad lifted.`,
            )
          : !flexDone
            ? pickLang(
                lang,
                'IC Hydra U2 / PMIC pada logic board hangat akibat kebocoran VBUS.',
                'IC Hydra U2 / PMIC pada logic board hangat akibat kebocoran VBUS.',
                'Hydra U2 / PMIC on logic board running warm from VBUS leak.',
              )
            : pickLang(
                lang,
                'Normal — Suhu papan logik Apple Silicon stabil.',
                'Normal — Suhu logic board Apple Silicon stabil.',
                'Normal — Apple Silicon logic board temperatures nominal.',
              ),
    );
    setReading(
      'ios_display',
      fault === 'lcd_broken' ? lcdTemp : !flexDone ? 34.1 : 27.0,
      fault === 'lcd_broken' && !lcdDone
        ? pickLang(
            lang,
            `Hangat (${lcdTemp.toFixed(1)}°C) pada papan flex pemacu skrin retak!`,
            `Hangat (${lcdTemp.toFixed(1)}°C) pada flex driver layar retak!`,
            `Warm (${lcdTemp.toFixed(1)}°C) on cracked display driver flex!`,
          )
        : pickLang(
            lang,
            'Kaca Ceramic Shield skrin OLED memantulkan sinar IR. Buka skrin hadapan dahulu!',
            'Kaca Ceramic Shield layar OLED memantulkan radiasi IR. Buka layar depan dahulu!',
            'OLED Ceramic Shield glass reflects IR. Lift the front display assembly first!',
          ),
      fault !== 'lcd_broken' && !isRemoved('ios_display'),
    );
    setReading(
      'ios_power_btn',
      pwrTemp,
      fault === 'power_button' && !pwrDone
        ? pickLang(lang, `Hangat (${pwrTemp.toFixed(1)}°C) pada flex suis kuasa sisi yang teroksida.`, `Hangat (${pwrTemp.toFixed(1)}°C) di flex tombol power sisi teroksidasi.`, `Warm (${pwrTemp.toFixed(1)}°C) on oxidized side power flex.`)
        : pickLang(lang, 'Normal — Suis kuasa sisi iPhone stabil.', 'Normal — Tombol power iPhone stabil.', 'Normal — Side power switch cool and clean.'),
    );
    setReading(
      'ios_shield',
      !flexDone || !mbDone ? 39.2 : 28.1,
      pickLang(
        lang,
        'Plat keluli EMI menyebarkan pantulan haba. Tanggalkan plat untuk imbasan tepat!',
        'Pelat baja EMI memantulkan panas secara samar. Lepas pelat EMI untuk pindai akurat!',
        'Stainless EMI cowling reflects IR. Remove the shield plate for direct board scanning!',
      ),
      !isRemoved('ios_shield'),
    );
    setReading('ios_screws', 26.1, pickLang(lang, 'Skru Pentalobe pada suhu bilik.', 'Sekrup Pentalobe suhu ruang.', 'Pentalobe screws at room temperature.'));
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
        ? pickLang(lang, 'Normal — Pes termal baharu menyalurkan haba CPU ke heatsink secara optimum.', 'Normal — Pasta termal baru menyalurkan panas CPU ke heatsink secara optimal.', 'Normal — Fresh thermal compound transfers CPU heat efficiently.')
        : pickLang(lang, 'LAMPAU PANAS KRITIKAL (98.4°C)! Pes termal kering memerangkap haba pada die CPU/GPU.', 'OVERHEAT KRITIS (98.4°C)! Pasta termal kering menyebabkan panas terjebak di die CPU/GPU.', 'CRITICAL OVERHEAT (98.4°C)! Dried paste traps heat directly on CPU/GPU silicon.'),
    );
    setReading(
      'lp_heatsink',
      hsTemp,
      pasteApplied
        ? pickLang(lang, 'Suhu paip kuprum sekata & sihat.', 'Suhu pipa tembaga merata & sehat.', 'Copper heatpipe temperature uniform and healthy.')
        : pickLang(lang, 'Sirip kuprum sangat panas (72.8°C) kerana aliran udara tersumbat habuk.', 'Sirip tembaga sangat panas (72.8°C) karena aliran udara pembuangan tersumbat debu.', 'Copper fins running hot (72.8°C) with exhaust airflow blocked by lint.'),
    );
    setReading(
      'lp_fan',
      fanTemp,
      fanClean
        ? pickLang(lang, 'Normal — Motor kipas berpusing bebas tanpa halangan habuk.', 'Normal — Motor kipas berputar bebas tanpa hambatan debu.', 'Normal — Blower motor spins freely with clean blades.')
        : pickLang(lang, 'Motor kipas hangat (58.6°C) kerana bilah kipas tersekat gumpalan habuk.', 'Motor kipas hangat (58.6°C) karena bilah kipas tertahan gumpalan debu.', 'Fan hub warm (58.6°C) as dust buildup stalls blades.'),
    );
    setReading('lp_battery', 30.4, pickLang(lang, 'Suhu bateri 3-cell dalam julat normal.', 'Suhu baterai 3-cell dalam batas normal.', '3-cell battery temperature within normal range.'));
    setReading(
      'lp_cover',
      pasteApplied ? 29.4 : 44.2,
      pickLang(lang, 'Penutup aluminium menyebarkan haba secara kabur. Buka penutup bawah untuk imbasan tepat.', 'Penutup aluminium menyebarkan panas secara samar. Buka tutup bawah untuk pembacaan IR akurat pada die CPU.', 'Aluminum bottom case diffuses IR heat. Remove cover for accurate CPU die reading.'),
      !isRemoved('lp_cover'),
    );
    setReading('lp_screws', 26.4, pickLang(lang, 'Skru casis pada suhu bilik.', 'Sekrup sasis suhu ruang.', 'Chassis screws at ambient temperature.'));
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
        ? pickLang(lang, 'Normal (34.4°C) — Elco output baharu ber-ESR rendah & kekal sejuk.', 'Normal (34.4°C) — Elco output baru memiliki ESR rendah dan tetap dingin.', 'Normal (34.4°C) — New low-ESR output elcos run cool.')
        : pickLang(lang, 'HOTSPOT 84.5°C! Elco kembung ber-ESR tinggi & membocorkan arus riak.', 'HOTSPOT 84.5°C! Elco kembung mengalami ESR tinggi & kebocoran arus riak yang memanaskan bodinya.', 'HOTSPOT 84.5°C! Bulged elco has high ESR & ripple heating.'),
    );
    setReading(
      'psu_hv_cap',
      hvTemp,
      ctx.hvDischarged
        ? pickLang(lang, 'Selamat (26.6°C) — Kapasitor primer 400V sudah dinyahcas.', 'Aman (26.6°C) — Kapasitor primer 400V sudah dikosongkan.', 'Safe (26.6°C) — 400V bulk capacitor safely discharged.')
        : pickLang(lang, 'Perintang bleeder hangat (41.2°C) — Masih ada muatan 308V DC pada elco 400V!', 'Resistor bleeder hangat (41.2°C) — Menandakan masih ada muatan 308V DC tersimpan di Elco 400V!', 'Bleeder resistor warm (41.2°C) — Lethal 308V DC charge remains stored!'),
    );
    setReading(
      'psu_fuse',
      fuseTemp,
      fuseFixed
        ? pickLang(lang, 'Normal — Fius 250V 5A menghantar arus stabil.', 'Normal — Sekring 250V 5A menghantarkan arus stabil.', 'Normal — 250V 5A fuse conducting steadily.')
        : pickLang(lang, 'Sejuk (25.8°C) — Fius putus total (Open Circuit), tiada arus mengalir.', 'Dingin (25.8°C) — Sekring putus total (Open Circuit), tidak ada arus lewat.', 'Cold (25.8°C) — Blown open-circuit fuse, zero current flow.'),
    );
    setReading('psu_pcb', pcbTemp, pickLang(lang, 'Kawasan pengubah switching & rectifier dalam julat operasi.', 'Area trafo switching & bridge rectifier dalam suhu operasional.', 'Switching transformer & rectifier section at operating temp.'));
    setReading(
      'psu_cover',
      28.5,
      pickLang(lang, 'Casing keluli menyekat sinar IR PCB. Buka penutup keluli dahulu.', 'Casing baja memblokir radiasi IR PCB. Buka tutup baja untuk memindai Elco & trafo.', 'Steel housing blocks IR view. Remove steel cover to scan elcos & transformer.'),
      !isRemoved('psu_cover'),
    );
    setReading('psu_screws', 25.9, pickLang(lang, 'Skru penutup suhu bilik.', 'Sekrup casing suhu ruang.', 'Case screws at room temperature.'));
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
        ? pickLang(lang, 'Normal (40.8°C) — Kesemua 12 manik LED menyala sekata.', 'Normal (40.8°C) — Ke-12 manik LED menyala seimbang dengan suhu merata.', 'Normal (40.8°C) — All 12 LEDs shine evenly at balanced temp.')
        : pickLang(lang, 'HOTSPOT 76.4°C pada Manik LED #4 yang hangus & memutuskan litar siri!', 'HOTSPOT 76.4°C pada Manik LED #4 yang terbakar & memicu putusnya rangkaian seri strip backlight!', 'HOTSPOT 76.4°C at burned LED #4 opening the series backlight string!'),
    );
    setReading(
      'mon_driver_board',
      driverTemp,
      ledFixed
        ? pickLang(lang, 'Normal (42.5°C) — IC Pemacu Backlight membekal arus stabil.', 'Normal (42.5°C) — IC Driver Backlight menyuplai arus konstan stabil.', 'Normal (42.5°C) — LED boost driver supplying steady current.')
        : pickLang(lang, 'IC Boost Pemacu LIPS panas (71.8°C) kerana terus mencuba menyalakan jalur LED putus.', 'IC Boost Driver LIPS panas (71.8°C) karena terus mencoba menaikkan tegangan proteksi akibat strip LED putus.', 'LIPS boost driver running hot (71.8°C) retrying against open LED string.'),
    );
    setReading('mon_tcon', tconTemp, pickLang(lang, 'Normal — IC Scaler HDMI & T-Con beroperasi normal.', 'Normal — IC Scaler HDMI & T-Con bekerja normal.', 'Normal — HDMI scaler & T-Con controller normal.'));
    setReading(
      'mon_cover',
      27.8,
      pickLang(lang, 'Penutup plastik ABS menghalang pandangan termal papan LIPS & jalur LED.', 'Penutup plastik ABS memblokir pandangan termal board LIPS & strip LED.', 'ABS rear cover blocks IR view of LIPS & LED backlight strip.'),
      !isRemoved('mon_cover'),
    );
    setReading('mon_screws', 25.8, pickLang(lang, 'Skru belakang suhu bilik.', 'Sekrup belakang suhu ruang.', 'Rear screws at ambient temperature.'));
  } else if (ctx.deviceId === 'amplifier') {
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
        ? pickLang(lang, 'Normal (45.6°C) — Pateri kukuh, haba disalur kemas ke heatsink tanpa ayunan.', 'Normal (45.6°C) — Solderan solid, panas tersalur rapi ke heatsink tanpa osilasi.', 'Normal (45.6°C) — Solid solder joints transfer heat cleanly with zero oscillation.')
        : pickLang(lang, 'HOTSPOT 91.2°C! Pateri pin ground retak menyebabkan IC TDA2030 berayun & DC offset tinggi!', 'HOTSPOT 91.2°C! Solderan pin ground retak (cold joint) membuat IC TDA2030 berosilasi dan bocor DC offset tinggi!', 'HOTSPOT 91.2°C! Cracked ground pin joint causes TDA2030 oscillation & DC offset!'),
    );
    setReading(
      'amp_pot',
      potTemp,
      potCleaned
        ? pickLang(lang, 'Normal — Trek karbon potensiometer bersih.', 'Normal — Lintasan karbon potensiometer bersih.', 'Normal — Carbon potentiometer track clean.')
        : pickLang(lang, 'Sedikit hangat (36.4°C) akibat rintangan sentuhan habuk pengoksidaan.', 'Sedikit hangat (36.4°C) akibat resistansi kontak debu oksidasi.', 'Slightly warm (36.4°C) from oxidized contact resistance.'),
    );
    setReading(
      'amp_filter_caps',
      capTemp,
      ctx.hvDischarged
        ? pickLang(lang, 'Selamat — Kapasitor bekalan 4700µF sudah dinyahcas.', 'Aman — Kapasitor suplai 4700µF sudah di-discharge.', 'Safe — 4700µF supply filter caps discharged.')
        : pickLang(lang, 'Masih menyimpan cas ±24.6V DC — wajib nyahcas sebelum memateri!', 'Masih tersimpan muatan ±24.6V DC — wajib discharge sebelum menyolder!', 'Still holds ±24.6V DC — must discharge before soldering!'),
    );
    setReading(
      'amp_cover',
      28.2,
      pickLang(lang, 'Plat aluminium menyekat bacaan IR terus ke IC TDA2030.', 'Pelat aluminium memblokir pembacaan IR langsung ke IC TDA2030.', 'Aluminum cover blocks direct IR reading of TDA2030 IC.'),
      !isRemoved('amp_cover'),
    );
    setReading('amp_screws', 25.7, pickLang(lang, 'Skru plat belakang suhu bilik.', 'Sekrup pelat belakang suhu ruang.', 'Panel screws at ambient temperature.'));
  } else if (ctx.deviceId === 'powerbank') {
    const battFixed = ctx.repairedParts.has('pb_battery');
    const portClean = ctx.cleanedParts.has('pb_usbc_port');

    const battTemp = battFixed ? (ctx.poweredOn ? 33.4 : 26.8) : 52.8 + hardBoost;
    const portTemp = portClean ? 27.6 : 49.4 + hardBoost * 0.7;
    const bmsTemp = ctx.poweredOn ? 39.2 : 34.0;

    addHotspot('pb_battery', -0.12, 0.28, 0.16, battTemp, 0.56);
    addHotspot('pb_usbc_port', 0.22, 0.26, -0.82, portTemp, 0.34);
    addHotspot('pb_bms_pcb', -0.05, 0.28, -0.66, bmsTemp, 0.38);

    setReading(
      'pb_battery',
      battTemp,
      battFixed
        ? pickLang(lang, 'Normal (33.4°C) — Pek Li-Po baharu sejuk & stabil.', 'Normal (33.4°C) — Paket sel Li-Po baru dingin dan stabil.', 'Normal (33.4°C) — Fresh Li-Po pack cool and balanced.')
        : pickLang(lang, 'HANGAT (52.8°C) — Sel Li-Po kembung mengalami rintangan dalaman tinggi!', 'HANGAT (52.8°C) — Sel Li-Po menggembung dengan resistansi internal tinggi!', 'WARM (52.8°C) — Swollen Li-Po cell shows elevated internal heating!'),
    );
    setReading(
      'pb_usbc_port',
      portTemp,
      portClean
        ? pickLang(lang, 'Normal — Pin USB-C PD bersih bebas kebocoran.', 'Normal — Pin USB-C PD bersih tanpa kebocoran arus.', 'Normal — USB-C PD pins clean with zero leakage.')
        : pickLang(lang, 'HOTSPOT (49.4°C) — Kebocoran mikro pada kerak hijau port USB-C!', 'HOTSPOT (49.4°C) — Kebocoran arus ringan akibat kerak hijau di port USB-C!', 'HOTSPOT (49.4°C) — Leakage heating across oxidized USB-C pins!'),
    );
    setReading('pb_bms_pcb', bmsTemp, pickLang(lang, 'Penukar boost PD beroperasi normal.', 'Konverter boost PD beroperasi normal.', 'PD boost converter operating normally.'));
    setReading('pb_cover', 28.4, pickLang(lang, 'Casing plastik mengurangkan bacaan IR terus ke sel.', 'Casing plastik meredam bacaan IR langsung ke sel.', 'Plastic shell attenuates direct IR reading of internal cells.'), !isRemoved('pb_cover'));
    setReading('pb_screws', 25.8, pickLang(lang, 'Skru casing suhu bilik.', 'Sekrup casing suhu ruang.', 'Housing screws at ambient temp.'));
  } else if (ctx.deviceId === 'inverter') {
    const mosfetFixed = ctx.repairedParts.has('inv_mosfet');
    const fuseFixed = ctx.repairedParts.has('inv_fuse');

    const mosfetTemp = mosfetFixed ? (ctx.poweredOn ? 46.8 : 28.2) : 94.5 + hardBoost;
    const capTemp = ctx.hvDischarged ? 26.5 : 41.2 + hardBoost * 0.5;
    const fuseTemp = fuseFixed ? 29.4 : 44.0;

    addHotspot('inv_mosfet', 0.63, 0.34, -0.45, mosfetTemp, 0.56);
    addHotspot('inv_hv_cap', -0.58, 0.52, -0.32, capTemp, 0.42);
    addHotspot('inv_fuse', -0.75, 0.28, 0.44, fuseTemp, 0.34);

    setReading(
      'inv_mosfet',
      mosfetTemp,
      mosfetFixed
        ? pickLang(lang, 'Normal (46.8°C) — MOSFET IRFZ44N baharu menukar kuasa dengan cekap.', 'Normal (46.8°C) — MOSFET IRFZ44N baru bekerja efisien.', 'Normal (46.8°C) — New IRFZ44N MOSFET bank switching efficiently.')
        : pickLang(lang, 'HOTSPOT KRITIKAL 94.5°C! MOSFET primer IRFZ44N pintas Drain-Source!', 'HOTSPOT KRITIS 94.5°C! MOSFET primer IRFZ44N jebol short Drain-Source!', 'CRITICAL HOTSPOT 94.5°C! Primary IRFZ44N MOSFETs shorted Drain-Source!'),
    );
    setReading(
      'inv_hv_cap',
      capTemp,
      ctx.hvDischarged
        ? pickLang(lang, 'Selamat — Kapasitor bas 400V sudah dinyahcas.', 'Aman — Kapasitor bus 400V sudah di-discharge.', 'Safe — 400V bus capacitor discharged.')
        : pickLang(lang, 'Masih menyimpan 308V DC — wajib nyahcas sebelum memateri!', 'Masih menyimpan 308V DC — wajib discharge sebelum menyolder!', 'Still holds 308V DC — discharge before soldering!'),
    );
    setReading('inv_fuse', fuseTemp, fuseFixed ? pickLang(lang, 'Normal — Fius 30A mengalirkan arus lancar.', 'Normal — Sekring 30A mengalirkan arus normal.', 'Normal — 30A fuse carrying steady current.') : pickLang(lang, 'Kesan hangit bekas fius 30A putus.', 'Jejak panas bekas sekring 30A putus.', 'Thermal trace from blown 30A fuse.'));
    setReading('inv_cover', 29.2, pickLang(lang, 'Casing aluminium menyebarkan haba heatsink.', 'Casing aluminium menyebarkan panas heatsink.', 'Aluminum shell spreads heatsink warmth.'), !isRemoved('inv_cover'));
    setReading('inv_screws', 25.9, pickLang(lang, 'Skru sasis suhu bilik.', 'Sekrup sasis suhu ruang.', 'Chassis screws at room temp.'));
  } else {
    // adapter
    const rectFixed = ctx.repairedParts.has('adp_rectifier');
    const capsFixed = ctx.repairedParts.has('adp_out_caps');

    const rectTemp = rectFixed ? (ctx.poweredOn ? 44.5 : 27.6) : 88.6 + hardBoost;
    const capTemp = capsFixed ? (ctx.poweredOn ? 36.2 : 26.8) : 64.5 + hardBoost * 0.7;
    const hvTemp = ctx.hvDischarged ? 26.6 : 42.4 + hardBoost * 0.4;

    addHotspot('adp_rectifier', 0.24, 0.32, -0.34, rectTemp, 0.46);
    addHotspot('adp_out_caps', 0.63, 0.38, 0.05, capTemp, 0.44);
    addHotspot('adp_hv_cap', -0.62, 0.4, -0.18, hvTemp, 0.38);

    setReading(
      'adp_rectifier',
      rectTemp,
      rectFixed
        ? pickLang(lang, 'Normal (44.5°C) — Diod Schottky baharu menyearah rel 12V & 5V dengan sejuk.', 'Normal (44.5°C) — Dioda Schottky baru menyearahkan rel 12V & 5V dengan stabil.', 'Normal (44.5°C) — Fresh Schottky diode rectifying 12V & 5V smoothly.')
        : pickLang(lang, 'HOTSPOT 88.6°C! Diod Penerus Schottky 5V/12V pintas menyebabkan penyesuai berkedip proteksi!', 'HOTSPOT 88.6°C! Dioda Penyearah Schottky short memicu proteksi kedip adaptor!', 'HOTSPOT 88.6°C! Shorted dual Schottky rectifier triggering hiccup protection!'),
    );
    setReading(
      'adp_out_caps',
      capTemp,
      capsFixed
        ? pickLang(lang, 'Normal (36.2°C) — Elco output Low-ESR stabil.', 'Normal (36.2°C) — Elco output Low-ESR stabil.', 'Normal (36.2°C) — Low-ESR output caps running cool.')
        : pickLang(lang, 'PANAS (64.5°C) — Elco output kembung kehilangan kapasitans & tinggi ESR!', 'PANAS (64.5°C) — Elco output kembung mengalami pemanasan ESR tinggi!', 'HOT (64.5°C) — Bulged output caps heating from high ESR!'),
    );
    setReading(
      'adp_hv_cap',
      hvTemp,
      ctx.hvDischarged
        ? pickLang(lang, 'Selamat — Kapasitor primer 400V sudah dinyahcas.', 'Aman — Kapasitor primer 400V sudah di-discharge.', 'Safe — 400V primary cap discharged.')
        : pickLang(lang, 'Masih menyimpan 302V DC — nyahcas sebelum menyentuh PCB!', 'Masih menyimpan 302V DC — discharge sebelum menyentuh PCB!', 'Holds 302V DC — discharge before touching PCB!'),
    );
    setReading('adp_cover', 29.8, pickLang(lang, 'Casing plastik menebat haba dalaman.', 'Casing plastik menahan panas internal.', 'Plastic housing traps internal warmth.'), !isRemoved('adp_cover'));
    setReading('adp_screws', 25.8, pickLang(lang, 'Skru bodi suhu bilik.', 'Sekrup bodi suhu ruang.', 'Case screws at ambient temp.'));
  }

  for (const partId of Object.keys(deviceCase.parts)) {
    if (!partReadings.has(partId)) {
      setReading(partId, ambientTempC, pickLang(lang, 'Komponen dalam suhu bilik normal.', 'Komponen dalam suhu ruang normal.', 'Component at normal room temperature.'));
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
