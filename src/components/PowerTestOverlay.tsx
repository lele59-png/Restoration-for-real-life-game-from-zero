import { Cable, CheckCircle2, Circle, Power, ShieldCheck, Zap } from 'lucide-react';
import { getPowerTestGuideCopy } from '../data/visualInspection';
import {
  AppLanguage,
  DeviceId,
  PhoneFaultType,
  PowerTestProgressState,
} from '../types/repair';

interface PowerTestOverlayProps {
  state: PowerTestProgressState;
  deviceId: DeviceId;
  phoneFault?: PhoneFaultType;
  language: AppLanguage;
  onAdvanceStep: () => void;
  onConfirmPass: () => void;
}

export function PowerTestOverlay({
  state,
  deviceId,
  phoneFault,
  language,
  onAdvanceStep,
  onConfirmPass,
}: PowerTestOverlayProps) {
  if (!state.active) return null;

  const copy = getPowerTestGuideCopy(deviceId, language, phoneFault);
  const bootPct = Math.round(Math.min(1, Math.max(0, state.bootProgress)) * 100);
  const isReadyToConfirm = state.phase === 'passed';

  return (
    <div className="pointer-events-auto w-64 @[640px]:w-80 rounded-xl border border-emerald-500/50 bg-[#0b1320]/96 p-3 text-slate-100 shadow-2xl space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 shrink-0">
            <Zap className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-white truncate">{copy.modalTitle}</div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-slate-400">
              <span>{state.voltageText}</span>
              <span>·</span>
              <span className={state.cableConnected ? 'text-sky-300' : 'text-slate-500'}>
                {state.currentText}
              </span>
              <span>·</span>
              <span className={state.powerPressed ? 'text-emerald-300' : 'text-slate-500'}>
                {state.tempText}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Step 1: Connect Power / Charger Cable */}
      <div
        className={`rounded-lg border p-2 transition-colors space-y-1.5 ${
          state.cableConnected
            ? 'border-emerald-500/40 bg-emerald-950/25'
            : 'border-amber-400/70 bg-amber-500/10'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-100">{copy.step1Title}</span>
          {state.cableConnected && (
            <span className="flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 shrink-0">
              <CheckCircle2 className="h-3 w-3" />
              {copy.connectedTag}
            </span>
          )}
        </div>
        {!state.cableConnected && (
          <>
            <p className="text-[10px] text-slate-300 leading-snug">{copy.step1Desc}</p>
            <button
              onClick={onAdvanceStep}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <Cable className="h-3.5 w-3.5" />
              <span>{copy.step1Btn}</span>
            </button>
          </>
        )}
      </div>

      {/* Step 2: Press Power Button / Flip & Boot */}
      <div
        className={`rounded-lg border p-2 transition-colors space-y-1.5 ${
          state.powerPressed
            ? 'border-emerald-500/40 bg-emerald-950/25'
            : state.phase === 'press_power'
              ? 'border-amber-400/70 bg-amber-500/10'
              : 'border-slate-800 bg-[#0e1624] opacity-60'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-100">{copy.step2Title}</span>
          {state.powerPressed && (
            <span className="flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 shrink-0">
              <CheckCircle2 className="h-3 w-3" />
              {copy.bootedTag}
            </span>
          )}
        </div>
        {state.phase === 'press_power' && (
          <>
            <p className="text-[10px] text-slate-300 leading-snug">{copy.step2Desc}</p>
            <button
              onClick={onAdvanceStep}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
            >
              <Power className="h-3.5 w-3.5" />
              <span>{copy.step2Btn}</span>
            </button>
          </>
        )}
        {state.powerPressed && state.bootProgress < 1 && (
          <div className="space-y-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-400 transition-[width] duration-75"
                style={{ width: `${bootPct}%` }}
              />
            </div>
            <div className="text-right font-mono-tabular text-[9px] text-emerald-300">
              BOOT {bootPct}%
            </div>
          </div>
        )}
      </div>

      {/* Step 3: Live Diagnostic Verification Checklist */}
      <div
        className={`rounded-lg border p-2 transition-colors space-y-1.5 ${
          state.powerPressed
            ? 'border-sky-500/45 bg-[#0f1a2c]'
            : 'border-slate-800 bg-[#0e1624] opacity-55'
        }`}
      >
        <div className="text-[11px] font-bold text-slate-100">{copy.step3Title}</div>
        {state.powerPressed && (
          <p className="text-[10px] text-slate-300 leading-snug">{copy.step3Desc}</p>
        )}
        <div className="space-y-1 pt-0.5">
          {[
            { label: copy.checkRailLabel, ok: state.loadChecked.railVoltage },
            { label: copy.checkFuncLabel, ok: state.loadChecked.primaryFunction },
            { label: copy.checkThermalLabel, ok: state.loadChecked.thermalLoad },
          ].map((row) => (
            <div
              key={row.label}
              className={`flex items-center justify-between gap-2 rounded border px-2 py-1 text-[10px] font-medium transition-colors ${
                row.ok
                  ? 'border-emerald-500/45 bg-emerald-950/35 text-emerald-200'
                  : 'border-slate-800 bg-slate-900/80 text-slate-400'
              }`}
            >
              <span className="truncate">{row.label}</span>
              {row.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-slate-600 shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Footer: Confirm Passed or 3D click hint */}
      {isReadyToConfirm ? (
        <button
          onClick={onConfirmPass}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 shadow-lg transition-colors"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>{copy.passBtn}</span>
        </button>
      ) : (
        <p className="text-[10px] text-slate-400 text-center leading-snug">{copy.click3dHint}</p>
      )}
    </div>
  );
}
