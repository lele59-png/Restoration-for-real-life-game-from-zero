import {
  AppLanguage,
  DeviceCase,
  DeviceId,
  JumperGaugeId,
  PartSpec,
  PhoneFaultType,
  RepairStep,
  SparePartId,
} from '../types/repair';

export const PHONE_FAULT_TYPES: PhoneFaultType[] = [
  'swollen_battery',
  'charging_port',
  'lcd_broken',
  'power_button',
  'mainboard_short',
  'broken_trace',
];

export function getRequiredJumperGauge(deviceId: DeviceId): JumperGaugeId {
  if (deviceId === 'smartphone_ios') return '0.01mm';
  if (deviceId === 'smartphone_4g') return '0.02mm';
  return '0.10mm';
}

export function getTraceLineLabel(deviceId: DeviceId, lang: AppLanguage): string {
  if (deviceId === 'smartphone_ios') {
    return lang === 'en'
      ? '0.01mm · MIPI Data Line'
      : lang === 'id'
        ? '0.01mm · Jalur Data MIPI'
        : '0.01mm · Laluan Data MIPI';
  }
  if (deviceId === 'smartphone_4g') {
    return lang === 'en'
      ? '0.02mm · Display / VBUS Signal'
      : lang === 'id'
        ? '0.02mm · Jalur Sinyal VBUS'
        : '0.02mm · Laluan Isyarat VBUS';
  }
  return lang === 'en'
    ? '0.10mm · VCC_MAIN Power Rail'
    : lang === 'id'
      ? '0.10mm · Jalur Daya VCC_MAIN'
      : '0.10mm · Laluan Kuasa VCC_MAIN';
}

export interface PhoneFaultMeta {
  id: PhoneFaultType;
  recommendedPartId: SparePartId | 'battery_by_device';
  rewardDelta: number;
  label: Record<AppLanguage, string>;
  shortTag: Record<AppLanguage, string>;
}

export const PHONE_FAULT_META: Record<PhoneFaultType, PhoneFaultMeta> = {
  swollen_battery: {
    id: 'swollen_battery',
    recommendedPartId: 'battery_by_device',
    rewardDelta: 10,
    label: {
      ms: 'Bateri Kembung & Rosak',
      id: 'Baterai Kembung & Rusak',
      en: 'Swollen & Dead Battery',
    },
    shortTag: {
      ms: 'Bateri Kembung',
      id: 'Baterai Kembung',
      en: 'Swollen Batt',
    },
  },
  charging_port: {
    id: 'charging_port',
    recommendedPartId: 'part_charging_port',
    rewardDelta: 5,
    label: {
      ms: 'Charging Port Rosak / Longgar',
      id: 'Port Charger Rusak / Longgar',
      en: 'Damaged Charging Port',
    },
    shortTag: {
      ms: 'Port Cas Rosak',
      id: 'Port Cas Rusak',
      en: 'Charging Port',
    },
  },
  lcd_broken: {
    id: 'lcd_broken',
    recommendedPartId: 'part_lcd_screen',
    rewardDelta: 35,
    label: {
      ms: 'Skrin LCD / OLED Pecah',
      id: 'Layar LCD / OLED Pecah',
      en: 'Cracked LCD / Display',
    },
    shortTag: {
      ms: 'LCD Pecah',
      id: 'LCD Pecah',
      en: 'Broken LCD',
    },
  },
  power_button: {
    id: 'power_button',
    recommendedPartId: 'part_power_flex',
    rewardDelta: 0,
    label: {
      ms: 'Button On/Off Rosak / Sangkut',
      id: 'Tombol On/Off Rusak / Macet',
      en: 'Faulty On/Off Power Button',
    },
    shortTag: {
      ms: 'Butang On/Off',
      id: 'Tombol On/Off',
      en: 'Power Button',
    },
  },
  mainboard_short: {
    id: 'mainboard_short',
    recommendedPartId: 'part_pmic_ic',
    rewardDelta: 45,
    label: {
      ms: 'Litar Pintas Mainboard / PMIC',
      id: 'Korslet Mainboard / IC PMIC',
      en: 'Mainboard / PMIC Short',
    },
    shortTag: {
      ms: 'Short Mainboard',
      id: 'Short Mainboard',
      en: 'Board Short',
    },
  },
  broken_trace: {
    id: 'broken_trace',
    recommendedPartId: 'part_jumper_wire',
    rewardDelta: 55,
    label: {
      ms: 'Litar Terputus / Pad Tercabut',
      id: 'Jalur Putus / Pad Terangkat',
      en: 'Broken Trace / Lifted Pad',
    },
    shortTag: {
      ms: 'Litar Terputus',
      id: 'Jalur Putus',
      en: 'Broken Trace',
    },
  },
};

export function pickRandomPhoneFault(): PhoneFaultType {
  return PHONE_FAULT_TYPES[Math.floor(Math.random() * PHONE_FAULT_TYPES.length)];
}

export function isPhoneDeviceId(deviceId: DeviceId): boolean {
  return (
    deviceId === 'smartphone_android' ||
    deviceId === 'smartphone_4g' ||
    deviceId === 'smartphone_ios'
  );
}

export function getPhoneFaultComplaint(
  lang: AppLanguage,
  fault: PhoneFaultType,
  modelName: string,
): string {
  const templates: Record<PhoneFaultType, Record<AppLanguage, string[]>> = {
    swollen_battery: {
      ms: [
        `Tolong cik, belakang ${modelName} saya tiba-tiba terangkat dan telefon cepat terpadam sendiri!`,
        `${modelName} ini rasa panas dan peratus bateri terus jatuh mendadak bila cabut pengecas.`,
      ],
      id: [
        `Tolong mas, bagian belakang ${modelName} saya agak terangkat dan HP cepat mati sendiri!`,
        `${modelName} ini terasa hangat dan baterainya langsung drop habis saat kabel dilepas.`,
      ],
      en: [
        `Please help, the back of my ${modelName} started lifting up and it shuts off quickly!`,
        `My ${modelName} gets warm and drops straight to zero right after unplugging.`,
      ],
    },
    charging_port: {
      ms: [
        `Bila cucuk kabel cas ke ${modelName} saya langsung tak masuk, rasa longgar saja lubang bawahnya.`,
        `${modelName} ini sempat berbau hangit sikit masa cas semalam, lepas tu terus tak boleh cas.`,
      ],
      id: [
        `Waktu dicolok kabel cas ke ${modelName} saya tidak masuk sama sekali, terasa longgar.`,
        `${modelName} ini sempat bau gosong sedikit semalam waktu dicas, sekarang tidak mau mengisi.`,
      ],
      en: [
        `My ${modelName} won’t charge when I plug in the cable — the bottom port feels loose.`,
        `There was a slight burnt smell while charging my ${modelName} last night, and now it won’t charge.`,
      ],
    },
    lcd_broken: {
      ms: [
        `Telefon ${modelName} saya terjatuh tadi, skrin terus retak dan nampak hitam bergaris!`,
        `Skrin ${modelName} pecah tak nampak apa-apa walaupun bunyi notifikasi masih keluar.`,
      ],
      id: [
        `HP ${modelName} saya jatuh tadi, layarnya langsung retak dan gelap bergaris!`,
        `Layar ${modelName} pecah tidak kelihatan gambar padahal masih bunyi kalau ada pesan masuk.`,
      ],
      en: [
        `I dropped my ${modelName} earlier — the screen cracked and only shows black lines now.`,
        `The display on this ${modelName} is dark and shattered, though I can still hear notifications.`,
      ],
    },
    power_button: {
      ms: [
        `Butang tepi ${modelName} saya sangkut keras, tekan macam mana pun telefon tak mahu hidup!`,
        `${modelName} ni tiba-tiba asyik hidup-padam sendiri berulang kali macam butangnya tersekat.`,
      ],
      id: [
        `Tombol samping ${modelName} saya macet keras, ditekan berkali-kali HP tidak mau nyala!`,
        `${modelName} ini sering nyala-mati sendiri terus-terusan seperti tombolnya kepencet.`,
      ],
      en: [
        `The side button on my ${modelName} is stuck and pressing it won’t wake the phone!`,
        `My ${modelName} keeps turning off and restarting on its own as if the button is jammed.`,
      ],
    },
    mainboard_short: {
      ms: [
        `${modelName} saya tiba-tiba mati terus masa guna, lepas tu terasa panas sangat bila dicucuk cas!`,
        `Telefon ${modelName} ni langsung senyap tak hidup, tapi bahagian atasnya cepat jadi panas bila dicas.`,
      ],
      id: [
        `${modelName} saya mati total mendadak waktu dipakai, dan bagian atasnya panas sekali saat dicolok!`,
        `${modelName} ini tidak mau menyala sama sekali, tapi bodi atasnya langsung panas kalau dicas.`,
      ],
      en: [
        `My ${modelName} suddenly died while I was using it, and the top gets very hot when plugged in!`,
        `This ${modelName} won’t turn on at all, and the upper half warms up fast on a charger.`,
      ],
    },
    broken_trace: {
      ms: [
        `Telefon ${modelName} saya terhempas kuat semalam — bila buka dalam, nampak litar tembaga putus dan padnya tercabut!`,
        `${modelName} ni pernah cuba diservis tempat lain, lepas tu pad laluan atas papan induk terus tercabut dan telefon tak hidup.`,
      ],
      id: [
        `HP ${modelName} saya jatuh keras kemarin — pas dicek jalurnya ada yang putus dan pad tembaganya terangkat!`,
        `${modelName} ini bekas bongkaran dan pad jalurnya tercabut di mainboard, sekarang mati tidak ada koneksi.`,
      ],
      en: [
        `My ${modelName} took a hard drop yesterday — a copper trace tore loose and lifted a pad on the logic board!`,
        `Someone pried roughly inside this ${modelName} and ripped a pad off the board, breaking the main line.`,
      ],
    },
  };

  const list = templates[fault][lang] ?? templates[fault].ms;
  return list[Math.floor(Math.random() * list.length)];
}

