import {
  AppLanguage,
  DifficultyProfile,
  MultimeterMode,
  RepairDifficulty,
  ToolId,
} from '../types/repair';

export const LANGUAGE_OPTIONS: Array<{
  id: AppLanguage;
  code: string;
  label: string;
  nativeName: string;
}> = [
  { id: 'ms', code: 'MS', label: 'Bahasa Melayu', nativeName: 'Bahasa Melayu' },
  { id: 'id', code: 'ID', label: 'Bahasa Indonesia', nativeName: 'Bahasa Indonesia' },
  { id: 'en', code: 'EN', label: 'English', nativeName: 'English' },
];

export interface LocalizedToolItem {
  id: ToolId;
  key: string;
  name: string;
  shortName: string;
  desc: string;
}

const TOOL_INFO_BY_LANG: Record<AppLanguage, LocalizedToolItem[]> = {
  ms: [
    {
      id: 'inspect',
      key: '1',
      name: 'Spudger, Pinset & Pasang/Buka',
      shortName: 'Inspeksi',
      desc: 'Periksa komponen, angkat/pasang penutup pelindung, atau buka/pasang penyambung fleksibel FPC.',
    },
    {
      id: 'screwdriver',
      key: '2',
      name: 'Pemutar Skru Ketepatan',
      shortName: 'Skru',
      desc: 'Buka atau ketatkan skru Phillips, Pentalobe, atau Torx mengikut urutan supaya PCB tidak bengkok.',
    },
    {
      id: 'safety',
      key: '3',
      name: 'K3 ESD & Nyahcas',
      shortName: 'Safety K3',
      desc: 'Pasang gelang anti-statik ESD, putus penyambung bateri, atau nyahcas voltan tinggi kapasitor 400V.',
    },
    {
      id: 'multimeter',
      key: '4',
      name: 'Multimeter Digital',
      shortName: 'Multimeter',
      desc: 'Ukur voltan DC (V), rintangan (Ω), buzzer keterusan (🔊), atau kapasitans (µF) pada komponen.',
    },
    {
      id: 'solder',
      key: '5',
      name: 'Solder & Fluks 350°C',
      shortName: 'Solder',
      desc: 'Tanggalkan/ganti komponen rosak atau pateri semula kaki timah yang retak (cold solder joint).',
    },
    {
      id: 'thermal',
      key: '6',
      name: 'Berus IPA & Pes Termal',
      shortName: 'Bersih/Pes',
      desc: 'Bersihkan habuk dan kakisan PCB dengan IPA 99%, atau sapu pes termal baharu pada cip.',
    },
    {
      id: 'thermal_cam',
      key: '7',
      name: 'Kamera Termal IR (FLIR)',
      shortName: 'Kamera IR',
      desc: 'Imbas taburan haba PCB untuk mengesan komponen litar pintas, kebocoran arus, atau lampau panas.',
    },
    {
      id: 'hot_air',
      key: '8',
      name: 'Hot Air Blower (858D)',
      shortName: 'Hot Air',
      desc: 'Penyejat haba SMD boleh laras suhu (100–480°C) & angin (10–100%) untuk rework IC, port cas & pelekat skrin.',
    },
    {
      id: 'cutter',
      key: '9',
      name: 'Pemotong Kaki (Flush Cutter)',
      shortName: 'Pemotong',
      desc: 'Potong lebihan kaki komponen THT (1.0–2.0 mm) tepat di atas timah gunung selepas siap dipateri.',
    },
    {
      id: 'sucker',
      key: '0',
      name: 'Penyedut Timah (Solder Sucker)',
      shortName: 'Sucker',
      desc: 'Sedut & kurangkan timah THT yang telah dicairkan Solder (5) sebelum mengganti komponen lama.',
    },
  ],
  id: [
    {
      id: 'inspect',
      key: '1',
      name: 'Spudger, Pinset & Lepas/Pasang',
      shortName: 'Inspeksi',
      desc: 'Periksa komponen, angkat/pasang casing pelindung, atau lepas/pasang konektor fleksibel FPC.',
    },
    {
      id: 'screwdriver',
      key: '2',
      name: 'Obeng Presisi',
      shortName: 'Obeng',
      desc: 'Buka atau kencangkan sekrup Phillips/Pentalobe secara berurutan agar ulir dan PCB tidak melengkung.',
    },
    {
      id: 'safety',
      key: '3',
      name: 'K3 ESD & Discharge',
      shortName: 'Safety K3',
      desc: 'Pasang gelang anti-statis ESD, putus konektor baterai, atau kosongkan tegangan kapasitor 400V.',
    },
    {
      id: 'multimeter',
      key: '4',
      name: 'Multimeter Digital',
      shortName: 'Multimeter',
      desc: 'Ukur tegangan DC (V), resistansi (Ω), buzzer kontinuitas (🔊), atau kapasitansi (µF) pada komponen.',
    },
    {
      id: 'solder',
      key: '5',
      name: 'Solder & Flux 350°C',
      shortName: 'Solder',
      desc: 'Lepas/pasang komponen rusak atau solder ulang kaki solderan yang retak (cold solder joint).',
    },
    {
      id: 'thermal',
      key: '6',
      name: 'Kuas IPA & Pasta Termal',
      shortName: 'Bersih/Pasta',
      desc: 'Bersihkan debu, korosi PCB dengan IPA 99%, atau oleskan pasta termal baru pada chip.',
    },
    {
      id: 'thermal_cam',
      key: '7',
      name: 'Kamera Termal IR (FLIR)',
      shortName: 'Kamera IR',
      desc: 'Pindai distribusi panas PCB untuk menemukan komponen short, bocor arus, atau overheat secara real-time.',
    },
    {
      id: 'hot_air',
      key: '8',
      name: 'Hot Air Blower (858D)',
      shortName: 'Hot Air',
      desc: 'Blower udara panas SMD pengatur suhu (100–480°C) & angin (10–100%) untuk lepas/pasang IC, port & lem layar.',
    },
    {
      id: 'cutter',
      key: '9',
      name: 'Tang Potong Kaki (Flush Cutter)',
      shortName: 'Cutter',
      desc: 'Potong sisa kaki panjang komponen THT (1.0–2.0 mm) tepat di atas timah gunung setelah selesai disolder.',
    },
    {
      id: 'sucker',
      key: '0',
      name: 'Penyedot Timah (Solder Sucker)',
      shortName: 'Sucker',
      desc: 'Sedot & kurangi timah THT yang sudah dicairkan Solder (5) sebelum melepas komponen lama.',
    },
  ],
  en: [
    {
      id: 'inspect',
      key: '1',
      name: 'Spudger, Tweezers & Mount',
      shortName: 'Inspect',
      desc: 'Inspect components, lift or reinstall protective covers, and latch/unlatch delicate FPC connectors.',
    },
    {
      id: 'screwdriver',
      key: '2',
      name: 'Precision Driver',
      shortName: 'Driver',
      desc: 'Loosen or fasten Phillips, Pentalobe, or Torx screws evenly to protect threads and PCBs.',
    },
    {
      id: 'safety',
      key: '3',
      name: 'ESD & HV Discharge',
      shortName: 'Safety',
      desc: 'Attach ESD wrist strap, disconnect battery flex cables, or safely discharge 400V bulk capacitors.',
    },
    {
      id: 'multimeter',
      key: '4',
      name: 'Digital Multimeter',
      shortName: 'Multimeter',
      desc: 'Measure DC voltage (V), resistance (Ω), continuity buzzer (🔊), or capacitance (µF) on parts.',
    },
    {
      id: 'solder',
      key: '5',
      name: 'Solder & Flux 350°C',
      shortName: 'Solder',
      desc: 'Desolder and replace damaged parts or reflow cracked cold solder joints for bright fillets.',
    },
    {
      id: 'thermal',
      key: '6',
      name: 'IPA Brush & Thermal Paste',
      shortName: 'Clean/Paste',
      desc: 'Clean dust and PCB corrosion with 99% IPA, or apply fresh thermal compound to processor dies.',
    },
    {
      id: 'thermal_cam',
      key: '7',
      name: 'IR Thermal Camera (FLIR)',
      shortName: 'IR Camera',
      desc: 'Scan board heat distribution in real time to pinpoint short circuits, current leaks, or overheating.',
    },
    {
      id: 'hot_air',
      key: '8',
      name: 'Hot Air Blower (858D)',
      shortName: 'Hot Air',
      desc: 'Adjustable SMD hot air gun (100–480°C) & airflow (10–100%) for IC rework, charging ports & screen adhesive.',
    },
    {
      id: 'cutter',
      key: '9',
      name: 'Flush Wire Cutter',
      shortName: 'Cutter',
      desc: 'Trim long THT component leads (1.0–2.0 mm) cleanly above each volcano solder fillet after soldering.',
    },
    {
      id: 'sucker',
      key: '0',
      name: 'Desoldering Pump (Solder Sucker)',
      shortName: 'Sucker',
      desc: 'Vacuum away molten THT solder heated by Solder (5) to cleanly free old component pins.',
    },
  ],
};

export function getLocalizedToolInfo(lang: AppLanguage): LocalizedToolItem[] {
  return TOOL_INFO_BY_LANG[lang] ?? TOOL_INFO_BY_LANG.ms;
}

const DIFFICULTY_BY_LANG: Record<AppLanguage, Record<RepairDifficulty, DifficultyProfile>> = {
  ms: {
    easy: {
      id: 'easy',
      name: 'Mudah (Easy)',
      badge: 'Pemula',
      tagline: 'Latihan berpandu dengan toleransi kesilapan tinggi dan amaran lembut.',
      maxMistakes: 8,
      showTargetHighlights: true,
      multiFaultDiagnostics: false,
      strictSafetyMode: 'forgiving',
      faultSummary: 'Kerosakan tunggal standard dengan panduan komponen diserlahkan biru.',
      safetySummary: 'Had 8 kesilapan; tersalah pilih komponen multimeter/inspeksi tidak terus dihukum.',
    },
    normal: {
      id: 'normal',
      name: 'Normal',
      badge: 'Standard',
      tagline: 'Simulasi bengkel sebenar yang seimbang dengan prosedur K3 lengkap.',
      maxMistakes: 5,
      showTargetHighlights: true,
      multiFaultDiagnostics: false,
      strictSafetyMode: 'standard',
      faultSummary: 'Corak kerosakan bengkel sebenar dengan bacaan multimeter & termal realistik.',
      safetySummary: 'Had 5 kesilapan; pelanggaran putus bateri / nyahcas 400V terus dikira.',
    },
    hard: {
      id: 'hard',
      name: 'Sukar (Hard)',
      badge: 'Pakar K3',
      tagline: 'Kerosakan berbilang komponen, haba ekstrem, tanpa sorotan target & K3 ketat.',
      maxMistakes: 3,
      showTargetHighlights: false,
      multiFaultDiagnostics: true,
      strictSafetyMode: 'strict',
      faultSummary: 'Diagnosis berbilang komponen (semak laluan primer & sekunder) + hotspot termal lebih tinggi.',
      safetySummary: 'Had 3 kesilapan; tanpa sorotan biru, wajib ESD & larangan sentuh sebelum penutup dibuka.',
    },
    expert: {
      id: 'expert',
      name: 'Pakar (Expert)',
      badge: 'Master K3',
      tagline: 'Mod bengkel pakar paling ketat dengan suhu ekstrem, 2 had kesilapan & ganjaran tertinggi.',
      maxMistakes: 2,
      showTargetHighlights: false,
      multiFaultDiagnostics: true,
      strictSafetyMode: 'strict',
      faultSummary: 'Diagnosis kritikal berbilang rel dengan lonjakan haba maksimum & tanpa sorotan biru.',
      safetySummary: 'Had 2 kesilapan; disiplin K3 penuh (ESD, putus bateri, nyahcas 400V) tanpa kompromi.',
    },
  },
  id: {
    easy: {
      id: 'easy',
      name: 'Mudah (Easy)',
      badge: 'Pemula',
      tagline: 'Latihan terpandu dengan toleransi kesalahan tinggi dan amaran lembut.',
      maxMistakes: 8,
      showTargetHighlights: true,
      multiFaultDiagnostics: false,
      strictSafetyMode: 'forgiving',
      faultSummary: 'Kerusakan tunggal standar dengan panduan komponen yang disorot biru.',
      safetySummary: 'Batas 8 kesalahan; salah pilih komponen multimeter/inspeksi tidak langsung dihukum.',
    },
    normal: {
      id: 'normal',
      name: 'Normal',
      badge: 'Standar',
      tagline: 'Simulasi bengkel nyata seimbang dengan prosedur K3 lengkap.',
      maxMistakes: 5,
      showTargetHighlights: true,
      multiFaultDiagnostics: false,
      strictSafetyMode: 'standard',
      faultSummary: 'Pola kerusakan standar bengkel dengan pembacaan multimeter & termal nyata.',
      safetySummary: 'Batas 5 kesalahan; pelanggaran putus baterai / discharge 400V langsung dihitung.',
    },
    hard: {
      id: 'hard',
      name: 'Sulit (Hard)',
      badge: 'Ahli K3',
      tagline: 'Kerusakan multi-komponen, panas ekstrem, tanpa sorotan target, & K3 ketat.',
      maxMistakes: 3,
      showTargetHighlights: false,
      multiFaultDiagnostics: true,
      strictSafetyMode: 'strict',
      faultSummary: 'Diagnosa multi-komponen (cek jalur primer & sekunder) + hotspot termal lebih tinggi.',
      safetySummary: 'Batas 3 kesalahan; tanpa sorotan target biru, wajib ESD, & larangan sentuh sebelum casing dibuka.',
    },
    expert: {
      id: 'expert',
      name: 'Pakar (Expert)',
      badge: 'Master K3',
      tagline: 'Mode bengkel pakar paling ketat dengan suhu ekstrem, batas 2 kesalahan & bayaran tertinggi.',
      maxMistakes: 2,
      showTargetHighlights: false,
      multiFaultDiagnostics: true,
      strictSafetyMode: 'strict',
      faultSummary: 'Diagnosa kritis multi-jalur dengan lonjakan panas maksimum & tanpa sorotan biru.',
      safetySummary: 'Batas 2 kesalahan; disiplin K3 penuh (ESD, putus baterai, discharge 400V) tanpa kompromi.',
    },
  },
  en: {
    easy: {
      id: 'easy',
      name: 'Easy',
      badge: 'Beginner',
      tagline: 'Guided workbench training with forgiving mistake tolerance and gentle hints.',
      maxMistakes: 8,
      showTargetHighlights: true,
      multiFaultDiagnostics: false,
      strictSafetyMode: 'forgiving',
      faultSummary: 'Standard single-fault repair with blue component target highlights.',
      safetySummary: '8 mistake limit; probing the wrong component does not immediately penalize.',
    },
    normal: {
      id: 'normal',
      name: 'Normal',
      badge: 'Standard',
      tagline: 'Balanced real-world repair shop simulation with full ESD & safety workflow.',
      maxMistakes: 5,
      showTargetHighlights: true,
      multiFaultDiagnostics: false,
      strictSafetyMode: 'standard',
      faultSummary: 'Realistic workshop faults with authentic multimeter & thermal diagnostics.',
      safetySummary: '5 mistake limit; skipping battery disconnect or 400V discharge counts immediately.',
    },
    hard: {
      id: 'hard',
      name: 'Hard',
      badge: 'Master Tech',
      tagline: 'Multi-point diagnostics, hotter shorts, no blue target hints, strict safety.',
      maxMistakes: 3,
      showTargetHighlights: false,
      multiFaultDiagnostics: true,
      strictSafetyMode: 'strict',
      faultSummary: 'Multi-rail probing required alongside elevated PCB thermal hotspots.',
      safetySummary: '3 mistake limit; no target highlights, mandatory ESD, and strict enclosure rules.',
    },
    expert: {
      id: 'expert',
      name: 'Expert',
      badge: 'Grandmaster',
      tagline: 'Zero-compromise master bench with extreme thermals, 2-mistake cap, and top payouts.',
      maxMistakes: 2,
      showTargetHighlights: false,
      multiFaultDiagnostics: true,
      strictSafetyMode: 'strict',
      faultSummary: 'Critical multi-rail fault hunting with maximum thermal stress & zero target glow.',
      safetySummary: '2 mistake limit; strict ESD, battery isolation, and 400V discharge enforcement.',
    },
  },
};

