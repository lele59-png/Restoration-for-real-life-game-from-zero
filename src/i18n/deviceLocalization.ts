import { DEVICE_CASES } from '../data/devices';
import { applyPhoneFaultCaseOverlay } from '../data/phoneFaults';
import { PHONE_MODELS } from '../data/phoneModels';
import {
  AppLanguage,
  DeviceCase,
  DeviceId,
  MultimeterMode,
  PartSpec,
  PhoneFaultType,
  PhoneModelId,
  SparePartCatalogItem,
  SparePartId,
} from '../types/repair';

type PartOverlay = Partial<
  Pick<PartSpec, 'name' | 'functionDesc' | 'realLifeCheck' | 'safetyWarning' | 'faultSymptom'>
> & {
  readings?: {
    healthy?: Partial<Record<MultimeterMode, { interpretation: string }>>;
    faulty?: Partial<Record<MultimeterMode, { interpretation: string }>>;
  };
};

type StepOverlay = {
  title: string;
  instruction: string;
  realLifeTip: string;
  safetyNote?: string;
};

interface DeviceCaseOverlay {
  name: string;
  subtitle: string;
  difficulty: 'Pemula' | 'Menengah' | 'Lanjutan';
  difficultyBadgeText?: string;
  estimatedMinutes: string;
  realLifeSymptom: string;
  rootCause: string;
  safetyBrief: string;
  toolsSummary: string[];
  parts: Record<string, PartOverlay>;
  steps: Record<string, StepOverlay>;
  realLifeGuide: Array<{ title: string; summary: string; bullets: string[] }>;
  powerTestResult: {
    title: string;
    metrics: Array<{ label: string; before: string; after: string }>;
    summary: string;
  };
}

const DIFFICULTY_BADGE_MAP: Record<AppLanguage, Record<string, string>> = {
  ms: { Pemula: 'Pemula', Menengah: 'Pertengahan', Lanjutan: 'Lanjutan' },
  id: { Pemula: 'Pemula', Menengah: 'Menengah', Lanjutan: 'Lanjutan' },
  en: { Pemula: 'Beginner', Menengah: 'Intermediate', Lanjutan: 'Advanced' },
};

const PART_CATEGORY_LABELS: Record<AppLanguage, Record<string, string>> = {
  ms: {
    'Casing & Sekrup': 'Penutup & Skru',
    'Keselamatan & Daya': 'Keselamatan & Kuasa',
    'PCB & IC': 'PCB & IC',
    'Kapasitor & Fuse': 'Kapasitor & Fius',
    'Pendingin & Termal': 'Penyejuk & Termal',
    'Display & Audio': 'Paparan & Audio',
  },
  id: {
    'Casing & Sekrup': 'Casing & Sekrup',
    'Keselamatan & Daya': 'Keselamatan & Daya',
    'PCB & IC': 'PCB & IC',
    'Kapasitor & Fuse': 'Kapasitor & Fuse',
    'Pendingin & Termal': 'Pendingin & Termal',
    'Display & Audio': 'Display & Audio',
  },
  en: {
    'Casing & Sekrup': 'Housing & Screws',
    'Keselamatan & Daya': 'Safety & Power',
    'PCB & IC': 'PCB & ICs',
    'Kapasitor & Fuse': 'Capacitors & Fuses',
    'Pendingin & Termal': 'Cooling & Thermal',
    'Display & Audio': 'Display & Audio',
  },
};

export function getLocalizedPartCategory(category: string, lang: AppLanguage): string {
  return PART_CATEGORY_LABELS[lang]?.[category] ?? category;
}

export function getLocalizedDifficultyLabel(difficulty: string, lang: AppLanguage): string {
  return DIFFICULTY_BADGE_MAP[lang]?.[difficulty] ?? difficulty;
}

