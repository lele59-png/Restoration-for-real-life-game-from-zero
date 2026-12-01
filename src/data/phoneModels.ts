import { AppLanguage, DeviceId, PhoneModelId, PhoneModelSpec } from '../types/repair';

export const PHONE_MODELS: Record<PhoneModelId, PhoneModelSpec> = {
  redmi_note_11: {
    id: 'redmi_note_11',
    baseDeviceId: 'smartphone_android',
    brand: 'Xiaomi',
    name: 'Redmi Note 11',
    year: '2022',
    socChip: 'Snapdragon 680',
    batteryCode: 'BN5D',
    batteryMah: 5000,
    pcbVariant: 'dark',
    backFinishHex: 0x264b77,
    frameHex: 0x3b5c85,
    accentHex: 0x38bdf8,
    exteriorSummary: {
      ms: '6.43" AMOLED Punch-Hole · Kaca Matte Twilight Blue · Kamera Quad 50MP',
      id: '6.43" AMOLED Punch-Hole · Kaca Matte Twilight Blue · Kamera Quad 50MP',
      en: '6.43" AMOLED Punch-Hole · Twilight Blue Matte AG · 50MP Quad Cam Island',
    },
    interiorSummary: {
      ms: 'Papan Snapdragon 680 · Bateri BN5D 5000mAh · Sub-Board USB-C + IR Blaster',
      id: 'Mesin Snapdragon 680 · Baterai BN5D 5000mAh · Sub-Board USB-C + IR Blaster',
      en: 'Snapdragon 680 PCB · 5000mAh BN5D Cell · USB-C Sub-Board + Dual Speakers',
    },
    complaints: {
      ms: [
        'Redmi Note 11 saya terkena hujan semalam — port USB-C berkerak hijau dan langsung tak mengecas.',
        'Skrin AMOLED Redmi Note 11 tiba-tiba gelap, kedai kata bateri BN5D drop & port cas kotor.',
        'Telefon Redmi Note 11 tak boleh hidup lepas dicas dengan kabel basah.',
      ],
      id: [
        'Redmi Note 11 saya kena hujan kemarin — port USB-C berkerak hijau dan mati total.',
        'Layar AMOLED Redmi Note 11 gelap total, baterai BN5D 5000mAh drop & sub-board lembap.',
        'HP Redmi Note 11 tidak mau ngecas setelah kabel kena air.',
      ],
      en: [
        'My Redmi Note 11 caught rain yesterday — USB-C port has green crust and refuses to charge.',
        'Redmi Note 11 screen stays black; suspecting a dead BN5D 5000mAh battery and corroded sub-board.',
        'Redmi Note 11 died after plugging in a damp charger.',
      ],
    },
  },
  realme_c15: {
    id: 'realme_c15',
    baseDeviceId: 'smartphone_4g',
    brand: 'realme',
    name: 'Realme C15',
    year: '2020',
    socChip: 'Helio G35 4G',
    batteryCode: 'BLP793',
    batteryMah: 6000,
    pcbVariant: 'green',
    backFinishHex: 0x1d436e,
    frameHex: 0x1e293b,
    accentHex: 0x38bdf8,
    exteriorSummary: {
      ms: '6.5" Mini-Drop LCD · Badan Geometri Marine Blue · Kamera Petak 2x2 + Cap Jari Belakang',
      id: '6.5" Mini-Drop LCD · Bodi Geometri Marine Blue · Kamera Kotak 2x2 + Sidik Jari Belakang',
      en: '6.5" Mini-Drop LCD · Geometric Marine Blue Shell · 2x2 Matrix Quad Cam + Rear FP',
    },
    interiorSummary: {
      ms: 'PCB Hijau Helio G35 · Bateri Mega BLP793 6000mAh · Sub-Board Micro-USB + Jack 3.5mm',
      id: 'PCB Hijau Helio G35 · Baterai Jumbo BLP793 6000mAh · Sub-Board Micro-USB + Jack 3.5mm',
      en: 'Green Helio G35 PCB · Mega 6000mAh BLP793 Battery · Micro-USB & 3.5mm Sub-Board',
    },
    complaints: {
      ms: [
        'Realme C15 kerja saya tertumpah kopi dekat port Micro-USB, bateri 6000mAh terus tak masuk cas.',
        'Lubang pengecas Realme C15 longgar & berkarat hijau, skrin Mini-Drop langsung tak menyala.',
        'Telefon Realme C15 saya padam terus masa buat penghantaran — tolong cuci port & tukar bateri BLP793.',
      ],
      id: [
        'Realme C15 saya ketumpahan kopi di lubang Micro-USB, baterai 6000mAh langsung drop.',
        'Port cas Realme C15 berkerak hijau dan longgar, HP mati total.',
        'HP Realme C15 kurir ini mati mendadak — tolong bersihkan sub-board Micro-USB & ganti baterai BLP793.',
      ],
      en: [
        'Coffee spilled near the Micro-USB port on my Realme C15 and now the 6000mAh battery won’t charge.',
        'My Realme C15 charging port looks corroded and the phone shuts off immediately.',
        'Need my Realme C15 fixed fast — please clean the Micro-USB board and swap the BLP793 battery.',
      ],
    },
  },
  iphone_xr: {
    id: 'iphone_xr',
    baseDeviceId: 'smartphone_ios',
    brand: 'Apple',
    name: 'iPhone XR',
    year: '2018',
    socChip: 'Apple A12 Bionic',
    batteryCode: 'A2034',
    batteryMah: 2942,
    pcbVariant: 'dark',
    backFinishHex: 0xe35444,
    frameHex: 0xd94e3f,
    accentHex: 0xfb7185,
    exteriorSummary: {
      ms: '6.1" Liquid Retina Takuk Lebar · Kaca Coral Red Kilat · Kamera Tunggal 12MP + Bingkai Aluminium',
      id: '6.1" Liquid Retina Notch Lebar · Kaca Coral Red Mengkilap · Kamera Tunggal 12MP + Frame Aluminium',
      en: '6.1" Liquid Retina Wide-Notch · Glossy Coral Glass Back · Single 12MP Camera + Aluminum Rail',
    },
    interiorSummary: {
      ms: 'Papan Tunggal A12 Bionic · Bateri Segi Empat 2942mAh · Taptic Engine & Flex Lightning',
      id: 'Mesin A12 Bionic · Baterai Persegi 2942mAh · Taptic Engine & Flex Lightning',
      en: 'A12 Bionic Rectangular PCB · 2942mAh Rectangular Battery · Taptic Engine & Lightning Flex',
    },
    complaints: {
      ms: [
        'iPhone XR Coral saya keluar amaran Battery Service — bila cabut kabel Lightning terus padam.',
        'Port Lightning iPhone XR berkerak oksidasi dan bateri 2942mAh sudah kembung sedikit.',
        'Tolong buka skru Pentalobe iPhone XR ini, cuci flex pengecas dan tukar bateri baharu.',
      ],
      id: [
        'iPhone XR Coral saya muncul "Battery Service" lalu langsung mati saat kabel dicabut.',
        'Lubang Lightning iPhone XR berkerak dan baterai persegi 2942mAh sudah drop parah.',
        'Tolong cek jalur cas iPhone XR ini dan ganti baterainya yang aman.',
      ],
      en: [
        'My Coral iPhone XR showed "Battery Service" and dies the instant I unplug the Lightning cable.',
        'The Lightning port on this iPhone XR has oxidation crust and the 2942mAh cell lost capacity.',
        'Please open the Pentalobe screws on my iPhone XR, clean the charging flex, and swap the battery.',
      ],
    },
  },
  galaxy_a54: {
    id: 'galaxy_a54',
    baseDeviceId: 'smartphone_android',
    brand: 'Samsung',
    name: 'Galaxy A54 5G',
    year: '2023',
    socChip: 'Exynos 1380 5G',
    batteryCode: 'EB-BA546',
    batteryMah: 5000,
    pcbVariant: 'dark',
    backFinishHex: 0x6b5fa8,
    frameHex: 0x7c72ad,
    accentHex: 0xa78bfa,
    exteriorSummary: {
      ms: '6.4" Super AMOLED 120Hz · Kaca Awesome Violet · 3 Cincin Kamera Terapung',
      id: '6.4" Super AMOLED 120Hz · Kaca Awesome Violet · 3 Cincin Kamera Mengambang',
      en: '6.4" Super AMOLED 120Hz · Awesome Violet Glass · Floating Triple Chrome Camera Rings',
    },
    interiorSummary: {
      ms: 'PCB Exynos 1380 · Ruang Wap Tembaga · Bateri EB-BA546 5000mAh · Gegelung NFC/Qi',
      id: 'Mesin Exynos 1380 · Vapor Chamber Tembaga · Baterai EB-BA546 5000mAh · Coil NFC',
      en: 'Exynos 1380 PCB · Copper Vapor Chamber · 5000mAh EB-BA546 Battery · NFC/Qi Pad',
    },
    complaints: {
      ms: [
        'Samsung Galaxy A54 5G saya keluar amaran kelembapan pada port USB-C dan langsung tak boleh cas.',
        'Galaxy A54 tiba-tiba mati sendiri — bateri 5000mAh turun ke 0% dan port cas berkerak.',
        'Tolong buka panel kaca belakang Galaxy A54 ini dan baiki port USB-C serta baterinya.',
      ],
      id: [
        'Samsung Galaxy A54 5G muncul peringatan kelembapan di port USB-C lalu mati total.',
        'Galaxy A54 baterai EB-BA546 nge-drop dan konektor cas beroksidasi.',
        'Mohon servis Galaxy A54 5G ini, bersihkan sub-board USB-C dan pasang baterai baru.',
      ],
      en: [
        'My Samsung Galaxy A54 5G showed a moisture warning on USB-C and won’t power on anymore.',
        'Galaxy A54 battery dropped to 0% and there is green corrosion inside the USB-C daughterboard.',
        'Please lift the Awesome Violet glass back, clean the USB-C port, and replace the battery.',
      ],
    },
  },
  iphone_15_pro: {
    id: 'iphone_15_pro',
    baseDeviceId: 'smartphone_ios',
    brand: 'Apple',
    name: 'iPhone 15 Pro',
    year: '2023',
    socChip: 'Apple A17 Pro',
    batteryCode: 'A2866',
    batteryMah: 4422,
    pcbVariant: 'matte_black',
    backFinishHex: 0x6f6c66,
    frameHex: 0x8f8b82,
    accentHex: 0x94a3b8,
    exteriorSummary: {
      ms: '6.7" Dynamic Island XDR OLED · Bingkai Natural Titanium · 3 Kamera Pro + Pengimbas LiDAR',
      id: '6.7" Dynamic Island XDR OLED · Frame Natural Titanium · 3 Kamera Pro + LiDAR Scanner',
      en: '6.7" Dynamic Island XDR OLED · Natural Titanium Frame · Triple Pro Cam + LiDAR',
    },
    interiorSummary: {
      ms: 'PCB Bertingkat A17 Pro · Bateri L-Shape 4422mAh · Gelang MagSafe & Perisai EMI',
      id: 'PCB Sandwich A17 Pro · Baterai L-Shape 4422mAh · MagSafe Ring & Shield EMI',
      en: 'A17 Pro Stacked Sandwich PCB · L-Shape 4422mAh Battery · MagSafe Coil & EMI Cowling',
    },
    complaints: {
      ms: [
        'iPhone 15 Pro Titanium saya masuk air dan port pengecasan bawah berkerak — terus tak hidup.',
        'Bateri L-Shape iPhone 15 Pro sudah lemah dan suhu papan A17 Pro agak tinggi bila dicas.',
        'Tolong periksa arus pengecasan iPhone 15 Pro dan pasang bateri L-Shape A2866 yang baharu.',
      ],
      id: [
        'iPhone 15 Pro Titanium saya terkena air, port bawah beroksidasi dan baterai L-Shape mati.',
        'Kesehatan baterai iPhone 15 Pro drop parah, mohon ganti baterai L-Shape A2866.',
        'Tolong cek jalur cas iPhone 15 Pro ini dan bersihkan oksidasi di konektor bawah.',
      ],
      en: [
        'My Natural Titanium iPhone 15 Pro took on water and now the bottom port is corroded and dead.',
        'Battery health on this iPhone 15 Pro collapsed and it won’t boot without a charger.',
        'Please inspect the A17 Pro rail, clean the charging flex, and swap the L-shaped battery.',
      ],
    },
  },
  oppo_a57: {
    id: 'oppo_a57',
    baseDeviceId: 'smartphone_android',
    brand: 'OPPO',
    name: 'OPPO A57',
    year: '2022',
    socChip: 'Helio G35',
    batteryCode: 'BLP923',
    batteryMah: 5000,
    pcbVariant: 'green',
    backFinishHex: 0xb9854a,
    frameHex: 0xa4743d,
    accentHex: 0xf59e0b,
    exteriorSummary: {
      ms: '6.56" Paparan Waterdrop · Kemasan Glowing Gold · 2 Cincin Kamera Halo Besar',
      id: '6.56" Layar Waterdrop · Bodi Glowing Gold · 2 Cincin Kamera Halo Besar',
      en: '6.56" Waterdrop Display · Sunset Glowing Gold · Dual Halo Camera Rings + Flat Rail',
    },
    interiorSummary: {
      ms: 'PCB Hijau Helio · Bateri BLP923 5000mAh · Sub-Board USB-C + Bicu Audio 3.5mm',
      id: 'PCB Hijau Helio · Baterai BLP923 5000mAh · Sub-Board USB-C + Jack Audio 3.5mm',
      en: 'Green Helio PCB · 5000mAh BLP923 Battery · USB-C + 3.5mm Headphone Sub-Board',
    },
    complaints: {
      ms: [
        'OPPO A57 emas saya tak masuk cas langsung selepas lubang USB-C kena air hujan.',
        'Bateri BLP923 OPPO A57 cepat kosong dan skrin gelap bila tekan butang kuasa sisi.',
        'Tolong servis port USB-C OPPO A57 ini dan gantikan bateri 5000mAh yang rosak.',
      ],
      id: [
        'OPPO A57 Glowing Gold saya tidak mau mengisi daya setelah port USB-C lembap.',
        'Baterai BLP923 OPPO A57 drop parah dan port cas berkerak hijau.',
        'Mohon bersihkan konektor USB-C OPPO A57 dan ganti baterai 5000mAh-nya.',
      ],
      en: [
        'My Glowing Gold OPPO A57 stopped charging after rain got into the bottom USB-C port.',
        'The BLP923 battery on this OPPO A57 drains immediately and the charging port has crust.',
        'Please clean the USB-C board and replace the 5000mAh battery in my OPPO A57.',
      ],
    },
  },
};