interface PlatformIds {
  coverId: string;
  coverLabel: Record<AppLanguage, string>;
  screwId: string;
  screwLabel: Record<AppLanguage, string>;
  shieldId?: string;
  batteryId: string;
  portId: string;
  lcdId: string;
  powerBtnId: string;
  mainboardId: string;
}

const PLATFORM_MAP: Record<'smartphone_android' | 'smartphone_4g' | 'smartphone_ios', PlatformIds> = {
  smartphone_android: {
    coverId: 'sm_backcover',
    coverLabel: { ms: 'Panel Kaca Belakang', id: 'Panel Kaca Belakang', en: 'Rear Glass Cover' },
    screwId: 'sm_screws',
    screwLabel: { ms: '6 Sekrup Midframe', id: '6 Sekrup Midframe', en: '6 Midframe Screws' },
    batteryId: 'sm_battery',
    portId: 'sm_usbc_board',
    lcdId: 'sm_lcd',
    powerBtnId: 'sm_power_btn',
    mainboardId: 'sm_mainboard',
  },
  smartphone_4g: {
    coverId: 's4g_backcover',
    coverLabel: { ms: 'Backcover Polikarbonat', id: 'Backcover Polikarbonat', en: 'Polycarbonate Backcover' },
    screwId: 's4g_screws',
    screwLabel: { ms: '8 Sekrup Midframe', id: '8 Sekrup Midframe', en: '8 Midframe Screws' },
    batteryId: 's4g_battery',
    portId: 's4g_usb_board',
    lcdId: 's4g_lcd',
    powerBtnId: 's4g_power_btn',
    mainboardId: 's4g_mainboard',
  },
  smartphone_ios: {
    coverId: 'ios_display',
    coverLabel: { ms: 'Modul Skrin Depan', id: 'Modul Layar Depan', en: 'Front Display Module' },
    screwId: 'ios_screws',
    screwLabel: { ms: '2 Sekrup Pentalobe', id: '2 Sekrup Pentalobe', en: '2 Pentalobe Screws' },
    shieldId: 'ios_shield',
    batteryId: 'ios_battery',
    portId: 'ios_charge_flex',
    lcdId: 'ios_display',
    powerBtnId: 'ios_power_btn',
    mainboardId: 'ios_mainboard',
  },
};

const T = (lang: AppLanguage, ms: string, id: string, en: string) =>
  lang === 'en' ? en : lang === 'id' ? id : ms;