const DEVICE_OVERLAYS_MS: Record<DeviceId, DeviceCaseOverlay> = {
  smartphone_android: {
    name: 'Telefon Pintar Android 5G',
    subtitle: 'Mati Total & Tidak Mengecas (USB-C)',
    difficulty: 'Pemula',
    estimatedMinutes: '4–6 Minit',
    realLifeSymptom:
      'Telefon Android tidak menyala langsung apabila butang kuasa ditekan dan skrin AMOLED kekal gelap ketika dicucuk pengecas PD 5V/9V.',
    rootCause:
      'Bateri Li-Po mengalami nyahcas lampau (voltan jatuh di bawah had perlindungan BMS 2.1V) disertai kakisan pada sub-papan port USB-C.',
    safetyBrief:
      'Sentiasa pakai gelang anti-statik ESD dan TANGGALKAN penyambung bateri terlebih dahulu sebelum menyentuh komponen lain di papan induk. Jangan sesekali mencucuk bateri Li-Po dengan pemutar skru logam!',
    toolsSummary: ['Pemutar Skru #000', 'Alat K3 ESD', 'Multimeter DC V', 'Berus IPA 99%', 'Solder'],
    parts: {
      sm_screws: {
        name: '6 Skru Midframe (Phillips #000)',
        functionDesc: 'Mengunci plat pelindung EMI dan rangka tengah supaya penyambung fleksibel tidak tercabut.',
        realLifeCheck: 'Guna pemutar skru magnetik #000. Susun skru di atas tikar magnet mengikut kedudukan asal.',
      },
      sm_backcover: {
        name: 'Panel Kaca Belakang & Modul Kamera',
        functionDesc: 'Melindungi komponen dalaman daripada habuk, lembapan, serta menempatkan kaca lensa tiga kamera.',
        realLifeCheck: 'Panaskan tepi gam penutup belakang 70–80°C lalu umpil perlahan menggunakan spudger plastik.',
      },
      sm_battery: {
        name: 'Bateri Li-Po 3.85V 4500mAh',
        functionDesc: 'Membekalkan kuasa utama 3.7V–4.35V DC kepada PMIC melalui penyambung FPC.',
        realLifeCheck: 'Ukur voltan terminal +/- dengan Multimeter DC V. Bateri sihat sekurang-kurangnya 3.6V–4.2V.',
        safetyWarning: 'WAJIB cabut penyambung bateri dengan spudger plastik sebelum menyentuh papan USB-C!',
        faultSymptom: 'Voltan terukur jatuh ke 2.08V (Soak / BMS terkunci).',
      },
      sm_usbc_board: {
        name: 'Sub-Papan Port USB-C & Laluan VBUS',
        functionDesc: 'Menerima voltan 5V–9V daripada pengecas dan menyalurkannya ke IC pengecasan.',
        realLifeCheck: 'Periksa pin port USB-C daripada kakisan kehijauan. Bersihkan dengan berus halus & IPA 99%, lalu ukur VBUS (~5.05V).',
        faultSymptom: 'Kakisan putih/hijau pada pin VBUS menyebabkan rintangan tinggi & pengecasan gagal.',
      },
      sm_mainboard: {
        name: 'Papan Logik Utama Android (SoC & PMIC)',
        functionDesc: 'Papan litar utama mengandungi Pemproses Snapdragon SoC, Memori UFS 4.0/RAM, dan PMIC.',
        realLifeCheck: 'Semak ketiadaan litar pintas pada laluan VCC_MAIN di kapasitor sekitar PMIC menggunakan mode Keterusan.',
      },
    },
    steps: {
      sm_step_1: {
        title: 'Pasang Gelang Anti-Statik ESD',
        instruction: 'Pilih alat Safety K3 (3) lalu klik badan telefon pintar Android untuk mengaktifkan perlindungan ESD.',
        realLifeTip: 'Cas elektrik statik badan manusia (>3,000V) mampu merosakkan cip sensitif seperti PMIC dan SoC.',
        safetyNote: 'Pastikan telefon dimatikan dan dulang SIM dikeluarkan dahulu.',
      },
      sm_step_2: {
        title: 'Buka Panel Kaca Belakang',
        instruction: 'Gunakan alat Inspeksi (1) lalu klik Panel Belakang untuk mengangkat penutup kaca.',
        realLifeTip: 'Gunakan pick plastik nipis supaya tidak mencalarkan kaca atau memutuskan reben pengimbas cap jari.',
      },
      sm_step_3: {
        title: 'Buka 6 Skru Midframe',
        instruction: 'Pilih Pemutar Skru (2) dan klik kawasan skru midframe untuk membuka keenam-enam skru.',
        realLifeTip: 'Jangan paksa mata skru yang tidak sepadan agar kepala skru mikro tidak haus.',
      },
      sm_step_4: {
        title: 'Putus Penyambung Bateri (Wajib!)',
        instruction: 'Gunakan Safety K3 (3) pada Bateri Li-Po untuk memutuskan penyambung FPC bateri sebelum menyentuh papan lain.',
        realLifeTip: 'Peraturan emas juruteknik telefon: PENYAMBUNG BATERI ialah yang pertama dicabut dan yang terakhir dipasang semula!',
        safetyNote: 'Menyentuh kabel fleksibel semasa bateri bersambung berisiko membakar penapis lampu latar atau PMIC.',
      },
      sm_step_5: {
        title: 'Ukur Voltan Bateri (Multimeter DC V)',
        instruction: 'Pilih Multimeter (4), tetapkan ke DC Volts (V⎓), lalu sentuh Bateri Li-Po.',
        realLifeTip: 'Bateri Li-Po 3.85V di bawah 2.8V menandakan sel rosak sehingga pengecasan disekat.',
      },
      sm_step_6: {
        title: 'Bersihkan Kakisan Sub-Papan USB-C',
        instruction: 'Pilih Berus IPA (6) dan klik Sub-Papan USB-C untuk menanggalkan kerak kakisan pada pin pengecasan.',
        realLifeTip: 'Gunakan Isopropyl Alcohol (IPA) 99% dan berus anti-statik. Elakkan air atau cecair menghakis.',
      },
      sm_step_7: {
        title: 'Ganti Bateri Li-Po Baharu',
        instruction: 'Pilih Solder & Fluks (5) lalu klik Bateri Li-Po untuk memasang sel baharu 3.92V (biarkan FPC terbuka dahulu).',
        realLifeTip: 'Titiskan sedikit IPA di tepi pelekat bateri lama untuk melembutkan gam sebelum menarik pull-tab perlahan.',
      },
      sm_step_8: {
        title: 'Sambung Semula Penyambung FPC Bateri',
        instruction: 'Pilih Spudger / Inspeksi (1) lalu klik Bateri Li-Po untuk menekan penyambung FPC bateri ke soket papan induk.',
        realLifeTip: 'Penyambung bateri sentiasa dipasang paling akhir tepat sebelum plat EMI dan skru dipasang.',
      },
      sm_step_9: {
        title: 'Ketatkan 6 Skru Midframe & Plat EMI',
        instruction: 'Pilih Pemutar Skru (2) lalu klik kawasan skru midframe untuk mengunci semula 6 skru plat pelindung EMI.',
        realLifeTip: 'Pastikan semua skru panjang dan pendek dikembalikan ke lubang asal sebelum menutup panel belakang.',
      },
      sm_step_10: {
        title: 'Pasang Semula Panel Kaca Belakang',
        instruction: 'Pilih Inspeksi (1) lalu klik Panel Kaca Belakang untuk menutup semula badan Android.',
        realLifeTip: 'Uji nyala, pengecasan pantas, dan skrin sentuh dahulu sebelum melekat gam kekal B7000.',
      },
      sm_step_11: {
        title: 'Uji Nyala & Pengecasan Pantas USB-C',
        instruction: 'Tekan butang "Uji Nyala" di sudut kanan bawah untuk mengesahkan arus pengecasan USB-C dan but sistem.',
        realLifeTip: 'Guna USB Ampere Meter untuk mengesahkan rundingan PD/Fast Charge stabil pada 9V / 2.35A.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Diagnosis Telefon Android Mati Total Secara Sistematik',
        summary: 'Jangan terus menganggap cip CPU/UFS rosak. 70% kes berpunca daripada bateri soak atau port USB-C kotor.',
        bullets: [
          'Periksa port USB-C dengan lampu suluh: bersihkan habuk termampat yang menghalang kabel masuk penuh.',
          'Sambung ke USB Ampere Meter: 0.00A bermaksud laluan putus; 0.05–0.15A lazimnya bateri nyahcas lampau.',
          'Panaskan penutup belakang (~70°C) dan cabut soket bateri paling awal.',
        ],
      },
      {
        title: '2. Semak Bateri dengan Multimeter',
        summary: 'Tetapkan multimeter digital ke DC Volts (V⎓). Sentuh probe merah ke (+) dan hitam ke (-).',
        bullets: [
          '3.70V – 4.35V: Bateri sihat untuk menghidupkan telefon.',
          '3.00V – 3.50V: Bateri lemah, perlukan cas perlahan 5V 1A.',
          'Di bawah 2.80V atau 0.00V: Sel rosak atau BMS terputus — tukar bateri baharu.',
        ],
      },
    ],
    powerTestResult: {
      title: 'Telefon Pintar Android Menyala & Fast Charging Aktif!',
      metrics: [
        { label: 'Voltan Bateri', before: '2.08 V (Drop)', after: '3.94 V (Sihat)' },
        { label: 'Voltan Laluan VBUS', before: '1.14 V (Kakisan)', after: '5.06 V (Stabil)' },
        { label: 'Arus Pengecasan', before: '0.00 A', after: '2.35 A (Fast Charge)' },
      ],
      summary: 'Sistem Android berjaya but normal, skrin AMOLED menyala cerah, dan pengecasan pantas aktif tanpa panas melampau.',
    },
  },

  smartphone_4g: {
    name: 'Telefon Pintar 4G LTE (Micro-USB)',
    subtitle: 'Tidak Boleh Cas, Port Micro-USB & Bateri 4000mAh',
    difficulty: 'Pemula',
    estimatedMinutes: '4–6 Minit',
    realLifeSymptom:
      'Telefon 4G LTE mati terus apabila dicas pengecas 5V 2A, tiada ikon bateri muncul, dan isyarat 4G kerap hilang sebelum bateri habis.',
    rootCause:
      'Sel bateri Li-Ion 3.8V 4000mAh mengalami drop teruk (2.18V) disertai kakisan lembap pada pin port Micro-USB & sub-papan antena 4G.',
    safetyBrief:
      'Pasang gelang ESD, buka penutup belakang polikarbonat klip secara berhati-hati (elak menarik reben pengimbas cap jari!), buka 8 skru midframe, lalu WAJIB putus soket FPC bateri sebelum menyentuh sub-papan Micro-USB.',
    toolsSummary: ['Pemutar Skru #000', 'Alat K3 ESD', 'Multimeter DC V', 'Berus IPA 99%', 'Solder'],
    parts: {
      s4g_screws: {
        name: '8 Skru Midframe Plastik (Phillips #000)',
        functionDesc: 'Mengikat rangka pelindung midframe yang menutup papan logik 4G, bateri, dan sub-papan Micro-USB.',
        realLifeCheck: 'Gunakan pemutar skru Phillips #000 bermagnet dan susun kelapan-lapan skru di atas tikar magnet.',
      },
      s4g_backcover: {
        name: 'Penutup Belakang Polikarbonat & Pengimbas Cap Jari',
        functionDesc: 'Cangkerang polikarbonat klip snap-on dengan lubang dwi-kamera & gelang sensor cap jari belakang.',
        realLifeCheck: 'Keluarkan dulang Dual-SIM + microSD dahulu, kemudian cungkil celah sisi menggunakan pick plastik nipis.',
      },
      s4g_battery: {
        name: 'Bateri Li-Ion 4G 3.8V 4000mAh',
        functionDesc: 'Membekalkan kuasa utama 3.7V–4.35V DC kepada PMIC dan penguat isyarat 4G LTE PA melalui soket FPC.',
        realLifeCheck: 'Ukur voltan terminal bateri dengan Multimeter DC V. Sel sihat terbaca 3.7V–4.2V; di bawah 2.8V wajib diganti.',
        safetyWarning: 'WAJIB cabut soket FPC bateri dengan spudger plastik sebelum menyentuh sub-papan Micro-USB!',
        faultSymptom: 'Voltan jatuh ke 2.18V sehingga peranti gagal but & arus cas disekat.',
      },
      s4g_usb_board: {
        name: 'Sub-Papan Micro-USB, Bicu 3.5mm & Antena 4G',
        functionDesc: 'Memuatkan port pengecas Micro-USB 5V 2A, bicu audio 3.5mm, mikrofon bawah, pembesar suara & pad koaksial antena 4G LTE.',
        realLifeCheck: 'Bersihkan pin Micro-USB dan laluan VBUS daripada kerak kehijauan guna berus IPA 99%, lalu sahkan VBUS ~5.04V.',
        faultSymptom: 'Kakisan lembap pada pin VBUS Micro-USB menjatuhkan voltan ke 1.08V.',
      },
      s4g_mainboard: {
        name: 'Papan Logik 4G LTE (Helio SoC, eMMC & RF PA)',
        functionDesc: 'Papan induk mengandungi SoC 4G, storan eMMC 5.1, PMIC, serta modul penguat isyarat 4G LTE dengan kabel koaksial putih.',
        realLifeCheck: 'Semak laluan VSYS di sekitar PMIC dalam mode Keterusan bagi memastikan tiada kapasitor litar pintas ke bumi.',
      },
    },
    steps: {
      s4g_step_1: {
        title: 'Pasang Gelang Anti-Statik ESD',
        instruction: 'Pilih alat Safety K3 (3) lalu klik badan Telefon 4G untuk mengaktifkan perlindungan ESD sebelum membuka penutup.',
        realLifeTip: 'Cip RF 4G dan PMIC sangat sensitif terhadap nyahcas elektrik statik semasa cangkerang polikarbonat dibuka.',
        safetyNote: 'Keluarkan dulang Dual-SIM + microSD dengan jarum SIM sebelum mengumpil penutup belakang!',
      },
      s4g_step_2: {
        title: 'Buka Penutup Belakang Polikarbonat',
        instruction: 'Pilih alat Inspeksi & Spudger (1) lalu klik Penutup Belakang Polikarbonat untuk membuka klip cangkerang.',
        realLifeTip: 'Bagi telefon 4G bercangkerang klip snap-on, buka perlahan di sekeliling bingkai dengan pick plastik.',
      },
      s4g_step_3: {
        title: 'Buka 8 Skru Midframe',
        instruction: 'Pilih Pemutar Skru (2) dan klik kawasan skru midframe untuk menanggalkan ke-8 skru pengunci.',
        realLifeTip: 'Susun ke-8 skru Phillips #000 pada tikar magnet supaya panjang ulir atas dan bawah tidak tertukar.',
      },
      s4g_step_4: {
        title: 'Putus Penyambung FPC Bateri',
        instruction: 'Gunakan Safety K3 (3) pada Bateri Li-Ion untuk memutuskan soket FPC sebelum menyentuh sub-papan Micro-USB.',
        realLifeTip: 'Sentiasa cabut bateri dahulu sebelum menyentuh kabel koaksial antena 4G atau papan pengecas!',
        safetyNote: 'Mengumpil sub-papan Micro-USB ketika bateri bersambung berisiko memintas IC pengecas.',
      },
      s4g_step_5: {
        title: 'Ukur Voltan Bateri 4000mAh (DC V)',
        instruction: 'Pilih Multimeter (4), tukar ke mod DC Volts (V⎓), lalu sentuh Bateri Li-Ion 4G.',
        realLifeTip: 'Bateri 3.8V yang jatuh ke 2.18V menyebabkan IC pengecas menyekat arus pre-charge.',
      },
      s4g_step_6: {
        title: 'Bersihkan Kakisan Sub-Papan Micro-USB',
        instruction: 'Pilih Berus IPA (6) dan klik Sub-Papan Micro-USB untuk menanggalkan kerak oksida pada pin cas & laluan VBUS.',
        realLifeTip: 'Port Micro-USB mudah memerangkap lembapan dan habuk; berus menggunakan IPA 99% sehingga pin berkilat.',
      },
      s4g_step_7: {
        title: 'Pasang Bateri Li-Ion 4000mAh Baharu',
        instruction: 'Pilih Solder & Fluks (5) lalu klik Bateri Li-Ion untuk memasang sel 4000mAh baharu (biarkan FPC terbuka dahulu).',
        realLifeTip: 'Tarik pelekat bateri selari dengan permukaan casis supaya sel lama tidak bengkok.',
      },
      s4g_step_8: {
        title: 'Sambung Semula Penyambung FPC Bateri',
        instruction: 'Pilih Spudger / Inspeksi (1) lalu klik Bateri Li-Ion untuk memasang semula penyambung FPC ke papan logik 4G.',
        realLifeTip: 'Pastikan kabel koaksial putih antena 4G juga terpasang kemas supaya isyarat LTE penuh.',
      },
      s4g_step_9: {
        title: 'Ketatkan 8 Skru Midframe',
        instruction: 'Pilih Pemutar Skru (2) lalu klik kawasan skru midframe untuk mengunci semula 8 skru rangka pelindung.',
        realLifeTip: 'Pastikan perumah pembesar suara bawah tidak menyepit kabel antena putih sebelum mengetatkan skru.',
      },
      s4g_step_10: {
        title: 'Pasang Semula Penutup Belakang Polikarbonat',
        instruction: 'Pilih Inspeksi (1) lalu klik Penutup Belakang Polikarbonat untuk mengunci klip bodi Telefon 4G.',
        realLifeTip: 'Tekan klip di bahagian kamera dahulu, kemaskan keliling bingkai, dan masukkan semula dulang SIM.',
      },
      s4g_step_11: {
        title: 'Uji Nyala, Cas 10W & Isyarat 4G LTE',
        instruction: 'Tekan butang "Uji Nyala" di kanan bawah untuk mengesahkan telefon hidup, cas Micro-USB 5V/2A masuk, dan rangkaian 4G aktif.',
        realLifeTip: 'Sahkan arus cas ~1.95A (10W) stabil dan penunjuk 4G LTE kembali penuh.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Masalah Lazim Telefon 4G LTE Port Micro-USB',
        summary: 'Berbeza dengan telefon 5G moden, telefon 4G kerap memakai penutup belakang polikarbonat klip dan port Micro-USB yang mudah berkarat.',
        bullets: [
          'Sentiasa keluarkan dulang SIM + microSD sebelum mengumpil penutup belakang supaya slot tidak patah.',
          'Jika pengecasan terputus-putus atau panas di bawah (~80°C), periksa pin VBUS dan pateri port Micro-USB.',
          'Pastikan kabel koaksial putih antena 4G terpasang elok supaya isyarat 4G tidak hilang.',
        ],
      },
      {
        title: '2. Menguji Voltan Bateri & Laluan VBUS',
        summary: 'Gunakan Multimeter pada mode DC Volts (V⎓) bagi membezakan kerosakan bateri daripada kerosakan litar pengecas.',
        bullets: [
          'Bateri 3.7V–4.2V: Sihat. Di bawah 2.8V: sel nyahcas lampau, tukar bateri baharu.',
          'Laluan VBUS sub-papan Micro-USB mesti terbaca ~5.0V apabila pengecas disambung.',
        ],
      },
    ],
    powerTestResult: {
      title: 'Telefon Pintar 4G LTE Menyala, Cas 10W & Isyarat 4G Aktif!',
      metrics: [
        { label: 'Voltan Bateri', before: '2.18 V (Drop)', after: '3.90 V (Sihat)' },
        { label: 'Laluan VBUS Micro-USB', before: '1.08 V (Kakisan)', after: '5.04 V (Stabil)' },
        { label: 'Arus Cas & Rangkaian', before: '0.00 A / Tiada Servis', after: '1.95 A · 4G LTE Penuh' },
      ],
      summary: 'Telefon 4G kembali mengecas stabil pada 5V/1.95A, skrin LCD berfungsi normal, dan antena 4G LTE menerima isyarat penuh.',
    },
  },

  smartphone_ios: {
    name: 'iPhone Pro (iOS)',
    subtitle: 'Bateri Service, Skrin Hadapan & Laluan Pengecas',
    difficulty: 'Menengah',
    estimatedMinutes: '5–7 Minit',
    realLifeSymptom:
      'iPhone hanya memaparkan ikon bateri merah lalu padam; Battery Health berstatus Service (2.14V) dan port bawah tidak mengesan kabel pengecas.',
    rootCause:
      'Sel bateri Li-Ion L-Shape mengalami kemerosotan kekal disertai pengoksidaan lembap pada modul Charging Port Flex.',
    safetyBrief:
      'Berbeza dengan Android, iPhone Pro dibuka dari SISI SKRIN HADAPAN selepas menanggalkan 2 skru Pentalobe 0.8mm di bawah. Pasang gelang ESD, buka plat pelindung EMI, dan cabut penyambung bateri dahulu!',
    toolsSummary: ['Pemutar Pentalobe P2', 'Alat K3 ESD', 'Multimeter DC V', 'Berus IPA 99%', 'Solder'],
    parts: {
      ios_screws: {
        name: '2 Skru Bawah Pentalobe 0.8mm (P2)',
        functionDesc: 'Mengunci bingkai skrin OLED hadapan ke casis titanium di sebelah kiri & kanan port pengecasan.',
        realLifeCheck: 'Gunakan mata skru bintang lima Pentalobe 0.8mm (P2) supaya kepala skru titanium tidak rosak.',
      },
      ios_display: {
        name: 'Modul Skrin OLED Super Retina XDR & Flex',
        functionDesc: 'Panel skrin hadapan OLED dengan Dynamic Island, sensor Face ID, dan kabel fleksibel FPC berkembar.',
        realLifeCheck: 'Panaskan bingkai skrin ±70°C untuk melembutkan pengedap kalis air lalu buka perlahan ke tepi seperti buku.',
      },
      ios_shield: {
        name: 'Plat Pelindung EMI Penyambung B2B',
        functionDesc: 'Plat keluli tahan karat yang menekan soket bateri, OLED, dan dock pengecasan supaya tidak tercabut.',
        realLifeCheck: 'Asingkan kedudukan skru plat EMI iPhone kerana skru berbeza panjang boleh merosakkan lapisan dalam PCB.',
      },
      ios_battery: {
        name: 'Bateri L-Shape Li-Ion 3.87V 4422mAh',
        functionDesc: 'Bateri Li-Ion berbentuk huruf L berkapasiti tinggi dengan IC BMS yang membekalkan kuasa kepada papan logik bertindih iPhone.',
        realLifeCheck: 'Cabut soket bateri guna spudger plastik lalu ukur terminal dengan Multimeter DC V; di bawah 3.0V perlu diganti.',
        safetyWarning: 'WAJIB cabut soket bateri selepas membuka plat EMI sebelum menyentuh komponen lain!',
        faultSymptom: 'Voltan jatuh ke 2.14V & kesihatan bateri <65% (Service).',
      },
      ios_charge_flex: {
        name: 'Modul Port Pengecas Flex & Taptic Engine',
        functionDesc: 'Fleksibel port pengecasan bawah bersama mikrofon utama dan motor getaran Taptic Engine.',
        realLifeCheck: 'Periksa pin port daripada habuk poket dan kerak pengoksidaan. Bersihkan dengan IPA 99% lalu ukur VBUS (~5.05V).',
        faultSymptom: 'Pengoksidaan pin menjatuhkan voltan VBUS ke 1.28V.',
      },
      ios_mainboard: {
        name: 'Papan Logik Bertindih iPhone (A17 Pro & Hydra U2)',
        functionDesc: 'Papan logik dwi-lapisan (sandwich PCB) hitam mengandungi cip Apple Silicon, NAND, PMIC, dan IC pengecasan Hydra/U2.',
        realLifeCheck: 'Semak laluan PP_VDD_MAIN di sekitar gegelung PMIC menggunakan mode Keterusan terhadap ground.',
      },
    },
    steps: {
      ios_step_1: {
        title: 'Pasang Gelang Anti-Statik ESD',
        instruction: 'Pilih alat Safety K3 (3) lalu klik badan iPhone Pro untuk mengaktifkan perlindungan ESD sebelum membuka skrin.',
        realLifeTip: 'Cip Apple Silicon dan modul Face ID sangat sensitif terhadap nyahcas elektrostatik walaupun kecil.',
        safetyNote: 'Matikan iPhone dan keluarkan dulang SIM sebelum membuka skrin hadapan.',
      },
      ios_step_2: {
        title: 'Buka 2 Skru Bawah Pentalobe (P2)',
        instruction: 'Pilih Pemutar Skru (2) dan klik kedua-dua skru Pentalobe di bahagian bawah iPhone bersebelahan port pengecasan.',
        realLifeTip: 'iPhone menggunakan skru khas bintang-5 Pentalobe 0.8mm di tepi bawah. Jangan guna pemutar skru Phillips!',
      },
      ios_step_3: {
        title: 'Buka Modul Skrin OLED Hadapan',
        instruction: 'Pilih Spudger / Inspeksi (1) lalu klik Modul Skrin OLED untuk mengangkat skrin hadapan ke tepi dengan berhati-hati.',
        realLifeTip: 'Angkat perlahan ke sisi seperti membuka buku supaya kabel fleksibel skrin & sensor atas tidak terkoyak.',
      },
      ios_step_4: {
        title: 'Tanggalkan Plat Pelindung EMI Penyambung',
        instruction: 'Pilih Spudger / Inspeksi (1) dan klik Plat Pelindung EMI keluli di atas papan logik untuk mencapai soket bateri.',
        realLifeTip: 'Susun skru plat EMI di atas matras magnetik mengikut kedudukan asalnya bagi mengelakkan kerosakan skru panjang.',
      },
      ios_step_5: {
        title: 'Putuskan Penyambung Bateri L-Shape',
        instruction: 'Pilih Safety K3 (3) lalu klik Bateri L-Shape untuk memutuskan soket FPC bateri daripada papan logik.',
        realLifeTip: 'Mengungkit soket bateri dengan spudger nilon mencegah litar pintas pada laluan VDD_MAIN.',
        safetyNote: 'Jangan umpil soket FPC menggunakan pinset logam tajam!',
      },
      ios_step_6: {
        title: 'Ukur Voltan Bateri iPhone (DC V)',
        instruction: 'Pilih Multimeter (4), tetapkan ke DC Volts (V⎓), lalu sentuh Bateri L-Shape untuk mengesahkan voltan sel.',
        realLifeTip: 'Bateri iPhone di bawah 3.0V menyebabkan boot-loop logo atau mati total walaupun dicas lama.',
      },
      ios_step_7: {
        title: 'Bersihkan Pengoksidaan Port Pengecas Flex',
        instruction: 'Pilih Berus IPA (6) dan klik Modul Port Pengecas Flex untuk membersihkan pengoksidaan dengan IPA 99%.',
        realLifeTip: 'Serat kain saku dan lembapan dalam port bawah kerap menyekat rundingan pengecasan USB-PD.',
      },
      ios_step_8: {
        title: 'Ganti Bateri L-Shape Li-Ion Baharu',
        instruction: 'Pilih Solder & Fluks (5) lalu klik Bateri L-Shape untuk memasang sel baharu 3.96V (FPC kekal terbuka dahulu).',
        realLifeTip: 'Tarik jalur pelekat putih stretch-release di bawah bateri secara perlahan pada sudut 45°.',
      },
      ios_step_9: {
        title: 'Sambung Semula Penyambung Bateri FPC',
        instruction: 'Pilih Spudger / Inspeksi (1) lalu klik Bateri L-Shape untuk menekan soket FPC bateri semula ke papan logik.',
        realLifeTip: 'Pastikan soket B2B sejajar rata sebelum ditekan lembut sehingga terasa bunyi klik halus.',
      },
      ios_step_10: {
        title: 'Pasang Semula Plat Pelindung EMI',
        instruction: 'Pilih Inspeksi (1) lalu klik Plat Pelindung EMI untuk menutup semula penyambung papan logik iPhone.',
        realLifeTip: 'Plat EMI wajib dipasang semula supaya soket bateri dan OLED tidak longgar apabila peranti terjatuh.',
      },
      ios_step_11: {
        title: 'Tutup Modul Skrin OLED Hadapan',
        instruction: 'Pilih Inspeksi (1) dan klik Modul Skrin OLED untuk menutup semula skrin hadapan ke bingkai titanium iPhone.',
        realLifeTip: 'Masukkan klip bahagian atas skrin dahulu tanpa menjepit reben fleksibel paparan.',
      },
      ios_step_12: {
        title: 'Ketatkan 2 Skru Bawah Pentalobe (P2)',
        instruction: 'Pilih Pemutar Skru (2) lalu klik kedua-dua skru Pentalobe bawah untuk mengunci skrin iPhone dengan kemas.',
        realLifeTip: 'Ketatkan dengan tork ringan; skru Pentalobe sangat kecil dan mudah haus jika dipulas terlalu kuat.',
      },
      ios_step_13: {
        title: 'Uji Nyala iOS & Semak Battery Health 100%',
        instruction: 'Tekan butang "Uji Nyala" untuk memastikan iPhone but ke iOS, Face ID & skrin OLED aktif, dan pengecasan PD stabil.',
        realLifeTip: 'Semak arus pengecasan dengan meter USB-C PD (~9V / 2.45A) serta semak Settings > Battery selepas selesai.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Perbezaan Bongkar iPhone (iOS) vs Android',
        summary: 'Kebanyakan model iPhone moden dibuka dari sisi skrin hadapan (front-opening), berbeza daripada panel kaca belakang Android.',
        bullets: [
          'Dua skru pengunci luaran berada di bahagian bawah (Pentalobe 0.8mm) — wajib dibuka paling awal.',
          'Selepas skrin dibuka ke tepi, tanggalkan plat pelindung logam (EMI shield) dahulu sebelum mencabut soket bateri & OLED.',
          'Sentiasa uji skrin sentuh dan Face ID sebelum merapatkan pelekat kalis air baharu.',
        ],
      },
      {
        title: '2. Menangani Bateri L-Shape & Laluan Hydra/U2',
        summary: 'iPhone Pro menggunakan bateri berbentuk huruf L bagi memaksimumkan ruang di sebelah papan logik bertindih.',
        bullets: [
          'Voltan sihat sel Li-Ion iPhone berada di antara 3.80V – 4.35V; di bawah 2.8V memicu boot-loop.',
          'Kembalikan semua skru ke lubang asalnya supaya tidak merosakkan laluan tembaga PCB dalaman.',
        ],
      },
    ],
    powerTestResult: {
      title: 'iPhone Pro But ke iOS & Fast Charge Aktif!',
      metrics: [
        { label: 'Voltan Bateri L-Shape', before: '2.14 V (Service)', after: '3.96 V (Health 100%)' },
        { label: 'Laluan VBUS Pengecas Flex', before: '1.28 V (Pengoksidaan)', after: '5.05 V (Bersih)' },
        { label: 'Arus USB-PD', before: '0.00 A', after: '2.45 A (PD Active)' },
      ],
      summary: 'Skrin Super Retina XDR menyala tajam, iOS but lancar tanpa terpadam, dan pengecasan pantas berfungsi normal.',
    },
  },

  laptop: {
    name: 'Komputer Riba Ultrabook / Gaming',
    subtitle: 'Lampau Panas 98°C & Terpadam Mengejut',
    difficulty: 'Pemula',
    estimatedMinutes: '5–7 Minit',
    realLifeSymptom:
      'Komputer riba terasa sangat panas di bahagian papan kekunci, kipas berbunyi kasar atau terhenti, lalu terpadam sendiri selepas 5 minit.',
    rootCause:
      'Sirip heatsink tersumbat habuk tebal dan pes termal pada cip CPU/GPU telah mengeras serta merekah.',
    safetyBrief:
      'Cabut pengecas AC dan TANGGALKAN penyambung bateri dalaman papan induk sebelum menyentuh heatsink atau skru logam.',
    toolsSummary: ['Pemutar Skru', 'Safety K3', 'Multimeter Ω', 'Berus IPA & Pes Termal'],
    parts: {
      lp_screws: { name: '8 Skru Penutup Bawah (Phillips #0)' },
      lp_cover: { name: 'Penutup Bawah Aluminium (Bottom Case)' },
      lp_battery: { name: 'Bateri Dalaman Laptop 11.4V 54Wh' },
      lp_heatsink: { name: 'Paip Haba Kuprum Berkembar & Sirip Penyejuk' },
      lp_fan: { name: 'Kipas Blower PWM 5V' },
      lp_cpu_die: { name: 'Die Pemproses CPU/GPU & Pes Termal' },
    },
    steps: {
      lp_step_1: {
        title: 'Buka 8 Skru Penutup Bawah',
        instruction: 'Pilih Pemutar Skru (2) lalu klik skru penutup bawah komputer riba untuk membukanya.',
        realLifeTip: 'Susun skru di atas tikar magnet supaya skru panjang tidak tertukar ke lubang pendek.',
      },
      lp_step_2: {
        title: 'Angkat Penutup Bawah Laptop',
        instruction: 'Pilih Inspeksi (1) dan klik Penutup Bawah untuk membuka akses ke papan induk.',
        realLifeTip: 'Umpil klip plastik di sepanjang sisi dengan pick plastik nipis secara perlahan.',
      },
      lp_step_3: {
        title: 'Putuskan Penyambung Bateri Dalaman',
        instruction: 'Pilih Safety K3 (3) lalu klik Baterai Dalaman untuk memutuskan bekalan 11.4V.',
        realLifeTip: 'Jangan sekali-kali membuka heatsink atau membersihkan papan induk semasa bateri masih bersambung!',
        safetyNote: 'Risiko litar pintas rel 19V/11V pada komponen SMD.',
      },
      lp_step_4: {
        title: 'Semak Rintangan Gegelung Kipas (Ohm)',
        instruction: 'Pilih Multimeter (4), set ke Rintangan (Ω), dan sentuh Kipas Blower untuk memastikan gegelung motor sihat.',
        realLifeTip: 'Motor kipas 5V sihat mempunyai rintangan sekitar 20–50 Ω. Jika OL atau 0.1 Ω, kipas rosak.',
      },
      lp_step_5: {
        title: 'Tanggalkan Unit Heatsink Kuprum',
        instruction: 'Pilih Inspeksi (1) dan klik Unit Heatsink untuk mengangkatnya dari atas die pemproses.',
        realLifeTip: 'Longgarkan 4 skru heatsink secara bersilang (1-2-3-4) berperingkat supaya die silikon tidak retak.',
      },
      lp_step_6: {
        title: 'Bersihkan Habuk Kipas & Kerak Pes Lama',
        instruction: 'Pilih Berus IPA & Pes (6), lalu klik Kipas Blower dan Die CPU untuk membersihkannya.',
        realLifeTip: 'Gunakan IPA 99% dan putik kapas untuk melarutkan pes kering hingga permukaan cip berkilat.',
      },
      lp_step_7: {
        title: 'Sapukan Pes Termal Baharu',
        instruction: 'Klik semula Die CPU menggunakan Berus IPA & Pes (6) untuk menyapu Thermal Paste baharu.',
        realLifeTip: 'Sapu secukupnya sebesar butir beras/kacang pis di tengah die supaya tidak melimpah atau berongga.',
      },
      lp_step_8: {
        title: 'Pasang Semula Unit Heatsink Kuprum',
        instruction: 'Pilih Inspeksi (1) dan klik Heatsink Kuprum untuk memasang semula ke atas die CPU.',
        realLifeTip: 'Ketatkan 4 skru pegas secara bersilang (1-2-3-4) berperingkat supaya pes tersebar sekata.',
      },
      lp_step_9: {
        title: 'Sambung Semula Penyambung Bateri Dalaman',
        instruction: 'Pilih Inspeksi (1) lalu klik Bateri Dalaman 11.4V untuk menyambung semula soket bateri.',
        realLifeTip: 'Sentiasa sambung semula soket bateri selepas heatsink dan kabel kipas terpasang kukuh.',
      },
      lp_step_10: {
        title: 'Pasang Penutup Bawah Aluminium',
        instruction: 'Pilih Inspeksi (1) lalu klik Penutup Bawah Aluminium untuk merapatkan klip casis.',
        realLifeTip: 'Tekan perlahan di sekeliling bingkai bawah sebelum mengikat skru.',
      },
      lp_step_11: {
        title: 'Ketatkan 8 Skru Penutup Bawah',
        instruction: 'Pilih Pemutar Skru (2) dan klik skru penutup bawah untuk mengencangkan kelapan-lapan skru.',
        realLifeTip: 'Gunakan tork ringan agar dudukan nat tembaga casis tidak rosak.',
      },
      lp_step_12: {
        title: 'Uji Nyala & Pantau Suhu Beban Penuh',
        instruction: 'Tekan butang "Uji Nyala" untuk menguji putaran kipas PWM dan penurunan suhu CPU.',
        realLifeTip: 'Sahkan suhu stabil menggunakan pemantau suhu selama 10 minit ujian beban.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Bilakah Laptop Wajib Repaste & Servis Kipas?',
        summary: 'Pes termal kilang biasanya bertahan 1.5–2 tahun sebelum mengeras akibat kitaran haba berulang.',
        bullets: [
          'Tanda lazim: kipas berpusing laju walaupun tugasan ringan, suhu CPU mencecah 90–100°C, atau terpadam mengejut.',
          'Bersihkan bahagian dalam sirip heatsink di antara kipas dan paip kuprum.',
        ],
      },
      {
        title: '2. Nota Penting Pengukuran VCore CPU',
        summary: 'Juruteknik baharu sering menyangka laluan VCore pintas kerana multimeter berbunyi BEEP.',
        bullets: [
          'Pemproses moden mempunyai rintangan rendah semula jadi ke ground (3–15 Ω untuk CPU).',
          'Litar pintas sebenar pada MOSFET lazimnya membaca sangat hampir sifar (0.0 – 0.3 Ω).',
        ],
      },
    ],
    powerTestResult: {
      title: 'Suhu Laptop Turun Mendadak & Kipas Senyap!',
      metrics: [
        { label: 'Suhu CPU (Idle / Beban)', before: '98°C (Throttling)', after: '44°C / 68°C (Normal)' },
        { label: 'Kelajuan Kipas PWM', before: '0 RPM (Tersumbat)', after: '3,200 RPM (Lancar)' },
        { label: 'Kestabilan Sistem', before: 'Padam dalam 4 minit', after: 'Lulus Ujian Kestabilan' },
      ],
      summary: 'Aliran udara ekzos kembali lancar dan pemindahan haba heatsink berfungsi optimum.',
    },
  },

  psu: {
    name: 'Bekalan Kuasa PC (SMPS 500W)',
    subtitle: 'Mati Total, Fius Putus & Elco Kembung',
    difficulty: 'Menengah',
    estimatedMinutes: '6–8 Minit',
    realLifeSymptom:
      'PC tidak memberi sebarang tindak balas apabila suis kuasa ditekan. Tiada voltan Standby 5VSB.',
    rootCause:
      'Fius kaca input 250V 5A putus dan dua kapasitor elektrolit output sekunder (16V 1000µF) menggelembung bocor.',
    safetyBrief:
      'BAHAYA VOLTAN TINGGI! Kapasitor primer 400V menyimpan ~310V DC yang membawa maut walaupun palam AC dicabut. WAJIB lakukan Nyahcas dahulu!',
    toolsSummary: ['Pemutar Skru', 'Nyahcas 400V', 'Multimeter (🔊 & µF)', 'Solder 350°C'],
    parts: {
      psu_screws: { name: '4 Skru Penutup Keluli PSU' },
      psu_cover: { name: 'Casing Keluli & Kipas 120mm' },
      psu_hv_cap: { name: 'Kapasitor Primer Voltan Tinggi (400V 470µF)' },
      psu_fuse: { name: 'Fius Kaca Input (F1 — 250V 5A)' },
      psu_out_caps: { name: 'Elco Penapis Sekunder (C12/C14 — 16V 1000µF)' },
      psu_pcb: { name: 'Pengubah Switching & Papan Kuasa SMPS' },
    },
    steps: {
      psu_step_1: {
        title: 'Buka 4 Skru Penutup Keluli PSU',
        instruction: 'Pilih Pemutar Skru (2) dan klik skru penutup PSU untuk membukanya.',
        realLifeTip: 'Pastikan kabel kuasa AC 240V sudah dicabut dari soket dinding sebelum membuka penutup.',
      },
      psu_step_2: {
        title: 'Angkat Casing Keluli & Kipas 120mm',
        instruction: 'Pilih Inspeksi (1) lalu klik Casing Keluli PSU untuk melihat komponen dalaman.',
        realLifeTip: 'Jangan sentuh kaki komponen PCB sebelum menyahcas kapasitor utama 400V!',
      },
      psu_step_3: {
        title: 'WAJIB: Nyahcas Kapasitor Primer 400V!',
        instruction: 'Pilih Safety K3 & Nyahcas (3) lalu klik Kapasitor Primer 400V besar untuk mengosongkan muatan 308V DC!',
        realLifeTip: 'Gunakan perintang seramik 2.2kΩ 5W pada kedua-dua kaki elco selama 5 saat, kemudian sahkan <2V dengan multimeter.',
        safetyNote: 'Menyentuh PCB sebelum nyahcas mengundang bahaya renjatan elektrik 310V DC!',
      },
      psu_step_4: {
        title: 'Uji Fius Kaca dengan Keterusan (🔊)',
        instruction: 'Pilih Multimeter (4), set ke mode Continuity (🔊), lalu klik Fius Kaca F1.',
        realLifeTip: 'Fius putus memaparkan OL tanpa bunyi BEEP. Sentiasa ganti dengan rating voltan & arus yang sama (250V 5A).',
      },
      psu_step_5: {
        title: 'Ukur Kapasitans Elco Kembung (µF)',
        instruction: 'Tukar mode Multimeter ke Capacitance (µF) lalu klik Elco Sekunder yang menggelembung.',
        realLifeTip: 'Elco 1000µF yang kering lazimnya hanya membaca 100–200µF sehingga menyebabkan PC gagal but.',
      },
      psu_step_6: {
        title: 'Ganti Fius & Elco Kembung (Solder 350°C)',
        instruction: 'Pilih Solder & Fluks (5) lalu klik Fius Kaca F1 dan Elco Sekunder untuk menggantikan kedua-duanya.',
        realLifeTip: 'PENTING: Padankan jalur putih bertanda negatif (-) pada elco baharu dengan tanda arsiran (-) di PCB!',
      },
      psu_step_7: {
        title: 'Pasang Semula Tutup Keluli & Kipas 120mm',
        instruction: 'Pilih Inspeksi (1) dan klik Casing Keluli PSU untuk menutup rapat badan PSU.',
        realLifeTip: 'Pastikan tiada lebihan kaki komponen atau serpihan timah tertinggal di dalam PSU.',
      },
      psu_step_8: {
        title: 'Ketatkan 4 Skru Casing Keluli PSU',
        instruction: 'Pilih Pemutar Skru (2) lalu klik skru penutup PSU untuk mengunci keempat-empat skru pembumian.',
        realLifeTip: 'Skru logam PSU turut mengikat laluan pembumian pelindung EMI sebelum ujian kuasa AC.',
      },
      psu_step_9: {
        title: 'Uji Nyala Jumper PS_ON & Semak +12V / +5V',
        instruction: 'Tekan butang "Uji Nyala" untuk mensimulasikan jumper PS_ON dan menyemak kestabilan rel output PSU.',
        realLifeTip: 'Pin wayar Hijau (PS_ON) disambung ke Hitam (GND) pada penyambung 24-pin untuk menguji PSU secara berasingan.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Prosedur Nyahcas Kapasitor 400V yang Betul',
        summary: 'Kapasitor primer PSU menyimpan ~310V DC. Jangan sesekali memendekkan kakinya menggunakan pemutar skru!',
        bullets: [
          'Gunakan perintang seramik 2.2 kΩ 5W dengan pemegang berpenebat.',
          'Sentuh kedua-dua kaki elco 400V selama 3–5 saat.',
          'Ukur semula dengan multimeter DC Volts hingga bacaan di bawah 2V.',
        ],
      },
      {
        title: '2. Membaca Warna Wayar & Voltan Normal PSU ATX',
        summary: 'Sahkan semua rel output dengan multimeter sebelum menyambung ke papan induk PC.',
        bullets: [
          'Ungu (+5VSB Standby): +5.0V sentiasa aktif.',
          'Kuning (+12V): Julat selamat 11.40V – 12.60V.',
          'Merah (+5V): 4.75V – 5.25V. Oren (+3.3V): 3.14V – 3.47V.',
        ],
      },
    ],
    powerTestResult: {
      title: 'PSU Menyala Stabil di Semua Laluan Output!',
      metrics: [
        { label: 'Standby +5VSB', before: '0.00 V (Fius Putus)', after: '+5.03 V (Stabil)' },
        { label: 'Output Utama +12V', before: '0.00 V', after: '+12.04 V (Riak <25mV)' },
        { label: 'Kapasitans Elco C12/C14', before: '145 µF (Kembung)', after: '992 µF (Baharu)' },
      ],
      summary: 'Kipas 120mm berpusing senyap dan isyarat Power Good (PG) aktif dalam 280ms.',
    },
  },

  monitor: {
    name: 'Monitor LED IPS 24"',
    subtitle: 'Skrin Gelap Tetapi Imej Samar (Lampu Latar Mati)',
    difficulty: 'Menengah',
    estimatedMinutes: '5–7 Minit',
    realLifeSymptom:
      'Lampu penunjuk kuasa menyala hijau/putih dan bayangan menu kelihatan apabila disuluh dekat, namun paparan gelap.',
    rootCause:
      'Satu diod SMD pada jalur Backlight LED putus (Open Circuit), mengaktifkan perlindungan IC Pemacu Backlight.',
    safetyBrief:
      'Nyahcas kapasitor papan kuasa LIPS sebelum menyentuh PCB. Letakkan panel kaca LCD di atas alas rata — JANGAN tekan bucu kaca LCD!',
    toolsSummary: ['Pemutar Skru', 'Nyahcas K3', 'Multimeter Continuity', 'Solder'],
    parts: {
      mon_screws: { name: '6 Skru Penutup Belakang & Kaki Stand' },
      mon_cover: { name: 'Badan Penutup Belakang Monitor' },
      mon_driver_board: { name: 'Papan Kuasa & Pemacu LED (LIPS)' },
      mon_led_strip: { name: 'Jalur LED Backlight (6x SMD 3V/6V)' },
      mon_tcon: { name: 'Papan Utama HDMI & Pengawal Masa T-Con' },
    },
    steps: {
      mon_step_1: {
        title: 'Buka 6 Skru Penutup Monitor',
        instruction: 'Pilih Pemutar Skru (2) dan klik skru belakang monitor untuk membukanya.',
        realLifeTip: 'Baringkan skrin menghadap ke bawah di atas kain/busa rata supaya panel kaca IPS tidak tertekan.',
      },
      mon_step_2: {
        title: 'Angkat Penutup Belakang Monitor',
        instruction: 'Pilih Inspeksi (1) lalu klik Badan Belakang untuk mendedahkan litar dalaman monitor.',
        realLifeTip: 'Buka klip plastik bingkai perlahan-lahan dan awasi kabel butang menu OSD.',
      },
      mon_step_3: {
        title: 'Nyahcas Kapasitor Papan Kuasa LIPS',
        instruction: 'Pilih Safety K3 & Nyahcas (3) dan klik Papan Kuasa LIPS untuk mengosongkan voltan tinggi.',
        realLifeTip: 'Kapasitor primer 400V pada papan kuasa monitor mengekalkan cas elektrik walaupun palam AC dicabut.',
        safetyNote: 'Sentiasa nyahcas sebelum menyentuh bahagian primer LIPS!',
      },
      mon_step_4: {
        title: 'Semak Keterusan Jalur LED Backlight',
        instruction: 'Pilih Multimeter (4), set ke Continuity (🔊), lalu klik Jalur LED Backlight.',
        realLifeTip: 'Jalur LED yang disusun secara siri akan terputus sepenuhnya jika satu sahaja manik LED terbakar.',
      },
      mon_step_5: {
        title: 'Ganti & Pateri Jalur LED Backlight Baharu',
        instruction: 'Pilih Solder & Fluks (5) lalu klik Jalur LED Backlight untuk menggantikan jalur terbakar dengan unit baharu.',
        realLifeTip: 'Sebaiknya ganti 1 set jalur LED penuh supaya kecerahan skrin sekata dan tahan lama.',
      },
      mon_step_6: {
        title: 'Pasang Semula Penutup Belakang Monitor',
        instruction: 'Pilih Inspeksi (1) dan klik Badan Belakang untuk merapatkan semula klip penutup monitor.',
        realLifeTip: 'Pastikan helaian diffuser optik putih rata tanpa habuk sebelum menutup bingkai.',
      },
      mon_step_7: {
        title: 'Ketatkan 6 Skru Belakang Monitor',
        instruction: 'Pilih Pemutar Skru (2) lalu klik skru belakang monitor untuk mengunci bingkai & cagak VESA.',
        realLifeTip: 'Elakkan menekan panel hadapan semasa mengetatkan skru supaya panel IPS tidak retak.',
      },
      mon_step_8: {
        title: 'Uji Nyala Skrin & Kecerahan Backlight',
        instruction: 'Tekan butang "Uji Nyala" untuk memastikan kesemua 12 manik LED Backlight menyala sekata.',
        realLifeTip: 'Turunkan tetapan kecerahan Backlight ke 75–80% supaya jalur LED baharu kekal sejuk dan tahan lama.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Teknik Ujian Lampu Suluh (Diagnosis Tanpa Bongkar)',
        summary: 'Sebelum membuka monitor skrin gelap, suluhkan lampu telefon secara dekat dalam bilik agak malap.',
        bullets: [
          'Hidupkan monitor dan tekan butang Menu OSD.',
          'Jika bayangan teks menu kelihatan samar, Panel LCD & Papan Utama adalah SIHAT — masalah terletak pada Backlight LED!',
        ],
      },
      {
        title: '2. Penjagaan Panel Kaca LCD',
        summary: 'Panel LCD 24 inci amat nipis (<1mm) dan mudah retak di bahagian bucu.',
        bullets: [
          'Angkat panel secara sejajar menggunakan kedua-dua tangan atau cawan sedut.',
          'Pastikan reben COF di pinggir bawah tidak tersangkut.',
        ],
      },
    ],
    powerTestResult: {
      title: 'Skrin Monitor Kembali Terang & Tajam!',
      metrics: [
        { label: 'Voltan Pemacu Backlight', before: '0V (Perlindungan Aktif)', after: '42.4 V DC (Stabil)' },
        { label: 'Status Jalur LED', before: 'LED #4 Putus (OL)', after: '12/12 LED Menyala Sekata' },
        { label: 'Paparan Imej', before: 'Gelap Total', after: 'Terang 300 nits (Normal)' },
      ],
      summary: 'Semua barisan LED lampu latar menyala serentak dan isyarat HDMI T-Con dipaparkan jernih.',
    },
  },

  amplifier: {
    name: 'Amplifier Audio Stereo Hi-Fi',
    subtitle: 'Bunyi Dengung Kuat (Hum) & Saluran Kanan Mati',
    difficulty: 'Lanjutan',
    estimatedMinutes: '6–9 Minit',
    realLifeSymptom:
      'Speaker mengeluarkan bunyi dengungan 50Hz/100Hz dan saluran kanan senyap atau berkeriut ketika tombol volum dipusing.',
    rootCause:
      'Pateri retak (cold solder joint) pada kaki IC Kuasa TDA2030 & bicu RCA, serta potensiometer volum yang teroksida.',
    safetyBrief:
      'Cabut bekalan AC 240V pengubah dan nyahcas kedua-dua kapasitor penapis (±25V DC) sebelum memateri PCB.',
    toolsSummary: ['Pemutar Skru', 'Nyahcas K3', 'Multimeter (Ω & V)', 'Contact Cleaner & Solder'],
    parts: {
      amp_screws: { name: '6 Skru Plat Belakang Amplifier' },
      amp_cover: { name: 'Plat Panel Atas & Tombol Aluminium' },
      amp_filter_caps: { name: 'Kapasitor Penapis Bekalan (35V 4700µF)' },
      amp_ic_solder: { name: 'IC Kuasa TDA2030 & Kaki Pateri Retak' },
      amp_pot: { name: 'Potensiometer Volum/Bass & Bicu RCA' },
    },
    steps: {
      amp_step_1: {
        title: 'Buka 6 Skru Plat Amplifier',
        instruction: 'Pilih Pemutar Skru (2) lalu klik skru plat amplifier.',
        realLifeTip: 'Pastikan kabel AC dicabut dan tombol volum berada pada kedudukan minimum.',
      },
      amp_step_2: {
        title: 'Angkat Plat Penutup Amplifier',
        instruction: 'Pilih Inspeksi (1) lalu klik Plat Penutup untuk mendedahkan PCB penguat & pengubah.',
        realLifeTip: 'Periksa rekahan bulat di sekeliling pateri kaki IC kuasa dan soket RCA.',
      },
      amp_step_3: {
        title: 'Nyahcas Kapasitor Penapis 4700µF',
        instruction: 'Pilih Safety K3 & Nyahcas (3) dan klik Kapasitor Penapis Berkembar untuk mengosongkan voltan sisa ±24V DC.',
        realLifeTip: 'Sentiasa nyahcas kapasitor bekalan sebelum menyentuhkan hujung solder ke PCB.',
      },
      amp_step_4: {
        title: 'Semak Pateri Retak IC Amp (Continuity)',
        instruction: 'Pilih Multimeter (4), set ke Continuity (🔊), dan ukur kaki IC TDA2030 untuk mengesahkan sambungan terputus (OL).',
        realLifeTip: 'Jika bacaan berubah-ubah ketika bicu atau IC digoyang sedikit, sah terdapat cold solder joint.',
      },
      amp_step_5: {
        title: 'Ukur Potensiometer Volum (Ohm)',
        instruction: 'Tukar mode Multimeter ke Rintangan (Ω) lalu klik Potensiometer Volum untuk menyemak pengoksidaan.',
        realLifeTip: 'Potensiometer 50kΩ sihat berubah nilai secara lancar dari 0 Ω ke 50 kΩ apabila diputar.',
      },
      amp_step_6: {
        title: 'Bersihkan Potensiometer dengan IPA 99%',
        instruction: 'Pilih Berus IPA (6) dan klik Potensiometer Volum untuk menanggalkan kerak pengoksidaan pada trek karbon.',
        realLifeTip: 'Elakkan pelincir berminyak! Gunakan Contact Cleaner atau IPA 99% lalu pusing tombol kiri-kanan berulang kali.',
      },
      amp_step_7: {
        title: 'Pateri Semula (Reflow) Kaki IC & Bicu RCA',
        instruction: 'Pilih Solder & Fluks (5) lalu klik IC Kuasa TDA2030 untuk memateri semula kaki yang retak sehingga berkilat.',
        realLifeTip: 'Tambah sedikit fluks sebelum memanaskan pin supaya timah cair membentuk kon berkilat sempurna.',
      },
      amp_step_8: {
        title: 'Pasang Semula Plat Penutup Amplifier',
        instruction: 'Pilih Inspeksi (1) dan klik Plat Penutup untuk menutup semula kabinet amplifier.',
        realLifeTip: 'Pastikan skru heatsink IC ketat dan penebat mika terpasang sebelum menghidupkan kuasa.',
      },
      amp_step_9: {
        title: 'Ketatkan 6 Skru Plat Amplifier',
        instruction: 'Pilih Pemutar Skru (2) lalu klik skru plat penutup untuk mengunci casis aluminium amplifier.',
        realLifeTip: 'Skru panel yang kemas mengurangkan getaran mekanikal pengubah 50Hz.',
      },
      amp_step_10: {
        title: 'Uji Audio & Semak DC Offset Speaker',
        instruction: 'Tekan butang "Uji Nyala" untuk menyemak kejernihan audio dan memastikan dengungan hilang.',
        realLifeTip: 'Ukur voltan DC pada terminal speaker sebelum menyambung speaker mahal: mesti di bawah 50mV.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Mengesan Punca Bunyi Dengung (Hum)',
        summary: 'Dengungan 50Hz/100Hz pada penguat audio mudah dikesan melalui ujian ringkas.',
        bullets: [
          'Dengung berlaku walaupun kabel RCA dicabut: pateri ground retak, elco 4700µF kering, atau IC kuasa rosak.',
          'Dengung muncul apabila kabel AUX/RCA dipasang: kabel audio putus wayar pelindung atau bicu RCA longgar.',
        ],
      },
      {
        title: '2. Teknik Reflow Cold Solder Joint',
        summary: 'Komponen panas seperti IC audio dan bicu RCA kerap mengalami pateri retak akibat pengembangan haba.',
        bullets: [
          'Tambah fluks, panaskan pad dan pin serentak pada 330–350°C selama 2–3 saat, suap timah baharu secukupnya.',
        ],
      },
    ],
    powerTestResult: {
      title: 'Amplifier Jernih Tanpa Dengung & Saluran Aktif!',
      metrics: [
        { label: 'DC Offset Output Speaker', before: '3.85 V (Berbahaya)', after: '0.02 V (Selamat)' },
        { label: 'Paras Hingar / Dengungan', before: '-32 dB (Hum Kuat)', after: '-86 dB (Senyap)' },
        { label: 'Output Stereo L/R', before: 'Saluran Kanan Mati', after: 'L & R Seimbang Jernih' },
      ],
      summary: 'Pateri kaki IC TDA2030 kembali kukuh dan tombol volum berfungsi lancar tanpa bunyi kresek.',
    },
  },
};