export function getDifficultyProfiles(lang: AppLanguage): Record<RepairDifficulty, DifficultyProfile> {
  return DIFFICULTY_BY_LANG[lang] ?? DIFFICULTY_BY_LANG.ms;
}

export interface MultimeterCheatEntry {
  mode: string;
  symbol: string;
  probeSetup: string;
  howToUse: string;
  normalVsFault: string;
}

const MULTIMETER_CHEATSHEET_BY_LANG: Record<AppLanguage, MultimeterCheatEntry[]> = {
  ms: [
    {
      mode: 'Voltan DC (V⎓)',
      symbol: 'V⎓',
      probeSetup: 'Probe Hitam ke COM (GND/Cas Negatif), Probe Merah ke VΩmA (Laluan Positif).',
      howToUse:
        'Digunakan semasa peranti disambung pengecas/bateri (atau ujian kuasa) untuk memastikan voltan bekalan masuk ke rel utama (contoh 5.0V USB-C, 3.8V bateri, atau 12V/5V output PSU).',
      normalVsFault:
        'Normal: bacaan mengikut rating (contoh 3.7V–4.2V untuk bateri Li-Po/Li-Ion). Rosak: 0.00V atau jatuh di bawah 2.8V.',
    },
    {
      mode: 'Keterusan / Buzzer (🔊)',
      symbol: '🔊',
      probeSetup: 'Peranti WAJIB MATI & bebas kuasa. Sentuh kedua-dua probe pada hujung fius/laluan.',
      howToUse:
        'Untuk menyemak sama ada fius, kabel, atau laluan kuprum PCB bersambung atau putus, serta mengesan litar pintas ke Ground.',
      normalVsFault:
        'Fius sihat berbunyi "BEEP" (< 1 Ω). Fius putus papar "OL" (Open Loop) dan senyap. Laluan V+ tidak boleh BEEP ke Ground!',
    },
    {
      mode: 'Rintangan (Ω Ohm)',
      symbol: 'Ω',
      probeSetup: 'Peranti WAJIB MATI & kapasitor sudah dinyahcas. Ukur selari pada kaki komponen.',
      howToUse:
        'Menyemak nilai perintang hangus, mengesan MOSFET pintas (0.1–2 Ω antara Drain-Source), atau menyemak gegelung pengubah/speaker (4–8 Ω).',
      normalVsFault:
        'Normal: mengikut kod warna/label atau ~4–8 Ω untuk speaker. Pintas: 0.0–0.5 Ω. Putus: OL.',
    },
    {
      mode: 'Kapasitans (µF)',
      symbol: 'µF',
      probeSetup: 'WAJIB nyahcas kapasitor dahulu! Tanggalkan sekurang-kurangnya 1 kaki dari PCB untuk ketepatan.',
      howToUse:
        'Mengukur kapasiti sebenar elco seperti 1000µF 16V pada PSU atau amplifier. Kapasitor kembung kapasitinya jatuh mendadak.',
      normalVsFault:
        'Normal: dalam julat ±20% daripada label (contoh 920–1100µF). Rosak: jatuh bawah 50% atau bocor.',
    },
  ],
  id: [
    {
      mode: 'DC Voltage (V⎓)',
      symbol: 'V⎓',
      probeSetup: 'Probe Hitam ke COM (GND/Bodi Negatif), Probe Merah ke VΩmA (Jalur Positif).',
      howToUse:
        'Dipakai saat perangkat tersambung charger/baterai (atau saat uji nyala) untuk memastikan tegangan suplai masuk ke jalur utama (misal 5.0V USB-C, 3.8V baterai, atau 12V/5V output PSU).',
      normalVsFault:
        'Normal: terbaca sesuai rating (misal 3.7V–4.2V untuk baterai Li-Po). Rusak: terbaca 0.00V atau drop di bawah 2.8V.',
    },
    {
      mode: 'Continuity / Buzzer (🔊)',
      symbol: '🔊',
      probeSetup: 'Perangkat WAJIB MATI TOTAL & bebas daya. Tempel kedua probe ke ujung sekring/jalur.',
      howToUse:
        'Untuk mengecek apakah sekring (fuse), kabel, atau jalur tembaga PCB tersambung atau putus, serta mendeteksi short ke Ground.',
      normalVsFault:
        'Sekring sehat berbunyi "BEEP" (nilai < 1 Ω). Sekring putus tampil "OL" (Open Loop) dan sunyi. Jalur V+ tidak boleh "BEEP" ke Ground!',
    },
    {
      mode: 'Resistance (Ω Ohm)',
      symbol: 'Ω',
      probeSetup: 'Perangkat WAJIB MATI & kapasitor sudah di-discharge. Ukur paralel pada kaki komponen.',
      howToUse:
        'Mengecek nilai resistor yang mencurigakan/gosong, mendeteksi MOSFET short (0.1–2 Ω antara Drain-Source), atau mengecek gulungan trafo/speaker (4–8 Ω).',
      normalVsFault:
        'Normal: sesuai kode warna/angka resistor atau ~4–8 Ω untuk speaker. Short: 0.0–0.5 Ω. Putus: OL.',
    },
    {
      mode: 'Capacitance (µF)',
      symbol: 'µF',
      probeSetup: 'WAJIB discharge kapasitor terlebih dahulu! Lepas minimal 1 kaki dari PCB agar akurat.',
      howToUse:
        'Mengukur kapasitas riil elco (kapasitor elektrolit), seperti 1000µF 16V pada PSU atau amplifier. Kapasitor kembung kapasitasnya anjlok drastis.',
      normalVsFault:
        'Normal: dalam toleransi ±20% dari label (misal 920–1100µF). Rusak: turun di bawah 50% atau terbaca 0 / bocor.',
    },
  ],
  en: [
    {
      mode: 'DC Voltage (V⎓)',
      symbol: 'V⎓',
      probeSetup: 'Black Probe to COM (GND/Negative), Red Probe to VΩmA (Positive Rail).',
      howToUse:
        'Used while connected to battery/charger (or live test) to confirm supply rails reach main power buses (e.g. 5.0V USB-C, 3.8V battery, or 12V/5V PSU rails).',
      normalVsFault:
        'Normal: matches rating (e.g. 3.7V–4.2V for Li-Po/Li-Ion). Faulty: reads 0.00V or drops below 2.8V.',
    },
    {
      mode: 'Continuity / Buzzer (🔊)',
      symbol: '🔊',
      probeSetup: 'Device MUST BE OFF & unpowered. Touch both probes across a fuse or copper trace.',
      howToUse:
        'Checks whether fuses, wires, or PCB traces are intact or open-circuit, and detects dead shorts to Ground.',
      normalVsFault:
        'Healthy fuse beeps (< 1 Ω). Blown fuse displays "OL" (Open Loop) silently. Power rails must never beep to GND!',
    },
    {
      mode: 'Resistance (Ω Ohm)',
      symbol: 'Ω',
      probeSetup: 'Device OFF & capacitors discharged. Probe across component leads in parallel.',
      howToUse:
        'Verifies suspect resistors, detects shorted MOSFETs (0.1–2 Ω Drain-Source), or checks speaker/coil windings (4–8 Ω).',
      normalVsFault:
        'Normal: matches resistor rating or ~4–8 Ω for speaker coils. Shorted: 0.0–0.5 Ω. Open: OL.',
    },
    {
      mode: 'Capacitance (µF)',
      symbol: 'µF',
      probeSetup: 'MUST discharge capacitor first! Lift at least one lead from PCB for accurate meter reading.',
      howToUse:
        'Measures true electrolytic capacitance such as 1000µF 16V in PSUs or amps. Bulged caps lose most of their capacitance.',
      normalVsFault:
        'Normal: within ±20% of rated value (e.g. 920–1100µF). Faulty: drops below 50% or reads leaky/zero.',
    },
  ],
};

export function getLocalizedMultimeterCheatSheet(lang: AppLanguage): MultimeterCheatEntry[] {
  return MULTIMETER_CHEATSHEET_BY_LANG[lang] ?? MULTIMETER_CHEATSHEET_BY_LANG.ms;
}

const COMPONENT_GUIDE_BY_LANG: Record<AppLanguage, Array<{ name: string; tips: string }>> = {
  ms: [
    {
      name: 'Kapasitor Elektrolit (Elco)',
      tips: 'Perhatikan jalur putih bertanda negatif (-) pada badan dan kaki yang lebih pendek = Negatif. Jangan tersilap kekutuban kerana boleh meletup! Tanda rosak: bahagian atas silinder menggelembung atau keluar kerak perang.',
    },
    {
      name: 'Fius Kaca / SMD Fuse',
      tips: 'Pelindung arus berlebihan. Jika putus (OL pada multimeter), JANGAN pintas terus dengan wayar/timah! Periksa dahulu komponen litar pintas di belakangnya seperti Bridge Rectifier atau MOSFET.',
    },
    {
      name: 'Pes Termal (Thermal Paste)',
      tips: 'Bersihkan pes lama yang keras menggunakan tisu/kapas dan Isopropyl Alcohol (IPA) 90–99%. Sapu pes baharu sebesar kacang pis di tengah die CPU/GPU. Ketatkan skru heatsink secara bersilang (1-2-3-4) berperingkat.',
    },
    {
      name: 'Pateri Retak (Cold Solder Joint)',
      tips: 'Kerap berlaku pada soket pengecas, bicu RCA, atau kaki IC Audio yang panas. Ciri visual: timah kusam, berlubang, atau retak mengelilingi pin. Penyelesaian: tambah fluks dan panaskan 330–350°C hingga berkilat.',
    },
    {
      name: 'Kamera Termal IR & Pengesanan Litar Pintas PCB',
      tips: 'Apabila papan induk mengalami litar pintas atau kebocoran arus, komponen bermasalah menukar tenaga kepada haba (P = I²R) dan menyala terang pada Kamera Termal (>70°C). Buka penutup dahulu kerana kaca/logam memantul sinar IR.',
    },
  ],
  id: [
    {
      name: 'Kapasitor Elektrolit (Elco)',
      tips: 'Perhatikan garis putih/abu-abu bertanda minus (-) di bodi dan kaki yang lebih pendek = Negatif. Jangan terbalik memasang polaritas karena bisa meledak saat dialiri listrik! Ciri fisik rusak: bagian atas silinder menggembung (kembung) atau keluar kerak kecokelatan.',
    },
    {
      name: 'Sekring Kaca / SMD Fuse',
      tips: 'Pengaman arus berlebih. Jika putus (OL di multimeter), JANGAN langsung mengganti dengan kawat/timah (bypass)! Cek dulu apakah ada komponen short di belakangnya seperti Bridge Rectifier atau MOSFET agar tidak memicu kebakaran.',
    },
    {
      name: 'Pasta Termal (Thermal Paste)',
      tips: 'Bersihkan pasta lama yang mengeras dengan tisu/cotton bud dan Isopropyl Alcohol (IPA) 90–99%. Oleskan pasta baru sebesar biji kacang polong di tengah die CPU/GPU. Kencangkan sekrup heatsink secara menyilang (1-2-3-4) bertahap.',
    },
    {
      name: 'Solderan Retak (Cold Solder Joint)',
      tips: 'Sering terjadi pada soket charger, jack RCA, atau kaki IC Audio yang panas. Ciri visual: timah terlihat kusam, berlubang, atau melingkari pin tanpa menempel ke pad PCB. Solusi: beri sedikit flux, panaskan solder 330–350°C hingga timah mengalir mengilap.',
    },
    {
      name: 'Kamera Termal IR & Deteksi Short PCB',
      tips: 'Saat motherboard mengalami short atau kebocoran arus, komponen yang bermasalah akan membuang energi menjadi panas (P = I²R) dan menyala terang putih/kuning di Kamera Termal (>70°C). Buka casing penutup terlebih dahulu karena kaca/logam memantulkan sinar inframerah.',
    },
  ],
  en: [
    {
      name: 'Electrolytic Capacitors (Elco)',
      tips: 'Align the white/grey minus (-) stripe on the sleeve and shorter lead with the negative PCB marking. Reverse polarity can vent or explode! Failed caps show domed tops or dried brown electrolyte.',
    },
    {
      name: 'Glass / SMD Fuse',
      tips: 'Overcurrent protector. If blown (OL on meter), NEVER bridge it with wire! Always check downstream rectifiers or MOSFETs for dead shorts before powering back on.',
    },
    {
      name: 'Thermal Compound (Paste)',
      tips: 'Remove chalky old paste using cotton swabs and 90–99% Isopropyl Alcohol (IPA). Apply a pea-sized dot on bare CPU/GPU silicon, then tighten heatsink screws gradually in an X-pattern (1-2-3-4).',
    },
    {
      name: 'Cold / Cracked Solder Joints',
      tips: 'Common on heavy or hot pins like DC jacks, RCA sockets, and audio power ICs. Look for dull grey rings around leads. Add no-clean flux and reflow at 330–350°C until shiny.',
    },
    {
      name: 'IR Thermal Imaging & Short Detection',
      tips: 'Shorted or leaky PCB components convert wasted current into localized heat (P = I²R), glowing bright white/yellow above 70°C. Always remove glass or metal covers first so IR light is not reflected.',
    },
  ],
};

export function getLocalizedComponentGuide(lang: AppLanguage): Array<{ name: string; tips: string }> {
  return COMPONENT_GUIDE_BY_LANG[lang] ?? COMPONENT_GUIDE_BY_LANG.ms;
}

