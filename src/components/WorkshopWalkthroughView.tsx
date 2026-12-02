import { PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Cpu,
  Flame,
  Globe,
  Grid,
  History,
  MessageSquare,
  MonitorCog,
  Move,
  Package,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Users,
  Volume2,
  Wrench,
} from 'lucide-react';
import { getPhoneModelSpec } from '../data/phoneModels';
import { getSupplySectionSummary } from '../data/spareParts';
import { getUiText, LANGUAGE_OPTIONS } from '../i18n/translations';
import { getLocalizedDeviceCase } from '../i18n/deviceLocalization';
import { repairAudio } from '../engine/audio';
import {
  WalkSitCinematicPhase,
  WorkshopInteractTarget,
  WorkshopWalkthroughEngine,
} from '../engine/WorkshopWalkthroughEngine';
import {
  AppLanguage,
  CareerProgress,
  CustomerOrder,
  CustomerSpeechBubble,
  DeviceId,
  PerformanceTelemetry,
  RepairDifficulty,
  RepairJournalSession,
  RepairSettings,
  SparePartsInventoryState,
  SupplySection,
} from '../types/repair';
import { CustomerPortrait } from './CustomerPortrait';
import { TechnicianProfileTrigger } from './TechnicianProfileOverlay';
import { ZAmount } from './ZCurrency';

interface WorkshopWalkthroughViewProps {
  settings: RepairSettings;
  difficulty: RepairDifficulty;
  career: CareerProgress;
  journalSessions: RepairJournalSession[];
  inventory: SparePartsInventoryState;
  customerQueue: CustomerOrder[];
  activeCustomerOrder: CustomerOrder | null;
  journalCount: number;
  maintenanceIssuesCount?: number;
  sitTriggerToken?: number;
  technicianAvatar?: string | null;
  onChangeLanguage: (lang: AppLanguage) => void;
  onOpenProfile: () => void;
  onOpenManualCatalog: () => void;
  onEnterWorkbench: () => void;
  onOpenCustomerCounter: (order: CustomerOrder) => void;
  onOpenDifficulty: () => void;
  onOpenJournal: (deviceId?: DeviceId) => void;
  onOpenInventory: (section?: SupplySection | 'all') => void;
  onOpenMaintenance: () => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onTelemetry: (t: PerformanceTelemetry) => void;
}

interface ControlSpot {
  xPct: number;
  yPct: number;
  scale: number;
}

interface WalkControlsLayout {
  joystick: ControlSpot;
  actions: ControlSpot;
}

const CONTROLS_LAYOUT_STORAGE_KEY = 'rfz_walk_controls_layout_v1';

const DEFAULT_CONTROLS_LAYOUT: WalkControlsLayout = {
  joystick: { xPct: 12, yPct: 80, scale: 1 },
  actions: { xPct: 86, yPct: 81, scale: 1 },
};

const CONTROL_SCALES: Array<{ label: string; value: number }> = [
  { label: 'S', value: 0.84 },
  { label: 'M', value: 1 },
  { label: 'L', value: 1.2 },
];

function clampControlSpot(spot: Partial<ControlSpot> | undefined, fallback: ControlSpot): ControlSpot {
  const xPct = typeof spot?.xPct === 'number' && Number.isFinite(spot.xPct)
    ? Math.min(93, Math.max(7, spot.xPct))
    : fallback.xPct;
  const yPct = typeof spot?.yPct === 'number' && Number.isFinite(spot.yPct)
    ? Math.min(91, Math.max(22, spot.yPct))
    : fallback.yPct;
  const scale = typeof spot?.scale === 'number' && Number.isFinite(spot.scale)
    ? Math.min(1.25, Math.max(0.8, spot.scale))
    : fallback.scale;
  return { xPct, yPct, scale };
}

