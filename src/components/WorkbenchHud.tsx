import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Eye,
  Flame,
  FlipVertical2,
  Gauge,
  History,
  Layers,
  Lightbulb,
  Lock,
  MonitorCog,
  NotebookPen,
  Package,
  Pipette,
  Power,
  RotateCcw,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Thermometer,
  Truck,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { getPhoneModelSpec, isSmartphoneDevice } from '../data/phoneModels';
import {
  formatRupiah,
  getRequiredSparePartForStep,
  SPARE_PART_MAP,
} from '../data/spareParts';
import { countToolsNeedingMaintenance } from '../data/toolMaintenance';
import {
  getLocalizedPartCategory,
  getLocalizedSparePart,
} from '../i18n/deviceLocalization';
import {
  getDifficultyProfiles,
  getLocalizedToolInfo,
  getUiText,
} from '../i18n/translations';
import {
  ActionProgressState,
  CabinetPromptState,
  CameraPreset,
  CareerProgress,
  CustomerOrder,
  DeviceCase,
  DevicePowerState,
  DeviceTechnicianNotebook,
  HotAirSettings,
  JumperGaugeId,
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
  RepairSettings,
  ScrubCleanState,
  ServicePayoutSummary,
  SolderThermalState,
  SparePartCatalogItem,
  SparePartId,
  SparePartsInventoryState,
  StepSubTargetProgress,
  ThermalPalette,
  ThermalProbeState,
  ToolId,
  ToolMaintenanceState,
  VisualCheckPoint,
} from '../types/repair';
import { BatteryHealthWidget } from './BatteryHealthWidget';
import { HotAirWidget } from './HotAirWidget';
import { JumperWireWidget } from './JumperWireWidget';
import { LeadCutterWidget } from './LeadCutterWidget';
import { MultimeterWidget } from './MultimeterWidget';
import { PhonePowerSimWidget } from './PhonePowerSimWidget';
import { PowerTestOverlay } from './PowerTestOverlay';
import { SolderThermalWidget } from './SolderThermalWidget';
import { ThermalCameraWidget } from './ThermalCameraWidget';
import { TechnicianNotesPanel } from './TechnicianNotesPanel';
import { WorkbenchAnalysisPanel } from './WorkbenchAnalysisPanel';
import { ZAmount } from './ZCurrency';

interface WorkbenchHudProps {
  deviceCase: DeviceCase;
  phoneModelId?: PhoneModelId;
  repairSessionId?: number;
  currentStepIndex: number;
  currentTool: ToolId;
  multimeterMode: MultimeterMode;
  multimeterProbe: MultimeterProbeState;
  thermalProbe: ThermalProbeState;
  explodedAmount: number;
  dockCollapsed: boolean;
  hoveredPart: PartSpec | null;
  selectedPart: PartSpec | null;
  toast: {
    id?: number;
    tone: 'info' | 'success' | 'warning' | 'danger';
    message: string;
    category?: 'task' | 'delivery' | 'general';
  } | null;
  suppressToast?: boolean;
  powerTestOpen: boolean;
  telemetry: PerformanceTelemetry;
  settings: RepairSettings;
  contextLost: boolean;
  notesOpen: boolean;
  notebook: DeviceTechnicianNotebook;
  mistakeCount: number;
  maxMistakes: number;
  repairFailed: boolean;
  failureReason: string | null;
  powerState: DevicePowerState;
  difficulty: RepairDifficulty;
  career?: CareerProgress;
  activeHint: RepairHint | null;
  journalEntryCount: number;
  inventory: SparePartsInventoryState;
  shortageNotice: { partId: SparePartId; partName: string; unitPrice: number } | null;
  lastPayout: ServicePayoutSummary | null;
  cabinetPrompt: CabinetPromptState | null;
  cabinetOpen: boolean;
  subTargetProgress?: StepSubTargetProgress | null;
  actionProgress: ActionProgressState | null;
  solderThermalState?: SolderThermalState | null;
  jumperWireState?: JumperWireState | null;
  leadTrimState?: LeadTrimState | null;
  scrubState?: ScrubCleanState | null;
  phoneFault?: PhoneFaultType;
  powerTestProgress?: PowerTestProgressState | null;
  activeCustomerOrder?: CustomerOrder | null;
  hotAirSettings: HotAirSettings;
  toolMaintenance: ToolMaintenanceState;
  onHotAirSettingsChange: (next: HotAirSettings) => void;
  onOpenMaintenance: (focusToolId?: ToolId) => void;
  onRequestHint: (level?: 'subtle' | 'detailed') => void;
  onDismissHint: () => void;
  onOpenJournal: () => void;
  onOpenInventory: (highlightPartId?: SparePartId) => void;
  onQuickBuySparePart: (partId: SparePartId) => void;
  onDismissShortageNotice: () => void;
  onSelectTool: (tool: ToolId) => void;
  onMultimeterModeChange: (mode: MultimeterMode) => void;
  onThermalPaletteChange: (palette: ThermalPalette) => void;
  onExplodedChange: (val: number) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onRunPowerTest: () => void;
  onAdvancePowerTest?: () => void;
  onConfirmPowerTest?: () => void;
  onPhonePowerButtonPress?: () => void;
  onPhoneScreenAwakeChange?: (awake: boolean) => void;
  onFocusSolderPin?: (pinIndex?: number) => void;
  onSelectJumperGauge?: (gauge: JumperGaugeId) => void;
  onFocusJumperPads?: () => void;
  onTrimLengthChange?: (mm: number) => void;
  onFocusTrimPin?: (pinIndex?: number) => void;
  onPickupCabinetPart: () => void;
  onToggleCabinet: () => void;
  onToggleDock: () => void;
  onToggleNotes: () => void;
  onUpdateNotebook: (next: DeviceTechnicianNotebook) => void;
  onOpenDifficulty: () => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onToggleServiceTools: () => void;
  onBackToMenu: () => void;
  onRestartDevice: () => void;
  onClosePowerTest: () => void;
  analysisCompleted: boolean;
  analysisFlipped: boolean;
  pcbState?: PcbState | null;
  onTogglePcbOpen?: () => void;
  onTogglePcbFlip?: () => void;
  onFocusAnalysisPoint: (point: VisualCheckPoint | null) => void;
  onToggleAnalysisFlip: (flipped: boolean) => void;
  onCompleteAnalysis: (summaryLines: string[]) => void;
}

const TOOL_ICONS: Record<ToolId, typeof Eye> = {
  inspect: Eye,
  screwdriver: Wrench,
  safety: ShieldCheck,
  multimeter: Gauge,
  solder: Flame,
  hot_air: Wind,
  thermal: Droplets,
  thermal_cam: Thermometer,
  cutter: Scissors,
  sucker: Pipette,
};

const CONTEXT_LOST_TEXT = {
  ms: {
    title: 'Konteks WebGL Terputus',
    body: 'Pemacu grafik sedang memulihkan paparan 3D. Jika kerap berlaku, turunkan Kualiti Grafik ke Rendah di Tetapan FPS.',
  },
  id: {
    title: 'Konteks WebGL Terputus',
    body: 'Driver grafis sedang memulihkan tampilan 3D. Jika terus berulang, turunkan Kualitas Grafik ke Rendah di Pengaturan FPS.',
  },
  en: {
    title: 'WebGL Context Lost',
    body: 'The graphics driver is restoring the 3D scene. If this repeats, lower Graphics Quality to Low in FPS Settings.',
  },
} as const;

