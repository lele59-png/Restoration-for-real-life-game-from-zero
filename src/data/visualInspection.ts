import {
  AppLanguage,
  DeviceId,
  PhoneFaultType,
  PhoneModelId,
  VisualCheckPoint,
} from '../types/repair';
import { getPhoneModelSpec, isSmartphoneDevice } from './phoneModels';

const T = (lang: AppLanguage, ms: string, id: string, en: string) =>
  lang === 'en' ? en : lang === 'id' ? id : ms;

export interface VisualInspectionUiText {
  badge: string;
  title: string;
  subtitle: string;
  progressLabel: (done: number, total: number) => string;
  howToTitle: string;
  findingTitle: string;
  suspectLabel: string;
  flipFrontBtn: string;
  flipBackBtn: string;
  flashlightBtn: string;
  resetViewBtn: string;
  checkBtn: string;
  checkedBtn: string;
  backBtn: string;
  enterBenchBtn: string;
  enterBenchReadyHint: string;
  enterBenchNeedCheckHint: string;
  dragHint: string;
}

export function getVisualInspectionUiText(lang: AppLanguage): VisualInspectionUiText {
  return {
    badge: T(lang, 'Langkah 1 · Pemeriksaan Visual', 'Tahap 1 · Cek Visual Fisik', 'Step 1 · Visual Inspection'),
    title: T(lang, 'Semakan Fizikal Pra-Servis', 'Pengecekan Barang Sebelum Servis', 'Pre-Service Visual Check'),
    subtitle: T(
      lang,
      'Periksa bahagian luar barang secara visual sebelum dibawa ke meja kerja 3D.',
      'Periksa kondisi fisik barang secara visual sebelum masuk ke meja kerja 3D.',
      'Inspect physical exterior condition visually before moving to the 3D workbench.',
    ),
    progressLabel: (done, total) =>
      T(lang, `${done}/${total} Zon Disemak`, `${done}/${total} Area Dicek`, `${done}/${total} Zones Checked`),
    howToTitle: T(lang, 'Cara Checking Visual', 'Cara Cek Visual', 'How to Visually Check'),
    findingTitle: T(lang, 'Penemuan Visual', 'Hasil Pengamatan Visual', 'Visual Observation'),
    suspectLabel: T(lang, 'Sasaran Meja Kerja', 'Target Perbaikan', 'Workbench Target'),
    flipFrontBtn: T(lang, 'Lihat Muka Depan', 'Lihat Sisi Depan', 'Flip to Front'),
    flipBackBtn: T(lang, 'Lihat Muka Belakang', 'Lihat Sisi Belakang', 'Flip to Back'),
    flashlightBtn: T(lang, 'Lampu Suluh', 'Senter Inspeksi', 'Flashlight'),
    resetViewBtn: T(lang, 'Reset Sudut', 'Reset Kamera', 'Reset Angle'),
    checkBtn: T(lang, 'Sahkan Semakan Zon Ini', 'Tandai Area Sudah Dicek', 'Confirm Zone Check'),
    checkedBtn: T(lang, 'Sudah Disemak', 'Sudah Dicek', 'Checked'),
    backBtn: T(lang, 'Kembali', 'Kembali', 'Back'),
    enterBenchBtn: T(lang, 'Masuk ke Meja Kerja 3D', 'Masuk ke Meja Kerja 3D', 'Enter 3D Workbench'),
    enterBenchReadyHint: T(
      lang,
      'Semua zon visual telah disemak dan direkod ke nota teknisyen.',
      'Semua area visual sudah dicek dan dicatat ke catatan teknisi.',
      'All visual zones checked and logged to your technician notebook.',
    ),
    enterBenchNeedCheckHint: T(
      lang,
      'Klik setiap zon atau penanda 3D di bawah untuk memeriksa keadaan barang.',
      'Klik setiap area atau penanda 3D untuk memeriksa kondisi fisik barang.',
      'Tap each zone button or 3D marker on the device to complete the visual check.',
    ),
    dragHint: T(
      lang,
      'Seret untuk pusing 360° · Cubit / skrol untuk zum · Ketuk titik pemeriksaan 3D',
      'Geser untuk putar 360° · Cubit / scroll untuk zoom · Ketuk titik cek 3D',
      'Drag to orbit 360° · Pinch / scroll to zoom · Tap 3D inspection markers',
    ),
  };
}