export const PHONE_MODEL_LIST: PhoneModelSpec[] = [
  PHONE_MODELS.redmi_note_11,
  PHONE_MODELS.realme_c15,
  PHONE_MODELS.iphone_xr,
  PHONE_MODELS.galaxy_a54,
  PHONE_MODELS.iphone_15_pro,
  PHONE_MODELS.oppo_a57,
];

export function isSmartphoneDevice(deviceId: DeviceId): boolean {
  return (
    deviceId === 'smartphone_android' ||
    deviceId === 'smartphone_4g' ||
    deviceId === 'smartphone_ios'
  );
}

export function getDefaultPhoneModelForDevice(deviceId: DeviceId): PhoneModelId | undefined {
  if (deviceId === 'smartphone_android') return 'redmi_note_11';
  if (deviceId === 'smartphone_4g') return 'realme_c15';
  if (deviceId === 'smartphone_ios') return 'iphone_xr';
  return undefined;
}

export function getPhoneModelSpec(
  phoneModelId?: PhoneModelId,
  fallbackDeviceId?: DeviceId,
): PhoneModelSpec | null {
  if (phoneModelId && PHONE_MODELS[phoneModelId]) {
    return PHONE_MODELS[phoneModelId];
  }
  if (fallbackDeviceId) {
    const defId = getDefaultPhoneModelForDevice(fallbackDeviceId);
    if (defId) return PHONE_MODELS[defId];
  }
  return null;
}

export function getPhoneModelsForDevice(deviceId: DeviceId): PhoneModelSpec[] {
  return PHONE_MODEL_LIST.filter((m) => m.baseDeviceId === deviceId);
}

export function pickRandomPhoneModel(deviceId: DeviceId): PhoneModelSpec | null {
  const candidates = getPhoneModelsForDevice(deviceId);
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function getPhoneDisplayTitle(
  deviceId: DeviceId,
  phoneModelId: PhoneModelId | undefined,
  fallbackCaseName: string,
  lang: AppLanguage,
): string {
  const spec = getPhoneModelSpec(phoneModelId, deviceId);
  if (!spec) return fallbackCaseName;
  void lang;
  return `${spec.name} (${spec.socChip})`;
}
