import { DEVICE_CASES } from './devices';
import {
  CareerProgress,
  DeviceId,
  PhoneFaultType,
  RepairDifficulty,
  ServicePayoutSummary,
  SparePartCatalogItem,
  SparePartCategory,
  SparePartId,
  SparePartsInventoryState,
  SparePartStockEntry,
  StepActionKind,
  SupplySection,
} from '../types/repair';

export const SUPPLY_SECTIONS: SupplySection[] = ['soldering', 'cleaning', 'components'];

export const SPARE_PART_CATEGORIES: SparePartCategory[] = [
  'Kapasitor & Fuse',
  'Resistor & SMD',
  'Baterai & Display',
  'Termal & Solder',
];

export const SPARE_PART_CATALOG: SparePartCatalogItem[] = [
  {
    id: 'part_elco_cap',
    sku: 'CAP-2200U-16V',
    name: 'Kapasitor Elco Low-ESR 2200µF 16V',
    supplySection: 'components',
    category: 'Kapasitor & Fuse',
    specs: '105°C · Radial · Filter Rail +12V / +5V',
    unitPrice: 18,
    bulkQty: 5,
    bulkPrice: 80,
    defaultStock: 2,
    defaultMinStock: 2,
    compatibleDevices: ['psu', 'adapter'],
    usageSummary: 'Mengganti elco output rail PSU / adapter yang kembung/kering (ESR tinggi).',
  },
  {
    id: 'part_hv_cap',
    sku: 'CAP-470U-400V',
    name: 'Kapasitor Elco Primer 400V 470µF',
    supplySection: 'components',
    category: 'Kapasitor & Fuse',
    specs: 'Snap-In · Bulk Bus 310V DC · 105°C',
    unitPrice: 42,
    bulkQty: 3,
    bulkPrice: 112,
    defaultStock: 1,
    defaultMinStock: 1,
    compatibleDevices: ['psu', 'monitor', 'inverter', 'adapter'],
    usageSummary: 'Stok cadangan kapasitor filter tegangan tinggi blok primer SMPS & inverter.',
  },
  {
    id: 'part_glass_fuse',
    sku: 'FUSE-T5A-250V',
    name: 'Sekring Kaca T5A 250V AC (Slow-Blow)',
    supplySection: 'components',
    category: 'Kapasitor & Fuse',
    specs: '5×20mm · Kaca Transparan · Proteksi Primer',
    unitPrice: 8,
    bulkQty: 5,
    bulkPrice: 35,
    defaultStock: 2,
    defaultMinStock: 2,
    compatibleDevices: ['psu', 'inverter'],
    usageSummary: 'Mengganti sekring pengaman primer PSU 500W atau input DC inverter 12V yang putus.',
  },
  {
    id: 'part_resistor_ceramic',
    sku: 'RES-5W-2K2-0R22',
    name: 'Resistor Keramik Semen 5W (2.2kΩ / 0.22Ω)',
    supplySection: 'components',
    category: 'Resistor & SMD',
    specs: 'Wirewound ±5% · Tahan Panas Tinggi',
    unitPrice: 12,
    bulkQty: 5,
    bulkPrice: 52,
    defaultStock: 3,
    defaultMinStock: 2,
    compatibleDevices: ['psu', 'amplifier', 'inverter', 'adapter'],
    usageSummary: 'Resistor pengosong muatan (bleeder) & current-sense penguat daya.',
  },
  {
    id: 'part_resistor_smd',
    sku: 'RES-SMD-0603-KIT',
    name: 'Kit Resistor SMD 0603 & Metal-Film 1/4W',
    supplySection: 'components',
    category: 'Resistor & SMD',
    specs: '10Ω – 100kΩ · Toleransi ±1% (Strip 20 pcs)',
    unitPrice: 22,
    bulkQty: 3,
    bulkPrice: 58,
    defaultStock: 2,
    defaultMinStock: 1,
    compatibleDevices: [
      'smartphone_android',
      'smartphone_4g',
      'smartphone_ios',
      'laptop',
      'amplifier',
      'powerbank',
      'inverter',
      'adapter',
    ],
    usageSummary: 'Pengganti resistor bias, pull-up I2C, dan jalur VBUS papan logika.',
  },
  {
    id: 'part_lipo_battery',
    sku: 'BAT-LIPO-4500',
    name: 'Baterai Li-Po Android / Powerbank 3.85V',
    supplySection: 'components',
    category: 'Baterai & Display',
    specs: '17.3Wh · Pouch High-Density & Proteksi BMS',
    unitPrice: 95,
    bulkQty: 2,
    bulkPrice: 175,
    defaultStock: 2,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_android', 'powerbank'],
    usageSummary: 'Mengganti sel baterai smartphone Android / pek Li-Po powerbank yang drop atau kembung.',
  },
  {
    id: 'part_4g_battery',
    sku: 'BAT-LIION-4000-4G',
    name: 'Baterai Li-Ion 4G LTE 3.8V 4000mAh',
    supplySection: 'components',
    category: 'Baterai & Display',
    specs: '15.2Wh · Pouch BMS & Konektor FPC',
    unitPrice: 78,
    bulkQty: 2,
    bulkPrice: 145,
    defaultStock: 1,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_4g'],
    usageSummary: 'Mengganti sel baterai smartphone 4G LTE yang drop (2.18V) akibat jalur Micro-USB lembap.',
  },
  {
    id: 'part_ios_battery',
    sku: 'BAT-IOS-L4422',
    name: 'Baterai Li-Ion L-Shape iPhone 3.87V 4422mAh',
    supplySection: 'components',
    category: 'Baterai & Display',
    specs: '17.1Wh · Desain L-Shape & Strip Stretch-Release',
    unitPrice: 118,
    bulkQty: 2,
    bulkPrice: 215,
    defaultStock: 1,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_ios'],
    usageSummary: 'Mengganti sel baterai L-Shape iPhone Pro yang berstatus Service (< 3.0V).',
  },
  {
    id: 'part_led_strip',
    sku: 'LED-BAR-6X3V',
    name: 'Strip Backlight SMD LED 3V (6-LED Bar)',
    supplySection: 'components',
    category: 'Baterai & Display',
    specs: 'PCB Aluminium · 18V Seri · Lensa Diffuser',
    unitPrice: 65,
    bulkQty: 3,
    bulkPrice: 178,
    defaultStock: 1,
    defaultMinStock: 1,
    compatibleDevices: ['monitor'],
    usageSummary: 'Mengganti strip backlight monitor LED yang putus open-circuit.',
  },
  {
    id: 'part_thermal_paste',
    sku: 'THM-PASTE-85W',
    name: 'Suntikan Pasta Termal 4g (8.5 W/m·K)',
    supplySection: 'soldering',
    category: 'Termal & Solder',
    specs: 'Non-Konduktif · Viskositas Tinggi · CPU/GPU',
    unitPrice: 45,
    bulkQty: 3,
    bulkPrice: 120,
    defaultStock: 2,
    defaultMinStock: 1,
    compatibleDevices: ['laptop'],
    usageSummary: 'Dioleskan ke die prosesor laptop setelah dibersihkan sebelum pasang heatsink.',
  },
  {
    id: 'part_ipa_cleaner',
    sku: 'CHM-IPA99-CLN',
    name: 'Cairan IPA 99% & Contact Cleaner',
    supplySection: 'cleaning',
    category: 'Termal & Solder',
    specs: 'Cepat Menguap · Tanpa Residu · ESD Safe',
    unitPrice: 28,
    bulkQty: 4,
    bulkPrice: 98,
    defaultStock: 3,
    defaultMinStock: 2,
    compatibleDevices: [
      'smartphone_android',
      'smartphone_4g',
      'smartphone_ios',
      'laptop',
      'amplifier',
      'powerbank',
    ],
    usageSummary: 'Membersihkan kerak oksidasi port USB-C/Micro-USB, debu kipas/die, dan oksidasi potensio.',
  },
  {
    id: 'part_esd_brush_swab',
    sku: 'CLN-ESD-BRUSH-KIT',
    name: 'Berus ESD Anti-Statik & Kapas Bebas Habuk',
    supplySection: 'cleaning',
    category: 'Termal & Solder',
    specs: 'Set 2 Berus ESD + 50 Cotton Swab · Anti-Static',
    unitPrice: 16,
    bulkQty: 4,
    bulkPrice: 56,
    defaultStock: 3,
    defaultMinStock: 2,
    compatibleDevices: [
      'smartphone_android',
      'smartphone_4g',
      'smartphone_ios',
      'laptop',
      'amplifier',
      'psu',
      'powerbank',
      'inverter',
      'adapter',
    ],
    usageSummary: 'Menggosok & menyapu habuk PCB, port pengecasan, dan sisa pasta termal kering tanpa statik.',
  },
  {
    id: 'part_solder_flux',
    sku: 'SLD-SN63-FLUX',
    name: 'Timah Solder 0.8mm + Flux Rosin No-Clean',
    supplySection: 'soldering',
    category: 'Termal & Solder',
    specs: 'Sn63/Pb37 Eutektik · Titik Leleh 183°C',
    unitPrice: 32,
    bulkQty: 3,
    bulkPrice: 86,
    defaultStock: 2,
    defaultMinStock: 1,
    compatibleDevices: [
      'amplifier',
      'psu',
      'monitor',
      'smartphone_android',
      'smartphone_4g',
      'smartphone_ios',
      'powerbank',
      'inverter',
      'adapter',
    ],
    usageSummary: 'Menyolder ulang kaki IC audio retak (cold solder joint) dengan hasil mengilap.',
  },
  {
    id: 'part_solder_wick',
    sku: 'SLD-WICK-25MM',
    name: 'Dawai Serap Timah (Solder Wick 2.5mm) + Tip Brass',
    supplySection: 'soldering',
    category: 'Termal & Solder',
    specs: 'Anyaman Kuprum Berfluks 1.5m · Span Tembaga Pembersih Mata',
    unitPrice: 20,
    bulkQty: 4,
    bulkPrice: 70,
    defaultStock: 2,
    defaultMinStock: 1,
    compatibleDevices: [
      'psu',
      'monitor',
      'amplifier',
      'smartphone_android',
      'smartphone_4g',
      'smartphone_ios',
      'powerbank',
      'inverter',
      'adapter',
    ],
    usageSummary: 'Menyedut timah lama ketika menanggalkan kaki komponen & menjaga kebersihan mata besi solder.',
  },
  {
    id: 'part_charging_port',
    sku: 'PORT-CHG-UNI',
    name: 'Modul Port Charger (USB-C / Micro-USB / Lightning)',
    supplySection: 'components',
    category: 'Resistor & SMD',
    specs: 'Sub-Board & Pin Kuprum VBUS 5V/9V · Jalur Data CC',
    unitPrice: 18,
    bulkQty: 4,
    bulkPrice: 64,
    defaultStock: 3,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_android', 'smartphone_4g', 'smartphone_ios'],
    usageSummary: 'Menggantikan soket/port pengecasan yang patah, longgar, atau terbakar.',
  },
  {
    id: 'part_lcd_screen',
    sku: 'DSP-LCD-AMOLED',
    name: 'Panel Skrin LCD / OLED & Digitizer Touch',
    supplySection: 'components',
    category: 'Baterai & Display',
    specs: 'Full Assembly + Kaca Pelindung & Kabel Flex B2B',
    unitPrice: 55,
    bulkQty: 3,
    bulkPrice: 150,
    defaultStock: 2,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_android', 'smartphone_4g', 'smartphone_ios'],
    usageSummary: 'Menggantikan skrin telefon yang retak, gelap, bergaris, atau sentuhan mati.',
  },
  {
    id: 'part_power_flex',
    sku: 'BTN-PWR-FLEX',
    name: 'Flex Suis Butang On/Off (Power Key Tactile)',
    supplySection: 'components',
    category: 'Resistor & SMD',
    specs: 'Suis Mikro Kubah Logam + Pita Kuprum FPC',
    unitPrice: 16,
    bulkQty: 5,
    bulkPrice: 68,
    defaultStock: 3,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_android', 'smartphone_4g', 'smartphone_ios'],
    usageSummary: 'Menggantikan butang kuasa telefon yang tenggelam, teroksida, atau sangkut bootloop.',
  },
  {
    id: 'part_pmic_ic',
    sku: 'IC-PMIC-VCC',
    name: 'Cip PMIC & Kapasitor Penapis SMD VCC_MAIN',
    supplySection: 'components',
    category: 'Resistor & SMD',
    specs: 'IC Pengurusan Kuasa BGA/QFN + Kit Kapasitor 0402',
    unitPrice: 28,
    bulkQty: 4,
    bulkPrice: 98,
    defaultStock: 2,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_android', 'smartphone_4g', 'smartphone_ios'],
    usageSummary: 'Menggantikan cip PMIC dan kapasitor SMD yang menyebabkan litar pintas papan induk.',
  },
  {
    id: 'part_power_mosfet',
    sku: 'FET-IRFZ44N-TO220',
    name: 'MOSFET Daya IRFZ44N TO-220 (Set 2 pcs)',
    supplySection: 'components',
    category: 'Resistor & SMD',
    specs: '55V · 49A · Low RDS(on) · Switching Inverter',
    unitPrice: 26,
    bulkQty: 4,
    bulkPrice: 92,
    defaultStock: 2,
    defaultMinStock: 1,
    compatibleDevices: ['inverter', 'psu', 'adapter'],
    usageSummary: 'Mengganti MOSFET switching push-pull inverter 12V-220V yang short atau pecah akibat beban lebih.',
  },
  {
    id: 'part_schottky_diode',
    sku: 'DIO-MBR20100-5V12V',
    name: 'Dioda Schottky Output & Regulator 12V / 5V',
    supplySection: 'components',
    category: 'Resistor & SMD',
    specs: 'MBR20100CT Dual TO-220 + IC 7805/Buck 5V',
    unitPrice: 20,
    bulkQty: 4,
    bulkPrice: 70,
    defaultStock: 2,
    defaultMinStock: 1,
    compatibleDevices: ['adapter', 'inverter', 'psu'],
    usageSummary: 'Mengganti penyearah sekunder Schottky rail 12V & regulator 5V yang short pada adapter.',
  },
  {
    id: 'part_jumper_wire',
    sku: 'JMP-CU-001-010',
    name: 'Set Kawat Jumper Email Tembaga (0.01 / 0.02 / 0.10mm)',
    supplySection: 'soldering',
    category: 'Termal & Solder',
    specs: 'Tembaga Enamel · 0.01mm Data, 0.02mm Sinyal, 0.10mm Daya',
    unitPrice: 24,
    bulkQty: 3,
    bulkPrice: 64,
    defaultStock: 3,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_android', 'smartphone_4g', 'smartphone_ios'],
    usageSummary: 'Menyambung jalur PCB yang putus atau pad terangkat sesuai ketebalan jalur asli.',
  },
  {
    id: 'part_uv_epoxy',
    sku: 'EPX-UV-MASK-GRN',
    name: 'Epoxy UV Solder Mask Pelindung Jalur (Suntikan 10cc)',
    supplySection: 'soldering',
    category: 'Termal & Solder',
    specs: 'Resin Hijau Insulator · Keras & Anti-Korslet',
    unitPrice: 26,
    bulkQty: 3,
    bulkPrice: 68,
    defaultStock: 3,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_android', 'smartphone_4g', 'smartphone_ios'],
    usageSummary: 'Menutup dan melindungi kawat jumper agar tidak bergeser atau korslet ke bodi.',
  },
];