export interface UiTextDictionary {
  portraitOverlay: {
    title: string;
    body: string;
    tip: string;
  };
  deviceSelect: {
    brandSub: string;
    subtitle: string;
    difficultyLabel: string;
    stockEmptyTitle: string;
    stockAlertTitle: string;
    partsRoomBtn: string;
    journalBtn: string;
    guideBtn: string;
    settingsBtn: string;
    smartphoneGroupLabel: string;
    androidTab: string;
    phone4gTab: string;
    iosTab: string;
    stepsSuffix: string;
    bestPrefix: string;
    missingPartsBadge: string;
    repairedBadge: string;
    symptomLabel: string;
    startRepairBtn: string;
    pocketGuideBadge: string;
    pocketGuideTitle: string;
    pocketGuideBody: string;
    pocketGuideCta: string;
    modeChangeTitle: string;
    modeTooltip: string;
  };
  settings: {
    title: string;
    subtitle: string;
    languageLabel: string;
    languageHint: string;
    graphicsLabel: string;
    graphicsOptions: Array<{ id: 'low' | 'medium' | 'high' | 'ultra'; label: string; desc: string }>;
    fpsLabel: string;
    fpsUnlimited: string;
    renderScaleLabel: string;
    renderScaleHint: string;
    shadowsLabel: string;
    shadowsDesc: string;
    particlesLabel: string;
    particlesDesc: string;
    fpsHudLabel: string;
    fpsHudDesc: string;
    soundLabel: string;
    soundDesc: string;
    serviceToolsLabel: string;
    serviceToolsDesc: string;
    closeBtn: string;
  };
  difficultyModal: {
    title: string;
    subtitle: string;
    randomBadge: string;
    activeLabel: string;
    maxMistakesLabel: string;
    targetHighlightLabel: string;
    targetHighlightOn: string;
    targetHighlightOff: string;
    diagnosisLabel: string;
    safetyLabel: string;
    useModeBtn: string;
  };
  guideModal: {
    badge: string;
    title: string;
    closeBtn: string;
    tabOverview: string;
    tabMultimeter: string;
    tabComponents: string;
    symptomHeading: string;
    rootCauseHeading: string;
    safetyHeading: string;
    toolsHeading: string;
    probeHeading: string;
    useCaseHeading: string;
    resultHeading: string;
  };
  sparePartsModal: {
    title: string;
    subtitle: string;
    balanceLabel: string;
    grantBtn: string;
    grantTooltip: string;
    totalStockLabel: string;
    lowStockLabel: string;
    requiredPartsTitle: string;
    allStockReady: string;
    tabCatalog: string;
    tabHistory: string;
    allCategories: string;
    stockLabel: string;
    minLabel: string;
    usedLabel: string;
    compatiblePrefix: string;
    buyOne: string;
    buyBulk: string;
    noHistory: string;
    categoryLabels: Record<string, string>;
  };
  journalModal: {
    title: string;
    subtitle: string;
    sessionsCount: string;
    exportJsonBtn: string;
    printPdfBtn: string;
    clearBtn: string;
    sessionCompleted: string;
    sessionFailed: string;
    sessionInProgress: string;
    stepsRecorded: string;
    mistakesLabel: string;
    safetyLabel: string;
    noSessionsTitle: string;
    noSessionsDesc: string;
    selectSessionPrompt: string;
    activeBadge: string;
    doneBadge: string;
    failedBadge: string;
    emptyEntries: string;
    viewFullImage: string;
    closeImagePreview: string;
    milestoneLabels: Record<string, string>;
  };
  notesPanel: {
    title: string;
    deviceLabel: string;
    closeBtn: string;
    tabFaulty: string;
    tabOrder: string;
    tabMemo: string;
    partPlaceholder: string;
    obsPlaceholder: string;
    addBtn: string;
    quickFillLabel: string;
    noFaultyNotes: string;
    statusLabels: { rusak: string; cek: string; diperbaiki: string };
    orderPlaceholder: string;
    syncChecklistBtn: string;
    noOrderNotes: string;
    memoLabel: string;
    memoPlaceholder: string;
    savedNotice: string;
  };
  hud: {
    backLabel: string;
    stepPrefix: string;
    mistakesShort: string;
    notesBtn: string;
    journalBtn: string;
    partsBtn: string;
    guideBtn: string;
    settingsBtn: string;
    hudShowBtn: string;
    hudHideBtn: string;
    xrayBtn: string;
    resetViewBtn: string;
    pcbOpenBtn: string;
    pcbCloseBtn: string;
    pcbFlipBtn: string;
    pcbUnflipBtn: string;
    cameraPresets: Record<'overview' | 'top' | 'macro' | 'angle', string>;
    activeStepLabel: string;
    hintBtn: string;
    hintSubtleLabel: string;
    hintDetailLabel: string;
    stepCompletedBadge: string;
    selectedPartLabel: string;
    noPartSelected: string;
    clickPartPrompt: string;
    faultBadge: string;
    cleanBadge: string;
    fixedBadge: string;
    safetyAlertPrefix: string;
    powerTestBtn: string;
    readyPowerTest: string;
    needCompleteSteps: string;
    multimeterModes: Record<MultimeterMode, { label: string; short: string }>;
    batteryWidget: {
      hvTitle: string;
      batteryTitle: string;
      discharged: string;
      disconnected: string;
      critical: string;
      low: string;
      healthy: string;
    };
    multimeterWidget: {
      title: string;
      waiting: string;
      beepBadge: string;
      noProbe: string;
    };
    thermalWidget: {
      title: string;
      paletteLabel: string;
      maxTemp: string;
      ambientTemp: string;
      blockedBadge: string;
      hotspotBadge: string;
      warmBadge: string;
      normalBadge: string;
      prompt: string;
    };
    failureOverlay: {
      title: string;
      body: string;
      restartBtn: string;
      backMenuBtn: string;
    };
    powerResultModal: {
      badge: string;
      beforeLabel: string;
      afterLabel: string;
      payoutTitle: string;
      baseService: string;
      zeroMistakeBonus: string;
      totalEarned: string;
      newBalance: string;
      replayBtn: string;
      menuBtn: string;
    };
    toolHotkeyPrefix: string;
    cabinetNeedPickupTitle: string;
    cabinetStagedTitle: string;
    cabinetClickDrawerHint: (drawerLabel: string) => string;
    cabinetReadyInstallHint: string;
    processLiveBadge: string;
    toolsToggleShow: string;
    toolsToggleHide: string;
    scrapePanel: {
      title: string;
      movingHint: string;
      idleHint: string;
    };
    jumperWidget: {
      title: string;
      requiredTraceLabel: string;
      selectGaugeLabel: string;
      matchedBadge: string;
      mismatchBadge: string;
      focusBtn: string;
      gaugeSpecs: Record<'0.01mm' | '0.02mm' | '0.10mm', string>;
    };
  };
  appToasts: {
    journalSnapshotSummary: string;
    journalSnapshotPrefix: string;
    journalStartedSummary: string;
    journalStartedTool: string;
    payoutFormat: (earned: string, bonus: string) => string;
    partConsumedToast: (partName: string, qty: number, balance: string) => string;
    partMissingToast: (partName: string) => string;
    emergencyGrantToast: (amount: string) => string;
    purchasedToast: (qty: number, partName: string, cost: string) => string;
    insufficientFundsToast: string;
  };
  engine: {
    toolNames: Record<ToolId, string>;
    toolPickedFromRack: (toolName: string) => string;
    readyMessage: string;
    mistakeLimitFail: (max: number) => string;
    coverBlockedWarning: string;
    coverFirstForScrews: string;
    needCoverBeforePcbOpen: string;
    needPcbOpenForFlip: string;
    needPcbFlipForTht: string;
    needPcbSeatBeforeClose: string;
    pcbOpenedToast: string;
    pcbSeatedToast: string;
    pcbFlippedToast: string;
    pcbReturnedToast: string;
    needEsdWarning: string;
    needDischargeWarning: (partName: string) => string;
    needBatteryDisconnectWarning: (partName: string) => string;
    thermalCoverWarning: (partName: string) => string;
    thermalInspectInfo: (partName: string, tempC: number, diagnosis: string) => string;
    wrongToolInspect: (partName: string, note: string) => string;
    multimeterWrongMode: (reqMode: MultimeterMode) => string;
    multimeterMeasured: (partName: string, display: string, unit: string, interp: string) => string;
    subTargetRemaining: (doneCount: number, totalCount: number, nextPartName: string) => string;
    esdSecured: string;
    dischargedSuccess: (partName: string) => string;
    batteryDisconnected: (partName: string) => string;
    batteryReconnected: (partName: string) => string;
    wrongStepTool: (stepTitle: string, reqToolName: string) => string;
    unscrewedSuccess: (partName: string) => string;
    fastenedSuccess: (partName: string) => string;
    removedCover: (partName: string) => string;
    reinstalledCover: (partName: string) => string;
    cleanedPart: (partName: string) => string;
    appliedPaste: (partName: string) => string;
    appliedGlue: (partName: string) => string;
    needCleanBeforePaste: string;
    replacedPart: (partName: string) => string;
    reflowedPart: (partName: string) => string;
    trimmedSuccess: (partName: string, lengthMm: number) => string;
    trimTooShort: (lengthMm: number) => string;
    trimTooLong: (lengthMm: number) => string;
    pullExcessTrace: (partName: string) => string;
    scrapedPad: (partName: string) => string;
    tinnedPad: (partName: string) => string;
    jumperSoldered: (partName: string, gauge: string) => string;
    epoxyApplied: (partName: string) => string;
    jumperGaugeMismatch: (selectedGauge: string, requiredGauge: string) => string;
    powerTestBlocked: string;
    powerTestSuccess: string;
    hintSubtle: (stepNum: number, focus: string, tool: string, modeNote: string) => string;
    hintDetailed: (partName: string, instruction: string) => string;
    hintFallbackCategory: string;
    hintMultimeterModeNote: (mode: MultimeterMode) => string;
    powerState: {
      hvDischargedStatus: string;
      hvChargedStatus: string;
      hvWarning: string;
      hvPsuSource: string;
      hvMonitorSource: string;
      hvAmpSource: string;
      hvInvSource: string;
      hvAdpSource: string;
      batDisconnectedStatus: string;
      batReplacedStatus: string;
      batDropStatus: string;
      batWarningPhone: string;
      batHealthyStatus: string;
      androidSource: string;
      phone4gSource: string;
      iosSource: string;
      laptopSource: string;
      pbSource: string;
    };
    journalMilestone: {
      safety_secured: (title: string) => string;
      teardown: (title: string) => string;
      diagnosis: (title: string) => string;
      repair_action: (title: string) => string;
      reassembly: (title: string) => string;
      power_test_pass: string;
      power_test_fail: (max: number) => string;
    };
    cabinet: {
      needPickupToast: (partName: string, drawerLabel: string) => string;
      pickedToTrayToast: (partName: string) => string;
      alreadyStagedToast: (partName: string) => string;
      drawerInfoToast: (drawerLabel: string) => string;
      processProbeBlack: string;
      processProbeBlackDetail: string;
      processProbeRed: string;
      processProbeRedDetail: (modeLabel: string) => string;
      processProbeHold: string;
      processDesolder: string;
      processDesolderDetail: string;
      processMountNew: string;
      processMountNewDetail: string;
      processSolderPin: (pinNum: number, totalPins: number) => string;
      processSolderPinDetail: string;
      processReflowPin: (pinNum: number, totalPins: number) => string;
      processCleanIpa: string;
      processCleanIpaDetail: string;
      processPasteSyringe: string;
      processPasteSyringeDetail: string;
      processScrew: (idx: number, total: number, isLoosen: boolean) => string;
      processDischarge: string;
      processDischargeDetail: string;
      processSpudger: string;
      processSpudgerDetail: string;
      processHeatCover: string;
      processHeatCoverDetail: string;
      processPryCover: string;
      processPryCoverDetail: string;
      processLiftCover: string;
      processApplyGlue: string;
      processApplyGlueDetail: string;
      processPressCover: string;
      processPressCoverDetail: string;
      processPullTrace: string;
      processPullTraceDetail: string;
      processApplyEpoxy: string;
      processApplyEpoxyDetail: string;
    };
  };
}

const MULTIMETER_MODE_DISPLAY: Record<AppLanguage, Record<MultimeterMode, string>> = {
  ms: {
    dc_volts: 'DC Volts (V⎓)',
    resistance: 'Rintangan (Ω)',
    continuity: 'Keterusan (🔊)',
    capacitance: 'Kapasitans (µF)',
  },
  id: {
    dc_volts: 'DC Volts (V⎓)',
    resistance: 'Resistansi (Ω)',
    continuity: 'Kontinuitas (🔊)',
    capacitance: 'Kapasitansi (µF)',
  },
  en: {
    dc_volts: 'DC Volts (V⎓)',
    resistance: 'Resistance (Ω)',
    continuity: 'Continuity (🔊)',
    capacitance: 'Capacitance (µF)',
  },
};

