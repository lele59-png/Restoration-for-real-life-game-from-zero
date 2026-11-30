import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { DEVICE_CASES, TOOL_INFO } from './data/devices';
import { RepairSceneEngine } from './engine/RepairSceneEngine';
import { DeviceSelectScreen } from './components/DeviceSelectScreen';
import { DifficultyModal } from './components/DifficultyModal';
import { JournalModal } from './components/JournalModal';
import { RealLifeGuideModal } from './components/RealLifeGuideModal';
import { SettingsModal } from './components/SettingsModal';
import { SparePartsModal } from './components/SparePartsModal';
import { WorkbenchHud } from './components/WorkbenchHud';
import {
  computeServicePayout,
  EMERGENCY_WORKSHOP_GRANT,
  formatRupiah,
  getRequiredSparePartForStep,
  sanitizeInventoryState,
  SPARE_PART_CATALOG,
  SPARE_PART_MAP,
} from './data/spareParts';
import {
  CameraPreset,
  CareerProgress,
  DEFAULT_REPAIR_SETTINGS,
  DeviceId,
  DevicePowerState,
  DeviceTechnicianNotebook,
  DIFFICULTY_PROFILES,
  MultimeterMode,
  MultimeterProbeState,
  PartSpec,
  PerformanceTelemetry,
  RepairDifficulty,
  RepairHint,
  RepairJournalEntry,
  RepairJournalSession,
  RepairSettings,
  ServicePayoutSummary,
  SparePartId,
  SparePartsInventoryState,
  SparePartTransaction,
  ThermalPalette,
  ThermalProbeState,
  ToolId,
} from './types/repair';

const SETTINGS_STORAGE_KEY = 'bengkel_elektronika_settings_v1';
const CAREER_STORAGE_KEY = 'bengkel_elektronika_career_v1';
const NOTES_STORAGE_KEY = 'rfz_technician_notes_v1';
const DIFFICULTY_STORAGE_KEY = 'rfz_difficulty_v1';
const JOURNAL_STORAGE_KEY = 'rfz_repair_journal_v1';
const INVENTORY_STORAGE_KEY = 'rfz_spare_parts_inventory_v1';
const MAX_JOURNAL_SESSIONS = 15;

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

function loadJournalSessions(): RepairJournalSession[] {
  try {
    const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RepairJournalSession[]) : [];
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

function loadDifficulty(): RepairDifficulty {
  try {
    const raw = localStorage.getItem(DIFFICULTY_STORAGE_KEY);
    if (raw === 'easy' || raw === 'normal' || raw === 'hard') return raw;
    return 'normal';
  } catch {
    return 'normal';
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
    return JSON.parse(raw) as Partial<Record<DeviceId, DeviceTechnicianNotebook>>;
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
      graphicsQuality:
        p.graphicsQuality === 'low' || p.graphicsQuality === 'medium' || p.graphicsQuality === 'high'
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
        typeof p.renderScale === 'number' && p.renderScale >= 0.7 && p.renderScale <= 1.5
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
    };
  } catch {
    return { ...DEFAULT_REPAIR_SETTINGS };
  }
}

