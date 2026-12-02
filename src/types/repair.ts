export type DeviceId =
  | 'smartphone_android'
  | 'smartphone_4g'
  | 'smartphone_ios'
  | 'laptop'
  | 'psu'
  | 'monitor'
  | 'amplifier'
  | 'powerbank'
  | 'inverter'
  | 'adapter';

export type AppLanguage = 'ms' | 'id' | 'en';

export type ToolId =
  | 'inspect'
  | 'screwdriver'
  | 'safety'
  | 'multimeter'
  | 'solder'
  | 'hot_air'
  | 'thermal'
  | 'thermal_cam'
  | 'cutter'
  | 'sucker';

export type ThermalPalette = 'ironbow' | 'lava' | 'arctic';

export type MultimeterMode =
  | 'dc_volts'
  | 'resistance'
  | 'continuity'
  | 'capacitance';

export type CameraPreset = 'overview' | 'top' | 'macro' | 'angle';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type FpsLimitOption = 30 | 60 | 120 | 0; // 0 = Unlimited

export type PhoneModelId =
  | 'redmi_note_11'
  | 'galaxy_a54'
  | 'oppo_a57'
  | 'realme_c15'
  | 'iphone_xr'
  | 'iphone_15_pro';

export interface PhoneModelSpec {
  id: PhoneModelId;
  baseDeviceId: 'smartphone_android' | 'smartphone_4g' | 'smartphone_ios';
  brand: string;
  name: string;
  year: string;
  socChip: string;
  batteryCode: string;
  batteryMah: number;
  pcbVariant: 'dark' | 'green' | 'matte_black';
  backFinishHex: number;
  frameHex: number;
  accentHex: number;
  exteriorSummary: Record<AppLanguage, string>;
  interiorSummary: Record<AppLanguage, string>;
  complaints: Record<AppLanguage, string[]>;
}

export interface RepairSettings {
  language: AppLanguage;
  graphicsQuality: GraphicsQuality;
  fpsLimit: FpsLimitOption;
  shadowsEnabled: boolean;
  particlesEnabled: boolean;
  renderScale: number; // 0.75, 1.0, 1.25, 1.5
  showFpsCounter: boolean;
  soundEnabled: boolean;
  showServiceTools: boolean;
}

export const DEFAULT_REPAIR_SETTINGS: RepairSettings = {
  language: 'ms',
  graphicsQuality: 'medium',
  fpsLimit: 60,
  shadowsEnabled: true,
  particlesEnabled: true,
  renderScale: 1.0,
  showFpsCounter: true,
  soundEnabled: true,
  showServiceTools: true,
};

export type RepairDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export interface DifficultyProfile {
  id: RepairDifficulty;
  name: string;
  badge: string;
  tagline: string;
  maxMistakes: number;
  showTargetHighlights: boolean;
  multiFaultDiagnostics: boolean;
  strictSafetyMode: 'forgiving' | 'standard' | 'strict';
  faultSummary: string;
  safetySummary: string;
}

export const DIFFICULTY_PROFILES: Record<RepairDifficulty, DifficultyProfile> = {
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
    badge: 'Master',
    tagline: 'Mode bengkel master tanpa toleransi kesalahan K3, suhu tinggi, dan bayaran tertinggi.',
    maxMistakes: 2,
    showTargetHighlights: false,
    multiFaultDiagnostics: true,
    strictSafetyMode: 'strict',
    faultSummary: 'Diagnosa kritis multi-rel dengan lonjakan suhu maksimum & tanpa sorotan target.',
    safetySummary: 'Batas 2 kesalahan; prosedur ESD, putus baterai, dan discharge 400V wajib 100% disiplin.',
  },
};

export interface MultimeterReading {
  display: string;
  unit: string;
  isBeep: boolean;
  status: 'normal' | 'fault' | 'danger' | 'open';
  interpretation: string;
}

export interface PartSpec {
  id: string;
  name: string;
  category:
    | 'Casing & Sekrup'
    | 'Keselamatan & Daya'
    | 'PCB & IC'
    | 'Kapasitor & Fuse'
    | 'Pendingin & Termal'
    | 'Display & Audio';
  functionDesc: string;
  realLifeCheck: string;
  safetyWarning?: string;
  faultSymptom?: string;
  explodedOffset: [number, number, number];
  isScrew?: boolean;
  isCover?: boolean;
  requiresDischargeBeforeTouch?: boolean;
  requiresBatteryDisconnect?: boolean;
  readings: {
    healthy: Record<MultimeterMode, MultimeterReading>;
    faulty?: Record<MultimeterMode, MultimeterReading>;
  };
}