export const UI_TEXT: Record<AppLanguage, UiTextDictionary> = {
  ms: {
    portraitOverlay: {
      title: 'Putar Peranti ke Mod Landskap',
      body: 'Meja bengkel 3D memerlukan paparan mendatar agar alat, multimeter, dan komponen jelas dilihat.',
      tip: 'Atau aktifkan butang Skrin Penuh di telefon.',
    },
    deviceSelect: {
      brandSub: 'Bengkel Simulasi Real-Life 3D',
      subtitle: 'Pilih peranti rosak di bawah untuk melakukan diagnosis multimeter, nyahcas, & pembaikan 3D sebenar.',
      difficultyLabel: 'Mod:',
      stockEmptyTitle: 'Stok komponen kritikal habis — isi di Stor Alat Ganti',
      stockAlertTitle: 'Stok alat ganti hampir habis — semak Stor Alat Ganti',
      partsRoomBtn: 'Alat Ganti',
      journalBtn: 'Jurnal',
      guideBtn: 'Panduan',
      settingsBtn: 'Tetapan',
      smartphoneGroupLabel: 'Telefon Pintar (3 Jenis)',
      androidTab: 'Android 5G',
      phone4gTab: '4G LTE',
      iosTab: 'iPhone (iOS)',
      stepsSuffix: 'langkah',
      bestPrefix: 'Terbaik:',
      missingPartsBadge: 'Kurang',
      repairedBadge: 'Diperbaiki',
      symptomLabel: 'Gejala:',
      startRepairBtn: 'Servis 3D',
      pocketGuideBadge: 'Panduan Poket K3 & Multimeter',
      pocketGuideTitle: 'Cara Guna Multimeter & Komponen Real-Life',
      pocketGuideBody:
        'Pelajari perbezaan fungsi DC Volts, Continuity Buzzer (🔊), Ohm (Ω), & Kapasitans (µF), serta teknik nyahcas selamat elco 400V dan penyolderan.',
      pocketGuideCta: 'Buka Panduan Lengkap →',
      modeChangeTitle: 'Tukar Tahap Kesukaran',
      modeTooltip: 'Tukar Mod Kesukaran (Mudah / Normal / Sukar)',
    },
    settings: {
      title: 'Tetapan Grafik, Prestasi & Bahasa',
      subtitle: 'Tetapkan bahasa aplikasi, had FPS, dan kualiti visual untuk prestasi lancar',
      languageLabel: 'Bahasa Antaramuka & Panduan',
      languageHint: 'Menukar bahasa menu, prosedur langkah demi langkah, multimeter, dan diagnosis termal.',
      graphicsLabel: 'Pratetap Grafik 3D',
      graphicsOptions: [
        { id: 'low', label: 'Rendah (Anti-Lag)', desc: 'MSAA mati, poli ringkas, paling ringan' },
        { id: 'medium', label: 'Sederhana', desc: 'Seimbang, cahaya lembut & anti-alias' },
        { id: 'high', label: 'Tinggi (Realistik)', desc: 'Cahaya studio softbox & bayang 2K tajam' },
        { id: 'ultra', label: 'Ultra (Real-Life)', desc: 'Bayang 4K, pantulan HDR & bloom halus' },
      ],
      fpsLabel: 'Had Sasaran FPS',
      fpsUnlimited: 'Tanpa Had',
      renderScaleLabel: 'Skala Resolusi 3D (DPR)',
      renderScaleHint: 'Turunkan ke 0.75x jika terasa berat pada peranti mudah alih.',
      shadowsLabel: 'Bayang Masa Nyata (Shadows)',
      shadowsDesc: 'Matikan jika FPS jatuh di bawah 30',
      particlesLabel: 'Zarah Asap Fluks & Percikan Nyahcas',
      particlesDesc: 'Kesan visual semasa menyolder & nyahcas 400V',
      fpsHudLabel: 'Papar Kaunter FPS & Bingkai (ms)',
      fpsHudDesc: 'Pantau prestasi GPU secara langsung di sudut skrin',
      soundLabel: 'Kesan Audio Bengkel (WebAudio)',
      soundDesc: 'Bunyi beep multimeter, skru, dan desisan solder',
      serviceToolsLabel: 'Papar Alatan Servis 3D di Meja',
      serviceToolsDesc: 'Tunjukkan rak alatan servis, stesen solder, & alat kerja pada meja',
      closeBtn: 'Simpan & Tutup',
    },
    difficultyModal: {
      title: 'Tahap Kesukaran Rawak',
      subtitle: 'Setiap kes pelanggan & sesi baharu menentukan tahap kesukaran secara rawak (Mudah / Normal / Sukar).',
      randomBadge: 'Mod Rawak Aktif',
      activeLabel: 'Sedang Aktif',
      maxMistakesLabel: 'Had Kesilapan',
      targetHighlightLabel: 'Sorotan Sasaran',
      targetHighlightOn: 'Biru Berpandu',
      targetHighlightOff: 'Dimatikan (Manual)',
      diagnosisLabel: 'Diagnosis:',
      safetyLabel: 'K3 & Had:',
      useModeBtn: 'Tutup',
    },
    guideModal: {
      badge: 'Ensiklopedia Bengkel Real-Life',
      title: 'Panduan Teknisi Dunia Nyata',
      closeBtn: 'Tutup',
      tabOverview: 'Ringkasan Kes',
      tabMultimeter: 'Cara Guna Multimeter',
      tabComponents: 'Kenali Komponen & K3',
      symptomHeading: 'Gejala Real-Life',
      rootCauseHeading: 'Punca Utama Kerosakan',
      safetyHeading: 'Prosedur Keselamatan Wajib (K3)',
      toolsHeading: 'Alat Bengkel Diperlukan:',
      probeHeading: 'Sambungan Probe:',
      useCaseHeading: 'Fungsi & Kegunaan:',
      resultHeading: 'Bacaan Normal vs Rosak:',
    },
    sparePartsModal: {
      title: 'Stor Alat Ganti & Inventori',
      subtitle: 'Beli stok komponen sebelum servis — pembaikan menggunakan alat ganti secara nyata',
      balanceLabel: 'Baki Dana Bengkel',
      grantBtn: '+ Dana Kecemasan',
      grantTooltip: 'Dana Bantuan Kecemasan (+Ƶ120 zer)',
      totalStockLabel: 'Jumlah Unit Stok',
      lowStockLabel: 'Item Stok Rendah',
      requiredPartsTitle: 'Alat Ganti Diperlukan:',
      allStockReady: 'Semua stok mencukupi',
      tabCatalog: 'Katalog Alat Ganti',
      tabHistory: 'Sejarah Transaksi',
      allCategories: 'Semua',
      stockLabel: 'Stok:',
      minLabel: 'Min:',
      usedLabel: 'Diguna:',
      compatiblePrefix: 'Sesuai untuk:',
      buyOne: 'Beli 1',
      buyBulk: 'Pek',
      noHistory: 'Belum ada transaksi pembelian atau penggunaan alat ganti.',
      categoryLabels: {
        'Kapasitor & Fuse': 'Kapasitor & Fius',
        'Resistor & SMD': 'Perintang & SMD',
        'Baterai & Display': 'Bateri & Paparan',
        'Termal & Solder': 'Termal & Pateri',
      },
    },
    journalModal: {
      title: 'Jurnal & Foto Pembaikan',
      subtitle: 'Log langkah demi langkah lengkap dengan gambar meja kerja 3D sebenar',
      sessionsCount: 'sesi direkodkan',
      exportJsonBtn: 'Eksport JSON',
      printPdfBtn: 'Cetak / PDF',
      clearBtn: 'Kosongkan',
      sessionCompleted: 'Selesai',
      sessionFailed: 'Gagal K3',
      sessionInProgress: 'Sedang Berjalan',
      stepsRecorded: 'langkah direkod',
      mistakesLabel: 'kesilapan',
      safetyLabel: 'K3',
      noSessionsTitle: 'Belum Ada Jurnal Pembaikan',
      noSessionsDesc: 'Mulakan sesi servis 3D untuk merakam gambar meja kerja automatik di setiap fasa pembaikan.',
      selectSessionPrompt: 'Pilih sesi di sebelah kiri untuk melihat garis masa & gambar pembaikan.',
      activeBadge: 'Sesi Aktif',
      doneBadge: 'Selesai',
      failedBadge: 'Gagal',
      emptyEntries: 'Tiada log rakaman untuk sesi ini.',
      viewFullImage: 'Klik gambar untuk besarkan',
      closeImagePreview: 'Tutup pratonton gambar',
      milestoneLabels: {
        session_start: 'Mula Sesi',
        safety_secured: 'Keselamatan K3',
        teardown: 'Buka Casing',
        diagnosis: 'Diagnosis',
        repair_action: 'Pembaikan',
        reassembly: 'Pemasangan Semula',
        power_test_pass: 'Ujian Lulus',
        power_test_fail: 'Gagal K3',
        manual_snapshot: 'Foto Manual',
      },
    },
    notesPanel: {
      title: 'Nota Juruteknik',
      deviceLabel: 'Peranti:',
      closeBtn: 'Tutup',
      tabFaulty: 'Komponen Rosak',
      tabOrder: 'Susunan Kerja',
      tabMemo: 'Memo Bebas',
      partPlaceholder: 'Nama komponen (cth: Baterai / Elco C12)...',
      obsPlaceholder: 'Catatan simptom atau bacaan multimeter...',
      addBtn: '+ Tambah Catatan',
      quickFillLabel: 'Isi pantas dari papan kerja:',
      noFaultyNotes: 'Belum ada catatan komponen rosak untuk peranti ini.',
      statusLabels: { rusak: 'Rosak', cek: 'Perlu Semak', diperbaiki: 'Diperbaiki' },
      orderPlaceholder: 'Langkah kerja (cth: Putus bateri sebelum sentuh port)...',
      syncChecklistBtn: 'Muat Senarai Semak Pantas',
      noOrderNotes: 'Belum ada susunan kerja dicatat.',
      memoLabel: 'Memo Bengkel & Nombor Siri / Pesanan Pelanggan',
      memoPlaceholder: 'Tulis pemerhatian kerosakan, kod skru, atau peringatan khas untuk peranti ini...',
      savedNotice: 'Tersimpan automatik dalam storan pelayar',
    },
    hud: {
      backLabel: 'Menu',
      stepPrefix: 'Langkah',
      mistakesShort: 'Silap',
      notesBtn: 'Nota',
      journalBtn: 'Jurnal',
      partsBtn: 'Stok',
      guideBtn: 'Panduan',
      settingsBtn: 'Tetapan',
      hudShowBtn: 'Papar HUD',
      hudHideBtn: 'Sembunyi',
      xrayBtn: 'Cerai',
      resetViewBtn: 'Reset',
      pcbOpenBtn: 'Buka PCB',
      pcbCloseBtn: 'Pasang PCB',
      pcbFlipBtn: 'Terbalik PCB',
      pcbUnflipBtn: 'Kembalikan PCB',
      cameraPresets: {
        overview: 'Meja Penuh',
        top: 'Atas PCB',
        macro: 'Dekat Komponen',
        angle: 'Sudut 45°',
      },
      activeStepLabel: 'Prosedur Semasa',
      hintBtn: 'Petunjuk',
      hintSubtleLabel: 'Petunjuk Halus',
      hintDetailLabel: 'Petunjuk Terperinci',
      stepCompletedBadge: 'Selesai',
      selectedPartLabel: 'Komponen Dipilih',
      noPartSelected: 'Belum dipilih',
      clickPartPrompt: 'Klik mana-mana komponen 3D di atas meja untuk membaca fungsi & spes multimeter.',
      faultBadge: 'Rosak / Punca Masalah',
      cleanBadge: 'Bersih',
      fixedBadge: 'Telah Diperbaiki',
      safetyAlertPrefix: 'AMARAN K3:',
      powerTestBtn: 'Uji Nyala',
      readyPowerTest: 'Semua langkah siap — tekan Uji Nyala!',
      needCompleteSteps: 'Selesaikan semua prosedur dahulu sebelum Uji Nyala.',
      multimeterModes: {
        dc_volts: { label: 'DC Volts', short: 'V⎓' },
        resistance: { label: 'Rintangan', short: 'Ω' },
        continuity: { label: 'Keterusan', short: '🔊' },
        capacitance: { label: 'Kapasitans', short: 'µF' },
      },
      batteryWidget: {
        hvTitle: 'MUATAN KAPASITOR',
        batteryTitle: 'STATUS BATERI',
        discharged: 'Nyahcas Selamat',
        disconnected: 'FPC Terputus',
        critical: 'Kritikal / Soak',
        low: 'Rendah',
        healthy: 'Sihat',
      },
      multimeterWidget: {
        title: 'MULTIMETER DIGITAL',
        waiting: 'Menunggu ukuran',
        beepBadge: 'BEEP ♪',
        noProbe: 'Sentuh komponen dengan probe (4)',
      },
      thermalWidget: {
        title: 'KAMERA TERMAL IR',
        paletteLabel: 'Palet',
        maxTemp: 'Maks',
        ambientTemp: 'Sekitar',
        blockedBadge: 'TERHALANG PENUTUP',
        hotspotBadge: 'HOTSPOT',
        warmBadge: 'HANGAT',
        normalBadge: 'NORMAL',
        prompt: 'Arahkan Kamera Termal (7) ke mana-mana komponen PCB',
      },
      failureOverlay: {
        title: 'Melanggar Had Kesilapan K3!',
        body: 'Terlalu banyak kesilapan keselamatan atau salah alat. Dalam bengkel nyata, ini boleh merosakkan IC atau membahayakan juruteknik.',
        restartBtn: 'Ulang Semula Pembaikan',
        backMenuBtn: 'Kembali ke Senarai Peranti',
      },
      powerResultModal: {
        badge: 'Ujian Kuasa Berjaya',
        beforeLabel: 'Sebelum',
        afterLabel: 'Selepas',
        payoutTitle: 'Pendapatan Servis & Bonus K3',
        baseService: 'Upah Servis Asas',
        zeroMistakeBonus: 'Bonus Sifar Kesilapan K3',
        totalEarned: 'Jumlah Diterima',
        newBalance: 'Baki Bengkel Baharu',
        replayBtn: 'Servis Semula',
        menuBtn: 'Pilih Peranti Lain',
      },
      toolHotkeyPrefix: 'Kekunci',
      cabinetNeedPickupTitle: 'Ambil dari Almari Komponen',
      cabinetStagedTitle: 'Sedia di Talam Baharu',
      cabinetClickDrawerHint: (d) => `Klik laci "${d}" pada almari di kiri meja`,
      cabinetReadyInstallHint: 'Komponen sudah di talam — klik sasaran pada peranti',
      processLiveBadge: 'PROSES BAIK PULIH 3D',
      toolsToggleShow: 'Alatan Servis: Papar',
      toolsToggleHide: 'Alatan Servis: Sembunyi',
      scrapePanel: {
        title: 'Kikis Lapisan Masking Pad',
        movingHint: 'Mengikis lapisan pelindung hingga terdedah kuprum berkilat...',
        idleHint: 'Sentuh & seret ulang-alik di atas dua pad yang terputus',
      },
      jumperWidget: {
        title: 'Pilihan Wayar Jumper',
        requiredTraceLabel: 'Saiz Litar Sasaran',
        selectGaugeLabel: 'Pilih Diameter Kawat',
        matchedBadge: 'SAIZ TEPAT — SEDIA PATERI',
        mismatchBadge: 'SAIZ TIDAK PADAN',
        focusBtn: 'Fokus Pad',
        gaugeSpecs: {
          '0.01mm': 'Data MIPI Halus',
          '0.02mm': 'Isyarat & VBUS',
          '0.10mm': 'Laluan Kuasa',
        },
      },
    },
    appToasts: {
      journalSnapshotSummary: 'Foto manual meja kerja dirakam oleh juruteknik.',
      journalSnapshotPrefix: 'Foto Manual',
      journalStartedSummary: 'Sesi pembaikan dimulakan pada meja kerja ESD.',
      journalStartedTool: 'Inspeksi Awal',
      payoutFormat: (earned, bonus) => `Servis selesai! +${earned}${bonus ? ` (termasuk Bonus K3 +${bonus})` : ''}`,
      partConsumedToast: (name, qty, balance) => `Alat ganti diguna: ${name} (baki ${qty}) · Baki ${balance}`,
      partMissingToast: (name) => `Stok ${name} habis! Beli dahulu di Stor Alat Ganti (butang Stok).`,
      emergencyGrantToast: (amount) => `Dana Bantuan Kecemasan +${amount} dimasukkan ke akaun bengkel.`,
      purchasedToast: (qty, name, cost) => `Berjaya beli ${qty}× ${name} (${cost}).`,
      insufficientFundsToast: 'Baki dana bengkel tidak mencukupi!',
    },
    engine: {
      toolNames: {
        inspect: 'Spudger / Inspeksi',
        screwdriver: 'Pemutar Skru',
        safety: 'Safety K3',
        multimeter: 'Multimeter',
        solder: 'Solder & Fluks',
        hot_air: 'Hot Air Blower',
        thermal: 'Berus IPA / Pes Termal',
        thermal_cam: 'Kamera Termal IR',
        cutter: 'Pemotong Kaki (Cutter)',
        sucker: 'Penyedut Timah (Sucker)',
      },
      toolPickedFromRack: (name) => `Alat servis diambil dari rak: ${name}`,
      readyMessage: 'Meja kerja 3D sedia. Ikut langkah pembaikan di panel kiri atas.',
      mistakeLimitFail: (max) => `Had ${max} kesilapan dicapai! Mulakan semula sesi untuk berlatih prosedur K3.`,
      coverBlockedWarning: 'Buka penutup luar peranti dahulu sebelum menyentuh komponen dalaman!',
      coverFirstForScrews: 'Buka penutup luar dahulu sebelum membuka skru rangka dalaman!',
      needCoverBeforePcbOpen: 'Buka penutup luar dahulu sebelum mengeluarkan PCB dari casis!',
      needPcbOpenForFlip: 'Tekan "Buka PCB" dahulu sebelum menterbalikkan papan litar!',
      needPcbFlipForTht: 'Komponen THT dipateri dari bahagian bawah PCB! Tekan "Buka PCB" lalu "Terbalik PCB" dahulu.',
      needPcbSeatBeforeClose: 'Kembalikan & pasang semula PCB ke kedudukan asal ("Kembalikan PCB" -> "Pasang PCB") sebelum menutup casis atau Uji Nyala!',
      pcbOpenedToast: 'PCB diangkat keluar dari casis — sedia untuk diterbalikkan atau diperiksa.',
      pcbSeatedToast: 'PCB dipasang semula dengan kemas pada dudukan casis.',
      pcbFlippedToast: 'PCB diterbalikkan — jalur tembaga bawah kini menghadap atas untuk pateri/potong kaki THT.',
      pcbReturnedToast: 'PCB dikembalikan ke kedudukan atas yang tegak.',
      needEsdWarning: 'Pasang gelang anti-statik ESD (alat 3) terlebih dahulu sebelum membongkar!',
      needDischargeWarning: (p) => `BAHAYA VOLTAN TINGGI pada ${p}! Guna alat Safety K3 (3) untuk Nyahcas dahulu!`,
      needBatteryDisconnectWarning: (p) => `AMARAN K3: Putuskan penyambung bateri (alat 3) dahulu sebelum menyentuh ${p}!`,
      thermalCoverWarning: (p) => `Kamera Termal pada ${p}: Penutup memantul sinar IR — buka penutup dahulu!`,
      thermalInspectInfo: (p, t, d) => `Imbasan IR ${p} (${t.toFixed(1)}°C): ${d}`,
      wrongToolInspect: (p, n) => `${p} — ${n}`,
      multimeterWrongMode: (m) =>
        `Tukar julat Multimeter ke mode ${MULTIMETER_MODE_DISPLAY.ms[m]} di widget sebelah kanan dahulu!`,
      multimeterMeasured: (p, d, u, i) => `Multimeter ${p}: ${d} ${u} — ${i}`,
      subTargetRemaining: (done, total, nextPartName) =>
        `(${done}/${total}) Seterusnya: ${nextPartName}`,
      esdSecured: 'Gelang anti-statik ESD dipasang & dibumikan ke meja kerja dengan selamat.',
      dischargedSuccess: (p) => `Muatan ${p} dinyahcas dengan selamat! Voltan turun ke <1V DC.`,
      batteryDisconnected: (p) => `Penyambung FPC ${p} diputuskan dengan selamat.`,
      batteryReconnected: (p) => `Penyambung FPC ${p} dipasang semula dengan kukuh!`,
      wrongStepTool: (stepTitle, reqToolName) => `Langkah "${stepTitle}" memerlukan alat ${reqToolName}.`,
      unscrewedSuccess: (p) => `${p} dibuka dan disusun di atas matras magnetik.`,
      fastenedSuccess: (p) => `${p} diketatkan semula dengan tork seimbang.`,
      removedCover: (p) => `${p} dibuka dengan berhati-hati.`,
      reinstalledCover: (p) => `${p} dipasang semula dengan kemas.`,
      cleanedPart: (p) => `${p} dibersihkan dengan IPA 99% sehingga bebas habuk/kakisan.`,
      appliedPaste: (p) => `Pes termal baharu disapu rata pada ${p}.`,
      appliedGlue: (p) => `Gam bingkai B-7000 disapu rata di sekeliling bingkai untuk ${p}.`,
      needCleanBeforePaste: 'Bersihkan sisa pes lama / habuk pada die dahulu sebelum menyapu pes baharu!',
      replacedPart: (p) => `${p} diganti baharu dengan pateri berkilat & kukuh!`,
      reflowedPart: (p) => `Pateri semula (reflow) kaki ${p} selesai — sambungan kukuh & berkilat!`,
      trimmedSuccess: (p, mm) => `Semua kaki panjang ${p} dipotong kemas pada ${mm.toFixed(1)} mm di atas timah gunung!`,
      trimTooShort: (mm) => `Panjang ${mm.toFixed(1)} mm terlalu pendek — risiko meretakkan timah gunung! Laraskan ke 1.0–2.0 mm.`,
      trimTooLong: (mm) => `Panjang ${mm.toFixed(1)} mm masih terlalu panjang — risiko pintasan casing! Laraskan ke 1.0–2.0 mm.`,
      pullExcessTrace: (p) => `Cebisan litar terputus yang terlebih pada ${p} dicabut kemas!`,
      scrapedPad: (p) => `Lapisan masking pad ${p} dikikis hingga terdedah tembaga berkilat!`,
      tinnedPad: (p) => `Pad terputus pada ${p} berjaya ditimah sedikit dengan kemas!`,
      jumperSoldered: (p, gauge) => `Wayar jumper ${gauge} disambung kemas pada kedua-dua pad ${p}!`,
      epoxyApplied: (p) => `Epoxy UV pelindung disapu rata di atas jumper ${p} untuk perlindungan kekal!`,
      jumperGaugeMismatch: (sel, req) => `Saiz wayar ${sel} tidak padan dengan litar! Pilih saiz ${req} pada panel Wayar Jumper dahulu.`,
      powerTestBlocked: 'Selesaikan semua langkah pemasangan semula sebelum menekan Uji Nyala!',
      powerTestSuccess: 'Ujian kuasa berjaya! Peranti kembali normal sepenuhnya.',
      hintSubtle: (num, focus, tool, modeNote) =>
        `Langkah ${num}: Fokus pada kategori ${focus}. Semak penggunaan alat ${tool}${modeNote}.`,
      hintDetailed: (partName, instruction) => `Sasarkan komponen "${partName}". ${instruction}`,
      hintFallbackCategory: 'Komponen Sasaran',
      hintMultimeterModeNote: (m) => ` (mode ${MULTIMETER_MODE_DISPLAY.ms[m]})`,
      powerState: {
        hvDischargedStatus: 'Nyahcas Selamat',
        hvChargedStatus: 'Voltan Tinggi Berbahaya',
        hvWarning: 'Kapasitor masih menyimpan muatan! WAJIB Nyahcas sebelum menyentuh PCB.',
        hvPsuSource: 'Elco Primer 400V SMPS',
        hvMonitorSource: 'Elco Primer Board LIPS',
        hvAmpSource: 'Elco Bekalan ±25V',
        hvInvSource: 'Kapasitor Bas DC 400V Inverter',
        hvAdpSource: 'Elco Primer 400V Adapter',
        batDisconnectedStatus: 'FPC Terputus (Selamat)',
        batReplacedStatus: 'Sel Baharu Dipasang',
        batDropStatus: 'Voltan Drop / Service',
        batWarningPhone: 'Putuskan soket bateri dahulu sebelum menyentuh board lain!',
        batHealthyStatus: 'Bekalan 3-Cell Normal',
        androidSource: 'Bateri Li-Po Android 4500mAh',
        phone4gSource: 'Bateri Li-Ion 4G 4000mAh',
        iosSource: 'Bateri L-Shape iPhone 4422mAh',
        laptopSource: 'Bateri 3-Cell 11.4V',
        pbSource: 'Pek Li-Po Powerbank 20,000mAh',
      },
      journalMilestone: {
        safety_secured: (t) => `Prosedur keselamatan K3 diselesaikan: ${t}.`,
        teardown: (t) => `Pembongkaran mekanikal selesai: ${t}.`,
        diagnosis: (t) => `Pengukuran diagnostik direkodkan: ${t}.`,
        repair_action: (t) => `Tindakan pembaikan utama selesai: ${t}.`,
        reassembly: (t) => `Pemasangan semula selesai: ${t}.`,
        power_test_pass: 'Ujian nyala & pengesahan pasca-servis berjaya.',
        power_test_fail: (max) => `Sesi dihentikan selepas mencapai had ${max} kesilapan keselamatan.`,
      },
      cabinet: {
        needPickupToast: (p, d) => `Ambil ${p} daripada Almari Komponen (${d}) yang bercahaya dahulu!`,
        pickedToTrayToast: (p) => `${p} diambil ke Talam Baharu! Kini klik komponen sasaran pada peranti.`,
        alreadyStagedToast: (p) => `${p} sudah tersedia di atas talam — terus klik sasaran pada peranti.`,
        drawerInfoToast: (d) => `Almari Komponen: ${d}`,
        processProbeBlack: 'Fasa 1/3 · Probe Hitam (- COM)',
        processProbeBlackDetail: 'Menyentuh pad Ground / terminal Negatif (-) dengan teliti...',
        processProbeRed: 'Fasa 2/3 · Probe Merah (+ VΩmA)',
        processProbeRedDetail: (m) => `Menyentuh pin Positif (+) & membaca nilai ${m}...`,
        processProbeHold: 'Fasa 3/3 · Bacaan Stabil',
        processDesolder: 'Fasa 1/3 · Menyahpateri Komponen Rosak',
        processDesolderDetail: 'Memanaskan kaki pateri lama (350°C) & menanggalkan unit rosak...',
        processMountNew: 'Fasa 2/3 · Memasang Komponen Baharu',
        processMountNewDetail: 'Memindahkan alat ganti baharu dari Talam ke papan PCB...',
        processSolderPin: (i, n) => `Fasa 3/3 · Memateri Kaki Pin ${i}/${n}`,
        processSolderPinDetail: 'Menyalurkan timah 0.8mm & fluks rosin sehingga sambungan berkilat...',
        processReflowPin: (i, n) => `Memateri Semula Pin ${i}/${n} (350°C)`,
        processCleanIpa: 'Membersihkan dengan IPA 99%',
        processCleanIpaDetail: 'Memberus oksidasi, sisa pes lama & habuk hingga bersih...',
        processPasteSyringe: 'Menyapu Pes Termal Baharu',
        processPasteSyringeDetail: 'Menekan picagari pes termal tepat di tengah die CPU...',
        processScrew: (i, n, isLoosen) => `${isLoosen ? 'Membuka' : 'Mengetatkan'} Skru ${i}/${n}`,
        processDischarge: 'Menyahcas Voltan Tinggi',
        processDischargeDetail: 'Merapatkan probe perintang 2.2kΩ merentasi terminal + dan -...',
        processSpudger: 'Mengumpil / Memasang Penyambung',
        processSpudgerDetail: 'Menggunakan spudger nilon ESD dengan berhati-hati...',
        processHeatCover: 'Fasa 1/3 · Memanas Gam Tepi Penutup',
        processHeatCoverDetail: 'Melembutkan pelekat keliling penutup (70°C)...',
        processPryCover: 'Fasa 2/3 · Membuka Klip & Pelekat Keliling',
        processPryCoverDetail: 'Meluncurkan pick plastik mengelilingi keempat-empat sisi bingkai...',
        processLiftCover: 'Fasa 3/3 · Mengangkat Penutup ke Tepi',
        processApplyGlue: 'Menyapu Gam Bingkai B-7000 Keliling',
        processApplyGlueDetail: 'Menarik garisan gam halus tepat di atas bibir bingkai casis...',
        processPressCover: 'Menekan & Merapatkan Penutup Telefon',
        processPressCoverDetail: 'Menekap kesemua bucu & klip bingkai hingga rapat rata...',
        processPullTrace: 'Mencabut Litar Terputus yang Terlebih',
        processPullTraceDetail: 'Menarik keluar cebisan kuprum yang terkoyak secara berhati-hati...',
        processApplyEpoxy: 'Menyapu Epoxy UV Pelindung Jumper',
        processApplyEpoxyDetail: 'Menutup wayar jumper & pad terdedah dengan resin epoxy pelindung...',
      },
    },
  },

  id: {
    portraitOverlay: {
      title: 'Putar Perangkat ke Mode Lanskap',
      body: 'Meja kerja perbaikan 3D dirancang untuk tampilan horizontal agar alat, multimeter, dan komponen terlihat jelas.',
      tip: 'Atau aktifkan tombol Layar Penuh di HP.',
    },
    deviceSelect: {
      brandSub: 'Bengkel Simulasi Real-Life 3D',
      subtitle: 'Pilih barang elektronik rusak di bawah untuk melakukan diagnosa multimeter, discharge, & perbaikan 3D nyata.',
      difficultyLabel: 'Mode:',
      stockEmptyTitle: 'Stok komponen kritis habis — isi di Ruang Sparepart',
      stockAlertTitle: 'Stok sparepart menipis — cek Ruang Sparepart',
      partsRoomBtn: 'Sparepart',
      journalBtn: 'Jurnal',
      guideBtn: 'Panduan',
      settingsBtn: 'Pengaturan',
      smartphoneGroupLabel: 'Smartphone (3 Pilihan)',
      androidTab: 'Android 5G',
      phone4gTab: '4G LTE',
      iosTab: 'iPhone (iOS)',
      stepsSuffix: 'langkah',
      bestPrefix: 'Terbaik:',
      missingPartsBadge: 'Kurang',
      repairedBadge: 'Diperbaiki',
      symptomLabel: 'Gejala:',
      startRepairBtn: 'Servis 3D',
      pocketGuideBadge: 'Panduan Saku K3 & Multimeter',
      pocketGuideTitle: 'Cara Pakai Multimeter & Komponen Real-Life',
      pocketGuideBody:
        'Pelajari perbedaan fungsi DC Volts, Continuity Buzzer (🔊), Ohm (Ω), & Capacitance (µF), plus teknik aman discharge elco 400V dan solder ulang.',
      pocketGuideCta: 'Buka Panduan Lengkap →',
      modeChangeTitle: 'Ubah Tingkat Kesulitan',
      modeTooltip: 'Ubah Mode Kesulitan (Mudah / Normal / Sulit)',
    },
    settings: {
      title: 'Pengaturan Grafik, Performa & Bahasa',
      subtitle: 'Atur bahasa antarmuka, batas FPS, dan kualitas visual agar gameplay lancar anti-lag',
      languageLabel: 'Bahasa Aplikasi & Panduan',
      languageHint: 'Mengubah bahasa menu, langkah perbaikan, pembacaan multimeter, dan kamera termal.',
      graphicsLabel: 'Preset Grafik 3D',
      graphicsOptions: [
        { id: 'low', label: 'Rendah (Anti-Lag)', desc: 'MSAA mati, poli sederhana, paling ringan' },
        { id: 'medium', label: 'Sedang', desc: 'Seimbang, cahaya lembut & anti-alias' },
        { id: 'high', label: 'Tinggi (Realistis)', desc: 'Cahaya studio softbox & bayangan 2K tajam' },
        { id: 'ultra', label: 'Ultra (Real-Life)', desc: 'Bayangan 4K, pantulan HDR & bloom halus' },
      ],
      fpsLabel: 'Batas Target FPS',
      fpsUnlimited: 'Tanpa Batas',
      renderScaleLabel: 'Skala Resolusi 3D (DPR)',
      renderScaleHint: 'Turunkan ke 0.75x jika perangkat terasa berat saat memutar kamera.',
      shadowsLabel: 'Bayangan Real-Time (Shadows)',
      shadowsDesc: 'Matikan jika FPS turun di bawah 30',
      particlesLabel: 'Partikel Asap Flux & Percikan Discharge',
      particlesDesc: 'Efek visual saat menyolder & mengosongkan elco 400V',
      fpsHudLabel: 'Tampilkan Counter FPS & Frame Time (ms)',
      fpsHudDesc: 'Pantau performa GPU secara langsung di sudut layar',
      soundLabel: 'Efek Audio Bengkel (WebAudio)',
      soundDesc: 'Bunyi beep multimeter, sekrup, dan desis solder',
      serviceToolsLabel: 'Tampilkan Alat Servis 3D di Meja',
      serviceToolsDesc: 'Tampilkan rak alat servis, stasiun solder, & alat kerja di meja',
      closeBtn: 'Simpan & Tutup',
    },
    difficultyModal: {
      title: 'Tingkat Kesulitan Acak',
      subtitle: 'Setiap order pelanggan & sesi servis menentukan tingkat kesulitan secara acak (Mudah / Normal / Sulit).',
      randomBadge: 'Mode Acak Aktif',
      activeLabel: 'Sedang Aktif',
      maxMistakesLabel: 'Batas Kesalahan',
      targetHighlightLabel: 'Sorotan Target',
      targetHighlightOn: 'Biru Terpandu',
      targetHighlightOff: 'Dimatikan (Manual)',
      diagnosisLabel: 'Diagnosa:',
      safetyLabel: 'K3 & Batas:',
      useModeBtn: 'Tutup',
    },
    guideModal: {
      badge: 'Ensiklopedia Bengkel Real-Life',
      title: 'Panduan Teknisi Dunia Nyata',
      closeBtn: 'Tutup',
      tabOverview: 'Ringkasan Kasus',
      tabMultimeter: 'Cara Pakai Multimeter',
      tabComponents: 'Kenali Komponen & K3',
      symptomHeading: 'Gejala Real-Life',
      rootCauseHeading: 'Akar Penyebab Kerusakan',
      safetyHeading: 'Prosedur Keselamatan Wajib (K3)',
      toolsHeading: 'Alat Bengkel yang Dibutuhkan:',
      probeHeading: 'Colok Probe:',
      useCaseHeading: 'Fungsi & Cara Pakai:',
      resultHeading: 'Bacaan Normal vs Rusak:',
    },
    sparePartsModal: {
      title: 'Ruang Sparepart & Inventaris',
      subtitle: 'Beli stok komponen sebelum servis — perbaikan mengonsumsi sparepart secara nyata',
      balanceLabel: 'Saldo Bengkel',
      grantBtn: '+ Dana Darurat',
      grantTooltip: 'Dana Bantuan Darurat (+Ƶ120 zer)',
      totalStockLabel: 'Total Unit Stok',
      lowStockLabel: 'Item Stok Menipis',
      requiredPartsTitle: 'Kebutuhan Part:',
      allStockReady: 'Semua stok siap',
      tabCatalog: 'Katalog Sparepart',
      tabHistory: 'Riwayat Transaksi',
      allCategories: 'Semua',
      stockLabel: 'Stok:',
      minLabel: 'Min:',
      usedLabel: 'Terpakai:',
      compatiblePrefix: 'Cocok untuk:',
      buyOne: 'Beli 1',
      buyBulk: 'Paket',
      noHistory: 'Belum ada transaksi pembelian atau pemakaian sparepart.',
      categoryLabels: {
        'Kapasitor & Fuse': 'Kapasitor & Fuse',
        'Resistor & SMD': 'Resistor & SMD',
        'Baterai & Display': 'Baterai & Display',
        'Termal & Solder': 'Termal & Solder',
      },
    },
    journalModal: {
      title: 'Jurnal & Foto Perbaikan',
      subtitle: 'Log langkah demi langkah lengkap dengan screenshot meja kerja 3D nyata',
      sessionsCount: 'sesi tersimpan',
      exportJsonBtn: 'Ekspor JSON',
      printPdfBtn: 'Cetak / PDF',
      clearBtn: 'Bersihkan',
      sessionCompleted: 'Selesai',
      sessionFailed: 'Gagal K3',
      sessionInProgress: 'Berlangsung',
      stepsRecorded: 'langkah terekam',
      mistakesLabel: 'kesalahan',
      safetyLabel: 'K3',
      noSessionsTitle: 'Belum Ada Jurnal Perbaikan',
      noSessionsDesc: 'Mulai sesi servis 3D untuk merekam screenshot meja kerja otomatis di setiap fase perbaikan.',
      selectSessionPrompt: 'Pilih sesi di sebelah kiri untuk melihat linimasa & foto perbaikan.',
      activeBadge: 'Sesi Aktif',
      doneBadge: 'Selesai',
      failedBadge: 'Gagal',
      emptyEntries: 'Belum ada log rekaman pada sesi ini.',
      viewFullImage: 'Klik foto untuk perbesar',
      closeImagePreview: 'Tutup pratinjau foto',
      milestoneLabels: {
        session_start: 'Mulai Sesi',
        safety_secured: 'Keselamatan K3',
        teardown: 'Pembongkaran',
        diagnosis: 'Diagnosa',
        repair_action: 'Perbaikan',
        reassembly: 'Pemasangan Ulang',
        power_test_pass: 'Uji Nyala Lulus',
        power_test_fail: 'Gagal K3',
        manual_snapshot: 'Foto Manual',
      },
    },
    notesPanel: {
      title: 'Catatan Teknisi',
      deviceLabel: 'Perangkat:',
      closeBtn: 'Tutup',
      tabFaulty: 'Bagian Rusak',
      tabOrder: 'Urutan Servis',
      tabMemo: 'Memo Bebas',
      partPlaceholder: 'Nama komponen (misal: Baterai / Elco C12)...',
      obsPlaceholder: 'Catatan gejala atau hasil ukur multimeter...',
      addBtn: '+ Tambah Catatan',
      quickFillLabel: 'Isi cepat dari komponen meja kerja:',
      noFaultyNotes: 'Belum ada catatan komponen rusak untuk perangkat ini.',
      statusLabels: { rusak: 'Rusak', cek: 'Perlu Cek', diperbaiki: 'Diperbaiki' },
      orderPlaceholder: 'Langkah kerja (misal: Lepas baterai sebelum sentuh port)...',
      syncChecklistBtn: 'Muat Checklist Cepat',
      noOrderNotes: 'Belum ada urutan servis yang dicatat.',
      memoLabel: 'Memo Bengkel & Nomor Seri / Pesan Pelanggan',
      memoPlaceholder: 'Tulis observasi kerusakan, ukuran sekrup, atau pengingat khusus perangkat ini...',
      savedNotice: 'Tersimpan otomatis di penyimpanan browser',
    },
    hud: {
      backLabel: 'Menu',
      stepPrefix: 'Langkah',
      mistakesShort: 'Salah',
      notesBtn: 'Catatan',
      journalBtn: 'Jurnal',
      partsBtn: 'Stok',
      guideBtn: 'Panduan',
      settingsBtn: 'Setelan',
      hudShowBtn: 'Tampil HUD',
      hudHideBtn: 'Sembunyi',
      xrayBtn: 'Urai',
      resetViewBtn: 'Reset',
      pcbOpenBtn: 'Buka PCB',
      pcbCloseBtn: 'Pasang PCB',
      pcbFlipBtn: 'Terbalik PCB',
      pcbUnflipBtn: 'Kembalikan PCB',
      cameraPresets: {
        overview: 'Meja Penuh',
        top: 'Atas PCB',
        macro: 'Dekat Part',
        angle: 'Sudut 45°',
      },
      activeStepLabel: 'Prosedur Aktif',
      hintBtn: 'Petunjuk',
      hintSubtleLabel: 'Petunjuk Halus',
      hintDetailLabel: 'Petunjuk Lengkap',
      stepCompletedBadge: 'Selesai',
      selectedPartLabel: 'Komponen Dipilih',
      noPartSelected: 'Belum dipilih',
      clickPartPrompt: 'Klik komponen 3D mana saja di meja kerja untuk melihat fungsi & spek multimeter.',
      faultBadge: 'Rusak / Akar Masalah',
      cleanBadge: 'Bersih',
      fixedBadge: 'Sudah Diperbaiki',
      safetyAlertPrefix: 'PERINGATAN K3:',
      powerTestBtn: 'Uji Nyala',
      readyPowerTest: 'Semua langkah siap — tekan Uji Nyala!',
      needCompleteSteps: 'Selesaikan semua prosedur dahulu sebelum Uji Nyala.',
      multimeterModes: {
        dc_volts: { label: 'DC Volts', short: 'V⎓' },
        resistance: { label: 'Resistansi', short: 'Ω' },
        continuity: { label: 'Kontinuitas', short: '🔊' },
        capacitance: { label: 'Kapasitansi', short: 'µF' },
      },
      batteryWidget: {
        hvTitle: 'MUATAN KAPASITOR',
        batteryTitle: 'STATUS BATERAI',
        discharged: 'Aman Terkosongkan',
        disconnected: 'FPC Terputus',
        critical: 'Kritis / Soak',
        low: 'Lemah',
        healthy: 'Sehat',
      },
      multimeterWidget: {
        title: 'MULTIMETER DIGITAL',
        waiting: 'Menunggu pengukuran',
        beepBadge: 'BEEP ♪',
        noProbe: 'Sentuh komponen dengan probe (4)',
      },
      thermalWidget: {
        title: 'KAMERA TERMAL IR',
        paletteLabel: 'Palet',
        maxTemp: 'Maks',
        ambientTemp: 'Ruang',
        blockedBadge: 'TERHALANG CASING',
        hotspotBadge: 'HOTSPOT',
        warmBadge: 'HANGAT',
        normalBadge: 'NORMAL',
        prompt: 'Arahkan Kamera Termal (7) ke komponen PCB mana saja',
      },
      failureOverlay: {
        title: 'Melewati Batas Kesalahan K3!',
        body: 'Terlalu banyak pelanggaran keselamatan atau salah alat. Di bengkel nyata, hal ini bisa merusak IC atau membahayakan teknisi.',
        restartBtn: 'Ulangi Perbaikan',
        backMenuBtn: 'Kembali ke Daftar Perangkat',
      },
      powerResultModal: {
        badge: 'Uji Nyala Berhasil',
        beforeLabel: 'Sebelum',
        afterLabel: 'Sesudah',
        payoutTitle: 'Pendapatan Servis & Bonus K3',
        baseService: 'Biaya Jasa Servis',
        zeroMistakeBonus: 'Bonus Nol Kesalahan K3',
        totalEarned: 'Total Diterima',
        newBalance: 'Saldo Bengkel Baru',
        replayBtn: 'Servis Ulang',
        menuBtn: 'Pilih Perangkat Lain',
      },
      toolHotkeyPrefix: 'Tombol',
      cabinetNeedPickupTitle: 'Ambil dari Lemari Komponen',
      cabinetStagedTitle: 'Siap di Baki Baru',
      cabinetClickDrawerHint: (d) => `Klik laci "${d}" pada lemari di kiri meja`,
      cabinetReadyInstallHint: 'Komponen siap di baki — klik target pada perangkat',
      processLiveBadge: 'PROSES PERBAIKAN 3D',
      toolsToggleShow: 'Alat Servis: Tampil',
      toolsToggleHide: 'Alat Servis: Sembunyi',
      scrapePanel: {
        title: 'Kikis Lapisan Masking Pad',
        movingHint: 'Mengikis cat solder mask hingga tampak tembaga mengilap...',
        idleHint: 'Sentuh & geser bolak-balik di atas kedua pad yang putus',
      },
      jumperWidget: {
        title: 'Pilih Kawat Jumper',
        requiredTraceLabel: 'Ukuran Jalur Target',
        selectGaugeLabel: 'Pilih Diameter Kawat',
        matchedBadge: 'UKURAN TEPAT — SIAP SOLDER',
        mismatchBadge: 'UKURAN TIDAK SESUAI',
        focusBtn: 'Fokus Pad',
        gaugeSpecs: {
          '0.01mm': 'Jalur Data MIPI',
          '0.02mm': 'Jalur Sinyal VBUS',
          '0.10mm': 'Jalur Daya Utama',
        },
      },
    },
    appToasts: {
      journalSnapshotSummary: 'Foto manual meja kerja direkam oleh teknisi.',
      journalSnapshotPrefix: 'Foto Manual',
      journalStartedSummary: 'Sesi perbaikan dimulai di meja kerja ESD.',
      journalStartedTool: 'Inspeksi Awal',
      payoutFormat: (earned, bonus) => `Servis selesai! +${earned}${bonus ? ` (termasuk Bonus K3 +${bonus})` : ''}`,
      partConsumedToast: (name, qty, balance) => `Sparepart dipakai: ${name} (sisa ${qty}) · Saldo ${balance}`,
      partMissingToast: (name) => `Stok ${name} habis! Beli dahulu di Ruang Sparepart (tombol Stok).`,
      emergencyGrantToast: (amount) => `Dana Bantuan Darurat +${amount} masuk ke saldo bengkel.`,
      purchasedToast: (qty, name, cost) => `Berhasil beli ${qty}× ${name} (${cost}).`,
      insufficientFundsToast: 'Saldo bengkel tidak mencukupi!',
    },
    engine: {
      toolNames: {
        inspect: 'Spudger / Inspeksi',
        screwdriver: 'Obeng Presisi',
        safety: 'Safety K3',
        multimeter: 'Multimeter',
        solder: 'Solder & Flux',
        hot_air: 'Hot Air Blower',
        thermal: 'Kuas IPA / Pasta Termal',
        thermal_cam: 'Kamera Termal IR',
        cutter: 'Tang Potong Kaki (Cutter)',
        sucker: 'Penyedot Timah (Sucker)',
      },
      toolPickedFromRack: (name) => `Alat servis diambil dari rak: ${name}`,
      readyMessage: 'Meja kerja 3D siap. Ikuti langkah perbaikan di panel kiri atas.',
      mistakeLimitFail: (max) => `Batas ${max} kesalahan tercapai! Mulai ulang sesi untuk melatih prosedur K3.`,
      coverBlockedWarning: 'Buka casing penutup luar terlebih dahulu sebelum menyentuh komponen dalam!',
      coverFirstForScrews: 'Buka casing penutup luar terlebih dahulu sebelum melepas sekrup rangka dalam!',
      needCoverBeforePcbOpen: 'Buka casing penutup luar terlebih dahulu sebelum mengangkat PCB!',
      needPcbOpenForFlip: 'Tekan "Buka PCB" terlebih dahulu sebelum membalik papan PCB!',
      needPcbFlipForTht: 'Komponen THT wajib disolder dari sisi bawah PCB! Tekan "Buka PCB" lalu "Terbalik PCB" dahulu.',
      needPcbSeatBeforeClose: 'Kembalikan dan pasang PCB ke dudukan semula ("Kembalikan PCB" -> "Pasang PCB") sebelum menutup casing atau Uji Nyala!',
      pcbOpenedToast: 'PCB diangkat keluar dari sasis — kini dapat dibalik untuk akses jalur bawah.',
      pcbSeatedToast: 'PCB terpasang kembali dengan rata di dudukan sasis.',
      pcbFlippedToast: 'PCB dibalik menghadap bawah ke atas — sisi solder THT kini terbuka jelas!',
      pcbReturnedToast: 'PCB dikembalikan ke posisi tegak menghadap atas.',
      needEsdWarning: 'Pasang gelang anti-statis ESD (alat 3) dahulu sebelum membongkar!',
      needDischargeWarning: (p) => `BAHAYA TEGANGAN TINGGI pada ${p}! Pakai Safety K3 (3) untuk Discharge dahulu!`,
      needBatteryDisconnectWarning: (p) => `PERINGATAN K3: Putus konektor baterai (alat 3) dulu sebelum menyentuh ${p}!`,
      thermalCoverWarning: (p) => `Kamera Termal pada ${p}: Casing memantulkan sinar IR — buka penutup dahulu!`,
      thermalInspectInfo: (p, t, d) => `Pindai IR ${p} (${t.toFixed(1)}°C): ${d}`,
      wrongToolInspect: (p, n) => `${p} — ${n}`,
      multimeterWrongMode: (m) =>
        `Pindahkan dial Multimeter ke mode ${MULTIMETER_MODE_DISPLAY.id[m]} di widget kanan dahulu!`,
      multimeterMeasured: (p, d, u, i) => `Multimeter ${p}: ${d} ${u} — ${i}`,
      subTargetRemaining: (done, total, nextPartName) =>
        `(${done}/${total}) Selanjutnya: ${nextPartName}`,
      esdSecured: 'Gelang anti-statis ESD terpasang dan terhubung aman ke ground meja.',
      dischargedSuccess: (p) => `Muatan ${p} dikosongkan dengan aman! Tegangan turun ke <1V DC.`,
      batteryDisconnected: (p) => `Konektor FPC ${p} berhasil diputus dengan aman.`,
      batteryReconnected: (p) => `Konektor FPC ${p} terpasang kembali dengan rapat!`,
      wrongStepTool: (stepTitle, reqToolName) => `Langkah "${stepTitle}" membutuhkan alat ${reqToolName}.`,
      unscrewedSuccess: (p) => `${p} dibuka dan disusun di atas matras magnetik.`,
      fastenedSuccess: (p) => `${p} dikencangkan kembali dengan torsi seimbang.`,
      removedCover: (p) => `${p} dilepas dengan hati-hati.`,
      reinstalledCover: (p) => `${p} dipasang kembali dengan rapat.`,
      cleanedPart: (p) => `${p} dibersihkan dengan IPA 99% hingga bebas debu/korosi.`,
      appliedPaste: (p) => `Pasta termal baru dioleskan merata pada ${p}.`,
      appliedGlue: (p) => `Lem B-7000 dioleskan melingkar di tepi frame untuk ${p}.`,
      needCleanBeforePaste: 'Bersihkan kerak pasta lama / debu pada die dulu sebelum mengoles pasta baru!',
      replacedPart: (p) => `${p} diganti baru dengan solderan mengilap & kokoh!`,
      reflowedPart: (p) => `Solder ulang (reflow) kaki ${p} selesai — sambungan solid & mengilap!`,
      trimmedSuccess: (p, mm) => `Semua kaki panjang ${p} dipotong rapi pada ${mm.toFixed(1)} mm di atas timah gunung!`,
      trimTooShort: (mm) => `Panjang potong ${mm.toFixed(1)} mm terlalu pendek — berisiko meretakkan timah gunung! Atur ke 1.0–2.0 mm.`,
      trimTooLong: (mm) => `Panjang potong ${mm.toFixed(1)} mm masih terlalu panjang — berisiko short ke casing! Atur ke 1.0–2.0 mm.`,
      pullExcessTrace: (p) => `Sisa jalur putus yang berlebih pada ${p} berhasil dicabut rapi!`,
      scrapedPad: (p) => `Lapisan masking pad ${p} dikikis hingga tampak tembaga murni!`,
      tinnedPad: (p) => `Kedua pad terputus pada ${p} berhasil diberi timah tipis!`,
      jumperSoldered: (p, gauge) => `Kawat jumper ${gauge} tersolder kuat di kedua pad ${p}!`,
      epoxyApplied: (p) => `Epoxy UV pelindung dioleskan merata menutup jumper ${p}!`,
      jumperGaugeMismatch: (sel, req) => `Ukuran kawat ${sel} tidak cocok dengan lebar jalur! Pilih ${req} di panel Kawat Jumper terlebih dahulu.`,
      powerTestBlocked: 'Selesaikan semua langkah pemasangan kembali sebelum menekan Uji Nyala!',
      powerTestSuccess: 'Uji nyala berhasil! Perangkat kembali beroperasi normal.',
      hintSubtle: (num, focus, tool, modeNote) =>
        `Langkah ${num}: Fokus ke kategori ${focus}. Gunakan alat ${tool}${modeNote}.`,
      hintDetailed: (partName, instruction) => `Target komponen "${partName}". ${instruction}`,
      hintFallbackCategory: 'Komponen Target',
      hintMultimeterModeNote: (m) => ` (mode ${MULTIMETER_MODE_DISPLAY.id[m]})`,
      powerState: {
        hvDischargedStatus: 'Aman Terkosongkan',
        hvChargedStatus: 'Tegangan Tinggi Berbahaya',
        hvWarning: 'Kapasitor masih menyimpan muatan! WAJIB Discharge sebelum menyentuh PCB.',
        hvPsuSource: 'Elco Primer 400V SMPS',
        hvMonitorSource: 'Elco Primer Board LIPS',
        hvAmpSource: 'Elco Suplai ±25V',
        hvInvSource: 'Kapasitor Bus DC 400V Inverter',
        hvAdpSource: 'Elco Primer 400V Adapter',
        batDisconnectedStatus: 'FPC Terputus (Aman)',
        batReplacedStatus: 'Sel Baru Terpasang',
        batDropStatus: 'Tegangan Drop / Service',
        batWarningPhone: 'Putuskan soket baterai dulu sebelum menyentuh board lain!',
        batHealthyStatus: 'Suplai 3-Cell Normal',
        androidSource: 'Baterai Li-Po Android 4500mAh',
        phone4gSource: 'Baterai Li-Ion 4G 4000mAh',
        iosSource: 'Baterai L-Shape iPhone 4422mAh',
        laptopSource: 'Baterai 3-Cell 11.4V',
        pbSource: 'Pek Li-Po Powerbank 20,000mAh',
      },
      journalMilestone: {
        safety_secured: (t) => `Prosedur keselamatan K3 selesai: ${t}.`,
        teardown: (t) => `Pembongkaran mekanis selesai: ${t}.`,
        diagnosis: (t) => `Pengukuran diagnostik tercatat: ${t}.`,
        repair_action: (t) => `Tindakan perbaikan utama selesai: ${t}.`,
        reassembly: (t) => `Pemasangan ulang selesai: ${t}.`,
        power_test_pass: 'Uji nyala & verifikasi pasca-servis berhasil.',
        power_test_fail: (max) => `Sesi dihentikan setelah mencapai batas ${max} kesalahan K3.`,
      },
      cabinet: {
        needPickupToast: (p, d) => `Ambil ${p} dari Lemari Komponen (${d}) yang menyala terlebih dahulu!`,
        pickedToTrayToast: (p) => `${p} diletakkan ke Baki Baru! Sekarang klik komponen target di perangkat.`,
        alreadyStagedToast: (p) => `${p} sudah siap di baki — klik langsung komponen targetnya.`,
        drawerInfoToast: (d) => `Lemari Komponen: ${d}`,
        processProbeBlack: 'Fase 1/3 · Probe Hitam (- COM)',
        processProbeBlackDetail: 'Menempelkan probe hitam ke pad Ground / Negatif (-) dengan teliti...',
        processProbeRed: 'Fase 2/3 · Probe Merah (+ VΩmA)',
        processProbeRedDetail: (m) => `Menempelkan probe merah ke pin Positif (+) & membaca ${m}...`,
        processProbeHold: 'Fase 3/3 · Bacaan Stabil',
        processDesolder: 'Fase 1/3 · Lepas Komponen Rusak',
        processDesolderDetail: 'Memanaskan kaki solderan lama (350°C) & melepas part rusak...',
        processMountNew: 'Fase 2/3 · Pasang Komponen Baru',
        processMountNewDetail: 'Memindahkan sparepart baru dari Baki ke soket PCB...',
        processSolderPin: (i, n) => `Fase 3/3 · Menyolder Kaki Pin ${i}/${n}`,
        processSolderPinDetail: 'Menyalurkan timah 0.8mm & flux rosin hingga titik solder mengilap...',
        processReflowPin: (i, n) => `Solder Ulang Pin ${i}/${n} (350°C)`,
        processCleanIpa: 'Membersihkan dengan IPA 99%',
        processCleanIpaDetail: 'Menyikat kerak oksidasi, pasta lama & debu hingga bersih...',
        processPasteSyringe: 'Mengoles Pasta Termal Baru',
        processPasteSyringeDetail: 'Menekan suntikan pasta termal tepat di tengah die CPU...',
        processScrew: (i, n, isLoosen) => `${isLoosen ? 'Membuka' : 'Mengencangkan'} Sekrup ${i}/${n}`,
        processDischarge: 'Mengosongkan Tegangan Tinggi',
        processDischargeDetail: 'Menghubungkan probe resistor 2.2kΩ di antara kaki + dan -...',
        processSpudger: 'Membuka / Memasang Konektor',
        processSpudgerDetail: 'Menggunakan spudger nilon ESD secara hati-hati...',
        processHeatCover: 'Fase 1/3 · Memanaskan Lem Tepi Penutup',
        processHeatCoverDetail: 'Melunakkan perekat keliling penutup belakang/layar (70°C)...',
        processPryCover: 'Fase 2/3 · Membuka Klip & Segel Keliling',
        processPryCoverDetail: 'Menggeser pick pembuka plastik mengelilingi 4 sisi frame...',
        processLiftCover: 'Fase 3/3 · Mengangkat Penutup ke Samping',
        processApplyGlue: 'Memasang Lem Bingkai B-7000 Melingkar',
        processApplyGlueDetail: 'Mengalirkan jalur lem B-7000 tipis di atas bibir frame sasis...',
        processPressCover: 'Menekan & Merapatkan Penutup HP',
        processPressCoverDetail: 'Menekan sudut dan sisi casing hingga menempel rata & rapat...',
        processPullTrace: 'Mencabut Sisa Jalur Putus Berlebih',
        processPullTraceDetail: 'Menarik keluar serpihan foil tembaga yang terkelupas secara hati-hati...',
        processApplyEpoxy: 'Mengoles Epoxy UV Pelindung Jumper',
        processApplyEpoxyDetail: 'Menutup kawat jumper & pad terbuka dengan lapisan resin epoxy UV...',
      },
    },
  },

  en: {
    portraitOverlay: {
      title: 'Rotate Device to Landscape',
      body: 'The 3D repair workbench requires landscape orientation so tools, meters, and micro-components remain crisp.',
      tip: 'Or tap the Fullscreen button on mobile.',
    },
    deviceSelect: {
      brandSub: '3D Real-Life Repair Lab',
      subtitle: 'Select a faulty device below to diagnose with multimeter & IR camera, discharge safely, and restore in 3D.',
      difficultyLabel: 'Mode:',
      stockEmptyTitle: 'Critical spare parts out of stock — restock in Parts Store',
      stockAlertTitle: 'Low spare part stock — check Parts Store',
      partsRoomBtn: 'Parts Store',
      journalBtn: 'Journal',
      guideBtn: 'Guide',
      settingsBtn: 'Settings',
      smartphoneGroupLabel: 'Smartphones (3 Models)',
      androidTab: 'Android 5G',
      phone4gTab: '4G LTE',
      iosTab: 'iPhone (iOS)',
      stepsSuffix: 'steps',
      bestPrefix: 'Best:',
      missingPartsBadge: 'Missing',
      repairedBadge: 'Restored',
      symptomLabel: 'Symptom:',
      startRepairBtn: 'Repair 3D',
      pocketGuideBadge: 'Safety & Multimeter Field Guide',
      pocketGuideTitle: 'Multimeter Probing & Real-Life Components',
      pocketGuideBody:
        'Learn when to use DC Volts, Continuity Buzzer (🔊), Resistance (Ω), & Capacitance (µF), plus safe 400V discharge and reflow soldering.',
      pocketGuideCta: 'Open Full Guide →',
      modeChangeTitle: 'Change Difficulty Mode',
      modeTooltip: 'Change Difficulty (Easy / Normal / Hard)',
    },
    settings: {
      title: 'Graphics, Performance & Language',
      subtitle: 'Configure app language, FPS cap, and visual fidelity for smooth performance',
      languageLabel: 'Interface & Repair Guide Language',
      languageHint: 'Translates menus, repair procedures, multimeter readouts, and thermal diagnostics.',
      graphicsLabel: '3D Graphics Preset',
      graphicsOptions: [
        { id: 'low', label: 'Low (Anti-Lag)', desc: 'MSAA off, lightweight geometry & lights' },
        { id: 'medium', label: 'Medium', desc: 'Balanced soft shadows & anti-aliasing' },
        { id: 'high', label: 'High (Realistic)', desc: 'Studio softbox lights & 2K crisp shadows' },
        { id: 'ultra', label: 'Ultra (Real-Life)', desc: '4K shadows, HDR reflections & subtle bloom' },
      ],
      fpsLabel: 'Target FPS Cap',
      fpsUnlimited: 'Unlimited',
      renderScaleLabel: '3D Resolution Scale (DPR)',
      renderScaleHint: 'Lower to 0.75x if camera panning feels heavy on mobile.',
      shadowsLabel: 'Real-Time Shadows',
      shadowsDesc: 'Disable if frame rate drops below 30 FPS',
      particlesLabel: 'Solder Flux Smoke & Discharge Sparks',
      particlesDesc: 'Visual particles when soldering or discharging 400V caps',
      fpsHudLabel: 'Show FPS & Frame Time (ms) HUD',
      fpsHudDesc: 'Monitor live GPU frame telemetry in the corner',
      soundLabel: 'Bench Sound Effects (WebAudio)',
      soundDesc: 'Multimeter continuity beep, screw torque, & solder sizzle',
      serviceToolsLabel: 'Show 3D Service Tools on Bench',
      serviceToolsDesc: 'Display tool rack, soldering station, & handheld tools on the desk',
      closeBtn: 'Save & Close',
    },
    difficultyModal: {
      title: 'Random Repair Difficulty',
      subtitle: 'Every customer order & repair session rolls a random difficulty tier (Easy / Normal / Hard).',
      randomBadge: 'Random Mode Active',
      activeLabel: 'Active Roll',
      maxMistakesLabel: 'Mistake Limit',
      targetHighlightLabel: 'Target Highlights',
      targetHighlightOn: 'Guided Blue Glow',
      targetHighlightOff: 'Disabled (Manual)',
      diagnosisLabel: 'Diagnosis:',
      safetyLabel: 'Safety & Limit:',
      useModeBtn: 'Close',
    },
    guideModal: {
      badge: 'Real-Life Workshop Reference',
      title: 'Real-World Technician Guide',
      closeBtn: 'Close',
      tabOverview: 'Case Summary',
      tabMultimeter: 'Multimeter Guide',
      tabComponents: 'Components & Safety',
      symptomHeading: 'Real-Life Symptom',
      rootCauseHeading: 'Root Cause',
      safetyHeading: 'Mandatory Safety (ESD / HV)',
      toolsHeading: 'Required Workbench Tools:',
      probeHeading: 'Probe Placement:',
      useCaseHeading: 'How & When to Use:',
      resultHeading: 'Healthy vs Faulty Reading:',
    },
    sparePartsModal: {
      title: 'Parts Store & Inventory',
      subtitle: 'Purchase replacement stock before servicing — repairs consume parts realistically',
      balanceLabel: 'Workshop Balance',
      grantBtn: '+ Emergency Grant',
      grantTooltip: 'Emergency Workshop Grant (+Ƶ120 zer)',
      totalStockLabel: 'Total Units in Stock',
      lowStockLabel: 'Low Stock Items',
      requiredPartsTitle: 'Required Parts:',
      allStockReady: 'All parts in stock',
      tabCatalog: 'Parts Catalog',
      tabHistory: 'Transactions',
      allCategories: 'All',
      stockLabel: 'Stock:',
      minLabel: 'Min:',
      usedLabel: 'Used:',
      compatiblePrefix: 'Fits:',
      buyOne: 'Buy 1',
      buyBulk: 'Pack',
      noHistory: 'No spare part purchases or usage logged yet.',
      categoryLabels: {
        'Kapasitor & Fuse': 'Capacitors & Fuses',
        'Resistor & SMD': 'Resistors & SMD',
        'Baterai & Display': 'Batteries & Display',
        'Termal & Solder': 'Thermal & Solder',
      },
    },
    journalModal: {
      title: 'Repair Journal & Snapshots',
      subtitle: 'Step-by-step repair log with real 3D workbench snapshots',
      sessionsCount: 'sessions logged',
      exportJsonBtn: 'Export JSON',
      printPdfBtn: 'Print / PDF',
      clearBtn: 'Clear All',
      sessionCompleted: 'Completed',
      sessionFailed: 'Safety Fail',
      sessionInProgress: 'In Progress',
      stepsRecorded: 'entries logged',
      mistakesLabel: 'mistakes',
      safetyLabel: 'Safety',
      noSessionsTitle: 'No Repair Journals Yet',
      noSessionsDesc: 'Start a 3D repair session to capture automatic workbench snapshots across every repair stage.',
      selectSessionPrompt: 'Select a session on the left to inspect its timeline & snapshots.',
      activeBadge: 'Active Session',
      doneBadge: 'Completed',
      failedBadge: 'Failed',
      emptyEntries: 'No entries captured for this session yet.',
      viewFullImage: 'Click image to enlarge',
      closeImagePreview: 'Close image preview',
      milestoneLabels: {
        session_start: 'Started',
        safety_secured: 'Safety Check',
        teardown: 'Teardown',
        diagnosis: 'Diagnosis',
        repair_action: 'Repair',
        reassembly: 'Reassembly',
        power_test_pass: 'Passed Test',
        power_test_fail: 'Safety Fail',
        manual_snapshot: 'Snapshot',
      },
    },
    notesPanel: {
      title: 'Technician Notes',
      deviceLabel: 'Device:',
      closeBtn: 'Close',
      tabFaulty: 'Faulty Parts',
      tabOrder: 'Checklist',
      tabMemo: 'Scratchpad',
      partPlaceholder: 'Part name (e.g. Battery / Elco C12)...',
      obsPlaceholder: 'Symptom or multimeter reading note...',
      addBtn: '+ Add Note',
      quickFillLabel: 'Quick-fill from workbench parts:',
      noFaultyNotes: 'No faulty part notes logged for this device yet.',
      statusLabels: { rusak: 'Faulty', cek: 'Check', diperbaiki: 'Fixed' },
      orderPlaceholder: 'Work step (e.g. Unplug battery before touching sub-board)...',
      syncChecklistBtn: 'Load Quick Checklist',
      noOrderNotes: 'No custom checklist steps yet.',
      memoLabel: 'Workshop Memo & Customer Serial Notes',
      memoPlaceholder: 'Record damage notes, screw lengths, or reminders for this device...',
      savedNotice: 'Auto-saved in browser storage',
    },
    hud: {
      backLabel: 'Menu',
      stepPrefix: 'Step',
      mistakesShort: 'Err',
      notesBtn: 'Notes',
      journalBtn: 'Journal',
      partsBtn: 'Stock',
      guideBtn: 'Guide',
      settingsBtn: 'Settings',
      hudShowBtn: 'Show HUD',
      hudHideBtn: 'Hide',
      xrayBtn: 'Explode',
      resetViewBtn: 'Reset',
      pcbOpenBtn: 'Open PCB',
      pcbCloseBtn: 'Seat PCB',
      pcbFlipBtn: 'Flip PCB',
      pcbUnflipBtn: 'Unflip PCB',
      cameraPresets: {
        overview: 'Overview',
        top: 'Top PCB',
        macro: 'Macro',
        angle: '45° Angle',
      },
      activeStepLabel: 'Current Step',
      hintBtn: 'Hint',
      hintSubtleLabel: 'Subtle Hint',
      hintDetailLabel: 'Detailed Hint',
      stepCompletedBadge: 'Done',
      selectedPartLabel: 'Selected Component',
      noPartSelected: 'None selected',
      clickPartPrompt: 'Click any 3D component on the bench to inspect its function & multimeter specs.',
      faultBadge: 'Faulty / Root Cause',
      cleanBadge: 'Cleaned',
      fixedBadge: 'Repaired',
      safetyAlertPrefix: 'SAFETY:',
      powerTestBtn: 'Power Test',
      readyPowerTest: 'All steps complete — press Power Test!',
      needCompleteSteps: 'Finish all steps and reassembly before Power Test.',
      multimeterModes: {
        dc_volts: { label: 'DC Volts', short: 'V⎓' },
        resistance: { label: 'Resistance', short: 'Ω' },
        continuity: { label: 'Continuity', short: '🔊' },
        capacitance: { label: 'Capacitance', short: 'µF' },
      },
      batteryWidget: {
        hvTitle: 'CAPACITOR CHARGE',
        batteryTitle: 'BATTERY STATUS',
        discharged: 'Safely Discharged',
        disconnected: 'FPC Unplugged',
        critical: 'Critical / Degraded',
        low: 'Low',
        healthy: 'Healthy',
      },
      multimeterWidget: {
        title: 'DIGITAL MULTIMETER',
        waiting: 'Awaiting probe',
        beepBadge: 'BEEP ♪',
        noProbe: 'Touch a component with Probe (4)',
      },
      thermalWidget: {
        title: 'IR THERMAL CAMERA',
        paletteLabel: 'Palette',
        maxTemp: 'Max',
        ambientTemp: 'Ambient',
        blockedBadge: 'COVER BLOCKED',
        hotspotBadge: 'HOTSPOT',
        warmBadge: 'WARM',
        normalBadge: 'NORMAL',
        prompt: 'Aim IR Thermal Camera (7) at any PCB component',
      },
      failureOverlay: {
        title: 'Safety Mistake Limit Exceeded!',
        body: 'Too many safety violations or wrong tool actions. In a real repair shop, this risks destroying ICs or injuring the technician.',
        restartBtn: 'Restart Repair',
        backMenuBtn: 'Back to Device Menu',
      },
      powerResultModal: {
        badge: 'Power Test Passed',
        beforeLabel: 'Before',
        afterLabel: 'After',
        payoutTitle: 'Service Payout & Safety Bonus',
        baseService: 'Base Service Fee',
        zeroMistakeBonus: 'Zero-Mistake Safety Bonus',
        totalEarned: 'Total Earned',
        newBalance: 'New Workshop Balance',
        replayBtn: 'Repair Again',
        menuBtn: 'Choose Another Device',
      },
      toolHotkeyPrefix: 'Key',
      cabinetNeedPickupTitle: 'Pick from Parts Cabinet',
      cabinetStagedTitle: 'Staged on New Parts Tray',
      cabinetClickDrawerHint: (d) => `Click glowing drawer "${d}" on the left bench`,
      cabinetReadyInstallHint: 'Part is staged on tray — click target component on device',
      processLiveBadge: '3D REPAIR PROCESS',
      toolsToggleShow: '3D Tools: On',
      toolsToggleHide: '3D Tools: Off',
      scrapePanel: {
        title: 'Scrape Pad Solder Mask',
        movingHint: 'Scraping protective solder mask down to shiny bare copper...',
        idleHint: 'Touch & drag back-and-forth across both broken trace pads',
      },
      jumperWidget: {
        title: 'Jumper Wire Gauge',
        requiredTraceLabel: 'Target Trace Spec',
        selectGaugeLabel: 'Select Wire Diameter',
        matchedBadge: 'EXACT GAUGE — READY TO SOLDER',
        mismatchBadge: 'GAUGE MISMATCH',
        focusBtn: 'Focus Pads',
        gaugeSpecs: {
          '0.01mm': 'Fine MIPI Data',
          '0.02mm': 'Signal & VBUS',
          '0.10mm': 'Main Power Rail',
        },
      },
    },
    appToasts: {
      journalSnapshotSummary: 'Manual workbench snapshot captured by technician.',
      journalSnapshotPrefix: 'Snapshot',
      journalStartedSummary: 'Repair session started on ESD mat.',
      journalStartedTool: 'Initial Inspection',
      payoutFormat: (earned, bonus) => `Repair complete! +${earned}${bonus ? ` (includes Safety Bonus +${bonus})` : ''}`,
      partConsumedToast: (name, qty, balance) => `Part used: ${name} (${qty} left) · Balance ${balance}`,
      partMissingToast: (name) => `${name} is out of stock! Buy it in the Parts Store (Stock button).`,
      emergencyGrantToast: (amount) => `Emergency Workshop Grant +${amount} credited.`,
      purchasedToast: (qty, name, cost) => `Purchased ${qty}× ${name} (${cost}).`,
      insufficientFundsToast: 'Insufficient workshop balance!',
    },
    engine: {
      toolNames: {
        inspect: 'Spudger / Inspect',
        screwdriver: 'Precision Driver',
        safety: 'Safety Tool',
        multimeter: 'Multimeter',
        solder: 'Solder & Flux',
        hot_air: 'Hot Air Blower',
        thermal: 'IPA Brush / Paste',
        thermal_cam: 'IR Thermal Camera',
        cutter: 'Flush Wire Cutter',
        sucker: 'Desoldering Pump (Sucker)',
      },
      toolPickedFromRack: (name) => `Picked service tool from rack: ${name}`,
      readyMessage: '3D workbench ready. Follow the active procedure on the top-left panel.',
      mistakeLimitFail: (max) => `Reached ${max} safety mistakes! Restart the session to practice proper safety.`,
      coverBlockedWarning: 'Remove the outer housing/cover first before touching internal parts!',
      coverFirstForScrews: 'Remove the outer shell/cover first before unscrewing the internal frame screws!',
      needCoverBeforePcbOpen: 'Remove the outer cover first before lifting the PCB out of the chassis!',
      needPcbOpenForFlip: 'Click "Open PCB" first before flipping the circuit board upside-down!',
      needPcbFlipForTht: 'THT parts must be soldered from the PCB underside! Click "Open PCB" then "Flip PCB" first.',
      needPcbSeatBeforeClose: 'Return and seat the PCB upright ("Unflip PCB" -> "Seat PCB") before closing the cover or running Power Test!',
      pcbOpenedToast: 'PCB lifted clear of the chassis — ready to inspect or flip upside-down.',
      pcbSeatedToast: 'PCB seated cleanly back onto chassis standoffs.',
      pcbFlippedToast: 'PCB flipped upside-down — bottom copper traces & THT solder pads are now facing up!',
      pcbReturnedToast: 'PCB flipped back to upright component-side-up position.',
      needEsdWarning: 'Attach the ESD anti-static strap (Tool 3) first before opening the device!',
      needDischargeWarning: (p) => `HIGH VOLTAGE HAZARD on ${p}! Use Safety Tool (3) to discharge first!`,
      needBatteryDisconnectWarning: (p) => `SAFETY WARNING: Unplug battery FPC (Tool 3) first before touching ${p}!`,
      thermalCoverWarning: (p) => `IR Thermal on ${p}: Outer cover reflects IR — remove cover first!`,
      thermalInspectInfo: (p, t, d) => `IR Scan ${p} (${t.toFixed(1)}°C): ${d}`,
      wrongToolInspect: (p, n) => `${p} — ${n}`,
      multimeterWrongMode: (m) =>
        `Switch Multimeter dial to ${MULTIMETER_MODE_DISPLAY.en[m]} in the right-hand meter widget first!`,
      multimeterMeasured: (p, d, u, i) => `Multimeter ${p}: ${d} ${u} — ${i}`,
      subTargetRemaining: (done, total, nextPartName) =>
        `(${done}/${total}) Next: ${nextPartName}`,
      esdSecured: 'ESD anti-static wrist strap attached and grounded to workbench safely.',
      dischargedSuccess: (p) => `${p} safely discharged! Voltage dropped below 1V DC.`,
      batteryDisconnected: (p) => `${p} FPC connector safely unplugged.`,
      batteryReconnected: (p) => `${p} FPC connector latched securely back in place!`,
      wrongStepTool: (stepTitle, reqToolName) => `Step "${stepTitle}" requires ${reqToolName}.`,
      unscrewedSuccess: (p) => `${p} removed and organized on magnetic mat.`,
      fastenedSuccess: (p) => `${p} fastened evenly to spec.`,
      removedCover: (p) => `${p} lifted away carefully.`,
      reinstalledCover: (p) => `${p} reinstalled and seated flush.`,
      cleanedPart: (p) => `${p} cleaned with 99% IPA — dust and corrosion removed.`,
      appliedPaste: (p) => `Fresh thermal paste applied evenly to ${p}.`,
      appliedGlue: (p) => `B-7000 frame adhesive bead applied smoothly around bezel for ${p}.`,
      needCleanBeforePaste: 'Clean old crusty paste / dust off the die first before applying fresh paste!',
      replacedPart: (p) => `${p} replaced with clean, shiny solder joints!`,
      reflowedPart: (p) => `Reflowed ${p} pins — solid shiny fillets restored!`,
      trimmedSuccess: (p, mm) => `All protruding ${p} leads trimmed cleanly to ${mm.toFixed(1)} mm above the volcano fillets!`,
      trimTooShort: (mm) => `${mm.toFixed(1)} mm cut is too flush — risks cracking the solder volcano! Set to 1.0–2.0 mm.`,
      trimTooLong: (mm) => `${mm.toFixed(1)} mm lead is still too long — clearance hazard! Set to 1.0–2.0 mm.`,
      pullExcessTrace: (p) => `Excess dangling trace foil on ${p} pulled away cleanly!`,
      scrapedPad: (p) => `Solder mask scraped off ${p} pads — bright bare copper exposed!`,
      tinnedPad: (p) => `Both exposed pads on ${p} pre-tinned with a light solder dome!`,
      jumperSoldered: (p, gauge) => `${gauge} jumper wire soldered cleanly across ${p} pads!`,
      epoxyApplied: (p) => `Protective UV epoxy cured smoothly over the ${p} jumper bridge!`,
      jumperGaugeMismatch: (sel, req) => `Wire gauge ${sel} does not match this trace! Select ${req} in the Jumper Wire panel first.`,
      powerTestBlocked: 'Complete all reassembly steps before running Power Test!',
      powerTestSuccess: 'Power test passed! Device is fully restored.',
      hintSubtle: (num, focus, tool, modeNote) =>
        `Step ${num}: Focus on ${focus}. Use ${tool}${modeNote}.`,
      hintDetailed: (partName, instruction) => `Target "${partName}". ${instruction}`,
      hintFallbackCategory: 'Target Part',
      hintMultimeterModeNote: (m) => ` (${MULTIMETER_MODE_DISPLAY.en[m]})`,
      powerState: {
        hvDischargedStatus: 'Safely Discharged',
        hvChargedStatus: 'High Voltage Live',
        hvWarning: 'Capacitor still holds charge! MUST discharge before touching PCB.',
        hvPsuSource: '400V Primary Bulk Cap',
        hvMonitorSource: 'LIPS Primary Bulk Cap',
        hvAmpSource: '±25V Supply Filter Caps',
        hvInvSource: 'Inverter 400V DC Bus Cap',
        hvAdpSource: 'Adapter 400V Primary Cap',
        batDisconnectedStatus: 'FPC Unplugged (Safe)',
        batReplacedStatus: 'New Cell Installed',
        batDropStatus: 'Voltage Drop / Service',
        batWarningPhone: 'Unplug battery connector first before touching other boards!',
        batHealthyStatus: '3-Cell Supply Normal',
        androidSource: 'Android Li-Po 4500mAh',
        phone4gSource: '4G Li-Ion 4000mAh',
        iosSource: 'iPhone L-Shape 4422mAh',
        laptopSource: '3-Cell 11.4V Battery',
        pbSource: 'Powerbank 20,000mAh Li-Po Pack',
      },
      journalMilestone: {
        safety_secured: (t) => `Safety procedure complete: ${t}.`,
        teardown: (t) => `Mechanical teardown complete: ${t}.`,
        diagnosis: (t) => `Diagnostic reading recorded: ${t}.`,
        repair_action: (t) => `Core repair completed: ${t}.`,
        reassembly: (t) => `Reassembly completed: ${t}.`,
        power_test_pass: 'Power-on test and post-repair checks passed.',
        power_test_fail: (max) => `Session halted after reaching ${max} safety mistakes.`,
      },
      cabinet: {
        needPickupToast: (p, d) => `Pick ${p} from the glowing Parts Cabinet drawer (${d}) first!`,
        pickedToTrayToast: (p) => `${p} staged on the New Parts Tray! Now click the target component on the device.`,
        alreadyStagedToast: (p) => `${p} is already waiting on the tray — click the device target part.`,
        drawerInfoToast: (d) => `Parts Cabinet: ${d}`,
        processProbeBlack: 'Phase 1/3 · Black Probe (- COM)',
        processProbeBlackDetail: 'Seating black probe carefully on Ground / Negative (-) pad...',
        processProbeRed: 'Phase 2/3 · Red Probe (+ VΩmA)',
        processProbeRedDetail: (m) => `Touching Positive (+) pin & measuring ${m}...`,
        processProbeHold: 'Phase 3/3 · Stabilized Reading',
        processDesolder: 'Phase 1/3 · Desoldering Faulty Part',
        processDesolderDetail: 'Heating old joints (350°C) & lifting damaged component...',
        processMountNew: 'Phase 2/3 · Seating Replacement Part',
        processMountNewDetail: 'Transferring new part from Staging Tray onto PCB pads...',
        processSolderPin: (i, n) => `Phase 3/3 · Soldering Pin ${i}/${n}`,
        processSolderPinDetail: 'Feeding 0.8mm rosin-core solder wire for a shiny fillet...',
        processReflowPin: (i, n) => `Reflowing Pin ${i}/${n} (350°C)`,
        processCleanIpa: 'Cleaning with 99% IPA',
        processCleanIpaDetail: 'Brushing oxidation, dried paste & dust clean...',
        processPasteSyringe: 'Applying Thermal Compound',
        processPasteSyringeDetail: 'Dispensing thermal paste bead onto center of CPU die...',
        processScrew: (i, n, isLoosen) => `${isLoosen ? 'Unscrewing' : 'Fastening'} Screw ${i}/${n}`,
        processDischarge: 'Discharging High Voltage',
        processDischargeDetail: 'Bridging 2.2kΩ bleeder probe across + and - terminals...',
        processSpudger: 'Prying / Latching Connector',
        processSpudgerDetail: 'Using ESD nylon spudger smoothly along seam...',
        processHeatCover: 'Phase 1/3 · Softening Perimeter Adhesive',
        processHeatCoverDetail: 'Warming bezel gasket evenly around the perimeter (70°C)...',
        processPryCover: 'Phase 2/3 · Slicing Seam & Release Clips',
        processPryCoverDetail: 'Gliding plastic opening pick smoothly along all 4 housing seams...',
        processLiftCover: 'Phase 3/3 · Lifting Cover Clear of Chassis',
        processApplyGlue: 'Applying Perimeter B-7000 Frame Glue',
        processApplyGlueDetail: 'Running a clean adhesive bead along the chassis lip before closing...',
        processPressCover: 'Seating & Pressing Cover Flush',
        processPressCoverDetail: 'Pressing corners & perimeter clips until sealed flush...',
        processPullTrace: 'Pulling Excess Torn Trace',
        processPullTraceDetail: 'Lifting loose torn copper strip cleanly off the PCB...',
        processApplyEpoxy: 'Dispensing UV Protective Epoxy',
        processApplyEpoxyDetail: 'Coating jumper wire & exposed copper pads with UV solder mask...',
      },
    },
  },
};

export function getUiText(lang: AppLanguage): UiTextDictionary {
  return UI_TEXT[lang] ?? UI_TEXT.ms;
}