const DEVICE_OVERLAYS_EN: Record<DeviceId, DeviceCaseOverlay> = {
  smartphone_android: {
    name: 'Android Flagship 5G Phone',
    subtitle: 'Dead / No Power & Not Charging (USB-C)',
    difficulty: 'Pemula',
    estimatedMinutes: '4–6 Min',
    realLifeSymptom:
      'Android smartphone shows zero life when pressing power and the AMOLED display stays dark on a 5V/9V USB-PD charger.',
    rootCause:
      'Over-discharged Li-Po battery (dropped below 2.1V BMS protection cutoff) paired with moisture corrosion on the USB-C sub-board.',
    safetyBrief:
      'Always wear an ESD wrist strap and UNPLUG the battery FPC connector first before touching any other board component. Never pry a Li-Po pouch cell with a sharp metal driver!',
    toolsSummary: ['Phillips #000 Driver', 'ESD Safety', 'Multimeter DC V', '99% IPA Brush', 'Solder'],
    parts: {
      sm_screws: {
        name: '6 Midframe Screws (Phillips #000)',
        functionDesc: 'Secures the EMI shield plate and midframe so internal flex connectors remain latched.',
        realLifeCheck: 'Use a magnetized #000 precision driver and arrange screws on a magnetic mat in exact hole order.',
      },
      sm_backcover: {
        name: 'Tempered Back Glass & Camera Housing',
        functionDesc: 'Seals internal electronics against dust/moisture and houses the triple-lens sapphire camera visor.',
        realLifeCheck: 'Warm adhesive edges to 70–80°C and slice gently with a thin plastic pick to preserve glass & flex cables.',
      },
      sm_battery: {
        name: 'Li-Po Battery 3.85V 4500mAh',
        functionDesc: 'Delivers main 3.7V–4.35V DC rail to the PMIC via its B2B FPC connector.',
        realLifeCheck: 'Measure +/- pads using DC Volts. Healthy cells read 3.6V–4.2V; below 2.8V requires replacement.',
        safetyWarning: 'MUST unplug battery connector with a plastic spudger before touching the USB-C sub-board!',
        faultSymptom: 'Voltage collapsed to 2.08V (deep-discharged / BMS locked).',
      },
      sm_usbc_board: {
        name: 'USB-C Charging Sub-Board & VBUS Rail',
        functionDesc: 'Receives 5V–9V from charger adapters and routes power up the main flex cable to the charging IC.',
        realLifeCheck: 'Inspect inside USB-C port for green/white oxidation. Scrub with 99% IPA brush and verify ~5.05V VBUS.',
        faultSymptom: 'Green VBUS pin oxidation causes high contact resistance and failed fast-charge negotiation.',
      },
      sm_mainboard: {
        name: 'Android Main Logic Board (SoC & PMIC)',
        functionDesc: 'Main PCB housing the Snapdragon SoC, UFS 4.0 storage/RAM, and Power Management IC.',
        realLifeCheck: 'Check VCC_MAIN decoupling capacitors around PMIC in Continuity mode for shorts to shield ground.',
      },
    },
    steps: {
      sm_step_1: {
        title: 'Attach ESD Anti-Static Strap',
        instruction: 'Select Safety Tool (3) and click the Android phone body to ground yourself against ESD before teardown.',
        realLifeTip: 'Human static discharge (>3,000V) easily kills delicate PMIC and SoC silicon.',
        safetyNote: 'Power off phone and eject SIM tray before heating the back glass.',
      },
      sm_step_2: {
        title: 'Remove Tempered Back Glass',
        instruction: 'Select Inspect Tool (1) and click the Back Glass Panel to lift it off the frame.',
        realLifeTip: 'Use a plastic opening pick so you neither chip the glass nor sever fingerprint flex cables.',
      },
      sm_step_3: {
        title: 'Unscrew 6 Midframe Screws',
        instruction: 'Select Precision Driver (2) and click the midframe screws to remove all 6 fasteners.',
        realLifeTip: 'Use an exact #000 bit so micro-screw heads never strip.',
      },
      sm_step_4: {
        title: 'Disconnect Battery FPC (Mandatory!)',
        instruction: 'Use Safety Tool (3) on the Li-Po Battery to unlatch its FPC plug before touching any sub-board.',
        realLifeTip: 'Golden phone tech rule: Battery connector comes off FIRST and goes back on LAST!',
        safetyNote: 'Touching display or charging flex cables with a live battery risks blowing backlight filters.',
      },
      sm_step_5: {
        title: 'Measure Battery Voltage (DC Volts)',
        instruction: 'Select Multimeter (4), set dial to DC Volts (V⎓), and touch the Li-Po Battery.',
        realLifeTip: 'A 3.85V Li-Po cell reading under 2.8V is deeply discharged and blocked by protection circuitry.',
      },
      sm_step_6: {
        title: 'Clean USB-C Sub-Board Corrosion',
        instruction: 'Select IPA Brush (6) and click the USB-C Sub-Board to dissolve green oxidation on charging pins.',
        realLifeTip: 'Use 99% Isopropyl Alcohol and an ESD-safe brush—never tap water or harsh solvents.',
      },
      sm_step_7: {
        title: 'Install New Li-Po Battery Cell',
        instruction: 'Select Solder & Flux (5) and click the Li-Po Battery to fit a fresh 3.92V cell (leave FPC unplugged for now).',
        realLifeTip: 'Drip a little IPA along old battery adhesive strips to release glue cleanly without bending the pouch.',
      },
      sm_step_8: {
        title: 'Reconnect Battery FPC Connector',
        instruction: 'Select Spudger / Inspect (1) and click the Li-Po Battery to snap its FPC connector firmly into the mainboard.',
        realLifeTip: 'Reconnect battery last once all sub-boards and flex cables are seated cleanly.',
      },
      sm_step_9: {
        title: 'Fasten 6 Midframe & EMI Screws',
        instruction: 'Select Precision Driver (2) and click the midframe screws to lock down the EMI shield plate.',
        realLifeTip: 'Verify every screw length matches its hole before closing the rear glass.',
      },
      sm_step_10: {
        title: 'Reinstall Tempered Back Glass',
        instruction: 'Select Inspect (1) and click the Back Glass Panel to close the Android chassis.',
        realLifeTip: 'Always test boot, fast charging, cameras, and touch before applying permanent B7000 frame glue.',
      },
      sm_step_11: {
        title: 'Power Test & USB-C Fast Charge Check',
        instruction: 'Click "Power Test" in the bottom-right dock to verify USB-PD charging current and Android boot.',
        realLifeTip: 'Confirm 9V / 2.35A USB-PD negotiation on a USB inline ammeter.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Systematic Dead Android Phone Triage',
        summary: 'Do not blame CPU/UFS immediately. 70% of no-power Android phones stem from deeply discharged cells or dirty USB-C ports.',
        bullets: [
          'Inspect USB-C port with a flashlight for packed pocket lint preventing plug seating.',
          'Check USB ammeter: 0.00A points to an open port/flex; 0.05–0.15A indicates a locked battery or minor short.',
          'Always unplug the battery connector first after lifting the back cover.',
        ],
      },
      {
        title: '2. Testing Li-Po Cells with a Multimeter',
        summary: 'Set DMM to DC Volts (20V or Auto). Red probe to (+), Black probe to (-).',
        bullets: [
          '3.70V – 4.35V: Healthy charge capable of booting.',
          '3.00V – 3.50V: Low charge; slow-charge on 5V 1A first.',
          'Below 2.80V or 0.00V: Degraded cell or tripped BMS — replace battery.',
        ],
      },
    ],
    powerTestResult: {
      title: 'Android Phone Booted & Fast Charging Active!',
      metrics: [
        { label: 'Battery Voltage', before: '2.08 V (Drop)', after: '3.94 V (Healthy)' },
        { label: 'VBUS Rail Voltage', before: '1.14 V (Corroded)', after: '5.06 V (Stable)' },
        { label: 'Charging Current', before: '0.00 A', after: '2.35 A (Fast Charge)' },
      ],
      summary: 'Android boots cleanly, AMOLED screen shines brightly, and fast charging runs cool and steady.',
    },
  },

  smartphone_4g: {
    name: '4G LTE Smartphone (Micro-USB)',
    subtitle: 'Dead / No Charge, Micro-USB Port & 4000mAh Cell',
    difficulty: 'Pemula',
    estimatedMinutes: '4–6 Min',
    realLifeSymptom:
      '4G LTE phone fails to power on or show a charging indicator on a 5V 2A adapter, with intermittent 4G reception before dying.',
    rootCause:
      'Deeply discharged 3.8V 4000mAh Li-Ion battery (2.18V) combined with moisture oxidation on the Micro-USB & 4G antenna sub-board.',
    safetyBrief:
      'Attach ESD strap, unclip the matte polycarbonate rear cover carefully (avoid tugging the fingerprint flex!), remove 8 midframe screws, and ALWAYS unplug the battery FPC before servicing the Micro-USB board.',
    toolsSummary: ['Phillips #000 Driver', 'ESD Safety', 'Multimeter DC V', '99% IPA Brush', 'Solder'],
    parts: {
      s4g_screws: {
        name: '8 Plastic Midframe Screws (Phillips #000)',
        functionDesc: 'Secures the plastic midframe shield covering the 4G logic board, battery, and Micro-USB sub-board.',
        realLifeCheck: 'Use a magnetized #000 Phillips driver and sort all 8 screws on a magnetic mat by location.',
      },
      s4g_backcover: {
        name: 'Polycarbonate Back Cover & Fingerprint Ring',
        functionDesc: 'Snap-on matte polycarbonate rear shell with dual-camera trim and rear capacitive fingerprint sensor cutout.',
        realLifeCheck: 'Eject the Dual-SIM + microSD tray first, then run a thin plastic pick gently around the perimeter clips.',
      },
      s4g_battery: {
        name: '4G Li-Ion Battery 3.8V 4000mAh',
        functionDesc: 'Delivers main 3.7V–4.35V DC rail to the PMIC and 4G LTE RF Power Amplifier via its FPC plug.',
        realLifeCheck: 'Measure battery terminals in DC Volts. Healthy cells read 3.7V–4.2V; below 2.8V requires replacement.',
        safetyWarning: 'MUST unplug battery FPC with a plastic spudger before touching the Micro-USB sub-board!',
        faultSymptom: 'Cell collapsed to 2.18V causing failed boot and blocked charging handshake.',
      },
      s4g_usb_board: {
        name: 'Micro-USB, 3.5mm Jack & 4G Antenna Sub-Board',
        functionDesc: 'Houses the 5V 2A Micro-USB charging port, 3.5mm headphone jack, primary mic, loudspeaker, and 4G RF coax pad.',
        realLifeCheck: 'Scrub green/white Micro-USB pin oxidation with 99% IPA brush and verify ~5.04V VBUS rail.',
        faultSymptom: 'Moisture corrosion across Micro-USB pins drags VBUS down to 1.08V.',
      },
      s4g_mainboard: {
        name: '4G LTE Logic Board (Helio SoC, eMMC & RF PA)',
        functionDesc: 'Main PCB housing the 4G SoC, eMMC 5.1 flash, PMIC, and 4G LTE RF Power Amplifier linked by white coax cable.',
        realLifeCheck: 'Verify VSYS capacitors around the PMIC have no dead short to ground in Continuity mode.',
      },
    },
    steps: {
      s4g_step_1: {
        title: 'Attach ESD Anti-Static Strap',
        instruction: 'Select Safety Tool (3) and click the 4G Smartphone body to ground yourself before unclipping the housing.',
        realLifeTip: '4G RF transceivers and PMICs are vulnerable to human static spikes when opening plastic frames.',
        safetyNote: 'Eject the Dual-SIM + microSD tray before prying open the polycarbonate shell!',
      },
      s4g_step_2: {
        title: 'Unclip Polycarbonate Back Cover',
        instruction: 'Select Inspect / Spudger (1) and click the Polycarbonate Back Cover to release its perimeter snap clips.',
        realLifeTip: 'Snap-on 4G shells require no heat gun—simply glide a plastic opening pick around the seam.',
      },
      s4g_step_3: {
        title: 'Unscrew 8 Midframe Screws',
        instruction: 'Select Precision Driver (2) and click the midframe screws to remove all 8 Phillips #000 fasteners.',
        realLifeTip: 'Keep all 8 screws ordered on your magnetic mat as top and bottom thread lengths can differ.',
      },
      s4g_step_4: {
        title: 'Disconnect Battery FPC Connector',
        instruction: 'Use Safety Tool (3) on the Li-Ion Battery to unplug its FPC connector before touching the Micro-USB board.',
        realLifeTip: 'Always isolate the battery before unclipping the white 4G antenna coax or lower charging sub-board!',
        safetyNote: 'Probing the Micro-USB board while battery power is live risks shorting the charging IC.',
      },
      s4g_step_5: {
        title: 'Measure 4000mAh Battery Voltage (DC V)',
        instruction: 'Select Multimeter (4), set dial to DC Volts (V⎓), and touch the 4G Li-Ion Battery.',
        realLifeTip: 'A 3.8V cell reading 2.18V falls below pre-charge thresholds and prevents boot.',
      },
      s4g_step_6: {
        title: 'Clean Micro-USB Sub-Board Corrosion',
        instruction: 'Select IPA Brush (6) and click the Micro-USB Sub-Board to dissolve green oxidation on charging pins.',
        realLifeTip: 'Open Micro-USB ports trap pocket moisture; brush thoroughly with 99% IPA until copper pins gleam.',
      },
      s4g_step_7: {
        title: 'Install New 4000mAh Li-Ion Battery',
        instruction: 'Select Solder & Flux (5) and click the Li-Ion Battery to fit a fresh 3.90V cell (leave FPC unplugged for now).',
        realLifeTip: 'Pull adhesive strips flat along the chassis to avoid bending the old pouch cell.',
      },
      s4g_step_8: {
        title: 'Reconnect Battery FPC Connector',
        instruction: 'Select Spudger / Inspect (1) and click the Li-Ion Battery to latch its FPC connector onto the 4G board.',
        realLifeTip: 'Double-check that the white 4G RF coax cable is snapped down cleanly for full LTE reception.',
      },
      s4g_step_9: {
        title: 'Fasten 8 Midframe Screws',
        instruction: 'Select Precision Driver (2) and click the midframe screws to secure the plastic protective frame.',
        realLifeTip: 'Ensure the loudspeaker chamber sits flush and does not pinch the white coax cable before tightening screws.',
      },
      s4g_step_10: {
        title: 'Reinstall Polycarbonate Back Cover',
        instruction: 'Select Inspect (1) and click the Polycarbonate Back Cover to snap the 4G chassis shut.',
        realLifeTip: 'Snap the camera end first, press around the perimeter clips, and re-insert the SIM/microSD tray.',
      },
      s4g_step_11: {
        title: 'Power Test, 10W Charge & 4G Signal Check',
        instruction: 'Click "Power Test" in the bottom-right dock to verify 5V/2A charging, LCD boot, and 4G LTE reception.',
        realLifeTip: 'Verify steady ~1.95A (10W) charging draw and full 4G LTE signal bars after boot.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Common 4G LTE Micro-USB Phone Faults',
        summary: 'Unlike glass 5G flagships, 4G smartphones rely on snap-on polycarbonate backs and Micro-USB ports prone to corrosion.',
        bullets: [
          'Always pop out the Dual-SIM + microSD tray first so the polycarbonate frame does not snag the reader.',
          'Localized ~80°C heat near the Micro-USB board points directly to oxidized VBUS pins or cracked port legs.',
          'Route the white 4G coaxial antenna cable cleanly into its channel to avoid post-repair weak signal.',
        ],
      },
      {
        title: '2. Checking Battery & VBUS Rails',
        summary: 'Use DC Volts (V⎓) on a digital multimeter to separate dead battery cells from charging IC failures.',
        bullets: [
          '3.7V–4.2V cell: Healthy. Below 2.8V: deeply discharged — replace the battery.',
          'Micro-USB sub-board VBUS rail must measure ~5.0V with a 5V charger plugged in.',
        ],
      },
    ],
    powerTestResult: {
      title: '4G LTE Smartphone Booted, 10W Charging & 4G Active!',
      metrics: [
        { label: 'Battery Voltage', before: '2.18 V (Drop)', after: '3.90 V (Healthy)' },
        { label: 'Micro-USB VBUS Rail', before: '1.08 V (Corroded)', after: '5.04 V (Stable)' },
        { label: 'Charge & Network', before: '0.00 A / No Service', after: '1.95 A · Full 4G LTE' },
      ],
      summary: 'The 4G phone charges steadily at 5V/1.95A, the IPS LCD boots cleanly, and 4G LTE reception is restored.',
    },
  },

  smartphone_ios: {
    name: 'iPhone Pro (iOS)',
    subtitle: 'Service Battery, Front OLED & Charge Flex',
    difficulty: 'Menengah',
    estimatedMinutes: '5–7 Min',
    realLifeSymptom:
      'iPhone flashes a red low-battery glyph and shuts down; Battery Health reads Service (2.14V) and the bottom port fails to charge.',
    rootCause:
      'Degraded L-shaped Li-Ion cell paired with moisture oxidation on the lower Charging Flex & Hydra/U2 negotiation line.',
    safetyBrief:
      'Unlike most Android phones, iPhone Pro opens from the FRONT OLED DISPLAY after removing two 0.8mm Pentalobe screws at the bottom. Attach ESD strap, remove the metal EMI cowling shield, and unplug the battery first!',
    toolsSummary: ['Pentalobe P2 Driver', 'ESD Safety', 'Multimeter DC V', '99% IPA Brush', 'Solder'],
    parts: {
      ios_screws: {
        name: '2 Bottom Pentalobe 0.8mm Screws (P2)',
        functionDesc: 'Locks the front OLED display assembly into the titanium frame alongside the charging port.',
        realLifeCheck: 'Always use a 5-point Pentalobe 0.8mm (P2) bit so the soft security heads never cam out.',
      },
      ios_display: {
        name: 'OLED Super Retina XDR Display & Flex',
        functionDesc: 'Front Ceramic Shield OLED panel with Dynamic Island, Face ID sensors, and dual display FPC ribbons.',
        realLifeCheck: 'Warm display perimeter to ~70°C to soften waterproof gasket, then hinge open carefully like a book.',
      },
      ios_shield: {
        name: 'Stainless B2B EMI Connector Shield Plate',
        functionDesc: 'Metal cowling plate securing battery, OLED, and charge-flex B2B connectors against drop impact.',
        realLifeCheck: 'Track every Tri-Point screw location—mixing screw lengths causes long-screw board trace damage!',
      },
      ios_battery: {
        name: 'L-Shape Li-Ion Battery 3.87V 4422mAh',
        functionDesc: 'Custom L-shaped Li-Ion cell with encrypted BMS supplying power to the stacked dual-layer logic board.',
        realLifeCheck: 'Unlatch battery FPC with a nylon spudger and measure BMS terminals in DC Volts; <3.0V needs replacement.',
        safetyWarning: 'MUST unplug battery connector right after lifting the EMI shield before touching any other flex!',
        faultSymptom: 'Cell voltage dropped to 2.14V & Battery Health below 65% (Service).',
      },
      ios_charge_flex: {
        name: 'Charging Port Flex & Taptic Engine Module',
        functionDesc: 'Bottom charging port flex ribbon integrated with primary microphone and Taptic Engine haptic actuator.',
        realLifeCheck: 'Inspect charging pins for lint/green corrosion, clean with 99% IPA brush, and verify ~5.05V VBUS.',
        faultSymptom: 'Oxidized port pins pulled VBUS down to 1.28V, blocking USB-PD handshake.',
      },
      ios_mainboard: {
        name: 'iPhone Stacked Logic Board (A17 Pro & Hydra U2)',
        functionDesc: 'Matte-black dual-layer sandwich board housing Apple Silicon SoC, NAND, PMIC, and Hydra/U2 charging IC.',
        realLifeCheck: 'Verify PP_VDD_MAIN around PMIC inductors in Continuity mode has no dead short to shield ground.',
      },
    },
    steps: {
      ios_step_1: {
        title: 'Attach ESD Anti-Static Strap',
        instruction: 'Select Safety Tool (3) and click the iPhone Pro housing to establish ESD grounding before opening the screen.',
        realLifeTip: 'Apple Silicon and Face ID flood illuminators are vulnerable to even minor static discharge.',
        safetyNote: 'Power off iPhone and eject the SIM tray prior to lifting the OLED panel.',
      },
      ios_step_2: {
        title: 'Remove 2 Bottom Pentalobe (P2) Screws',
        instruction: 'Select Precision Driver (2) and click the two bottom Pentalobe screws flanking the charging port.',
        realLifeTip: 'iPhones use proprietary 5-point 0.8mm Pentalobe screws—never force a Phillips bit!',
      },
      ios_step_3: {
        title: 'Lift Front OLED Display Assembly',
        instruction: 'Select Spudger / Inspect (1) and click the OLED Display to hinge the front screen open safely.',
        realLifeTip: 'Warm the adhesive gasket to 65–75°C and open smoothly to the side so delicate display & sensor ribbons stay intact.',
      },
      ios_step_4: {
        title: 'Remove EMI Connector Shield Plate',
        instruction: 'Select Spudger / Inspect (1) and click the stainless EMI Shield Plate above the logic board.',
        realLifeTip: 'Keep shield screws mapped on a magnetic mat to avoid long-screw damage to inner PCB layers.',
      },
      ios_step_5: {
        title: 'Disconnect L-Shape Battery FPC',
        instruction: 'Select Safety Tool (3) and click the L-Shape Battery to disconnect its FPC plug before touching other modules.',
        realLifeTip: 'Using a nylon spudger avoids shorting live VDD_MAIN pins right next to the battery socket.',
        safetyNote: 'Never pry B2B connectors with sharp metal tweezers!',
      },
      ios_step_6: {
        title: 'Measure iPhone Battery Voltage (DC V)',
        instruction: 'Select Multimeter (4), set to DC Volts (V⎓), and probe the L-Shape Battery to confirm cell drop.',
        realLifeTip: 'Cells below 3.0V trigger endless Apple-logo boot loops or refuse to turn on.',
      },
      ios_step_7: {
        title: 'Clean Charge Flex Oxidation with IPA',
        instruction: 'Select IPA Brush (6) and click the Charging Flex & Taptic module to remove moisture corrosion with 99% IPA.',
        realLifeTip: 'Compacted lint and moisture on port pins often trigger "Accessory Not Supported" or dead charging.',
      },
      ios_step_8: {
        title: 'Replace L-Shape Li-Ion Battery',
        instruction: 'Select Solder & Flux (5) and click the L-Shape Battery to seat a new 3.96V cell (keep FPC unplugged for now).',
        realLifeTip: 'Pull white stretch-release adhesive tabs slowly at a low 45° angle so they do not snap halfway.',
      },
      ios_step_9: {
        title: 'Reconnect Battery FPC Connector',
        instruction: 'Select Spudger / Inspect (1) and click the L-Shape Battery to click its B2B connector onto the logic board.',
        realLifeTip: 'Align B2B connector squarely before pressing gently until you feel a soft click.',
      },
      ios_step_10: {
        title: 'Reinstall EMI Connector Shield Plate',
        instruction: 'Select Inspect (1) and click the EMI Shield Plate to secure all logic board connectors.',
        realLifeTip: 'The cowling shield prevents battery and OLED connectors from popping loose on drops.',
      },
      ios_step_11: {
        title: 'Close Front OLED Display Assembly',
        instruction: 'Select Inspect (1) and click the OLED Display to seat the front screen back into the titanium frame.',
        realLifeTip: 'Hook the top edge clips in first while ensuring display ribbons fold naturally without pinching.',
      },
      ios_step_12: {
        title: 'Fasten 2 Bottom Pentalobe (P2) Screws',
        instruction: 'Select Precision Driver (2) and click the bottom Pentalobe screws to lock the screen shut.',
        realLifeTip: 'Snug lightly with fingertips; Pentalobe micro-threads strip easily if over-torqued.',
      },
      ios_step_13: {
        title: 'Power Test iOS & Verify 100% Health',
        instruction: 'Press "Power Test" to verify iOS boot, OLED touch/Face ID response, and steady USB-PD fast charging.',
        realLifeTip: 'Verify 9V / 2.45A USB-PD draw and confirm 100% Battery Health in iOS Settings.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Opening an iPhone (iOS) vs Android Phones',
        summary: 'Modern iPhones open from the FRONT OLED display rather than the rear glass panel.',
        bullets: [
          'Two external bottom Pentalobe 0.8mm screws secure the display and must come out first.',
          'Once hinged open, always remove the metal EMI cowling shield to unplug the battery before touching display ribbons.',
          'Verify display touch, True Tone, and Face ID before sealing new waterproof adhesive.',
        ],
      },
      {
        title: '2. L-Shape Battery & Hydra/U2 Charging Diagnostics',
        summary: 'iPhone Pro models use an L-shaped Li-Ion cell tucked beside the stacked sandwich logic board.',
        bullets: [
          'Healthy iPhone cell voltage sits at 3.80V – 4.35V; <2.8V causes boot loops.',
          'Never mix up EMI cowling screws to prevent puncturing copper traces underneath.',
        ],
      },
    ],
    powerTestResult: {
      title: 'iPhone Pro Booted to iOS & USB-PD Active!',
      metrics: [
        { label: 'L-Shape Battery Voltage', before: '2.14 V (Service)', after: '3.96 V (100% Health)' },
        { label: 'Charge Flex VBUS', before: '1.28 V (Oxidized)', after: '5.05 V (Clean)' },
        { label: 'USB-PD Current', before: '0.00 A', after: '2.45 A (PD Active)' },
      ],
      summary: 'Super Retina XDR OLED glows crisply, iOS boots smoothly, and fast charging stabilizes without thermal spike.',
    },
  },

  laptop: {
    name: 'Ultrabook / Gaming Laptop',
    subtitle: '98°C Overheating & Sudden Shutdown',
    difficulty: 'Pemula',
    estimatedMinutes: '5–7 Min',
    realLifeSymptom:
      'Keyboard deck runs scalding hot, blower fan grinds or stalls, and laptop abruptly shuts off after 5 minutes.',
    rootCause:
      'Dust carpet clogging copper cooling fins and chalky dried thermal compound on the CPU/GPU silicon die.',
    safetyBrief:
      'Unplug AC charger and DISCONNECT internal motherboard battery before touching heatsink screws or metal tools.',
    toolsSummary: ['Precision Driver', 'ESD Safety', 'Multimeter Ω', 'IPA Brush & Thermal Paste'],
    parts: {
      lp_screws: { name: '8 Bottom Case Screws (Phillips #0)' },
      lp_cover: { name: 'Aluminum Bottom Chassis Cover' },
      lp_battery: { name: 'Internal 3-Cell Battery 11.4V 54Wh' },
      lp_heatsink: { name: 'Dual Copper Heatpipes & Cooling Fins' },
      lp_fan: { name: '5V PWM Blower Fan' },
      lp_cpu_die: { name: 'CPU/GPU Silicon Die & Thermal Paste' },
    },
    steps: {
      lp_step_1: {
        title: 'Unscrew 8 Bottom Case Screws',
        instruction: 'Select Precision Driver (2) and click the laptop bottom screws to release the lower panel.',
        realLifeTip: 'Check under rubber feet for hidden screws and keep screw lengths organized.',
      },
      lp_step_2: {
        title: 'Lift Aluminum Bottom Cover',
        instruction: 'Select Inspect (1) and click the Bottom Cover to expose the motherboard & thermal module.',
        realLifeTip: 'Unclip perimeter tabs gently starting near rear hinge vents using a plastic spudger.',
      },
      lp_step_3: {
        title: 'Disconnect Internal Battery Plug',
        instruction: 'Select Safety Tool (3) and click the Internal Battery to isolate 11.4V power from the motherboard.',
        realLifeTip: 'Never remove a heatsink or brush dust while the battery remains plugged in!',
        safetyNote: 'A dropped screw on a live board can instantly short 19V/11V VRM MOSFETs.',
      },
      lp_step_4: {
        title: 'Check Fan Winding Resistance (Ohms)',
        instruction: 'Select Multimeter (4), switch to Resistance (Ω), and touch the Blower Fan to verify motor windings.',
        realLifeTip: 'Healthy 5V laptop fans measure ~20–50 Ω; OL or 0.1 Ω means a failed fan.',
      },
      lp_step_5: {
        title: 'Remove Copper Heatsink Assembly',
        instruction: 'Select Inspect (1) and click the Copper Heatsink to lift it off the CPU/GPU die.',
        realLifeTip: 'Loosen numbered spring screws in reverse X-order gradually to avoid cracking bare silicon.',
      },
      lp_step_6: {
        title: 'Clean Fan Dust & Crusty Old Paste',
        instruction: 'Select IPA Brush & Paste (6), then click both Blower Fan and CPU Die to scrub away dust and dry paste.',
        realLifeTip: 'Soften chalky thermal paste with 99% IPA and swabs until the mirror silicon gleams.',
      },
      lp_step_7: {
        title: 'Apply Fresh Thermal Compound',
        instruction: 'Click the CPU Die again with IPA Brush & Paste (6) to apply fresh high-conductivity thermal paste.',
        realLifeTip: 'Apply a grain-of-rice / pea dot centered on the die—too much overflows, too little leaves air pockets.',
      },
      lp_step_8: {
        title: 'Reinstall Copper Heatsink Assembly',
        instruction: 'Select Inspect (1) and click the Copper Heatsink to seat the cold-plate evenly over the CPU die.',
        realLifeTip: 'Tighten 1-2-3-4 spring screws evenly in an X-pattern so paste spreads uniformly.',
      },
      lp_step_9: {
        title: 'Reconnect Internal Battery Plug',
        instruction: 'Select Inspect (1) and click the 11.4V Internal Battery to restore power to the motherboard.',
        realLifeTip: 'Battery reconnection always comes last once heatsink screws and fan cables are verified.',
      },
      lp_step_10: {
        title: 'Reinstall Aluminum Bottom Cover',
        instruction: 'Select Inspect (1) and click the Aluminum Bottom Cover to snap all perimeter clips flush.',
        realLifeTip: 'Press gently around the perimeter seams until every latch clicks before screwing down.',
      },
      lp_step_11: {
        title: 'Fasten 8 Bottom Case Screws',
        instruction: 'Select Precision Driver (2) and click the bottom screws to secure the chassis.',
        realLifeTip: 'Avoid over-tightening so brass palmrest inserts do not tear free.',
      },
      lp_step_12: {
        title: 'Power Test & Load Thermal Check',
        instruction: 'Click "Power Test" to test PWM fan spin-up and CPU load temperature drop.',
        realLifeTip: 'Verify post-repaste stability with a 10-minute stress test monitor.',
      },
    },
    realLifeGuide: [
      {
        title: '1. When Does a Laptop Need Cleaning & Repaste?',
        summary: 'Factory thermal paste typically dries out within 1.5–2 years of heat cycles.',
        bullets: [
          'Symptoms: loud fan even on idle, CPU hitting 90–100°C, throttling, or thermal shutdown.',
          'Always clear the hidden lint carpet wedged between fan blades and copper heatsink fins.',
        ],
      },
      {
        title: '2. Understanding Low VCore CPU Resistance',
        summary: 'Beginners often mistake healthy CPU VCore rails for dead shorts because Continuity beeps.',
        bullets: [
          'Modern CPUs naturally measure 3–15 Ω to ground.',
          'True MOSFET shorts read near 0.0–0.3 Ω and trip the power brick LED.',
        ],
      },
    ],
    powerTestResult: {
      title: 'Laptop Runs Cool & Whisper-Quiet!',
      metrics: [
        { label: 'CPU Temp (Idle / Load)', before: '98°C (Throttling)', after: '44°C / 68°C (Normal)' },
        { label: 'PWM Fan Speed', before: '0 RPM (Dust Jammed)', after: '3,200 RPM (Smooth)' },
        { label: 'System Stability', before: 'Shutdown in 4 min', after: 'Passed Stress Test' },
      ],
      summary: 'Exhaust airflow is unobstructed and heatsink contact keeps silicon temperatures well within spec.',
    },
  },

  psu: {
    name: 'PC Power Supply (SMPS 500W)',
    subtitle: 'Dead / Blown Fuse & Bulged Output Caps',
    difficulty: 'Menengah',
    estimatedMinutes: '6–8 Min',
    realLifeSymptom:
      'PC shows zero response when pressing power; burnt odor and missing +5VSB standby rail.',
    rootCause:
      'Blown 250V 5A primary glass fuse and two bulged secondary electrolytic filter caps (16V 1000µF) from grid surge.',
    safetyBrief:
      'HIGH VOLTAGE HAZARD! Primary 400V bulk capacitors retain lethal ~310V DC even unplugged. MUST discharge safely first!',
    toolsSummary: ['Precision Driver', '400V Discharge', 'Multimeter (🔊 & µF)', 'Solder 350°C'],
    parts: {
      psu_screws: { name: '4 PSU Steel Cover Screws' },
      psu_cover: { name: 'Steel Enclosure & 120mm Fan' },
      psu_hv_cap: { name: 'Primary Bulk Capacitor (400V 470µF)' },
      psu_fuse: { name: 'Input Glass Fuse (F1 — 250V 5A)' },
      psu_out_caps: { name: 'Secondary Filter Elcos (C12/C14 — 16V 1000µF)' },
      psu_pcb: { name: 'Switching Transformer & SMPS Power PCB' },
    },
    steps: {
      psu_step_1: {
        title: 'Remove 4 PSU Steel Cover Screws',
        instruction: 'Select Precision Driver (2) and click the PSU cover screws to open the steel housing.',
        realLifeTip: 'Verify the AC mains cord is completely unplugged and wait 1 minute before opening.',
      },
      psu_step_2: {
        title: 'Lift Steel Enclosure & 120mm Fan',
        instruction: 'Select Inspect (1) and click the PSU Steel Cover to expose internal SMPS circuitry.',
        realLifeTip: 'Do not touch PCB solder joints until the large 400V bulk capacitor has been discharged!',
      },
      psu_step_3: {
        title: 'MANDATORY: Discharge 400V Primary Capacitor!',
        instruction: 'Select Safety & Discharge (3) and click the large 400V Bulk Capacitor to drain lethal 308V DC!',
        realLifeTip: 'Hold an insulated 2.2kΩ 5W ceramic resistor across both cap leads for 5s, then confirm <2V with DC Volts.',
        safetyNote: 'Probing or soldering before discharge risks severe 310V electric shock!',
      },
      psu_step_4: {
        title: 'Test Glass Fuse in Continuity (🔊)',
        instruction: 'Select Multimeter (4), set to Continuity (🔊), and probe Glass Fuse F1.',
        realLifeTip: 'A blown fuse reads OL with no beep. Always replace with an identical voltage & amp rating (250V 5A).',
      },
      psu_step_5: {
        title: 'Measure Bulged Elco Capacitance (µF)',
        instruction: 'Switch Multimeter dial to Capacitance (µF) and probe the bulged Secondary Elco Caps.',
        realLifeTip: 'Swollen 1000µF caps often drop to 100–200µF with high ESR, preventing PC boot.',
      },
      psu_step_6: {
        title: 'Replace Fuse & Bulged Caps (Solder 350°C)',
        instruction: 'Select Solder & Flux (5) and click both Glass Fuse F1 and Secondary Elcos to install fresh parts.',
        realLifeTip: 'CRITICAL: Match the white negative (-) stripe on new caps to the shaded (-) silkscreen on the PCB!',
      },
      psu_step_7: {
        title: 'Reinstall Steel Enclosure & 120mm Fan',
        instruction: 'Select Inspect (1) and click the PSU Steel Cover to close the power supply chassis.',
        realLifeTip: 'Double-check no clipped component leads remain inside before closing.',
      },
      psu_step_8: {
        title: 'Fasten 4 PSU Steel Cover Screws',
        instruction: 'Select Precision Driver (2) and click the PSU cover screws to secure chassis grounding.',
        realLifeTip: 'Metal case screws also bond the EMI enclosure to earth ground prior to mains testing.',
      },
      psu_step_9: {
        title: 'Power Test PS_ON Jumper & +12V/+5V Rails',
        instruction: 'Click "Power Test" to jump PS_ON and verify clean +12V, +5V, and +3.3V outputs.',
        realLifeTip: 'On a real bench, bridge Green (PS_ON) to Black (GND) on the 24-pin ATX plug to test safely.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Safe 400V Capacitor Discharge Procedure',
        summary: 'Primary caps store ~310V DC from rectified AC mains. Never short leads directly with a screwdriver!',
        bullets: [
          'Use an insulated 2.2 kΩ 5W ceramic bleeder resistor.',
          'Hold across both terminals for 3–5 seconds.',
          'Confirm under 2V DC with your multimeter before soldering.',
        ],
      },
      {
        title: '2. ATX Wire Colors & Healthy Voltage Tolerances',
        summary: 'Verify every rail before connecting an expensive PC motherboard.',
        bullets: [
          'Purple (+5VSB Standby): Always +5.0V with AC plugged in.',
          'Yellow (+12V): 11.40V – 12.60V.',
          'Red (+5V): 4.75V – 5.25V. Orange (+3.3V): 3.14V – 3.47V.',
        ],
      },
    ],
    powerTestResult: {
      title: 'PSU Outputs Rock-Solid Across All Rails!',
      metrics: [
        { label: 'Standby +5VSB', before: '0.00 V (Blown Fuse)', after: '+5.03 V (Stable)' },
        { label: 'Main +12V Rail', before: '0.00 V', after: '+12.04 V (Ripple <25mV)' },
        { label: 'Elco C12/C14 Capacitance', before: '145 µF (Bulged)', after: '992 µF (Fresh)' },
      ],
      summary: '120mm fan spins smoothly and Power Good (PG) asserts cleanly within 280ms.',
    },
  },

  monitor: {
    name: '24" IPS LED Monitor',
    subtitle: 'Dim Faint Image / Backlight Dead',
    difficulty: 'Menengah',
    estimatedMinutes: '5–7 Min',
    realLifeSymptom:
      'Power LED lights normally and faint menus appear under a flashlight, yet the screen stays pitch dark.',
    rootCause:
      'One SMD LED diode on the series Backlight Strip burned open-circuit, tripping LIPS driver over-voltage protection.',
    safetyBrief:
      'Discharge the LIPS power board bulk cap before touching circuitry. Lay the fragile LCD glass flat on foam—never press panel corners!',
    toolsSummary: ['Precision Driver', 'Safety Discharge', 'Multimeter Continuity', 'Solder'],
    parts: {
      mon_screws: { name: '6 Rear Housing & Stand Screws' },
      mon_cover: { name: 'Monitor Rear ABS Enclosure' },
      mon_driver_board: { name: 'LIPS Power & LED Driver Board' },
      mon_led_strip: { name: 'Backlight LED Strip (6x SMD 3V/6V)' },
      mon_tcon: { name: 'HDMI Mainboard & T-Con Controller' },
    },
    steps: {
      mon_step_1: {
        title: 'Unscrew 6 Monitor Rear Screws',
        instruction: 'Select Precision Driver (2) and click the rear monitor screws to release the cover.',
        realLifeTip: 'Place LCD face down on a soft towel so zero torsional stress hits the glass corners.',
      },
      mon_step_2: {
        title: 'Remove Rear ABS Enclosure',
        instruction: 'Select Inspect (1) and click the Rear Cover to reveal the LIPS, T-Con, and LED array.',
        realLifeTip: 'Unclip plastic bezel tabs evenly and watch for the OSD button ribbon.',
      },
      mon_step_3: {
        title: 'Discharge LIPS Power Board Capacitor',
        instruction: 'Select Safety & Discharge (3) and click the LIPS Power Board to safely drain high voltage.',
        realLifeTip: 'Even unplugged, the 400V filter cap on a monitor LIPS board holds a sharp shock.',
        safetyNote: 'Always discharge before handling the primary side of LIPS!',
      },
      mon_step_4: {
        title: 'Check Backlight LED Strip Continuity',
        instruction: 'Select Multimeter (4), set to Continuity (🔊), and click the LED Backlight Strip to confirm an open circuit.',
        realLifeTip: 'Because strip LEDs are wired in series, a single burned emitter cuts off the entire array.',
      },
      mon_step_5: {
        title: 'Replace & Solder Fresh LED Strip',
        instruction: 'Select Solder & Flux (5) and click the LED Backlight Strip to fit a replacement bar.',
        realLifeTip: 'Replacing the full strip ensures uniform brightness and color temperature across the screen.',
      },
      mon_step_6: {
        title: 'Reinstall Rear ABS Enclosure',
        instruction: 'Select Inspect (1) and click the Rear Cover to snap the monitor housing closed.',
        realLifeTip: 'Confirm white optical diffuser sheets lie dust-free and flat before closing.',
      },
      mon_step_7: {
        title: 'Fasten 6 Rear Monitor Screws',
        instruction: 'Select Precision Driver (2) and click the rear screws to lock the frame & VESA mount.',
        realLifeTip: 'Do not press down on the back while driving screws so the IPS matrix remains safe.',
      },
      mon_step_8: {
        title: 'Power Test Display & Backlight Uniformity',
        instruction: 'Click "Power Test" to confirm all 12 backlight LEDs shine evenly at full brightness.',
        realLifeTip: 'Lower Backlight OSD brightness to 75–80% afterward so new LEDs last years longer.',
      },
    },
    realLifeGuide: [
      {
        title: '1. The Flashlight Test (Triage Without Disassembly)',
        summary: 'Before opening a dark monitor, shine a phone torch closely across the LCD in a dim room.',
        bullets: [
          'Power on the monitor and press the OSD Menu button.',
          'If faint letters or logos appear, the LCD glass and mainboard are 100% healthy — only the LED backlight failed!',
        ],
      },
      {
        title: '2. Handling Fragile LCD Glass Safely',
        summary: '24-inch LCD glass is under 1mm thick and cracks instantly if twisted.',
        bullets: [
          'Always lift both edges evenly or use suction cups.',
          'Never snag COF driver tabs along the bottom bezel.',
        ],
      },
    ],
    powerTestResult: {
      title: 'Monitor Display Bright & Crisp Again!',
      metrics: [
        { label: 'Backlight Driver Rail', before: '0V (Protection Trip)', after: '42.4 V DC (Stable)' },
        { label: 'LED Strip Continuity', before: 'LED #4 Open (OL)', after: '12/12 LEDs Lit Evenly' },
        { label: 'Screen Output', before: 'Pitch Dark', after: '300 nits Crisp IPS' },
      ],
      summary: 'All backlight emitters illuminate evenly and HDMI T-Con video renders sharply.',
    },
  },

  amplifier: {
    name: 'Hi-Fi Stereo Audio Amplifier',
    subtitle: 'Loud 50Hz Hum & Dead Right Channel',
    difficulty: 'Lanjutan',
    estimatedMinutes: '6–9 Min',
    realLifeSymptom:
      'Speakers emit a loud 50Hz/100Hz hum while the right channel drops out or crackles as the volume knob turns.',
    rootCause:
      'Ringed cold solder joints on the TDA2030 power IC pins & RCA jacks, plus an oxidized carbon-track volume pot.',
    safetyBrief:
      'Unplug the AC mains transformer and discharge both ±25V DC filter capacitors before bringing a soldering iron to the PCB.',
    toolsSummary: ['Precision Driver', 'Safety Discharge', 'Multimeter (Ω & V)', 'Contact Cleaner & Solder'],
    parts: {
      amp_screws: { name: '6 Amplifier Rear Panel Screws' },
      amp_cover: { name: 'Top Cover Plate & Brushed Knobs' },
      amp_filter_caps: { name: 'Dual Supply Filter Caps (35V 4700µF)' },
      amp_ic_solder: { name: 'TDA2030 Power IC & Cold Solder Pins' },
      amp_pot: { name: 'Volume/Bass Potentiometer & RCA Jacks' },
    },
    steps: {
      amp_step_1: {
        title: 'Remove 6 Amplifier Panel Screws',
        instruction: 'Select Precision Driver (2) and click the amplifier screws.',
        realLifeTip: 'Verify AC cord is unplugged and zero the volume knob first.',
      },
      amp_step_2: {
        title: 'Lift Amplifier Cover Plate',
        instruction: 'Select Inspect (1) and click the Cover Plate to expose the transformer & amplifier PCB.',
        realLifeTip: 'Inspect IC pins and RCA solder pads with a flashlight for dull circular hairline cracks.',
      },
      amp_step_3: {
        title: 'Discharge 4700µF Supply Filter Caps',
        instruction: 'Select Safety & Discharge (3) and click the Dual Filter Caps to drain stored ±24V DC.',
        realLifeTip: 'Always bleed bulk supply capacitors before touching solder tips to audio IC pins.',
      },
      amp_step_4: {
        title: 'Probe TDA2030 Pins in Continuity',
        instruction: 'Select Multimeter (4), set to Continuity (🔊), and probe the TDA2030 Power IC to confirm open cracked joints (OL).',
        realLifeTip: 'Gently wiggle the IC or RCA jack while probing — intermittent readings prove a cold joint.',
      },
      amp_step_5: {
        title: 'Measure Volume Potentiometer (Ohms)',
        instruction: 'Switch Multimeter to Resistance (Ω) and probe the Volume Potentiometer to detect oxidation.',
        realLifeTip: 'A healthy 50kΩ pot sweeps smoothly from 0 Ω to 50 kΩ.',
      },
      amp_step_6: {
        title: 'Clean Potentiometer with 99% IPA Cleaner',
        instruction: 'Select IPA Brush (6) and click the Volume Potentiometer to flush oxidation off the carbon track.',
        realLifeTip: 'Never spray oily lubricants! Use electronics contact cleaner or 99% IPA and work the knob back and forth.',
      },
      amp_step_7: {
        title: 'Reflow Cracked IC & RCA Solder Joints',
        instruction: 'Select Solder & Flux (5) and click the TDA2030 IC to reflow dull joints into shiny fillets.',
        realLifeTip: 'Add fresh rosin flux and heat pad + lead together for 2–3 seconds until solder wets smoothly.',
      },
      amp_step_8: {
        title: 'Reinstall Amplifier Cover Plate',
        instruction: 'Select Inspect (1) and click the Cover Plate to close the amplifier enclosure.',
        realLifeTip: 'Confirm IC heatsink mounting screw and mica insulator are tight before powering up.',
      },
      amp_step_9: {
        title: 'Fasten 6 Amplifier Panel Screws',
        instruction: 'Select Precision Driver (2) and click the cover screws to lock down the aluminum chassis.',
        realLifeTip: 'Snug enclosure screws prevent 50Hz transformer hum resonance.',
      },
      amp_step_10: {
        title: 'Audio Test & Speaker DC Offset Check',
        instruction: 'Click "Power Test" to verify hum elimination and balanced stereo output.',
        realLifeTip: 'Measure speaker output terminals in DC Volts before hooking up speakers: must read <50mV.',
      },
    },
    realLifeGuide: [
      {
        title: '1. Pinpointing Audio Hum Sources',
        summary: '50Hz/100Hz mains hum is easy to isolate with a quick input check.',
        bullets: [
          'Hum persists with RCA cables unplugged: cracked ground solder, dry 4700µF filter caps, or shorted power IC.',
          'Hum only appears with AUX/RCA plugged in: broken cable shield or loose RCA jack.',
        ],
      },
      {
        title: '2. Perfect Cold Solder Joint Reflow',
        summary: 'Hot or mechanically stressed pins develop circular fatigue fractures over time.',
        bullets: [
          'Apply flux, heat both copper pad and lead at 330–350°C for 2–3s, feed fresh eutectic solder for a concave shiny fillet.',
        ],
      },
    ],
    powerTestResult: {
      title: 'Clean Stereo Audio with Zero Hum!',
      metrics: [
        { label: 'Speaker DC Offset', before: '3.85 V (Dangerous)', after: '0.02 V (Safe)' },
        { label: 'Noise Floor / Hum', before: '-32 dB (Loud Hum)', after: '-86 dB (Silent)' },
        { label: 'L/R Stereo Balance', before: 'Right Channel Dead', after: 'L & R Balanced Crisp' },
      ],
      summary: 'Reflowed TDA2030 joints are solid and the volume pot sweeps silently without crackle.',
    },
  },
};