export function getVisualInspectionPoints(
  deviceId: DeviceId,
  lang: AppLanguage,
  phoneFault?: PhoneFaultType,
  phoneModelId?: PhoneModelId,
): VisualCheckPoint[] {
  if (isSmartphoneDevice(deviceId)) {
    const isIos = deviceId === 'smartphone_ios';
    const modelSpec = getPhoneModelSpec(phoneModelId, deviceId);
    const modelName = modelSpec?.name ?? 'Smartphone';
    const fault = phoneFault ?? 'swollen_battery';

    // On iOS models in deviceModels.ts, screen faces UP (+Y) and back faces DOWN (-Y).
    // On Android / 4G models, back cover faces UP (+Y) and LCD screen faces DOWN (-Y).
    const frontFlip = !isIos;
    const backFlip = isIos;

    const screenPoint: VisualCheckPoint = {
      id: 'vis_screen',
      zone: 'front_display',
      title: T(lang, '1. Skrin & Kaca Depan', '1. Layar & Kaca Depan', '1. Front Display & Glass'),
      howToCheck: T(
        lang,
        `Condongkan skrin ${modelName} di bawah lampu suluh untuk kesan garisan retak halus, tompok dakwat ungu/hitam atau kaca terangkat dari bingkai.`,
        `Miringkan layar ${modelName} di bawah cahaya senter untuk melihat retakan rambut, bercak tinta hitam/ungu, atau kaca yang terangkat.`,
        `Tilt the ${modelName} display under the inspection light to spot hairline cracks, OLED/LCD ink bleed, or frame separation.`,
      ),
      visualFinding:
        fault === 'lcd_broken'
          ? T(
              lang,
              'Retakan sarang labah-labah dikesan di bucu bawah kanan bersama tompok dakwat gelap dan garisan RGB mati.',
              'Terlihat retakan jaring laba-laba di sudut kanan bawah disertai bercak tinta hitam dan garis RGB mati.',
              'Spiderweb glass fracture visible at lower-right corner with dark ink bleed and dead vertical RGB lines.',
            )
          : T(
              lang,
              'Kaca hadapan utuh tanpa retak fizikal, namun paparan gelap sepenuhnya apabila kuasa dihidupkan.',
              'Kaca depan utuh tanpa retak fisik, namun layar tetap gelap total saat tombol power ditekan.',
              'Front glass is physically intact with zero cracks, but the display remains completely dark.',
            ),
      suspectedPart:
        fault === 'lcd_broken'
          ? T(lang, 'Modul Skrin LCD / OLED', 'Modul Layar LCD / OLED', 'LCD / OLED Display Module')
          : T(lang, 'Bekalan Kuasa / Jalur Skrin', 'Suplai Daya / Jalur Layar', 'Power Rail / Display Flex'),
      severity: fault === 'lcd_broken' ? 'critical' : 'info',
      markerLocalPos: isIos ? [0.15, 0.27, 0.4] : [0.22, -0.02, 0.45],
      flipDevice: frontFlip,
      focusYaw: 0.25,
      focusPitch: 0.48,
      focusZoom: 3.4,
    };

    const backPoint: VisualCheckPoint = {
      id: 'vis_back',
      zone: 'back_shell',
      title: T(lang, '2. Penutup Belakang & Bingkai', '2. Casing Belakang & Frame', '2. Rear Cover & Chassis'),
      howToCheck: T(
        lang,
        'Periksa kerataan penutup belakang dari sudut sisi; perhatikan celahan terangkat yang menandakan bateri menggelembung atau kesan hentakan.',
        'Cek kerataan bodi belakang dari samping; perhatikan celah lem yang menganga akibat baterai kembung atau bekas benturan.',
        'Sight along the side profile of the rear cover to detect any gap pushed open by a swollen battery or frame dent.',
      ),
      visualFinding:
        fault === 'swollen_battery'
          ? T(
              lang,
              'Penutup belakang terangkat dan membonggol di bahagian tengah — petunjuk jelas sel bateri Li-Po kembung!',
              'Casing belakang terangkat dan menggembung di tengah — ciri khas baterai Li-Po sudah kembung!',
              'Rear panel is visibly bulging upward with an open edge seam — classic swollen Li-Po battery pressure!',
            )
          : fault === 'mainboard_short'
            ? T(
                lang,
                'Penutup belakang rata, tetapi bahagian atas berdekatan modul kamera terasa suam luar biasa.',
                'Penutup belakang rata, namun area atas dekat kamera terasa hangat tidak wajar.',
                'Rear shell sits flush, though the upper mainboard area near the camera island feels abnormally warm.',
              )
            : fault === 'broken_trace'
              ? T(
                  lang,
                  'Kesan hentakan bucu berhampiran bahagian atas rangka — kemungkinan jalur tembaga PCB terputus atau pad terangkat di dalam.',
                  'Ada bekas benturan sudut dekat area mainboard — rawan jalur tembaga PCB putus atau pad terangkat di dalam.',
                  'Corner impact scuff near the upper logic board housing — likely internal trace tear or lifted PCB pad.',
                )
              : T(
                  lang,
                  'Penutup belakang dan bingkai sisi kelihatan rata tanpa tanda bateri membonggol.',
                  'Casing belakang dan frame samping tampak rata tanpa pembengkakan baterai.',
                  'Rear cover and midframe rails sit flat with no visible battery swelling.',
                ),
      suspectedPart:
        fault === 'swollen_battery'
          ? T(lang, 'Sel Bateri Li-Po / Li-Ion', 'Sel Baterai Li-Po / Li-Ion', 'Li-Po / Li-Ion Battery Cell')
          : fault === 'mainboard_short'
            ? T(lang, 'Mainboard & IC PMIC', 'Mainboard & IC PMIC', 'Mainboard & PMIC Rail')
            : fault === 'broken_trace'
              ? T(lang, 'Jalur PCB & Pad Papan Induk', 'Jalur PCB & Pad Mainboard', 'Mainboard Trace & Pads')
              : T(lang, 'Penutup & Skru Midframe', 'Casing & Sekrup Rangka', 'Back Housing & Midframe'),
      severity:
        fault === 'swollen_battery' || fault === 'broken_trace'
          ? 'critical'
          : fault === 'mainboard_short'
            ? 'warning'
            : 'info',
      markerLocalPos: isIos ? [0, -0.02, 0.1] : [0, 0.29, 0.15],
      flipDevice: backFlip,
      focusYaw: 0.92,
      focusPitch: 0.72,
      focusZoom: 3.35,
    };

    const portButtonPoint: VisualCheckPoint = {
      id: 'vis_ports',
      zone: 'ports_buttons',
      title: T(lang, '3. Port Pengecasan & Butang Kuasa', '3. Port Charger & Tombol Power', '3. Charging Port & Power Key'),
      howToCheck: T(
        lang,
        'Suluh ke dalam lubang port pengecasan untuk kesan kerak hijau/hangus dan tekan rasa butang On/Off sisi sama ada tenggelam atau sangkut.',
        'Sorot lubang charger dengan senter untuk melihat kerak hijau/gosong, lalu rasakan tombol On/Off samping apakah mendem atau macet.',
        'Shine the inspection light into the bottom charging port for green oxidation/char and test tactile click on the side power button.',
      ),
      visualFinding:
        fault === 'charging_port'
          ? T(
              lang,
              'Pin tembaga di dalam soket pengecasan kelihatan hangus kehitaman dan berkerak oksidasi hijau!',
              'Pin tembaga di dalam port charger tampak gosong menghitam dan berkerak korosi hijau!',
              'Charging socket interior pins show dark scorch marks and green moisture oxidation crust!',
            )
          : fault === 'power_button'
            ? T(
                lang,
                'Butang kuasa sisi terasa tenggelam, tidak berbunyi klik dan terdapat kesan oksidasi pada alurnya.',
                'Tombol power samping terasa mendem, tidak membal, dan ada kerak oksidasi di celahnya.',
                'Side power switch feels recessed with no tactile click and shows corrosion around the bezel cutout.',
              )
            : fault === 'mainboard_short'
              ? T(
                  lang,
                  'Port fizikal bersih, tetapi telefon terus gagal hidup dan menarik arus litar pintas bila kabel diuji.',
                  'Port fisik bersih, namun HP mati total dan berpotensi short di jalur papan induk.',
                  'Port pins appear physically intact, pointing to an internal mainboard/PMIC power rail short.',
                )
              : fault === 'broken_trace'
                ? T(
                    lang,
                    'Port pengecasan bersih tanpa hangus, tetapi litar terbuka — perlu buka penutup untuk periksa jalur terputus pada mainboard.',
                    'Port charger bersih tidak gosong, namun koneksi putus — wajib cek jalur mainboard dan pad di dalamnya.',
                    'Charging socket pins look clean, pointing to an open/broken trace inside the main logic board.',
                  )
                : T(
                    lang,
                    'Lubang pengecasan dan butang sisi kelihatan normal tanpa bendasing tersumbat.',
                    'Lubang charger dan tombol samping terlihat bersih tanpa sumbatan.',
                    'Charging socket and side buttons appear free of lint or physical deformation.',
                  ),
      suspectedPart:
        fault === 'charging_port'
          ? T(lang, 'Sub-Board Port Pengecasan', 'Sub-Board Port Charger', 'Charging Port Sub-Board')
          : fault === 'power_button'
            ? T(lang, 'Fleksibel Suis On/Off', 'Fleksibel Tombol On/Off', 'Power Button Flex')
            : fault === 'mainboard_short'
              ? T(lang, 'IC Kuasa PMIC & Kapasitor Utama', 'IC Power PMIC & Kapasitor Utama', 'PMIC & VCC_MAIN Caps')
              : fault === 'broken_trace'
                ? T(lang, 'Pad & Jalur Papan Induk', 'Pad & Jalur Mainboard', 'Logic Board Copper Trace')
                : T(lang, 'Sambungan Pengecasan & Suis', 'Jalur Cas & Sakelar', 'Charging & Power Rail'),
      severity:
        fault === 'charging_port' ||
        fault === 'power_button' ||
        fault === 'mainboard_short' ||
        fault === 'broken_trace'
          ? 'critical'
          : 'info',
      markerLocalPos:
        fault === 'power_button'
          ? isIos
            ? [0.88, 0.14, -0.45]
            : [0.91, 0.14, -0.35]
          : [0, 0.11, 1.66],
      flipDevice: false,
      focusYaw: fault === 'power_button' ? 1.42 : 0.14,
      focusPitch: 0.78,
      focusZoom: 2.95,
    };

    return [screenPoint, backPoint, portButtonPoint];
  }

  if (deviceId === 'laptop') {
    return [
      {
        id: 'lp_vis_vents',
        zone: 'vents_io',
        title: T(lang, '1. Kisi Pengudaraan & Penutup Bawah', '1. Kisi Ventilasi & Casing Bawah', '1. Intake Louvers & Bottom Case'),
        howToCheck: T(
          lang,
          'Periksa celah pengudaraan kipas di penutup bawah sama ada tersumbat gumpalan habuk dan pastikan semua 8 skru lengkap.',
          'Periksa lubang ventilasi kipas di casing bawah dari gumpalan debu tebal dan cek kelengkapan 8 sekrup.',
          'Inspect the bottom cooling intake slots for thick lint/dust buildup and verify all 8 case screws.',
        ),
        visualFinding: T(
          lang,
          'Habuk kelabu padat kelihatan menyumbat kisi kipas penyejuk dan penutup bawah terasa panas.',
          'Debu kelabu tebal terlihat menyumbat ventilasi kipas pendingin dan bodi bawah terasa sangat panas.',
          'Dense gray dust blocks the cooling fan intake louvers, causing severe thermal throttling.',
        ),
        suspectedPart: T(lang, 'Kipas Penyejuk & Pasta Termal CPU', 'Kipas & Pasta Termal CPU', 'Cooling Fan & CPU Thermal Paste'),
        severity: 'critical',
        markerLocalPos: [0.9, 0.34, -0.62],
        flipDevice: false,
        focusYaw: 0.55,
        focusPitch: 0.58,
        focusZoom: 4.1,
      },
      {
        id: 'lp_vis_ports',
        zone: 'ports_buttons',
        title: T(lang, '2. Port USB-C / Kuasa & Engsel Sisi', '2. Port USB-C / Daya & Engsel', '2. Side Power I/O & Hinges'),
        howToCheck: T(
          lang,
          'Semak port pengecasan sisi, USB dan bar engsel kiri-kanan untuk mengesan soket longgar atau kesan terbakar.',
          'Cek port charger samping, USB, serta engsel kiri-kanan apakah ada yang longgar atau gosong.',
          'Examine left and right I/O ports and display hinge barrels for bent pins or loose power socket.',
        ),
        visualFinding: T(
          lang,
          'Port I/O dan engsel fizikal kukuh — punca utama terarah kepada sistem penyejukan dalaman.',
          'Port I/O dan engsel fisik aman — indikasi utama mengarah pada sistem pendingin internal.',
          'Side I/O ports and hinges are physically intact, confirming an internal thermal/cooling issue.',
        ),
        suspectedPart: T(lang, 'Modul Heatsink Tembaga', 'Modul Heatsink Tembaga', 'Copper Heatpipe Assembly'),
        severity: 'info',
        markerLocalPos: [-1.85, 0.16, -0.26],
        flipDevice: false,
        focusYaw: -1.15,
        focusPitch: 0.72,
        focusZoom: 4.0,
      },
      {
        id: 'lp_vis_chassis',
        zone: 'back_shell',
        title: T(lang, '3. Kawasan Bateri & Tapak Rangka', '3. Area Baterai & Rangka Bawah', '3. Battery Bay & Palmrest Chassis'),
        howToCheck: T(
          lang,
          'Perhati bahagian hadapan casis berhampiran tapak bateri untuk kesan bengkok atau haba berlebihan.',
          'Amati bagian depan sasis di area baterai apakah casing melengkung atau berbekas panas.',
          'Inspect the front battery bay area of the bottom shell for warping or thermal discoloration.',
        ),
        visualFinding: T(
          lang,
          'Zon teras tengah (CPU/VRM) menunjukkan suhu tinggi — perlu buka penutup bawah, putus bateri & ganti pasta termal.',
          'Area inti tengah (CPU/VRM) sangat panas — wajib bongkar penutup, putus baterai, dan ganti pasta.',
          'Central CPU/VRM zone runs hot — open bottom shell, isolate battery, clean fan, and repaste CPU die.',
        ),
        suspectedPart: T(lang, 'Die CPU/GPU & Penyambung Bateri', 'Die CPU/GPU & Konektor Baterai', 'CPU Die & Battery JST'),
        severity: 'warning',
        markerLocalPos: [-0.15, 0.34, -0.42],
        flipDevice: false,
        focusYaw: 0.1,
        focusPitch: 0.62,
        focusZoom: 4.0,
      },
    ];
  }

  if (deviceId === 'psu') {
    return [
      {
        id: 'psu_vis_inlet',
        zone: 'ports_buttons',
        title: T(lang, '1. Soket AC C14 & Suis Utama', '1. Soket AC C14 & Sakelar Utama', '1. AC C14 Inlet & Rocker Switch'),
        howToCheck: T(
          lang,
          'Periksa soket input AC belakang, suis merah On/Off, serta bau hangus berhampiran bahagian primer.',
          'Cek soket input listrik AC belakang, sakelar merah On/Off, serta bau komponen terbakar di area primer.',
          'Inspect the rear AC C14 inlet, red rocker switch, and sniff/check near the primary input stage.',
        ),
        visualFinding: T(
          lang,
          'Suis merah dalam posisi baik namun tiada keluaran +12V/+5V — fius kaca primer atau elco berkemungkinan rosak.',
          'Sakelar merah utuh namun output +12V/+5V mati total — kemungkinan sekring putus atau elco rusak.',
          'AC inlet and rocker look intact with zero output — likely blown primary fuse or faulty secondary filter caps.',
        ),
        suspectedPart: T(lang, 'Fius Kaca 5A & Kapasitor 400V', 'Sekring Kaca 5A & Elco 400V', '5A Glass Fuse & 400V Cap'),
        severity: 'critical',
        markerLocalPos: [-0.68, 0.38, -1.28],
        flipDevice: false,
        focusYaw: 2.8,
        focusPitch: 0.72,
        focusZoom: 3.9,
      },
      {
        id: 'psu_vis_fan',
        zone: 'vents_io',
        title: T(lang, '2. Gril Kipas 120mm & Label Kuasa', '2. Gril Kipas 120mm & Label Daya', '2. 120mm Fan Grille & Spec Label'),
        howToCheck: T(
          lang,
          'Lihat bilah kipas melalui gril penutup atas sama ada berputar bebas dan baca label amaran voltan tinggi 400V.',
          'Lihat bilah kipas melalui kisi atas apakah berputar lancar serta baca label bahaya tegangan tinggi 400V.',
          'Check fan blade freedom through the top grille and note the 400V high-voltage discharge warning label.',
        ),
        visualFinding: T(
          lang,
          'Kipas tidak berputar dan habuk kering melekat di bilah — wajib nyahcas kapasitor 400V sebelum menyentuh PCB!',
          'Kipas macet dan berdebu — wajib discharge kapasitor 400V terlebih dahulu sebelum menyentuh PCB!',
          'Fan sits idle with dust buildup — mandatory 400V bulk capacitor discharge required once opened!',
        ),
        suspectedPart: T(lang, 'Kapasitor Output 16V & Primer 400V', 'Kapasitor Output 16V & Primer 400V', '16V Output Caps & 400V Bulk Cap'),
        severity: 'warning',
        markerLocalPos: [0, 0.96, 0],
        flipDevice: false,
        focusYaw: 0.35,
        focusPitch: 0.45,
        focusZoom: 4.0,
      },
      {
        id: 'psu_vis_harness',
        zone: 'back_shell',
        title: T(lang, '3. Kabel ATX 24-Pin & Penutup Keluli', '3. Kabel ATX 24-Pin & Casing Baja', '3. ATX 24-Pin Harness & Chassis'),
        howToCheck: T(
          lang,
          'Periksa grommet getah dan semua urat kabel output ATX (kuning +12V, merah +5V, hijau PS_ON) dari kesan cair.',
          'Periksa grommet karet dan kabel output ATX (kuning +12V, merah +5V, hijau PS_ON) apakah ada yang meleleh.',
          'Inspect the exit grommet and ATX output wire insulation (+12V/+5V/PS_ON) for melted jackets.',
        ),
        visualFinding: T(
          lang,
          'Penebat kabel ATX elok tanpa kesan lebur — masalah tertumpu di dalam papan SMPS.',
          'Kabel ATX aman tidak meleleh — kerusakan berada pada komponen internal PCB SMPS.',
          'ATX harness wiring is undamaged — fault is localized to internal primary/secondary SMPS parts.',
        ),
        suspectedPart: T(lang, 'Papan SMPS ATX-500W', 'PCB SMPS ATX-500W', 'SMPS Power Board'),
        severity: 'info',
        markerLocalPos: [0.95, 0.25, 1.45],
        flipDevice: false,
        focusYaw: 0.45,
        focusPitch: 0.72,
        focusZoom: 3.9,
      },
    ];
  }

  if (deviceId === 'monitor') {
    return [
      {
        id: 'mon_vis_front',
        zone: 'front_display',
        title: T(lang, '1. Panel Skrin Depan (Ujian Lampu)', '1. Panel Layar Depan (Tes Senter)', '1. Front LCD Panel (Flashlight Test)'),
        howToCheck: T(
          lang,
          'Pusingkan monitor ke muka depan dan suluh skrin dengan lampu suluh: jika gambar samar kelihatan tanpa cahaya, lampu latar LED yang rosak!',
          'Balik monitor ke sisi depan lalu sorot layar dengan senter: jika gambar samar terlihat namun gelap, berarti lampu LED backlight mati!',
          'Flip to the front LCD surface and shine the flashlight across it: faint dark imagery indicates dead LED backlight strips!',
        ),
        visualFinding: T(
          lang,
          'Kaca panel IPS tiada retak fizikal, namun lampu latar gelap terus (simptom klasik jalur LED backlight terbakar).',
          'Kaca panel IPS utuh tanpa retak, namun lampu latar gelap total (ciri khas strip LED backlight putus).',
          'IPS glass has no cracks, yet screen backlight stays completely dead — classic open LED backlight strip!',
        ),
        suspectedPart: T(lang, 'Jalur LED Backlight & LIPS Driver', 'Strip LED Backlight & Driver LIPS', 'LED Backlight Strip & LIPS Board'),
        severity: 'critical',
        markerLocalPos: [0, 0.0, 0],
        flipDevice: true,
        focusYaw: 0.15,
        focusPitch: 0.48,
        focusZoom: 4.35,
      },
      {
        id: 'mon_vis_rear',
        zone: 'back_shell',
        title: T(lang, '2. Perumah Belakang & Lekapan VESA', '2. Bodi Belakang & Dudukan VESA', '2. Rear Housing & VESA Mount'),
        howToCheck: T(
          lang,
          'Periksa penutup belakang monitor, titik skru serta ruang pemacu kuasa LIPS untuk mengesan kesan haba atau kancing plastik.',
          'Cek penutup belakang monitor, posisi 6 sekrup, dan area blok daya LIPS.',
          'Check rear monitor shell, 6 perimeter screws, and VESA hub area before opening the bezel clips.',
        ),
        visualFinding: T(
          lang,
          '6 skru penutup belakang lengkap — bahagian LIPS berhampiran kiri belakang mempunyai kapasitor voltan tinggi.',
          '6 sekrup belakang lengkap — blok LIPS di sisi kiri menyimpan tegangan tinggi yang wajib di-discharge.',
          'All 6 rear screws intact — remember to discharge the LIPS 400V cap immediately after lifting the back shell.',
        ),
        suspectedPart: T(lang, 'Penutup Belakang & Blok LIPS', 'Penutup Belakang & Blok LIPS', 'Rear Housing & LIPS Driver'),
        severity: 'warning',
        markerLocalPos: [0, 0.56, 0],
        flipDevice: false,
        focusYaw: 0.45,
        focusPitch: 0.58,
        focusZoom: 4.35,
      },
      {
        id: 'mon_vis_io',
        zone: 'ports_buttons',
        title: T(lang, '3. Port HDMI / DP & LED Status', '3. Port HDMI / DP & LED Status', '3. HDMI / DP Ports & Status LED'),
        howToCheck: T(
          lang,
          'Perhati port HDMI / DisplayPort dan lampu LED penunjuk status kuasa di sisi bawah panel.',
          'Periksa port HDMI / DisplayPort dan lampu indikator status daya.',
          'Check HDMI/DP input ports for bent pins and verify standby power LED behavior.',
        ),
        visualFinding: T(
          lang,
          'Port HDMI utuh dan LED penunjuk kuasa menyala hijau, mengesahkan papan T-Con hidup tetapi LED backlight putus.',
          'Port HDMI baik dan LED indikator menyala hijau — T-Con hidup namun lampu LED backlight mati.',
          'HDMI ports look clean and standby LED indicates scaler life — fault isolates to the internal LED strip.',
        ),
        suspectedPart: T(lang, 'Jalur Backlight LED & Papan T-Con', 'Strip LED Backlight & T-Con', 'LED Strip & T-Con Rail'),
        severity: 'info',
        markerLocalPos: [1.05, 0.25, 0.56],
        flipDevice: false,
        focusYaw: 0.85,
        focusPitch: 0.72,
        focusZoom: 4.0,
      },
    ];
  }

  if (deviceId === 'amplifier') {
    return [
      {
        id: 'amp_vis_face',
        zone: 'front_display',
        title: T(lang, '1. Panel Depan, Tombol & Jack RCA', '1. Panel Depan, Knob & Jack RCA', '1. Faceplate, Knobs & RCA Jacks'),
        howToCheck: T(
          lang,
          'Pusing dan rasai tombol Volume/Bass/Treble sama ada terasa kasar/berkarat serta periksa salutan emas jack RCA hadapan.',
          'Putar dan rasakan knob Volume/Bass/Treble apakah seret/berkarat, lalu cek jack RCA depan.',
          'Inspect front brushed faceplate, test Volume/Tone knobs for oxidation drag, and check RCA input collars.',
        ),
        visualFinding: T(
          lang,
          'Tombol potensiometer terasa kasar berkarat (punca bunyi kresek-kresek) dan perlu dicuci IPA 99%.',
          'Potensiometer terasa seret dan teroksidasi (penyebab suara kresek-kresek) — perlu dibersihkan IPA 99%.',
          'Potentiometer housings show oxidation crust (causing crackling audio) and need 99% IPA contact cleaning.',
        ),
        suspectedPart: T(lang, 'Potensiometer Audio & Jack RCA', 'Potensiometer Audio & Jack RCA', 'Potentiometers & RCA Jacks'),
        severity: 'warning',
        markerLocalPos: [0.3, 0.28, 1.05],
        flipDevice: false,
        focusYaw: 0.25,
        focusPitch: 0.72,
        focusZoom: 3.9,
      },
      {
        id: 'amp_vis_vents',
        zone: 'vents_io',
        title: T(lang, '2. Slot Penyejukan Atas & Heatsink', '2. Ventilasi Atas & Heatsink', '2. Top Cooling Slots & Heatsink'),
        howToCheck: T(
          lang,
          'Intai melalui slot pengudaraan penutup atas dengan lampu suluh untuk melihat keadaan sirip heatsink IC TDA2030.',
          'Intip melalui celah ventilasi atas menggunakan senter untuk mengecek sirip heatsink IC TDA2030.',
          'Peer through the top aluminum cooling slots with the flashlight toward the TDA2030 amplifier heatsink.',
        ),
        visualFinding: T(
          lang,
          'Kesan haba kuat di zon heatsink IC TDA2030 — sering berkait dengan pateri retak (cold solder) akibat getaran & panas.',
          'Terlihat jejak panas di area heatsink IC TDA2030 — rawan solderan retak (cold solder joint) akibat panas.',
          'Thermal tint visible above the TDA2030 heatsink — high likelihood of cracked cold solder joints on IC pins.',
        ),
        suspectedPart: T(lang, 'Kaki IC Power Amp TDA2030', 'Kaki IC Power Amp TDA2030', 'TDA2030 Power Amp IC Pins'),
        severity: 'critical',
        markerLocalPos: [0.45, 0.94, -0.35],
        flipDevice: false,
        focusYaw: 0.45,
        focusPitch: 0.52,
        focusZoom: 4.0,
      },
      {
        id: 'amp_vis_caps',
        zone: 'back_shell',
        title: T(lang, '3. Casis, Skru & Zon Bekalan Kuasa', '3. Sasis, Sekrup & Area Trafo', '3. Chassis, Screws & Power Transformer'),
        howToCheck: T(
          lang,
          'Pastikan 6 skru penutup atas lengkap dan periksa tanda kebocoran/dengungan berhampiran trafo dan kapasitor penapis.',
          'Pastikan 6 sekrup casing atas lengkap dan cek indikasi dengung/bocor di dekat trafo dan kapasitor filter.',
          'Check all 6 top cover screws and inspect the transformer / filter capacitor zone for hum or heat signs.',
        ),
        visualFinding: T(
          lang,
          'Penutup aluminium lengkap dengan 6 skru — siap untuk dibuka bagi menyemak kapasitor penapis 4700µF & IC kuasa.',
          'Casing aluminium lengkap dengan 6 sekrup — siap dibuka untuk mengecek elco 4700µF dan IC power.',
          'Top aluminum housing and 6 screws intact — ready to open and measure 4700µF filter caps & reflow IC pins.',
        ),
        suspectedPart: T(lang, 'Kapasitor Penapis 4700µF & Skru', 'Elco Filter 4700µF & Sekrup', '4700µF Filter Caps & Cover'),
        severity: 'info',
        markerLocalPos: [-0.45, 0.94, 0.1],
        flipDevice: false,
        focusYaw: -0.55,
        focusPitch: 0.58,
        focusZoom: 4.0,
      },
    ];
  }

  if (deviceId === 'powerbank') {
    return [
      {
        id: 'pb_vis_bulge',
        zone: 'back_shell',
        title: T(lang, '1. Periksa Badan Tengah Powerbank (Kembung)', '1. Cek Bodi Tengah Powerbank (Menggelembung)', '1. Inspect Center Shell for Battery Bulge'),
        howToCheck: T(
          lang,
          'Perhatikan bahagian tengah penutup powerbank dari sisi rendah untuk mengesan bonjolan sel bateri Li-Po.',
          'Amati permukaan tengah casing powerbank dari sudut rendah untuk mendeteksi baterai menggembung.',
          'Check the center shell at a low angle to spot any outward bulge from a swollen Li-Po pouch pack.',
        ),
        visualFinding: T(
          lang,
          'Casing tengah terangkat sedikit (~3mm) — petunjuk kuat sel bateri Li-Po 20,000mAh sudah kembung & drop.',
          'Bodi tengah tampak agak terangkat — tanda kuat sel baterai Li-Po di dalamnya sudah kembung & soak.',
          'Noticeable center housing swell (~3mm) — strong indicator of a swollen, degraded internal Li-Po pack.',
        ),
        suspectedPart: T(lang, 'Pek Bateri Li-Po 20,000mAh', 'Paket Sel Li-Po 20.000mAh', 'Li-Po Battery Pack'),
        severity: 'critical',
        markerLocalPos: [0, 0.52, 0.15],
        flipDevice: false,
        focusYaw: 0.45,
        focusPitch: 0.52,
        focusZoom: 3.3,
      },
      {
        id: 'pb_vis_ports',
        zone: 'ports_buttons',
        title: T(lang, '2. Periksa Port USB-C PD & Dual USB-A', '2. Cek Port USB-C PD & Dual USB-A', '2. Inspect USB-C PD & USB-A Ports'),
        howToCheck: T(
          lang,
          'Suluh ke dalam soket USB-C dan USB-A untuk melihat kesan kerak hijau, pin bengkok, atau habuk padat.',
          'Senter ke dalam lubang USB-C dan USB-A untuk melihat kerak hijau korosi, pin bengkok, atau debu.',
          'Shine the inspection light inside the USB-C and USB-A ports to spot green corrosion crust or lint.',
        ),
        visualFinding: T(
          lang,
          'Terdapat kerak pengoksidaan kehijauan pada lidah port USB-C — perlu disapu bersih dengan IPA 99%.',
          'Terlihat kerak oksidasi kehijauan pada pin USB-C — wajib dibersihkan dengan kuas IPA 99%.',
          'Greenish oxidation crust detected on the USB-C tongue pins — requires 99% IPA brush cleaning.',
        ),
        suspectedPart: T(lang, 'Papan Port USB-C PD', 'Board Port USB-C PD', 'USB-C PD Port Board'),
        severity: 'warning',
        markerLocalPos: [0.22, 0.28, -0.96],
        flipDevice: false,
        focusYaw: 2.95,
        focusPitch: 0.72,
        focusZoom: 3.1,
      },
      {
        id: 'pb_vis_leds',
        zone: 'front_display',
        title: T(lang, '3. Uji Butang Semak & LED Penunjuk', '3. Cek Tombol & Lampu LED Indikator', '3. Check Capacity Button & LED Strip'),
        howToCheck: T(
          lang,
          'Tekan butang kuasa sisi dan lihat sama ada lampu penunjuk 4-LED menyala atau kekal padam.',
          'Tekan tombol cek daya dan perhatikan apakah 4 lampu LED indikator berkedip atau mati total.',
          'Tap the side power-check button and observe if the 4-bar LED capacity strip responds.',
        ),
        visualFinding: T(
          lang,
          'LED penunjuk langsung tidak menyala — mengesahkan modul BMS terkunci akibat sel bawah 2.5V.',
          'Lampu LED mati total — menandakan BMS memutus arus karena voltase sel di bawah batas aman.',
          'Capacity LEDs stay dead — confirms BMS protection lockout from deep cell discharge.',
        ),
        suspectedPart: T(lang, 'Modul BMS & Penutup', 'Modul BMS & Casing', 'BMS Module & Shell'),
        severity: 'info',
        markerLocalPos: [-0.4, 0.5, -0.6],
        flipDevice: false,
        focusYaw: -0.6,
        focusPitch: 0.65,
        focusZoom: 3.3,
      },
    ];
  }

  if (deviceId === 'inverter') {
    return [
      {
        id: 'inv_vis_input',
        zone: 'vents_io',
        title: T(lang, '1. Terminal Input 12V & Fius Luar', '1. Terminal Aki 12V & Area Sekring', '1. 12V Input Terminals & Fuse Bay'),
        howToCheck: T(
          lang,
          'Periksa skru terminal merah (+)/hitam (-) 12V dan bau hangit di sekeliling ruang fius input.',
          'Periksa baut terminal merah (+)/hitam (-) 12V serta bau gosong di area sekring masuk.',
          'Inspect red (+)/black (-) 12V input binding posts and check for scorch odors near the fuse bay.',
        ),
        visualFinding: T(
          lang,
          'Terminal input kelihatan kesan percikan kecil — kemungkinan fius 30A putus akibat pemasangan terbalik.',
          'Terminal input ada bekas percikan kecil — indikasi kuat sekring 30A putus atau terpasang terbalik.',
          'Minor arc marks on 12V input terminals — strong sign of a blown 30A protection fuse.',
        ),
        suspectedPart: T(lang, 'Fius Input 12V 30A', 'Sekring Input 12V 30A', '30A 12V Input Fuse'),
        severity: 'critical',
        markerLocalPos: [-0.65, 0.35, 0.95],
        flipDevice: false,
        focusYaw: -0.45,
        focusPitch: 0.68,
        focusZoom: 3.7,
      },
      {
        id: 'inv_vis_outlet',
        zone: 'front_display',
        title: T(lang, '2. Soket Output AC 220V & Kipas Penyejuk', '2. Stopkontak AC 220V & Kipas Pendingin', '2. 220V AC Socket & Cooling Fan'),
        howToCheck: T(
          lang,
          'Perhati penunjuk LED Fault/Power di panel hadapan serta pastikan bilah kipas belakang tidak tersangkut.',
          'Cek lampu indikator Power/Fault di panel depan dan pastikan bilah kipas pendingin bebas macet.',
          'Inspect front Power/Fault LEDs and spin-check the rear cooling fan for obstructions.',
        ),
        visualFinding: T(
          lang,
          'Bilah kipas berpusing bebas secara mekanikal, namun tiada LED kuasa menyala kerana laluan primer mati.',
          'Bilah kipas tidak macet, namun lampu indikator mati total karena jalur daya primer terputus.',
          'Cooling fan spins freely by hand, but front status LEDs remain dead due to primary fault.',
        ),
        suspectedPart: T(lang, 'Bank MOSFET IRFZ44N', 'Bank MOSFET IRFZ44N', 'Primary IRFZ44N MOSFET Bank'),
        severity: 'warning',
        markerLocalPos: [0.65, 0.45, 0.92],
        flipDevice: false,
        focusYaw: 0.45,
        focusPitch: 0.7,
        focusZoom: 3.8,
      },
      {
        id: 'inv_vis_chassis',
        zone: 'back_shell',
        title: T(lang, '3. Casis Heatsink Aluminium & Skru Keselamatan', '3. Casing Heatsink Aluminium & Sekrup', '3. Aluminum Heatsink Shell & HV Warning'),
        howToCheck: T(
          lang,
          'Semak 6 skru plat atas dan ingat amaran keselamatan kapasitor bas 400V DC di dalam inverter.',
          'Cek 6 sekrup pelat atas dan ingat bahaya muatan sisa kapasitor bus 400V DC sebelum membongkar.',
          'Verify all 6 top aluminum cover screws and note the 400V DC internal bus discharge warning.',
        ),
        visualFinding: T(
          lang,
          'Casing aluminium lengkap dengan 6 skru — wajib nyahcas kapasitor bas 400V sebaik penutup dibuka.',
          'Casing aluminium lengkap 6 sekrup — wajib discharge kapasitor 400V begitu penutup dibuka.',
          'Aluminum shell and 6 screws intact — discharge the 400V DC bus capacitor as soon as opened.',
        ),
        suspectedPart: T(lang, 'Kapasitor Bas 400V DC', 'Kapasitor Bus 400V DC', '400V DC Bus Capacitor'),
        severity: 'info',
        markerLocalPos: [0, 0.92, -0.2],
        flipDevice: false,
        focusYaw: 0.15,
        focusPitch: 0.55,
        focusZoom: 3.9,
      },
    ];
  }

  // adapter
  return [
    {
      id: 'adp_vis_led',
      zone: 'front_display',
      title: T(lang, '1. Periksa LED Status & Kabel Output 12V/5V', '1. Cek LED Indikator & Kabel Output 12V/5V', '1. Check Status LED & Dual 12V/5V Leads'),
      howToCheck: T(
        lang,
        'Perhati lampu penunjuk status pada bucu penyesuai serta keadaan palam keluaran 12V & 5V.',
        'Amati lampu indikator kecil pada adaptor serta kondisi konektor output 12V dan 5V.',
        'Inspect the adapter status indicator bezel and examine both 12V and 5V output connector pins.',
      ),
      visualFinding: T(
        lang,
        'Penunjuk LED berkelip lemah secara berkala — tanda klasik litar perlindungan sekunder aktif akibat pintas atau elco kering.',
        'Lampu indikator hanya berkedip lemah — ciri khas adaptor masuk mode proteksi akibat dioda short atau elco kembung.',
        'Blinking indicator symptom points directly to secondary hiccup protection from a shorted rectifier or bulged caps.',
      ),
      suspectedPart: T(lang, 'Elco Output & Diod Schottky', 'Elco Output & Dioda Schottky', 'Output Caps & Schottky Diode'),
      severity: 'critical',
      markerLocalPos: [0.65, 0.42, 0.48],
      flipDevice: false,
      focusYaw: 0.55,
      focusPitch: 0.62,
      focusZoom: 3.4,
    },
    {
      id: 'adp_vis_shell',
      zone: 'back_shell',
      title: T(lang, '2. Periksa Casing Atas & Kesan Haba', '2. Cek Casing Plastik & Jejak Panas', '2. Inspect Plastic Enclosure for Heat Marks'),
      howToCheck: T(
        lang,
        'Sentuh dan perhatikan bahagian atas casing plastik sama ada berubah warna kekuningan akibat panas dalaman.',
        'Periksa bagian atas bodi plastik apakah tampak menguning atau melengkung akibat panas berlebih.',
        'Look across the top ABS enclosure for yellowing or heat warping above the rectifier zone.',
      ),
      visualFinding: T(
        lang,
        'Sedikit tanda haba di kawasan sekunder berhampiran diod penerus & elco output.',
        'Terlihat sedikit jejak panas di area sekunder tepat di atas dioda penyearah & elco output.',
        'Faint thermal discoloration above the secondary rectifier and output filter capacitors.',
      ),
      suspectedPart: T(lang, 'Diod Penerus Schottky 5V/12V', 'Dioda Schottky Rel 5V/12V', 'Dual Schottky Rectifier'),
      severity: 'warning',
      markerLocalPos: [0.15, 0.58, -0.15],
      flipDevice: false,
      focusYaw: -0.35,
      focusPitch: 0.55,
      focusZoom: 3.5,
    },
    {
      id: 'adp_vis_ac',
      zone: 'vents_io',
      title: T(lang, '3. Soket Input AC & Skru Bodi', '3. Soket AC Masuk & 4 Sekrup Bodi', '3. AC Mains Inlet & 4 Enclosure Screws'),
      howToCheck: T(
        lang,
        'Pastikan kabel AC dicabut dan 4 skru penutup lengkap sebelum membuka casing penyesuai.',
        'Pastikan kabel AC sudah dicabut dan 4 sekrup bodi lengkap sebelum membongkar casing.',
        'Ensure the AC mains cord is unplugged and check the 4 housing screws before opening.',
      ),
      visualFinding: T(
        lang,
        'Soket AC dalam keadaan baik; bersedia untuk dibuka dan nyahcas kapasitor primer 400V.',
        'Soket AC aman; siap dibuka dan dilakukan discharge pada kapasitor primer 400V.',
        'AC mains socket looks intact; ready to open and safely discharge the 400V primary capacitor.',
      ),
      suspectedPart: T(lang, 'Kapasitor Primer 400V & Skru', 'Kapasitor Primer 400V & Sekrup', '400V Primary Cap & Screws'),
      severity: 'info',
      markerLocalPos: [-0.85, 0.35, 0],
      flipDevice: false,
      focusYaw: -0.95,
      focusPitch: 0.66,
      focusZoom: 3.5,
    },
  ];
}

