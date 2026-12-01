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
  'powerbank',
  'inverter',
  'adapter',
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
      'Telefon saya terkena hujan semalam, lepas tu langsung tak boleh cas dan tak mahu hidup.',
      'Bila cucuk kabel cas langsung tiada tanda masuk, skrin gelap saja dari pagi.',
      'Telefon ini tiba-tiba padam sendiri masa digunakan dan sekarang tak boleh dihidupkan.',
    ],
    id: [
      'HP saya kehujanan kemarin, setelah itu tidak mau dicas dan mati total.',
      'Dicolok charger tidak ada tanda masuk sama sekali, layar gelap dari pagi.',
      'Tiba-tiba mati sendiri waktu dipakai dan sekarang tidak mau menyala lagi.',
    ],
    en: [
      'My phone got caught in the rain yesterday — now it won’t charge or turn on at all.',
      'Nothing happens when I plug in the charger and the screen stays completely black.',
      'It suddenly shut off while I was using it and hasn’t turned back on since.',
    ],
  },
  smartphone_4g: {
    ms: [
      'Telefon kerja saya tertumpah air kopi sikit semalam, sekarang tak masuk cas.',
      'Kabel cas asyik longgar bila dicucuk dan telefon cepat sangat terpadam.',
      'Telefon ini terus mati masa saya tengah buat penghantaran tadi.',
    ],
    id: [
      'HP kerja saya ketumpahan kopi sedikit kemarin, sekarang tidak mau mengisi.',
      'Kabel cas terasa goyang saat dicolok dan HP cepat sekali mati sendiri.',
      'HP ini mendadak mati di tengah jalan waktu dipakai kerja tadi.',
    ],
    en: [
      'Some coffee splashed on my work phone yesterday and now it won’t charge.',
      'The charger feels loose and the phone shuts off right after turning on.',
      'My work phone died unexpectedly while I was out on a delivery.',
    ],
  },
  smartphone_ios: {
    ms: [
      'Telefon ini asyik mati sendiri kalau tak dicucuk kabel, lepas tu sekarang langsung tak hidup.',
      'Bila cas tak naik-naik peratusnya dan badan belakang terasa sedikit menonjol.',
      'Tiba-tiba skrin gelap dan tak mahu menyala walaupun dah lama dicas.',
    ],
    id: [
      'HP ini sering mati mendadak kalau kabel dilepas, sekarang mati total.',
      'Dicas persentasenya tidak mau naik dan bagian belakang terasa agak menonjol.',
      'Layarnya tiba-tiba gelap dan tidak mau nyala meski sudah dicas lama.',
    ],
    en: [
      'It kept shutting down whenever unplugged, and now it won’t turn on at all.',
      'Battery percentage stopped going up and the back feels slightly raised.',
      'Screen went dark suddenly and won’t wake up even after charging for hours.',
    ],
  },
  laptop: {
    ms: [
      'Laptop saya cepat sangat panas bila buat kerja, lepas tu terus terpadam sendiri.',
      'Kipas laptop bunyi bising sangat dan bahagian bawahnya panas membahang.',
      'Baru buka beberapa minit laptop terus mati mengejut setiap kali pasang aplikasi berat.',
    ],
    id: [
      'Laptop saya cepat sekali panas waktu dipakai kerja, lalu tiba-tiba mati sendiri.',
      'Suara kipasnya berisik sekali dan bagian bawahnya terasa panas sekali.',
      'Baru dipakai sebentar langsung mati mendadak setiap buka program berat.',
    ],
    en: [
      'My laptop overheats really fast during work and suddenly shuts itself off.',
      'The fan sounds super loud and the bottom gets scorching hot.',
      'It shuts down out of nowhere just minutes after opening heavier apps.',
    ],
  },
  psu: {
    ms: [
      'Komputer pejabat meletup kecil masa kilat semalam, lepas tu langsung tak boleh hidup.',
      'Ada bau hangit sikit dari belakang kotak PC dan lampu papan induk tak menyala.',
      'Tiba-tiba elektrik rumah jatuh semalam, sekarang unit bekalan kuasa PC ni senyap terus.',
    ],
    id: [
      'PC kantor bunyi letupan kecil pas hujan petir kemarin, sekarang mati total.',
      'Sempat tercium bau gosong dari belakang PC dan tidak mau menyala lagi.',
      'Kemarin listrik sempat naik-turun, setelah itu kotak power PC ini mati total.',
    ],
    en: [
      'Office PC made a small pop during a storm yesterday and won’t power on anymore.',
      'There was a faint burnt smell from the back of the PC and now it has zero power.',
      'Power flickered at the office yesterday and the computer died right after.',
    ],
  },
  monitor: {
    ms: [
      'Lampu kuasa monitor menyala tapi skrinnya gelap gelita tak nampak apa-apa.',
      'Skrin berkelip beberapa hari lepas tu terus gelap terus masa saya guna.',
      'Gambar tak keluar terang langsung, tapi bila suluh dekat-dekat macam ada bayang.',
    ],
    id: [
      'Lampu indikator monitornya nyala, tapi layarnya gelap total tidak kelihatan gambar.',
      'Kemarin layarnya sempat kedip-kedip lalu langsung gelap saat dipakai.',
      'Layar tampak hitam semua, tapi kalau disenter dekat-dekat masih ada bayangan gambar.',
    ],
    en: [
      'The monitor power light turns on, but the screen stays completely black.',
      'The display flickered for a couple of days and then went totally dark.',
      'Screen looks pitch black, though I can faintly see shapes if I shine a light on it.',
    ],
  },
  amplifier: {
    ms: [
      'Speaker saya bunyi berdengung kuat dan suara sebelah kanan hilang.',
      'Bila pusing tombol volume keluar bunyi kresek-kresek dan suara kadang putus.',
      'Mula-mula elok, tapi bila dah pasang lama bunyi sebelah mula hilang.',
    ],
    id: [
      'Amplifier saya keluar suara dengung keras dan speaker sebelah kanan tidak bunyi.',
      'Kalau tombol volumenya diputar bunyi kresek-kresek dan suaranya suka putus.',
      'Awalnya normal, tapi lama-lama suara sebelah kanan hilang sendiri.',
    ],
    en: [
      'My amplifier makes a loud humming noise and the right speaker has no sound.',
      'Turning the volume knob makes loud crackles and the audio keeps cutting out.',
      'Sound starts fine at first, then one side drops out after a few minutes.',
    ],
  },
  powerbank: {
    ms: [
      'Powerbank saya langsung tak boleh cas telefon dan bodi tengahnya nampak kembung sikit.',
      'Bila cucuk kabel nak cas semula, lampu indikator powerbank tak berkelip langsung.',
      'Powerbank tertinggal dalam kereta panas semalam, sekarang langsung mati tak berfungsi.',
    ],
    id: [
      'Powerbank saya tidak mau mengisi HP lagi dan bodinya tampak agak menggembung.',
      'Saat dicolok kabel untuk diisi ulang, lampu indikatornya mati tidak menyala.',
      'Kemarin powerbank ketinggalan di mobil yang panas, sekarang tidak berfungsi.',
    ],
    en: [
      'My powerbank stopped charging my phone and the casing looks slightly puffed up.',
      'None of the indicator lights turn on even when I plug it in to recharge.',
      'Left my powerbank in a hot car yesterday and now it’s completely dead.',
    ],
  },
  inverter: {
    ms: [
      'Inverter kereta ni terpasang terbalik ke bateri tadi, terus berbunyi dan mati.',
      'Saya sambung peralatan berat sikit tadi, lepas tu inverter ni terus padam tak keluar arus.',
      'Bila hidupkan suis inverter, kipas dan lampunya langsung tak menyala.',
    ],
    id: [
      'Inverter ini tadi tidak sengaja terpasang terbalik ke aki, lalu langsung mati.',
      'Tadi dipakai menyalakan alat yang agak berat, setelah itu mati total tidak keluar listrik.',
      'Sakelar sudah dinyalakan tapi kipas dan lampu inverter tidak mau hidup sama sekali.',
    ],
    en: [
      'The inverter clamps got hooked up backwards by mistake and it died right away.',
      'Plugged in a heavy appliance earlier, and the inverter shut off and won’t come back on.',
      'Flipping the power switch gives no fan spin, no lights, and no outlet power.',
    ],
  },
  adapter: {
    ms: [
      'Adaptor ni lampu kecilnya berkelip-kelip lemah dan alat saya asyik mati hidup sendiri.',
      'Semalam hujan kilat, lepas tu adaptor ini tak hidupkan alat saya langsung.',
      'Adaptor rasa panas sangat dan keluarannya macam tak cukup tenaga.',
    ],
    id: [
      'Lampu kecil di adaptor ini cuma kedip-kedip lemah dan alatnya mati-hidup terus.',
      'Kemarin listrik sempat mati lampu, sekarang adaptornya tidak mau menyalakan alat.',
      'Adaptornya terasa panas dan alat yang disambung langsung mati saat dinyalakan.',
    ],
    en: [
      'The little light on this power brick just blinks weakly and my device keeps rebooting.',
      'After a power outage yesterday, this adapter won’t power my equipment anymore.',
      'The adapter gets warm and my gear shuts down the moment I turn it on.',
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

export function pickRandomDifficulty(): RepairDifficulty {
  const difficulties: RepairDifficulty[] = ['easy', 'normal', 'hard', 'expert'];
  return pickRandom(difficulties);
}

export function generateRandomCustomerOrder(
  lang: AppLanguage = 'ms',
  avoidDeviceIds: DeviceId[] = [],
): CustomerOrder {
  const candidateDevices = ALL_DEVICE_IDS.filter((d) => !avoidDeviceIds.includes(d));
  const pool = candidateDevices.length > 0 ? candidateDevices : ALL_DEVICE_IDS;
  const deviceId = pickRandom(pool);

  const difficulty = pickRandomDifficulty();
  const basePay = DEVICE_REPAIR_REWARDS[deviceId];
  const diffMult =
    difficulty === 'expert' ? 1.55 : difficulty === 'hard' ? 1.35 : difficulty === 'easy' ? 0.85 : 1.0;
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