export function getLocalizedDeviceCase(
  deviceId: DeviceId,
  lang: AppLanguage,
  phoneFault?: PhoneFaultType,
  phoneModelId?: PhoneModelId,
): DeviceCase {
  const base = DEVICE_CASES[deviceId];
  let localizedBase: DeviceCase = base;

  if (lang !== 'id') {
    const overlay = lang === 'en' ? DEVICE_OVERLAYS_EN[deviceId] : DEVICE_OVERLAYS_MS[deviceId];
    if (overlay) {
      const localizedParts: Record<string, PartSpec> = {};
      for (const [partId, part] of Object.entries(base.parts)) {
        const pOv = overlay.parts[partId];
        localizedParts[partId] = pOv
          ? {
              ...part,
              name: pOv.name ?? part.name,
              functionDesc: pOv.functionDesc ?? part.functionDesc,
              realLifeCheck: pOv.realLifeCheck ?? part.realLifeCheck,
              safetyWarning: pOv.safetyWarning ?? part.safetyWarning,
              faultSymptom: pOv.faultSymptom ?? part.faultSymptom,
            }
          : part;
      }

      const localizedSteps = base.steps.map((step) => {
        const sOv = overlay.steps[step.id];
        return sOv
          ? {
              ...step,
              title: sOv.title,
              instruction: sOv.instruction,
              realLifeTip: sOv.realLifeTip,
              safetyNote: sOv.safetyNote ?? step.safetyNote,
            }
          : step;
      });

      localizedBase = {
        ...base,
        name: overlay.name,
        subtitle: overlay.subtitle,
        estimatedMinutes: overlay.estimatedMinutes,
        realLifeSymptom: overlay.realLifeSymptom,
        rootCause: overlay.rootCause,
        safetyBrief: overlay.safetyBrief,
        toolsSummary: overlay.toolsSummary,
        parts: localizedParts,
        steps: localizedSteps,
        realLifeGuide: overlay.realLifeGuide,
        powerTestResult: overlay.powerTestResult,
      };
    }
  }

  const phoneModelName = phoneModelId ? PHONE_MODELS[phoneModelId]?.name : undefined;
  return applyPhoneFaultCaseOverlay(localizedBase, phoneFault, lang, phoneModelName);
}