export function applyPhoneFaultCaseOverlay(
  baseCase: DeviceCase,
  phoneFault: PhoneFaultType | undefined,
  lang: AppLanguage,
  phoneModelName?: string,
): DeviceCase {
  if (!phoneFault || !isPhoneDeviceId(baseCase.id)) {
    return baseCase;
  }

  const pIds = PLATFORM_MAP[baseCase.id as 'smartphone_android' | 'smartphone_4g' | 'smartphone_ios'];
  const faultMeta = PHONE_FAULT_META[phoneFault];
  const displayTitle = phoneModelName ? `${phoneModelName} — ${faultMeta.shortTag[lang]}` : `${baseCase.name} — ${faultMeta.shortTag[lang]}`;

  // Build teardown steps according to platform architecture
  const teardownSteps: RepairStep[] = [];
  if (baseCase.id === 'smartphone_ios') {
    teardownSteps.push(
      {
        id: 'pf_step_esd',
        title: T(lang, 'Pasang Gelang Anti-Statis ESD', 'Pasang Gelang Anti-Statis ESD', 'Attach ESD Wrist Strap'),
        actionKind: 'safety_esd',
        requiredTool: 'safety',
        targetPartIds: [pIds.mainboardId, pIds.coverId],
        instruction: T(
          lang,
          'Pilih Safety K3 (3) lalu klik bodi iPhone untuk membumikan cas elektrostatik sebelum membongkar.',
          'Pilih Safety K3 (3) lalu klik bodi iPhone untuk proteksi ESD sebelum membuka layar.',
          'Select Safety ESD (3) and click the iPhone chassis to ground static electricity before disassembly.',
        ),
        realLifeTip: T(
          lang,
          'Chip Apple Silicon sangat sensitif terhadap nyahcas ESD walau kecil.',
          'Komponen Apple Silicon sangat sensitif terhadap lonjakan ESD.',
          'Apple Silicon & Face ID flexes are extremely sensitive to ESD discharge.',
        ),
      },
      {
        id: 'pf_step_unscrew',
        title: T(lang, 'Buka 2 Skrup Pentalobe (P2)', 'Lepas 2 Sekrup Pentalobe (P2)', 'Remove 2 Pentalobe Screws (P2)'),
        actionKind: 'unscrew',
        requiredTool: 'screwdriver',
        targetPartIds: [pIds.screwId],
        instruction: T(
          lang,
          'Pilih Pemutar Skru (2) dan klik kedua-dua skrup Pentalobe di bahagian bawah.',
          'Pilih Obeng Presisi (2) dan klik kedua sekrup Pentalobe di bawah.',
          'Select Precision Driver (2) and remove both bottom Pentalobe screws.',
        ),
        realLifeTip: T(
          lang,
          'Guna mata Pentalobe 0.8mm khas agar kepala skrup tidak haus.',
          'Pakai mata obeng Pentalobe 0.8mm agar kepala sekrup tidak aus.',
          'Use a 0.8mm P2 driver so titanium screw heads never strip.',
        ),
      },
      {
        id: 'pf_step_cover',
        title: T(lang, 'Buka Skrin Depan iPhone', 'Buka Layar Depan iPhone', 'Lift Front iPhone Display'),
        actionKind: 'remove_cover',
        requiredTool: 'inspect',
        targetPartIds: [pIds.coverId],
        instruction: T(
          lang,
          'Pilih Spudger / Inspeksi (1) lalu klik modul skrin hadapan untuk mengangkatnya perlahan.',
          'Pilih Spudger / Inspeksi (1) lalu klik modul layar depan untuk membukanya ke samping.',
          'Select Inspect/Spudger (1) and click the front display to open it sideways like a book.',
        ),
        realLifeTip: T(
          lang,
          'Panaskan bingkai skrin ±70°C agar segel kalis air lembut sebelum dibuka.',
          'Panaskan tepi layar ±70°C agar lem pelindung melunak.',
          'Warm display edges to ~70°C to soften waterproof adhesive first.',
        ),
      },
      {
        id: 'pf_step_shield',
        title: T(lang, 'Tanggalkan Pelat Pelindung EMI', 'Lepas Pelat Pelindung EMI', 'Remove EMI Connector Shield'),
        actionKind: 'remove_cover',
        requiredTool: 'inspect',
        targetPartIds: [pIds.shieldId!],
        instruction: T(
          lang,
          'Pilih Inspeksi (1) dan klik pelat logam pelindung EMI untuk mendedahkan soket bateri.',
          'Pilih Inspeksi (1) dan klik pelat baja EMI di atas soket B2B.',
          'Select Inspect (1) and click the stainless EMI cowling plate over the battery connector.',
        ),
        realLifeTip: T(
          lang,
          'Susun skrup pelat EMI mengikut panjang supaya tidak merosakkan lapisan PCB.',
          'Susun sekrup pelat EMI sesuai panjangnya agar tidak merusak PCB.',
          'Keep Tri-Point shield screws organized by length to prevent long-screw damage.',
        ),
      },
    );
  } else {
    teardownSteps.push(
      {
        id: 'pf_step_esd',
        title: T(lang, 'Pasang Gelang Anti-Statis ESD', 'Pasang Gelang Anti-Statis ESD', 'Attach ESD Wrist Strap'),
        actionKind: 'safety_esd',
        requiredTool: 'safety',
        targetPartIds: [pIds.mainboardId, pIds.coverId],
        instruction: T(
          lang,
          'Pilih Safety K3 (3) lalu klik bodi telefon untuk mengaktifkan pembumian ESD.',
          'Pilih Safety K3 (3) lalu klik bodi HP untuk mengaktifkan proteksi ESD.',
          'Select Safety ESD (3) and click the phone body to ground yourself against static.',
        ),
        realLifeTip: T(
          lang,
          'Keluarkan tray kad SIM sebelum membongkar rangka telefon.',
          'Lepas tray kartu SIM sebelum membongkar casing belakang.',
          'Always eject the SIM tray before opening the rear housing.',
        ),
      },
      {
        id: 'pf_step_cover',
        title: T(lang, `Buka ${pIds.coverLabel.ms}`, `Lepas ${pIds.coverLabel.id}`, `Remove ${pIds.coverLabel.en}`),
        actionKind: 'remove_cover',
        requiredTool: 'inspect',
        targetPartIds: [pIds.coverId],
        instruction: T(
          lang,
          `Pilih Spudger / Inspeksi (1) lalu klik ${pIds.coverLabel.ms} untuk membuka penutup belakang.`,
          `Pilih Spudger / Inspeksi (1) lalu klik ${pIds.coverLabel.id} untuk membuka casing belakang.`,
          `Select Inspect/Spudger (1) and click the ${pIds.coverLabel.en} to open the rear shell.`,
        ),
        realLifeTip: T(
          lang,
          'Gunakan spudger plastik nipis di tepi bingkai agar kabel fleksibel tidak terkoyak.',
          'Gunakan plastik pembuka tipis di pinggir bodi agar fleksibel aman.',
          'Use a plastic opening pick around the perimeter to avoid tearing internal flex cables.',
        ),
      },
      {
        id: 'pf_step_unscrew',
        title: T(lang, `Buka ${pIds.screwLabel.ms}`, `Buka ${pIds.screwLabel.id}`, `Unscrew ${pIds.screwLabel.en}`),
        actionKind: 'unscrew',
        requiredTool: 'screwdriver',
        targetPartIds: [pIds.screwId],
        instruction: T(
          lang,
          `Pilih Pemutar Skru (2) dan klik kawasan ${pIds.screwLabel.ms} untuk membuka semua skru midframe.`,
          `Pilih Obeng Presisi (2) dan klik area ${pIds.screwLabel.id} untuk melepas sekrup rangka.`,
          `Select Precision Driver (2) and click the ${pIds.screwLabel.en} to unfasten the midframe.`,
        ),
        realLifeTip: T(
          lang,
          'Letakkan semua skru di atas matras magnetik mengikut susunan asal.',
          'Susun sekrup di matras magnetik sesuai posisi aslinya.',
          'Organize midframe screws on a magnetic mat in their original pattern.',
        ),
      },
    );
  }

  const disconnectStep: RepairStep = {
    id: 'pf_step_disconnect',
    title: T(lang, 'Putuskan Soket FPC Bateri (Wajib K3!)', 'Putus Konektor FPC Baterai (Wajib K3!)', 'Disconnect Battery FPC (Mandatory!)'),
    actionKind: 'disconnect_battery',
    requiredTool: 'safety',
    targetPartIds: [pIds.batteryId],
    instruction: T(
      lang,
      'Pilih Safety K3 (3) dan klik Baterai untuk memutuskan penyambung FPC sebelum menyentuh komponen lain.',
      'Pilih Safety K3 (3) dan klik Baterai untuk memutus konektor FPC sebelum menyentuh papan lain.',
      'Select Safety K3 (3) and click the Battery to unplug its FPC connector before touching other rails.',
    ),
    realLifeTip: T(
      lang,
      'Bateri wajib diputuskan paling awal supaya tiada litar pintas ke IC paparan atau PMIC.',
      'Baterai harus diputus pertama kali sebelum menyentuh konektor LCD atau tombol.',
      'Battery FPC is always first off, last on!',
    ),
  };

  // Build reassembly steps according to platform
  const reassemblySteps: RepairStep[] = [
    {
      id: 'pf_step_reconnect',
      title: T(lang, 'Sambungkan Semula Soket Bateri FPC', 'Pasang Kembali Konektor Baterai FPC', 'Reconnect Battery FPC'),
      actionKind: 'reconnect_battery',
      requiredTool: 'inspect',
      targetPartIds: [pIds.batteryId],
      instruction: T(
        lang,
        'Pilih Spudger / Inspeksi (1) dan klik Baterai untuk memasang semula soket FPC ke logic board.',
        'Pilih Spudger / Inspeksi (1) dan klik Baterai untuk menekan soket FPC kembali ke mesin.',
        'Select Inspect (1) and click the Battery to snap its FPC connector back onto the logic board.',
      ),
      realLifeTip: T(
        lang,
        'Pastikan soket B2B sejajar sebelum ditekan lembut sehingga klik.',
        'Pastikan konektor sejajar rata sebelum ditekan lembut.',
        'Align B2B pins evenly before pressing down gently.',
      ),
    },
  ];

  if (baseCase.id === 'smartphone_ios') {
    reassemblySteps.push(
      {
        id: 'pf_step_reinstall_shield',
        title: T(lang, 'Pasang Semula Pelat EMI', 'Pasang Kembali Pelat EMI', 'Reinstall EMI Shield'),
        actionKind: 'reinstall_cover',
        requiredTool: 'inspect',
        targetPartIds: [pIds.shieldId!],
        instruction: T(
          lang,
          'Pilih Inspeksi (1) dan klik Pelat Pelindung EMI untuk menutup soket FPC.',
          'Pilih Inspeksi (1) dan klik Pelat EMI untuk mengunci konektor B2B.',
          'Select Inspect (1) and click the EMI shield plate to secure the B2B connectors.',
        ),
        realLifeTip: T(lang, 'Kunci pelat EMI agar soket tidak tercabut bila terjatuh.', 'Pelat EMI menjaga soket tetap rapat saat benturan.', 'Prevents connectors from popping loose if dropped.'),
      },
      {
        id: 'pf_step_apply_glue',
        title: T(lang, 'Sapu Gam Pengedap Skrin Kalis Air', 'Pasang Lem Segel Layar Tahan Air', 'Apply Waterproof Display Glue'),
        actionKind: 'apply_glue',
        requiredTool: 'thermal',
        targetPartIds: [pIds.coverId, pIds.mainboardId],
        instruction: T(
          lang,
          'Pilih Alat Cecair/Gam (6) dan klik bingkai atau Modul Skrin untuk menyapu gam pengedap keliling sebelum menutup skrin.',
          'Pilih Alat Cairan/Lem (6) dan klik rangka atau Modul Layar untuk mengoles lem segel keliling sebelum menutup layar.',
          'Select Liquid / Glue Tool (6) and click the frame or Display Module to apply perimeter waterproof adhesive before sealing.',
        ),
        realLifeTip: T(
          lang,
          'Pastikan jalur gam kemas di bibir rangka tanpa terkena kamera hadapan atau Face ID.',
          'Pastikan jalur lem rapi di bibir rangka agar tidak mengenai sensor Face ID.',
          'Keep the adhesive bead neatly along the outer frame lip clear of Face ID optics.',
        ),
      },
      {
        id: 'pf_step_reinstall_cover',
        title: T(lang, 'Tutup & Rapatkan Modul Skrin Depan', 'Tutup & Rapatkan Modul Layar Depan', 'Close & Seal Front Display'),
        actionKind: 'reinstall_cover',
        requiredTool: 'inspect',
        targetPartIds: [pIds.coverId],
        instruction: T(
          lang,
          'Pilih Inspeksi (1) dan klik Modul Skrin untuk menekan & merapatkan skrin ke rangka bergam.',
          'Pilih Inspeksi (1) dan klik Modul Layar untuk menekan rata layar ke rangka berlem.',
          'Select Inspect (1) and click the Display Module to press and seal it flush onto the glued frame.',
        ),
        realLifeTip: T(lang, 'Pastikan klip atas masuk dahulu tanpa menjepit fleksibel.', 'Masukkan klip atas dulu secara perlahan.', 'Seat the top clips first without pinching flex cables.'),
      },
      {
        id: 'pf_step_fasten',
        title: T(lang, 'Ketatkan 2 Skrup Pentalobe (P2)', 'Kencangkan 2 Sekrup Pentalobe (P2)', 'Fasten 2 Pentalobe Screws'),
        actionKind: 'fasten_screws',
        requiredTool: 'screwdriver',
        targetPartIds: [pIds.screwId],
        instruction: T(
          lang,
          'Pilih Pemutar Skru (2) dan klik kedua-dua skrup Pentalobe di bahagian bawah.',
          'Pilih Obeng Presisi (2) dan klik sekrup Pentalobe bawah.',
          'Select Precision Driver (2) and fasten both bottom Pentalobe screws.',
        ),
        realLifeTip: T(lang, 'Jangan pusing terlalu kuat agar skrup kecil tidak haus.', 'Putar dengan torsi halus.', 'Snug gently without over-torquing.'),
      },
    );
  } else {
    reassemblySteps.push(
      {
        id: 'pf_step_fasten',
        title: T(lang, `Ketatkan ${pIds.screwLabel.ms}`, `Kencangkan ${pIds.screwLabel.id}`, `Fasten ${pIds.screwLabel.en}`),
        actionKind: 'fasten_screws',
        requiredTool: 'screwdriver',
        targetPartIds: [pIds.screwId],
        instruction: T(
          lang,
          `Pilih Pemutar Skru (2) dan klik kawasan ${pIds.screwLabel.ms} untuk mengikat midframe.`,
          `Pilih Obeng Presisi (2) dan klik area ${pIds.screwLabel.id} untuk mengencangkan rangka.`,
          `Select Precision Driver (2) and click the ${pIds.screwLabel.en} to lock down the midframe.`,
        ),
        realLifeTip: T(lang, 'Periksa kabel antena tidak tersepit sebelum mengetatkan skru.', 'Cek kabel koaksial agar tidak terjepit.', 'Verify antenna cables sit in their channels before tightening.'),
      },
      {
        id: 'pf_step_apply_glue',
        title: T(lang, 'Pasang Gam Bingkai (B-7000) Keliling', 'Pasang Lem Bingkai (B-7000) Keliling', 'Apply Perimeter Frame Glue (B-7000)'),
        actionKind: 'apply_glue',
        requiredTool: 'thermal',
        targetPartIds: [pIds.coverId, pIds.mainboardId],
        instruction: T(
          lang,
          'Pilih Alat Cecair/Gam (6) dan klik casis atau penutup belakang untuk menyapu jalur gam B-7000 di sekeliling bibir bingkai sebelum memasang penutup.',
          'Pilih Alat Cairan/Lem (6) dan klik sasis atau penutup belakang untuk mengoles jalur lem B-7000 di bibir frame sebelum memasang casing.',
          'Select Liquid / Glue Tool (6) and click the chassis or rear cover to apply a clean B-7000 bead along the frame lip before closing.',
        ),
        realLifeTip: T(
          lang,
          'Sapu gam B-7000 secara rata di sekeliling bibir luar bingkai supaya penutup melekat kukuh tanpa masuk ke bahagian kamera.',
          'Oleskan lem B-7000 tipis merata di bibir frame agar casing menempel rapat dan tidak meluber ke modul kamera.',
          'Run a neat B-7000 bead along the outer midframe lip so the cover bonds flush without spilling onto camera lenses.',
        ),
      },
      {
        id: 'pf_step_reinstall_cover',
        title: T(lang, `Pasang & Rapatkan ${pIds.coverLabel.ms}`, `Pasang & Rapatkan ${pIds.coverLabel.id}`, `Seat & Seal ${pIds.coverLabel.en}`),
        actionKind: 'reinstall_cover',
        requiredTool: 'inspect',
        targetPartIds: [pIds.coverId],
        instruction: T(
          lang,
          `Pilih Inspeksi (1) dan klik ${pIds.coverLabel.ms} untuk menekan rata & merapatkan bodi telefon di atas gam bingkai.`,
          `Pilih Inspeksi (1) dan klik ${pIds.coverLabel.id} untuk menekan rata & merapatkan bodi HP di atas lem frame.`,
          `Select Inspect (1) and click the ${pIds.coverLabel.en} to press and seal the housing flush over the adhesive.`,
        ),
        realLifeTip: T(lang, 'Tekan perlahan keempat-empat bucu supaya gam melekat rata tanpa celah.', 'Tekan merata keempat sudut agar lem B-7000 menempel rapat.', 'Press all four corners evenly so the frame adhesive seals flush.'),
      },
    );
  }

  const powerTestStep: RepairStep = {
    id: 'pf_step_powertest',
    title: T(lang, 'Uji Nyala & Pengesahan Akhir', 'Uji Nyala & Verifikasi Akhir', 'Power Test & Verification'),
    actionKind: 'power_test',
    requiredTool: 'inspect',
    targetPartIds: [pIds.mainboardId],
    instruction: T(
      lang,
      'Tekan butang "Uji Nyala" di penjuru kanan bawah untuk menguji telefon selepas dibaiki.',
      'Tekan tombol "Uji Nyala" di pojok kanan bawah untuk memverifikasi hasil perbaikan.',
      'Click "Power Test" in the bottom-right dock to verify full recovery.',
    ),
    realLifeTip: T(lang, 'Pastikan pengecasan, paparan skrin, butang power, dan suhu papan induk normal.', 'Cek fungsi cas, layar, tombol power, dan suhu mesin normal.', 'Verify charging current, display output, power key, and board thermals.'),
  };

  // Fault-specific parts overrides & middle diagnostic + cleaning + replacement steps
  const clonedParts: Record<string, PartSpec> = {};
  for (const [k, v] of Object.entries(baseCase.parts)) {
    clonedParts[k] = { ...v, readings: { ...v.readings } };
  }

  let diagRepairSteps: RepairStep[] = [];
  let symptom = baseCase.realLifeSymptom;
  let rootCause = baseCase.rootCause;
  let powerResult = baseCase.powerTestResult;

  if (phoneFault === 'swollen_battery') {
    symptom = T(
      lang,
      'Bateri telefon menggelembung (kembung) sehingga penutup belakang terangkat, suhu sel panas, dan telefon terpadam sendiri.',
      'Baterai menggelembung (kembung) hingga mendorong penutup belakang, sel terasa panas, dan HP mati mendadak.',
      'Battery pouch cell has visibly swollen, lifting the rear cover, heating up, and shutting down under load.',
    );
    rootCause = T(
      lang,
      'Pengumpulan gas elektrolit di dalam sel Li-Po/Li-Ion lama menyebabkan sel kembung (2.05V) dan berbahaya jika terus digunakan.',
      'Penumpukan gas elektrolit di dalam sel Li-Po/Li-Ion membuat baterai kembung (2.05V) dan rawan meledak jika tertusuk.',
      'Electrolyte gas buildup inside an aged Li-Po pouch caused severe swelling (2.05V) and high internal resistance.',
    );
    const oldBat = clonedParts[pIds.batteryId];
    if (oldBat) {
      clonedParts[pIds.batteryId] = {
        ...oldBat,
        faultSymptom: T(lang, 'Bateri kembung teruk (2.05V) — berisiko bocor gas & terbakar!', 'Baterai kembung parah (2.05V) — berisiko terbakar jika tertusuk!', 'Severely swollen cell (2.05V) — venting & fire hazard!'),
      };
    }
    diagRepairSteps = [
      {
        id: 'pf_swb_measure',
        title: T(lang, 'Ukur Voltan Baterai Kembung (DC V)', 'Ukur Tegangan Baterai Kembung (DC V)', 'Measure Swollen Battery (DC V)'),
        actionKind: 'measure_multimeter',
        requiredTool: 'multimeter',
        requiredMultimeterMode: 'dc_volts',
        targetPartIds: [pIds.batteryId],
        instruction: T(
          lang,
          'Pilih Multimeter (4), set ke DC Volts (V⎓), dan sentuh Baterai kembung untuk sahkan voltan jatuh.',
          'Pilih Multimeter (4), atur ke DC Volts (V⎓), dan sentuh Baterai kembung untuk mengecek tegangannya.',
          'Select Multimeter (4), set to DC Volts (V⎓), and probe the swollen battery.',
        ),
        realLifeTip: T(
          lang,
          'Jangan sesekali menekan atau menebuk bateri yang sedang kembung!',
          'Jangan pernah menekan atau menusuk baterai yang kembung!',
          'Never puncture or squeeze a swollen Li-Po pouch!',
        ),
      },
      {
        id: 'pf_swb_clean',
        title: T(lang, 'Cuci Sisa Gam & Asid Ruang Bateri (IPA)', 'Bersihkan Sisa Lem & Korosi Baterai (IPA)', 'Clean Battery Bay Adhesive (IPA)'),
        actionKind: 'clean_thermal',
        requiredTool: 'thermal',
        targetPartIds: [pIds.batteryId],
        instruction: T(
          lang,
          'Pilih Berus IPA (6) dan gerakkan berus pada ruang bateri untuk melarutkan gam lama & kesan asid.',
          'Pilih Kuas IPA (6) dan gerakkan kuas pada dudukan baterai untuk membersihkan sisa lem lama.',
          'Select IPA Brush (6) and scrub across the battery tray to dissolve old adhesive safely.',
        ),
        realLifeTip: T(
          lang,
          'Titisan IPA 99% melonggarkan pita pelekat bateri dengan selamat tanpa membengkokkan sel.',
          'Tetesan IPA 99% melunakkan lem baterai secara aman tanpa obeng tajam.',
          '99% IPA softens strong battery tape so cells lift without metal prying.',
        ),
      },
      {
        id: 'pf_swb_replace',
        title: T(lang, 'Ganti Bateri Baharu (Ambil dari Almari)', 'Ganti Baterai Baru (Ambil dari Lemari)', 'Install New Flat Battery'),
        actionKind: 'desolder_replace',
        requiredTool: 'solder',
        targetPartIds: [pIds.batteryId],
        instruction: T(
          lang,
          'Ambil bateri baharu daripada Almari Komponen (L1), pilih Solder & Fluks (5), dan pateri pad proteksi bateri baharu.',
          'Ambil baterai baru dari Lemari Komponen (L1), pilih Solder & Flux (5), lalu pasang & solder pad baterai baru.',
          'Pick a fresh battery from Cabinet (L1), select Solder (5), and solder the new battery protection tabs.',
        ),
        realLifeTip: T(
          lang,
          'Pastikan bateri baharu duduk rata tanpa bonggol supaya penutup belakang rapat sempurna.',
          'Pastikan baterai baru rata sempurna sebelum menutup casing.',
          'Verify the replacement cell sits completely flat so the back cover seals flush.',
        ),
      },
    ];
    powerResult = {
      title: T(lang, 'Bateri Baharu Rata & Telefon Menyala Sihat!', 'Baterai Baru Terpasang & HP Normal!', 'Flat Battery Installed & Phone Restored!'),
      metrics: [
        { label: T(lang, 'Keadaan Fizikal Sel', 'Kondisi Fisik Sel', 'Cell Condition'), before: T(lang, 'Kembung Berbahaya', 'Kembung Berbahaya', 'Swollen Hazard'), after: T(lang, 'Rata & Selamat', 'Rata & Aman', 'Flat & Safe') },
        { label: T(lang, 'Voltan Bateri', 'Tegangan Baterai', 'Battery Voltage'), before: '2.08 V (Drop)', after: '3.94 V (100%)' },
        { label: T(lang, 'Suhu Sel Beban', 'Suhu Beban', 'Load Temp'), before: '49.5 °C', after: '33.8 °C' },
      ],
      summary: T(lang, 'Sel kembung telah diganti dengan bateri baharu yang rata, sejuk, dan membekalkan kuasa stabil.', 'Baterai kembung berhasil diganti sel baru yang aman, rata, dan suplai daya normal.', 'Swollen pouch replaced safely; cell runs cool and delivers stable voltage.'),
    };
  } else if (phoneFault === 'charging_port') {
    symptom = T(
      lang,
      'Port pengecasan longgar, berbau hangit dan pin VBUS terbakar/teroksida sehingga kabel charger gagal masuk arus.',
      'Port cas longgar, bau gosong dan pin VBUS terbakar/korosi sehingga HP gagal mengecas sama sekali.',
      'Charging port socket is loose, burnt, and oxidized on VBUS pins, blocking all charger current.',
    );
    rootCause = T(
      lang,
      'Pin tembaga di dalam soket port pengecasan patah & hangus akibat kabel charger rosak serta lembapan air.',
      'Pin tembaga dalam port cas patah & gosong akibat kabel KW dan kelembapan.',
      'Internal charging socket pins burnt out and lifted from PCB pads due to moisture & poor cable contact.',
    );
    const oldPort = clonedParts[pIds.portId];
    if (oldPort) {
      clonedParts[pIds.portId] = {
        ...oldPort,
        faultSymptom: T(lang, 'Pin port pengecasan hangus & patah (VBUS 0.42V, suhu hotspot >80°C).', 'Pin port charger gosong & patah (VBUS 0.42V, hotspot >80°C).', 'Charred & bent charging port pins (VBUS 0.42V, >80°C hotspot).'),
        readings: {
          ...oldPort.readings,
          faulty: {
            dc_volts: { display: '0.42', unit: 'V', isBeep: false, status: 'fault', interpretation: T(lang, 'ROSAK — Pin VBUS port pengecasan terbakar/longgar!', 'RUSAK — Pin VBUS port charger gosong/putus!', 'FAULT — Burnt/loose VBUS pins on charging port!') },
            resistance: { display: '0.6', unit: 'Ω', isBeep: false, status: 'fault', interpretation: T(lang, 'Pin port pengecasan short akibat karbon hangus.', 'Pin port cas konslet karbon gosong.', 'Charred carbon bridging charging pins.') },
            continuity: { display: '0.6', unit: 'Ω', isBeep: true, status: 'fault', interpretation: T(lang, 'BEEP — Litar pintas separa pada soket charger!', 'BEEP — Korslet pada soket port cas!', 'BEEP — Partial short inside damaged charging port!') },
            capacitance: { display: '9.6', unit: 'µF', isBeep: false, status: 'normal', interpretation: T(lang, 'Kapasitor penapis board baik.', 'Kapasitor filter baik.', 'Board filter cap okay.') },
          },
        },
      };
    }
    diagRepairSteps = [
      {
        id: 'pf_chg_measure',
        title: T(lang, 'Ukur Voltan Port Pengecasan (DC V)', 'Ukur Tegangan Port Charger (DC V)', 'Measure Charging Port VBUS (DC V)'),
        actionKind: 'measure_multimeter',
        requiredTool: 'multimeter',
        requiredMultimeterMode: 'dc_volts',
        targetPartIds: [pIds.portId],
        instruction: T(
          lang,
          'Pilih Multimeter (4), set ke DC Volts (V⎓), dan sentuh Modul Port Pengecasan untuk mengesan voltan VBUS jatuh.',
          'Pilih Multimeter (4), atur ke DC Volts (V⎓), dan sentuh Sub-Board Port Cas untuk cek VBUS.',
          'Select Multimeter (4), set to DC Volts (V⎓), and probe the Charging Port module.',
        ),
        realLifeTip: T(lang, 'Pin VBUS yang sihat mesti membaca ~5.0V terus dari kabel pengecas.', 'Jalur VBUS sehat wajib membaca ~5.0V DC.', 'Healthy VBUS pads read ~5.0V DC with cable attached.'),
      },
      {
        id: 'pf_chg_clean',
        title: T(lang, 'Bersihkan Kesan Hangus & Oksidasi Port (IPA)', 'Bersihkan Kerak Gosong Port Charger (IPA)', 'Clean Burnt Residue on Port (IPA)'),
        actionKind: 'clean_thermal',
        requiredTool: 'thermal',
        targetPartIds: [pIds.portId],
        instruction: T(
          lang,
          'Pilih Berus IPA (6) dan gosok berulang kali pada Modul Port Pengecasan sehingga bersih sebelum memateri.',
          'Pilih Kuas IPA (6) dan sikat Modul Port Cas dengan gerakan bolak-balik hingga bersih.',
          'Select IPA Brush (6) and scrub across the Charging Port board before desoldering.',
        ),
        realLifeTip: T(lang, 'Bersihkan fluks karbon lama dahulu supaya timah baharu melekat sempurna.', 'Bersihkan residu gosong agar timah baru menempel kuat.', 'Clean carbonized flux first so fresh solder wets cleanly.'),
      },
      {
        id: 'pf_chg_replace',
        title: T(lang, 'Ganti & Pateri Port Pengecasan Baharu', 'Ganti & Solder Port Charger Baru', 'Desolder & Install New Charging Port'),
        actionKind: 'desolder_replace',
        requiredTool: 'solder',
        targetPartIds: [pIds.portId],
        instruction: T(
          lang,
          'Ambil Modul Port Pengecasan daripada Almari Komponen (L4), pilih Solder (5), dan pateri kaki port baharu.',
          'Ambil Modul Port Cas dari Lemari Komponen (L4), pilih Solder (5), dan solder kaki port baru.',
          'Pick a Charging Port Module from Cabinet (L4), select Solder (5), and solder every pin.',
        ),
        realLifeTip: T(lang, 'Panaskan pin sehingga 270–350°C secara stabil — elakkan >405°C agar pad PCB tidak tercabut.', 'Jaga suhu solder 270–350°C agar jalur tembaga PCB tidak mengelupas.', 'Maintain 270–350°C at each pin; overheating above 405°C lifts PCB pads.'),
      },
    ];
    powerResult = {
      title: T(lang, 'Port Pengecasan Baharu & Arus Fast Charge Pulih!', 'Port Charger Baru & Arus Cas Normal!', 'New Charging Port Soldered & Fast Charge Active!'),
      metrics: [
        { label: T(lang, 'Voltan VBUS Port', 'Tegangan VBUS Port', 'Port VBUS Rail'), before: '0.42 V (Hangus)', after: '5.06 V (Stabil)' },
        { label: T(lang, 'Arus Pengecasan', 'Arus Pengisian', 'Charging Current'), before: '0.00 A', after: '2.40 A (Normal)' },
        { label: T(lang, 'Suhu Port Cas', 'Suhu Port Cas', 'Port Thermal'), before: '82.4 °C', after: '31.2 °C' },
      ],
      summary: T(lang, 'Port pengecasan baharu dipateri kemas pada semua kaki pin tanpa litar pintas dan cas masuk penuh.', 'Port charger baru tersolder kuat di semua kaki pin dan pengisian daya kembali lancar.', 'Fresh charging port pins soldered cleanly; VBUS and fast charging restored.'),
    };
  } else if (phoneFault === 'lcd_broken') {
    symptom = T(
      lang,
      'Kaca hadapan skrin LCD/OLED retak teruk selepas jatuh — paparan gelap bergaris dan sentuhan digitizer tidak bertindak balas.',
      'Kaca layar LCD/OLED retak parah setelah jatuh — tampilan gelap bergaris dan layar sentuh mati total.',
      'Front LCD/OLED glass is cracked after a drop — screen shows dark artifacted lines and dead touch.',
    );
    rootCause = T(
      lang,
      'Lapisan piksel LCD/OLED serta kabel fleksibel paparan retak menyebabkan jalur katod backlight & data MIPI terputus.',
      'Panel kristal cair LCD/OLED dan jalur fleksibel tampilan retak sehingga lampu latar & sentuhan putus.',
      'Shattered display substrate and torn MIPI/backlight flex lines caused total screen blackout.',
    );
    const oldLcd = clonedParts[pIds.lcdId];
    if (oldLcd) {
      clonedParts[pIds.lcdId] = {
        ...oldLcd,
        faultSymptom: T(lang, 'Panel kaca LCD retak teruk & jalur backlight putus (OL).', 'Panel kaca LCD retak parah & jalur backlight putus (OL).', 'Cracked display panel & open backlight/MIPI rail (OL).'),
        readings: {
          ...oldLcd.readings,
          faulty: {
            dc_volts: { display: '0.00', unit: 'V', isBeep: false, status: 'fault', interpretation: T(lang, 'ROSAK — Tiada bekalan skrin kerana jalur fleksibel LCD koyak.', 'RUSAK — Tegangan layar 0V akibat fleksibel LCD putus.', 'FAULT — Zero display rail voltage from cracked flex.') },
            resistance: { display: 'OL', unit: 'Ω', isBeep: false, status: 'fault', interpretation: T(lang, 'Litar terbuka (OL) — jalur katod LCD pecah.', 'Sirkuit terbuka (OL) — jalur LCD putus.', 'Open circuit (OL) across damaged display flex.') },
            continuity: { display: 'OL', unit: 'Ω', isBeep: false, status: 'fault', interpretation: T(lang, 'Jalur paparan putus akibat skrin retak.', 'Jalur tampilan terputus akibat benturan.', 'Open trace on shattered screen assembly.') },
            capacitance: { display: '0.2', unit: 'µF', isBeep: false, status: 'fault', interpretation: T(lang, 'Kapasitor flex tidak bersambung.', 'Kapasitor flex terputus.', 'Flex rail disconnected.') },
          },
        },
      };
    }
    diagRepairSteps = [
      {
        id: 'pf_lcd_measure',
        title: T(lang, 'Uji Jalur Skrin LCD dengan Multimeter (Ω)', 'Ukur Jalur LCD dengan Multimeter (Ω)', 'Probe Broken LCD Rail (Ohms)'),
        actionKind: 'measure_multimeter',
        requiredTool: 'multimeter',
        requiredMultimeterMode: 'resistance',
        targetPartIds: [pIds.lcdId],
        instruction: T(
          lang,
          'Pilih Multimeter (4), tukar mode ke Rintangan (Ω), dan sentuh Panel Skrin LCD yang retak.',
          'Pilih Multimeter (4), ubah mode ke Resistansi (Ω), lalu sentuh Panel Layar LCD yang pecah.',
          'Select Multimeter (4), switch to Resistance (Ω), and probe the cracked LCD Screen panel.',
        ),
        realLifeTip: T(lang, 'Skrin yang retak menunjukkan bacaan OL pada jalur data MIPI atau litar lampu latar.', 'Layar pecah sering terbaca OL pada jalur backlight atau data MIPI.', 'Shattered LCD assemblies typically read OL across fractured flex rails.'),
      },
      {
        id: 'pf_lcd_clean',
        title: T(lang, 'Bersihkan Soket & Bingkai Skrin (IPA)', 'Bersihkan Soket & Bingkai Layar (IPA)', 'Clean Display Bezel & B2B Socket (IPA)'),
        actionKind: 'clean_thermal',
        requiredTool: 'thermal',
        targetPartIds: [pIds.lcdId],
        instruction: T(
          lang,
          'Pilih Berus IPA (6) dan sapu berus pada soket serta tepi bingkai skrin untuk buang serpihan kaca & gam lama.',
          'Pilih Kuas IPA (6) dan bersihkan soket serta bingkai layar dari sisa lem dan debu kaca.',
          'Select IPA Brush (6) and scrub the display frame/socket to remove old adhesive and dust.',
        ),
        realLifeTip: T(lang, 'Sebiji serpihan kaca kecil di bawah skrin baharu boleh memecahkan LCD baharu ketika ditekan!', 'Satu serpihan kaca tersisa bisa memecahkan LCD baru saat dipasang!', 'Even a tiny shard left in the bezel can crack the replacement screen!'),
      },
      {
        id: 'pf_lcd_replace',
        title: T(lang, 'Pasang Modul Skrin LCD Baharu', 'Pasang Modul Layar LCD Baru', 'Install New LCD Display Assembly'),
        actionKind: 'desolder_replace',
        requiredTool: 'solder',
        targetPartIds: [pIds.lcdId],
        instruction: T(
          lang,
          'Ambil Skrin LCD Baharu daripada Almari Komponen (L1), pilih Solder (5), dan pasangkan sambungan skrin baharu.',
          'Ambil Layar LCD Baru dari Lemari Komponen (L1), pilih Solder (5), dan pasang panel layar baru.',
          'Pick a Replacement LCD Screen from Cabinet (L1), select Solder (5), and mount/solder the new display.',
        ),
        realLifeTip: T(lang, 'Sambungkan flex skrin baharu dengan berhati-hati supaya pin penyambung B2B tidak bengkok.', 'Pastikan konektor FPC layar sejajar sebelum ditekan.', 'Seat the new display B2B flex squarely before powering up.'),
      },
    ];
    powerResult = {
      title: T(lang, 'Skrin Baharu Cerah Sempurna & Sentuhan Lancar!', 'Layar Baru Jernih & Sentuhan Normal!', 'New Display Bright & Touch Responsive!'),
      metrics: [
        { label: T(lang, 'Panel Skrin & Kaca', 'Panel Layar & Kaca', 'Display Glass'), before: T(lang, 'Retak & Gelap', 'Pecah & Gelap', 'Cracked & Dark'), after: T(lang, 'Cerah 100% Bebas Retak', 'Jernih 100%', 'Crystal Clear') },
        { label: T(lang, 'Jalur VIO & Backlight', 'Jalur VIO & Backlight', 'Display VIO'), before: '0.00 V (OL)', after: '1.80 V / LED OK' },
        { label: T(lang, 'Respons Digitizer', 'Respon Sentuh', 'Touch Digitizer'), before: T(lang, 'Mati', 'Mati', 'Unresponsive'), after: T(lang, 'Multi-Sentuh Lancar', 'Lancar', '10-Point Smooth') },
      ],
      summary: T(lang, 'Panel skrin retak telah diganti baharu — imej paparan tajam dan sentuhan berfungsi di setiap sudut.', 'Layar LCD pecah telah diganti baru — gambar jernih dan layar sentuh responsif.', 'Cracked display swapped out cleanly; full brightness and touch restored.'),
    };
  } else if (phoneFault === 'power_button') {
    symptom = T(
      lang,
      'Butang On/Off sisi telefon rosak, tenggelam atau tersekat — telefon gagal dihidupkan atau kerap restart sendiri (bootloop).',
      'Tombol On/Off samping rusak, mendem atau nyangkut — HP tidak mau hidup atau restart terus-menerus.',
      'Side On/Off power button is oxidized and stuck — phone refuses to wake or boot-loops endlessly.',
    );
    rootCause = T(
      lang,
      'Kubah suis logam di dalam Flex Butang Power teroksida hijau & sentiasa bersentuhan (short 0.2 Ω ke GND).',
      'Kubah logam sakelar pada Flex Tombol Power berkarat hijau & konslet terus (0.2 Ω ke GND).',
      'Internal tactile dome on the Power Button Flex corroded and shorted permanently (0.2 Ω to GND).',
    );
    const oldBtn = clonedParts[pIds.powerBtnId];
    if (oldBtn) {
      clonedParts[pIds.powerBtnId] = {
        ...oldBtn,
        faultSymptom: T(lang, 'Suis On/Off teroksida & sangkut (BEEP 0.2 Ω kekal ke ground).', 'Sakelar On/Off berkarat & macet (BEEP 0.2 Ω terus-terusan).', 'Oxidized stuck tactile switch (0.2 Ω permanent BEEP to ground).'),
        readings: {
          ...oldBtn.readings,
          faulty: {
            dc_volts: { display: '0.02', unit: 'V', isBeep: false, status: 'fault', interpretation: T(lang, 'ROSAK — Voltan pull-up PWRKEY 1.8V jatuh ke 0V kerana suis sangkut!', 'RUSAK — Jalur PWRKEY drop ke 0V karena tombol macet konslet!', 'FAULT — PWRKEY 1.8V pulled to 0V by stuck switch!') },
            resistance: { display: '0.2', unit: 'Ω', isBeep: false, status: 'fault', interpretation: T(lang, 'SHORT — Kaki suis sentiasa bersambung walaupun tidak ditekan.', 'KONSLET — Pin tombol terhubung terus walau tidak ditekan.', 'SHORTED — Switch contacts permanently closed.') },
            continuity: { display: '0.2', unit: 'Ω', isBeep: true, status: 'fault', interpretation: T(lang, 'BEEP BERTERUSAN — Mengesahkan butang On/Off rosak/sangkut!', 'BEEP TERUS — Membuktikan tombol On/Off rusak/konslet!', 'CONTINUOUS BEEP — Confirms shorted Power Button switch!') },
            capacitance: { display: '0.1', unit: 'µF', isBeep: false, status: 'normal', interpretation: T(lang, 'Kapasitor ESD baik.', 'Kapasitor ESD baik.', 'ESD cap normal.') },
          },
        },
      };
    }
    diagRepairSteps = [
      {
        id: 'pf_pwr_measure',
        title: T(lang, 'Uji Butang On/Off dengan Continuity (🔊)', 'Tes Tombol On/Off mode Kontinuitas (🔊)', 'Test Power Button Continuity (🔊)'),
        actionKind: 'measure_multimeter',
        requiredTool: 'multimeter',
        requiredMultimeterMode: 'continuity',
        targetPartIds: [pIds.powerBtnId],
        instruction: T(
          lang,
          'Pilih Multimeter (4), tukar ke Keterusan (🔊), dan sentuh Suis Butang On/Off di tepi rangka untuk mengesan suis sangkut.',
          'Pilih Multimeter (4), atur ke Kontinuitas (🔊), dan sentuh Flex Tombol On/Off di sisi rangka.',
          'Select Multimeter (4), set to Continuity (🔊), and probe the side Power Button Flex.',
        ),
        realLifeTip: T(lang, 'Jika buzzer berbunyi BEEP berterusan tanpa menekan butang, suis taktil sah rosak/short.', 'Jika buzzer berbunyi terus tanpa tombol ditekan, sakelar dipastikan konslet.', 'Continuous buzzer without pressing the key proves an internally shorted dome.'),
      },
      {
        id: 'pf_pwr_clean',
        title: T(lang, 'Bersihkan Alur Butang On/Off dengan IPA', 'Bersihkan Dudukan Tombol On/Off dengan IPA', 'Clean Side Power Button Slot (IPA)'),
        actionKind: 'clean_thermal',
        requiredTool: 'thermal',
        targetPartIds: [pIds.powerBtnId],
        instruction: T(
          lang,
          'Pilih Berus IPA (6) dan gosok ruang suis butang On/Off untuk membuang kerak oksidasi peluh & gam lama.',
          'Pilih Kuas IPA (6) dan bersihkan kerak oksidasi pada slot tombol On/Off.',
          'Select IPA Brush (6) and scrub the side button housing to remove corrosion and old adhesive.',
        ),
        realLifeTip: T(lang, 'Peluh tangan dan debu mudah menyelinap masuk ke celah butang kuasa.', 'Keringat dan debu sangat sering membuat tombol power berkarat.', 'Hand moisture & pocket lint frequently corrode side power switches.'),
      },
      {
        id: 'pf_pwr_replace',
        title: T(lang, 'Ganti & Pateri Flex Butang On/Off Baharu', 'Ganti & Solder Flex Tombol On/Off Baru', 'Replace & Solder Power Button Flex'),
        actionKind: 'desolder_replace',
        requiredTool: 'solder',
        targetPartIds: [pIds.powerBtnId],
        instruction: T(
          lang,
          'Ambil Flex Butang On/Off daripada Almari Komponen (L4), pilih Solder (5), dan pateri pad kontak suis baharu.',
          'Ambil Flex Tombol On/Off dari Lemari Komponen (L4), pilih Solder (5), dan solder pad tombol baru.',
          'Pick a Power Button Flex from Cabinet (L4), select Solder (5), and solder the new switch pads.',
        ),
        realLifeTip: T(lang, 'Pateri titik pad pegas sisi dengan kemas pada 300–350°C agar tidak mencairkan bingkai plastik.', 'Solder pin flex tombol pada 300–350°C dengan cepat agar plastik tidak meleleh.', 'Solder switch pads swiftly at 300–350°C to avoid melting nearby plastic trim.'),
      },
    ];
    powerResult = {
      title: T(lang, 'Butang On/Off Klik Rangup & Telefon Booting Stabil!', 'Tombol On/Off Normal & HP Menyala Stabil!', 'Power Button Restored & Boot-Loop Fixed!'),
      metrics: [
        { label: T(lang, 'Keterusan Suis Idle', 'Kontinuitas Tombol', 'Idle Switch Continuity'), before: '0.2 Ω (Sangkut/Short)', after: 'OL (Terbuka Bersih)' },
        { label: T(lang, 'Voltan PWRKEY', 'Tegangan PWRKEY', 'PWRKEY Rail'), before: '0.02 V', after: '1.80 V (Stabil)' },
        { label: T(lang, 'Status Boot', 'Status Booting', 'Boot Behavior'), before: 'Bootloop / Mati', after: T(lang, 'Hidup Sekali Tekan', 'Sekali Tekan Nyala', 'Crisp Single Press') },
      ],
      summary: T(lang, 'Flex butang On/Off baharu bertindak balas tepat tanpa sangkut dan sistem telefon berjalan lancar.', 'Tombol On/Off baru merespon empuk tanpa restart sendiri dan HP beroperasi normal.', 'New tactile power switch responds crisply and system boots smoothly.'),
    };
  } else if (phoneFault === 'broken_trace') {
    const reqGauge = getRequiredJumperGauge(baseCase.id);
    const traceDesc = getTraceLineLabel(baseCase.id, lang);
    symptom = T(
      lang,
      `Jalur tembaga papan induk (${traceDesc}) terputus dengan pad tercabut serta sisa cebisan litar terlebih menghalang sambungan.`,
      `Jalur tembaga mainboard (${traceDesc}) putus disertai pad tercabut dan sisa jalur berlebih yang menjuntai.`,
      `Mainboard copper trace (${traceDesc}) is severed with a lifted pad and dangling torn foil.`,
    );
    rootCause = T(
      lang,
      'Hentakan keras atau tarikan kasar menyebabkan pad kuprum terangkat dan jalur litar terputus (OL). Perlu dibaiki dengan micro-jumper berenamel serta epoxy pelindung.',
      'Benturan keras atau tarikan kasar membuat pad tembaga terangkat dan jalur putus (OL). Wajib diperbaiki dengan kawat jumper sesuai ukuran jalur serta pelindung epoxy UV.',
      'Impact or rough handling tore the copper foil trace and lifted a pad (OL), requiring micro-scraping, pad tinning, matching-gauge jumper bridging, and UV epoxy sealing.',
    );
    const oldMb = clonedParts[pIds.mainboardId];
    if (oldMb) {
      clonedParts[pIds.mainboardId] = {
        ...oldMb,
        faultSymptom: T(
          lang,
          `Litar ${traceDesc} terputus & pad tercabut (OL, cebisan litar terlebih kelihatan).`,
          `Jalur ${traceDesc} putus & pad terangkat (OL, sisa jalur berlebih terlihat).`,
          `Severed ${traceDesc} & lifted pad (OL, dangling torn foil visible).`,
        ),
        readings: {
          ...oldMb.readings,
          faulty: {
            dc_volts: {
              display: '0.00',
              unit: 'V',
              isBeep: false,
              status: 'open',
              interpretation: T(
                lang,
                'TERPUTUS — Tiada voltan menyeberangi pad kerana jalur litar putus.',
                'TERPUTUS — Tegangan 0V di ujung pad karena jalur tembaga putus.',
                'OPEN LINE — Zero voltage across pads due to severed trace.',
              ),
            },
            resistance: {
              display: 'OL',
              unit: 'Ω',
              isBeep: false,
              status: 'fault',
              interpretation: T(
                lang,
                'LITARAN TERBUKA (OL) — Pad A dan Pad B langsung tidak bersambung!',
                'SIRKUIT TERBUKA (OL) — Pad A dan Pad B terputus total!',
                'OPEN CIRCUIT (OL) — Pad A and Pad B are completely disconnected!',
              ),
            },
            continuity: {
              display: 'OL',
              unit: 'Ω',
              isBeep: false,
              status: 'fault',
              interpretation: T(
                lang,
                'TIADA BEEP (OL) — Mengesahkan jalur litar terputus / pad tercabut!',
                'TIDAK BEEP (OL) — Membuktikan jalur mainboard putus / pad tercabut!',
                'NO BEEP (OL) — Confirms broken PCB trace / lifted copper pad!',
              ),
            },
            capacitance: {
              display: '0.0',
              unit: 'µF',
              isBeep: false,
              status: 'open',
              interpretation: T(
                lang,
                'Tiada sambungan kapasitan ke jalur sasaran.',
                'Tidak ada pembacaan kapasitansi akibat jalur putus.',
                'Open trace prevents capacitance path.',
              ),
            },
          },
        },
      };
    }
    diagRepairSteps = [
      {
        id: 'pf_bt_measure',
        title: T(lang, 'Uji Keterusan Pad Terputus (Continuity 🔊)', 'Cek Kontinuitas Jalur Putus (🔊)', 'Probe Severed Trace Continuity (🔊)'),
        actionKind: 'measure_multimeter',
        requiredTool: 'multimeter',
        requiredMultimeterMode: 'continuity',
        targetPartIds: [pIds.mainboardId],
        instruction: T(
          lang,
          'Pilih Multimeter (4), set ke Keterusan (🔊), dan sentuh Logic Board untuk sahkan bacaan OL antara dua pad terputus.',
          'Pilih Multimeter (4), atur ke Kontinuitas (🔊), lalu sentuh Logic Board untuk memastikan jalur terbaca OL (putus).',
          'Select Multimeter (4), set to Continuity (🔊), and probe the Main Logic Board to confirm OL across the broken pads.',
        ),
        realLifeTip: T(
          lang,
          'Jalur yang putus membaca OL tanpa bunyi beep walaupun diukur dengan probe tajam.',
          'Jalur putus terbaca OL dan tidak berbunyi beep di mode kontinuitas.',
          'An open/broken trace reads OL with no beep between the two pads.',
        ),
      },
      {
        id: 'pf_bt_pull',
        title: T(lang, 'Cabut Litar Terputus yang Terlebih', 'Cabut Sisa Jalur Putus yang Berlebih', 'Remove Excess Torn Trace Foil'),
        actionKind: 'pull_excess_trace',
        requiredTool: 'inspect',
        targetPartIds: [pIds.mainboardId],
        instruction: T(
          lang,
          'Pilih Spudger / Pinset (1) lalu klik bahagian litar terputus pada Logic Board untuk mencabut cebisan litar yang terlebih agar kemas.',
          'Pilih Spudger / Pinset (1) lalu klik sisa jalur berlebih pada Logic Board untuk mencabut ujung jalur yang terangkat.',
          'Select Tweezers / Inspect (1) and click the dangling broken trace on the Main Logic Board to pull and trim away the excess torn foil.',
        ),
        realLifeTip: T(
          lang,
          'Jangan tarik terlalu kuat — cabut hanya hujung jalur yang sudah terkopek supaya tidak merobek laluan bersebelahan.',
          'Cabut perlahan ujung jalur yang terangkat saja agar tidak ikut menarik jalur lain.',
          'Pull only the loose torn foil cleanly so adjacent intact traces are never lifted.',
        ),
      },
      {
        id: 'pf_bt_scrape',
        title: T(lang, 'Kikis Pad Penghubung & Pad Terputus', 'Kikis Masking Pad Penghubung & Pad Putus', 'Scrape Solder Mask on Pads'),
        actionKind: 'scrape_pad',
        requiredTool: 'inspect',
        targetPartIds: [pIds.mainboardId],
        instruction: T(
          lang,
          'Kekalkan alat Pinset / Kikis (1), kemudian sentuh dan gerakkan ulang-alik di atas dua pad terputus untuk mengikis salutan topeng solder hingga nampak tembaga berkilat.',
          'Pakai alat Pinset / Kikis (1), lalu gosokkan bolak-balik di atas kedua pad yang putus untuk mengikis lapisan cat solder mask sampai tampak tembaga mengilap.',
          'Keep Inspect/Scraper (1) selected, then drag back-and-forth across the broken pads to scrape off solder mask until bright copper shines through.',
        ),
        realLifeTip: T(
          lang,
          'Kikis perlahan secara sekata supaya lapisan kuprum asal terdedah kemas untuk menerima timah.',
          'Kikis tipis dan merata sampai warna tembaga murni terlihat sebelum ditimahkan.',
          'Scrape gently until clean bright copper appears — do not gouge into the fiberglass layer below.',
        ),
      },
      {
        id: 'pf_bt_tin',
        title: T(lang, 'Taruh Timah Sedikit pada Pad Terkikis', 'Beri Timah Sedikit di Kedua Pad Terkikis', 'Tin Exposed Copper Pads'),
        actionKind: 'tin_pad',
        requiredTool: 'solder',
        targetPartIds: [pIds.mainboardId],
        instruction: T(
          lang,
          'Pilih Solder (5) dan sentuh Pad A serta Pad B seketika (285–365°C) untuk menaruh sedikit timah supaya wayar jumper mudah melekat.',
          'Pilih Solder (5) lalu panaskan Pad A dan Pad B secukupnya (285–365°C) untuk memberi lapisan timah tipis.',
          'Select Solder (5) and touch Pad A and Pad B in the green thermal zone (285–365°C) to apply a light layer of tin.',
        ),
        realLifeTip: T(
          lang,
          'Guna timah sedikit sahaja berbentuk kubah halus — terlalu banyak timah boleh melimpah ke pad sebelah.',
          'Berikan timah tipis saja agar tidak melebar ke jalur sebelahnya.',
          'Just a tiny domed bead of fresh solder is enough to anchor each jumper end cleanly.',
        ),
      },
      {
        id: 'pf_bt_jumper',
        title: T(
          lang,
          `Sambung Wayar Jumper (${reqGauge}) Antara Pad`,
          `Sambung Kawat Jumper (${reqGauge}) Antar Pad`,
          `Bridge Jumper Wire (${reqGauge}) Between Pads`,
        ),
        actionKind: 'solder_jumper',
        requiredTool: 'solder',
        targetPartIds: [pIds.mainboardId],
        instruction: T(
          lang,
          `Ambil Set Wayar Jumper dari Almari (L4), pilih saiz ${reqGauge} (${traceDesc}) pada panel Wayar Jumper, lalu pateri Pad A dan Pad B dengan Solder (5).`,
          `Ambil Kawat Jumper dari Lemari (L4), pilih ukuran ${reqGauge} (${traceDesc}) di panel Kawat Jumper, lalu solder Pad A & Pad B dengan Solder (5).`,
          `Pick Jumper Wire Set from Cabinet (L4), select ${reqGauge} gauge (${traceDesc}) in the Jumper Wire panel, then solder Pad A and Pad B with Solder (5).`,
        ),
        realLifeTip: T(
          lang,
          'Saiz wayar jumper mesti sepadan dengan arus litar: 0.01mm untuk data halus, 0.02mm untuk isyarat, dan 0.10mm untuk laluan kuasa!',
          'Ukuran kawat wajib sesuai fungsi jalur: 0.01mm jalur data, 0.02mm sinyal, dan 0.10mm jalur daya utama!',
          'Always match wire gauge to current load: 0.01mm for fine MIPI data, 0.02mm for signal lines, 0.10mm for power rails!',
        ),
      },
      {
        id: 'pf_bt_epoxy',
        title: T(lang, 'Taruh Epoxy Pelindung di Atas Jumper', 'Beri Epoxy UV Penutup & Pelindung Jumper', 'Seal Jumper with Protective UV Epoxy'),
        actionKind: 'apply_epoxy',
        requiredTool: 'thermal',
        targetPartIds: [pIds.mainboardId],
        instruction: T(
          lang,
          'Ambil Epoxy UV Solder Mask dari Almari (L4), pilih Picagari/Alat Cecair (6), dan klik kawasan jumper pada Logic Board untuk menyapu epoxy pelindung.',
          'Ambil Epoxy UV Solder Mask dari Lemari (L4), pilih Suntikan/Alat Cairan (6), lalu klik area jumper di Logic Board untuk menutup dan melindungi kawat.',
          'Pick UV Solder Mask Epoxy from Cabinet (L4), select Liquid/Syringe Tool (6), and click the jumper zone on the Main Logic Board to seal and protect it.',
        ),
        realLifeTip: T(
          lang,
          'Lapisan epoxy (UV solder mask) mengunci wayar jumper supaya tidak tercabut semula atau tersentuh perisai logam.',
          'Epoxy UV mengunci kawat jumper agar kuat dan mencegah korslet dengan pelindung kaleng.',
          'UV epoxy anchors the fragile jumper wire mechanically and insulates it from EMI shields.',
        ),
      },
    ];
    powerResult = {
      title: T(
        lang,
        'Jalur Litar Disambung Kemas & Dilindungi Epoxy UV!',
        'Jalur Tersambung Kawat Jumper & Terlindungi Epoxy UV!',
        'PCB Trace Bridged & UV-Epoxy Sealed!',
      ),
      metrics: [
        {
          label: T(lang, 'Keterusan Laluan Pad', 'Kontinuitas Antar Pad', 'Trace Continuity'),
          before: 'OL (Putus)',
          after: '0.2 Ω (BEEP · Sambung)',
        },
        {
          label: T(lang, 'Saiz Wayar & Penebat', 'Ukuran Kawat & Pelindung', 'Wire Gauge & Seal'),
          before: T(lang, 'Pad Tercabut', 'Pad Terangkat', 'Lifted Pad'),
          after: `${reqGauge} + UV Epoxy`,
        },
        {
          label: T(lang, 'Kestabilan Voltan', 'Stabilitas Tegangan', 'Rail Voltage'),
          before: '0.00 V',
          after: '3.94 V (Stabil)',
        },
      ],
      summary: T(
        lang,
        `Cebisan litar terputus dibuang, pad dikikis dan ditimah, wayar jumper ${reqGauge} disambung tepat serta dilindungi lapisan epoxy UV kalis pintas.`,
        `Jalur berlebih dicabut, pad dikikis dan diberi timah tipis, kawat jumper ${reqGauge} tersolder presisi dan terlindungi lapisan epoxy UV.`,
        `Excess foil removed, pads scraped & tinned, ${reqGauge} enameled jumper soldered cleanly and encapsulated under UV epoxy.`,
      ),
    };
  } else {
    // mainboard_short
    symptom = T(
      lang,
      'Telefon mati total serta bahagian atas papan induk panas membakar (>85°C) sebaik sahaja kabel pengecas atau bateri disambung.',
      'HP mati total dan bagian atas mainboard panas membakar (>85°C) begitu kabel charger atau baterai dipasang.',
      'Phone is dead and the upper logic board gets scorching hot (>85°C) as soon as power connects.',
    );
    rootCause = T(
      lang,
      'Kapasitor penapis SMD dan cip PMIC pada jalur kuasa utama VCC_MAIN mengalami litar pintas ke Ground (0.1 Ω).',
      'Kapasitor filter SMD dan IC PMIC pada jalur utama VCC_MAIN mengalami konslet parah ke Ground (0.1 Ω).',
      'Filter capacitor & PMIC power stage shorted dead to Ground (0.1 Ω) on the VCC_MAIN rail.',
    );
    const oldMb = clonedParts[pIds.mainboardId];
    if (oldMb) {
      clonedParts[pIds.mainboardId] = {
        ...oldMb,
        faultSymptom: T(lang, 'Litar pintas pada PMIC / kapasitor VCC_MAIN (BEEP 0.1 Ω ke Ground, hotspot 86°C).', 'Korslet pada IC PMIC / kapasitor VCC_MAIN (BEEP 0.1 Ω ke Ground, hotspot 86°C).', 'VCC_MAIN PMIC / SMD short to Ground (0.1 Ω BEEP, 86°C hotspot).'),
        readings: {
          ...oldMb.readings,
          faulty: {
            dc_volts: { display: '0.08', unit: 'V', isBeep: false, status: 'fault', interpretation: T(lang, 'ROSAK — Jalur VCC_MAIN runtuh ke 0.08V akibat short mati!', 'RUSAK — Tegangan VCC_MAIN drop ke 0.08V karena korslet!', 'FAULT — VCC_MAIN collapsed to 0.08V due to hard short!') },
            resistance: { display: '0.1', unit: 'Ω', isBeep: false, status: 'fault', interpretation: T(lang, 'SHORT MATI — Rintangan hampir sifar ke Ground sekitar PMIC!', 'KONSLET TOTAL — Resistansi 0.1 Ω ke Ground di area PMIC!', 'DEAD SHORT — Near-zero resistance to GND at PMIC!') },
            continuity: { display: '0.1', unit: 'Ω', isBeep: true, status: 'fault', interpretation: T(lang, 'BEEP KUAT — Sah jalur utama mainboard short ke Ground!', 'BEEP KERAS — Positif jalur utama mainboard konslet ke Ground!', 'LOUD BEEP — Confirms mainboard VCC_MAIN dead short to GND!') },
            capacitance: { display: '0.0', unit: 'µF', isBeep: false, status: 'fault', interpretation: T(lang, 'Kapasitor pintas (terbakar).', 'Kapasitor bocor konslet.', 'Shorted filter capacitor.') },
          },
        },
      };
    }
    diagRepairSteps = [
      {
        id: 'pf_mb_measure',
        title: T(lang, 'Kesan Short Mainboard (Continuity 🔊)', 'Cek Korslet Mainboard (Kontinuitas 🔊)', 'Probe Mainboard Short (Continuity 🔊)'),
        actionKind: 'measure_multimeter',
        requiredTool: 'multimeter',
        requiredMultimeterMode: 'continuity',
        targetPartIds: [pIds.mainboardId],
        instruction: T(
          lang,
          'Pilih Multimeter (4), set ke Keterusan (🔊), dan sentuh Logic Board Utama untuk mengesahkan bunyi BEEP short ke GND.',
          'Pilih Multimeter (4), atur ke Kontinuitas (🔊), lalu sentuh Logic Board Utama untuk mendeteksi bunyi BEEP konslet.',
          'Select Multimeter (4), set to Continuity (🔊), and probe the Main Logic Board to confirm the GND short.',
        ),
        realLifeTip: T(lang, 'Anda juga boleh imbas dengan Kamera Termal IR (7) untuk melihat cip PMIC menyala merah/putih >85°C!', 'Gunakan juga Kamera Termal IR (7) untuk melihat hotspot >85°C di IC PMIC!', 'You can also scan with IR Thermal Camera (7) to spot the >85°C PMIC hotspot!'),
      },
      {
        id: 'pf_mb_clean',
        title: T(lang, 'Cuci Kesan Karbon & Fluks PMIC (IPA)', 'Bersihkan Karbon Gosong Area PMIC (IPA)', 'Clean Charred PMIC Area (IPA)'),
        actionKind: 'clean_thermal',
        requiredTool: 'thermal',
        targetPartIds: [pIds.mainboardId],
        instruction: T(
          lang,
          'Pilih Berus IPA (6) dan gosok berus pada kawasan PMIC mainboard untuk membersihkan kesan terbakar sebelum memateri.',
          'Pilih Kuas IPA (6) dan bersihkan area PMIC mainboard hingga bebas kerak gosong.',
          'Select IPA Brush (6) and scrub around the PMIC zone on the mainboard.',
        ),
        realLifeTip: T(lang, 'Fluks terbakar bersifat sedikit konduktif — bersihkan sebelum memasang IC PMIC baharu.', 'Sisa flux gosong bisa menghantar arus bocor — wajib dibersihkan.', 'Burnt carbonized flux leaks current — always clean before soldering new SMD parts.'),
      },
      {
        id: 'pf_mb_replace',
        title: T(lang, 'Ganti & Pateri Cip PMIC / Kapasitor SMD', 'Ganti & Solder IC PMIC / Kapasitor SMD', 'Replace & Solder PMIC / SMD Cap'),
        actionKind: 'desolder_replace',
        requiredTool: 'solder',
        targetPartIds: [pIds.mainboardId],
        instruction: T(
          lang,
          'Ambil Cip PMIC & SMD daripada Almari Komponen (L4), pilih Solder (5), dan pateri semula kaki pin dengan suhu tepat.',
          'Ambil IC PMIC & SMD dari Lemari Komponen (L4), pilih Solder (5), dan solder tiap kaki pin.',
          'Pick a PMIC & SMD Kit from Cabinet (L4), select Solder (5), and solder the mainboard pins cleanly.',
        ),
        realLifeTip: T(lang, 'Perhatikan titik tanda Pin-1 pada cip PMIC dan pastikan suhu pateri kekal di zon hijau (270–350°C).', 'Perhatikan titik Pin-1 IC dan jaga suhu solder tetap di zona hijau.', 'Align Pin-1 dot on the PMIC and stay inside the green 270–350°C soldering band.'),
      },
    ];
    powerResult = {
      title: T(lang, 'Litar Pintas Mainboard Selesai & Suhu PMIC Sejuk!', 'Korslet Mainboard Hilang & Suhu PMIC Normal!', 'Mainboard Short Cleared & Phone Boots!'),
      metrics: [
        { label: T(lang, 'Keterusan VCC_MAIN', 'Kontinuitas VCC_MAIN', 'VCC_MAIN Rail'), before: '0.1 Ω (Short BEEP)', after: 'OL (Normal 380 Ω)' },
        { label: T(lang, 'Voltan Utama PMIC', 'Tegangan Utama PMIC', 'PMIC Output'), before: '0.08 V', after: '3.94 V (Stabil)' },
        { label: T(lang, 'Suhu Papan Induk', 'Suhu Mainboard', 'Board Temp'), before: '86.4 °C (Hotspot)', after: '34.2 °C (Sejuk)' },
      ],
      summary: T(lang, 'Cip PMIC & kapasitor SMD pintas berjaya diganti, litar pintas hilang sepenuhnya, dan sistem Android/iOS menyala normal.', 'IC PMIC & kapasitor konslet berhasil diganti, suhu kembali dingin, dan HP menyala normal.', 'Shorted PMIC & SMD capacitor replaced; VCC_MAIN holds steady with cool thermals.'),
    };
  }

  return {
    ...baseCase,
    name: displayTitle,
    subtitle: faultMeta.label[lang],
    realLifeSymptom: symptom,
    rootCause,
    parts: clonedParts,
    steps: [...teardownSteps, disconnectStep, ...diagRepairSteps, ...reassemblySteps, powerTestStep],
    powerTestResult: powerResult,
  };
}