const EXTRA_HUD_LABELS = {
  ms: {
    stockEmpty: 'Habis',
    stockPrefix: 'Stok',
    stockOutPrefix: 'Stok Habis:',
    stockOutDesc: 'Beli stok dahulu sebelum memasang ke 3D.',
    openShop: 'Buka Stor',
    pickToBench: 'Ambil ke Meja',
    goToShop: 'Beli di Kedai',
    tapToPickHint: (d: string) => `Tekan notifikasi ini atau klik laci "${d}" untuk terus letak ke meja kerja`,
    tapToShopHint: 'Stok habis — tekan untuk terus ke kedai, beli & letak di meja kerja',
    toastActionPick: 'Tekan: Ambil ke Meja',
    toastActionShop: 'Tekan: Ke Kedai',
    clarifyHint: 'Perjelas',
    areaPrefix: 'Kawasan:',
    realCheckPrefix: 'Semakan Nyata:',
    tipPrefix: 'Tip:',
    multiCheckTag: 'Semakan Primer+Sekunder',
    fpsBtnShort: 'FPS',
    replayBtn: 'Ulangi',
    failBadge: 'Litar Pintas / Kerosakan Berlaku',
    maintenanceBtn: 'Servis Alat',
  },
  id: {
    stockEmpty: 'Habis',
    stockPrefix: 'Stok',
    stockOutPrefix: 'Stok Habis:',
    stockOutDesc: 'Beli stok dulu sebelum memasang ke 3D.',
    openShop: 'Buka Toko',
    pickToBench: 'Ambil ke Meja',
    goToShop: 'Beli di Toko',
    tapToPickHint: (d: string) => `Tekan notifikasi ini atau klik laci "${d}" untuk taruh ke meja kerja`,
    tapToShopHint: 'Stok habis — tekan untuk langsung ke toko, beli & taruh di meja kerja',
    toastActionPick: 'Tekan: Ambil ke Meja',
    toastActionShop: 'Tekan: Ke Toko',
    clarifyHint: 'Perjelas',
    areaPrefix: 'Area:',
    realCheckPrefix: 'Cek Nyata:',
    tipPrefix: 'Tip:',
    multiCheckTag: 'Multi-Cek Primer+Sekunder',
    fpsBtnShort: 'FPS',
    replayBtn: 'Ulangi',
    failBadge: 'Korsleting / Kerusakan Terjadi',
    maintenanceBtn: 'Servis Alat',
  },
  en: {
    stockEmpty: 'Out',
    stockPrefix: 'Stock',
    stockOutPrefix: 'Out of Stock:',
    stockOutDesc: 'Purchase stock first before fitting onto 3D board.',
    openShop: 'Open Store',
    pickToBench: 'Take to Bench',
    goToShop: 'Buy in Store',
    tapToPickHint: (d: string) => `Tap here or click drawer "${d}" to place on workbench`,
    tapToShopHint: 'Out of stock — tap to go straight to store, buy & place on bench',
    toastActionPick: 'Tap: Take to Bench',
    toastActionShop: 'Tap: Open Store',
    clarifyHint: 'More Detail',
    areaPrefix: 'Area:',
    realCheckPrefix: 'Bench Check:',
    tipPrefix: 'Tip:',
    multiCheckTag: 'Multi-Rail Primary+Secondary',
    fpsBtnShort: 'FPS',
    replayBtn: 'Retry',
    failBadge: 'Short Circuit / Fault Triggered',
    maintenanceBtn: 'Tool Care',
  },
} as const;

