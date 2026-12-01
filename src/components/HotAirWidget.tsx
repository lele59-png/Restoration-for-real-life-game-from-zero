import { AlertTriangle, Wind, Wrench } from 'lucide-react';
import {
  AppLanguage,
  HotAirSettings,
  SingleToolMaintenanceState,
} from '../types/repair';

interface HotAirWidgetProps {
  settings: HotAirSettings;
  maintenance?: SingleToolMaintenanceState;
  language?: AppLanguage;
  onChange: (next: HotAirSettings) => void;
  onOpenMaintenance?: () => void;
}

const HOT_AIR_TEXT: Record<
  AppLanguage,
  {
    title: string;
    tempLabel: string;
    airflowLabel: string;
    presetsLabel: string;
    presetGentle: string;
    presetSmd: string;
    presetBga: string;
    highAirWarn: string;
    overheatWarn: string;
    brokenLabel: string;
    lowHealthLabel: (pct: number) => string;
    fixBtn: string;
    guideHint: string;
  }
> = {
  ms: {
    title: 'Hot Air Station 858D',
    tempLabel: 'Suhu Udara',
    airflowLabel: 'Kelajuan Angin',
    presetsLabel: 'Pratetap',
    presetGentle: 'Lembut',
    presetSmd: 'SMD',
    presetBga: 'Panas Kuat',
    highAirWarn: 'Angin >85% berisiko meniup komponen SMD kecil!',
    overheatWarn: 'Suhu >420°C cepat merosakkan gelung pemanas & PCB!',
    brokenLabel: 'Gelung pemanas rosak (0%) — perlu servis.',
    lowHealthLabel: (pct) => `Keadaan pemanas rendah (${Math.round(pct)}%)`,
    fixBtn: 'Servis',
    guideHint: 'Arahkan muncung ke kaki komponen SMD & tahan. Naikkan angin untuk pemanasan lebih pantas.',
  },
  id: {
    title: 'Hot Air Station 858D',
    tempLabel: 'Suhu Udara',
    airflowLabel: 'Kecepatan Angin',
    presetsLabel: 'Preset',
    presetGentle: 'Pelan',
    presetSmd: 'SMD',
    presetBga: 'Tinggi',
    highAirWarn: 'Angin >85% berisiko menerbangkan SMD kecil!',
    overheatWarn: 'Suhu >420°C mempercepat keausan koil & merusak PCB!',
    brokenLabel: 'Elemen pemanas rusak (0%) — perlu diperbaiki.',
    lowHealthLabel: (pct) => `Kondisi pemanas rendah (${Math.round(pct)}%)`,
    fixBtn: 'Servis',
    guideHint: 'Arahkan nozzle ke kaki komponen SMD & tahan. Atur suhu serta angin sesuai kebutuhan.',
  },
  en: {
    title: 'Hot Air Station 858D',
    tempLabel: 'Air Temp',
    airflowLabel: 'Airflow',
    presetsLabel: 'Presets',
    presetGentle: 'Gentle',
    presetSmd: 'SMD',
    presetBga: 'High Heat',
    highAirWarn: 'Airflow >85% may blow away tiny SMD parts!',
    overheatWarn: 'Temp >420°C accelerates coil wear & risks PCB scorch!',
    brokenLabel: 'Heater coil damaged (0%) — service required.',
    lowHealthLabel: (pct) => `Heater health low (${Math.round(pct)}%)`,
    fixBtn: 'Service',
    guideHint: 'Aim nozzle over component pins and hold. Tune temp & airflow for controlled SMD rework.',
  },
};