export interface PowerTestGuideCopy {
  modalTitle: string;
  step1Title: string;
  step1Desc: string;
  step1Btn: string;
  step2Title: string;
  step2Desc: string;
  step2Btn: string;
  step3Title: string;
  step3Desc: string;
  checkRailLabel: string;
  checkFuncLabel: string;
  checkThermalLabel: string;
  passBtn: string;
  click3dHint: string;
  connectedTag: string;
  bootedTag: string;
}

export function getPowerTestGuideCopy(
  deviceId: DeviceId,
  lang: AppLanguage,
  phoneFault?: PhoneFaultType,
): PowerTestGuideCopy {
  const isPhone = isSmartphoneDevice(deviceId);
  const funcLabel = isPhone
    ? phoneFault === 'charging_port'
      ? T(lang, 'Uji Arus Fast Charge (2.40A)', 'Tes Arus Fast Charge (2.40A)', 'Verify Fast Charge Current (2.40A)')
      : phoneFault === 'power_button'
        ? T(lang, 'Uji Respons Tekan Butang On/Off', 'Tes Respon Tombol On/Off', 'Verify Power Key Wake/Sleep')
        : T(lang, 'Uji Paparan Skrin & Sentuhan', 'Tes Layar & Sentuhan Digitizer', 'Verify Display Brightness & Touch')
    : deviceId === 'laptop'
      ? T(lang, 'Uji Putaran Kipas & Paparan Boot', 'Tes Putaran Kipas & Booting', 'Verify Fan Spin & Boot POST')
      : deviceId === 'monitor'
        ? T(lang, 'Uji Lampu Latar & Gambar Paparan', 'Tes Backlight & Tampilan Gambar', 'Verify Uniform Backlight & Picture')
        : deviceId === 'amplifier'
          ? T(lang, 'Uji Output Audio Stereo Bebas Dengung', 'Tes Output Audio Bebas Dengung', 'Verify Clean Stereo Audio Output')
          : deviceId === 'powerbank'
            ? T(lang, 'Uji Output USB-C 5V/9V PD & 4 LED', 'Tes Output USB-C 5V/9V PD & 4 LED', 'Verify 5V/9V USB-PD Output & LEDs')
            : deviceId === 'inverter'
              ? T(lang, 'Uji Output 220V AC & Kipas Penyejuk', 'Tes Output 220V AC & Kipas Pendingin', 'Verify 220V AC Output & Cooling Fan')
              : deviceId === 'adapter'
                ? T(lang, 'Uji Rel Output Dual 12V & 5V Stabil', 'Tes Output Dual Rail 12V & 5V Stabil', 'Verify Steady 12V & 5V Output Rails')
                : T(lang, 'Uji Kipas PSU & Isyarat Power Good', 'Tes Kipas PSU & Sinyal Power Good', 'Verify PSU Fan & Power-Good Signal');

  return {
    modalTitle: T(lang, 'Proses Cara Uji Nyala Peranti', 'Proses Cara Uji Nyala Perangkat', 'Device Power-On Test Procedure'),
    step1Title: T(lang, '1. Sambung Kabel Kuasa / Pengecas', '1. Colok Kabel Cas / Sumber Daya', '1. Connect Power / Charger Cable'),
    step1Desc: isPhone
      ? T(
          lang,
          'Cucuk kabel pengecas USB ke port bawah untuk membekalkan voltan VBUS & periksa arus awal masuk.',
          'Colok kabel charger ke port bawah untuk mengalirkan tegangan VBUS & cek arus masuk.',
          'Plug the test charging cable into the bottom port to verify standby VBUS & initial current draw.',
        )
      : T(
          lang,
          'Sambungkan kabel bekalan kuasa ujian ke soket input peranti dan perhatikan LED tunggu sedia.',
          'Sambungkan kabel daya uji ke soket input perangkat dan amati LED standby.',
          'Connect the test power cable to the device inlet and watch the standby LED rail.',
        ),
    step1Btn: T(lang, 'Sambung Kabel Kuasa', 'Colok Kabel Daya', 'Plug Power Cable'),
    step2Title: T(lang, '2. Tekan Butang Kuasa (On/Off)', '2. Tekan Tombol Power (On/Off)', '2. Press Power Button (Boot Test)'),
    step2Desc: isPhone
      ? T(
          lang,
          'Tekan butang On/Off di sisi telefon untuk memulakan boot skrin zer0 OS dan menguji tindak balas paparan.',
          'Tekan tombol On/Off di samping HP untuk menyalakan logo boot zer0 OS dan cek tampilan layar.',
          'Press the side power button to trigger the zer0 OS boot sequence and illuminate the display.',
        )
      : T(
          lang,
          'Hidupkan suis kuasa utama untuk menguji putaran kipas, LED status serta keluaran beban.',
          'Tekan tombol power utama untuk mengaktifkan kipas, LED indikator, dan output beban.',
          'Turn on the main power switch to spin cooling fans, illuminate status LEDs, and energize output rails.',
        ),
    step2Btn: T(lang, 'Tekan Butang Kuasa', 'Tekan Tombol Power', 'Press Power Button'),
    step3Title: T(lang, '3. Semak Fungsi & Kestabilan Suhu', '3. Cek Fungsi & Stabilitas Suhu', '3. Verify Functions & Thermal Load'),
    step3Desc: T(
      lang,
      'Sahkan ketiga-tiga bacaan ujian di bawah stabil pada paras hijau sebelum menyerahkan barang kepada pelanggan.',
      'Pastikan ketiga hasil pengujian di bawah stabil di zona hijau sebelum perangkat diserahkan.',
      'Confirm all three live diagnostic checks stabilize in the green safe zone before sign-off.',
    ),
    checkRailLabel: T(lang, 'Voltan & Arus Stabil', 'Tegangan & Arus Stabil', 'Stable Voltage & Current'),
    checkFuncLabel: funcLabel,
    checkThermalLabel: T(lang, 'Suhu Beban Selamat (Normal)', 'Suhu Kerja Aman (Normal)', 'Safe Load Thermals (Normal)'),
    passBtn: T(lang, 'Sahkan Lulus Uji Nyala', 'Konfirmasi Lulus Uji Nyala', 'Confirm Power Test Passed'),
    click3dHint: T(
      lang,
      'Anda boleh klik terus pada peranti 3D atau tekan butang langkah di sini.',
      'Klik langsung pada perangkat 3D atau tekan tombol langkah di panel ini.',
      'Click directly on the 3D device or use the step button here.',
    ),
    connectedTag: T(lang, 'Kabel Terpasang', 'Kabel Terhubung', 'Cable Connected'),
    bootedTag: T(lang, 'Peranti Menyala', 'Perangkat Menyala', 'Powered On'),
  };
}
