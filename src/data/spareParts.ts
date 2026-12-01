import { DEVICE_CASES } from './devices';
import {
  DeviceId,
  RepairDifficulty,
  ServicePayoutSummary,
  SparePartCatalogItem,
  SparePartCategory,
  SparePartId,
  SparePartsInventoryState,
  StepActionKind,
} from '../types/repair';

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
    category: 'Kapasitor & Fuse',
    specs: '105°C · Radial · Filter Rail +12V / +5V',
    unitPrice: 18,
    bulkQty: 5,
    bulkPrice: 80,
    defaultStock: 2,
    defaultMinStock: 2,
    compatibleDevices: ['psu'],
    usageSummary: 'Mengganti elco output rail PSU yang kembung/kering (ESR tinggi).',
  },
  {
    id: 'part_hv_cap',
    sku: 'CAP-470U-400V',
    name: 'Kapasitor Elco Primer 400V 470µF',
    category: 'Kapasitor & Fuse',
    specs: 'Snap-In · Bulk Bus 310V DC · 105°C',
    unitPrice: 42,
    bulkQty: 3,
    bulkPrice: 112,
    defaultStock: 1,
    defaultMinStock: 1,
    compatibleDevices: ['psu', 'monitor'],
    usageSummary: 'Stok cadangan kapasitor filter tegangan tinggi blok primer SMPS.',
  },
  {
    id: 'part_glass_fuse',
    sku: 'FUSE-T5A-250V',
    name: 'Sekring Kaca T5A 250V AC (Slow-Blow)',
    category: 'Kapasitor & Fuse',
    specs: '5×20mm · Kaca Transparan · Proteksi Primer',
    unitPrice: 8,
    bulkQty: 5,
    bulkPrice: 35,
    defaultStock: 2,
    defaultMinStock: 2,
    compatibleDevices: ['psu'],
    usageSummary: 'Mengganti sekring kaca primer PSU 500W yang putus akibat lonjakan arus.',
  },
  {
    id: 'part_resistor_ceramic',
    sku: 'RES-5W-2K2-0R22',
    name: 'Resistor Keramik Semen 5W (2.2kΩ / 0.22Ω)',
    category: 'Resistor & SMD',
    specs: 'Wirewound ±5% · Tahan Panas Tinggi',
    unitPrice: 12,
    bulkQty: 5,
    bulkPrice: 52,
    defaultStock: 3,
    defaultMinStock: 2,
    compatibleDevices: ['psu', 'amplifier'],
    usageSummary: 'Resistor pengosong muatan (bleeder) & current-sense penguat daya.',
  },
  {
    id: 'part_resistor_smd',
    sku: 'RES-SMD-0603-KIT',
    name: 'Kit Resistor SMD 0603 & Metal-Film 1/4W',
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
    ],
    usageSummary: 'Pengganti resistor bias, pull-up I2C, dan jalur VBUS papan logika.',
  },
  {
    id: 'part_lipo_battery',
    sku: 'BAT-LIPO-4500',
    name: 'Baterai Li-Po Android 3.85V 4500mAh',
    category: 'Baterai & Display',
    specs: '17.3Wh · Konektor FPC B2B & IC BMS',
    unitPrice: 95,
    bulkQty: 2,
    bulkPrice: 175,
    defaultStock: 1,
    defaultMinStock: 1,
    compatibleDevices: ['smartphone_android'],
    usageSummary: 'Mengganti sel baterai smartphone Android yang drop (< 2.5V) dan soak.',
  },
  {
    id: 'part_4g_battery',
    sku: 'BAT-LIION-4000-4G',
    name: 'Baterai Li-Ion 4G LTE 3.8V 4000mAh',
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
    category: 'Termal & Solder',
    specs: 'Cepat Menguap · Tanpa Residu · ESD Safe',
    unitPrice: 28,
    bulkQty: 4,
    bulkPrice: 98,
    defaultStock: 3,
    defaultMinStock: 2,
    compatibleDevices: ['smartphone_android', 'smartphone_4g', 'smartphone_ios', 'laptop', 'amplifier'],
    usageSummary: 'Membersihkan kerak oksidasi USB-C/Micro-USB/Lightning, debu kipas/die, dan oksidasi potensio.',
  },
  {
    id: 'part_solder_flux',
    sku: 'SLD-SN63-FLUX',
    name: 'Timah Solder 0.8mm + Flux Rosin No-Clean',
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
    ],
    usageSummary: 'Menyolder ulang kaki IC audio retak (cold solder joint) dengan hasil mengilap.',
  },
];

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
};

export function formatZDollar(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return amount < 0 ? `-Ƶ${formatted}` : `Ƶ${formatted}`;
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
    if (targetPartId === 'psu_fuse') return 'part_glass_fuse';
    if (targetPartId === 'psu_out_caps') return 'part_elco_cap';
    if (targetPartId === 'mon_led_strip') return 'part_led_strip';
  }
  return null;
}

export function getDeviceRequiredSpareParts(
  deviceId: DeviceId,
): Array<{ part: SparePartCatalogItem; qtyNeeded: number }> {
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
): number {
  const reqs = getDeviceRequiredSpareParts(deviceId);
  let missing = 0;
  for (const req of reqs) {
    if ((stock[req.part.id]?.quantity ?? 0) < req.qtyNeeded) {
      missing++;
    }
  }
  return missing;
}

export function computeServicePayout(
  deviceId: DeviceId,
  difficulty: RepairDifficulty,
  safetyMistakes: number,
  currentBalance: number,
): ServicePayoutSummary {
  const basePay = DEVICE_REPAIR_REWARDS[deviceId];
  const difficultyMultiplier = difficulty === 'hard' ? 1.35 : difficulty === 'easy' ? 0.85 : 1.0;
  const scaledPay = Math.round(basePay * difficultyMultiplier);
  const safetyBonus = safetyMistakes === 0 ? 35 : 0;
  const totalEarned = scaledPay + safetyBonus;
  return {
    deviceId,
    basePay: scaledPay,
    difficultyMultiplier,
    safetyBonus,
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
