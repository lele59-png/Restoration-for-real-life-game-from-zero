import { pickRandomPhoneModel } from './phoneModels';
import {
  getPhoneFaultComplaint,
  PHONE_FAULT_META,
  pickRandomPhoneFault,
} from './phoneFaults';
import { DEVICE_REPAIR_REWARDS } from './spareParts';
import {
  AppLanguage,
  CustomerAppearance,
  CustomerOrder,
  DeviceId,
  PaymentMethod,
  PhoneFaultType,
  RepairDifficulty,
} from '../types/repair';

const ALL_DEVICE_IDS: DeviceId[] = [
  'smartphone_android',
  'smartphone_4g',
  'smartphone_ios',
  'laptop',
  'psu',
  'monitor',
  'amplifier',
];

const CUSTOMER_NAMES = [
  'Aiman Hakim',
  'Siti Nurhaliza',
  'Rizal Pratama',
  'Mei Ling',
  'Farhan Azizi',
  'Dewi Lestari',
  'Hafizuddin',
  'Nadia Sofea',
  'Kevin Tan',
  'Putri Amanda',
  'Daniel Lim',
  'Irfan Syahmi',
  'Hannah Wong',
  'Zulkhairi',
];

const SHIRT_COLORS = [
  0x2563eb, 0xdc2626, 0x059669, 0xd97706, 0x7c3aed, 0x0891b2, 0xe11d48, 0x4f46e5,
];
const PANTS_COLORS = [0x1e293b, 0x0f172a, 0x334155, 0x3f3f46, 0x1e3a5f];
const SKIN_COLORS = [0xf1c27d, 0xe0ac69, 0xc68642, 0xffdbac, 0x8d5524];
const HAIR_COLORS = [0x111827, 0x271c19, 0x4a3222, 0x090d16, 0x5c4033];
const ACCENT_COLORS = [0xf59e0b, 0x38bdf8, 0x10b981, 0xf43f5e];

const COMPLAINTS_BY_DEVICE: Record<
  DeviceId,
  Record<AppLanguage, string[]>
