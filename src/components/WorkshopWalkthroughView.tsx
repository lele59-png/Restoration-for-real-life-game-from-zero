import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Globe,
  Grid,
  History,
  Maximize2,
  Minimize2,
  MonitorCog,
  Package,
  ShieldAlert,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { getUiText, LANGUAGE_OPTIONS } from '../i18n/translations';
import { getLocalizedDeviceCase } from '../i18n/deviceLocalization';
import {
  WorkshopInteractTarget,
  WorkshopWalkthroughEngine,
} from '../engine/WorkshopWalkthroughEngine';
import {
  AppLanguage,
  CustomerOrder,
  DeviceId,
  PerformanceTelemetry,
  RepairDifficulty,
  RepairSettings,
  SparePartsInventoryState,
} from '../types/repair';
import { ZAmount } from './ZCurrency';

interface WorkshopWalkthroughViewProps {
  settings: RepairSettings;
  difficulty: RepairDifficulty;
  inventory: SparePartsInventoryState;
  customerQueue: CustomerOrder[];
  activeCustomerOrder: CustomerOrder | null;
  journalCount: number;
  isFullscreen: boolean;
  onChangeLanguage: (lang: AppLanguage) => void;
  onOpenManualCatalog: () => void;
  onEnterWorkbench: () => void;
  onOpenCustomerCounter: (order: CustomerOrder) => void;
  onOpenDifficulty: () => void;
  onOpenJournal: (deviceId?: DeviceId) => void;
  onOpenInventory: () => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onEnterFullscreenLandscape: () => void;
  onTelemetry: (t: PerformanceTelemetry) => void;
}

const WALK_TEXT: Record<
  AppLanguage,
  {
    manualCatalogBtn: string;
    waitingNone: string;
    waitingCount: (n: number) => string;
    serveNextBtn: string;
    activeJobTag: string;
    interactBench: string;
    interactBenchSub: string;
    interactCabinet: string;
    interactCustomer: (name: string) => string;
    interactCounterEmpty: string;
    controlsHint: string;
    fpsShort: string;
  }
> = {
  ms: {
    manualCatalogBtn: 'Pilih Manual',
    waitingNone: 'Tiada pelanggan',
    waitingCount: (n) => `${n} Pelanggan`,
    serveNextBtn: 'Layan Pelanggan',
    activeJobTag: 'Tugas Aktif:',
    interactBench: 'Guna Meja Kerja (3D)',
    interactBenchSub: 'Mulakan / sambung baik pulih di meja servis',
    interactCabinet: 'Buka Rak Alat Ganti',
    interactCustomer: (name) => `Layan ${name}`,
    interactCounterEmpty: 'Kaunter Servis (Tunggu Pelanggan)',
    controlsHint: 'Seret skrin untuk lihat · WASD / Anak panah untuk jalan · E untuk interaksi',
    fpsShort: 'FPS',
  },
  id: {
    manualCatalogBtn: 'Pilih Manual',
    waitingNone: 'Belum ada pelanggan',
    waitingCount: (n) => `${n} Pelanggan`,
    serveNextBtn: 'Layani Pelanggan',
    activeJobTag: 'Servis Aktif:',
    interactBench: 'Buka Meja Kerja (3D)',
    interactBenchSub: 'Mulai / lanjutkan perbaikan di meja servis',
    interactCabinet: 'Buka Rak Sparepart',
    interactCustomer: (name) => `Layani ${name}`,
    interactCounterEmpty: 'Konter Servis (Menunggu Pelanggan)',
    controlsHint: 'Geser layar untuk melihat · WASD / Panah untuk jalan · E untuk interaksi',
    fpsShort: 'FPS',
  },
  en: {
    manualCatalogBtn: 'Manual Catalog',
    waitingNone: 'No customers yet',
    waitingCount: (n) => `${n} Waiting`,
    serveNextBtn: 'Serve Customer',
    activeJobTag: 'Active Job:',
    interactBench: 'Use Repair Workbench',
    interactBenchSub: 'Start or resume 3D electronics repair',
    interactCabinet: 'Open Spare Parts Rack',
    interactCustomer: (name) => `Talk to ${name}`,
    interactCounterEmpty: 'Service Counter (Wait for Walk-Ins)',
    controlsHint: 'Drag view to look around · WASD / Arrows to walk · E to interact',
    fpsShort: 'FPS',
  },
};