export type StepActionKind =
  | 'safety_esd'
  | 'safety_discharge'
  | 'disconnect_battery'
  | 'reconnect_battery'
  | 'unscrew'
  | 'remove_cover'
  | 'measure_multimeter'
  | 'clean_thermal'
  | 'apply_thermal'
  | 'apply_glue'
  | 'desolder_replace'
  | 'reflow_solder'
  | 'trim_leads'
  | 'pull_excess_trace'
  | 'scrape_pad'
  | 'tin_pad'
  | 'solder_jumper'
  | 'apply_epoxy'
  | 'reinstall_cover'
  | 'fasten_screws'
  | 'power_test';

export interface RepairStep {
  id: string;
  title: string;
  actionKind: StepActionKind;
  requiredTool: ToolId;
  requiredMultimeterMode?: MultimeterMode;
  targetPartIds: string[];
  instruction: string;
  realLifeTip: string;
  safetyNote?: string;
}

export interface RealLifeGuideSection {
  title: string;
  summary: string;
  bullets: string[];
}

export interface DeviceCase {
  id: DeviceId;
  name: string;
  subtitle: string;
  difficulty: 'Pemula' | 'Menengah' | 'Lanjutan';
  estimatedMinutes: string;
  realLifeSymptom: string;
  rootCause: string;
  safetyBrief: string;
  toolsSummary: string[];
  parts: Record<string, PartSpec>;
  steps: RepairStep[];
  realLifeGuide: RealLifeGuideSection[];
  powerTestResult: {
    title: string;
    metrics: Array<{ label: string; before: string; after: string }>;
    summary: string;
  };
}

export interface PerformanceTelemetry {
  fps: number;
  frameMs: number;
  isSoftwareGl: boolean;
  gpuName: string;
}

export interface MultimeterProbeState {
  mode: MultimeterMode;
  partName: string | null;
  reading: MultimeterReading | null;
  timestamp: number;
}

export interface ThermalProbeState {
  partId: string | null;
  partName: string | null;
  spotTempC: number;
  maxBoardTempC: number;
  ambientTempC: number;
  status: 'normal' | 'warm' | 'hotspot' | 'cover_blocked';
  diagnosis: string;
  palette: ThermalPalette;
  timestamp: number;
}

export interface DevicePowerState {
  deviceId: DeviceId;
  chargePercent: number;
  voltageDisplay: string;
  sourceLabel: string;
  powerRole: 'battery' | 'capacitor_hv';
  isConnected: boolean;
  isCritical: boolean;
  severity: 'critical' | 'warning' | 'isolated' | 'healthy';
  statusLabel: string;
  warningMessage: string | null;
}

export interface CareerProgress {
  completedDevices: Partial<Record<DeviceId, { completedAt: string; bestTimeSec: number; safetyMistakes: number }>>;
  totalRepairs: number;
  totalZerEarned?: number;
  perfectRepairs?: number;
  hardExpertStreak: number;
  streakBonusActive: boolean;
  dailyLoginStreak: number;
  lastLoginDate: string;
  lastDailyBonusDate: string | null;
}

export type PartNoteStatus = 'rusak' | 'cek' | 'diperbaiki';

export interface FaultyPartNote {
  id: string;
  partName: string;
  observation: string;
  status: PartNoteStatus;
  createdAt: string;
}

export interface RepairOrderNote {
  id: string;
  text: string;
  done: boolean;
}

export interface DeviceTechnicianNotebook {
  faultyParts: FaultyPartNote[];
  repairSequence: RepairOrderNote[];
  memo: string;
  updatedAt: string;
}

export interface RepairHint {
  stepIndex: number;
  stepTitle: string;
  level: 'subtle' | 'detailed';
  suggestion: string;
  detailNote?: string;
  focusCategory?: string;
  suggestedTool?: ToolId;
  suggestedMultimeterMode?: MultimeterMode;
  targetPartId?: string | null;
  timestamp: number;
}