export function getSupplySectionSummary(
  stock: Record<SparePartId, SparePartStockEntry>,
  section: SupplySection | 'all',
): { totalItems: number; totalUnits: number; lowCount: number; outCount: number } {
  let totalItems = 0;
  let totalUnits = 0;
  let lowCount = 0;
  let outCount = 0;

  for (const item of SPARE_PART_CATALOG) {
    if (section !== 'all' && item.supplySection !== section) continue;
    totalItems++;
    const entry = stock[item.id];
    const qty = entry?.quantity ?? item.defaultStock;
    const min = entry?.minThreshold ?? item.defaultMinStock;
    totalUnits += qty;
    if (qty === 0) outCount++;
    else if (qty < min) lowCount++;
  }

  return { totalItems, totalUnits, lowCount, outCount };
}

export const SPARE_PART_MAP: Record<SparePartId, SparePartCatalogItem> = Object.fromEntries(
  SPARE_PART_CATALOG.map((item) => [item.id, item]),
) as Record<SparePartId, SparePartCatalogItem>;

export const INITIAL_WORKSHOP_BALANCE = 350;
export const EMERGENCY_WORKSHOP_GRANT = 120;

export const DEVICE_REPAIR_REWARDS: Record<DeviceId, number> = {
  psu: 120,
  smartphone_4g: 125,
  smartphone_android: 145,
  smartphone_ios: 175,
  monitor: 165,
  amplifier: 185,
  laptop: 210,
  powerbank: 115,
  inverter: 160,
  adapter: 110,
};

