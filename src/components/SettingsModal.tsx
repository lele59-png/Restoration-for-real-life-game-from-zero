import { Gauge, Globe, MonitorCog, RotateCcw, Sliders, Volume2, Wrench, X } from 'lucide-react';
import { getUiText, LANGUAGE_OPTIONS } from '../i18n/translations';
import {
  DEFAULT_REPAIR_SETTINGS,
  FpsLimitOption,
  GraphicsQuality,
  PerformanceTelemetry,
  RepairSettings,
} from '../types/repair';

interface SettingsModalProps {
  open: boolean;
  settings: RepairSettings;
  telemetry: PerformanceTelemetry;
  onChange: (next: RepairSettings) => void;
  onClose: () => void;
}

const SCALE_OPTIONS = [
  { value: 0.75, label: '75%' },
  { value: 1.0, label: '100%' },
  { value: 1.25, label: '125%' },
  { value: 1.5, label: '150%' },
];

export function SettingsModal({
  open,
  settings,
  telemetry,
  onChange,
  onClose,
}: SettingsModalProps) {
  if (!open) return null;

  const lang = settings.language ?? 'ms';
  const ui = getUiText(lang);
  const sText = ui.settings;

  const fpsOptions: Array<{ value: FpsLimitOption; label: string; note: string }> = [
    {
      value: 30,
      label: '30 FPS',
      note: lang === 'en' ? 'Battery saver' : lang === 'ms' ? 'Jimat bateri & ringan' : 'Hemat baterai & ringan',
    },
    {
      value: 60,
      label: '60 FPS',
      note: lang === 'en' ? 'Smooth default' : lang === 'ms' ? 'Standard lancar' : 'Standar mulus',
    },
    {
      value: 120,
      label: '120 FPS',
      note: lang === 'en' ? 'High refresh' : lang === 'ms' ? 'Skrin segar tinggi' : 'Layar refresh tinggi',
    },
    {
      value: 0,
      label: sText.fpsUnlimited,
      note: 'VSync',
    },
  ];

  const applyPresetAntiLag = () => {
    onChange({
      ...settings,
      graphicsQuality: 'low',
      fpsLimit: 30,
      shadowsEnabled: false,
      particlesEnabled: false,
      renderScale: 0.75,
    });
  };

  const applyPresetUltraReal = () => {
    onChange({
      ...settings,
      graphicsQuality: 'ultra',
      fpsLimit: 60,
      shadowsEnabled: true,
      particlesEnabled: true,
      renderScale: 1.5,
    });
  };

  const ultraPresetLabel =
    lang === 'en' ? 'Ultra Real-Life' : lang === 'ms' ? 'Ultra Realistik' : 'Ultra Realistis';

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 @[640px]:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-700/80 bg-[#111824] text-slate-100 shadow-2xl overflow-hidden max-h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 @[640px]:px-5 @[640px]:py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <MonitorCog className="h-5 w-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 id="settings-title" className="font-display text-base @[640px]:text-lg font-bold tracking-wide truncate">
                {sText.title}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">{sText.subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 @[640px]:p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors shrink-0"
            aria-label={sText.closeBtn}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="modal-scroll flex-1 min-h-0 overflow-y-auto px-4 py-3 @[640px]:px-5 @[640px]:py-4 space-y-4">
          {/* Language Switcher */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Globe className="h-4 w-4 text-emerald-400" />
              <span>{sText.languageLabel}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = lang === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ ...settings, language: opt.id })}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-100'
                        : 'border-slate-800 bg-[#0d131d] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-mono-tabular text-xs font-bold text-emerald-300">
                      {opt.code}
                    </div>
                    <div className="text-xs font-semibold truncate">{opt.nativeName}</div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400">{sText.languageHint}</p>
          </div>

          {/* Live Hardware Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0b1018] px-4 py-3 text-xs">
            <div className="space-y-0.5">
              <div className="text-slate-400">{sText.fpsHudLabel}</div>
              <div className="font-mono-tabular text-sm font-semibold text-slate-100">
                {telemetry.fps} FPS · {telemetry.frameMs} ms/frame
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={applyPresetAntiLag}
                className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
              >
                Anti-Lag (30 FPS)
              </button>
              <button
                onClick={applyPresetUltraReal}
                className="rounded-lg border border-sky-500/45 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap shrink-0"
              >
                {ultraPresetLabel}
              </button>
            </div>
          </div>

          {/* FPS Limit */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Gauge className="h-4 w-4 text-amber-400" />
              <span>{sText.fpsLabel}</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {fpsOptions.map((opt) => {
                const active = settings.fpsLimit === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => onChange({ ...settings, fpsLimit: opt.value })}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                        : 'border-slate-800 bg-[#0d131d] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-mono-tabular text-sm font-bold">{opt.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{opt.note}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Graphics Quality */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Sliders className="h-4 w-4 text-sky-400" />
              <span>{sText.graphicsLabel}</span>
            </div>
            <div className="grid grid-cols-2 @[640px]:grid-cols-4 gap-2">
              {sText.graphicsOptions.map((opt) => {
                const active = settings.graphicsQuality === opt.id;
                const val: GraphicsQuality = opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() =>
                      onChange({
                        ...settings,
                        graphicsQuality: val,
                        shadowsEnabled: val !== 'low',
                        particlesEnabled: val !== 'low',
                        renderScale:
                          val === 'low'
                            ? 0.75
                            : val === 'medium'
                              ? 1.0
                              : val === 'high'
                                ? 1.25
                                : 1.5,
                      })
                    }
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? val === 'ultra'
                          ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                          : 'border-sky-500 bg-sky-500/15 text-sky-100'
                        : 'border-slate-800 bg-[#0d131d] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-sm font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Render Scale */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-200">{sText.renderScaleLabel}</span>
              <span className="font-mono-tabular text-xs text-slate-400">
                {Math.round(settings.renderScale * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {SCALE_OPTIONS.map((s) => {
                const active = Math.abs(settings.renderScale - s.value) < 0.05;
                return (
                  <button
                    key={s.value}
                    onClick={() => onChange({ ...settings, renderScale: s.value })}
                    className={`rounded-lg border py-2 font-mono-tabular text-xs font-semibold transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                        : 'border-slate-800 bg-[#0d131d] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400">{sText.renderScaleHint}</p>
          </div>

          {/* Granular Toggles */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-slate-200">{sText.shadowsLabel}</div>
                <div className="text-[10px] text-slate-400">{sText.shadowsDesc}</div>
              </div>
              <input
                type="checkbox"
                checked={settings.shadowsEnabled}
                onChange={(e) => onChange({ ...settings, shadowsEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-500 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-slate-200">{sText.particlesLabel}</div>
                <div className="text-[10px] text-slate-400">{sText.particlesDesc}</div>
              </div>
              <input
                type="checkbox"
                checked={settings.particlesEnabled}
                onChange={(e) => onChange({ ...settings, particlesEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-500 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-slate-200">{sText.fpsHudLabel}</div>
                <div className="text-[10px] text-slate-400">{sText.fpsHudDesc}</div>
              </div>
              <input
                type="checkbox"
                checked={settings.showFpsCounter}
                onChange={(e) => onChange({ ...settings, showFpsCounter: e.target.checked })}
                className="h-4 w-4 accent-amber-500 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 cursor-pointer">
              <div className="flex items-center gap-1.5 min-w-0">
                <Volume2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <div>
                  <div className="text-xs font-medium text-slate-200">{sText.soundLabel}</div>
                  <div className="text-[10px] text-slate-400">{sText.soundDesc}</div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onChange({ ...settings, soundEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-500 shrink-0"
              />
            </label>

            <label className="col-span-2 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 cursor-pointer">
              <div className="flex items-center gap-1.5 min-w-0">
                <Wrench className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-medium text-slate-200">{sText.serviceToolsLabel}</div>
                  <div className="text-[10px] text-slate-400">{sText.serviceToolsDesc}</div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.showServiceTools}
                onChange={(e) => onChange({ ...settings, showServiceTools: e.target.checked })}
                className="h-4 w-4 accent-amber-500 shrink-0"
              />
            </label>
          </div>

          <div className="text-[11px] text-slate-400">
            GPU: {telemetry.gpuName}
            {telemetry.isSoftwareGl ? ' (Software WebGL)' : ''}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2.5 @[640px]:px-5 @[640px]:py-3 bg-[#0d131d] shrink-0">
          <button
            onClick={() => onChange({ ...DEFAULT_REPAIR_SETTINGS, language: lang })}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 @[640px]:py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-4 py-1.5 @[640px]:py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            {sText.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