export type JournalMilestoneKind =
  | 'session_start'
  | 'safety_secured'
  | 'teardown'
  | 'diagnosis'
  | 'repair_action'
  | 'reassembly'
  | 'power_test_pass'
  | 'power_test_fail'
  | 'manual_snapshot';

export interface RepairJournalMilestoneEvent {
  stepIndex: number;
  stepTitle: string;
  milestoneKind: JournalMilestoneKind;
  summary: string;
  toolLabel: string;
  screenshotDataUrl: string | null;
  timestamp: string;
}

export interface RepairJournalEntry extends RepairJournalMilestoneEvent {
  id: string;
  elapsedSec: number;
}

export interface RepairJournalSession {
  id: string;
  deviceId: DeviceId;
  deviceName: string;
  difficulty: RepairDifficulty;
  startedAt: string;
  completedAt: string | null;
  outcome: 'in_progress' | 'completed' | 'failed';
  safetyMistakes: number;
  mistakeCount: number;
  entries: RepairJournalEntry[];
}

export type SupplySection = 'soldering' | 'cleaning' | 'components';

export type SparePartCategory =
  | 'Kapasitor & Fuse'
  | 'Resistor & SMD'
  | 'Baterai & Display'
  | 'Termal & Solder';

export type PhoneFaultType =
  | 'charging_port'
  | 'swollen_battery'
  | 'lcd_broken'
  | 'power_button'
  | 'mainboard_short'
  | 'broken_trace';

export type JumperGaugeId = '0.01mm' | '0.02mm' | '0.10mm';

export type SparePartId =
  | 'part_lipo_battery'
  | 'part_4g_battery'
  | 'part_ios_battery'
  | 'part_charging_port'
  | 'part_lcd_screen'
  | 'part_power_flex'
  | 'part_pmic_ic'
  | 'part_led_strip'
  | 'part_elco_cap'
  | 'part_hv_cap'
  | 'part_glass_fuse'
  | 'part_resistor_ceramic'
  | 'part_resistor_smd'
  | 'part_thermal_paste'
  | 'part_ipa_cleaner'
  | 'part_solder_flux'
  | 'part_solder_wick'
  | 'part_esd_brush_swab'
  | 'part_jumper_wire'
  | 'part_uv_epoxy'
  | 'part_power_mosfet'
  | 'part_schottky_diode';

export interface SparePartCatalogItem {
  id: SparePartId;
  sku: string;
  name: string;
  supplySection: SupplySection;
  category: SparePartCategory;
  specs: string;
  unitPrice: number;
  bulkQty: number;
  bulkPrice: number;
  defaultStock: number;
  defaultMinStock: number;
  compatibleDevices: DeviceId[];
  usageSummary: string;
}

export interface SparePartStockEntry {
  quantity: number;
  minThreshold: number;
  totalUsed: number;
}

export interface SparePartTransaction {
  id: string;
  kind: 'purchase' | 'consume' | 'reward' | 'grant' | 'adjust';
  title: string;
  detail: string;
  amountDelta: number;
  stockDelta?: { partId: SparePartId; qty: number };
  timestamp: string;
}

export interface SparePartsInventoryState {
  balance: number;
  stock: Record<SparePartId, SparePartStockEntry>;
  transactions: SparePartTransaction[];
}

export interface ServicePayoutSummary {
  deviceId: DeviceId;
  basePay: number;
  difficultyMultiplier: number;
  safetyBonus: number;
  streakBonus?: number;
  streakBonusApplied?: boolean;
  dailyLoginBonus?: number;
  dailyLoginBonusRate?: number;
  dailyLoginStreak?: number;
  totalEarned: number;
  newBalance: number;
}

export type CabinetDrawerId =
  | 'drawer_battery'
  | 'drawer_cap_fuse'
  | 'drawer_thermal_ipa'
  | 'drawer_solder_smd';

export interface CabinetPromptState {
  sparePartId: SparePartId;
  partName: string;
  drawerId: CabinetDrawerId;
  drawerLabel: string;
  stockQty: number;
  isStaged: boolean;
}

export interface ActionProgressState {
  actionKind: StepActionKind;
  partName: string;
  phaseLabel: string;
  detailLabel: string;
  progress: number; // 0..1
}

export type PaymentMethod = 'cash' | 'online_qr';

