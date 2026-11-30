import { Gauge, MonitorCog, RotateCcw, Sliders, Volume2, X } from 'lucide-react';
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

const FPS_OPTIONS: Array<{ value: FpsLimitOption; label: string; note: string }> = [
  { value: 30, label: '30 FPS', note: 'Hemat baterai & paling ringan' },
  { value: 60, label: '60 FPS', note: 'Standar mulus (disarankan)' },
  { value: 120, label: '120 FPS', note: 'Layar refresh tinggi' },
  { value: 0, label: 'Maksimal', note: 'Tanpa batas (VSync)' },
];

const QUALITY_OPTIONS: Array<{ value: GraphicsQuality; label: string; desc: string }> = [
  { value: 'low', label: 'Rendah (Anti-Lag)', desc: 'Matikan bayangan & partikel, resolusi ringan' },
  { value: 'medium', label: 'Sedang (Seimbang)', desc: 'Bayangan 1024px, refleksi studio seimbang' },
  { value: 'high', label: 'Tinggi (Realistis)', desc: 'Bayangan 2048px tajam & refleksi PBR penuh' },
];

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-700/80 bg-[#111824] text-slate-100 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <MonitorCog className="h-5 w-5 text-amber-400" />
            <h2 id="settings-title" className="font-display text-lg font-bold tracking-wide">
              Pengaturan FPS &amp; Grafik
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            aria-label="Tutup pengaturan"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-5">
          {/* Live Hardware Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0b1018] px-4 py-3 text-xs">
            <div className="space-y-0.5">
              <div className="text-slate-400">Performa Render Saat Ini</div>
              <div className="font-mono-tabular text-sm font-semibold text-slate-100">
                {telemetry.fps} FPS · {telemetry.frameMs} ms/frame
              </div>
            </div>
            <button
              onClick={applyPresetAntiLag}
              className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
            >
              Aktifkan Preset Anti-Lag
            </button>
          </div>

          {/* FPS Limit */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Gauge className="h-4 w-4 text-amber-400" />
              <span>Batas Frame Rate (Target FPS)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FPS_OPTIONS.map((opt) => {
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
              <span>Kualitas Grafik 3D</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {QUALITY_OPTIONS.map((opt) => {
                const active = settings.graphicsQuality === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() =>
                      onChange({
                        ...settings,
                        graphicsQuality: opt.value,
                        shadowsEnabled: opt.value !== 'low',
                        particlesEnabled: opt.value !== 'low',
                        renderScale: opt.value === 'low' ? 0.75 : opt.value === 'medium' ? 1.0 : 1.25,
                      })
                    }
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-sky-500 bg-sky-500/15 text-sky-100'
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
              <span className="font-semibold text-slate-200">Skala Resolusi Render</span>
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
          </div>

          {/* Granular Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 cursor-pointer">
              <span className="text-xs font-medium text-slate-200">Bayangan Real-Time</span>
              <input
                type="checkbox"
                checked={settings.shadowsEnabled}
                onChange={(e) => onChange({ ...settings, shadowsEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 cursor-pointer">
              <span className="text-xs font-medium text-slate-200">Partikel Asap &amp; Percikan</span>
              <input
                type="checkbox"
                checked={settings.particlesEnabled}
                onChange={(e) => onChange({ ...settings, particlesEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 cursor-pointer">
              <span className="text-xs font-medium text-slate-200">Tampilkan Counter FPS</span>
              <input
                type="checkbox"
                checked={settings.showFpsCounter}
                onChange={(e) => onChange({ ...settings, showFpsCounter: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 cursor-pointer">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                <Volume2 className="h-3.5 w-3.5 text-slate-400" />
                Efek Suara Alat &amp; Buzzer
              </span>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onChange({ ...settings, soundEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
          </div>

          <div className="text-[11px] text-slate-400">
            GPU Terdeteksi: {telemetry.gpuName}
            {telemetry.isSoftwareGl ? ' (Mode Software WebGL aktif otomatis agar ringan)' : ''}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3.5 bg-[#0d131d]">
          <button
            onClick={() => onChange({ ...DEFAULT_REPAIR_SETTINGS })}
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Standar
          </button>
          <button
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            Simpan &amp; Terapkan
          </button>
        </div>
      </div>
    </div>
  );
}