export function formatZDollar(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return amount < 0 ? `-Ƶ${formatted} zer` : `Ƶ${formatted} zer`;
}

export function formatRupiah(amount: number): string {
  return formatZDollar(amount);
}

export function getRequiredSparePartForStep(
  _deviceId: DeviceId,
  actionKind: StepActionKind,
  targetPartId?: string,
): SparePartId | null {
  if (actionKind === 'apply_thermal') {
    return 'part_thermal_paste';
  }
  if (actionKind === 'clean_thermal') {
    return 'part_ipa_cleaner';
  }
  if (actionKind === 'reflow_solder') {
    return 'part_solder_flux';
  }
  if (actionKind === 'desolder_replace') {
    if (targetPartId === 'sm_battery') return 'part_lipo_battery';
    if (targetPartId === 's4g_battery') return 'part_4g_battery';
    if (targetPartId === 'ios_battery') return 'part_ios_battery';
    if (
      targetPartId === 'sm_usbc_board' ||
      targetPartId === 's4g_usb_board' ||
      targetPartId === 'ios_charge_flex'
    ) {
      return 'part_charging_port';
    }
    if (targetPartId === 'sm_lcd' || targetPartId === 's4g_lcd' || targetPartId === 'ios_display') {
      return 'part_lcd_screen';
    }
    if (
      targetPartId === 'sm_power_btn' ||
      targetPartId === 's4g_power_btn' ||
      targetPartId === 'ios_power_btn'
    ) {
      return 'part_power_flex';
    }
    if (
      targetPartId === 'sm_mainboard' ||
      targetPartId === 's4g_mainboard' ||
      targetPartId === 'ios_mainboard'
    ) {
      return 'part_pmic_ic';
    }
    if (targetPartId === 'psu_fuse') return 'part_glass_fuse';
    if (targetPartId === 'psu_out_caps') return 'part_elco_cap';
    if (targetPartId === 'mon_led_strip') return 'part_led_strip';
    if (targetPartId === 'pb_battery') return 'part_lipo_battery';
    if (targetPartId === 'inv_fuse') return 'part_glass_fuse';
    if (targetPartId === 'inv_mosfet') return 'part_power_mosfet';
    if (targetPartId === 'adp_out_caps') return 'part_elco_cap';
    if (targetPartId === 'adp_rectifier') return 'part_schottky_diode';
  }
  if (actionKind === 'solder_jumper') {
    return 'part_jumper_wire';
  }
  if (actionKind === 'apply_epoxy') {
    return 'part_uv_epoxy';
  }
  return null;
}