export interface CustomerAppearance {
  shirtHex: number;
  pantsHex: number;
  skinHex: number;
  hairHex: number;
  accentHex: number;
  hasGlasses: boolean;
  hasCap: boolean;
}

export interface CustomerOrder {
  id: string;
  customerName: string;
  appearance: CustomerAppearance;
  deviceId: DeviceId;
  phoneModelId?: PhoneModelId;
  phoneFault?: PhoneFaultType;
  difficulty: RepairDifficulty;
  serviceTag: string;
  complaint: string;
  quotedReward: number;
  paymentMethod: PaymentMethod;
  qrReference: string;
  arrivedAt: number;
  status: 'waiting' | 'active' | 'ready_to_pay';
}

export interface CustomerSpeechBubble {
  orderId: string;
  customerName: string;
  appearance?: CustomerAppearance;
  deviceName: string;
  faultLabel: string;
  complaint: string;
  paymentMethod: PaymentMethod;
  xPct: number;
  yPct: number;
  distance: number;
  status: CustomerOrder['status'];
}

export interface SolderThermalState {
  active: boolean;
  phase: 'desolder' | 'solder' | 'reflow' | 'tin_pad' | 'solder_jumper';
  partName: string;
  activePinIndex: number;
  pinCount: number;
  pinTempsC: number[];
  pinProgress: number[];
  pinSolderRemaining?: number[];
  pinDone: boolean[];
  isTouching: boolean;
  activePinTempC: number;
  optimalMinC: number;
  optimalMaxC: number;
  overheatTempC: number;
  status: 'cold' | 'warming' | 'optimal' | 'overheat' | 'done';
}

export interface JumperWireState {
  active: boolean;
  partName: string;
  requiredGauge: JumperGaugeId;
  selectedGauge: JumperGaugeId;
  traceLineLabel: string;
  gaugeMatched: boolean;
}

export type PartMountKind = 'tht' | 'smd' | 'wire' | 'battery';

export interface PcbState {
  supported: boolean;
  opened: boolean;
  flipped: boolean;
  coverRemoved: boolean;
  needsFlipForCurrentStep: boolean;
  needsSeatForCurrentStep: boolean;
}

export interface LeadTrimState {
  active: boolean;
  partId: string;
  partName: string;
  pinCount: number;
  trimmedPins: boolean[];
  activePinIndex: number;
  trimLengthMm: number;
  idealMinMm: number;
  idealMaxMm: number;
}

export interface ScrubCleanState {
  active: boolean;
  partName: string;
  progress: number;
  isMoving: boolean;
  mode?: 'clean' | 'scrape';
}

export interface HotAirSettings {
  tempC: number; // 100..480 °C
  airflow: number; // 10..100 %
}

export type ToolMaintenanceKind = 'battery' | 'hardware';
export type ToolMaintenanceCondition = 'good' | 'low' | 'broken';

export interface SingleToolMaintenanceState {
  toolId: ToolId;
  kind: ToolMaintenanceKind;
  level: number; // 0..100 (% battery or tip/element health)
  condition: ToolMaintenanceCondition;
  repairCount: number;
  replaceCount: number;
}

export interface ToolMaintenanceState {
  tools: Record<ToolId, SingleToolMaintenanceState>;
  lastUpdatedAt: string;
}

export type VisualCheckZone = 'front_display' | 'back_shell' | 'ports_buttons' | 'vents_io';

export interface VisualCheckPoint {
  id: string;
  zone: VisualCheckZone;
  title: string;
  howToCheck: string;
  visualFinding: string;
  suspectedPart: string;
  severity: 'critical' | 'warning' | 'info';
  markerLocalPos: [number, number, number];
  flipDevice: boolean;
  focusYaw: number;
  focusPitch: number;
  focusZoom: number;
}

export type PowerTestPhase = 'idle' | 'connect_power' | 'press_power' | 'verify_load' | 'passed';

export interface PowerTestProgressState {
  active: boolean;
  phase: PowerTestPhase;
  cableConnected: boolean;
  powerPressed: boolean;
  bootProgress: number;
  loadChecked: {
    railVoltage: boolean;
    primaryFunction: boolean;
    thermalLoad: boolean;
  };
  voltageText: string;
  currentText: string;
  tempText: string;
}

export interface StepSubTargetProgress {
  doneIds: string[];
  remainingIds: string[];
  totalCount: number;
}