function loadCareer(): CareerProgress {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return { completedDevices: {}, totalRepairs: 0 };
    const p = JSON.parse(raw) as Partial<CareerProgress>;
    return {
      completedDevices: p.completedDevices ?? {},
      totalRepairs: typeof p.totalRepairs === 'number' ? p.totalRepairs : 0,
    };
  } catch {
    return { completedDevices: {}, totalRepairs: 0 };
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RepairSceneEngine | null>(null);

  const [inWorkbench, setInWorkbench] = useState(false);
  const [activeDeviceId, setActiveDeviceId] = useState<DeviceId>('smartphone');
  const [difficulty, setDifficulty] = useState<RepairDifficulty>(() => loadDifficulty());
  const [pendingDeviceId, setPendingDeviceId] = useState<DeviceId | null>(null);
  const [settings, setSettings] = useState<RepairSettings>(() => loadSettings());
  const [career, setCareer] = useState<CareerProgress>(() => loadCareer());
  const [notebooks, setNotebooks] = useState<Partial<Record<DeviceId, DeviceTechnicianNotebook>>>(() =>
    loadAllNotebooks(),
  );
  const [journalSessions, setJournalSessions] = useState<RepairJournalSession[]>(() =>
    loadJournalSessions(),
  );
  const [inventory, setInventory] = useState<SparePartsInventoryState>(() => loadInventory());
  const [activeJournalSessionId, setActiveJournalSessionId] = useState<string | null>(null);
  const [journalFocusDevice, setJournalFocusDevice] = useState<DeviceId | null>(null);

  const [difficultyOpen, setDifficultyOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryFocusDevice, setInventoryFocusDevice] = useState<DeviceId | null>(null);
  const [inventoryHighlightPart, setInventoryHighlightPart] = useState<SparePartId | null>(null);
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

  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
  );
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [currentTool, setCurrentTool] = useState<ToolId>('inspect');
  const [multimeterMode, setMultimeterMode] = useState<MultimeterMode>('dc_volts');
  const [explodedAmount, setExplodedAmount] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [repairFailed, setRepairFailed] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);
  const [activeHint, setActiveHint] = useState<RepairHint | null>(null);

  const [hoveredPart, setHoveredPart] = useState<PartSpec | null>(null);
  const [selectedPart, setSelectedPart] = useState<PartSpec | null>(null);
  const [multimeterProbe, setMultimeterProbe] = useState<MultimeterProbeState>({
    mode: 'dc_volts',
    partName: null,
    reading: null,
    timestamp: 0,
  });
  const [thermalProbe, setThermalProbe] = useState<ThermalProbeState>({
    partId: null,
    partName: null,
    spotTempC: 25.4,
    maxBoardTempC: 25.4,
    ambientTempC: 25.4,
    status: 'normal',
    diagnosis: 'Arahkan kursor ke komponen PCB untuk memindai suhu inframerah.',
    palette: 'ironbow',
    timestamp: 0,
  });
  const [powerState, setPowerState] = useState<DevicePowerState>({
    deviceId: 'smartphone',
    chargePercent: 7,
    voltageDisplay: '2.08 V',
    sourceLabel: 'Baterai Li-Po 3.85V (Soak)',
    powerRole: 'battery',
    isConnected: true,
    isCritical: true,
    severity: 'critical',
    statusLabel: 'KRITIS · TERHUBUNG',
    warningMessage: 'Daya kritis (7% · 2.08V) & konektor masih aktif! Putus dengan Safety K3 (3).',
  });

  const [telemetry, setTelemetry] = useState<PerformanceTelemetry>({
    fps: 60,
    frameMs: 16.7,
    isSoftwareGl: false,
    gpuName: 'WebGL2',
  });

  const [toast, setToast] = useState<{
    tone: 'info' | 'success' | 'warning' | 'danger';
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const activeDeviceRef = useRef<DeviceId>(activeDeviceId);
  const difficultyRef = useRef<RepairDifficulty>(difficulty);
  const activeJournalSessionIdRef = useRef<string | null>(null);
  const inventoryRef = useRef<SparePartsInventoryState>(inventory);

  activeDeviceRef.current = activeDeviceId;
  difficultyRef.current = difficulty;
  inventoryRef.current = inventory;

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
    (tone: 'info' | 'success' | 'warning' | 'danger', message: string) => {
      setToast({ tone, message });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4200);
    },
    [],
  );

  // Track viewport orientation & fullscreen state cleanly
  useEffect(() => {
    const getFullscreenEl = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        mozFullScreenElement?: Element | null;
        msFullscreenElement?: Element | null;
      };
      return (
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement ||
        null
      );
    };

    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (!portrait) {
        setPortraitDismissed(false);
      }
      setIsFullscreen(Boolean(getFullscreenEl()));
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    document.addEventListener('fullscreenchange', checkOrientation);
    document.addEventListener('webkitfullscreenchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      document.removeEventListener('fullscreenchange', checkOrientation);
      document.removeEventListener('webkitfullscreenchange', checkOrientation);
    };
  }, []);

  const handleEnterFullscreenLandscape = useCallback(
    async (forceEnter = false) => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        mozFullScreenElement?: Element | null;
        msFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
        mozCancelFullScreen?: () => Promise<void> | void;
        msExitFullscreen?: () => Promise<void> | void;
      };
      const currentFs =
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement;

      const orientationApi = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
        unlock?: () => void;
      };

      // Toggle exit if already in fullscreen and not forced from portrait prompt
      if (currentFs && !forceEnter) {
        try {
          orientationApi?.unlock?.();
        } catch {
          // ignore
        }
        try {
          if (doc.exitFullscreen) await doc.exitFullscreen();
          else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
          else if (doc.mozCancelFullScreen) await doc.mozCancelFullScreen();
          else if (doc.msExitFullscreen) await doc.msExitFullscreen();
          showToast('info', 'Keluar dari mode skrin penuh.');
        } catch {
          showToast('warning', 'Tidak dapat keluar dari mode skrin penuh.');
        }
        return;
      }

      const rootEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
        mozRequestFullScreen?: () => Promise<void> | void;
        msRequestFullscreen?: () => Promise<void> | void;
      };

      let fullscreenEntered = Boolean(currentFs);
      if (!fullscreenEntered) {
        try {
          if (rootEl.requestFullscreen) {
            try {
              await rootEl.requestFullscreen({ navigationUI: 'hide' });
            } catch {
              await rootEl.requestFullscreen();
            }
            fullscreenEntered = true;
          } else if (rootEl.webkitRequestFullscreen) {
            await rootEl.webkitRequestFullscreen();
            fullscreenEntered = true;
          } else if (rootEl.mozRequestFullScreen) {
            await rootEl.mozRequestFullScreen();
            fullscreenEntered = true;
          } else if (rootEl.msRequestFullscreen) {
            await rootEl.msRequestFullscreen();
            fullscreenEntered = true;
          }
        } catch {
          fullscreenEntered = false;
        }
      }

      let orientationLocked = false;
      try {
        if (orientationApi?.lock) {
          try {
            await orientationApi.lock('landscape');
            orientationLocked = true;
          } catch {
            try {
              await orientationApi.lock('landscape-primary');
              orientationLocked = true;
            } catch {
              orientationLocked = false;
            }
          }
        } else {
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
            orientationLocked = Boolean(legacyFn.call(legacyScreen, 'landscape'));
          }
        }
      } catch {
        orientationLocked = false;
      }

      window.dispatchEvent(new Event('resize'));
      window.setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
        const stillPortrait = window.innerHeight > window.innerWidth;

        if (stillPortrait) {
          // Never trap the user on the portrait modal if browser/iframe blocks auto-rotation
          setPortraitDismissed(true);
          if (fullscreenEntered) {
            showToast(
              'warning',
              'Skrin penuh aktif, tetapi browser ini tidak menyokong kunci orientasi automatik. Sila putar peranti ke landskap.',
            );
          } else {
            showToast(
              'warning',
              'Browser/iframe ini menyekat skrin penuh & kunci orientasi automatik. Putar peranti secara manual atau teruskan paparan ini.',
            );
          }
        } else if (fullscreenEntered) {
          showToast(
            'success',
            orientationLocked
              ? 'Skrin penuh landskap dikunci.'
              : 'Mode skrin penuh aktif.',
          );
        } else {
          showToast(
            'warning',
            'Browser/iframe ini tidak membenarkan mode skrin penuh automatik.',
          );
        }
      }, 140);
    },
    [showToast],
  );

  // Save settings
  const handleSettingsChange = useCallback((next: RepairSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    engineRef.current?.applySettings(next);
  }, []);

  // Mount Three.js engine once when entering workbench
  useEffect(() => {
    if (!inWorkbench || !canvasMountRef.current) return;

    const engine = new RepairSceneEngine(canvasMountRef.current, activeDeviceId, settings, difficulty, {
      onTelemetry: (t) => setTelemetry(t),
      onPartHover: (part) => setHoveredPart(part),
      onPartSelected: (part) => setSelectedPart(part),
      onMultimeterProbe: (probe) => setMultimeterProbe(probe),
      onThermalProbe: (probe) => setThermalProbe(probe),
      onPowerStateChange: (power) => setPowerState(power),
      onStepCompleted: (nextIdx) => {
        setCurrentStepIndex(nextIdx);
        setActiveHint(null);
      },
      onFeedbackToast: (tone, msg) => showToast(tone, msg),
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
      },
      onPowerTestComplete: () => {
        setPowerTestOpen(true);
        const elapsedSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
        const mistakes = engine.getSafetyMistakes();
        const completedDevice = activeDeviceRef.current;
        const payout = computeServicePayout(
          completedDevice,
          difficultyRef.current,
          mistakes,
          inventoryRef.current.balance,
        );
        setLastPayout(payout);
        updateInventory((prev) => {
          const tx: SparePartTransaction = {
            id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'reward',
            title: `Pendapatan Servis · ${DEVICE_CASES[completedDevice].name}`,
            detail:
              payout.safetyBonus > 0
                ? `Jasa ${formatRupiah(payout.basePay)} + Bonus K3 ${formatRupiah(payout.safetyBonus)}`
                : `Jasa ${formatRupiah(payout.basePay)}`,
            amountDelta: payout.totalEarned,
            timestamp: new Date().toISOString(),
          };
          return {
            ...prev,
            balance: prev.balance + payout.totalEarned,
            transactions: [tx, ...prev.transactions].slice(0, 60),
          };
        });
        setCareer((prev) => {
          const prevRecord = prev.completedDevices[completedDevice];
          const next: CareerProgress = {
            totalRepairs: prev.totalRepairs + 1,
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
        const sparePartId = getRequiredSparePartForStep(
          req.deviceId,
          req.actionKind,
          req.targetPartId,
        );
        if (!sparePartId) {
          return { ok: true, sparePartId: null };
        }
        const item = SPARE_PART_MAP[sparePartId];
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
            title: `Pakai ${item.name}`,
            detail: `${DEVICE_CASES[req.deviceId].name} · Sisa stok ${nextQty} pcs`,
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
        setShortageNotice({ partId, partName, unitPrice });
        showToast(
          'warning',
          `Stok ${partName} habis! Beli di Inventori sebelum memasang ke komponen 3D.`,
        );
      },
      onJournalMilestone: (event) => {
        const currentDevice = activeDeviceRef.current;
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
            deviceName: DEVICE_CASES[currentDevice].name,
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
                deviceName: DEVICE_CASES[currentDevice].name,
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
          showToast('success', 'Foto 3D disimpan ke Jurnal servis.');
        }
      },
      onContextLost: (lost) => setContextLost(lost),
    });

    engineRef.current = engine;
    sessionStartRef.current = Date.now();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inWorkbench]);

  // Keyboard shortcuts in workbench (1-7 tools, H dock toggle, R reset camera, N notebook, P hint, J journal, I inventory)
  useEffect(() => {
    if (!inWorkbench) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen || guideOpen || difficultyOpen || journalOpen || inventoryOpen) return;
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
        setCurrentTool(toolMatch.id);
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
  }, [inWorkbench, settingsOpen, guideOpen, difficultyOpen, journalOpen, inventoryOpen]);

  const startDeviceRepair = useCallback((id: DeviceId, targetDifficulty: RepairDifficulty) => {
    activeDeviceRef.current = id;
    difficultyRef.current = targetDifficulty;
    setActiveDeviceId(id);
    setCurrentStepIndex(0);
    setCurrentTool('inspect');
    setExplodedAmount(0);
    setHoveredPart(null);
    setSelectedPart(null);
    setPowerTestOpen(false);
    setMistakeCount(0);
    setRepairFailed(false);
    setFailureReason(null);
    setActiveHint(null);
    setShortageNotice(null);
    setLastPayout(null);
    setToast(null);
    setMultimeterProbe({ mode: 'dc_volts', partName: null, reading: null, timestamp: 0 });
    sessionStartRef.current = Date.now();
    if (engineRef.current) {
      engineRef.current.loadDevice(id, targetDifficulty);
      engineRef.current.setTool('inspect');
    } else {
      setInWorkbench(true);
    }
  }, []);

  const handleRequestDeviceService = useCallback((id: DeviceId) => {
    setPendingDeviceId(id);
    setDifficultyOpen(true);
  }, []);

  const handleDifficultyChange = useCallback(
    (next: RepairDifficulty) => {
      setDifficulty(next);
      try {
        localStorage.setItem(DIFFICULTY_STORAGE_KEY, next);
      } catch {
        // ignore storage quota
      }
      if (inWorkbench && !pendingDeviceId) {
        startDeviceRepair(activeDeviceId, next);
      }
    },
    [activeDeviceId, inWorkbench, pendingDeviceId, startDeviceRepair],
  );

  const handleConfirmDifficultyStart = useCallback(() => {
    setDifficultyOpen(false);
    if (pendingDeviceId) {
      const targetId = pendingDeviceId;
      setPendingDeviceId(null);
      startDeviceRepair(targetId, difficulty);
    }
  }, [difficulty, pendingDeviceId, startDeviceRepair]);

  const handleSelectTool = useCallback((tool: ToolId) => {
    setCurrentTool(tool);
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
    startDeviceRepair(activeDeviceId, difficulty);
  }, [activeDeviceId, difficulty, startDeviceRepair]);

  const handleOpenInventory = useCallback(
    (focusDevice: DeviceId | null = null, highlightPartId: SparePartId | null = null) => {
      setInventoryFocusDevice(focusDevice);
      setInventoryHighlightPart(highlightPartId);
      setInventoryOpen(true);
    },
    [],
  );

  const handleBuySparePart = useCallback(
    (partId: SparePartId, quantity: number, price: number, isBulk = false) => {
      const item = SPARE_PART_MAP[partId];
      if (!item || inventoryRef.current.balance < price) {
        showToast('warning', 'Saldo bengkel tidak cukup untuk membeli komponen ini.');
        return;
      }
      updateInventory((prev) => {
        const cur = prev.stock[partId];
        const tx: SparePartTransaction = {
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'purchase',
          title: `Beli ${item.name}`,
          detail: isBulk ? `Paket grosir ${quantity} pcs` : `Pembelian satuan (${quantity} pcs)`,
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
      setShortageNotice((cur) => (cur?.partId === partId ? null : cur));
      showToast('success', `Stok +${quantity} ${item.name} ditambahkan (${formatRupiah(price)}).`);
    },
    [showToast, updateInventory],
  );

  const handleRestockAllMinimum = useCallback(() => {
    const cur = inventoryRef.current;
    const needed: Array<{ partId: SparePartId; addQty: number; cost: number }> = [];
    let totalCost = 0;

    for (const item of SPARE_PART_CATALOG) {
      const entry = cur.stock[item.id];
      const qty = entry?.quantity ?? 0;
      const min = entry?.minThreshold ?? item.defaultMinStock;
      if (qty < min) {
        const addQty = min - qty;
        const cost = addQty * item.unitPrice;
        needed.push({ partId: item.id, addQty, cost });
        totalCost += cost;
      }
    }
    if (needed.length === 0) return;
    if (cur.balance < totalCost) {
      showToast('warning', 'Saldo bengkel tidak cukup untuk restock seluruh stok minimum.');
      return;
    }

    updateInventory((prev) => {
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
        title: `Restock Stok Minimum (${needed.length} jenis)`,
        detail: `Mengisi ${totalPcs} komponen ke batas stok minimum rak bengkel`,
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
    setShortageNotice(null);
    showToast('success', `Seluruh stok minimum diisi (${formatRupiah(totalCost)}).`);
  }, [showToast, updateInventory]);

  const handleAdjustManualUse = useCallback(
    (partId: SparePartId) => {
      const item = SPARE_PART_MAP[partId];
      const cur = inventoryRef.current.stock[partId];
      if (!cur || cur.quantity <= 0) return;
      updateInventory((prev) => {
        const entry = prev.stock[partId];
        const nextQty = Math.max(0, entry.quantity - 1);
        const tx: SparePartTransaction = {
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'adjust',
          title: `Pemakaian Manual · ${item.name}`,
          detail: `Dicatat keluar dari rak bengkel (sisa ${nextQty} pcs)`,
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
    updateInventory((prev) => {
      const tx: SparePartTransaction = {
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'grant',
        title: 'Modal Kerja Bengkel Tanpa Bunga',
        detail: 'Tambahan dana darurat untuk restock komponen servis',
        amountDelta: EMERGENCY_WORKSHOP_GRANT,
        timestamp: new Date().toISOString(),
      };
      return {
        ...prev,
        balance: prev.balance + EMERGENCY_WORKSHOP_GRANT,
        transactions: [tx, ...prev.transactions].slice(0, 60),
      };
    });
    showToast('success', `Dana modal +${formatRupiah(EMERGENCY_WORKSHOP_GRANT)} diterima.`);
  }, [showToast, updateInventory]);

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

  const activeDeviceCase = DEVICE_CASES[activeDeviceId];
  const activeNotebook = notebooks[activeDeviceId] ?? createEmptyNotebook();
  const activeJournalSession =
    journalSessions.find((s) => s.id === activeJournalSessionId) ?? null;

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0b0f17]">
      {/* Isolated WebGL Canvas Mount */}
      {inWorkbench && <div ref={canvasMountRef} className="fixed inset-0 z-0" />}

      {/* Device Selection Home Screen */}
      {!inWorkbench && (
        <DeviceSelectScreen
          career={career}
          settings={settings}
          difficulty={difficulty}
          journalSessions={journalSessions}
          inventory={inventory}
          isFullscreen={isFullscreen}
          onSelectDevice={handleRequestDeviceService}
          onOpenDifficulty={() => {
            setPendingDeviceId(null);
            setDifficultyOpen(true);
          }}
          onOpenJournal={(deviceId) => handleOpenJournal(deviceId)}
          onOpenInventory={(deviceId) => handleOpenInventory(deviceId ?? null, null)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onEnterFullscreenLandscape={() => handleEnterFullscreenLandscape(false)}
        />
      )}

      {/* Home Screen Feedback Toast */}
      {!inWorkbench && toast && (
        <div className="pointer-events-none fixed top-14 inset-x-0 z-50 flex justify-center px-4">
          <div
            className={`pointer-events-auto max-w-md rounded-lg border px-3 py-2 text-xs font-medium shadow-xl ${
              toast.tone === 'danger'
                ? 'border-red-500/60 bg-[#2a1215] text-red-100'
                : toast.tone === 'warning'
                  ? 'border-amber-500/60 bg-[#271d0f] text-amber-100'
                  : toast.tone === 'success'
                    ? 'border-emerald-500/60 bg-[#0e261d] text-emerald-100'
                    : 'border-sky-500/50 bg-[#101c2d] text-sky-100'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      {/* 3D Workbench HUD */}
      {inWorkbench && (
        <WorkbenchHud
          deviceCase={activeDeviceCase}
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
          powerTestOpen={powerTestOpen}
          telemetry={telemetry}
          settings={settings}
          contextLost={contextLost}
          notesOpen={notesOpen}
          notebook={activeNotebook}
          mistakeCount={mistakeCount}
          maxMistakes={DIFFICULTY_PROFILES[difficulty].maxMistakes}
          repairFailed={repairFailed}
          failureReason={failureReason}
          powerState={powerState}
          difficulty={difficulty}
          isFullscreen={isFullscreen}
          activeHint={activeHint}
          journalEntryCount={activeJournalSession?.entries.length ?? 0}
          inventory={inventory}
          shortageNotice={shortageNotice}
          lastPayout={lastPayout}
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
          onToggleDock={() => setDockCollapsed((c) => !c)}
          onToggleNotes={() => setNotesOpen((n) => !n)}
          onUpdateNotebook={handleUpdateNotebook}
          onOpenDifficulty={() => {
            setPendingDeviceId(null);
            setDifficultyOpen(true);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onEnterFullscreenLandscape={() => handleEnterFullscreenLandscape(false)}
          onBackToMenu={() => {
            setPowerTestOpen(false);
            setNotesOpen(false);
            setMistakeCount(0);
            setRepairFailed(false);
            setFailureReason(null);
            setActiveHint(null);
            setShortageNotice(null);
            setLastPayout(null);
            activeJournalSessionIdRef.current = null;
            setActiveJournalSessionId(null);
            setInWorkbench(false);
          }}
          onRestartDevice={handleRestartDevice}
          onClosePowerTest={() => setPowerTestOpen(false)}
        />
      )}

      {/* Portrait Orientation Prompt Overlay (Guides to Landscape Mode) */}
      {isPortrait && !portraitDismissed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f17]/96 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-slate-700 bg-[#111824] p-6 space-y-4 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Smartphone className="h-8 w-8 rotate-90" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-bold text-slate-100">
                Putar ke Mode Landskap
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Meja servis 3D dirancang untuk tampilan mendatar (landskap) agar seluruh komponen
                PCB dan alat ukur muat penuh di skrin.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => handleEnterFullscreenLandscape(true)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <Maximize2 className="h-4 w-4" />
                Kunci Skrin Penuh Landskap
              </button>
              <button
                onClick={() => setPortraitDismissed(true)}
                className="w-full rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
              >
                Tetap Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Difficulty Selection Modal (Easy / Normal / Hard) */}
      <DifficultyModal
        open={difficultyOpen}
        difficulty={difficulty}
        pendingDeviceName={pendingDeviceId ? DEVICE_CASES[pendingDeviceId].name : null}
        inWorkbench={inWorkbench}
        onSelectDifficulty={handleDifficultyChange}
        onConfirmStart={handleConfirmDifficultyStart}
        onClose={() => {
          setDifficultyOpen(false);
          setPendingDeviceId(null);
        }}
      />

      {/* FPS & Graphics Settings Modal */}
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
        onClose={() => setGuideOpen(false)}
      />

      {/* Repair Journal Modal (Screenshots & Milestone History) */}
      <JournalModal
        open={journalOpen}
        sessions={journalSessions}
        activeDeviceId={journalFocusDevice ?? (inWorkbench ? activeDeviceId : null)}
        activeSessionId={activeJournalSessionId}
        inWorkbench={inWorkbench}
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
        onBuyPart={handleBuySparePart}
        onRestockAllMinimum={handleRestockAllMinimum}
        onAdjustManualUse={handleAdjustManualUse}
        onUpdateMinThreshold={handleUpdateMinThreshold}
        onClaimEmergencyGrant={handleClaimEmergencyGrant}
        onClose={() => {
          setInventoryOpen(false);
          setInventoryHighlightPart(null);
        }}
      />
    </div>
  );
}