export function getDeviceRequiredSpareParts(
  deviceId: DeviceId,
  phoneFault?: PhoneFaultType,
): Array<{ part: SparePartCatalogItem; qtyNeeded: number }> {
  if (
    phoneFault &&
    (deviceId === 'smartphone_android' ||
      deviceId === 'smartphone_4g' ||
      deviceId === 'smartphone_ios')
  ) {
    if (phoneFault === 'broken_trace') {
      return [
        { part: SPARE_PART_MAP.part_jumper_wire, qtyNeeded: 1 },
        { part: SPARE_PART_MAP.part_uv_epoxy, qtyNeeded: 1 },
      ];
    }
    const batId: SparePartId =
      deviceId === 'smartphone_ios'
        ? 'part_ios_battery'
        : deviceId === 'smartphone_4g'
          ? 'part_4g_battery'
          : 'part_lipo_battery';
    const faultPartMap: Record<Exclude<PhoneFaultType, 'broken_trace'>, SparePartId> = {
      swollen_battery: batId,
      charging_port: 'part_charging_port',
      lcd_broken: 'part_lcd_screen',
      power_button: 'part_power_flex',
      mainboard_short: 'part_pmic_ic',
    };
    return [
      { part: SPARE_PART_MAP.part_ipa_cleaner, qtyNeeded: 1 },
      { part: SPARE_PART_MAP[faultPartMap[phoneFault]], qtyNeeded: 1 },
    ];
  }

  const deviceCase = DEVICE_CASES[deviceId];
  const counts = new Map<SparePartId, number>();

  for (const step of deviceCase.steps) {
    if (step.actionKind === 'clean_thermal') {
      const partId = getRequiredSparePartForStep(deviceId, step.actionKind, step.targetPartIds[0]);
      if (partId) {
        counts.set(partId, (counts.get(partId) ?? 0) + 1);
      }
      continue;
    }

    for (const targetId of step.targetPartIds) {
      const partId = getRequiredSparePartForStep(deviceId, step.actionKind, targetId);
      if (partId) {
        counts.set(partId, (counts.get(partId) ?? 0) + 1);
      }
    }
  }

  return Array.from(counts.entries()).map(([partId, qtyNeeded]) => ({
    part: SPARE_PART_MAP[partId],
    qtyNeeded,
  }));
}

