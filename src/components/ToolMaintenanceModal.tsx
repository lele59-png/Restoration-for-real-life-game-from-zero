import { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  BatteryWarning,
  CheckCircle2,
  Droplets,
  Eye,
  Flame,
  Gauge,
  Pipette,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  Thermometer,
  Wind,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {
  countToolsNeedingMaintenance,
  TOOL_MAINTENANCE_ORDER,
  TOOL_MAINTENANCE_SPECS,
} from '../data/toolMaintenance';
import { EMERGENCY_WORKSHOP_GRANT, formatRupiah } from '../data/spareParts';
import {
  AppLanguage,
  ToolId,
  ToolMaintenanceState,
} from '../types/repair';
import { ZAmount } from './ZCurrency';

interface ToolMaintenanceModalProps {
  open: boolean;
  maintenance: ToolMaintenanceState;
  balance: number;
  focusToolId?: ToolId | null;
  language: AppLanguage;
  onMaintainTool: (toolId: ToolId, action: 'battery' | 'repair' | 'buy') => void;
  onClaimEmergencyGrant?: () => void;
  onClose: () => void;
}

const TOOL_ICONS: Record<ToolId, typeof Wrench> = {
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

const MODAL_COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    balanceLabel: string;
    summaryAllGood: string;
    summaryIssues: (broken: number, low: number) => string;
    batteryLevelLabel: string;
    hardwareLevelLabel: string;
    statusGood: string;
    statusLow: string;
    statusBrokenBattery: string;
    statusBrokenHardware: string;
    statServiced: string;
    statReplaced: string;
    grantBtn: string;
    backBtn: string;
    closeBtn: string;
    fullTooltip: string;
  }
> = {
  ms: {
    title: 'Servis & Maintenance Alatan',
    subtitle: 'Pantau bateri multimeter/kamera IR & kesihatan solder, hot air blower serta alatan tangan.',
    balanceLabel: 'Baki Bengkel',
    summaryAllGood: 'Semua 10 alatan berada dalam keadaan baik dan sedia bertugas.',
    summaryIssues: (broken, low) =>
      `${broken} rosak/habis bateri · ${low} tahap rendah — servis atau ganti segera.`,
    batteryLevelLabel: 'Bateri',
    hardwareLevelLabel: 'Keadaan',
    statusGood: 'Baik',
    statusLow: 'Rendah',
    statusBrokenBattery: 'Habis Bateri',
    statusBrokenHardware: 'Rosak',
    statServiced: 'Servis',
    statReplaced: 'Unit Baru',
    grantBtn: 'Dana Bantuan',
    backBtn: 'Kembali',
    closeBtn: 'Tutup',
    fullTooltip: 'Sudah penuh 100%',
  },
  id: {
    title: 'Servis & Maintenance Peralatan',
    subtitle: 'Pantau baterai multimeter/kamera IR serta kondisi solder, hot air blower & obeng presisi.',
    balanceLabel: 'Saldo Bengkel',
    summaryAllGood: 'Semua 10 peralatan dalam kondisi prima dan siap digunakan.',
    summaryIssues: (broken, low) =>
      `${broken} rusak/habis baterai · ${low} kondisi rendah — segera servis atau ganti.`,
    batteryLevelLabel: 'Baterai',
    hardwareLevelLabel: 'Kondisi',
    statusGood: 'Baik',
    statusLow: 'Rendah',
    statusBrokenBattery: 'Habis Baterai',
    statusBrokenHardware: 'Rusak',
    statServiced: 'Servis',
    statReplaced: 'Ganti Baru',
    grantBtn: 'Dana Darurat',
    backBtn: 'Kembali',
    closeBtn: 'Tutup',
    fullTooltip: 'Sudah penuh 100%',
  },
  en: {
    title: 'Workbench Tool Maintenance',
    subtitle: 'Monitor multimeter & IR camera batteries, plus soldering iron, hot air blower & hand tools.',
    balanceLabel: 'Workshop Balance',
    summaryAllGood: 'All 10 service tools are healthy and ready for repairs.',
    summaryIssues: (broken, low) =>
      `${broken} out of service · ${low} running low — replace battery, repair, or buy new.`,
    batteryLevelLabel: 'Battery',
    hardwareLevelLabel: 'Condition',
    statusGood: 'Good',
    statusLow: 'Low',
    statusBrokenBattery: 'Depleted',
    statusBrokenHardware: 'Damaged',
    statServiced: 'Serviced',
    statReplaced: 'Replaced',
    grantBtn: 'Workshop Grant',
    backBtn: 'Back',
    closeBtn: 'Close',
    fullTooltip: 'Already at 100%',
  },
};

export function ToolMaintenanceModal({
  open,
  maintenance,
  balance,
  focusToolId = null,
  language,
  onMaintainTool,
  onClaimEmergencyGrant,
  onClose,
}: ToolMaintenanceModalProps) {
  const cardRefs = useRef<Partial<Record<ToolId, HTMLDivElement | null>>>({});

  useEffect(() => {
    if (!open || !focusToolId) return;
    const timer = window.setTimeout(() => {
      cardRefs.current[focusToolId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, focusToolId]);

  if (!open) return null;

  const t = MODAL_COPY[language] ?? MODAL_COPY.ms;
  const { brokenCount, lowCount, totalIssues } = countToolsNeedingMaintenance(maintenance);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 @[640px]:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      <div className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#111824] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0c121c] px-3 py-2.5 @[640px]:px-4 @[640px]:py-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-2.5 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700 transition-colors shrink-0"
              aria-label={t.backBtn}
            >
              <ArrowLeft className="h-4 w-4 text-amber-400 shrink-0" />
              <span>{t.backBtn}</span>
            </button>

            <div className="hidden @[520px]:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <Wrench className="h-4.5 w-4.5" />
            </div>

            <div className="min-w-0">
              <h2 className="font-display text-sm @[640px]:text-lg font-bold text-white truncate">
                {t.title}
              </h2>
              <p className="hidden @[640px]:block text-[11px] text-slate-400 line-clamp-1">{t.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 @[640px]:gap-2 shrink-0">
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-300">
              <span className="text-[10px] font-medium text-slate-300 hidden @[520px]:inline">
                {t.balanceLabel}:
              </span>
              <ZAmount amount={balance} iconClassName="h-3.5 w-3.5" />
            </div>
            {balance < 25 && onClaimEmergencyGrant && (
              <button
                type="button"
                onClick={onClaimEmergencyGrant}
                className="min-h-[36px] rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
              >
                +{formatRupiah(EMERGENCY_WORKSHOP_GRANT)} · {t.grantBtn}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
              aria-label={t.closeBtn}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Status Summary Strip */}
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b px-3.5 py-2 text-xs font-semibold ${
            totalIssues > 0
              ? 'border-amber-500/35 bg-amber-950/30 text-amber-200'
              : 'border-emerald-500/25 bg-emerald-950/20 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {totalIssues > 0 ? (
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            )}
            <span className="truncate">
              {totalIssues > 0 ? t.summaryIssues(brokenCount, lowCount) : t.summaryAllGood}
            </span>
          </div>
        </div>

        {/* Scrollable Tool Maintenance Cards Grid */}
        <div className="modal-scroll flex-1 min-h-0 overflow-y-auto p-3 @[640px]:p-4">
          <div className="grid grid-cols-1 @[680px]:grid-cols-2 gap-3">
          {TOOL_MAINTENANCE_ORDER.map((toolId) => {
            const spec = TOOL_MAINTENANCE_SPECS[toolId];
            const copy = spec.localized[language] ?? spec.localized.ms;
            const state = maintenance.tools[toolId];
            const Icon = TOOL_ICONS[toolId];
            const pct = Math.max(0, Math.min(100, Math.round(state.level)));
            const isBroken = state.condition === 'broken';
            const isLow = state.condition === 'low';
            const isFocused = focusToolId === toolId;
            const isFull = pct >= 100;

            const statusBadge = isBroken
              ? {
                  label:
                    spec.kind === 'battery' ? t.statusBrokenBattery : t.statusBrokenHardware,
                  classes: 'border-red-500/60 bg-red-500/20 text-red-200',
                  StatusIcon: spec.kind === 'battery' ? BatteryWarning : XCircle,
                }
              : isLow
                ? {
                    label: t.statusLow,
                    classes: 'border-amber-500/60 bg-amber-500/20 text-amber-200',
                    StatusIcon: AlertTriangle,
                  }
                : {
                    label: t.statusGood,
                    classes: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200',
                    StatusIcon: CheckCircle2,
                  };

            const barColor = isBroken
              ? 'bg-red-500'
              : isLow
                ? 'bg-amber-400'
                : 'bg-emerald-400';

            const StatusIcon = statusBadge.StatusIcon;

            return (
              <div
                key={toolId}
                ref={(el) => {
                  cardRefs.current[toolId] = el;
                }}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  isFocused
                    ? 'border-sky-400 bg-[#142033]'
                    : isBroken
                      ? 'border-red-500/55 bg-[#1b1218]'
                      : isLow
                        ? 'border-amber-500/45 bg-[#191812]'
                        : 'border-slate-800 bg-[#0d1420]'
                }`}
              >
                <div className="space-y-2">
                  {/* Top Title + Condition Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                          isBroken
                            ? 'border-red-500/50 bg-red-500/15 text-red-300'
                            : isLow
                              ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                              : 'border-slate-700 bg-slate-800/90 text-sky-300'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-white truncate">
                          {copy.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {copy.componentLabel}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold shrink-0 ${statusBadge.classes}`}
                    >
                      <StatusIcon className="h-3 w-3" />
                      {statusBadge.label}
                    </span>
                  </div>

                  {/* Health / Battery Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 font-medium">
                        {spec.kind === 'battery' ? t.batteryLevelLabel : t.hardwareLevelLabel}
                      </span>
                      <span
                        className={`font-mono-tabular font-bold ${
                          isBroken
                            ? 'text-red-400'
                            : isLow
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-[width] duration-150 ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <p className="text-[11px] leading-snug text-slate-400">{copy.wearNote}</p>
                </div>

                {/* Actions + Lifetime Counters */}
                <div className="space-y-2 border-t border-slate-800/90 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {spec.batteryCost > 0 && copy.batteryActionLabel && (
                      <button
                        type="button"
                        disabled={isFull || balance < spec.batteryCost}
                        onClick={() => onMaintainTool(toolId, 'battery')}
                        title={isFull ? t.fullTooltip : undefined}
                        className="flex flex-1 min-w-[130px] items-center justify-between gap-2 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                      >
                        <span className="flex items-center gap-1 truncate">
                          <BatteryCharging className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{copy.batteryActionLabel}</span>
                        </span>
                        <ZAmount amount={spec.batteryCost} iconClassName="h-3 w-3" />
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isFull || balance < spec.repairCost}
                      onClick={() => onMaintainTool(toolId, 'repair')}
                      title={isFull ? t.fullTooltip : undefined}
                      className="flex flex-1 min-w-[130px] items-center justify-between gap-2 rounded-lg border border-amber-500/45 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      <span className="flex items-center gap-1 truncate">
                        <Wrench className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{copy.repairActionLabel}</span>
                      </span>
                      <ZAmount amount={spec.repairCost} iconClassName="h-3 w-3" />
                    </button>

                    <button
                      type="button"
                      disabled={balance < spec.buyNewCost}
                      onClick={() => onMaintainTool(toolId, 'buy')}
                      className="flex flex-1 min-w-[125px] items-center justify-between gap-2 rounded-lg border border-sky-500/45 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      <span className="flex items-center gap-1 truncate">
                        <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{copy.buyActionLabel}</span>
                      </span>
                      <ZAmount amount={spec.buyNewCost} iconClassName="h-3 w-3" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono-tabular">
                    <span>
                      {t.statServiced}: {state.repairCount}x
                    </span>
                    <span>
                      {t.statReplaced}: {state.replaceCount}x
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 bg-[#0c121c] px-4 py-2.5">
          <div className="text-[11px] text-slate-400 truncate">
            {totalIssues > 0 ? t.summaryIssues(brokenCount, lowCount) : t.summaryAllGood}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t.backBtn} / {t.closeBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
