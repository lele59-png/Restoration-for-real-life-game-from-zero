import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Truck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { TOOL_INFO } from './data/devices';
import { repairAudio } from './engine/audio';
import { RepairSceneEngine } from './engine/RepairSceneEngine';
import { CustomerCounterModal, CustomerPaymentModal } from './components/CustomerModals';
import { DeviceSelectScreen } from './components/DeviceSelectScreen';
import { DifficultyModal } from './components/DifficultyModal';
import { JournalModal } from './components/JournalModal';
import { RealLifeGuideModal } from './components/RealLifeGuideModal';
import { SettingsModal } from './components/SettingsModal';
import { SparePartsModal } from './components/SparePartsModal';
import {
  loadTechnicianAvatar,
  saveTechnicianAvatar,
  TechnicianProfileOverlay,
} from './components/TechnicianProfileOverlay';
import { ToolMaintenanceModal } from './components/ToolMaintenanceModal';
import { WorkbenchHud } from './components/WorkbenchHud';
import { WorkshopWalkthroughView } from './components/WorkshopWalkthroughView';
import { Zer0SplashScreen } from './components/Zer0SplashScreen';
import { generateRandomCustomerOrder, pickRandomDifficulty } from './data/customers';
import { getDefaultPhoneModelForDevice, getPhoneModelSpec } from './data/phoneModels';
import {
  computeServicePayout,
  EMERGENCY_WORKSHOP_GRANT,
  formatRupiah,
  getDailyLoginBonusRate,
  getLocalDateKey,
  getRequiredSparePartForStep,
  isDailyFirstRepairBonusAvailable,
  sanitizeInventoryState,
  SPARE_PART_CATALOG,
  SPARE_PART_MAP,
  syncDailyLoginCareer,
} from './data/spareParts';
import {
  applyToolWearToState,
  computeToolCondition,
  countToolsNeedingMaintenance,
  sanitizeToolMaintenanceState,
  TOOL_MAINTENANCE_SPECS,
  TOOL_MAINTENANCE_STORAGE_KEY,
} from './data/toolMaintenance';
import {
  getLocalizedDeviceCase,
  getLocalizedSparePart,
} from './i18n/deviceLocalization';
import { getDifficultyProfiles, getUiText } from './i18n/translations';
import {
  ActionProgressState,
  AppLanguage,
  CabinetPromptState,
  CameraPreset,
  CareerProgress,
  CustomerOrder,
  DEFAULT_REPAIR_SETTINGS,
  DeviceId,
  DevicePowerState,
  DeviceTechnicianNotebook,
  HotAirSettings,
  JumperWireState,
  LeadTrimState,
  MultimeterMode,
  MultimeterProbeState,
  PartSpec,
  PcbState,
  PerformanceTelemetry,
  PhoneFaultType,
  PhoneModelId,
  PowerTestProgressState,
  RepairDifficulty,
  RepairHint,
  RepairJournalEntry,
  RepairJournalSession,
  RepairSettings,
  ScrubCleanState,
  ServicePayoutSummary,
  SolderThermalState,
  SparePartId,
  SparePartsInventoryState,
  SparePartTransaction,
  StepSubTargetProgress,
  SupplySection,
  ThermalPalette,
  ThermalProbeState,
  ToolId,
  ToolMaintenanceState,
} from './types/repair';

const SETTINGS_STORAGE_KEY = 'bengkel_elektronika_settings_v1';
const CAREER_STORAGE_KEY = 'bengkel_elektronika_career_v1';
const NOTES_STORAGE_KEY = 'rfz_technician_notes_v1';
const JOURNAL_STORAGE_KEY = 'rfz_repair_journal_v1';
const INVENTORY_STORAGE_KEY = 'rfz_spare_parts_inventory_v1';
const MAX_JOURNAL_SESSIONS = 15;

const VALID_DEVICE_IDS: DeviceId[] = [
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

function migrateDeviceId(rawId: unknown): DeviceId {
  if (rawId === 'smartphone') return 'smartphone_android';
  if (typeof rawId === 'string' && VALID_DEVICE_IDS.includes(rawId as DeviceId)) {
    return rawId as DeviceId;
  }
  return 'smartphone_android';
}

const APP_MISC_TEXT: Record<
  AppLanguage,
  {
    manualSnapshotToast: string;
    txServiceTitle: (name: string) => string;
    txServiceDetail: (base: string, bonus: string | null) => string;
    txConsumeTitle: (name: string) => string;
    txConsumeDetail: (dev: string, qty: number) => string;
    txBuyTitle: (name: string) => string;
    txBuyBulk: (qty: number) => string;
    txBuySingle: (qty: number) => string;
    txRestockTitle: (count: number) => string;
    txRestockDetail: (pcs: number) => string;
    txRestockOk: (cost: string) => string;
    txRestockInsufficient: string;
    txManualTitle: (name: string) => string;
    txManualDetail: (qty: number) => string;
    txGrantTitle: string;
    txGrantDetail: string;
  }
> = {
  ms: {
    manualSnapshotToast: 'Foto 3D disimpan ke Jurnal servis.',
    txServiceTitle: (name) => `Pendapatan Servis · ${name}`,
    txServiceDetail: (base, bonus) =>
      bonus ? `Upah ${base} + Bonus K3 ${bonus}` : `Upah ${base}`,
    txConsumeTitle: (name) => `Guna ${name}`,
    txConsumeDetail: (dev, qty) => `${dev} · Baki stok ${qty} pcs`,
    txBuyTitle: (name) => `Beli ${name}`,
    txBuyBulk: (qty) => `Pek borong ${qty} pcs`,
    txBuySingle: (qty) => `Belian satuan (${qty} pcs)`,
    txRestockTitle: (count) => `Isi Stok Minimum (${count} jenis)`,
    txRestockDetail: (pcs) => `Menambah ${pcs} komponen ke had stok minimum rak bengkel`,
    txRestockOk: (cost) => `Semua stok minimum diisi (${cost}).`,
    txRestockInsufficient: 'Baki dana bengkel tidak cukup untuk mengisi semua stok minimum.',
    txManualTitle: (name) => `Guna Manual · ${name}`,
    txManualDetail: (qty) => `Direkod keluar daripada rak bengkel (baki ${qty} pcs)`,
    txGrantTitle: 'Dana Bantuan Kecemasan Bengkel',
    txGrantDetail: 'Tambahan modal pusingan untuk isi semula stok komponen servis',
  },
  id: {
    manualSnapshotToast: 'Foto 3D disimpan ke Jurnal servis.',
    txServiceTitle: (name) => `Pendapatan Servis · ${name}`,
    txServiceDetail: (base, bonus) =>
      bonus ? `Jasa ${base} + Bonus K3 ${bonus}` : `Jasa ${base}`,
    txConsumeTitle: (name) => `Pakai ${name}`,
    txConsumeDetail: (dev, qty) => `${dev} · Sisa stok ${qty} pcs`,
    txBuyTitle: (name) => `Beli ${name}`,
    txBuyBulk: (qty) => `Paket grosir ${qty} pcs`,
    txBuySingle: (qty) => `Pembelian satuan (${qty} pcs)`,
    txRestockTitle: (count) => `Restock Stok Minimum (${count} jenis)`,
    txRestockDetail: (pcs) => `Mengisi ${pcs} komponen ke batas stok minimum rak bengkel`,
    txRestockOk: (cost) => `Seluruh stok minimum diisi (${cost}).`,
    txRestockInsufficient: 'Saldo bengkel tidak cukup untuk restock seluruh stok minimum.',
    txManualTitle: (name) => `Pemakaian Manual · ${name}`,
    txManualDetail: (qty) => `Dicatat keluar dari rak bengkel (sisa ${qty} pcs)`,
    txGrantTitle: 'Modal Kerja Bengkel Tanpa Bunga',
    txGrantDetail: 'Tambahan dana darurat untuk restock komponen servis',
  },
  en: {
    manualSnapshotToast: '3D snapshot saved to Repair Journal.',
    txServiceTitle: (name) => `Service Payout · ${name}`,
    txServiceDetail: (base, bonus) =>
      bonus ? `Fee ${base} + Safety Bonus ${bonus}` : `Fee ${base}`,
    txConsumeTitle: (name) => `Used ${name}`,
    txConsumeDetail: (dev, qty) => `${dev} · ${qty} pcs left`,
    txBuyTitle: (name) => `Bought ${name}`,
    txBuyBulk: (qty) => `Bulk bundle ${qty} pcs`,
    txBuySingle: (qty) => `Single purchase (${qty} pcs)`,
    txRestockTitle: (count) => `Restock Minimums (${count} types)`,
    txRestockDetail: (pcs) => `Replenished ${pcs} spare parts to minimum shelf stock`,
    txRestockOk: (cost) => `All minimum shelves restocked (${cost}).`,
    txRestockInsufficient: 'Insufficient workshop balance to restock all minimum thresholds.',
    txManualTitle: (name) => `Manual Stock Use · ${name}`,
    txManualDetail: (qty) => `Logged out from workshop shelf (${qty} pcs left)`,
    txGrantTitle: 'Zero-Interest Workshop Grant',
    txGrantDetail: 'Emergency working capital for spare part restocking',
  },
};

function loadInventory(): SparePartsInventoryState {
  try {
    const raw = localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (!raw) return sanitizeInventoryState(null);
    return sanitizeInventoryState(JSON.parse(raw));
  } catch {
    return sanitizeInventoryState(null);
  }
}

function persistInventory(next: SparePartsInventoryState): void {
  try {
    localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
}

function loadToolMaintenance(): ToolMaintenanceState {
  try {
    const raw = localStorage.getItem(TOOL_MAINTENANCE_STORAGE_KEY);
    if (!raw) return sanitizeToolMaintenanceState(null);
    return sanitizeToolMaintenanceState(JSON.parse(raw));
  } catch {
    return sanitizeToolMaintenanceState(null);
  }
}

function persistToolMaintenance(next: ToolMaintenanceState): void {
  try {
    localStorage.setItem(TOOL_MAINTENANCE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
}

function loadJournalSessions(): RepairJournalSession[] {
  try {
    const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as RepairJournalSession[]).map((s) => ({
      ...s,
      deviceId: migrateDeviceId(s.deviceId),
    }));
  } catch {
    return [];
  }
}

function persistJournalSessions(sessions: RepairJournalSession[]): void {
  const capped = sessions.slice(0, MAX_JOURNAL_SESSIONS);
  try {
    localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // Trim older screenshots if storage quota is tight
    const trimmed = capped.slice(0, 8).map((s, idx) =>
      idx >= 3
        ? { ...s, entries: s.entries.map((e) => ({ ...e, screenshotDataUrl: null })) }
        : s,
    );
    try {
      localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore storage quota
    }
  }
}

function createEmptyNotebook(): DeviceTechnicianNotebook {
  return {
    faultyParts: [],
    repairSequence: [],
    memo: '',
    updatedAt: new Date().toISOString(),
  };
}

function loadAllNotebooks(): Partial<Record<DeviceId, DeviceTechnicianNotebook>> {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DeviceTechnicianNotebook>;
    const migrated: Partial<Record<DeviceId, DeviceTechnicianNotebook>> = {};
    for (const [k, val] of Object.entries(parsed)) {
      const targetKey = migrateDeviceId(k);
      if (!migrated[targetKey]) {
        migrated[targetKey] = val;
      }
    }
    return migrated;
  } catch {
    return {};
  }
}

function loadSettings(): RepairSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_REPAIR_SETTINGS };
    const p = JSON.parse(raw) as Partial<RepairSettings>;
    return {
      language:
        p.language === 'ms' || p.language === 'id' || p.language === 'en'
          ? p.language
          : DEFAULT_REPAIR_SETTINGS.language,
      graphicsQuality:
        p.graphicsQuality === 'low' ||
        p.graphicsQuality === 'medium' ||
        p.graphicsQuality === 'high' ||
        p.graphicsQuality === 'ultra'
          ? p.graphicsQuality
          : DEFAULT_REPAIR_SETTINGS.graphicsQuality,
      fpsLimit:
        p.fpsLimit === 30 || p.fpsLimit === 60 || p.fpsLimit === 120 || p.fpsLimit === 0
          ? p.fpsLimit
          : DEFAULT_REPAIR_SETTINGS.fpsLimit,
      shadowsEnabled:
        typeof p.shadowsEnabled === 'boolean'
          ? p.shadowsEnabled
          : DEFAULT_REPAIR_SETTINGS.shadowsEnabled,
      particlesEnabled:
        typeof p.particlesEnabled === 'boolean'
          ? p.particlesEnabled
          : DEFAULT_REPAIR_SETTINGS.particlesEnabled,
      renderScale:
        typeof p.renderScale === 'number' && p.renderScale >= 0.65 && p.renderScale <= 1.5
          ? p.renderScale
          : DEFAULT_REPAIR_SETTINGS.renderScale,
      showFpsCounter:
        typeof p.showFpsCounter === 'boolean'
          ? p.showFpsCounter
          : DEFAULT_REPAIR_SETTINGS.showFpsCounter,
      soundEnabled:
        typeof p.soundEnabled === 'boolean'
          ? p.soundEnabled
          : DEFAULT_REPAIR_SETTINGS.soundEnabled,
      showServiceTools:
        typeof p.showServiceTools === 'boolean'
          ? p.showServiceTools
          : DEFAULT_REPAIR_SETTINGS.showServiceTools,
    };
  } catch {
    return { ...DEFAULT_REPAIR_SETTINGS };
  }
}