export function getDeviceMissingPartsCount(
  deviceId: DeviceId,
  stock: Record<SparePartId, { quantity: number }>,
  phoneFault?: PhoneFaultType,
): number {
  const reqs = getDeviceRequiredSpareParts(deviceId, phoneFault);
  let missing = 0;
  for (const req of reqs) {
    if ((stock[req.part.id]?.quantity ?? 0) < req.qtyNeeded) {
      missing++;
    }
  }
  return missing;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

export function getDailyLoginBonusRate(dailyLoginStreak: number): number {
  const streak = Math.max(1, Math.floor(dailyLoginStreak || 1));
  const pct = Math.min(15, 5 + (streak - 1) * 2);
  return pct / 100;
}

export function isDailyFirstRepairBonusAvailable(
  career: Pick<CareerProgress, 'lastDailyBonusDate'>,
  now = new Date(),
): boolean {
  const today = getLocalDateKey(now);
  return career.lastDailyBonusDate !== today;
}

export function syncDailyLoginCareer(
  career: CareerProgress,
  now = new Date(),
): { career: CareerProgress; changed: boolean; isNewDay: boolean } {
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);
  const currentStreak =
    typeof career.dailyLoginStreak === 'number' && Number.isFinite(career.dailyLoginStreak)
      ? Math.max(1, Math.floor(career.dailyLoginStreak))
      : 1;

  if (career.lastLoginDate === today) {
    if (career.dailyLoginStreak !== currentStreak) {
      return {
        career: { ...career, dailyLoginStreak: currentStreak },
        changed: true,
        isNewDay: false,
      };
    }
    return { career, changed: false, isNewDay: false };
  }

  const nextStreak = career.lastLoginDate === yesterday ? currentStreak + 1 : 1;
  return {
    career: {
      ...career,
      dailyLoginStreak: nextStreak,
      lastLoginDate: today,
    },
    changed: true,
    isNewDay: true,
  };
}