> = {
  smartphone_android: {
    ms: [
      'Telefon Android saya masuk air hujan semalam, langsung tak boleh cas dan mati total.',
      'Port USB-C telefon ini berkelip hijau berkerak dan bateri langsung tak naik.',
      'Skrin gelap bila tekan power — kedai sebelah kata mungkin bateri soak & port oksidasi.',
    ],
    id: [
      'HP Android saya kena air hujan kemarin, sekarang port USB-C mati total tidak mau ngecas.',
      'Konektor cas berkerak hijau dan baterai tidak terisi sama sekali.',
      'Tiba-tiba mati mendadak, kemungkinan baterai drop dan sub-board USB lembap.',
    ],
    en: [
      'My Android phone caught rain yesterday — USB-C port stopped charging and won’t turn on.',
      'There is green crust around the charging port and the battery drops instantly.',
      'Phone died suddenly; suspecting a deeply discharged battery and corroded USB-C board.',
    ],
  },
  smartphone_4g: {
    ms: [
      'Telefon 4G kerja saya tidak mengecas sejak kabel tersentak dan terkena air kopi.',
      'Lubang Micro-USB terasa longgar & berkarat, bateri asyik padam sendiri.',
      'Telefon ini penting untuk penghantaran — tolong bersihkan port dan tukar baterinya.',
    ],
    id: [
      'HP 4G kerja saya tidak mau ngecas setelah port Micro-USB kena cipratan kopi.',
      'Baterai cepat drop dan port cas terasa lembap berkerak.',
      'HP kurir ini mati total, tolong bersihkan port Micro-USB dan ganti baterainya.',
    ],
    en: [
      'My 4G work phone stopped charging after coffee splashed near the Micro-USB port.',
      'The charging port looks corroded and the battery shuts off immediately.',
      'Need this 4G phone fixed fast — please clean the USB board and swap the dead cell.',
    ],
  },
  smartphone_ios: {
    ms: [
      'iPhone saya keluar amaran "Battery Service" dan sekarang mati terus bila cabut kabel.',
      'Port Lightning berhabuk serta ada oksidasi, bateri L-Shape kembung sedikit.',
      'Tolong periksa arus pengecasan iPhone Pro ini dan ganti bateri L-Shape yang baru.',
    ],
    id: [
      'iPhone Pro saya muncul status "Battery Service" lalu sekarang mati total.',
      'Lubang Lightning kotor oksidasi dan baterai L-Shape sudah drop parah.',
      'Tolong cek jalur cas iPhone ini dan pasang baterai L-Shape baru yang aman.',
    ],
    en: [
      'My iPhone showed "Battery Service" and now refuses to boot off the cable.',
      'Lightning port has oxidation buildup and the L-shaped battery lost all capacity.',
      'Please diagnose the charging flex and install a fresh L-shaped battery safely.',
    ],
  },
  laptop: {
    ms: [
      'Laptop gaming ini panas melampau sampai 95°C dan terus terpadam masa tengah render.',
      'Kipas laptop bising penuh habuk dan pes CPU nampak sudah kering macam kapur.',
      'Bila buka perisian berat sahaja laptop terus thermal shutdown — tolong servis penuh.',
    ],
    id: [
      'Laptop saya overheat tembus 95°C lalu mati mendadak saat dipakai kerja.',
      'Kipas berisik penuh debu dan pasta termal prosesor sepertinya sudah mengering.',
      'Baru buka aplikasi berat langsung thermal shutdown — mohon bersihkan & ganti pasta.',
    ],
    en: [
      'My laptop hits 95°C and shuts down randomly under moderate load.',
      'Cooling fan sounds choked with dust and the thermal paste has probably dried out.',
      'Sudden thermal shutdowns during work — needs a thorough heatsink clean and repaste.',
    ],
  },
  psu: {
    ms: [
      'PC pejabat meletup kecil masa kilat semalam, sekarang PSU 500W langsung tiada kuasa.',
      'Fius kaca kelihatan hitam dan ada bau hangit sedikit dari bahagian belakang PSU.',
      'Kipas PSU tak pusing langsung — tolong nyahcas kapasitor 400V dan ganti komponen rosak.',
    ],
    id: [
      'PC kantor bunyi "pop" saat listrik turun-naik, sekarang PSU 500W mati total.',
      'Sekring kaca tampak gosong dan ada elco output yang menggembung.',
      'Kipas PSU tidak berputar — tolong discharge kapasitor 400V dan ganti part rusaknya.',
    ],
    en: [
      'Office PC popped during a power surge yesterday and now the 500W PSU is completely dead.',
      'Glass fuse looks darkened and a couple of output capacitors appear bulged.',
      'PSU won’t spin up — please discharge the 400V cap safely and replace the faulty parts.',
    ],
  },
  monitor: {
    ms: [
      'Monitor masih ada lampu kuasa biru tetapi skrin gelap gelita — guna lampu suluh nampak bayang!',
      'Separuh skrin berkelip sebelum terus gelap; rasanya lampu LED backlight dah putus.',
      'Skrin monitor tiada gambar terang langsung walaupun kabel HDMI elok.',
    ],
    id: [
      'Monitor masih menyala indikatornya tapi layar gelap total — disenter masih ada bayangan!',
      'Awalnya berkedip lalu backlight mati total, kemungkinan strip LED putus.',
      'Layar gelap padahal input HDMI normal — mohon cek strip LED backlight.',
    ],
    en: [
      'Monitor power LED turns blue, but the screen is pitch black — I can faintly see icons with a flashlight!',
      'Backlight flickered for a few days and then went completely dark.',
      'No backlight illumination at all even though HDMI signal is fine.',
    ],
  },
  amplifier: {
    ms: [
      'Amplifier audio berbunyi "krek-krek" bila pusing tombol volume dan satu saluran suara hilang.',
      'Bunyi speaker kanan terputus-putus bila papan panas — macam kaki IC solder retak.',
      'Tolong cuci tombol potensio dengan IPA dan pateri semula kaki IC kuasa audio.',
    ],
    id: [
      'Amplifier bunyi kresek-kresek saat tombol diputar dan suara sebelah sering hilang.',
      'Channel kanan putus-nyambung saat panas — sepertinya kaki IC audio retak solderannya.',
      'Tolong bersihkan potensiometer dan solder ulang kaki IC audio agar jernih lagi.',
    ],
    en: [
      'My audio amplifier crackles whenever I turn the volume knob and drops one channel.',
      'Right speaker cuts out once warm — looks like cracked cold solder joints on the amp IC.',
      'Please clean the oxidized pots and reflow the audio power IC pins.',
    ],
  },
};