export function getLocalizedDeviceList(lang: AppLanguage): DeviceCase[] {
  return (
    [
      'smartphone_android',
      'smartphone_4g',
      'smartphone_ios',
      'laptop',
      'psu',
      'monitor',
      'amplifier',
    ] as DeviceId[]
  ).map((id) => getLocalizedDeviceCase(id, lang));
}

const SPARE_PART_TRANSLATIONS: Record<
  Exclude<AppLanguage, 'id'>,
  Record<SparePartId, { name: string; specs: string; usageSummary: string }>
> = {
  ms: {
    part_elco_cap: {
      name: 'Kapasitor Elco Low-ESR 2200µF 16V',
      specs: '105°C · Radial · Penapis Rel +12V / +5V',
      usageSummary: 'Menggantikan elco output PSU yang kembung/kering (ESR tinggi).',
    },
    part_hv_cap: {
      name: 'Kapasitor Elco Primer 400V 470µF',
      specs: 'Snap-In · Bas 310V DC · 105°C',
      usageSummary: 'Stok ganti kapasitor penapis voltan tinggi bahagian primer SMPS.',
    },
    part_glass_fuse: {
      name: 'Fius Kaca T5A 250V AC (Slow-Blow)',
      specs: '5×20mm · Kaca Lutsinar · Perlindungan Primer',
      usageSummary: 'Menggantikan fius kaca primer PSU 500W yang putus akibat lonjakan arus.',
    },
    part_resistor_ceramic: {
      name: 'Perintang Seramik Simen 5W (2.2kΩ / 0.22Ω)',
      specs: 'Wirewound ±5% · Tahan Haba Tinggi',
      usageSummary: 'Perintang nyahcas (bleeder) & pengesan arus penguat kuasa.',
    },
    part_resistor_smd: {
      name: 'Kit Perintang SMD 0603 & Metal-Film 1/4W',
      specs: '10Ω – 100kΩ · Toleransi ±1% (20 pcs)',
      usageSummary: 'Pengganti perintang bias, pull-up I2C, dan laluan VBUS papan logik.',
    },
    part_lipo_battery: {
      name: 'Bateri Li-Po Android 3.85V 4500mAh',
      specs: '17.3Wh · Penyambung FPC B2B & IC BMS',
      usageSummary: 'Menggantikan sel bateri Android yang jatuh (< 2.5V) dan rosak.',
    },
    part_4g_battery: {
      name: 'Bateri Li-Ion 4G LTE 3.8V 4000mAh',
      specs: '15.2Wh · Pouch BMS & Penyambung FPC',
      usageSummary: 'Menggantikan sel bateri telefon 4G LTE yang jatuh (2.18V) akibat jalur Micro-USB lembap.',
    },
    part_ios_battery: {
      name: 'Bateri Li-Ion L-Shape iPhone 3.87V 4422mAh',
      specs: '17.1Wh · Reka Bentuk L-Shape & Jalur Stretch-Release',
      usageSummary: 'Menggantikan sel bateri L-Shape iPhone Pro yang berstatus Service (< 3.0V).',
    },
    part_led_strip: {
      name: 'Jalur Backlight SMD LED 3V (6-LED Bar)',
      specs: 'PCB Aluminium · 18V Siri · Kanta Diffuser',
      usageSummary: 'Menggantikan jalur lampu latar monitor LED yang putus open-circuit.',
    },
    part_thermal_paste: {
      name: 'Picagari Pes Termal 4g (8.5 W/m·K)',
      specs: 'Bukan Konduktif · Kelikatan Tinggi · CPU/GPU',
      usageSummary: 'Disapu pada die pemproses komputer riba selepas dibersihkan.',
    },
    part_ipa_cleaner: {
      name: 'Cecair IPA 99% & Contact Cleaner',
      specs: 'Cepat Meruap · Tanpa Residu · Selamat ESD',
      usageSummary: 'Membersihkan kerak kakisan USB-C/Lightning, habuk kipas, dan potensiometer.',
    },
    part_esd_brush_swab: {
      name: 'Berus ESD Anti-Statik & Kapas Bebas Habuk',
      specs: 'Set 2 Berus ESD + 50 Kapas · Selamat Statik',
      usageSummary: 'Menggosok dan menyapu habuk PCB, port pengecasan, dan sisa pes termal kering.',
    },
    part_solder_flux: {
      name: 'Timah Pateri 0.8mm + Fluks Rosin No-Clean',
      specs: 'Sn63/Pb37 Eutektik · Takat Lebur 183°C',
      usageSummary: 'Memateri semula kaki IC audio retak (cold solder joint) dengan hasil berkilat.',
    },
    part_solder_wick: {
      name: 'Dawai Serap Timah (Solder Wick 2.5mm) + Span Kuprum',
      specs: 'Anyaman Kuprum Berfluks 1.5m · Pembersih Mata Solder',
      usageSummary: 'Menyedut timah lama ketika menanggalkan kaki komponen & membersihkan mata besi pateri.',
    },
    part_charging_port: {
      name: 'Modul Port Charger (USB-C / Micro-USB / Lightning)',
      specs: 'Sub-Board & Pin Kuprum VBUS 5V/9V · Laluan Data CC',
      usageSummary: 'Menggantikan soket pengecasan telefon yang patah, longgar, atau terbakar.',
    },
    part_lcd_screen: {
      name: 'Panel Skrin LCD / OLED & Digitizer Touch',
      specs: 'Full Assembly + Kaca Pelindung & Kabel Flex B2B',
      usageSummary: 'Menggantikan skrin telefon yang retak, gelap, bergaris, atau sentuhan mati.',
    },
    part_power_flex: {
      name: 'Flex Suis Butang On/Off (Power Key Tactile)',
      specs: 'Suis Mikro Kubah Logam + Pita Kuprum FPC',
      usageSummary: 'Menggantikan butang kuasa telefon yang tenggelam, teroksida, atau sangkut bootloop.',
    },
    part_pmic_ic: {
      name: 'Cip PMIC & Kapasitor Penapis SMD VCC_MAIN',
      specs: 'IC Pengurusan Kuasa BGA/QFN + Kit Kapasitor 0402',
      usageSummary: 'Menggantikan cip PMIC dan kapasitor SMD yang menyebabkan litar pintas papan induk.',
    },
  },
  en: {
    part_elco_cap: {
      name: 'Low-ESR Electrolytic Cap 2200µF 16V',
      specs: '105°C · Radial · +12V / +5V Output Rail',
      usageSummary: 'Replaces bulged or high-ESR secondary filter capacitors in PC PSUs.',
    },
    part_hv_cap: {
      name: 'Primary Bulk Capacitor 400V 470µF',
      specs: 'Snap-In · 310V DC Bus · 105°C',
      usageSummary: 'High-voltage primary filter capacitor stock for SMPS power supplies.',
    },
    part_glass_fuse: {
      name: 'Glass Cartridge Fuse T5A 250V AC (Slow-Blow)',
      specs: '5×20mm · Clear Glass · Primary Surge Guard',
      usageSummary: 'Replaces blown 500W PSU primary input fuses after current surges.',
    },
    part_resistor_ceramic: {
      name: '5W Ceramic Cement Resistor (2.2kΩ / 0.22Ω)',
      specs: 'Wirewound ±5% · High Thermal Rating',
      usageSummary: 'HV bleeder discharge resistor & power amplifier current-sense resistor.',
    },
    part_resistor_smd: {
      name: 'SMD 0603 & 1/4W Metal-Film Resistor Kit',
      specs: '10Ω – 100kΩ · ±1% Tolerance (20 pcs Strip)',
      usageSummary: 'Replaces bias resistors, I2C pull-ups, and VBUS sensing resistors.',
    },
    part_lipo_battery: {
      name: 'Android Li-Po Battery 3.85V 4500mAh',
      specs: '17.3Wh · B2B FPC Connector & BMS IC',
      usageSummary: 'Replaces deep-discharged (< 2.5V) Android smartphone Li-Po cells.',
    },
    part_4g_battery: {
      name: '4G LTE Li-Ion Battery 3.8V 4000mAh',
      specs: '15.2Wh · BMS Pouch & FPC Connector',
      usageSummary: 'Replaces over-discharged (2.18V) 4G LTE smartphone batteries caused by Micro-USB leaks.',
    },
    part_ios_battery: {
      name: 'iPhone L-Shape Li-Ion Battery 3.87V 4422mAh',
      specs: '17.1Wh · L-Shape Cell & Stretch-Release Tabs',
      usageSummary: 'Replaces degraded L-shaped iPhone Pro cells showing Service (< 3.0V).',
    },
    part_led_strip: {
      name: '3V SMD LED Backlight Bar (6-LED Strip)',
      specs: 'Aluminum Core PCB · 18V Series · Diffuser Lenses',
      usageSummary: 'Replaces open-circuit monitor LED backlight strips.',
    },
    part_thermal_paste: {
      name: 'Thermal Compound Syringe 4g (8.5 W/m·K)',
      specs: 'Non-Conductive · High Viscosity · CPU/GPU',
      usageSummary: 'Applied to laptop CPU/GPU silicon die after cleaning dried paste.',
    },
    part_ipa_cleaner: {
      name: '99% Isopropyl Alcohol & Contact Cleaner',
      specs: 'Fast Evaporating · Zero Residue · ESD Safe',
      usageSummary: 'Cleans USB-C/Lightning port corrosion, blower dust, and oxidized pots.',
    },
    part_esd_brush_swab: {
      name: 'Anti-Static ESD Brush & Lint-Free Swab Kit',
      specs: '2 ESD Brushes + 50 Swabs · Zero Static',
      usageSummary: 'Scrubs away PCB oxidation, charging port lint, and dried thermal paste residue.',
    },
    part_solder_flux: {
      name: '0.8mm Solder Wire + No-Clean Rosin Flux',
      specs: 'Sn63/Pb37 Eutectic · 183°C Melting Point',
      usageSummary: 'Reflows cracked cold solder joints on audio ICs and connectors cleanly.',
    },
    part_solder_wick: {
      name: '2.5mm Desoldering Wick + Brass Tip Cleaner',
      specs: '1.5m Fluxed Copper Braid · Tip Sponge',
      usageSummary: 'Absorbs molten solder when removing leads and keeps soldering iron tips clean.',
    },
    part_charging_port: {
      name: 'Charging Port Module (USB-C / Micro-USB / Lightning)',
      specs: 'VBUS 5V/9V Copper Pins · CC Data Sub-Board',
      usageSummary: 'Replaces loose, snapped, or burnt smartphone charging ports.',
    },
    part_lcd_screen: {
      name: 'LCD / OLED Screen & Touch Digitizer Panel',
      specs: 'Full Display Assembly · Tempered Glass & B2B Flex',
      usageSummary: 'Replaces cracked, blacked-out, or unresponsive smartphone screens.',
    },
    part_power_flex: {
      name: 'On/Off Power Button Tactile Flex',
      specs: 'Micro Metal Dome Switch + Copper FPC Ribbon',
      usageSummary: 'Replaces stuck, oxidized, or shorted side power buttons.',
    },
    part_pmic_ic: {
      name: 'PMIC Power IC & VCC_MAIN SMD Capacitor Kit',
      specs: 'BGA/QFN Power Management IC + 0402 Decoupling Caps',
      usageSummary: 'Replaces shorted PMIC chips and filter caps causing mainboard heat/shorts.',
    },
  },
};

export function getLocalizedSparePart(
  item: SparePartCatalogItem,
  lang: AppLanguage,
): SparePartCatalogItem {
  if (lang === 'id') return item;
  const ov = SPARE_PART_TRANSLATIONS[lang]?.[item.id];
  if (!ov) return item;
  return {
    ...item,
    name: ov.name,
    specs: ov.specs,
    usageSummary: ov.usageSummary,
  };
}
