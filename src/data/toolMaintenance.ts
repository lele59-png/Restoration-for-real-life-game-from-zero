import {
  AppLanguage,
  SingleToolMaintenanceState,
  ToolId,
  ToolMaintenanceCondition,
  ToolMaintenanceKind,
  ToolMaintenanceState,
} from '../types/repair';

export const TOOL_MAINTENANCE_STORAGE_KEY = 'rfz_tool_maintenance_v1';

export interface ToolMaintenanceSpec {
  toolId: ToolId;
  kind: ToolMaintenanceKind;
  batteryCost: number; // 0 if hardware-only tool
  repairCost: number;
  buyNewCost: number;
  wearPerUse: number;
  localized: Record<
    AppLanguage,
    {
      name: string;
      componentLabel: string;
      batteryActionLabel?: string;
      repairActionLabel: string;
      buyActionLabel: string;
      wearNote: string;
    }
  >;
}

export const TOOL_MAINTENANCE_ORDER: ToolId[] = [
  'multimeter',
  'solder',
  'hot_air',
  'thermal_cam',
  'screwdriver',
  'inspect',
  'thermal',
  'safety',
  'cutter',
  'sucker',
];

export const TOOL_MAINTENANCE_SPECS: Record<ToolId, ToolMaintenanceSpec> = {
  multimeter: {
    toolId: 'multimeter',
    kind: 'battery',
    batteryCost: 10,
    repairCost: 18,
    buyNewCost: 45,
    wearPerUse: 2.5,
    localized: {
      ms: {
        name: 'Multimeter Digital',
        componentLabel: 'Bateri 9V (6F22) & Probe',
        batteryActionLabel: 'Ganti Bateri 9V',
        repairActionLabel: 'Servis Probe & Fius',
        buyActionLabel: 'Beli Unit Baharu',
        wearNote: 'Setiap pengukuran menyusutkan bateri 9V. Jika 0%, LCD padam & tidak boleh mengukur.',
      },
      id: {
        name: 'Multimeter Digital',
        componentLabel: 'Baterai 9V (6F22) & Probe',
        batteryActionLabel: 'Ganti Baterai 9V',
        repairActionLabel: 'Servis Probe & Sekring',
        buyActionLabel: 'Beli Unit Baru',
        wearNote: 'Setiap pengukuran mengurangi baterai 9V. Jika 0%, layar mati & tidak dapat mengukur.',
      },
      en: {
        name: 'Digital Multimeter',
        componentLabel: '9V Battery (6F22) & Probes',
        batteryActionLabel: 'Replace 9V Battery',
        repairActionLabel: 'Service Probes & Fuse',
        buyActionLabel: 'Buy New Unit',
        wearNote: 'Each measurement drains the 9V cell. At 0%, meter powers off until battery is swapped.',
      },
    },
  },
  solder: {
    toolId: 'solder',
    kind: 'hardware',
    batteryCost: 0,
    repairCost: 18,
    buyNewCost: 55,
    wearPerUse: 3,
    localized: {
      ms: {
        name: 'Solder & Fluks 350°C',
        componentLabel: 'Mata Solder T12 & Elemen Seramik',
        repairActionLabel: 'Perbaiki & Tukar Mata',
        buyActionLabel: 'Beli Stesen Baharu',
        wearNote: 'Mata pateri mengoksida & haus apabila memateri atau lampau panas (>385°C).',
      },
      id: {
        name: 'Solder & Flux 350°C',
        componentLabel: 'Mata Solder T12 & Elemen Keramik',
        repairActionLabel: 'Perbaiki & Ganti Mata',
        buyActionLabel: 'Beli Stasiun Baru',
        wearNote: 'Mata solder menipis & aus saat menyolder atau mengalami overheat (>385°C).',
      },
      en: {
        name: 'Soldering Station 350°C',
        componentLabel: 'T12 Tip & Ceramic Heater',
        repairActionLabel: 'Repair Heater / Tip',
        buyActionLabel: 'Buy New Station',
        wearNote: 'Iron tip oxidizes and element degrades with pin soldering and overheat spikes.',
      },
    },
  },
  hot_air: {
    toolId: 'hot_air',
    kind: 'hardware',
    batteryCost: 0,
    repairCost: 22,
    buyNewCost: 68,
    wearPerUse: 3,
    localized: {
      ms: {
        name: 'Hot Air Blower (858D)',
        componentLabel: 'Gelung Pemanas, Kipas & Nozel SMD',
        repairActionLabel: 'Servis Pemanas & Kipas',
        buyActionLabel: 'Beli Blower Baharu',
        wearNote: 'Suhu tinggi (>430°C) dan angin kencang mempercepat kehausan gelung pemanas.',
      },
      id: {
        name: 'Hot Air Blower (858D)',
        componentLabel: 'Elemen Pemanas, Kipas & Nozzle',
        repairActionLabel: 'Perbaiki Pemanas & Kipas',
        buyActionLabel: 'Beli Blower Baru',
        wearNote: 'Suhu tinggi (>430°C) dan angin kencang mempercepat keausan koil pemanas.',
      },
      en: {
        name: 'Hot Air Blower (858D)',
        componentLabel: 'Heating Coil, Fan & SMD Nozzle',
        repairActionLabel: 'Repair Heater & Fan',
        buyActionLabel: 'Buy New Blower',
        wearNote: 'High temperatures (>430°C) and prolonged max airflow wear down the heating coil.',
      },
    },
  },
  thermal_cam: {
    toolId: 'thermal_cam',
    kind: 'battery',
    batteryCost: 14,
    repairCost: 24,
    buyNewCost: 75,
    wearPerUse: 3,
    localized: {
      ms: {
        name: 'Kamera Termal IR (FLIR)',
        componentLabel: 'Bateri Li-Ion 3.7V & Kanta IR',
        batteryActionLabel: 'Ganti Bateri Li-Ion',
        repairActionLabel: 'Kalibrasi Sensor IR',
        buyActionLabel: 'Beli Kamera Baharu',
        wearNote: 'Setiap imbasan haba menggunakan cas bateri Li-Ion. Ganti bateri jika habis.',
      },
      id: {
        name: 'Kamera Termal IR (FLIR)',
        componentLabel: 'Baterai Li-Ion 3.7V & Lensa IR',
        batteryActionLabel: 'Ganti Baterai Li-Ion',
        repairActionLabel: 'Kalibrasi Sensor IR',
        buyActionLabel: 'Beli Kamera Baru',
        wearNote: 'Setiap pemindaian termal mengurangi daya baterai Li-Ion. Ganti jika habis.',
      },
      en: {
        name: 'IR Thermal Camera (FLIR)',
        componentLabel: '3.7V Li-Ion Pack & IR Optics',
        batteryActionLabel: 'Replace Li-Ion Pack',
        repairActionLabel: 'Recalibrate Sensor',
        buyActionLabel: 'Buy New Camera',
        wearNote: 'Each thermal scan draws Li-Ion charge. Swap battery pack when depleted.',
      },
    },
  },
  screwdriver: {
    toolId: 'screwdriver',
    kind: 'hardware',
    batteryCost: 0,
    repairCost: 10,
    buyNewCost: 28,
    wearPerUse: 2,
    localized: {
      ms: {
        name: 'Pemutar Skru Ketepatan',
        componentLabel: 'Mata Bit Magnetik #000 / Pentalobe',
        repairActionLabel: 'Ganti Mata Bit',
        buyActionLabel: 'Beli Set Baharu',
        wearNote: 'Mata bit haus perlahan selepas membuka & mengetatkan banyak skru.',
      },
      id: {
        name: 'Obeng Presisi',
        componentLabel: 'Mata Bit Magnetik #000 / Pentalobe',
        repairActionLabel: 'Ganti Mata Bit',
        buyActionLabel: 'Beli Set Baru',
        wearNote: 'Mata bit perlahan tumpul setelah membuka dan mengencangkan banyak sekrup.',
      },
      en: {
        name: 'Precision Driver Set',
        componentLabel: 'Magnetic #000 / Pentalobe Bits',
        repairActionLabel: 'Replace Driver Bits',
        buyActionLabel: 'Buy New Set',
        wearNote: 'Precision bits wear slightly over repeated fastening cycles.',
      },
    },
  },
  inspect: {
    toolId: 'inspect',
    kind: 'hardware',
    batteryCost: 0,
    repairCost: 8,
    buyNewCost: 22,
    wearPerUse: 2,
    localized: {
      ms: {
        name: 'Spudger & Pinset ESD',
        componentLabel: 'Hujung Nilon & Rahang Pinset',
        repairActionLabel: 'Tukar Hujung Spudger',
        buyActionLabel: 'Beli Baharu',
        wearNote: 'Hujung spudger nilon haus apabila mengumpil penutup & skrin.',
      },
      id: {
        name: 'Spudger & Pinset ESD',
        componentLabel: 'Ujung Nilon & Rahang Pinset',
        repairActionLabel: 'Ganti Ujung Spudger',
        buyActionLabel: 'Beli Baru',
        wearNote: 'Ujung spudger nilon menumpul saat membuka casing dan soket FPC.',
      },
      en: {
        name: 'ESD Spudger & Tweezers',
        componentLabel: 'Nylon Tips & Precision Tweezers',
        repairActionLabel: 'Replace Nylon Tips',
        buyActionLabel: 'Buy New Kit',
        wearNote: 'Nylon spudger tips wear gradually when prying housings and flex connectors.',
      },
    },
  },
  thermal: {
    toolId: 'thermal',
    kind: 'hardware',
    batteryCost: 0,
    repairCost: 9,
    buyNewCost: 24,
    wearPerUse: 2.5,
    localized: {
      ms: {
        name: 'Berus IPA & Picagari Pes',
        componentLabel: 'Bulu Anti-Statik & Jarum Pes',
        repairActionLabel: 'Servis Kepala Berus',
        buyActionLabel: 'Beli Set Baharu',
        wearNote: 'Bulu berus terurai selepas memberus kakisan & kerak pes lama.',
      },
      id: {
        name: 'Kuas IPA & Suntikan Pasta',
        componentLabel: 'Bulu Anti-Statis & Jarum Pasta',
        repairActionLabel: 'Ganti Kepala Kuas',
        buyActionLabel: 'Beli Set Baru',
        wearNote: 'Bulu kuas aus setelah menyikat korosi dan kerak pasta lama.',
      },
      en: {
        name: 'IPA Brush & Paste Syringe',
        componentLabel: 'ESD Bristles & Applicator Tip',
        repairActionLabel: 'Replace Brush Head',
        buyActionLabel: 'Buy New Kit',
        wearNote: 'ESD bristles fray gradually after scrubbing flux residue and corrosion.',
      },
    },
  },
  safety: {
    toolId: 'safety',
    kind: 'hardware',
    batteryCost: 0,
    repairCost: 12,
    buyNewCost: 32,
    wearPerUse: 2,
    localized: {
      ms: {
        name: 'Alatan K3 ESD & Nyahcas',
        componentLabel: 'Gelang ESD & Perintang 2.2kΩ',
        repairActionLabel: 'Semak & Servis K3',
        buyActionLabel: 'Beli Kit K3 Baharu',
        wearNote: 'Probe nyahcas 400V & klip bumi perlu diservis berkala supaya selamat.',
      },
      id: {
        name: 'Alat K3 ESD & Discharge',
        componentLabel: 'Gelang ESD & Resistor 2.2kΩ',
        repairActionLabel: 'Servis Probe & K3',
        buyActionLabel: 'Beli Kit K3 Baru',
        wearNote: 'Probe discharge 400V dan kabel ground perlu dirawat berkala agar aman.',
      },
      en: {
        name: 'ESD Strap & HV Bleeder',
        componentLabel: 'Wrist Ground & 2.2kΩ Resistor',
        repairActionLabel: 'Service ESD Probe',
        buyActionLabel: 'Buy New Safety Kit',
        wearNote: 'HV discharge resistor probe and ESD ground cord require periodic servicing.',
      },
    },
  },
  cutter: {
    toolId: 'cutter',
    kind: 'hardware',
    batteryCost: 0,
    repairCost: 14,
    buyNewCost: 35,
    wearPerUse: 2,
    localized: {
      ms: {
        name: 'Pemotong Kaki (Flush Cutter)',
        componentLabel: 'Mata Keluli CR-V & Spring Balik',
        repairActionLabel: 'Asah & Servis Mata',
        buyActionLabel: 'Beli Pemotong Baharu',
        wearNote: 'Mata keluli menjadi tumpul selepas memotong banyak kaki komponen THT tembaga.',
      },
      id: {
        name: 'Tang Potong Kaki (Flush Cutter)',
        componentLabel: 'Mata Baja CR-V & Pegas Balik',
        repairActionLabel: 'Asah & Servis Mata',
        buyActionLabel: 'Beli Tang Potong Baru',
        wearNote: 'Mata potong perlahan tumpul setelah memotong banyak kaki komponen THT.',
      },
      en: {
        name: 'Flush Wire Cutter',
        componentLabel: 'CR-V Steel Jaws & Return Spring',
        repairActionLabel: 'Sharpen & Service Jaws',
        buyActionLabel: 'Buy New Cutter',
        wearNote: 'Hardened steel blades dull gradually when snipping copper THT component leads.',
      },
    },
  },
  sucker: {
    toolId: 'sucker',
    kind: 'hardware',
    batteryCost: 0,
    repairCost: 12,
    buyNewCost: 30,
    wearPerUse: 2,
    localized: {
      ms: {
        name: 'Penyedut Timah (Sucker)',
        componentLabel: 'Nozel PTFE, Gelang O & Spring Omboh',
        repairActionLabel: 'Servis Nozel & Spring',
        buyActionLabel: 'Beli Sucker Baharu',
        wearNote: 'Nozel PTFE dan gelang getah vakum haus selepas menyedut timah panas.',
      },
      id: {
        name: 'Penyedot Timah (Solder Sucker)',
        componentLabel: 'Nozzle PTFE, O-Ring & Pegas Piston',
        repairActionLabel: 'Servis Nozzle & Pegas',
        buyActionLabel: 'Beli Sucker Baru',
        wearNote: 'Ujung PTFE dan seal karet vakum menipis setelah menyedot timah panas berulang.',
      },
      en: {
        name: 'Desoldering Pump (Sucker)',
        componentLabel: 'PTFE Nozzle, O-Ring & Vacuum Spring',
        repairActionLabel: 'Clean Nozzle & Seal',
        buyActionLabel: 'Buy New Sucker',
        wearNote: 'PTFE tip and vacuum O-ring seal wear gradually from suction on molten solder.',
      },
    },
  },
};