function loadCareer(): CareerProgress {
  const today = getLocalDateKey();
  const fallback: CareerProgress = {
    completedDevices: {},
    totalRepairs: 0,
    totalZerEarned: 0,
    perfectRepairs: 0,
    hardExpertStreak: 0,
    streakBonusActive: false,
    dailyLoginStreak: 1,
    lastLoginDate: today,
    lastDailyBonusDate: null,
  };
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(fallback));
      return fallback;
    }
    const p = JSON.parse(raw) as {
      completedDevices?: Record<
        string,
        { completedAt: string; bestTimeSec: number; safetyMistakes: number }
      >;
      totalRepairs?: number;
      totalZerEarned?: number;
      perfectRepairs?: number;
      hardExpertStreak?: number;
      streakBonusActive?: boolean;
      dailyLoginStreak?: number;
      lastLoginDate?: string;
      lastDailyBonusDate?: string | null;
    };
    const migratedCompleted: CareerProgress['completedDevices'] = {};
    if (p.completedDevices) {
      for (const [key, record] of Object.entries(p.completedDevices)) {
        const targetId = migrateDeviceId(key);
        if (!migratedCompleted[targetId]) {
          migratedCompleted[targetId] = record;
        }
      }
    }
    const streak =
      typeof p.hardExpertStreak === 'number' && Number.isFinite(p.hardExpertStreak)
        ? Math.max(0, Math.floor(p.hardExpertStreak))
        : 0;
    const bonusActive =
      typeof p.streakBonusActive === 'boolean' ? p.streakBonusActive : streak >= 3;
    const baseCareer: CareerProgress = {
      completedDevices: migratedCompleted,
      totalRepairs: typeof p.totalRepairs === 'number' ? p.totalRepairs : 0,
      totalZerEarned: typeof p.totalZerEarned === 'number' ? Math.max(0, p.totalZerEarned) : 0,
      perfectRepairs: typeof p.perfectRepairs === 'number' ? Math.max(0, p.perfectRepairs) : 0,
      hardExpertStreak: streak,
      streakBonusActive: bonusActive,
      dailyLoginStreak:
        typeof p.dailyLoginStreak === 'number' && Number.isFinite(p.dailyLoginStreak)
          ? Math.max(1, Math.floor(p.dailyLoginStreak))
          : 1,
      lastLoginDate: typeof p.lastLoginDate === 'string' ? p.lastLoginDate : '',
      lastDailyBonusDate:
        typeof p.lastDailyBonusDate === 'string' ? p.lastDailyBonusDate : null,
    };
    const synced = syncDailyLoginCareer(baseCareer);
    if (synced.changed) {
      try {
        localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(synced.career));
      } catch {
        // ignore
      }
    }
    return synced.career;
  } catch {
    return fallback;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RepairSceneEngine | null>(null);
  const lockInFlightRef = useRef(false);
  const lastLockAttemptTsRef = useRef(0);

  const [showSplash, setShowSplash] = useState(true);
  const [inWorkbench, setInWorkbench] = useState(false);
  const [workbenchLoading, setWorkbenchLoading] = useState(false);
  const [activeDeviceId, setActiveDeviceId] = useState<DeviceId>('smartphone_android');
  const [activePhoneModelId, setActivePhoneModelId] = useState<PhoneModelId | undefined>('redmi_note_11');
  const [activePhoneFault, setActivePhoneFault] = useState<PhoneFaultType | undefined>('swollen_battery');
  const [difficulty, setDifficulty] = useState<RepairDifficulty>(() => pickRandomDifficulty());
  const [settings, setSettings] = useState<RepairSettings>(() => loadSettings());
  const [career, setCareer] = useState<CareerProgress>(() => loadCareer());
  const [notebooks, setNotebooks] = useState<Partial<Record<DeviceId, DeviceTechnicianNotebook>>>(() =>
    loadAllNotebooks(),
  );
  const [journalSessions, setJournalSessions] = useState<RepairJournalSession[]>(() =>
    loadJournalSessions(),
  );
  const [inventory, setInventory] = useState<SparePartsInventoryState>(() => loadInventory());
  const [toolMaintenance, setToolMaintenance] = useState<ToolMaintenanceState>(() =>
    loadToolMaintenance(),
  );
  const [hotAirSettings, setHotAirSettings] = useState<HotAirSettings>({
    tempC: 350,
    airflow: 60,
  });
  const [activeJournalSessionId, setActiveJournalSessionId] = useState<string | null>(null);
  const [journalFocusDevice, setJournalFocusDevice] = useState<DeviceId | null>(null);

  const [difficultyOpen, setDifficultyOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [maintenanceFocusTool, setMaintenanceFocusTool] = useState<ToolId | null>(null);
  const [inventoryFocusDevice, setInventoryFocusDevice] = useState<DeviceId | null>(null);
  const [inventoryHighlightPart, setInventoryHighlightPart] = useState<SparePartId | null>(null);
  const [inventorySupplySection, setInventorySupplySection] = useState<SupplySection | 'all'>('all');
  const [shortageNotice, setShortageNotice] = useState<{
    partId: SparePartId;
    partName: string;
    unitPrice: number;
  } | null>(null);
  const [lastPayout, setLastPayout] = useState<ServicePayoutSummary | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [powerTestOpen, setPowerTestOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [currentTool, setCurrentTool] = useState<ToolId>('inspect');
  const [multimeterMode, setMultimeterMode] = useState<MultimeterMode>('dc_volts');
  const [explodedAmount, setExplodedAmount] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [repairFailed, setRepairFailed] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);
  const [activeHint, setActiveHint] = useState<RepairHint | null>(null);
  const [cabinetPrompt, setCabinetPrompt] = useState<CabinetPromptState | null>(null);
  const [cabinetOpen, setCabinetOpen] = useState(false);
  const [subTargetProgress, setSubTargetProgress] = useState<StepSubTargetProgress | null>(null);
  const [actionProgress, setActionProgress] = useState<ActionProgressState | null>(null);
  const [solderThermalState, setSolderThermalState] = useState<SolderThermalState | null>(null);
  const [jumperWireState, setJumperWireState] = useState<JumperWireState | null>(null);
  const [leadTrimState, setLeadTrimState] = useState<LeadTrimState | null>(null);
  const [scrubState, setScrubState] = useState<ScrubCleanState | null>(null);
  const [powerTestProgress, setPowerTestProgress] = useState<PowerTestProgressState | null>(null);
  const [analysisCompleted, setAnalysisCompleted] = useState(false);
  const [analysisFlipped, setAnalysisFlipped] = useState(false);
  const [pcbState, setPcbState] = useState<PcbState | null>(null);
  const [sitTriggerToken, setSitTriggerToken] = useState(0);
  const [repairSessionId, setRepairSessionId] = useState(0);

  // Customer Mode & First-Person Workshop State
  const [customerQueue, setCustomerQueue] = useState<CustomerOrder[]>([]);
  const [activeCustomerOrder, setActiveCustomerOrder] = useState<CustomerOrder | null>(null);
  const [counterModalOrder, setCounterModalOrder] = useState<CustomerOrder | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [pendingCustomerPayout, setPendingCustomerPayout] = useState<{
    order: CustomerOrder;
    basePay: number;
    safetyBonus: number;
    streakBonus: number;
    dailyLoginBonus: number;
    dailyLoginStreak: number;
    totalEarned: number;
  } | null>(null);
  const [manualCatalogOpen, setManualCatalogOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [technicianAvatar, setTechnicianAvatar] = useState<string | null>(() => loadTechnicianAvatar());

  const [hoveredPart, setHoveredPart] = useState<PartSpec | null>(null);
  const [selectedPart, setSelectedPart] = useState<PartSpec | null>(null);
  const [multimeterProbe, setMultimeterProbe] = useState<MultimeterProbeState>({
    mode: 'dc_volts',
    partName: null,
    reading: null,
    timestamp: 0,
  });
  const [thermalProbe, setThermalProbe] = useState<ThermalProbeState>(() => {
    const uiInit = getUiText(loadSettings().language);
    return {
      partId: null,
      partName: null,
      spotTempC: 25.4,
      maxBoardTempC: 25.4,
      ambientTempC: 25.4,
      status: 'normal',
      diagnosis: uiInit.hud.thermalWidget.prompt,
      palette: 'ironbow',
      timestamp: 0,
    };
  });
  const [powerState, setPowerState] = useState<DevicePowerState>(() => {
    const uiInit = getUiText(loadSettings().language);
    return {
      deviceId: 'smartphone_android',
      chargePercent: 7,
      voltageDisplay: '2.08 V',
      sourceLabel: uiInit.engine.powerState.androidSource,
      powerRole: 'battery',
      isConnected: true,
      isCritical: true,
      severity: 'critical',
      statusLabel: uiInit.engine.powerState.batDropStatus,
      warningMessage: uiInit.engine.powerState.batWarningPhone,
    };
  });

  const [telemetry, setTelemetry] = useState<PerformanceTelemetry>({
    fps: 60,
    frameMs: 16.7,
    isSoftwareGl: false,
    gpuName: 'WebGL2',
  });

  const [toast, setToast] = useState<{
    id: number;
    tone: 'info' | 'success' | 'warning' | 'danger';
    message: string;
    category?: 'task' | 'delivery' | 'general';
  } | null>(null);
  const toastSeqRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const activeDeviceRef = useRef<DeviceId>(activeDeviceId);
  const activePhoneModelRef = useRef<PhoneModelId | undefined>(activePhoneModelId);
  const activePhoneFaultRef = useRef<PhoneFaultType | undefined>(activePhoneFault);
  const difficultyRef = useRef<RepairDifficulty>(difficulty);
  const activeJournalSessionIdRef = useRef<string | null>(null);
  const inventoryRef = useRef<SparePartsInventoryState>(inventory);
  const toolMaintenanceRef = useRef<ToolMaintenanceState>(toolMaintenance);
  const hotAirSettingsRef = useRef<HotAirSettings>(hotAirSettings);
  const settingsRef = useRef<RepairSettings>(settings);
  const settingsOpenRef = useRef<boolean>(settingsOpen);
  const lastTelemetryEmitRef = useRef<number>(0);
  const actionProgressRef = useRef<ActionProgressState | null>(actionProgress);
  const activeCustomerOrderRef = useRef<CustomerOrder | null>(activeCustomerOrder);
  const careerRef = useRef<CareerProgress>(career);
  const inWorkbenchRef = useRef<boolean>(inWorkbench);
  const inventoryHighlightPartRef = useRef<SparePartId | null>(inventoryHighlightPart);
  const shortageNoticeRef = useRef(shortageNotice);
  const cabinetPromptRef = useRef<CabinetPromptState | null>(cabinetPrompt);
  const pendingBenchTargetRef = useRef<{
    deviceId: DeviceId;
    difficulty: RepairDifficulty;
    phoneModelId?: PhoneModelId;
    phoneFault?: PhoneFaultType;
  } | null>(null);

  activeDeviceRef.current = activeDeviceId;
  activePhoneModelRef.current = activePhoneModelId;
  activePhoneFaultRef.current = activePhoneFault;
  difficultyRef.current = difficulty;
  inventoryRef.current = inventory;
  toolMaintenanceRef.current = toolMaintenance;
  hotAirSettingsRef.current = hotAirSettings;
  settingsRef.current = settings;
  settingsOpenRef.current = settingsOpen;
  actionProgressRef.current = actionProgress;
  activeCustomerOrderRef.current = activeCustomerOrder;
  inWorkbenchRef.current = inWorkbench;
  inventoryHighlightPartRef.current = inventoryHighlightPart;
  shortageNoticeRef.current = shortageNotice;
  cabinetPromptRef.current = cabinetPrompt;
  careerRef.current = career;

  const handleTelemetry = useCallback((next: PerformanceTelemetry) => {
    const now = performance.now();
    const visible = settingsRef.current.showFpsCounter || settingsOpenRef.current;
    if (!visible && now - lastTelemetryEmitRef.current < 2500) {
      return;
    }
    setTelemetry((prev) => {
      if (
        prev.fps === next.fps &&
        Math.abs(prev.frameMs - next.frameMs) < 0.6 &&
        prev.isSoftwareGl === next.isSoftwareGl &&
        prev.gpuName === next.gpuName
      ) {
        return prev;
      }
      lastTelemetryEmitRef.current = now;
      return next;
    });
  }, []);

  // Keep document <html lang="..."> synced with selected language
  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  // Keep 3D component cabinet drawer stock synced with store inventory
  useEffect(() => {
    if (inWorkbench) {
      engineRef.current?.syncInventoryStock(inventory.stock);
    }
  }, [inventory.stock, inWorkbench]);

  // Keep 3D engine synced with tool maintenance & Hot Air Blower settings
  useEffect(() => {
    if (inWorkbench) {
      engineRef.current?.syncToolMaintenance(toolMaintenance);
    }
  }, [toolMaintenance, inWorkbench]);

  useEffect(() => {
    if (inWorkbench) {
      engineRef.current?.setHotAirSettings(hotAirSettings);
    }
  }, [hotAirSettings, inWorkbench]);

  const updateInventory = useCallback(
    (updater: (prev: SparePartsInventoryState) => SparePartsInventoryState) => {
      const next = updater(inventoryRef.current);
      inventoryRef.current = next;
      setInventory(next);
      persistInventory(next);
      return next;
    },
    [],
  );

  const showToast = useCallback(
    (
      tone: 'info' | 'success' | 'warning' | 'danger',
      message: string,
      category: 'task' | 'delivery' | 'general' = 'general',
    ) => {
      toastSeqRef.current += 1;
      setToast({ id: toastSeqRef.current, tone, message, category });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4200);
    },
    [],
  );

  // Sync daily login streak if calendar date rolls over while app is open
  useEffect(() => {
    const checkRollover = () => {
      setCareer((prev) => {
        const synced = syncDailyLoginCareer(prev);
        if (!synced.changed) return prev;
        try {
          localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(synced.career));
        } catch {
          // ignore
        }
        return synced.career;
      });
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') checkRollover();
    };
    window.addEventListener('focus', checkRollover);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('focus', checkRollover);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Ensure profile drawer is never visible inside the 3D workbench
  useEffect(() => {
    if (inWorkbench) {
      setProfileOpen(false);
    }
  }, [inWorkbench]);

  // Relaxed Random Customer Arrivals when player is in the Workshop
  useEffect(() => {
    if (inWorkbench) return;
    if (customerQueue.length >= 2) return;

    const delayMs =
      customerQueue.length === 0 && !activeCustomerOrder
        ? 5000
        : Math.round(22000 + Math.random() * 16000);

    const timer = window.setTimeout(() => {
      const langCur = settingsRef.current.language;
      const avoid = customerQueue.map((c) => c.deviceId);
      const nextCust = generateRandomCustomerOrder(langCur, avoid);
      setCustomerQueue((prev) => (prev.length >= 2 ? prev : [...prev, nextCust]));
      repairAudio.unlock();
      repairAudio.playCustomerDoorbell();
      const devName = nextCust.phoneModelId
        ? (getPhoneModelSpec(nextCust.phoneModelId, nextCust.deviceId)?.name ??
          getLocalizedDeviceCase(nextCust.deviceId, langCur).name)
        : getLocalizedDeviceCase(nextCust.deviceId, langCur).name;
      const arrivalMsg =
        langCur === 'en'
          ? `New customer walked in: ${nextCust.customerName} (${devName})`
          : langCur === 'id'
            ? `Pelanggan baru masuk toko: ${nextCust.customerName} (${devName})`
            : `Pelanggan baharu masuk ke bengkel: ${nextCust.customerName} (${devName})`;
      showToast('info', arrivalMsg);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [inWorkbench, customerQueue, activeCustomerOrder, showToast]);

  const tryEnterTrueLandscape = useCallback(async (allowFullscreenUpgrade = false) => {
    if (lockInFlightRef.current) return;
    lockInFlightRef.current = true;
    try {
      const orientationApi = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };

      const lockLandscape = async (): Promise<boolean> => {
        if (orientationApi?.lock) {
          for (const mode of ['landscape', 'landscape-primary']) {
            try {
              await orientationApi.lock(mode);
              return true;
            } catch {
              // Try next supported landscape orientation token
            }
          }
        }
        const legacyScreen = screen as Screen & {
          lockOrientation?: (o: string | string[]) => boolean;
          mozLockOrientation?: (o: string | string[]) => boolean;
          msLockOrientation?: (o: string | string[]) => boolean;
        };
        const legacyFn =
          legacyScreen.lockOrientation ||
          legacyScreen.mozLockOrientation ||
          legacyScreen.msLockOrientation;
        if (legacyFn) {
          try {
            return Boolean(legacyFn.call(legacyScreen, 'landscape'));
          } catch {
            return false;
          }
        }
        return false;
      };

      // 1) Try native/PWA/WebView orientation lock directly first (no fullscreen prompt needed if allowed)
      if (await lockLandscape()) {
        return;
      }

      // 2) Only if browser requires fullscreen for orientation.lock(), silently upgrade on touch interaction
      const isTouchDevice =
        window.matchMedia?.('(pointer: coarse)').matches ||
        ((typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0) &&
          !window.matchMedia?.('(pointer: fine)').matches);

      if (allowFullscreenUpgrade && isTouchDevice && !document.fullscreenElement) {
        const rootEl = document.documentElement as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        };
        try {
          if (rootEl.requestFullscreen) {
            try {
              await rootEl.requestFullscreen({ navigationUI: 'hide' });
            } catch {
              await rootEl.requestFullscreen();
            }
          } else if (rootEl.webkitRequestFullscreen) {
            await rootEl.webkitRequestFullscreen();
          }
          await lockLandscape();
        } catch {
          // Ignore if host iframe/browser disallows fullscreen
        }
      }
    } catch {
      // Ignore unsupported browsers
    } finally {
      lockInFlightRef.current = false;
    }
  }, []);

  // Silently enforce hardware landscape orientation with zero permission prompts
  useEffect(() => {
    void tryEnterTrueLandscape(false);

    const onWakeOrRotate = () => {
      if (document.visibilityState === 'visible') {
        void tryEnterTrueLandscape(false);
      }
    };

    const onFullscreenChange = () => {
      if (document.fullscreenElement) {
        void tryEnterTrueLandscape(false);
      }
    };

    const onUserActivation = () => {
      const now = Date.now();
      if (now - lastLockAttemptTsRef.current < 400) return;
      lastLockAttemptTsRef.current = now;
      const inPortrait = window.innerHeight > window.innerWidth;
      const orientationType = screen.orientation?.type ?? '';
      const needsLandscapeLock = inPortrait || !orientationType.startsWith('landscape');
      if (needsLandscapeLock) {
        void tryEnterTrueLandscape(true);
      } else {
        void tryEnterTrueLandscape(false);
      }
    };

    window.addEventListener('orientationchange', onWakeOrRotate);
    document.addEventListener('visibilitychange', onWakeOrRotate);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('touchend', onUserActivation, { passive: true });
    window.addEventListener('click', onUserActivation, { passive: true });
    return () => {
      window.removeEventListener('orientationchange', onWakeOrRotate);
      document.removeEventListener('visibilitychange', onWakeOrRotate);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('touchend', onUserActivation);
      window.removeEventListener('click', onUserActivation);
    };
  }, [inWorkbench, tryEnterTrueLandscape]);

  // Save settings
  const handleSettingsChange = useCallback((next: RepairSettings) => {
    setSettings(next);
    settingsRef.current = next;
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    engineRef.current?.applySettings(next);
  }, []);

  // Mount Three.js engine once when entering workbench (1-frame yield so loading overlay paints instantly)
  useEffect(() => {
    if (!inWorkbench || !canvasMountRef.current) return;

    let cancelled = false;
    let mountedEngine: RepairSceneEngine | null = null;
    setWorkbenchLoading(true);

    const initRaf = requestAnimationFrame(() => {
      if (cancelled || !canvasMountRef.current) return;
      const engine = new RepairSceneEngine(
        canvasMountRef.current,
        activeDeviceId,
        settings,
        difficulty,
        {
          onReady: () => {
            if (!cancelled) setWorkbenchLoading(false);
          },
          onTelemetry: (t) => handleTelemetry(t),
          onPartHover: (part) => setHoveredPart(part),
          onPartSelected: (part) => setSelectedPart(part),
          onMultimeterProbe: (probe) => setMultimeterProbe(probe),
          onThermalProbe: (probe) => setThermalProbe(probe),
          onPowerStateChange: (power) => setPowerState(power),
      onStepCompleted: (nextIdx) => {
        setCurrentStepIndex(nextIdx);
        setActiveHint(null);
      },
      onToolSelected: (tool) => setCurrentTool(tool),
      onMultimeterModeChange: (mode) => setMultimeterMode(mode),
      onAnalysisStateChange: (completed) => setAnalysisCompleted(completed),
      onAnalysisFlipChange: (flipped) => setAnalysisFlipped(flipped),
      onPcbStateChange: (pcb) => setPcbState(pcb),
      onActionProgress: (state) => setActionProgress(state),
      onCabinetPromptChange: (prompt) => setCabinetPrompt(prompt),
      onCabinetOpenChange: (isOpen) => setCabinetOpen(isOpen),
      onSubTargetProgress: (progress) => setSubTargetProgress(progress),
      onSolderThermalState: (state) => setSolderThermalState(state),
      onJumperWireState: (state) => setJumperWireState(state),
      onLeadTrimState: (state) => setLeadTrimState(state),
      onScrubState: (state) => setScrubState(state),
      onPowerTestProgress: (state) => setPowerTestProgress(state),
      onFeedbackToast: (tone, msg) =>
        showToast(tone, msg, tone === 'success' ? 'task' : 'general'),
      onMistake: (count) => {
        setMistakeCount(count);
        const curSessionId = activeJournalSessionIdRef.current;
        if (curSessionId && count > 0) {
          setJournalSessions((prev) => {
            const next = prev.map((s) =>
              s.id === curSessionId
                ? { ...s, mistakeCount: count, safetyMistakes: engine.getSafetyMistakes() }
                : s,
            );
            persistJournalSessions(next);
            return next;
          });
        }
      },
      onRepairFailed: (reason) => {
        setRepairFailed(true);
        setFailureReason(reason);
        setActiveHint(null);
        setCareer((prev) => {
          if (prev.hardExpertStreak === 0 && !prev.streakBonusActive) return prev;
          const next: CareerProgress = {
            ...prev,
            hardExpertStreak: 0,
            streakBonusActive: false,
          };
          try {
            localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      },
      onPowerTestComplete: () => {
        setPowerTestOpen(true);
        const lang = settingsRef.current.language;
        const misc = APP_MISC_TEXT[lang] ?? APP_MISC_TEXT.ms;
        const elapsedSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
        const mistakes = engine.getSafetyMistakes();
        const completedDevice = activeDeviceRef.current;
        const currentDiff = difficultyRef.current;
        const bonusActiveForThisRepair = careerRef.current.streakBonusActive;
        const dailyBonusAvailable = isDailyFirstRepairBonusAvailable(careerRef.current);
        const dailyStreakDays = Math.max(1, careerRef.current.dailyLoginStreak ?? 1);
        const dailyBonusRate = dailyBonusAvailable
          ? getDailyLoginBonusRate(dailyStreakDays)
          : 0;
        const localizedCase = getLocalizedDeviceCase(
          completedDevice,
          lang,
          activePhoneFaultRef.current,
          activePhoneModelRef.current,
        );
        const payout = computeServicePayout(
          completedDevice,
          currentDiff,
          mistakes,
          inventoryRef.current.balance,
          bonusActiveForThisRepair,
          dailyBonusRate,
          dailyStreakDays,
        );

        const activeCust = activeCustomerOrderRef.current;
        if (activeCust) {
          const basePay = activeCust.quotedReward;
          const streakBonus = bonusActiveForThisRepair ? Math.round(basePay * 0.15) : 0;
          const dailyLoginBonus =
            dailyBonusRate > 0 ? Math.round(basePay * dailyBonusRate) : 0;
          const totalEarned = basePay + streakBonus + dailyLoginBonus + payout.safetyBonus;
          setLastPayout({
            deviceId: completedDevice,
            basePay,
            difficultyMultiplier: payout.difficultyMultiplier,
            safetyBonus: payout.safetyBonus,
            streakBonus,
            streakBonusApplied: bonusActiveForThisRepair,
            dailyLoginBonus,
            dailyLoginBonusRate: dailyBonusRate,
            dailyLoginStreak: dailyStreakDays,
            totalEarned,
            newBalance: inventoryRef.current.balance + totalEarned,
          });
          setPendingCustomerPayout({
            order: activeCust,
            basePay,
            safetyBonus: payout.safetyBonus,
            streakBonus,
            dailyLoginBonus,
            dailyLoginStreak: dailyStreakDays,
            totalEarned,
          });
        } else {
          setLastPayout(payout);
          updateInventory((prev) => {
            const streakTag =
              payout.streakBonus && payout.streakBonus > 0
                ? ` · +15% Streak +${formatRupiah(payout.streakBonus)}`
                : '';
            const dailyTag =
              payout.dailyLoginBonus && payout.dailyLoginBonus > 0
                ? ` · Daily ${dailyStreakDays}d +${formatRupiah(payout.dailyLoginBonus)}`
                : '';
            const tx: SparePartTransaction = {
              id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              kind: 'reward',
              title: misc.txServiceTitle(localizedCase.name),
              detail: `${misc.txServiceDetail(
                formatRupiah(payout.basePay),
                payout.safetyBonus > 0 ? formatRupiah(payout.safetyBonus) : null,
              )}${streakTag}${dailyTag}`,
              amountDelta: payout.totalEarned,
              timestamp: new Date().toISOString(),
            };
            return {
              ...prev,
              balance: prev.balance + payout.totalEarned,
              transactions: [tx, ...prev.transactions].slice(0, 60),
            };
          });
        }

        const qualifiesForStreak =
          (currentDiff === 'hard' || currentDiff === 'expert') && mistakes === 0;
        const prevCareer = careerRef.current;
        const nextStreak = qualifiesForStreak ? prevCareer.hardExpertStreak + 1 : 0;
        const nextBonusActive = nextStreak >= 3;

        if (nextBonusActive && !prevCareer.streakBonusActive) {
          const unlockMsg =
            lang === 'en'
              ? '3x Hard/Expert Zero-Mistake Streak! +15% balance bonus unlocked for next repairs!'
              : lang === 'id'
                ? 'Streak 3x Hard/Expert Tanpa Kesalahan K3! Bonus saldo +15% aktif untuk servis berikutnya!'
                : 'Streak 3x Sukar/Pakar Tanpa Kesilapan K3! Bonus baki +15% aktif untuk pembaikan seterusnya!';
          showToast('success', unlockMsg, 'task');
        } else if (dailyBonusAvailable && !activeCust) {
          const dailyPct = Math.round(dailyBonusRate * 100);
          const dailyMsg =
            lang === 'en'
              ? `Repair complete! Daily Login Streak (${dailyStreakDays}d) +${dailyPct}% bonus applied!`
              : lang === 'id'
                ? `Servis selesai! Bonus Login Harian (${dailyStreakDays}h) +${dailyPct}% diterapkan!`
                : `Servis selesai! Bonus Log Masuk Harian (${dailyStreakDays}h) +${dailyPct}% ditambah!`;
          showToast('success', dailyMsg, 'task');
        }

        const todayKey = getLocalDateKey();
        setCareer((prev) => {
          const prevRecord = prev.completedDevices[completedDevice];
          const computedStreak = qualifiesForStreak ? prev.hardExpertStreak + 1 : 0;
          const earnedNow = activeCust ? 0 : payout.totalEarned;
          const next: CareerProgress = {
            ...prev,
            totalRepairs: prev.totalRepairs + 1,
            totalZerEarned: (prev.totalZerEarned ?? 0) + earnedNow,
            perfectRepairs: (prev.perfectRepairs ?? 0) + (mistakes === 0 ? 1 : 0),
            hardExpertStreak: computedStreak,
            streakBonusActive: computedStreak >= 3,
            lastDailyBonusDate: dailyBonusAvailable ? todayKey : prev.lastDailyBonusDate,
            completedDevices: {
              ...prev.completedDevices,
              [completedDevice]: {
                completedAt: new Date().toISOString(),
                bestTimeSec: prevRecord ? Math.min(prevRecord.bestTimeSec, elapsedSec) : elapsedSec,
                safetyMistakes: mistakes,
              },
            },
          };
          try {
            localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      },
      onConsumeSparePart: (req) => {
        const lang = settingsRef.current.language;
        const misc = APP_MISC_TEXT[lang] ?? APP_MISC_TEXT.ms;
        const sparePartId = getRequiredSparePartForStep(
          req.deviceId,
          req.actionKind,
          req.targetPartId,
        );
        if (!sparePartId) {
          return { ok: true, sparePartId: null };
        }
        const item = getLocalizedSparePart(SPARE_PART_MAP[sparePartId], lang);
        const deviceName = getLocalizedDeviceCase(req.deviceId, lang).name;
        const curEntry = inventoryRef.current.stock[sparePartId];
        if (!curEntry || curEntry.quantity <= 0) {
          return {
            ok: false,
            sparePartId,
            sparePartName: item.name,
            unitPrice: item.unitPrice,
          };
        }
        updateInventory((prev) => {
          const existing = prev.stock[sparePartId];
          const nextQty = Math.max(0, existing.quantity - 1);
          const tx: SparePartTransaction = {
            id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'consume',
            title: misc.txConsumeTitle(item.name),
            detail: misc.txConsumeDetail(deviceName, nextQty),
            amountDelta: 0,
            stockDelta: { partId: sparePartId, qty: -1 },
            timestamp: new Date().toISOString(),
          };
          return {
            ...prev,
            stock: {
              ...prev.stock,
              [sparePartId]: {
                ...existing,
                quantity: nextQty,
                totalUsed: existing.totalUsed + 1,
              },
            },
            transactions: [tx, ...prev.transactions].slice(0, 60),
          };
        });
        setShortageNotice((cur) => (cur?.partId === sparePartId ? null : cur));
        return {
          ok: true,
          sparePartId,
          sparePartName: item.name,
          unitPrice: item.unitPrice,
        };
      },
      onSparePartShortage: (partId, partName, unitPrice) => {
        const lang = settingsRef.current.language;
        const ui = getUiText(lang);
        const localizedName = getLocalizedSparePart(SPARE_PART_MAP[partId], lang)?.name ?? partName;
        setShortageNotice({ partId, partName: localizedName, unitPrice });
        showToast('warning', ui.appToasts.partMissingToast(localizedName));
      },
      onJournalMilestone: (event) => {
        const lang = settingsRef.current.language;
        const misc = APP_MISC_TEXT[lang] ?? APP_MISC_TEXT.ms;
        const currentDevice = activeDeviceRef.current;
        const localizedCase = getLocalizedDeviceCase(
          currentDevice,
          lang,
          activePhoneFaultRef.current,
          activePhoneModelRef.current,
        );
        const sessionDisplayName = activePhoneModelRef.current
          ? (getPhoneModelSpec(activePhoneModelRef.current, currentDevice)?.name ?? localizedCase.name)
          : localizedCase.name;
        const currentDiff = difficultyRef.current;
        const elapsedSec = Math.max(0, Math.round((Date.now() - sessionStartRef.current) / 1000));
        const entry: RepairJournalEntry = {
          ...event,
          id: `je_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          elapsedSec,
        };

        if (event.milestoneKind === 'session_start') {
          const newSessionId = `js_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          activeJournalSessionIdRef.current = newSessionId;
          setActiveJournalSessionId(newSessionId);
          const newSession: RepairJournalSession = {
            id: newSessionId,
            deviceId: currentDevice,
            deviceName: sessionDisplayName,
            difficulty: currentDiff,
            startedAt: event.timestamp,
            completedAt: null,
            outcome: 'in_progress',
            safetyMistakes: 0,
            mistakeCount: 0,
            entries: [entry],
          };
          setJournalSessions((prev) => {
            const next = [newSession, ...prev].slice(0, MAX_JOURNAL_SESSIONS);
            persistJournalSessions(next);
            return next;
          });
          return;
        }

        const targetSessionId = activeJournalSessionIdRef.current;
        setJournalSessions((prev) => {
          const targetIdx = targetSessionId
            ? prev.findIndex((s) => s.id === targetSessionId)
            : -1;
          let next: RepairJournalSession[];
          if (targetIdx === -1) {
            const fallbackId = `js_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            activeJournalSessionIdRef.current = fallbackId;
            setActiveJournalSessionId(fallbackId);
            next = [
              {
                id: fallbackId,
                deviceId: currentDevice,
                deviceName: sessionDisplayName,
                difficulty: currentDiff,
                startedAt: event.timestamp,
                completedAt:
                  event.milestoneKind === 'power_test_pass' ||
                  event.milestoneKind === 'power_test_fail'
                    ? event.timestamp
                    : null,
                outcome: (event.milestoneKind === 'power_test_pass'
                  ? 'completed'
                  : event.milestoneKind === 'power_test_fail'
                    ? 'failed'
                    : 'in_progress') as RepairJournalSession['outcome'],
                safetyMistakes: engine.getSafetyMistakes(),
                mistakeCount: 0,
                entries: [entry],
              },
              ...prev,
            ].slice(0, MAX_JOURNAL_SESSIONS);
          } else {
            next = prev.map((session, i) => {
              if (i !== targetIdx) return session;
              const nextOutcome: RepairJournalSession['outcome'] =
                event.milestoneKind === 'power_test_pass'
                  ? 'completed'
                  : event.milestoneKind === 'power_test_fail'
                    ? 'failed'
                    : session.outcome;
              return {
                ...session,
                outcome: nextOutcome,
                completedAt:
                  nextOutcome === 'completed' || nextOutcome === 'failed'
                    ? event.timestamp
                    : session.completedAt,
                safetyMistakes: engine.getSafetyMistakes(),
                entries: [...session.entries, entry],
              };
            });
          }
          persistJournalSessions(next);
          return next;
        });

        if (event.milestoneKind === 'manual_snapshot') {
          showToast('success', misc.manualSnapshotToast);
        }
      },
      onContextLost: (lost) => setContextLost(lost),
      onToolWear: (toolId, drainAmount) => {
        const drain = Math.max(0.5, drainAmount);
        const next = applyToolWearToState(toolMaintenanceRef.current, toolId, drain);
        toolMaintenanceRef.current = next;
        setToolMaintenance(next);
        persistToolMaintenance(next);
      },
      onToolUnavailable: (toolId) => {
        setMaintenanceFocusTool(toolId);
        setMaintenanceOpen(true);
      },
    }, activePhoneModelId, activePhoneFault);

      mountedEngine = engine;
      engineRef.current = engine;
      engine.syncInventoryStock(inventoryRef.current.stock);
      engine.syncToolMaintenance(toolMaintenanceRef.current);
      engine.setHotAirSettings(hotAirSettingsRef.current);
      setMultimeterMode('dc_volts');
      engine.setMultimeterMode('dc_volts');
      sessionStartRef.current = Date.now();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(initRaf);
      mountedEngine?.dispose();
      engineRef.current = null;
      setWorkbenchLoading(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inWorkbench]);

  // Keyboard shortcuts in workbench (1-8 tools, H dock toggle, R reset camera, N notebook, P hint, J journal, I inventory, M maintenance)
  useEffect(() => {
    if (!inWorkbench) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        settingsOpen ||
        guideOpen ||
        difficultyOpen ||
        journalOpen ||
        inventoryOpen ||
        maintenanceOpen
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const toolMatch = TOOL_INFO.find((t) => t.key === e.key);
      if (toolMatch) {
        if (actionProgressRef.current) return;
        const canSelectNow =
          !engineRef.current ||
          engineRef.current.isAnalysisCompleted() ||
          toolMatch.id === 'inspect' ||
          toolMatch.id === 'multimeter' ||
          toolMatch.id === 'thermal_cam' ||
          toolMatch.id === 'safety';
        if (canSelectNow) {
          setCurrentTool(toolMatch.id);
        }
        engineRef.current?.setTool(toolMatch.id);
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'n' || e.key === 'N') {
        setNotesOpen((n) => !n);
      } else if (e.key === 'i' || e.key === 'I') {
        setInventoryFocusDevice(activeDeviceRef.current);
        setInventoryHighlightPart(null);
        setInventoryOpen((v) => !v);
      } else if (e.key === 'm' || e.key === 'M') {
        setMaintenanceFocusTool(null);
        setMaintenanceOpen((v) => !v);
      } else if (e.key === 'j' || e.key === 'J') {
        setJournalFocusDevice(activeDeviceRef.current);
        setJournalOpen((j) => !j);
      } else if (e.key === 'p' || e.key === 'P') {
        if (engineRef.current) {
          setActiveHint((prev) => engineRef.current!.requestHint(prev ? 'detailed' : 'subtle'));
        }
      } else if (e.key === 'r' || e.key === 'R') {
        engineRef.current?.setCameraPreset('overview');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    inWorkbench,
    settingsOpen,
    guideOpen,
    difficultyOpen,
    journalOpen,
    inventoryOpen,
    maintenanceOpen,
  ]);

  const startDeviceRepair = useCallback(
    (
      id: DeviceId,
      targetDifficulty: RepairDifficulty,
      phoneModelId?: PhoneModelId,
      phoneFault?: PhoneFaultType,
    ) => {
      const resolvedModel = phoneModelId ?? getDefaultPhoneModelForDevice(id);
      const resolvedFault = resolvedModel
        ? (phoneFault ??
            (id === 'smartphone_android'
              ? 'swollen_battery'
              : id === 'smartphone_4g'
                ? 'charging_port'
                : 'mainboard_short'))
        : undefined;
      activeDeviceRef.current = id;
      activePhoneModelRef.current = resolvedModel;
      activePhoneFaultRef.current = resolvedFault;
      difficultyRef.current = targetDifficulty;
      setActiveDeviceId(id);
      setActivePhoneModelId(resolvedModel);
      setActivePhoneFault(resolvedFault);
      setCurrentStepIndex(0);
      setCurrentTool('inspect');
      setAnalysisCompleted(false);
      setAnalysisFlipped(false);
      setPcbState(null);
      setExplodedAmount(0);
      setHoveredPart(null);
      setSelectedPart(null);
      setPowerTestOpen(false);
      setMistakeCount(0);
      setRepairFailed(false);
      setFailureReason(null);
      setActiveHint(null);
      setCabinetPrompt(null);
      setActionProgress(null);
      setSolderThermalState(null);
      setJumperWireState(null);
      setLeadTrimState(null);
      setScrubState(null);
      setPowerTestProgress(null);
      setShortageNotice(null);
      setLastPayout(null);
      setToast(null);
      setMultimeterMode('dc_volts');
      setSubTargetProgress(null);
      setMultimeterProbe({ mode: 'dc_volts', partName: null, reading: null, timestamp: 0 });
      setRepairSessionId((n) => n + 1);
      sessionStartRef.current = Date.now();
      if (engineRef.current) {
        engineRef.current.loadDevice(id, targetDifficulty, resolvedModel, resolvedFault);
        engineRef.current.syncInventoryStock(inventoryRef.current.stock);
        engineRef.current.setMultimeterMode('dc_volts');
        engineRef.current.setTool('inspect');
      } else {
        void tryEnterTrueLandscape(true);
        setWorkbenchLoading(true);
        setInWorkbench(true);
      }
    },
    [tryEnterTrueLandscape],
  );

  const handleRequestDeviceService = useCallback(
    (id: DeviceId, phoneModelId?: PhoneModelId, phoneFault?: PhoneFaultType) => {
      const rolledDifficulty = pickRandomDifficulty();
      const langCur = settingsRef.current.language;
      const rolledProfile = getDifficultyProfiles(langCur)[rolledDifficulty];
      const resolvedModel = phoneModelId ?? getDefaultPhoneModelForDevice(id);
      setActiveCustomerOrder(null);
      setManualCatalogOpen(false);
      setDifficulty(rolledDifficulty);
      pendingBenchTargetRef.current = {
        deviceId: id,
        difficulty: rolledDifficulty,
        phoneModelId: resolvedModel,
        phoneFault,
      };
      setSitTriggerToken((t) => t + 1);
      const rollMsg =
        langCur === 'en'
          ? `Random Difficulty Rolled: ${rolledProfile.name}`
          : langCur === 'id'
            ? `Tingkat Kesulitan Acak: ${rolledProfile.name}`
            : `Tahap Kesukaran Rawak: ${rolledProfile.name}`;
      showToast('info', rollMsg);
    },
    [showToast],
  );

  const handleAcceptCustomerOrder = useCallback((order: CustomerOrder) => {
    setCounterModalOrder(null);
    setCustomerQueue((prev) =>
      prev.map((c) => (c.id === order.id ? { ...c, status: 'active' } : c)),
    );
    setActiveCustomerOrder({ ...order, status: 'active' });
    setDifficulty(order.difficulty);
    pendingBenchTargetRef.current = {
      deviceId: order.deviceId,
      difficulty: order.difficulty,
      phoneModelId: order.phoneModelId,
      phoneFault: order.phoneFault,
    };
    setSitTriggerToken((t) => t + 1);
  }, []);

  const handleDeclineCustomerOrder = useCallback((orderId: string) => {
    setCounterModalOrder(null);
    setCustomerQueue((prev) => prev.filter((c) => c.id !== orderId));
  }, []);

  const handleCompleteCustomerPayment = useCallback(
    (method: 'cash' | 'online_qr') => {
      if (!pendingCustomerPayout) return;
      const lang = settingsRef.current.language;
      const misc = APP_MISC_TEXT[lang] ?? APP_MISC_TEXT.ms;
      const {
        order,
        basePay,
        safetyBonus,
        streakBonus,
        dailyLoginBonus,
        dailyLoginStreak,
        totalEarned,
      } = pendingCustomerPayout;
      const localizedCase = getLocalizedDeviceCase(order.deviceId, lang);

      if (method === 'cash') {
        repairAudio.playPaymentCash();
      } else {
        repairAudio.playPaymentQrSuccess();
      }

      const methodTag = method === 'cash' ? 'Cash' : 'Online QR';
      const streakTag =
        streakBonus > 0 ? ` · +15% Streak +${formatRupiah(streakBonus)}` : '';
      const dailyTag =
        dailyLoginBonus > 0 ? ` · Daily ${dailyLoginStreak}d +${formatRupiah(dailyLoginBonus)}` : '';
      updateInventory((prev) => {
        const tx: SparePartTransaction = {
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'reward',
          title: `${misc.txServiceTitle(localizedCase.name)} (${order.customerName})`,
          detail: `${methodTag} · ${misc.txServiceDetail(
            formatRupiah(basePay),
            safetyBonus > 0 ? formatRupiah(safetyBonus) : null,
          )}${streakTag}${dailyTag}`,
          amountDelta: totalEarned,
          timestamp: new Date().toISOString(),
        };
        return {
          ...prev,
          balance: prev.balance + totalEarned,
          transactions: [tx, ...prev.transactions].slice(0, 60),
        };
      });

      setCareer((prev) => {
        const next: CareerProgress = {
          ...prev,
          totalZerEarned: (prev.totalZerEarned ?? 0) + totalEarned,
        };
        try {
          localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      setCustomerQueue((prev) => prev.filter((c) => c.id !== order.id));
      setActiveCustomerOrder(null);
      setPendingCustomerPayout(null);
      setPaymentModalOpen(false);
      const paidMsg =
        lang === 'en'
          ? `Payment collected via ${methodTag}: +${formatRupiah(totalEarned)}`
          : lang === 'id'
            ? `Pembayaran ${methodTag} diterima: +${formatRupiah(totalEarned)}`
            : `Bayaran ${methodTag} diterima: +${formatRupiah(totalEarned)}`;
      showToast('success', paidMsg, 'task');
    },
    [pendingCustomerPayout, showToast, updateInventory],
  );

  const handleCompleteWorkbenchAnalysis = useCallback((summaryLines: string[]) => {
    const devId = activeDeviceRef.current;
    if (summaryLines.length > 0) {
      const langCur = settingsRef.current.language;
      const header =
        langCur === 'en'
          ? '[Workbench Fault Analysis Before Disassembly]'
          : langCur === 'id'
            ? '[Analisis Kerusakan Meja Kerja Sebelum Bongkar]'
            : '[Analisis Kerosakan Meja Kerja Sebelum Bongkar]';
      const block = `${header}\n${summaryLines.map((line) => `• ${line}`).join('\n')}`;
      setNotebooks((prev) => {
        const existing = prev[devId] ?? createEmptyNotebook();
        const nextMemo = existing.memo.trim()
          ? `${existing.memo.trim()}\n\n${block}`
          : block;
        const updated = {
          ...prev,
          [devId]: {
            ...existing,
            memo: nextMemo,
            updatedAt: new Date().toISOString(),
          },
        };
        try {
          localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // ignore storage quota
        }
        return updated;
      });
    }
    engineRef.current?.completeWorkbenchAnalysis();
  }, []);

  const handleSelectTool = useCallback((tool: ToolId) => {
    if (actionProgressRef.current) return;
    const canSelectNow =
      !engineRef.current ||
      engineRef.current.isAnalysisCompleted() ||
      tool === 'inspect' ||
      tool === 'multimeter' ||
      tool === 'thermal_cam' ||
      tool === 'safety';
    if (canSelectNow) {
      setCurrentTool(tool);
    }
    engineRef.current?.setTool(tool);
  }, []);

  const handleMultimeterModeChange = useCallback((mode: MultimeterMode) => {
    setMultimeterMode(mode);
    engineRef.current?.setMultimeterMode(mode);
  }, []);

  const handleThermalPaletteChange = useCallback((palette: ThermalPalette) => {
    engineRef.current?.setThermalPalette(palette);
  }, []);

  const handleExplodedChange = useCallback((val: number) => {
    setExplodedAmount(val);
    engineRef.current?.setExplodedView(val);
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleRunPowerTest = useCallback(() => {
    engineRef.current?.runPowerTest();
  }, []);

  const handleRequestHint = useCallback((level: 'subtle' | 'detailed' = 'subtle') => {
    if (!engineRef.current) return;
    setActiveHint(engineRef.current.requestHint(level));
  }, []);

  const handleDismissHint = useCallback(() => {
    setActiveHint(null);
  }, []);

  const handleOpenJournal = useCallback((deviceId?: DeviceId) => {
    setJournalFocusDevice(deviceId ?? null);
    setJournalOpen(true);
  }, []);

  const handleCaptureManualSnapshot = useCallback(() => {
    engineRef.current?.captureManualSnapshot();
  }, []);

  const handleDeleteJournalSession = useCallback((sessionId: string) => {
    setJournalSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      persistJournalSessions(next);
      return next;
    });
    if (activeJournalSessionIdRef.current === sessionId) {
      activeJournalSessionIdRef.current = null;
      setActiveJournalSessionId(null);
    }
  }, []);

  const handleClearJournalDevice = useCallback((filter: DeviceId | 'all') => {
    setJournalSessions((prev) => {
      const next = filter === 'all' ? [] : prev.filter((s) => s.deviceId !== filter);
      persistJournalSessions(next);
      return next;
    });
    if (filter === 'all') {
      activeJournalSessionIdRef.current = null;
      setActiveJournalSessionId(null);
    }
  }, []);

  const handleRestartDevice = useCallback(() => {
    const nextDifficulty = activeCustomerOrder
      ? activeCustomerOrder.difficulty
      : pickRandomDifficulty();
    setDifficulty(nextDifficulty);
    startDeviceRepair(activeDeviceId, nextDifficulty, activePhoneModelId, activePhoneFault);
  }, [activeCustomerOrder, activeDeviceId, activePhoneFault, activePhoneModelId, startDeviceRepair]);

  const handleOpenInventory = useCallback(
    (
      focusDevice: DeviceId | null = null,
      highlightPartId: SparePartId | null = null,
      supplySection: SupplySection | 'all' = 'all',
    ) => {
      setInventoryFocusDevice(focusDevice);
      setInventoryHighlightPart(highlightPartId);
      setInventorySupplySection(supplySection);
      setInventoryOpen(true);
    },
    [],
  );

  const tryAutoStagePurchasedPart = useCallback(
    (partIds: SparePartId[], wasOutOfStockMap: Partial<Record<SparePartId, boolean>>): boolean => {
      const engine = engineRef.current;
      if (!inWorkbenchRef.current || !engine) return false;
      const targetPartId = partIds.find(
        (id) =>
          engine.isPartNeededForActiveStep(id) &&
          (wasOutOfStockMap[id] ||
            inventoryHighlightPartRef.current === id ||
            shortageNoticeRef.current?.partId === id),
      );
      if (!targetPartId) return false;
      const staged = engine.pickupRequiredSparePart();
      if (!staged) return false;
      setInventoryOpen(false);
      setInventoryHighlightPart(null);
      setInventorySupplySection('all');
      setShortageNotice(null);
      return true;
    },
    [],
  );

  const handlePickupCabinetPart = useCallback(() => {
    const neededId = cabinetPromptRef.current?.sparePartId;
    if (!neededId) return;
    const qty = inventoryRef.current.stock[neededId]?.quantity ?? 0;
    if (qty <= 0) {
      handleOpenInventory(activeDeviceRef.current, neededId);
      return;
    }
    const picked = engineRef.current?.pickupRequiredSparePart();
    if (!picked && (inventoryRef.current.stock[neededId]?.quantity ?? 0) <= 0) {
      handleOpenInventory(activeDeviceRef.current, neededId);
    }
  }, [handleOpenInventory]);

  const handleBuySparePart = useCallback(
    (partId: SparePartId, quantity: number, price: number, isBulk = false) => {
      const lang = settingsRef.current.language;
      const ui = getUiText(lang);
      const misc = APP_MISC_TEXT[lang] ?? APP_MISC_TEXT.ms;
      const rawItem = SPARE_PART_MAP[partId];
      if (!rawItem || inventoryRef.current.balance < price) {
        showToast('warning', ui.appToasts.insufficientFundsToast);
        return;
      }
      const prevQty = inventoryRef.current.stock[partId]?.quantity ?? 0;
      const item = getLocalizedSparePart(rawItem, lang);
      const nextInv = updateInventory((prev) => {
        const cur = prev.stock[partId];
        const tx: SparePartTransaction = {
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'purchase',
          title: misc.txBuyTitle(item.name),
          detail: isBulk ? misc.txBuyBulk(quantity) : misc.txBuySingle(quantity),
          amountDelta: -price,
          stockDelta: { partId, qty: quantity },
          timestamp: new Date().toISOString(),
        };
        return {
          ...prev,
          balance: prev.balance - price,
          stock: {
            ...prev.stock,
            [partId]: {
              ...cur,
              quantity: cur.quantity + quantity,
            },
          },
          transactions: [tx, ...prev.transactions].slice(0, 60),
        };
      });
      if (inWorkbenchRef.current) {
        engineRef.current?.syncInventoryStock(nextInv.stock);
      }
      setShortageNotice((cur) => (cur?.partId === partId ? null : cur));
      const autoStaged = tryAutoStagePurchasedPart([partId], { [partId]: prevQty === 0 });
      if (autoStaged) {
        const deliveredMsg =
          lang === 'en'
            ? `Parts delivery received: ${quantity}× ${item.name} placed on workbench!`
            : lang === 'id'
              ? `Pengiriman komponen diterima: ${quantity}× ${item.name} langsung di meja kerja!`
              : `Penghantaran komponen diterima: ${quantity}× ${item.name} terus di meja kerja!`;
        showToast('success', deliveredMsg, 'delivery');
      } else {
        showToast(
          'success',
          ui.appToasts.purchasedToast(quantity, item.name, formatRupiah(price)),
          'delivery',
        );
      }
    },
    [showToast, tryAutoStagePurchasedPart, updateInventory],
  );

  const handleRestockAllMinimum = useCallback(() => {
    const lang = settingsRef.current.language;
    const misc = APP_MISC_TEXT[lang] ?? APP_MISC_TEXT.ms;
    const cur = inventoryRef.current;
    const needed: Array<{ partId: SparePartId; addQty: number; cost: number }> = [];
    const wasOutMap: Partial<Record<SparePartId, boolean>> = {};
    let totalCost = 0;

    for (const item of SPARE_PART_CATALOG) {
      const entry = cur.stock[item.id];
      const qty = entry?.quantity ?? 0;
      const min = entry?.minThreshold ?? item.defaultMinStock;
      if (qty < min) {
        const addQty = min - qty;
        const cost = addQty * item.unitPrice;
        needed.push({ partId: item.id, addQty, cost });
        wasOutMap[item.id] = qty === 0;
        totalCost += cost;
      }
    }
    if (needed.length === 0) return;
    if (cur.balance < totalCost) {
      showToast('warning', misc.txRestockInsufficient);
      return;
    }

    const nextInv = updateInventory((prev) => {
      const nextStock = { ...prev.stock };
      let totalPcs = 0;
      for (const n of needed) {
        nextStock[n.partId] = {
          ...nextStock[n.partId],
          quantity: nextStock[n.partId].quantity + n.addQty,
        };
        totalPcs += n.addQty;
      }
      const tx: SparePartTransaction = {
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'purchase',
        title: misc.txRestockTitle(needed.length),
        detail: misc.txRestockDetail(totalPcs),
        amountDelta: -totalCost,
        timestamp: new Date().toISOString(),
      };
      return {
        ...prev,
        balance: prev.balance - totalCost,
        stock: nextStock,
        transactions: [tx, ...prev.transactions].slice(0, 60),
      };
    });
    if (inWorkbenchRef.current) {
      engineRef.current?.syncInventoryStock(nextInv.stock);
    }
    setShortageNotice(null);
    const autoStaged = tryAutoStagePurchasedPart(
      needed.map((n) => n.partId),
      wasOutMap,
    );
    if (autoStaged) {
      const restockDeliverMsg =
        lang === 'en'
          ? `Parts delivery (${formatRupiah(totalCost)}) received & placed on workbench!`
          : lang === 'id'
            ? `Pengiriman stok (${formatRupiah(totalCost)}) diterima & ditaruh di meja kerja!`
            : `Penghantaran stok (${formatRupiah(totalCost)}) diterima & terus di meja kerja!`;
      showToast('success', restockDeliverMsg, 'delivery');
    } else {
      showToast('success', misc.txRestockOk(formatRupiah(totalCost)), 'delivery');
    }
  }, [showToast, tryAutoStagePurchasedPart, updateInventory]);

  const handleAdjustManualUse = useCallback(
    (partId: SparePartId) => {
      const lang = settingsRef.current.language;
      const misc = APP_MISC_TEXT[lang] ?? APP_MISC_TEXT.ms;
      const item = getLocalizedSparePart(SPARE_PART_MAP[partId], lang);
      const cur = inventoryRef.current.stock[partId];
      if (!cur || cur.quantity <= 0) return;
      updateInventory((prev) => {
        const entry = prev.stock[partId];
        const nextQty = Math.max(0, entry.quantity - 1);
        const tx: SparePartTransaction = {
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'adjust',
          title: misc.txManualTitle(item.name),
          detail: misc.txManualDetail(nextQty),
          amountDelta: 0,
          stockDelta: { partId, qty: -1 },
          timestamp: new Date().toISOString(),
        };
        return {
          ...prev,
          stock: {
            ...prev.stock,
            [partId]: {
              ...entry,
              quantity: nextQty,
              totalUsed: entry.totalUsed + 1,
            },
          },
          transactions: [tx, ...prev.transactions].slice(0, 60),
        };
      });
    },
    [updateInventory],
  );

  const handleUpdateMinThreshold = useCallback(
    (partId: SparePartId, nextMin: number) => {
      updateInventory((prev) => ({
        ...prev,
        stock: {
          ...prev.stock,
          [partId]: {
            ...prev.stock[partId],
            minThreshold: Math.max(0, Math.min(20, nextMin)),
          },
        },
      }));
    },
    [updateInventory],
  );

  const handleClaimEmergencyGrant = useCallback(() => {
    const lang = settingsRef.current.language;
    const ui = getUiText(lang);
    const misc = APP_MISC_TEXT[lang] ?? APP_MISC_TEXT.ms;
    updateInventory((prev) => {
      const tx: SparePartTransaction = {
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'grant',
        title: misc.txGrantTitle,
        detail: misc.txGrantDetail,
        amountDelta: EMERGENCY_WORKSHOP_GRANT,
        timestamp: new Date().toISOString(),
      };
      return {
        ...prev,
        balance: prev.balance + EMERGENCY_WORKSHOP_GRANT,
        transactions: [tx, ...prev.transactions].slice(0, 60),
      };
    });
    showToast('success', ui.appToasts.emergencyGrantToast(formatRupiah(EMERGENCY_WORKSHOP_GRANT)));
  }, [showToast, updateInventory]);

  const handleMaintainTool = useCallback(
    (toolId: ToolId, action: 'battery' | 'repair' | 'buy') => {
      const langCur = settingsRef.current.language;
      const ui = getUiText(langCur);
      const spec = TOOL_MAINTENANCE_SPECS[toolId];
      if (!spec) return;
      const cost =
        action === 'battery'
          ? spec.batteryCost
          : action === 'repair'
            ? spec.repairCost
            : spec.buyNewCost;
      if (cost <= 0) return;

      if (inventoryRef.current.balance < cost) {
        showToast('warning', ui.appToasts.insufficientFundsToast);
        return;
      }

      const toolCopy = spec.localized[langCur] ?? spec.localized.ms;
      const actionLabel =
        action === 'battery'
          ? (toolCopy.batteryActionLabel ?? 'Battery')
          : action === 'repair'
            ? toolCopy.repairActionLabel
            : toolCopy.buyActionLabel;

      updateInventory((prev) => {
        const tx: SparePartTransaction = {
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'purchase',
          title: `${actionLabel} · ${toolCopy.name}`,
          detail:
            langCur === 'en'
              ? 'Workbench tool maintenance'
              : langCur === 'id'
                ? 'Maintenance peralatan bengkel'
                : 'Maintenance alatan bengkel',
          amountDelta: -cost,
          timestamp: new Date().toISOString(),
        };
        return {
          ...prev,
          balance: prev.balance - cost,
          transactions: [tx, ...prev.transactions].slice(0, 60),
        };
      });

      const curToolState = toolMaintenanceRef.current.tools[toolId];
      const nextLevel =
        action === 'repair' && curToolState.condition !== 'broken'
          ? Math.min(100, Math.round(curToolState.level + 65))
          : 100;

      const nextMaint: ToolMaintenanceState = {
        ...toolMaintenanceRef.current,
        lastUpdatedAt: new Date().toISOString(),
        tools: {
          ...toolMaintenanceRef.current.tools,
          [toolId]: {
            ...curToolState,
            level: nextLevel,
            condition: computeToolCondition(nextLevel),
            repairCount:
              action === 'battery' || action === 'repair'
                ? curToolState.repairCount + 1
                : curToolState.repairCount,
            replaceCount:
              action === 'buy' ? curToolState.replaceCount + 1 : curToolState.replaceCount,
          },
        },
      };
      toolMaintenanceRef.current = nextMaint;
      setToolMaintenance(nextMaint);
      persistToolMaintenance(nextMaint);
      engineRef.current?.syncToolMaintenance(nextMaint);

      repairAudio.unlock();
      repairAudio.playMaintenanceAction(action);

      const doneMsg =
        langCur === 'en'
          ? `${toolCopy.name}: ${actionLabel} complete (${nextLevel}%).`
          : langCur === 'id'
            ? `${toolCopy.name}: ${actionLabel} selesai (${nextLevel}%).`
            : `${toolCopy.name}: ${actionLabel} selesai (${nextLevel}%).`;
      showToast('success', doneMsg);
    },
    [showToast, updateInventory],
  );

  const handleHotAirSettingsChange = useCallback((next: HotAirSettings) => {
    setHotAirSettings(next);
    hotAirSettingsRef.current = next;
    engineRef.current?.setHotAirSettings(next);
  }, []);

  const handleOpenMaintenance = useCallback((focusToolId?: ToolId) => {
    setMaintenanceFocusTool(focusToolId ?? null);
    setMaintenanceOpen(true);
  }, []);

  const handleUpdateNotebook = useCallback(
    (nextNotebook: DeviceTechnicianNotebook) => {
      setNotebooks((prev) => {
        const updated = { ...prev, [activeDeviceId]: nextNotebook };
        try {
          localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // ignore storage quota
        }
        return updated;
      });
    },
    [activeDeviceId],
  );

  const closeTopmostOverlay = useCallback((): boolean => {
    if (maintenanceOpen) {
      setMaintenanceOpen(false);
      setMaintenanceFocusTool(null);
      return true;
    }
    if (inventoryOpen) {
      setInventoryOpen(false);
      setInventoryHighlightPart(null);
      setInventorySupplySection('all');
      return true;
    }
    if (journalOpen) {
      setJournalOpen(false);
      return true;
    }
    if (guideOpen) {
      setGuideOpen(false);
      return true;
    }
    if (settingsOpen) {
      setSettingsOpen(false);
      return true;
    }
    if (difficultyOpen) {
      setDifficultyOpen(false);
      return true;
    }
    if (counterModalOrder) {
      setCounterModalOrder(null);
      return true;
    }
    if (manualCatalogOpen) {
      setManualCatalogOpen(false);
      return true;
    }
    if (notesOpen) {
      setNotesOpen(false);
      return true;
    }
    if (powerTestOpen) {
      setPowerTestOpen(false);
      return true;
    }
    return false;
  }, [
    counterModalOrder,
    difficultyOpen,
    guideOpen,
    inventoryOpen,
    journalOpen,
    maintenanceOpen,
    manualCatalogOpen,
    notesOpen,
    powerTestOpen,
    settingsOpen,
  ]);

  const exitWorkbenchToWorkshop = useCallback(() => {
    setPowerTestOpen(false);
    setPowerTestProgress(null);
    setNotesOpen(false);
    setHoveredPart(null);
    setSelectedPart(null);
    setAnalysisCompleted(false);
    setAnalysisFlipped(false);
    setPcbState(null);
    setMistakeCount(0);
    setRepairFailed(false);
    setFailureReason(null);
    setActiveHint(null);
    setCabinetPrompt(null);
    setCabinetOpen(false);
    setActionProgress(null);
    setSolderThermalState(null);
    setJumperWireState(null);
    setLeadTrimState(null);
    setScrubState(null);
    setShortageNotice(null);
    setLastPayout(null);
    activeJournalSessionIdRef.current = null;
    setActiveJournalSessionId(null);
    setInWorkbench(false);
    if (pendingCustomerPayout) {
      setPaymentModalOpen(true);
    }
  }, [pendingCustomerPayout]);

  // Global Escape key + Android/browser Back (popstate) support for every modal & workbench
  const overlayLayerDepth =
    (maintenanceOpen ? 1 : 0) +
    (inventoryOpen ? 1 : 0) +
    (journalOpen ? 1 : 0) +
    (guideOpen ? 1 : 0) +
    (settingsOpen ? 1 : 0) +
    (difficultyOpen ? 1 : 0) +
    (counterModalOrder ? 1 : 0) +
    (manualCatalogOpen ? 1 : 0) +
    (notesOpen ? 1 : 0) +
    (powerTestOpen ? 1 : 0) +
    (inWorkbench ? 1 : 0);

  const hasAnyLayerOpen = overlayLayerDepth > 0;
  const backStackPushedRef = useRef(false);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (closeTopmostOverlay()) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [closeTopmostOverlay]);

  useEffect(() => {
    if (hasAnyLayerOpen && !backStackPushedRef.current) {
      try {
        window.history.pushState({ rfzOverlay: true }, '');
        backStackPushedRef.current = true;
      } catch {
        // ignore history restrictions
      }
    } else if (!hasAnyLayerOpen) {
      backStackPushedRef.current = false;
    }
  }, [hasAnyLayerOpen, overlayLayerDepth]);

  useEffect(() => {
    const onPopState = () => {
      if (closeTopmostOverlay()) {
        backStackPushedRef.current = false;
        if (overlayLayerDepth > 1) {
          try {
            window.history.pushState({ rfzOverlay: true }, '');
            backStackPushedRef.current = true;
          } catch {
            // ignore history restrictions
          }
        }
        return;
      }
      if (inWorkbench) {
        backStackPushedRef.current = false;
        exitWorkbenchToWorkshop();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [closeTopmostOverlay, exitWorkbenchToWorkshop, inWorkbench, overlayLayerDepth]);

  const lang = settings.language;
  const diffProfiles = getDifficultyProfiles(lang);
  const maintenanceSummary = countToolsNeedingMaintenance(toolMaintenance);
  const activeDeviceCase = getLocalizedDeviceCase(
    activeDeviceId,
    lang,
    activePhoneFault,
    activePhoneModelId,
  );
  const activeNotebook = notebooks[activeDeviceId] ?? createEmptyNotebook();
  const activeJournalSession =
    journalSessions.find((s) => s.id === activeJournalSessionId) ?? null;

  return (
    <div className="game-stage bg-[#0b0f17]">
      {/* Isolated WebGL Canvas Mount */}
      {inWorkbench && <div ref={canvasMountRef} className="fixed inset-0 z-0" />}

      {/* Instant Workbench 3D Loading Overlay */}
      {inWorkbench && workbenchLoading && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#080d17] text-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/50 bg-[#141d2e] text-amber-400">
              <svg viewBox="0 0 64 64" fill="none" className="h-7 w-7" aria-hidden="true">
                <path
                  d="M14 16H50L16 48H50"
                  stroke="currentColor"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="font-display text-2xl font-bold tracking-tight">
              zer<span className="text-amber-400">0</span>
            </div>
          </div>
          <p className="mt-3 text-xs font-semibold tracking-wider text-slate-300 uppercase">
            {lang === 'en'
              ? 'Loading 3D Workbench...'
              : lang === 'id'
                ? 'Memuat Meja Kerja 3D...'
                : 'Memuatkan Meja Kerja 3D...'}
          </p>
        </div>
      )}

      {/* First-Person 3D Workshop Walkthrough (Initial View) */}
      {!inWorkbench && (
        <WorkshopWalkthroughView
          settings={settings}
          difficulty={difficulty}
          career={career}
          journalSessions={journalSessions}
          inventory={inventory}
          customerQueue={customerQueue}
          activeCustomerOrder={activeCustomerOrder}
          journalCount={journalSessions.length}
          maintenanceIssuesCount={maintenanceSummary.totalIssues}
          sitTriggerToken={sitTriggerToken}
          technicianAvatar={technicianAvatar}
          onChangeLanguage={(language) => handleSettingsChange({ ...settings, language })}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenManualCatalog={() => setManualCatalogOpen(true)}
          onEnterWorkbench={() => {
            const pendingTarget = pendingBenchTargetRef.current;
            pendingBenchTargetRef.current = null;
            if (pendingTarget) {
              setDifficulty(pendingTarget.difficulty);
              startDeviceRepair(
                pendingTarget.deviceId,
                pendingTarget.difficulty,
                pendingTarget.phoneModelId,
                pendingTarget.phoneFault,
              );
              return;
            }
            if (activeCustomerOrder) {
              setDifficulty(activeCustomerOrder.difficulty);
              startDeviceRepair(
                activeCustomerOrder.deviceId,
                activeCustomerOrder.difficulty,
                activeCustomerOrder.phoneModelId,
                activeCustomerOrder.phoneFault,
              );
            } else {
              const rolled = pickRandomDifficulty();
              setDifficulty(rolled);
              startDeviceRepair(
                activeDeviceId,
                rolled,
                activePhoneModelId,
                activePhoneFault,
              );
            }
          }}
          onOpenCustomerCounter={(order) => setCounterModalOrder(order)}
          onOpenDifficulty={() => setDifficultyOpen(true)}
          onOpenJournal={(deviceId) => handleOpenJournal(deviceId)}
          onOpenInventory={(section) => handleOpenInventory(null, null, section ?? 'all')}
          onOpenMaintenance={() => handleOpenMaintenance()}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onTelemetry={handleTelemetry}
        />
      )}

      {/* Manual Device Catalog Overlay (Optional Practice / Quick Select) */}
      {!inWorkbench && manualCatalogOpen && (
        <DeviceSelectScreen
          career={career}
          settings={settings}
          difficulty={difficulty}
          journalSessions={journalSessions}
          inventory={inventory}
          technicianAvatar={technicianAvatar}
          onSelectDevice={handleRequestDeviceService}
          onChangeLanguage={(language) => handleSettingsChange({ ...settings, language })}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenDifficulty={() => setDifficultyOpen(true)}
          onOpenJournal={(deviceId) => handleOpenJournal(deviceId)}
          onOpenInventory={(deviceId) => handleOpenInventory(deviceId ?? null, null)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onClose={() => setManualCatalogOpen(false)}
        />
      )}

      {/* Expandable Half-Screen Profile (Hidden in Workbench, Tap Anywhere to Close) */}
      {!inWorkbench && (
        <TechnicianProfileOverlay
          open={profileOpen}
          career={career}
          inventory={inventory}
          journalSessions={journalSessions}
          language={lang}
          avatarUrl={technicianAvatar}
          onAvatarChange={(next) => {
            setTechnicianAvatar(next);
            saveTechnicianAvatar(next);
          }}
          onClose={() => setProfileOpen(false)}
        />
      )}

      {/* Animated Slide-In Notification Toast (Workshop & Modal Layers) */}
      <AnimatePresence mode="wait">
        {(!inWorkbench || inventoryOpen || maintenanceOpen) && toast && (
          <div className="pointer-events-none fixed top-14 right-3 z-[75] flex justify-end px-2">
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 56, y: -6, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 56, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className={`pointer-events-auto flex items-center gap-2 max-w-md rounded-xl border px-3.5 py-2 text-xs font-medium shadow-2xl ${
                toast.tone === 'danger'
                  ? 'border-red-500/60 bg-[#2a1215] text-red-100'
                  : toast.tone === 'warning'
                    ? 'border-amber-500/60 bg-[#271d0f] text-amber-100'
                    : toast.tone === 'success'
                      ? 'border-emerald-500/60 bg-[#0e261d] text-emerald-100'
                      : 'border-sky-500/50 bg-[#101c2d] text-sky-100'
              }`}
            >
              {toast.category === 'delivery' ? (
                <Truck className="h-4 w-4 text-amber-300 shrink-0" />
              ) : toast.category === 'task' || toast.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
              ) : null}
              <span>{toast.message}</span>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3D Workbench HUD */}
      {inWorkbench && (
        <WorkbenchHud
          deviceCase={activeDeviceCase}
          phoneModelId={activePhoneModelId}
          repairSessionId={repairSessionId}
          currentStepIndex={currentStepIndex}
          currentTool={currentTool}
          multimeterMode={multimeterMode}
          multimeterProbe={multimeterProbe}
          thermalProbe={thermalProbe}
          explodedAmount={explodedAmount}
          dockCollapsed={dockCollapsed}
          hoveredPart={hoveredPart}
          selectedPart={selectedPart}
          toast={toast}
          suppressToast={inventoryOpen || maintenanceOpen}
          powerTestOpen={powerTestOpen}
          telemetry={telemetry}
          settings={settings}
          contextLost={contextLost}
          notesOpen={notesOpen}
          notebook={activeNotebook}
          mistakeCount={mistakeCount}
          maxMistakes={diffProfiles[difficulty].maxMistakes}
          repairFailed={repairFailed}
          failureReason={failureReason}
          powerState={powerState}
          difficulty={difficulty}
          career={career}
          activeHint={activeHint}
          journalEntryCount={activeJournalSession?.entries.length ?? 0}
          inventory={inventory}
          shortageNotice={shortageNotice}
          lastPayout={lastPayout}
          cabinetPrompt={cabinetPrompt}
          cabinetOpen={cabinetOpen}
          subTargetProgress={subTargetProgress}
          actionProgress={actionProgress}
          solderThermalState={solderThermalState}
          jumperWireState={jumperWireState}
          leadTrimState={leadTrimState}
          scrubState={scrubState}
          phoneFault={activePhoneFault}
          powerTestProgress={powerTestProgress}
          activeCustomerOrder={activeCustomerOrder}
          hotAirSettings={hotAirSettings}
          toolMaintenance={toolMaintenance}
          onHotAirSettingsChange={handleHotAirSettingsChange}
          onOpenMaintenance={handleOpenMaintenance}
          onRequestHint={handleRequestHint}
          onDismissHint={handleDismissHint}
          onOpenJournal={() => handleOpenJournal(activeDeviceId)}
          onOpenInventory={(highlightPartId) =>
            handleOpenInventory(activeDeviceId, highlightPartId ?? null)
          }
          onQuickBuySparePart={(partId) => {
            const item = SPARE_PART_MAP[partId];
            if (item) {
              handleBuySparePart(partId, 1, item.unitPrice, false);
            }
          }}
          onDismissShortageNotice={() => setShortageNotice(null)}
          onSelectTool={handleSelectTool}
          onMultimeterModeChange={handleMultimeterModeChange}
          onThermalPaletteChange={handleThermalPaletteChange}
          onExplodedChange={handleExplodedChange}
          onCameraPreset={handleCameraPreset}
          onRunPowerTest={handleRunPowerTest}
          onAdvancePowerTest={() => engineRef.current?.advancePowerTestStep()}
          onConfirmPowerTest={() => engineRef.current?.confirmPowerTestCompletion()}
          onPhonePowerButtonPress={() => engineRef.current?.triggerPhonePowerButtonVisual()}
          onPhoneScreenAwakeChange={(awake) => engineRef.current?.setPhoneScreenAwake(awake)}
          onFocusSolderPin={(pinIdx) => engineRef.current?.focusSolderPins(pinIdx)}
          onSelectJumperGauge={(gauge) => engineRef.current?.setJumperGauge(gauge)}
          onFocusJumperPads={() => engineRef.current?.focusJumperPads()}
          onTrimLengthChange={(mm) => engineRef.current?.setLeadTrimLength(mm)}
          onFocusTrimPin={(pinIdx) => engineRef.current?.focusLeadTrimPins(pinIdx)}
          onPickupCabinetPart={handlePickupCabinetPart}
          onToggleCabinet={() => {
            engineRef.current?.toggleCabinet();
          }}
          onToggleDock={() => setDockCollapsed((c) => !c)}
          onToggleNotes={() => setNotesOpen((n) => !n)}
          onUpdateNotebook={handleUpdateNotebook}
          onOpenDifficulty={() => setDifficultyOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onToggleServiceTools={() =>
            handleSettingsChange({
              ...settings,
              showServiceTools: !settings.showServiceTools,
            })
          }
          onBackToMenu={exitWorkbenchToWorkshop}
          onRestartDevice={handleRestartDevice}
          onClosePowerTest={() => setPowerTestOpen(false)}
          analysisCompleted={analysisCompleted}
          analysisFlipped={analysisFlipped}
          pcbState={pcbState}
          onTogglePcbOpen={() => engineRef.current?.togglePcbOpen()}
          onTogglePcbFlip={() => engineRef.current?.togglePcbFlip()}
          onFocusAnalysisPoint={(pt) => engineRef.current?.setAnalysisInspectFocus(pt)}
          onToggleAnalysisFlip={(flipped) => engineRef.current?.setAnalysisDeviceFlip(flipped)}
          onCompleteAnalysis={handleCompleteWorkbenchAnalysis}
        />
      )}

      {/* Customer Counter Order Intake Modal */}
      <CustomerCounterModal
        order={counterModalOrder}
        language={lang}
        soundEnabled={settings.soundEnabled}
        onAcceptOrder={handleAcceptCustomerOrder}
        onDeclineOrder={handleDeclineCustomerOrder}
        onClose={() => setCounterModalOrder(null)}
      />

      {/* Customer Checkout Modal (Cash or Online Shop QR Code) */}
      <CustomerPaymentModal
        open={paymentModalOpen}
        order={pendingCustomerPayout?.order ?? null}
        basePay={pendingCustomerPayout?.basePay ?? 0}
        safetyBonus={pendingCustomerPayout?.safetyBonus ?? 0}
        streakBonus={pendingCustomerPayout?.streakBonus ?? 0}
        dailyLoginBonus={pendingCustomerPayout?.dailyLoginBonus ?? 0}
        dailyLoginStreak={pendingCustomerPayout?.dailyLoginStreak ?? 0}
        totalEarned={pendingCustomerPayout?.totalEarned ?? 0}
        language={lang}
        onCompletePayment={handleCompleteCustomerPayment}
      />

      {/* Random Difficulty Info Modal (Easy / Normal / Hard / Expert) */}
      <DifficultyModal
        open={difficultyOpen}
        difficulty={difficulty}
        career={career}
        inWorkbench={inWorkbench}
        language={lang}
        onClose={() => setDifficultyOpen(false)}
      />

      {/* FPS, Graphics & Language Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        telemetry={telemetry}
        onChange={handleSettingsChange}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Real-Life Technician Guide Modal */}
      <RealLifeGuideModal
        open={guideOpen}
        deviceCase={activeDeviceCase}
        language={lang}
        onClose={() => setGuideOpen(false)}
      />

      {/* Repair Journal Modal (Screenshots & Milestone History) */}
      <JournalModal
        open={journalOpen}
        sessions={journalSessions}
        activeDeviceId={journalFocusDevice ?? (inWorkbench ? activeDeviceId : null)}
        activeSessionId={activeJournalSessionId}
        inWorkbench={inWorkbench}
        language={lang}
        onCaptureManualSnapshot={handleCaptureManualSnapshot}
        onDeleteSession={handleDeleteJournalSession}
        onClearDeviceSessions={handleClearJournalDevice}
        onClose={() => setJournalOpen(false)}
      />

      {/* Virtual Spare Parts Inventory & Component Store Modal */}
      <SparePartsModal
        open={inventoryOpen}
        inventory={inventory}
        focusDeviceId={inventoryFocusDevice ?? (inWorkbench ? activeDeviceId : null)}
        highlightedPartId={inventoryHighlightPart}
        initialSupplySection={inventorySupplySection}
        language={lang}
        onBuyPart={handleBuySparePart}
        onRestockAllMinimum={handleRestockAllMinimum}
        onAdjustManualUse={handleAdjustManualUse}
        onUpdateMinThreshold={handleUpdateMinThreshold}
        onClaimEmergencyGrant={handleClaimEmergencyGrant}
        onClose={() => {
          setInventoryOpen(false);
          setInventoryHighlightPart(null);
          setInventorySupplySection('all');
        }}
      />

      {/* Workbench Tool Maintenance Modal (Battery Swap / Repair / Buy New) */}
      <ToolMaintenanceModal
        open={maintenanceOpen}
        maintenance={toolMaintenance}
        balance={inventory.balance}
        focusToolId={maintenanceFocusTool}
        language={lang}
        onMaintainTool={handleMaintainTool}
        onClaimEmergencyGrant={handleClaimEmergencyGrant}
        onClose={() => {
          setMaintenanceOpen(false);
          setMaintenanceFocusTool(null);
        }}
      />

      {/* Branded Intro Splash Screen: Z -> slides -> zer0 */}
      {showSplash && (
        <Zer0SplashScreen
          onFinished={() => setShowSplash(false)}
        />
      )}
    </div>
  );
}