const SERVICE_TAGS_BY_LANG: Record<AppLanguage, string[]> = {
  ms: ['Servis Ekspres', 'Servis Standard', 'Diagnosis Penuh', 'Baik Pulih K3'],
  id: ['Servis Ekspres', 'Servis Standar', 'Diagnosa Penuh', 'Perbaikan K3'],
  en: ['Express Walk-In', 'Standard Service', 'Full Diagnostics', 'Bench Repair'],
};

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateRandomCustomerOrder(
  lang: AppLanguage = 'ms',
  avoidDeviceIds: DeviceId[] = [],
): CustomerOrder {
  const candidateDevices = ALL_DEVICE_IDS.filter((d) => !avoidDeviceIds.includes(d));
  const pool = candidateDevices.length > 0 ? candidateDevices : ALL_DEVICE_IDS;
  const deviceId = pickRandom(pool);

  const difficulties: RepairDifficulty[] = ['easy', 'normal', 'normal', 'hard'];
  const difficulty = pickRandom(difficulties);
  const basePay = DEVICE_REPAIR_REWARDS[deviceId];
  const diffMult = difficulty === 'hard' ? 1.35 : difficulty === 'easy' ? 0.85 : 1.0;
  const marketJitter = Math.round((Math.random() * 16 - 4)); // -4 to +12 Z$
  const quotedReward = Math.max(85, Math.round(basePay * diffMult + marketJitter));

  const paymentMethod: PaymentMethod = Math.random() < 0.5 ? 'cash' : 'online_qr';
  const id = `cust_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const qrReference = `RFZ-${deviceId.slice(0, 3).toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;

  const appearance: CustomerAppearance = {
    shirtHex: pickRandom(SHIRT_COLORS),
    pantsHex: pickRandom(PANTS_COLORS),
    skinHex: pickRandom(SKIN_COLORS),
    hairHex: pickRandom(HAIR_COLORS),
    accentHex: pickRandom(ACCENT_COLORS),
    hasGlasses: Math.random() < 0.38,
    hasCap: Math.random() < 0.32,
  };

  const phoneSpec = pickRandomPhoneModel(deviceId);
  const phoneFault: PhoneFaultType | undefined = phoneSpec ? pickRandomPhoneFault() : undefined;
  const faultRewardBonus = phoneFault ? PHONE_FAULT_META[phoneFault].rewardDelta : 0;
  const adjustedReward = Math.max(85, Math.round((basePay + faultRewardBonus) * diffMult + marketJitter));

  const complaints =
    COMPLAINTS_BY_DEVICE[deviceId][lang] ?? COMPLAINTS_BY_DEVICE[deviceId].ms;
  const complaintText =
    phoneSpec && phoneFault
      ? getPhoneFaultComplaint(lang, phoneFault, phoneSpec.name)
      : pickRandom(complaints);
  const tags = SERVICE_TAGS_BY_LANG[lang] ?? SERVICE_TAGS_BY_LANG.ms;

  return {
    id,
    customerName: pickRandom(CUSTOMER_NAMES),
    appearance,
    deviceId,
    phoneModelId: phoneSpec?.id,
    phoneFault,
    difficulty,
    serviceTag: pickRandom(tags),
    complaint: complaintText,
    quotedReward: adjustedReward,
    paymentMethod,
    qrReference,
    arrivedAt: Date.now(),
    status: 'waiting',
  };
}

/**
 * Generates a deterministic 21x21 QR-style matrix with 3 finder corners and seeded payload bits.
 */
export function generateQrMatrix(seed: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        reserved[r][c] = true;
        if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
          grid[r][c] = false;
        } else if (
          dr === 0 ||
          dr === 6 ||
          dc === 0 ||
          dc === 6 ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        ) {
          grid[r][c] = true;
        } else {
          grid[r][c] = false;
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Seeded PRNG (xorshift32)
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const nextBit = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) % 100 < 52;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!reserved[r][c]) {
        grid[r][c] = nextBit();
      }
    }
  }
  return grid;
}