export function WorkbenchHud({
  deviceCase,
  phoneModelId,
  currentStepIndex,
  currentTool,
  multimeterMode,
  multimeterProbe,
  thermalProbe,
  explodedAmount,
  dockCollapsed,
  hoveredPart,
  selectedPart,
  toast,
  suppressToast = false,
  powerTestOpen,
  telemetry,
  settings,
  contextLost,
  notesOpen,
  notebook,
  mistakeCount,
  maxMistakes,
  repairFailed,
  failureReason,
  powerState,
  difficulty,
  career,
  activeHint,
  journalEntryCount,
  inventory,
  shortageNotice,
  lastPayout,
  cabinetPrompt,
  cabinetOpen,
  subTargetProgress = null,
  actionProgress,
  solderThermalState = null,
  jumperWireState = null,
  leadTrimState = null,
  scrubState = null,
  phoneFault,
  powerTestProgress = null,
  activeCustomerOrder = null,
  hotAirSettings,
  toolMaintenance,
  repairSessionId = 0,
  onHotAirSettingsChange,
  onOpenMaintenance,
  onRequestHint,
  onDismissHint,
  onOpenJournal,
  onOpenInventory,
  onQuickBuySparePart,
  onDismissShortageNotice,
  onSelectTool,
  onMultimeterModeChange,
  onThermalPaletteChange,
  onExplodedChange,
  onCameraPreset,
  onRunPowerTest,
  onAdvancePowerTest,
  onConfirmPowerTest,
  onPhonePowerButtonPress,
  onPhoneScreenAwakeChange,
  onFocusSolderPin,
  onSelectJumperGauge,
  onFocusJumperPads,
  onTrimLengthChange,
  onFocusTrimPin,
  onPickupCabinetPart,
  onToggleCabinet,
  onToggleDock,
  onToggleNotes,
  onUpdateNotebook,
  onOpenDifficulty,
  onOpenSettings,
  onOpenGuide,
  onToggleServiceTools,
  onBackToMenu,
  onRestartDevice,
  onClosePowerTest,
  analysisCompleted,
  analysisFlipped,
  pcbState = null,
  onTogglePcbOpen,
  onTogglePcbFlip,
  onFocusAnalysisPoint,
  onToggleAnalysisFlip,
  onCompleteAnalysis,
}: WorkbenchHudProps) {
  const lang = settings.language ?? 'ms';
  const ui = getUiText(lang);
  const hud = ui.hud;
  const localizedTools = getLocalizedToolInfo(lang);
  const diffProfiles = getDifficultyProfiles(lang);
  const extra = EXTRA_HUD_LABELS[lang] ?? EXTRA_HUD_LABELS.ms;
  const ctxText = CONTEXT_LOST_TEXT[lang] ?? CONTEXT_LOST_TEXT.ms;
  const maintenanceSummary = countToolsNeedingMaintenance(toolMaintenance);
  const phoneSpec = phoneModelId ? getPhoneModelSpec(phoneModelId, deviceCase.id) : null;
  const displayDeviceTitle = phoneSpec
    ? `${phoneSpec.name} · ${phoneSpec.socChip}`
    : deviceCase.name;

  const totalNoteCount = notebook.faultyParts.length + notebook.repairSequence.length;
  const totalSteps = deviceCase.steps.length;
  const activeStep = deviceCase.steps[currentStepIndex] ?? null;
  const isCompleted = currentStepIndex >= totalSteps;
  const isReadyForPowerTest = activeStep?.actionKind === 'power_test';
  const isPhoneDevice = isSmartphoneDevice(deviceCase.id);

  const [phoneSimOpen, setPhoneSimOpen] = useState(false);
  const [phoneSimDismissedForTest, setPhoneSimDismissedForTest] = useState(false);

  useEffect(() => {
    if (powerTestProgress?.active && isPhoneDevice) {
      setPhoneSimDismissedForTest(false);
    }
  }, [powerTestProgress?.active, isPhoneDevice]);

  useEffect(() => {
    setPhoneSimOpen(false);
    setPhoneSimDismissedForTest(false);
  }, [deviceCase.id, phoneModelId, repairSessionId]);

  const showPhoneSimDuringTest = Boolean(
    isPhoneDevice && powerTestProgress?.active && !phoneSimDismissedForTest,
  );
  const showPhoneSimStandalone = Boolean(
    isPhoneDevice && !powerTestProgress?.active && phoneSimOpen,
  );

  const rawInspected = hoveredPart ?? selectedPart;
  const inspectedPart = rawInspected ? (deviceCase.parts[rawInspected.id] ?? rawInspected) : null;
  const localizedSelectedPart = selectedPart
    ? (deviceCase.parts[selectedPart.id] ?? selectedPart)
    : null;

  const stepSpareParts: SparePartCatalogItem[] = activeStep
    ? Array.from(
        new Set(
          activeStep.targetPartIds
            .map((tid) =>
              getRequiredSparePartForStep(deviceCase.id, activeStep.actionKind, tid),
            )
            .filter((id): id is SparePartId => Boolean(id)),
        ),
      ).map((id) => getLocalizedSparePart(SPARE_PART_MAP[id], lang))
    : [];
  const hasMissingStepPart = stepSpareParts.some(
    (p) => (inventory.stock[p.id]?.quantity ?? 0) === 0,
  );

  const toastClasses =
    toast?.tone === 'danger'
      ? 'border-red-500/60 bg-[#2a1215] text-red-100'
      : toast?.tone === 'warning'
        ? 'border-amber-500/60 bg-[#271d0f] text-amber-100'
        : toast?.tone === 'success'
          ? 'border-emerald-500/60 bg-[#0e261d] text-emerald-100'
          : 'border-sky-500/50 bg-[#101c2d] text-sky-100';

  const localizedShortageName = shortageNotice
    ? getLocalizedSparePart(SPARE_PART_MAP[shortageNotice.partId], lang)?.name ?? shortageNotice.partName
    : '';

  const liveCabinetStockQty = cabinetPrompt
    ? (inventory.stock[cabinetPrompt.sparePartId]?.quantity ?? cabinetPrompt.stockQty)
    : 0;

  const isPickupOrShortageToast = Boolean(
    toast &&
      toast.tone === 'warning' &&
      cabinetPrompt &&
      !cabinetPrompt.isStaged &&
      toast.message.includes(cabinetPrompt.partName),
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between h-full overflow-hidden">
      {/* WebGL Context Lost Banner */}
      {contextLost && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6">
          <div className="max-w-md rounded-xl border border-slate-700 bg-[#111824] p-5 text-center space-y-2.5">
            <h2 className="font-display text-lg font-bold text-amber-400">
              {ctxText.title}
            </h2>
            <p className="text-xs text-slate-300">{ctxText.body}</p>
          </div>
        </div>
      )}

      {/* TOP BAR + COMPACT ACTIVE STEP STRIP */}
      <div className="safe-px flex flex-col items-center gap-1 pt-1">
        <header className="pointer-events-auto flex w-full max-w-6xl items-center justify-between gap-1.5 rounded-xl border border-slate-800 bg-[#0e141f]/95 px-2 py-1 shadow-lg">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              onClick={onBackToMenu}
              className="flex items-center gap-1 rounded-lg bg-slate-800/90 px-1.5 @[640px]:px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 transition-colors shrink-0"
              title={hud.backLabel}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden @[760px]:inline">{hud.backLabel}</span>
            </button>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <div className="truncate font-display text-[11px] @[640px]:text-sm font-bold text-slate-100 max-w-[125px] @[720px]:max-w-none">
                {displayDeviceTitle}
              </div>
              <div className="font-mono-tabular text-[10px] @[640px]:text-[11px] text-slate-400 whitespace-nowrap shrink-0 flex items-center gap-1">
                <span>
                  {Math.min(currentStepIndex + 1, totalSteps)}/{totalSteps}
                </span>
                <span
                  className={
                    mistakeCount >= 3
                      ? 'text-red-400 font-bold'
                      : mistakeCount > 0
                        ? 'text-amber-400 font-semibold'
                        : 'text-slate-400'
                  }
                >
                  · {hud.mistakesShort} {mistakeCount}/{maxMistakes}
                </span>
                {settings.showFpsCounter && (
                  <span className="text-emerald-400">· {telemetry.fps}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
            <button
              onClick={onToggleNotes}
              className={`flex items-center gap-1 rounded-lg border px-1.5 @[960px]:px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                notesOpen
                  ? 'border-red-500/60 bg-red-500/20 text-red-100'
                  : 'border-slate-700 bg-slate-800/90 text-slate-200 hover:bg-slate-700'
              }`}
              title={`${hud.notesBtn} (N)`}
            >
              <NotebookPen className="h-3.5 w-3.5 text-red-400" />
              <span className="hidden @[1040px]:inline">
                {hud.notesBtn}
                {totalNoteCount > 0 ? ` (${totalNoteCount})` : ''}
              </span>
              {totalNoteCount > 0 && (
                <span className="@[1040px]:hidden font-mono-tabular text-[10px]">
                  {totalNoteCount}
                </span>
              )}
            </button>
            <button
              onClick={() => onOpenInventory(stepSpareParts[0]?.id)}
              className={`flex items-center gap-1 rounded-lg border px-1.5 @[960px]:px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                hasMissingStepPart
                  ? 'border-red-500/60 bg-red-500/15 text-red-200 hover:bg-red-500/25'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
              }`}
              title={`${hud.partsBtn} (I)`}
            >
              <Package className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <ZAmount amount={inventory.balance} iconClassName="h-3 w-3" />
            </button>
            <button
              onClick={() => onOpenMaintenance()}
              className={`flex items-center gap-1 rounded-lg border px-1.5 @[960px]:px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                maintenanceSummary.brokenCount > 0
                  ? 'border-red-500/65 bg-red-500/20 text-red-100 hover:bg-red-500/30'
                  : maintenanceSummary.lowCount > 0
                    ? 'border-amber-500/55 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-slate-700 bg-slate-800/90 text-slate-200 hover:bg-slate-700'
              }`}
              title={`${extra.maintenanceBtn} (M)`}
            >
              <Wrench
                className={`h-3.5 w-3.5 shrink-0 ${
                  maintenanceSummary.brokenCount > 0
                    ? 'text-red-400'
                    : maintenanceSummary.lowCount > 0
                      ? 'text-amber-400'
                      : 'text-orange-300'
                }`}
              />
              <span className="hidden @[1120px]:inline">{extra.maintenanceBtn}</span>
              {maintenanceSummary.totalIssues > 0 && (
                <span className="rounded bg-red-500 px-1 py-0.2 font-mono-tabular text-[10px] font-bold text-white">
                  {maintenanceSummary.totalIssues}
                </span>
              )}
            </button>
            <button
              onClick={onOpenJournal}
              className="flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-1.5 @[960px]:px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0"
              title={`${hud.journalBtn} (J)`}
            >
              <History className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="hidden @[1120px]:inline">
                {hud.journalBtn}
                {journalEntryCount > 0 ? ` (${journalEntryCount})` : ''}
              </span>
            </button>
            <button
              onClick={() => onRequestHint(activeHint ? 'detailed' : 'subtle')}
              className={`flex items-center gap-1 rounded-lg border px-1.5 @[960px]:px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeHint
                  ? 'border-teal-400/70 bg-teal-500/20 text-teal-100'
                  : 'border-teal-500/35 bg-teal-500/10 text-teal-200 hover:bg-teal-500/20'
              }`}
              title={`${hud.hintBtn} (P)`}
            >
              <Lightbulb className="h-3.5 w-3.5 text-teal-300 shrink-0" />
              <span className="hidden @[1040px]:inline">{hud.hintBtn}</span>
            </button>
            <button
              onClick={onOpenGuide}
              className="flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 px-1.5 @[960px]:px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden @[1120px]:inline">{hud.guideBtn}</span>
            </button>
            <button
              onClick={onOpenDifficulty}
              className={`flex items-center gap-1 rounded-lg border px-1.5 @[960px]:px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                difficulty === 'expert'
                  ? 'border-fuchsia-500/55 bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500/25'
                  : difficulty === 'hard'
                    ? 'border-red-500/50 bg-red-500/15 text-red-200 hover:bg-red-500/25'
                    : difficulty === 'easy'
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      : 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
              title={diffProfiles[difficulty].name}
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden @[1120px]:inline">
                {diffProfiles[difficulty].name.split(' ')[0]}
              </span>
              {career && (career.hardExpertStreak > 0 || career.streakBonusActive) && (
                <span
                  className={`rounded px-1 font-mono-tabular text-[9px] font-bold ${
                    career.streakBonusActive
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : 'bg-amber-500/25 text-amber-200'
                  }`}
                >
                  {career.streakBonusActive ? '+15%' : `${career.hardExpertStreak}/3`}
                </span>
              )}
            </button>
            <button
              onClick={onOpenSettings}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-1.5 @[960px]:px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <MonitorCog className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden @[1040px]:inline">{hud.settingsBtn}</span>
            </button>
          </div>
        </header>

        {/* Compact Active Step Guide Strip */}
        <div className="pointer-events-auto w-full max-w-4xl rounded-xl border border-slate-800 bg-[#0e141f]/94 px-2.5 py-1.5 shadow-md">
          {!analysisCompleted ? (
            <div className="flex flex-col @[640px]:flex-row @[640px]:items-center @[640px]:justify-between gap-1 @[640px]:gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] @[640px]:text-xs font-bold text-sky-300 whitespace-normal break-words leading-snug">
                  <span>
                    {lang === 'en'
                      ? 'Phase 1 · Workbench Fault Analysis (Locked Before Disassembly)'
                      : lang === 'id'
                        ? 'Tahap 1 · Analisis Kerusakan di Meja Kerja (Kunci Bongkar Aktif)'
                        : 'Fasa 1 · Analisis Kerosakan di Meja Kerja (Kunci Bongkar Aktif)'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-200 leading-snug whitespace-normal break-words mt-0.5">
                  {lang === 'en'
                    ? 'Inspect all 3 zones on the 3D device (or probe/thermal scan) before unlocking disassembly.'
                    : lang === 'id'
                      ? 'Periksa semua 3 area pada perangkat 3D (atau cek DMM/termal) sebelum membuka bongkaran.'
                      : 'Semak semua 3 zon pada peranti 3D (atau imbas DMM/termal) sebelum membuka kunci bongkar.'}
                </p>
              </div>
              <div className="hidden @[960px]:block max-w-sm text-[11px] text-amber-300 shrink-0 font-semibold whitespace-normal break-words leading-snug">
                {deviceCase.realLifeSymptom}
              </div>
            </div>
          ) : isCompleted ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold min-w-0 whitespace-normal break-words leading-snug">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{hud.stepCompletedBadge} · {hud.readyPowerTest}</span>
              </div>
              <button
                onClick={onRestartDevice}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 shrink-0"
              >
                {extra.replayBtn}
              </button>
            </div>
          ) : activeStep ? (
            <div className="flex flex-col @[640px]:flex-row @[640px]:items-center @[640px]:justify-between gap-1 @[640px]:gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] @[640px]:text-xs font-bold text-amber-300 whitespace-normal break-words leading-snug">
                  <span>
                    {hud.stepPrefix} {currentStepIndex + 1}: {activeStep.title}
                  </span>
                  <span className="text-sky-300 font-medium">
                    · {localizedTools.find((t) => t.id === activeStep.requiredTool)?.shortName}
                    {activeStep.requiredMultimeterMode &&
                      ` (${hud.multimeterModes[activeStep.requiredMultimeterMode].short})`}
                    {(difficulty === 'hard' || difficulty === 'expert') &&
                    activeStep.actionKind === 'measure_multimeter'
                      ? ` · ${extra.multiCheckTag}`
                      : ''}
                  </span>
                </div>
                <p className="text-[11px] text-slate-200 leading-snug whitespace-normal break-words mt-0.5">
                  {activeStep.instruction}
                </p>
                {subTargetProgress && subTargetProgress.remainingIds.length > 0 && (
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-amber-200 leading-snug">
                    <span className="rounded bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 font-mono-tabular text-amber-300">
                      {subTargetProgress.doneIds.length}/{subTargetProgress.totalCount}
                    </span>
                    <span className="whitespace-normal break-words">
                      {ui.engine.subTargetRemaining(
                        subTargetProgress.doneIds.length,
                        subTargetProgress.totalCount,
                        subTargetProgress.remainingIds
                          .map((id) => deviceCase.parts[id]?.name ?? id)
                          .join(', '),
                      )}
                    </span>
                  </div>
                )}
              </div>
              {stepSpareParts.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {stepSpareParts.map((sp) => {
                    const qty = inventory.stock[sp.id]?.quantity ?? 0;
                    const out = qty === 0;
                    return (
                      <button
                        key={sp.id}
                        onClick={() => onOpenInventory(sp.id)}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] @[640px]:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          out
                            ? 'border-red-500/60 bg-red-500/15 text-red-200 hover:bg-red-500/25'
                            : 'border-slate-700 bg-[#141d2d] text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <Package className="h-3 w-3 text-amber-400 shrink-0" />
                        <span className="truncate max-w-[160px]">{sp.name.split(' (')[0]}</span>
                        <span
                          className={`font-mono-tabular ${
                            out ? 'text-red-300 font-bold' : 'text-emerald-300'
                          }`}
                        >
                          {out ? extra.stockEmpty : `${extra.stockPrefix} ${qty}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="hidden @[960px]:block max-w-sm text-[11px] text-slate-400 shrink-0 whitespace-normal break-words leading-snug">
                  {extra.tipPrefix} {activeStep.realLifeTip}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* 3D Component Cabinet Pickup Prompt */}
        {analysisCompleted && cabinetPrompt && !isCompleted && (
          <div
            onClick={() => {
              if (cabinetPrompt.isStaged) return;
              if (liveCabinetStockQty > 0) {
                onPickupCabinetPart();
              } else {
                onOpenInventory(cabinetPrompt.sparePartId);
              }
            }}
            role={!cabinetPrompt.isStaged ? 'button' : undefined}
            tabIndex={!cabinetPrompt.isStaged ? 0 : undefined}
            onKeyDown={(e) => {
              if (cabinetPrompt.isStaged) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (liveCabinetStockQty > 0) {
                  onPickupCabinetPart();
                } else {
                  onOpenInventory(cabinetPrompt.sparePartId);
                }
              }
            }}
            className={`pointer-events-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] @[640px]:text-xs shadow-lg transition ${
              cabinetPrompt.isStaged
                ? 'border-emerald-500/50 bg-[#0d221c] text-emerald-100'
                : liveCabinetStockQty === 0
                  ? 'border-red-500/55 bg-[#241115] text-red-100 cursor-pointer hover:brightness-110'
                  : 'border-amber-500/55 bg-[#20190d] text-amber-100 cursor-pointer hover:brightness-110'
            }`}
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Package
                className={`h-4 w-4 shrink-0 mt-0.5 ${
                  cabinetPrompt.isStaged
                    ? 'text-emerald-400'
                    : liveCabinetStockQty === 0
                      ? 'text-red-400'
                      : 'text-amber-400'
                }`}
              />
              <div className="min-w-0 whitespace-normal break-words leading-snug">
                <span className="font-bold">
                  {cabinetPrompt.isStaged ? hud.cabinetStagedTitle : hud.cabinetNeedPickupTitle}:
                </span>{' '}
                <span className="text-slate-100 font-medium">{cabinetPrompt.partName}</span>
                <span className="text-slate-300">
                  {' '}
                  ·{' '}
                  {cabinetPrompt.isStaged
                    ? hud.cabinetReadyInstallHint
                    : liveCabinetStockQty === 0
                      ? extra.tapToShopHint
                      : extra.tapToPickHint(cabinetPrompt.drawerLabel)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!cabinetPrompt.isStaged && liveCabinetStockQty === 0 ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenInventory(cabinetPrompt.sparePartId);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-0.5 text-[10px] @[640px]:text-[11px] font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                >
                  <ShoppingBag className="h-3 w-3" />
                  <span>{extra.goToShop}</span>
                </button>
              ) : !cabinetPrompt.isStaged ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPickupCabinetPart();
                    }}
                    className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-0.5 text-[10px] @[640px]:text-[11px] font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                  >
                    <Package className="h-3 w-3" />
                    <span>{extra.pickToBench}</span>
                  </button>
                  <span className="rounded-md border border-slate-700/80 bg-[#0d1522] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-slate-200 whitespace-nowrap">
                    {cabinetPrompt.drawerLabel} · {extra.stockPrefix} {liveCabinetStockQty}
                  </span>
                </>
              ) : (
                <span className="rounded-md border border-slate-700/80 bg-[#0d1522] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-slate-200 whitespace-nowrap">
                  {cabinetPrompt.drawerLabel} · {extra.stockPrefix} {liveCabinetStockQty}
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCabinet();
                }}
                className="rounded-lg border border-slate-600/80 bg-slate-800/90 px-2 py-0.5 text-[10px] font-semibold text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                {cabinetOpen
                  ? lang === 'en'
                    ? 'Close Cabinet'
                    : 'Tutup Almari'
                  : lang === 'en'
                    ? 'Open Cabinet'
                    : 'Buka Almari'}
              </button>
            </div>
          </div>
        )}

        {/* Live 3D Repair & Diagnostic Sequence Progress Banner */}
        {actionProgress && (
          <div className="pointer-events-auto w-full max-w-md rounded-xl border border-sky-500/55 bg-[#0c1624] px-3.5 py-2 shadow-xl space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-sky-300">
              <span>{hud.processLiveBadge}</span>
              <span className="font-mono-tabular text-amber-300">
                {Math.round(Math.min(1, Math.max(0, actionProgress.progress)) * 100)}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-100 whitespace-normal break-words">{actionProgress.phaseLabel}</span>
              <span className="text-[11px] text-slate-300 truncate shrink-0 max-w-[45%]">
                {actionProgress.partName}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-amber-400 transition-[width] duration-75"
                style={{ width: `${Math.round(Math.min(1, Math.max(0, actionProgress.progress)) * 100)}%` }}
              />
            </div>
            <div className="text-[10px] text-slate-400 whitespace-normal break-words leading-snug">{actionProgress.detailLabel}</div>
          </div>
        )}

        {/* Interactive Motion-Based Cleaning Scrub / Pad Scrape Banner */}
        {scrubState?.active && !actionProgress && (
          <div className="pointer-events-auto w-full max-w-md rounded-xl border border-cyan-500/55 bg-[#0b1926] px-3.5 py-2 shadow-xl space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              <span>
                {scrubState.mode === 'scrape'
                  ? hud.scrapePanel.title
                  : lang === 'en'
                    ? 'Drag Back & Forth to Scrub Clean'
                    : lang === 'id'
                      ? 'Geser Bolak-Balik untuk Membersihkan'
                      : 'Seret Ulang-Alik untuk Bersihkan'}
              </span>
              <span className="font-mono-tabular text-amber-300">
                {Math.round(Math.min(1, Math.max(0, scrubState.progress)) * 100)}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-100 truncate">{scrubState.partName}</span>
              <span className="text-[10px] font-semibold text-cyan-200 shrink-0">
                {scrubState.mode === 'scrape'
                  ? scrubState.isMoving
                    ? hud.scrapePanel.movingHint
                    : hud.scrapePanel.idleHint
                  : scrubState.isMoving
                    ? lang === 'en'
                      ? 'Scrubbing...'
                      : lang === 'id'
                        ? 'Menggosok...'
                        : 'Memberus...'
                    : lang === 'en'
                      ? 'Hold & Move Brush'
                      : lang === 'id'
                        ? 'Tahan & Gerakkan Kuas'
                        : 'Tekan & Gerak Berus'}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-cyan-400 transition-[width] duration-75"
                style={{ width: `${Math.round(Math.min(1, Math.max(0, scrubState.progress)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Spare Part Shortage Action Banner */}
        {shortageNotice && (
          <div
            onClick={() => onOpenInventory(shortageNotice.partId)}
            className="pointer-events-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/50 bg-[#221116]/96 px-3 py-2 text-xs shadow-lg cursor-pointer hover:brightness-110 transition"
            role="alert"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
              <div className="min-w-0">
                <span className="font-bold text-red-200">{extra.stockOutPrefix} </span>
                <span className="text-slate-100">{localizedShortageName}</span>
                <span className="text-slate-400"> · {extra.stockOutDesc}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {inventory.balance >= shortageNotice.unitPrice && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickBuySparePart(shortageNotice.partId);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                >
                  <ShoppingBag className="h-3 w-3" />
                  {ui.sparePartsModal.buyOne} ({formatRupiah(shortageNotice.unitPrice)})
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenInventory(shortageNotice.partId);
                }}
                className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                {extra.openShop}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismissShortageNotice();
                }}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Subtle Contextual Hint Strip */}
        {activeHint && (
          <div
            className="pointer-events-auto flex w-full max-w-3xl items-start justify-between gap-2.5 rounded-xl border border-teal-500/45 bg-[#0c1b20]/95 px-3 py-2 text-xs shadow-lg"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-start gap-2 min-w-0">
              <Lightbulb className="h-4 w-4 text-teal-300 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-teal-300">
                  <span>
                    {activeHint.level === 'detailed'
                      ? hud.hintDetailLabel
                      : hud.hintSubtleLabel}
                  </span>
                  {activeHint.focusCategory && (
                    <span className="text-slate-400 font-medium normal-case tracking-normal">
                      · {extra.areaPrefix}{' '}
                      {getLocalizedPartCategory(activeHint.focusCategory, lang)}
                    </span>
                  )}
                </div>
                <p className="text-[11px] @[640px]:text-xs text-slate-100 leading-snug">
                  {activeHint.suggestion}
                </p>
                {activeHint.detailNote && (
                  <p className="text-[10px] @[640px]:text-[11px] text-teal-200/80 leading-snug">
                    {activeHint.detailNote}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {activeHint.level === 'subtle' && (
                <button
                  onClick={() => onRequestHint('detailed')}
                  className="rounded-md border border-teal-500/40 bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-200 hover:bg-teal-500/25 transition-colors whitespace-nowrap"
                >
                  {extra.clarifyHint}
                </button>
              )}
              <button
                onClick={onDismissHint}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Slide-In Feedback Toast (Task Completion & Parts Delivery) */}
        <AnimatePresence mode="wait">
          {toast && !suppressToast && (
            <motion.div
              key={toast.id ?? toast.message}
              initial={{ opacity: 0, x: 48, y: -6, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 48, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              onClick={() => {
                if (!isPickupOrShortageToast || !cabinetPrompt) return;
                if (liveCabinetStockQty > 0) {
                  onPickupCabinetPart();
                } else {
                  onOpenInventory(cabinetPrompt.sparePartId);
                }
              }}
              className={`pointer-events-auto flex items-center gap-2 max-w-xl rounded-lg border px-3 py-1.5 text-[11px] @[640px]:text-xs font-medium shadow-lg ${toastClasses} ${
                isPickupOrShortageToast ? 'cursor-pointer hover:brightness-110 transition' : ''
              }`}
            >
              {toast.category === 'delivery' ? (
                <Truck className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              ) : toast.category === 'task' || toast.tone === 'success' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              ) : null}
              <span>{toast.message}</span>
              {isPickupOrShortageToast && (
                <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950 whitespace-nowrap shrink-0">
                  {liveCabinetStockQty > 0 ? extra.toastActionPick : extra.toastActionShop}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* MIDDLE LEFT/RIGHT CORNERS ONLY */}
      <div className="safe-px flex items-end justify-between gap-2 py-0.5 min-h-0 flex-1 overflow-hidden">
        <div className="phone-widget-scroll no-scrollbar flex flex-col items-start gap-1.5">
          <BatteryHealthWidget powerState={powerState} language={lang} />
          <div className="hidden @[1024px]:block">
            {inspectedPart && (
              <div className="pointer-events-auto w-60 rounded-xl border border-slate-800 bg-[#0e141f]/95 p-2.5 shadow-xl text-xs space-y-1">
                <div className="text-[10px] font-medium text-amber-400">
                  {getLocalizedPartCategory(inspectedPart.category, lang)}
                </div>
                <div className="font-display text-xs font-bold text-slate-100 leading-tight">
                  {inspectedPart.name}
                </div>
                <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                  {inspectedPart.functionDesc}
                </p>
                <div className="border-t border-slate-800 pt-1 text-[10px] text-sky-300/90 leading-snug line-clamp-2">
                  {extra.realCheckPrefix} {inspectedPart.realLifeCheck}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Interactive 3D Power-On Test, Digital Multimeter, Thermal Camera IR, Hot Air 858D, or Live Soldering Pin Thermal Panel */}
        <div
          className={`phone-widget-scroll no-scrollbar ml-auto flex flex-col items-end gap-1.5 transition-transform ${
            notesOpen ? '@[768px]:mr-[388px]' : ''
          }`}
        >
          {!analysisCompleted && (
            <WorkbenchAnalysisPanel
              deviceId={deviceCase.id}
              phoneModelId={phoneModelId}
              phoneFault={phoneFault}
              deviceSymptom={deviceCase.realLifeSymptom}
              language={lang}
              soundEnabled={settings.soundEnabled}
              isFlipped={analysisFlipped}
              activeCustomerOrder={activeCustomerOrder}
              onFocusPoint={onFocusAnalysisPoint}
              onToggleFlip={onToggleAnalysisFlip}
              onResetCamera={() => onCameraPreset('overview')}
              onCompleteAnalysis={onCompleteAnalysis}
            />
          )}
          {powerTestProgress?.active ? (
            <div className="flex items-end gap-2">
              {showPhoneSimDuringTest && (
                <PhonePowerSimWidget
                  key={`test-${repairSessionId}-${phoneModelId ?? deviceCase.id}`}
                  deviceId={deviceCase.id}
                  phoneModelId={phoneModelId}
                  language={lang}
                  powerTestProgress={powerTestProgress}
                  devicePoweredOn={isCompleted}
                  onTriggerPowerOn={onAdvancePowerTest}
                  onPowerButtonClick={onPhonePowerButtonPress}
                  onScreenAwakeChange={onPhoneScreenAwakeChange}
                  onClose={() => setPhoneSimDismissedForTest(true)}
                />
              )}
              <PowerTestOverlay
                state={powerTestProgress}
                deviceId={deviceCase.id}
                phoneFault={phoneFault}
                language={lang}
                onAdvanceStep={() => onAdvancePowerTest?.()}
                onConfirmPass={() => onConfirmPowerTest?.()}
              />
            </div>
          ) : (
            <>
              {showPhoneSimStandalone && (
                <PhonePowerSimWidget
                  key={`standalone-${repairSessionId}-${phoneModelId ?? deviceCase.id}`}
                  deviceId={deviceCase.id}
                  phoneModelId={phoneModelId}
                  language={lang}
                  powerTestProgress={null}
                  devicePoweredOn={isCompleted}
                  onPowerButtonClick={onPhonePowerButtonPress}
                  onScreenAwakeChange={onPhoneScreenAwakeChange}
                  onClose={() => setPhoneSimOpen(false)}
                />
              )}
              {currentTool === 'multimeter' && (
                <MultimeterWidget
                  mode={multimeterMode}
                  probe={multimeterProbe}
                  requiredModeHint={
                    diffProfiles[difficulty].showTargetHighlights &&
                    analysisCompleted &&
                    activeStep?.actionKind === 'measure_multimeter'
                      ? (activeStep.requiredMultimeterMode ?? null)
                      : null
                  }
                  batteryLevel={toolMaintenance.tools.multimeter?.level ?? 100}
                  onModeChange={onMultimeterModeChange}
                  onOpenMaintenance={() => onOpenMaintenance('multimeter')}
                  language={lang}
                />
              )}
              {currentTool === 'thermal_cam' && (
                <ThermalCameraWidget
                  probe={thermalProbe}
                  onPaletteChange={onThermalPaletteChange}
                  language={lang}
                />
              )}
              {currentTool === 'hot_air' && (
                <HotAirWidget
                  settings={hotAirSettings}
                  maintenance={toolMaintenance.tools.hot_air}
                  onChange={onHotAirSettingsChange}
                  onOpenMaintenance={() => onOpenMaintenance('hot_air')}
                  language={lang}
                />
              )}
              {jumperWireState?.active &&
                currentTool !== 'multimeter' &&
                currentTool !== 'thermal_cam' &&
                currentTool !== 'cutter' && (
                  <JumperWireWidget
                    state={jumperWireState}
                    language={lang}
                    onSelectGauge={(g) => onSelectJumperGauge?.(g)}
                    onFocusPads={onFocusJumperPads}
                  />
                )}
              {solderThermalState?.active &&
                currentTool !== 'multimeter' &&
                currentTool !== 'thermal_cam' &&
                currentTool !== 'cutter' && (
                  <SolderThermalWidget
                    state={solderThermalState}
                    currentTool={currentTool}
                    onSelectTool={onSelectTool}
                    onFocusPin={onFocusSolderPin}
                    language={lang}
                  />
                )}
              {leadTrimState?.active &&
                currentTool !== 'multimeter' &&
                currentTool !== 'thermal_cam' &&
                currentTool !== 'hot_air' && (
                  <LeadCutterWidget
                    state={leadTrimState}
                    currentTool={currentTool}
                    onTrimLengthChange={(mm) => onTrimLengthChange?.(mm)}
                    onFocusPin={onFocusTrimPin}
                    onSelectCutterTool={() => onSelectTool('cutter')}
                    language={lang}
                  />
                )}
            </>
          )}
        </div>
      </div>

      {/* COLLAPSIBLE BOTTOM WORKBENCH DOCK */}
      <div className="safe-px safe-pb flex flex-col items-center">
        <button
          onClick={onToggleDock}
          className="pointer-events-auto mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700/80 bg-[#0e141f]/95 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300 hover:text-white transition-colors"
          title="Shortcut (H)"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3 w-3" />
              {hud.hudShowBtn} (H)
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" />
              {hud.hudHideBtn} (H)
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-[1140px] rounded-xl border border-slate-700/80 bg-[#0e141f]/96 p-1.5 @[640px]:p-2 shadow-2xl space-y-1">
            {/* Row 1: All 10 Workbench Tools */}
            <div className="grid grid-cols-5 @[640px]:grid-cols-10 gap-1 @[640px]:gap-1.5">
              {localizedTools.map((tool) => {
                const Icon = TOOL_ICONS[tool.id];
                const active = currentTool === tool.id;
                const isDesolderMolten = Boolean(
                  solderThermalState?.active &&
                  solderThermalState.phase === 'desolder' &&
                  solderThermalState.activePinTempC >= 183,
                );
                const isSuggested =
                  analysisCompleted &&
                  (isDesolderMolten ? tool.id === 'sucker' : activeStep?.requiredTool === tool.id);
                const isAnalysisAllowedTool =
                  tool.id === 'inspect' ||
                  tool.id === 'multimeter' ||
                  tool.id === 'thermal_cam' ||
                  tool.id === 'safety';
                const lockedBeforeAnalysis = !analysisCompleted && !isAnalysisAllowedTool;
                const maint = toolMaintenance.tools[tool.id];
                const isBroken = maint?.condition === 'broken';
                const isLow = maint?.condition === 'low';
                return (
                  <button
                    key={tool.id}
                    onClick={() => onSelectTool(tool.id)}
                    disabled={Boolean(actionProgress)}
                    title={`${tool.name} (${tool.key}) — ${Math.round(maint?.level ?? 100)}% — ${tool.desc}`}
                    className={`relative flex items-center justify-center @[640px]:justify-start gap-1 rounded-lg border px-1.5 @[640px]:px-2 py-1 @[640px]:py-1.5 text-left transition-colors disabled:opacity-65 disabled:cursor-not-allowed ${
                      lockedBeforeAnalysis
                        ? 'border-slate-800/70 bg-[#101520]/80 text-slate-500 opacity-65'
                        : isBroken
                          ? 'border-red-500/75 bg-red-950/35 text-red-200 hover:bg-red-950/50'
                          : active
                            ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                            : isSuggested
                              ? 'border-sky-500/60 bg-sky-500/10 text-sky-100 hover:bg-sky-500/20'
                              : 'border-slate-800 bg-[#141c2b] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 @[640px]:h-4 @[640px]:w-4 shrink-0" />
                    <div className="min-w-0 hidden @[520px]:block">
                      <div className="truncate text-[10px] @[640px]:text-[11px] font-semibold leading-tight">
                        {tool.shortName}
                      </div>
                      <div className="hidden @[860px]:block font-mono-tabular text-[9px] text-slate-400">
                        [{tool.key}] · {Math.round(maint?.level ?? 100)}%
                      </div>
                    </div>
                    {lockedBeforeAnalysis ? (
                      <span className="absolute top-1 right-1 rounded bg-slate-800/90 p-0.5 text-slate-400">
                        <Lock className="h-2.5 w-2.5" />
                      </span>
                    ) : (
                      (isBroken || isLow) && (
                        <span
                          className={`absolute top-1 right-1 rounded px-1 font-mono-tabular text-[8px] font-bold leading-tight ${
                            isBroken ? 'bg-red-500 text-white' : 'bg-amber-400 text-slate-950'
                          }`}
                        >
                          {isBroken ? '!' : `${Math.round(maint.level)}%`}
                        </span>
                      )
                    )}
                  </button>
                );
              })}
            </div>

            {/* Row 2: Exploded View Slider + Camera Presets + Power Test CTA */}
            <div className="flex items-center justify-between gap-1.5 border-t border-slate-800 pt-1 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1.5 shrink-0 min-w-[118px] @[720px]:min-w-[155px]">
                <Layers className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="text-[10px] @[640px]:text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  {hud.xrayBtn}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  disabled={!analysisCompleted}
                  value={Math.round(explodedAmount * 100)}
                  onChange={(e) => onExplodedChange(Number(e.target.value) / 100)}
                  className="bench-slider w-14 @[640px]:w-24 disabled:opacity-45 disabled:cursor-not-allowed"
                  aria-label={hud.xrayBtn}
                />
                <span className="font-mono-tabular text-[10px] text-slate-400 w-7 text-right">
                  {Math.round(explodedAmount * 100)}%
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={onToggleCabinet}
                  className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 @[640px]:py-1 text-[10px] @[640px]:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    cabinetOpen
                      ? 'border-sky-500/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                      : 'border-slate-800 bg-[#141c2b] text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Package className="h-3 w-3 shrink-0" />
                  <span>
                    {cabinetOpen
                      ? lang === 'en'
                        ? 'Close Cabinet'
                        : 'Tutup Almari'
                      : lang === 'en'
                        ? 'Open Cabinet'
                        : 'Buka Almari'}
                  </span>
                </button>

                <button
                  onClick={onToggleServiceTools}
                  className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 @[640px]:py-1 text-[10px] @[640px]:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    settings.showServiceTools
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      : 'border-slate-800 bg-[#141c2b] text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                  title={
                    settings.showServiceTools ? hud.toolsToggleShow : hud.toolsToggleHide
                  }
                >
                  <Wrench className="h-3 w-3 shrink-0" />
                  <span>
                    {settings.showServiceTools ? hud.toolsToggleShow : hud.toolsToggleHide}
                  </span>
                </button>

                {pcbState?.supported && analysisCompleted && (
                  <>
                    <button
                      onClick={() => onTogglePcbOpen?.()}
                      className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 @[640px]:py-1 text-[10px] @[640px]:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        (pcbState.needsFlipForCurrentStep && !pcbState.opened) ||
                        (pcbState.needsSeatForCurrentStep && pcbState.opened && !pcbState.flipped)
                          ? 'border-amber-400 bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/70 animate-pulse'
                          : pcbState.opened
                            ? 'border-sky-500/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                            : 'border-slate-800 bg-[#141c2b] text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Layers className="h-3 w-3 shrink-0" />
                      <span>{pcbState.opened ? hud.pcbCloseBtn : hud.pcbOpenBtn}</span>
                    </button>
                    <button
                      onClick={() => onTogglePcbFlip?.()}
                      className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 @[640px]:py-1 text-[10px] @[640px]:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        (pcbState.needsFlipForCurrentStep && pcbState.opened && !pcbState.flipped) ||
                        (pcbState.needsSeatForCurrentStep && pcbState.flipped)
                          ? 'border-amber-400 bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/70 animate-pulse'
                          : pcbState.flipped
                            ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                            : 'border-slate-800 bg-[#141c2b] text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <FlipVertical2 className="h-3 w-3 shrink-0" />
                      <span>{pcbState.flipped ? hud.pcbUnflipBtn : hud.pcbFlipBtn}</span>
                    </button>
                  </>
                )}

                {(['overview', 'top', 'macro'] as const).map((camId) => (
                  <button
                    key={camId}
                    onClick={() => onCameraPreset(camId)}
                    className="rounded-lg border border-slate-800 bg-[#141c2b] px-2 py-0.5 @[640px]:py-1 text-[10px] @[640px]:text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    {hud.cameraPresets[camId]}
                  </button>
                ))}

                {isPhoneDevice && (isCompleted || isReadyForPowerTest) && !powerTestProgress?.active && (
                  <button
                    onClick={() => setPhoneSimOpen((v) => !v)}
                    className={`flex items-center gap-1 rounded-lg border px-2 @[640px]:px-2.5 py-0.5 @[640px]:py-1 text-[10px] @[640px]:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      phoneSimOpen
                        ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                        : 'border-slate-700 bg-[#141c2b] text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                    <span>
                      {lang === 'en'
                        ? 'Phone Power Sim'
                        : lang === 'id'
                          ? 'Simulasi Tombol HP'
                          : 'Simulasi Butang Telefon'}
                    </span>
                  </button>
                )}

                <button
                  onClick={onRunPowerTest}
                  className={`flex items-center gap-1 rounded-lg px-2.5 @[640px]:px-3 py-0.5 @[640px]:py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    isReadyForPowerTest
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {hud.powerTestBtn}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* POWER TEST COMPLETION REPORT MODAL */}
      {powerTestOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) onClosePowerTest();
          }}
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2.5 @[640px]:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-scroll w-full max-w-lg max-h-full overflow-y-auto rounded-xl border border-emerald-500/40 bg-[#111824] p-4 @[640px]:p-5 shadow-2xl space-y-3 text-slate-100">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-emerald-400">
                  {hud.powerResultModal.badge}
                </div>
                <h2 className="font-display text-lg font-bold">
                  {deviceCase.powerTestResult.title}
                </h2>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {deviceCase.powerTestResult.summary}
            </p>

            <div className="rounded-lg border border-slate-800 bg-[#0b1018] divide-y divide-slate-800">
              {deviceCase.powerTestResult.metrics.map((m) => (
                <div
                  key={m.label}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                >
                  <span className="text-slate-300 font-medium">{m.label}</span>
                  <div className="font-mono-tabular text-right">
                    <span className="text-red-400 line-through mr-2">{m.before}</span>
                    <span className="text-emerald-300 font-bold">{m.after}</span>
                  </div>
                </div>
              ))}
            </div>

            {lastPayout && (
              <div className="rounded-lg border border-amber-500/35 bg-[#161a14] px-3.5 py-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-200">
                    {hud.powerResultModal.payoutTitle}
                  </span>
                  <ZAmount
                    amount={lastPayout.totalEarned}
                    showPlus
                    className="font-bold text-emerald-300"
                    iconClassName="h-3.5 w-3.5"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono-tabular">
                  <span>
                    {hud.powerResultModal.baseService} {formatRupiah(lastPayout.basePay)}
                    {lastPayout.streakBonus && lastPayout.streakBonus > 0
                      ? ` · +15% Streak +${formatRupiah(lastPayout.streakBonus)}`
                      : ''}
                    {lastPayout.dailyLoginBonus && lastPayout.dailyLoginBonus > 0
                      ? ` · Daily ${lastPayout.dailyLoginStreak ?? 1}d +${formatRupiah(lastPayout.dailyLoginBonus)}`
                      : ''}
                    {lastPayout.safetyBonus > 0
                      ? ` · ${hud.powerResultModal.zeroMistakeBonus} +${formatRupiah(lastPayout.safetyBonus)}`
                      : ''}
                  </span>
                  <span>
                    {hud.powerResultModal.newBalance}: {formatRupiah(lastPayout.newBalance)}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {isPhoneDevice && (
                <button
                  onClick={() => {
                    onClosePowerTest();
                    setPhoneSimOpen(true);
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  {lang === 'en'
                    ? 'Test Phone Power Button'
                    : lang === 'id'
                      ? 'Simulasi Tombol HP'
                      : 'Simulasi Butang Telefon'}
                </button>
              )}
              <button
                onClick={() => {
                  onClosePowerTest();
                  onOpenJournal();
                }}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                <History className="h-3.5 w-3.5" />
                {hud.journalBtn}
              </button>
              <button
                onClick={onClosePowerTest}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                {hud.powerResultModal.replayBtn}
              </button>
              <button
                onClick={onBackToMenu}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                {activeCustomerOrder
                  ? lang === 'en'
                    ? 'Hand Over to Customer & Collect Payment'
                    : lang === 'id'
                      ? 'Serahkan ke Pelanggan & Terima Bayaran'
                      : 'Serahkan ke Pelanggan & Kutip Bayaran'
                  : hud.powerResultModal.menuBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REPAIR FAILED MODAL */}
      {repairFailed && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 @[640px]:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-scroll w-full max-w-md max-h-full overflow-y-auto rounded-xl border border-red-500/60 bg-[#140e12] p-4 @[640px]:p-5 shadow-2xl space-y-3 text-slate-100">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/20 text-red-400 shrink-0">
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-red-400">
                  {extra.failBadge} ({mistakeCount}/{maxMistakes})
                </div>
                <h2 className="font-display text-base @[640px]:text-lg font-bold text-white">
                  {hud.failureOverlay.title}
                </h2>
              </div>
            </div>

            {failureReason && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-950/40 p-2.5 text-xs text-red-200 leading-relaxed">
                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                <span>{failureReason}</span>
              </div>
            )}

            <p className="text-xs text-slate-300 leading-relaxed">
              {hud.failureOverlay.body}
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                onClick={onOpenJournal}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors"
              >
                <History className="h-3.5 w-3.5" />
                {hud.journalBtn}
              </button>
              <button
                onClick={onBackToMenu}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {hud.failureOverlay.backMenuBtn}
              </button>
              <button
                onClick={onRestartDevice}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {hud.failureOverlay.restartBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DIGITAL TECHNICIAN NOTEBOOK DRAWER */}
      <TechnicianNotesPanel
        open={notesOpen}
        deviceCase={deviceCase}
        notebook={notebook}
        selectedPart={localizedSelectedPart}
        multimeterProbe={multimeterProbe}
        onUpdateNotebook={onUpdateNotebook}
        onClose={onToggleNotes}
        language={lang}
      />
    </div>
  );
}