export function computeServicePayout(
  deviceId: DeviceId,
  difficulty: RepairDifficulty,
  safetyMistakes: number,
  currentBalance: number,
  streakBonusActive = false,
  dailyLoginBonusRate = 0,
  dailyLoginStreak = 0,
): ServicePayoutSummary {
  const basePay = DEVICE_REPAIR_REWARDS[deviceId];
  const difficultyMultiplier =
    difficulty === 'expert'
      ? 1.55
      : difficulty === 'hard'
        ? 1.35
        : difficulty === 'easy'
          ? 0.85
          : 1.0;
  const scaledPay = Math.round(basePay * difficultyMultiplier);
  const streakBonus = streakBonusActive ? Math.round(scaledPay * 0.15) : 0;
  const dailyLoginBonus =
    dailyLoginBonusRate > 0 ? Math.round(scaledPay * dailyLoginBonusRate) : 0;
  const safetyBonus = safetyMistakes === 0 ? 35 : 0;
  const totalEarned = scaledPay + streakBonus + dailyLoginBonus + safetyBonus;
  return {
    deviceId,
    basePay: scaledPay,
    difficultyMultiplier,
    safetyBonus,
    streakBonus,
    streakBonusApplied: streakBonusActive,
    dailyLoginBonus,
    dailyLoginBonusRate,
    dailyLoginStreak,
    totalEarned,
    newBalance: currentBalance + totalEarned,
  };
}