function loadWalkControlsLayout(): WalkControlsLayout {
  try {
    const raw = localStorage.getItem(CONTROLS_LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_CONTROLS_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<WalkControlsLayout>;
    return {
      joystick: clampControlSpot(parsed.joystick, DEFAULT_CONTROLS_LAYOUT.joystick),
      actions: clampControlSpot(parsed.actions, DEFAULT_CONTROLS_LAYOUT.actions),
    };
  } catch {
    return DEFAULT_CONTROLS_LAYOUT;
  }
}

function clientToStage(clientX: number, clientY: number) {
  return {
    stageX: clientX,
    stageY: clientY,
    stageW: window.innerWidth,
    stageH: window.innerHeight,
  };
}

const WALK_TEXT: Record<
  AppLanguage,
  {
    manualCatalogBtn: string;
    checkSupplyTitle: string;
    maintenanceBtn: string;
    waitingNone: string;
    waitingCount: (n: number) => string;
    serveNextBtn: string;
    activeJobTag: string;
    interactBench: string;
    interactBenchSub: string;
    interactChair: string;
    interactChairSub: string;
    sittingStatus: string;
    interactSupplySoldering: string;
    interactSupplyCleaning: string;
    interactSupplyComponents: string;
    supplySolderingShort: string;
    supplyCleaningShort: string;
    supplyComponentsShort: string;
    supplyAllOk: string;
    supplyNeedsRestock: (n: number) => string;
    interactCustomer: (name: string) => string;
    interactCounterEmpty: string;
    controlsHint: string;
    fpsShort: string;
    adjustBtn: string;
    adjustTitle: string;
    adjustSub: string;
    joystickLabel: string;
    buttonsLabel: string;
    resetBtn: string;
    doneBtn: string;
    previewInteract: string;
    tapToServe: string;
    replayVoice: string;
    cinematicPickup: string;
    cinematicWalk: string;
    cinematicSit: string;
    cinematicFocus: string;
    skipCinematic: string;
  }
> = {
  ms: {
    manualCatalogBtn: 'Pilih Manual',
    checkSupplyTitle: 'Check Supply',
    maintenanceBtn: 'Servis Alat',
    waitingNone: 'Tiada pelanggan',
    waitingCount: (n) => `${n} Pelanggan`,
    serveNextBtn: 'Layan Pelanggan',
    activeJobTag: 'Tugas Aktif:',
    interactBench: 'Meja Kerja (3D)',
    interactBenchSub: 'Duduk & buat analisis kerosakan di meja servis',
    interactChair: 'Kerusi Meja Kerja',
    interactChairSub: 'Duduk untuk mula menganalisis peranti',
    sittingStatus: 'Sedang duduk di meja kerja...',
    interactSupplySoldering: 'Semak Supply: Bahan Memateri',
    interactSupplyCleaning: 'Semak Supply: Bahan Pembersihan',
    interactSupplyComponents: 'Semak Supply: Komponen',
    supplySolderingShort: 'Memateri',
    supplyCleaningShort: 'Pembersihan',
    supplyComponentsShort: 'Komponen',
    supplyAllOk: 'Stok mencukupi',
    supplyNeedsRestock: (n) => `${n} item rendah/habis!`,
    interactCustomer: (name) => `Layan ${name}`,
    interactCounterEmpty: 'Kaunter Servis (Tunggu Pelanggan)',
    controlsHint: 'Seret skrin untuk lihat · Joystick / WASD untuk jalan · E untuk interaksi',
    fpsShort: 'FPS',
    adjustBtn: 'Laras',
    adjustTitle: 'Laras Kedudukan Joystick & Butang',
    adjustSub: 'Seret joystick atau kluster butang ke mana-mana lokasi selesa.',
    joystickLabel: 'Joystick',
    buttonsLabel: 'Butang',
    resetBtn: 'Reset',
    doneBtn: 'Selesai',
    previewInteract: 'Butang Interaksi [E]',
    tapToServe: 'Tekan untuk dialog & layan',
    replayVoice: 'Dengar suara pelanggan',
    cinematicPickup: 'Mengambil peranti pelanggan dari kaunter...',
    cinematicWalk: 'Berjalan menuju ke meja kerja...',
    cinematicSit: 'Duduk di kerusi meja kerja...',
    cinematicFocus: 'Menyiapkan ruang kerja servis 3D...',
    skipCinematic: 'Langkau',
  },
  id: {
    manualCatalogBtn: 'Pilih Manual',
    checkSupplyTitle: 'Cek Supply',
    maintenanceBtn: 'Servis Alat',
    waitingNone: 'Belum ada pelanggan',
    waitingCount: (n) => `${n} Pelanggan`,
    serveNextBtn: 'Layani Pelanggan',
    activeJobTag: 'Servis Aktif:',
    interactBench: 'Meja Kerja (3D)',
    interactBenchSub: 'Duduk & analisis kerusakan di meja servis',
    interactChair: 'Kursi Meja Kerja',
    interactChairSub: 'Duduk untuk mulai analisis perangkat',
    sittingStatus: 'Sedang duduk di meja kerja...',
    interactSupplySoldering: 'Cek Supply: Bahan Memateri',
    interactSupplyCleaning: 'Cek Supply: Bahan Pembersihan',
    interactSupplyComponents: 'Cek Supply: Komponen',
    supplySolderingShort: 'Memateri',
    supplyCleaningShort: 'Pembersihan',
    supplyComponentsShort: 'Komponen',
    supplyAllOk: 'Stok mencukupi',
    supplyNeedsRestock: (n) => `${n} item menipis/habis!`,
    interactCustomer: (name) => `Layani ${name}`,
    interactCounterEmpty: 'Konter Servis (Menunggu Pelanggan)',
    controlsHint: 'Geser layar untuk melihat · Joystick / WASD untuk jalan · E untuk interaksi',
    fpsShort: 'FPS',
    adjustBtn: 'Atur',
    adjustTitle: 'Atur Posisi Joystick & Tombol',
    adjustSub: 'Seret joystick atau tombol aksi ke posisi mana pun.',
    joystickLabel: 'Joystick',
    buttonsLabel: 'Tombol',
    resetBtn: 'Reset',
    doneBtn: 'Selesai',
    previewInteract: 'Tombol Interaksi [E]',
    tapToServe: 'Ketuk untuk dialog & layani',
    replayVoice: 'Putar suara pelanggan',
    cinematicPickup: 'Mengambil perangkat pelanggan dari konter...',
    cinematicWalk: 'Berjalan menuju meja kerja...',
    cinematicSit: 'Duduk di kursi meja kerja...',
    cinematicFocus: 'Menyiapkan meja servis 3D...',
    skipCinematic: 'Lewati',
  },
  en: {
    manualCatalogBtn: 'Manual Catalog',
    checkSupplyTitle: 'Check Supply',
    maintenanceBtn: 'Tool Care',
    waitingNone: 'No customers yet',
    waitingCount: (n) => `${n} Waiting`,
    serveNextBtn: 'Serve Customer',
    activeJobTag: 'Active Job:',
    interactBench: 'Workbench (3D)',
    interactBenchSub: 'Sit down & inspect fault at the workbench',
    interactChair: 'Workbench Chair',
    interactChairSub: 'Take a seat to analyze device damage',
    sittingStatus: 'Sitting down at workbench...',
    interactSupplySoldering: 'Check Supply: Soldering Materials',
    interactSupplyCleaning: 'Check Supply: Cleaning Supplies',
    interactSupplyComponents: 'Check Supply: Components',
    supplySolderingShort: 'Soldering',
    supplyCleaningShort: 'Cleaning',
    supplyComponentsShort: 'Components',
    supplyAllOk: 'All stocked',
    supplyNeedsRestock: (n) => `${n} low/empty!`,
    interactCustomer: (name) => `Talk to ${name}`,
    interactCounterEmpty: 'Service Counter (Wait for Walk-Ins)',
    controlsHint: 'Drag view to look · 360° Joystick / WASD to walk · E to interact',
    fpsShort: 'FPS',
    adjustBtn: 'Layout',
    adjustTitle: 'Adjust Joystick & Buttons Position',
    adjustSub: 'Drag the joystick or button cluster anywhere on screen.',
    joystickLabel: 'Joystick',
    buttonsLabel: 'Buttons',
    resetBtn: 'Reset',
    doneBtn: 'Done',
    previewInteract: 'Interact Button [E]',
    tapToServe: 'Tap for dialogue & service',
    replayVoice: 'Replay customer voice',
    cinematicPickup: 'Picking up customer device from counter...',
    cinematicWalk: 'Walking over to the workbench...',
    cinematicSit: 'Taking a seat at the workbench...',
    cinematicFocus: 'Focusing on 3D repair desk...',
    skipCinematic: 'Skip',
  },
};

export function WorkshopWalkthroughView({
  settings,
  difficulty,
  career,
  journalSessions,
  inventory,
  customerQueue,
  activeCustomerOrder,
  journalCount,
  maintenanceIssuesCount = 0,
  sitTriggerToken = 0,
  technicianAvatar,
  onChangeLanguage,
  onOpenProfile,
  onOpenManualCatalog,
  onEnterWorkbench,
  onOpenCustomerCounter,
  onOpenDifficulty,
  onOpenJournal,
  onOpenInventory,
  onOpenMaintenance,
  onOpenSettings,
  onOpenGuide,
  onTelemetry,
}: WorkshopWalkthroughViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorkshopWalkthroughEngine | null>(null);
  const joystickZoneRef = useRef<HTMLDivElement | null>(null);
  const spokenIdsRef = useRef<Set<string>>(new Set());
  const handledSitTokenRef = useRef(sitTriggerToken);

  const [interactTarget, setInteractTarget] = useState<WorkshopInteractTarget>(null);
  const [fpsDisplay, setFpsDisplay] = useState(60);
  const [bubbles, setBubbles] = useState<CustomerSpeechBubble[]>([]);
  const [speakingOrderId, setSpeakingOrderId] = useState<string | null>(null);
  const [isSittingAtBench, setIsSittingAtBench] = useState(false);
  const [cinematicPhase, setCinematicPhase] = useState<WalkSitCinematicPhase | null>(null);
  const [controlsLayout, setControlsLayout] = useState<WalkControlsLayout>(loadWalkControlsLayout);
  const [adjustMode, setAdjustMode] = useState(false);

  // Analog 360 joystick visual state (local px offset relative to center)
  const [stickOffset, setStickOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const stickDragRef = useRef<{ pointerId: number; centerX: number; centerY: number } | null>(null);

  // Control repositioning drag state
  const layoutDragRef = useRef<{
    target: 'joystick' | 'actions';
    pointerId: number;
    startStageX: number;
    startStageY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  const lang = settings.language ?? 'ms';
  const ui = getUiText(lang);
  const t = WALK_TEXT[lang] ?? WALK_TEXT.ms;

  const waitingCustomers = customerQueue.filter((c) => c.status === 'waiting');
  const nextCustomer = waitingCustomers[0] ?? null;

  const handlersRef = useRef({
    onEnterWorkbench,
    onOpenInventory,
    onOpenCustomerCounter,
    onTelemetry,
    customerQueue,
  });
  handlersRef.current = {
    onEnterWorkbench,
    onOpenInventory,
    onOpenCustomerCounter,
    onTelemetry,
    customerQueue,
  };

  useEffect(() => {
    try {
      localStorage.setItem(CONTROLS_LAYOUT_STORAGE_KEY, JSON.stringify(controlsLayout));
    } catch {
      // ignore storage quota errors
    }
  }, [controlsLayout]);

  const speakCustomerComplaint = useCallback(
    (order: CustomerOrder, forceReplay = false) => {
      if (!settings.soundEnabled) return;
      if (!forceReplay && spokenIdsRef.current.has(order.id)) return;
      spokenIdsRef.current.add(order.id);
      repairAudio.unlock();
      repairAudio.playCustomerVoice(order.complaint, order.customerName, lang, {
        onStart: () => setSpeakingOrderId(order.id),
        onEnd: () => setSpeakingOrderId((prev) => (prev === order.id ? null : prev)),
      });
    },
    [lang, settings.soundEnabled],
  );

  // Auto-speak once when a new waiting customer enters the shop
  useEffect(() => {
    if (!settings.soundEnabled) return;
    const unspoken = customerQueue.find(
      (c) => c.status === 'waiting' && !spokenIdsRef.current.has(c.id),
    );
    if (unspoken) {
      speakCustomerComplaint(unspoken, false);
    }
  }, [customerQueue, settings.soundEnabled, speakCustomerComplaint]);

  useEffect(() => {
    return () => {
      repairAudio.stopCustomerVoice();
    };
  }, []);

  const triggerSitDownAndEnter = useCallback(
    (fromCounter = false) => {
      if (isSittingAtBench) return;
      if (!engineRef.current) {
        handlersRef.current.onEnterWorkbench();
        return;
      }
      setIsSittingAtBench(true);
      setCinematicPhase(fromCounter ? 'pickup' : 'sit');
      engineRef.current.startSitDownAnimation(
        () => {
          setIsSittingAtBench(false);
          setCinematicPhase(null);
          handlersRef.current.onEnterWorkbench();
        },
        {
          fromCounter,
          onPhaseChange: (phase) => setCinematicPhase(phase),
        },
      );
    },
    [isSittingAtBench],
  );

  useEffect(() => {
    if (!isSittingAtBench) return;
    const onSkipKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        engineRef.current?.skipSitAnimation();
      }
    };
    window.addEventListener('keydown', onSkipKey);
    return () => window.removeEventListener('keydown', onSkipKey);
  }, [isSittingAtBench]);

  useEffect(() => {
    if (sitTriggerToken > handledSitTokenRef.current) {
      handledSitTokenRef.current = sitTriggerToken;
      triggerSitDownAndEnter(true);
    }
  }, [sitTriggerToken, triggerSitDownAndEnter]);

  useEffect(() => {
    if (!mountRef.current) return;
    const handleInteract = (target: WorkshopInteractTarget) => {
      if (!target) return;
      if (target.kind === 'workbench' || target.kind === 'workbench_chair') {
        if (engineRef.current) {
          setIsSittingAtBench(true);
          setCinematicPhase('sit');
          engineRef.current.startSitDownAnimation(
            () => {
              setIsSittingAtBench(false);
              setCinematicPhase(null);
              handlersRef.current.onEnterWorkbench();
            },
            {
              fromCounter: false,
              onPhaseChange: (phase) => setCinematicPhase(phase),
            },
          );
        } else {
          handlersRef.current.onEnterWorkbench();
        }
      } else if (target.kind === 'supply_soldering') {
        handlersRef.current.onOpenInventory('soldering');
      } else if (target.kind === 'supply_cleaning') {
        handlersRef.current.onOpenInventory('cleaning');
      } else if (target.kind === 'supply_components') {
        handlersRef.current.onOpenInventory('components');
      } else if (target.kind === 'customer') {
        const found = handlersRef.current.customerQueue.find((c) => c.id === target.customerId);
        if (found) handlersRef.current.onOpenCustomerCounter(found);
      } else if (target.kind === 'counter') {
        const found = target.customerId
          ? handlersRef.current.customerQueue.find((c) => c.id === target.customerId)
          : handlersRef.current.customerQueue.find((c) => c.status === 'waiting');
        if (found) {
          handlersRef.current.onOpenCustomerCounter(found);
        }
      }
    };

    const engine = new WorkshopWalkthroughEngine(
      mountRef.current,
      settings,
      customerQueue,
      {
        onInteractTargetChange: (tgt) => setInteractTarget(tgt),
        onTelemetry: (tel) => {
          setFpsDisplay(tel.fps);
          handlersRef.current.onTelemetry(tel);
        },
        onPrimaryInteract: handleInteract,
        onCustomerBubblesUpdate: (nextBubbles) => setBubbles(nextBubbles),
      },
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.syncCustomers(customerQueue);
  }, [customerQueue]);

  useEffect(() => {
    engineRef.current?.applySettings(settings);
  }, [settings]);

  // Stop walking when entering adjust mode or losing window focus
  useEffect(() => {
    if (adjustMode) {
      stickDragRef.current = null;
      setStickOffset({ x: 0, y: 0 });
      engineRef.current?.setMoveInput(0, 0);
    }
  }, [adjustMode]);

  useEffect(() => {
    const resetControls = () => {
      stickDragRef.current = null;
      layoutDragRef.current = null;
      setStickOffset({ x: 0, y: 0 });
      engineRef.current?.setMoveInput(0, 0);
    };
    window.addEventListener('blur', resetControls);
    return () => window.removeEventListener('blur', resetControls);
  }, []);

  // 360 Virtual Joystick handlers
  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const drag = stickDragRef.current;
    if (!drag) return;
    const { stageX, stageY } = clientToStage(clientX, clientY);
    const scale = controlsLayout.joystick.scale;
    const maxStageRadius = 32 * scale;
    let dx = stageX - drag.centerX;
    let dy = stageY - drag.centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxStageRadius) {
      dx = (dx / dist) * maxStageRadius;
      dy = (dy / dist) * maxStageRadius;
    }

    const nx = dx / maxStageRadius;
    const ny = -dy / maxStageRadius; // up on stage (-dy) moves forward (+1)
    const dead = 0.08;
    const moveX = Math.abs(nx) < dead ? 0 : nx;
    const moveY = Math.abs(ny) < dead ? 0 : ny;

    setStickOffset({ x: dx / scale, y: dy / scale });
    engineRef.current?.setMoveInput(moveX, moveY);
  };

  const handleJoystickPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (adjustMode) {
      startLayoutDrag('joystick', e);
      return;
    }
    e.stopPropagation();
    const el = joystickZoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const centerClientX = rect.left + rect.width / 2;
    const centerClientY = rect.top + rect.height / 2;
    const { stageX: centerX, stageY: centerY } = clientToStage(centerClientX, centerClientY);

    stickDragRef.current = { pointerId: e.pointerId, centerX, centerY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture not supported
    }
    updateJoystickFromPointer(e.clientX, e.clientY);
  };

  const handleJoystickPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (adjustMode) {
      moveLayoutDrag(e);
      return;
    }
    if (!stickDragRef.current || stickDragRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromPointer(e.clientX, e.clientY);
  };

  const handleJoystickPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (adjustMode) {
      endLayoutDrag(e);
      return;
    }
    if (!stickDragRef.current || stickDragRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    stickDragRef.current = null;
    setStickOffset({ x: 0, y: 0 });
    engineRef.current?.setMoveInput(0, 0);
  };

  // Layout Drag handlers (for both joystick & action cluster in adjustMode)
  const startLayoutDrag = (
    target: 'joystick' | 'actions',
    e: ReactPointerEvent<HTMLElement>,
  ) => {
    if (!adjustMode) return;
    e.stopPropagation();
    e.preventDefault();
    const { stageX, stageY } = clientToStage(e.clientX, e.clientY);
    const spot = controlsLayout[target];
    layoutDragRef.current = {
      target,
      pointerId: e.pointerId,
      startStageX: stageX,
      startStageY: stageY,
      origXPct: spot.xPct,
      origYPct: spot.yPct,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const moveLayoutDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = layoutDragRef.current;
    if (!adjustMode || !drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const { stageX, stageY, stageW, stageH } = clientToStage(e.clientX, e.clientY);
    const dxPct = ((stageX - drag.startStageX) / Math.max(1, stageW)) * 100;
    const dyPct = ((stageY - drag.startStageY) / Math.max(1, stageH)) * 100;

    setControlsLayout((prev) => ({
      ...prev,
      [drag.target]: {
        ...prev[drag.target],
        xPct: Math.min(93, Math.max(7, Math.round((drag.origXPct + dxPct) * 10) / 10)),
        yPct: Math.min(91, Math.max(22, Math.round((drag.origYPct + dyPct) * 10) / 10)),
      },
    }));
  };

  const endLayoutDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = layoutDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    layoutDragRef.current = null;
  };

  const setControlScale = (target: 'joystick' | 'actions', scale: number) => {
    setControlsLayout((prev) => ({
      ...prev,
      [target]: { ...prev[target], scale },
    }));
  };

  const resetControlsLayout = () => {
    setControlsLayout(DEFAULT_CONTROLS_LAYOUT);
  };

  const solSum = getSupplySectionSummary(inventory.stock, 'soldering');
  const clnSum = getSupplySectionSummary(inventory.stock, 'cleaning');
  const cmpSum = getSupplySectionSummary(inventory.stock, 'components');

  const formatSupplySub = (sum: ReturnType<typeof getSupplySectionSummary>) => {
    const issue = sum.lowCount + sum.outCount;
    const statusText = issue > 0 ? t.supplyNeedsRestock(issue) : t.supplyAllOk;
    return `${sum.totalItems} item · ${sum.totalUnits} unit · ${statusText}`;
  };

  const getOrderDeviceLabel = (order: CustomerOrder) => {
    const phoneSpec = order.phoneModelId
      ? getPhoneModelSpec(order.phoneModelId, order.deviceId)
      : null;
    return phoneSpec ? phoneSpec.name : getLocalizedDeviceCase(order.deviceId, lang).name;
  };

  const renderInteractLabel = () => {
    if (!interactTarget) return null;
    if (interactTarget.kind === 'workbench') {
      return {
        title: t.interactBench,
        sub: activeCustomerOrder
          ? `${t.activeJobTag} ${getOrderDeviceLabel(activeCustomerOrder)}`
          : t.interactBenchSub,
        tone: 'amber' as const,
      };
    }
    if (interactTarget.kind === 'workbench_chair') {
      return {
        title: t.interactChair,
        sub: activeCustomerOrder
          ? `${t.activeJobTag} ${getOrderDeviceLabel(activeCustomerOrder)}`
          : t.interactChairSub,
        tone: 'sky' as const,
      };
    }
    if (interactTarget.kind === 'supply_soldering') {
      return {
        title: t.interactSupplySoldering,
        sub: formatSupplySub(solSum),
        tone: 'amber' as const,
      };
    }
    if (interactTarget.kind === 'supply_cleaning') {
      return {
        title: t.interactSupplyCleaning,
        sub: formatSupplySub(clnSum),
        tone: 'emerald' as const,
      };
    }
    if (interactTarget.kind === 'supply_components') {
      return {
        title: t.interactSupplyComponents,
        sub: formatSupplySub(cmpSum),
        tone: 'sky' as const,
      };
    }
    if (interactTarget.kind === 'customer') {
      const cust = customerQueue.find((c) => c.id === interactTarget.customerId);
      if (!cust) return null;
      return {
        title: t.interactCustomer(cust.customerName),
        sub: `${getOrderDeviceLabel(cust)} · ${cust.serviceTag}`,
        tone: 'sky' as const,
      };
    }
    if (interactTarget.kind === 'counter') {
      const cust = interactTarget.customerId
        ? customerQueue.find((c) => c.id === interactTarget.customerId)
        : nextCustomer;
      if (cust) {
        return {
          title: t.interactCustomer(cust.customerName),
          sub: `${getOrderDeviceLabel(cust)} · ${cust.serviceTag}`,
          tone: 'sky' as const,
        };
      }
      return {
        title: t.interactCounterEmpty,
        sub: t.waitingNone,
        tone: 'slate' as const,
      };
    }
    return null;
  };

  const interactInfo = renderInteractLabel();

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#0b1528]">
      {/* Isolated First-Person 3D Workshop + City Canvas */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {/* Live 3D-Projected Customer Spoken Dialogue Bubbles (Portrait on Right + Spoken Text Below) */}
      {!adjustMode && !isSittingAtBench && bubbles.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-[15] overflow-hidden">
          {bubbles.map((b) => {
            const matchedOrder = customerQueue.find((c) => c.id === b.orderId);
            const scaleByDist = Math.max(0.76, Math.min(1, 1.05 - b.distance * 0.032));
            const isSpeaking = speakingOrderId === b.orderId;
            return (
              <div
                key={b.orderId}
                style={{
                  left: `${b.xPct}%`,
                  top: `${b.yPct}%`,
                  transform: `translate(-50%, -100%) scale(${scaleByDist})`,
                }}
                className="pointer-events-auto absolute max-w-[260px] @[640px]:max-w-[300px] origin-bottom transition-[opacity] duration-150"
              >
                <div className="relative rounded-2xl border border-sky-400/75 bg-[#0c1524]/96 px-3 py-2 text-left shadow-2xl space-y-1.5">
                  {/* Top Row: Customer Info & Voice Button on LEFT, Customer Portrait on RIGHT */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1 min-w-0">
                        <MessageSquare className="h-3 w-3 text-sky-400 shrink-0" />
                        <span className="truncate font-display text-[11px] font-bold text-slate-100">
                          {b.customerName}
                        </span>
                      </div>
                      <div className="text-[10px] font-semibold text-amber-300 truncate">
                        {b.deviceName}
                      </div>
                      <div className="flex items-center gap-1 pt-0.5">
                        <span className="rounded bg-rose-500/20 border border-rose-500/45 px-1.5 py-0.5 text-[9px] font-bold text-rose-200 truncate">
                          {b.faultLabel}
                        </span>
                        {matchedOrder && settings.soundEnabled && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              speakCustomerComplaint(matchedOrder, true);
                            }}
                            title={t.replayVoice}
                            className={`rounded border p-1 transition-colors ${
                              isSpeaking
                                ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                                : 'border-slate-600 bg-slate-800/90 text-sky-300 hover:bg-slate-700'
                            }`}
                          >
                            <Volume2 className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <CustomerPortrait
                      customerName={b.customerName}
                      appearance={b.appearance ?? matchedOrder?.appearance}
                      isSpeaking={isSpeaking}
                      size="sm"
                    />
                  </div>

                  {/* Spoken Dialogue Text Directly Below Portrait */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!matchedOrder) return;
                      speakCustomerComplaint(matchedOrder, true);
                      onOpenCustomerCounter(matchedOrder);
                    }}
                    className="block w-full rounded-lg border border-slate-700/80 bg-[#080d16] px-2.5 py-1.5 text-left group"
                  >
                    <p className="text-[11px] leading-snug text-slate-100 line-clamp-3 group-hover:text-sky-200">
                      “{b.complaint}”
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[9px] font-semibold text-sky-300/90">
                      <span>{t.tapToServe}</span>
                      <span className="font-mono-tabular uppercase">
                        {b.paymentMethod === 'online_qr' ? 'QR' : 'CASH'}
                      </span>
                    </div>
                  </button>

                  {/* Speech bubble pointer tail */}
                  <div className="absolute left-1/2 -bottom-1.5 h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-sky-400/75 bg-[#0c1524]" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Widescreen Cinematic Letterbox & Caption during Counter-to-Workbench Walk & Sit */}
      {isSittingAtBench && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-40 h-7 @[640px]:h-9 bg-black/95 border-b border-amber-500/25 transition-all" />
          <div className="pointer-events-auto fixed inset-x-0 bottom-0 z-40 flex h-11 @[640px]:h-12 items-center justify-between gap-3 bg-black/95 border-t border-amber-500/25 px-4 @[640px]:px-8">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
              <span className="truncate font-display text-xs @[640px]:text-sm font-semibold tracking-wide text-amber-100">
                {cinematicPhase === 'pickup'
                  ? t.cinematicPickup
                  : cinematicPhase === 'walk'
                    ? t.cinematicWalk
                    : cinematicPhase === 'focus'
                      ? t.cinematicFocus
                      : t.cinematicSit}
              </span>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.skipSitAnimation()}
              className="shrink-0 rounded-lg border border-slate-600/80 bg-slate-800/90 px-3 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
            >
              {t.skipCinematic} [Space]
            </button>
          </div>
        </>
      )}

      {/* Center First-Person Reticle Crosshair */}
      {!isSittingAtBench && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div
            className={`h-2.5 w-2.5 rounded-full border transition-transform ${
              interactInfo
                ? 'scale-125 border-amber-300 bg-amber-400/70'
                : 'border-white/75 bg-white/25'
            }`}
          />
        </div>
      )}

      {/* Top Navigation & Workshop Economy Bar */}
      {!isSittingAtBench && (
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 safe-px pt-1.5 flex flex-col items-center gap-1">
        <header className="pointer-events-auto flex w-full max-w-7xl items-center justify-between gap-1.5 rounded-xl border border-slate-700/80 bg-[#0d1420]/95 px-2 py-1 shadow-xl">
          <div className="flex items-center gap-1.5 @[640px]:gap-2 min-w-0 shrink-0">
            <TechnicianProfileTrigger
              career={career}
              inventory={inventory}
              journalSessions={journalSessions}
              language={lang}
              avatarUrl={technicianAvatar}
              onOpen={onOpenProfile}
            />
            <div className="hidden @[640px]:block font-display text-[11px] @[720px]:text-xs @[1040px]:text-base font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0">
              <span className="hidden @[1040px]:inline">restoration from </span>
              <span className="text-red-500">zer0</span>
            </div>

            {activeCustomerOrder ? (
              <button
                onClick={() => triggerSitDownAndEnter(false)}
                disabled={isSittingAtBench}
                className="flex items-center gap-1 rounded-lg border border-amber-500/55 bg-amber-500/15 px-1.5 py-0.5 text-[10px] @[640px]:text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 truncate max-w-[130px] @[960px]:max-w-[220px] disabled:opacity-60"
              >
                <Wrench className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {activeCustomerOrder.customerName} · {getOrderDeviceLabel(activeCustomerOrder)}
                </span>
              </button>
            ) : nextCustomer ? (
              <button
                onClick={() => {
                  speakCustomerComplaint(nextCustomer, true);
                  onOpenCustomerCounter(nextCustomer);
                }}
                className="flex items-center gap-1 rounded-lg border border-sky-400/60 bg-sky-500/20 px-2 py-0.5 @[640px]:py-1 text-[10px] @[640px]:text-[11px] font-bold text-sky-100 hover:bg-sky-500/30 transition-colors shrink-0 whitespace-nowrap"
              >
                <UserCheck className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                <span className="hidden @[1040px]:inline">
                  {t.waitingCount(waitingCustomers.length)} · {t.serveNextBtn}
                </span>
                <span className="@[1040px]:hidden">
                  {waitingCustomers.length} · {t.serveNextBtn.split(' ')[0]}
                </span>
              </button>
            ) : (
              <div className="hidden @[1120px]:flex items-center gap-1 text-[11px] text-slate-400">
                <Users className="h-3.5 w-3.5 text-slate-500" />
                <span>{t.waitingNone}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
            <button
              onClick={onOpenManualCatalog}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131c2b] px-1.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              title={t.manualCatalogBtn}
            >
              <Grid className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden @[1140px]:inline">{t.manualCatalogBtn}</span>
            </button>

            <button
              onClick={() => onOpenInventory('all')}
              className="flex items-center gap-1 rounded-lg border border-amber-500/45 bg-amber-500/12 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/22 transition-colors whitespace-nowrap shrink-0"
              title={t.checkSupplyTitle}
            >
              <Package className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="hidden @[1140px]:inline">{t.checkSupplyTitle}</span>
              <ZAmount amount={inventory.balance} iconClassName="h-3 w-3" />
            </button>

            <button
              onClick={onOpenMaintenance}
              className={`flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                maintenanceIssuesCount > 0
                  ? 'border-red-500/60 bg-red-500/18 text-red-100 hover:bg-red-500/28'
                  : 'border-slate-700 bg-[#131c2b] text-slate-200 hover:bg-slate-800'
              }`}
              title={t.maintenanceBtn}
            >
              <Wrench
                className={`h-3.5 w-3.5 shrink-0 ${
                  maintenanceIssuesCount > 0 ? 'text-red-400' : 'text-orange-400'
                }`}
              />
              <span className="hidden @[1140px]:inline">{t.maintenanceBtn}</span>
              {maintenanceIssuesCount > 0 && (
                <span className="rounded bg-red-500 px-1 font-mono-tabular text-[10px] font-bold text-white">
                  {maintenanceIssuesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAdjustMode((v) => !v)}
              className={`flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                adjustMode
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-slate-700 bg-[#131c2b] text-slate-200 hover:bg-slate-800'
              }`}
              title={t.adjustTitle}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden @[1140px]:inline">{t.adjustBtn}</span>
            </button>

            {/* Compact single cycle pill on phones, full 3-way strip on desktop */}
            <button
              type="button"
              onClick={() => {
                const idx = LANGUAGE_OPTIONS.findIndex((o) => o.id === lang);
                const next = LANGUAGE_OPTIONS[(idx + 1) % LANGUAGE_OPTIONS.length];
                onChangeLanguage(next.id);
              }}
              className="@[1040px]:hidden flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-1.5 py-1 font-mono-tabular text-[10px] font-bold text-emerald-300 hover:bg-slate-800 shrink-0"
              title="Bahasa / Language"
            >
              <Globe className="h-3 w-3 text-emerald-400" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <div className="hidden @[1040px]:flex items-center rounded-lg border border-slate-700 bg-[#131b29] p-0.5 shrink-0">
              <Globe className="h-3 w-3 text-emerald-400 mx-1 shrink-0" />
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeLanguage(opt.id)}
                  className={`rounded-md px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold transition-colors ${
                    lang === opt.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.code}
                </button>
              ))}
            </div>

            <button
              onClick={onOpenDifficulty}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-1.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              title={ui.deviceSelect.modeTooltip}
            >
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden @[1140px]:inline">{difficulty.toUpperCase()}</span>
            </button>

            <button
              onClick={() => onOpenJournal()}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-1.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <History className="h-3.5 w-3.5 text-amber-400" />
              {journalCount > 0 && <span className="font-mono-tabular">{journalCount}</span>}
            </button>

            <button
              onClick={onOpenGuide}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-1.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-400" />
            </button>

            <button
              onClick={onOpenSettings}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-1.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <MonitorCog className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-mono-tabular hidden @[960px]:inline">
                {fpsDisplay} {t.fpsShort}
              </span>
            </button>
          </div>
        </header>

        {/* Workshop Check Supply Quick-Status Bar OR Adjust Controls Bar */}
        {adjustMode ? (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-[#121622]/96 px-3 py-1.5 shadow-2xl">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <Move className="h-3.5 w-3.5" />
              <span>{t.adjustTitle}</span>
              <span className="hidden @[860px]:inline font-normal text-slate-300">
                — {t.adjustSub}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-semibold text-slate-400">{t.joystickLabel}:</span>
              <div className="flex rounded-md border border-slate-700 bg-slate-900 p-0.5">
                {CONTROL_SCALES.map((s) => (
                  <button
                    key={`joy-${s.label}`}
                    type="button"
                    onClick={() => setControlScale('joystick', s.value)}
                    className={`rounded px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold ${
                      Math.abs(controlsLayout.joystick.scale - s.value) < 0.05
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-semibold text-slate-400">{t.buttonsLabel}:</span>
              <div className="flex rounded-md border border-slate-700 bg-slate-900 p-0.5">
                {CONTROL_SCALES.map((s) => (
                  <button
                    key={`act-${s.label}`}
                    type="button"
                    onClick={() => setControlScale('actions', s.value)}
                    className={`rounded px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold ${
                      Math.abs(controlsLayout.actions.scale - s.value) < 0.05
                        ? 'bg-sky-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={resetControlsLayout}
              className="flex items-center gap-1 rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t.resetBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setAdjustMode(false)}
              className="flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Check className="h-3 w-3" />
              <span>{t.doneBtn}</span>
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-slate-700/75 bg-[#0c121e]/92 px-2.5 py-1 shadow-lg">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-0.5 hidden @[600px]:inline">
              {t.checkSupplyTitle}:
            </span>
            {[
              {
                sec: 'soldering' as const,
                label: t.supplySolderingShort,
                sum: solSum,
                Icon: Flame,
                activeColor: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
              },
              {
                sec: 'cleaning' as const,
                label: t.supplyCleaningShort,
                sum: clnSum,
                Icon: Sparkles,
                activeColor: 'text-teal-300 border-teal-500/40 bg-teal-500/10',
              },
              {
                sec: 'components' as const,
                label: t.supplyComponentsShort,
                sum: cmpSum,
                Icon: Cpu,
                activeColor: 'text-sky-300 border-sky-500/40 bg-sky-500/10',
              },
            ].map(({ sec, label, sum, Icon, activeColor }) => {
              const issue = sum.lowCount + sum.outCount;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onOpenInventory(sec)}
                  className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors hover:brightness-110 ${
                    issue > 0
                      ? 'border-red-500/50 bg-red-500/15 text-red-200'
                      : activeColor
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0" />
                  <span>{label}</span>
                  <span className="font-mono-tabular text-[10px] opacity-90">
                    ({sum.totalUnits})
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* Adjustable 360° Virtual Analog Joystick */}
      {!isSittingAtBench && (
      <div
        ref={joystickZoneRef}
        style={{
          left: `${controlsLayout.joystick.xPct}%`,
          top: `${controlsLayout.joystick.yPct}%`,
          transform: `translate(-50%, -50%) scale(${controlsLayout.joystick.scale})`,
        }}
        onPointerDown={handleJoystickPointerDown}
        onPointerMove={handleJoystickPointerMove}
        onPointerUp={handleJoystickPointerEnd}
        onPointerCancel={handleJoystickPointerEnd}
        className={`fixed z-30 touch-none select-none ${
          adjustMode ? 'cursor-move' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <div
          className={`relative flex h-20 w-20 @[760px]:h-24 @[760px]:w-24 items-center justify-center rounded-full border-2 shadow-2xl ${
            adjustMode
              ? 'border-dashed border-amber-400 bg-amber-500/20'
              : 'border-slate-600/80 bg-[#0b111c]/88'
          }`}
        >
          {/* Subtle directional guide ticks */}
          <span className="pointer-events-none absolute top-1.5 h-1.5 w-1.5 rounded-full bg-slate-500/70" />
          <span className="pointer-events-none absolute bottom-1.5 h-1.5 w-1.5 rounded-full bg-slate-500/70" />
          <span className="pointer-events-none absolute left-1.5 h-1.5 w-1.5 rounded-full bg-slate-500/70" />
          <span className="pointer-events-none absolute right-1.5 h-1.5 w-1.5 rounded-full bg-slate-500/70" />

          {/* Inner Analog Thumb Puck */}
          <div
            style={{
              transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
            }}
            className={`pointer-events-none flex h-10 w-10 items-center justify-center rounded-full border-2 shadow-lg transition-colors ${
              stickOffset.x !== 0 || stickOffset.y !== 0
                ? 'border-amber-200 bg-amber-400 text-slate-950'
                : 'border-amber-400/70 bg-slate-800 text-amber-300'
            }`}
          >
            {adjustMode ? <Move className="h-4 w-4" /> : <div className="h-3 w-3 rounded-full bg-current" />}
          </div>
        </div>
        {adjustMode && (
          <div className="mt-1 text-center text-[10px] font-bold text-amber-300">
            {t.joystickLabel}
          </div>
        )}
      </div>
      )}

      {/* Adjustable Action Buttons Cluster (Interact [E] + Workbench Shortcut) */}
      {!isSittingAtBench && (
      <div
        style={{
          left: `${controlsLayout.actions.xPct}%`,
          top: `${controlsLayout.actions.yPct}%`,
          transform: `translate(-50%, -50%) scale(${controlsLayout.actions.scale})`,
        }}
        onPointerDown={(e) => {
          if (adjustMode) startLayoutDrag('actions', e);
        }}
        onPointerMove={moveLayoutDrag}
        onPointerUp={endLayoutDrag}
        onPointerCancel={endLayoutDrag}
        className={`fixed z-30 flex flex-col items-end gap-2 touch-none select-none ${
          adjustMode
            ? 'cursor-move rounded-2xl border-2 border-dashed border-sky-400 bg-sky-500/15 p-2'
            : ''
        }`}
      >
        {(interactInfo || adjustMode) && (
          <button
            type="button"
            onClick={() => {
              if (adjustMode) return;
              engineRef.current?.triggerPrimaryInteract();
            }}
            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left shadow-2xl transition-colors ${
              adjustMode
                ? 'pointer-events-none border-sky-400/70 bg-[#0d1928]/95 text-sky-100'
                : interactInfo?.tone === 'amber'
                  ? 'border-amber-400/70 bg-[#18150f]/95 text-amber-100 hover:bg-[#241f14]'
                  : interactInfo?.tone === 'sky'
                    ? 'border-sky-400/70 bg-[#0d1928]/95 text-sky-100 hover:bg-[#12243a]'
                    : interactInfo?.tone === 'emerald'
                      ? 'border-emerald-400/70 bg-[#0d1f19]/95 text-emerald-100 hover:bg-[#122b23]'
                      : 'border-slate-600 bg-[#101723]/95 text-slate-200'
            }`}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/25 bg-white/10 font-mono-tabular text-xs font-bold">
              E
            </span>
            <div className="min-w-0">
              <div className="font-display text-xs font-bold leading-tight whitespace-nowrap">
                {interactInfo ? interactInfo.title : t.previewInteract}
              </div>
              {interactInfo && (
                <div className="text-[10px] opacity-85 truncate max-w-[180px]">
                  {interactInfo.sub}
                </div>
              )}
            </div>
          </button>
        )}

        <button
          type="button"
          disabled={isSittingAtBench}
          onClick={() => {
            if (adjustMode || isSittingAtBench) return;
            triggerSitDownAndEnter(false);
          }}
          className={`flex items-center gap-1.5 rounded-xl border border-amber-500/70 bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-xl transition-colors whitespace-nowrap disabled:opacity-70 ${
            adjustMode ? 'pointer-events-none opacity-90' : 'hover:bg-amber-400'
          }`}
        >
          <Wrench className="h-3.5 w-3.5" />
          <span>{t.interactBench}</span>
        </button>

        {adjustMode && (
          <div className="flex items-center gap-1 self-center text-[10px] font-bold text-sky-300">
            <Move className="h-3 w-3" />
            <span>{t.buttonsLabel}</span>
          </div>
        )}
      </div>
      )}

      {/* Subtle Bottom Center Controls Legend */}
      {!adjustMode && !isSittingAtBench && (
        <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex justify-center px-4">
          <div className="hidden @[860px]:block rounded-lg border border-slate-800/90 bg-[#0b1019]/88 px-2.5 py-1 text-[10px] text-slate-300">
            {t.controlsHint}
          </div>
        </div>
      )}
    </div>
  );
}
