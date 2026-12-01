import { Cable, CheckCircle2, AlertTriangle, ZoomIn } from 'lucide-react';
import { getUiText } from '../i18n/translations';
import { AppLanguage, JumperGaugeId, JumperWireState } from '../types/repair';

interface JumperWireWidgetProps {
  state: JumperWireState;
  language?: AppLanguage;
  onSelectGauge: (gauge: JumperGaugeId) => void;
  onFocusPads?: () => void;
}

const GAUGE_OPTIONS: JumperGaugeId[] = ['0.01mm', '0.02mm', '0.10mm'];

export function JumperWireWidget({
  state,
  language = 'ms',
  onSelectGauge,
  onFocusPads,
}: JumperWireWidgetProps) {
  if (!state.active) return null;
  const ui = getUiText(language);
  const t = ui.hud.jumperWidget;

  return (
    <div className="pointer-events-auto w-60 @[640px]:w-72 rounded-xl border border-amber-500/45 bg-[#0e141f]/95 p-3 text-slate-100 shadow-2xl space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Cable className="h-4 w-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 truncate">
              {t.title}
            </div>
            <div className="text-[11px] font-semibold text-slate-200 truncate">
              {state.partName}
            </div>
          </div>
        </div>
        {onFocusPads && (
          <button
            type="button"
            onClick={onFocusPads}
            title={t.focusBtn}
            className="flex items-center gap-1 rounded-md border border-sky-500/45 bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-bold text-sky-200 hover:bg-sky-500/25 transition-colors shrink-0"
          >
            <ZoomIn className="h-3 w-3" />
            <span>{t.focusBtn}</span>
          </button>
        )}
      </div>

      {/* Target PCB Trace Spec */}
      <div className="rounded-lg border border-slate-800 bg-[#0b1019] px-2.5 py-1.5 space-y-0.5">
        <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
          {t.requiredTraceLabel}
        </div>
        <div className="font-mono-tabular text-[11px] font-bold text-sky-300 truncate">
          {state.traceLineLabel}
        </div>
      </div>

      {/* 3 Jumper Gauge Selector Buttons */}
      <div className="space-y-1">
        <div className="text-[10px] font-semibold text-slate-300">{t.selectGaugeLabel}</div>
        <div className="grid grid-cols-3 gap-1">
          {GAUGE_OPTIONS.map((gauge) => {
            const selected = state.selectedGauge === gauge;
            const isTarget = state.requiredGauge === gauge;
            return (
              <button
                key={gauge}
                type="button"
                onClick={() => onSelectGauge(gauge)}
                className={`rounded-lg border px-1.5 py-1.5 text-center transition-colors ${
                  selected
                    ? isTarget
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-red-400 bg-red-500/20 text-red-100'
                    : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                <div className="font-mono-tabular text-[11px] font-bold leading-tight">
                  {gauge}
                </div>
                <div className="text-[9px] text-slate-400 leading-tight truncate mt-0.5">
                  {t.gaugeSpecs[gauge]}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Match / Mismatch Status Banner */}
      <div
        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-bold ${
          state.gaugeMatched
            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
            : 'border-amber-500/50 bg-amber-500/15 text-amber-200'
        }`}
      >
        {state.gaugeMatched ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
        ) : (
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
        )}
        <span className="truncate">
          {state.gaugeMatched ? t.matchedBadge : t.mismatchBadge}
        </span>
      </div>
    </div>
  );
}