export function computeToolCondition(level: number): ToolMaintenanceCondition {
  if (level <= 0) return 'broken';
  if (level <= 25) return 'low';
  return 'good';
}

export function createDefaultToolMaintenanceState(): ToolMaintenanceState {
  const tools = {} as Record<ToolId, SingleToolMaintenanceState>;
  TOOL_MAINTENANCE_ORDER.forEach((toolId) => {
    const spec = TOOL_MAINTENANCE_SPECS[toolId];
    tools[toolId] = {
      toolId,
      kind: spec.kind,
      level: 100,
      condition: 'good',
      repairCount: 0,
      replaceCount: 0,
    };
  });
  return {
    tools,
    lastUpdatedAt: new Date().toISOString(),
  };
}

export function sanitizeToolMaintenanceState(raw: unknown): ToolMaintenanceState {
  const def = createDefaultToolMaintenanceState();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as { tools?: Partial<Record<ToolId, Partial<SingleToolMaintenanceState>>>; lastUpdatedAt?: string };

  const tools = { ...def.tools };
  TOOL_MAINTENANCE_ORDER.forEach((toolId) => {
    const entry = obj.tools?.[toolId];
    const spec = TOOL_MAINTENANCE_SPECS[toolId];
    if (entry && typeof entry.level === 'number' && Number.isFinite(entry.level)) {
      const clamped = Math.max(0, Math.min(100, Math.round(entry.level)));
      tools[toolId] = {
        toolId,
        kind: spec.kind,
        level: clamped,
        condition: computeToolCondition(clamped),
        repairCount: typeof entry.repairCount === 'number' && entry.repairCount >= 0 ? entry.repairCount : 0,
        replaceCount: typeof entry.replaceCount === 'number' && entry.replaceCount >= 0 ? entry.replaceCount : 0,
      };
    }
  });

  return {
    tools,
    lastUpdatedAt: typeof obj.lastUpdatedAt === 'string' ? obj.lastUpdatedAt : def.lastUpdatedAt,
  };
}

export function applyToolWearToState(
  state: ToolMaintenanceState,
  toolId: ToolId,
  drainAmount: number,
): ToolMaintenanceState {
  const cur = state.tools[toolId];
  if (!cur) return state;
  const nextLevel = Math.max(0, Math.min(100, Math.round((cur.level - drainAmount) * 10) / 10));
  return {
    ...state,
    lastUpdatedAt: new Date().toISOString(),
    tools: {
      ...state.tools,
      [toolId]: {
        ...cur,
        level: nextLevel,
        condition: computeToolCondition(nextLevel),
      },
    },
  };
}

export function countToolsNeedingMaintenance(state: ToolMaintenanceState): {
  brokenCount: number;
  lowCount: number;
  totalIssues: number;
} {
  let brokenCount = 0;
  let lowCount = 0;
  TOOL_MAINTENANCE_ORDER.forEach((id) => {
    const c = state.tools[id]?.condition;
    if (c === 'broken') brokenCount++;
    else if (c === 'low') lowCount++;
  });
  return { brokenCount, lowCount, totalIssues: brokenCount + lowCount };
}