export function createInitialInventoryState(): SparePartsInventoryState {
  const stock = {} as SparePartsInventoryState['stock'];
  for (const item of SPARE_PART_CATALOG) {
    stock[item.id] = {
      quantity: item.defaultStock,
      minThreshold: item.defaultMinStock,
      totalUsed: 0,
    };
  }
  return {
    balance: INITIAL_WORKSHOP_BALANCE,
    stock,
    transactions: [],
  };
}

export function sanitizeInventoryState(raw: unknown): SparePartsInventoryState {
  const fallback = createInitialInventoryState();
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<SparePartsInventoryState>;

  const stock = { ...fallback.stock };
  if (parsed.stock && typeof parsed.stock === 'object') {
    for (const item of SPARE_PART_CATALOG) {
      const entry = (parsed.stock as Record<string, unknown>)[item.id] as
        | { quantity?: unknown; minThreshold?: unknown; totalUsed?: unknown }
        | undefined;
      if (entry && typeof entry === 'object') {
        stock[item.id] = {
          quantity:
            typeof entry.quantity === 'number' && entry.quantity >= 0
              ? Math.floor(entry.quantity)
              : item.defaultStock,
          minThreshold:
            typeof entry.minThreshold === 'number' && entry.minThreshold >= 0
              ? Math.min(20, Math.floor(entry.minThreshold))
              : item.defaultMinStock,
          totalUsed:
            typeof entry.totalUsed === 'number' && entry.totalUsed >= 0
              ? Math.floor(entry.totalUsed)
              : 0,
        };
      }
    }
  }

  let balance =
    typeof parsed.balance === 'number' && Number.isFinite(parsed.balance) && parsed.balance >= 0
      ? Math.floor(parsed.balance)
      : fallback.balance;
  // Auto-migrate legacy Rupiah balance (>= 5000) cleanly to Z-Dollar
  if (balance >= 5000) {
    balance = Math.max(50, Math.round(balance / 1000));
  }

  return {
    balance,
    stock,
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions.slice(0, 60) : [],
  };
}