export function HotAirWidget({
  settings,
  maintenance,
  language = 'ms',
  onChange,
  onOpenMaintenance,
}: HotAirWidgetProps) {
  const t = HOT_AIR_TEXT[language] ?? HOT_AIR_TEXT.ms;
  const level = maintenance?.level ?? 100;
  const isBroken = maintenance?.condition === 'broken';
  const isLow = maintenance?.condition === 'low';

  const tempColor =
    settings.tempC >= 425
      ? 'text-red-400'
      : settings.tempC >= 320
        ? 'text-orange-300'
        : 'text-amber-300';

  return (
    <div className="pointer-events-auto w-48 @[640px]:w-60 @[920px]:w-68 rounded-xl border border-orange-500/45 bg-[#111824]/95 p-2 text-slate-100 shadow-xl space-y-1.5">
      {/* Header + Health */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Wind className="h-3.5 w-3.5 text-orange-400 shrink-0" />
          <span className="font-display text-[10px] @[640px]:text-[11px] font-bold tracking-wide text-orange-300 truncate">
            {t.title}
          </span>
        </div>
        {maintenance && (
          <button
            type="button"
            onClick={onOpenMaintenance}
            className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold transition-colors shrink-0 ${
              isBroken
                ? 'border-red-500/70 bg-red-500/20 text-red-200 hover:bg-red-500/30'
                : isLow
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                  : 'border-slate-700 bg-slate-800/90 text-emerald-300 hover:bg-slate-700'
            }`}
          >
            <Wrench className="h-2.5 w-2.5" />
            <span>{Math.round(level)}%</span>
          </button>
        )}
      </div>

      {/* Digital Dual LED Readout */}
      <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-700 bg-[#0b1018] px-2 py-1.5">
        <div>
          <div className="text-[9px] uppercase tracking-wider text-slate-400">{t.tempLabel}</div>
          <div className={`font-mono-tabular text-base @[640px]:text-lg font-bold leading-tight ${tempColor}`}>
            {Math.round(settings.tempC)}°C
          </div>
        </div>
        <div className="border-l border-slate-800 pl-2">
          <div className="text-[9px] uppercase tracking-wider text-slate-400">{t.airflowLabel}</div>
          <div className="font-mono-tabular text-base @[640px]:text-lg font-bold leading-tight text-sky-300">
            {Math.round(settings.airflow)}%
          </div>
        </div>
      </div>

      {/* Temperature Slider */}
      <div className="space-y-0.5">
        <div className="flex items-center justify-between text-[10px] text-slate-300">
          <span>{t.tempLabel}</span>
          <span className="font-mono-tabular text-slate-400">100–480°C</span>
        </div>
        <input
          type="range"
          min={100}
          max={480}
          step={5}
          value={settings.tempC}
          onChange={(e) => onChange({ ...settings, tempC: Number(e.target.value) })}
          className="bench-slider w-full"
          aria-label={t.tempLabel}
        />
      </div>

      {/* Airflow Slider */}
      <div className="space-y-0.5">
        <div className="flex items-center justify-between text-[10px] text-slate-300">
          <span>{t.airflowLabel}</span>
          <span className="font-mono-tabular text-slate-400">10–100%</span>
        </div>
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={settings.airflow}
          onChange={(e) => onChange({ ...settings, airflow: Number(e.target.value) })}
          className="bench-slider w-full"
          aria-label={t.airflowLabel}
        />
      </div>

      {/* Quick Presets */}
      <div className="grid grid-cols-3 gap-1">
        {[
          { label: t.presetGentle, tempC: 260, airflow: 35 },
          { label: t.presetSmd, tempC: 350, airflow: 60 },
          { label: t.presetBga, tempC: 410, airflow: 75 },
        ].map((preset) => {
          const isMatch =
            Math.abs(settings.tempC - preset.tempC) <= 5 &&
            Math.abs(settings.airflow - preset.airflow) <= 5;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange({ tempC: preset.tempC, airflow: preset.airflow })}
              className={`rounded-md border px-1 py-1 text-center transition-colors ${
                isMatch
                  ? 'border-orange-400 bg-orange-500/25 text-orange-100 font-bold'
                  : 'border-slate-700/80 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <div className="text-[9px] font-semibold leading-tight">{preset.label}</div>
              <div className="font-mono-tabular text-[9px] text-slate-400">
                {preset.tempC}°·{preset.airflow}%
              </div>
            </button>
          );
        })}
      </div>

      {/* Warnings / Maintenance Alert */}
      {(isBroken || isLow) && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-red-500/50 bg-red-950/50 px-2 py-1 text-[10px] text-red-200">
          <div className="flex items-center gap-1 min-w-0">
            <AlertTriangle className="h-3 w-3 text-red-400 shrink-0" />
            <span className="truncate">
              {isBroken ? t.brokenLabel : t.lowHealthLabel(level)}
            </span>
          </div>
          {onOpenMaintenance && (
            <button
              type="button"
              onClick={onOpenMaintenance}
              className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold text-slate-950 hover:bg-amber-400 shrink-0"
            >
              {t.fixBtn}
            </button>
          )}
        </div>
      )}

      {settings.airflow > 85 && (
        <div className="rounded border border-amber-500/45 bg-amber-950/40 px-2 py-1 text-[10px] text-amber-200 leading-tight">
          {t.highAirWarn}
        </div>
      )}

      {settings.tempC >= 425 && (
        <div className="rounded border border-red-500/45 bg-red-950/40 px-2 py-1 text-[10px] text-red-200 leading-tight">
          {t.overheatWarn}
        </div>
      )}

      <p className="phone-hide-verbose text-[10px] text-slate-400 leading-snug">{t.guideHint}</p>
    </div>
  );
}