export function WorkshopWalkthroughView({
  settings,
  difficulty,
  inventory,
  customerQueue,
  activeCustomerOrder,
  journalCount,
  isFullscreen,
  onChangeLanguage,
  onOpenManualCatalog,
  onEnterWorkbench,
  onOpenCustomerCounter,
  onOpenDifficulty,
  onOpenJournal,
  onOpenInventory,
  onOpenSettings,
  onOpenGuide,
  onEnterFullscreenLandscape,
  onTelemetry,
}: WorkshopWalkthroughViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorkshopWalkthroughEngine | null>(null);
  const [interactTarget, setInteractTarget] = useState<WorkshopInteractTarget>(null);
  const [fpsDisplay, setFpsDisplay] = useState(60);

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
    if (!mountRef.current) return;
    const handleInteract = (target: WorkshopInteractTarget) => {
      if (!target) return;
      if (target.kind === 'workbench') {
        handlersRef.current.onEnterWorkbench();
      } else if (target.kind === 'cabinet') {
        handlersRef.current.onOpenInventory();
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

  const setMoveDir = (x: number, z: number) => {
    engineRef.current?.setMoveInput(x, z);
  };

  const renderInteractLabel = () => {
    if (!interactTarget) return null;
    if (interactTarget.kind === 'workbench') {
      return {
        title: t.interactBench,
        sub: activeCustomerOrder
          ? `${t.activeJobTag} ${getLocalizedDeviceCase(activeCustomerOrder.deviceId, lang).name}`
          : t.interactBenchSub,
        tone: 'amber' as const,
      };
    }
    if (interactTarget.kind === 'cabinet') {
      return {
        title: t.interactCabinet,
        sub: ui.deviceSelect.partsRoomBtn,
        tone: 'emerald' as const,
      };
    }
    if (interactTarget.kind === 'customer') {
      const cust = customerQueue.find((c) => c.id === interactTarget.customerId);
      if (!cust) return null;
      return {
        title: t.interactCustomer(cust.customerName),
        sub: `${getLocalizedDeviceCase(cust.deviceId, lang).name} · ${cust.serviceTag}`,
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
          sub: `${getLocalizedDeviceCase(cust.deviceId, lang).name} · ${cust.serviceTag}`,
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

      {/* Center First-Person Reticle Crosshair */}
      <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
        <div
          className={`h-2.5 w-2.5 rounded-full border transition-transform ${
            interactInfo
              ? 'scale-125 border-amber-300 bg-amber-400/70'
              : 'border-white/75 bg-white/25'
          }`}
        />
      </div>

      {/* Top Navigation & Workshop Economy Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 safe-px pt-2 flex flex-col items-center gap-1.5">
        <header className="pointer-events-auto flex w-full max-w-7xl items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-[#0d1420]/95 px-2.5 py-1.5 shadow-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="font-display text-xs @[640px]:text-base font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0">
              restoration from <span className="text-red-500">zer0</span>
            </div>

            {activeCustomerOrder ? (
              <button
                onClick={onEnterWorkbench}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/55 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 truncate"
              >
                <Wrench className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {activeCustomerOrder.customerName} ·{' '}
                  {getLocalizedDeviceCase(activeCustomerOrder.deviceId, lang).name}
                </span>
              </button>
            ) : nextCustomer ? (
              <button
                onClick={() => onOpenCustomerCounter(nextCustomer)}
                className="flex items-center gap-1.5 rounded-lg border border-sky-400/60 bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-100 hover:bg-sky-500/30 transition-colors shrink-0"
              >
                <UserCheck className="h-3.5 w-3.5 text-sky-300" />
                <span>
                  {t.waitingCount(waitingCustomers.length)} · {t.serveNextBtn}
                </span>
              </button>
            ) : (
              <div className="hidden @[780px]:flex items-center gap-1 text-[11px] text-slate-400">
                <Users className="h-3.5 w-3.5 text-slate-500" />
                <span>{t.waitingNone}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 @[640px]:gap-1.5 shrink-0 overflow-x-auto">
            <button
              onClick={onOpenManualCatalog}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131c2b] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Grid className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden @[640px]:inline">{t.manualCatalogBtn}</span>
            </button>

            <button
              onClick={onOpenInventory}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/12 px-2.5 py-1 text-xs font-bold text-amber-300 hover:bg-amber-500/22 transition-colors whitespace-nowrap shrink-0"
              title={ui.deviceSelect.partsRoomBtn}
            >
              <Package className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <ZAmount amount={inventory.balance} iconClassName="h-3.5 w-3.5" />
            </button>

            <div className="flex items-center rounded-lg border border-slate-700 bg-[#131b29] p-0.5 shrink-0">
              <Globe className="h-3 w-3 text-emerald-400 mx-1 hidden @[900px]:block shrink-0" />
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
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              title={ui.deviceSelect.modeTooltip}
            >
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden @[960px]:inline">{difficulty.toUpperCase()}</span>
            </button>

            <button
              onClick={() => onOpenJournal()}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <History className="h-3.5 w-3.5 text-amber-400" />
              {journalCount > 0 && <span className="font-mono-tabular">{journalCount}</span>}
            </button>

            <button
              onClick={onOpenGuide}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-400" />
            </button>

            <button
              onClick={onOpenSettings}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <MonitorCog className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-mono-tabular hidden @[720px]:inline">
                {fpsDisplay} {t.fpsShort}
              </span>
            </button>

            <button
              onClick={onEnterFullscreenLandscape}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-2 py-1 text-xs text-slate-200 hover:bg-slate-800 transition-colors shrink-0"
              aria-label="Fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-emerald-400" />
              )}
            </button>
          </div>
        </header>
      </div>

      {/* Contextual Center-Bottom Interact Action Card */}
      {interactInfo && (
        <div className="pointer-events-none fixed inset-x-0 bottom-20 @[640px]:bottom-16 z-20 flex justify-center px-4">
          <button
            onClick={() => engineRef.current?.triggerPrimaryInteract()}
            className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-2.5 text-left shadow-2xl transition-colors ${
              interactInfo.tone === 'amber'
                ? 'border-amber-400/70 bg-[#18150f]/95 text-amber-100 hover:bg-[#241f14]'
                : interactInfo.tone === 'sky'
                  ? 'border-sky-400/70 bg-[#0d1928]/95 text-sky-100 hover:bg-[#12243a]'
                  : interactInfo.tone === 'emerald'
                    ? 'border-emerald-400/70 bg-[#0d1f19]/95 text-emerald-100 hover:bg-[#122b23]'
                    : 'border-slate-600 bg-[#101723]/95 text-slate-200'
            }`}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-white/20 bg-white/10 font-mono-tabular text-xs font-bold">
              E
            </span>
            <div>
              <div className="font-display text-xs @[640px]:text-sm font-bold leading-tight">
                {interactInfo.title}
              </div>
              <div className="text-[10px] @[640px]:text-[11px] opacity-80">{interactInfo.sub}</div>
            </div>
          </button>
        </div>
      )}

      {/* Bottom Controls: Touch Walking D-Pad + Movement Hint */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 safe-px safe-pb flex items-end justify-between pb-3">
        {/* Touch D-Pad for Walking on Mobile / Tablet */}
        <div className="pointer-events-auto grid grid-cols-3 gap-1 rounded-xl border border-slate-700/75 bg-[#0c121d]/90 p-1.5">
          <div />
          <button
            type="button"
            onPointerDown={() => setMoveDir(0, 1)}
            onPointerUp={() => setMoveDir(0, 0)}
            onPointerLeave={() => setMoveDir(0, 0)}
            onPointerCancel={() => setMoveDir(0, 0)}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 active:bg-amber-500 active:text-slate-950"
            aria-label="Forward"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => setMoveDir(-1, 0)}
            onPointerUp={() => setMoveDir(0, 0)}
            onPointerLeave={() => setMoveDir(0, 0)}
            onPointerCancel={() => setMoveDir(0, 0)}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 active:bg-amber-500 active:text-slate-950"
            aria-label="Left"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onPointerDown={() => setMoveDir(0, -1)}
            onPointerUp={() => setMoveDir(0, 0)}
            onPointerLeave={() => setMoveDir(0, 0)}
            onPointerCancel={() => setMoveDir(0, 0)}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 active:bg-amber-500 active:text-slate-950"
            aria-label="Backward"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            onPointerDown={() => setMoveDir(1, 0)}
            onPointerUp={() => setMoveDir(0, 0)}
            onPointerLeave={() => setMoveDir(0, 0)}
            onPointerCancel={() => setMoveDir(0, 0)}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 active:bg-amber-500 active:text-slate-950"
            aria-label="Right"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Unobtrusive Controls Legend + Quick Bench Shortcut */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="hidden @[640px]:block rounded-lg border border-slate-800 bg-[#0b1019]/90 px-2.5 py-1 text-[10px] text-slate-300">
            {t.controlsHint}
          </div>
          <button
            onClick={onEnterWorkbench}
            className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg hover:bg-amber-400 transition-colors"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>{t.interactBench}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
