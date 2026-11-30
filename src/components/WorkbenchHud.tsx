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
  Gauge,
  Layers,
  Maximize2,
  MonitorCog,
  NotebookPen,
  Power,
  RotateCcw,
  ShieldCheck,
  Thermometer,
  Wrench,
  Zap,
} from 'lucide-react';
import { TOOL_INFO } from '../data/devices';
import {
  CameraPreset,
  DeviceCase,
  DeviceTechnicianNotebook,
  MultimeterMode,
  MultimeterProbeState,
  PartSpec,
  PerformanceTelemetry,
  RepairSettings,
  ThermalPalette,
  ThermalProbeState,
  ToolId,
} from '../types/repair';
import { MultimeterWidget } from './MultimeterWidget';
import { ThermalCameraWidget } from './ThermalCameraWidget';
import { TechnicianNotesPanel } from './TechnicianNotesPanel';

interface WorkbenchHudProps {
  deviceCase: DeviceCase;
  currentStepIndex: number;
  currentTool: ToolId;
  multimeterMode: MultimeterMode;
  multimeterProbe: MultimeterProbeState;
  thermalProbe: ThermalProbeState;
  explodedAmount: number;
  dockCollapsed: boolean;
  hoveredPart: PartSpec | null;
  selectedPart: PartSpec | null;
  toast: { tone: 'info' | 'success' | 'warning' | 'danger'; message: string } | null;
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
  onSelectTool: (tool: ToolId) => void;
  onMultimeterModeChange: (mode: MultimeterMode) => void;
  onThermalPaletteChange: (palette: ThermalPalette) => void;
  onExplodedChange: (val: number) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onRunPowerTest: () => void;
  onToggleDock: () => void;
  onToggleNotes: () => void;
  onUpdateNotebook: (next: DeviceTechnicianNotebook) => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onEnterFullscreenLandscape: () => void;
  onBackToMenu: () => void;
  onRestartDevice: () => void;
  onClosePowerTest: () => void;
}

const TOOL_ICONS: Record<ToolId, typeof Eye> = {
  inspect: Eye,
  screwdriver: Wrench,
  safety: ShieldCheck,
  multimeter: Gauge,
  solder: Flame,
  thermal: Droplets,
  thermal_cam: Thermometer,
};

export function WorkbenchHud({
  deviceCase,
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
  onSelectTool,
  onMultimeterModeChange,
  onThermalPaletteChange,
  onExplodedChange,
  onCameraPreset,
  onRunPowerTest,
  onToggleDock,
  onToggleNotes,
  onUpdateNotebook,
  onOpenSettings,
  onOpenGuide,
  onEnterFullscreenLandscape,
  onBackToMenu,
  onRestartDevice,
  onClosePowerTest,
}: WorkbenchHudProps) {
  const totalNoteCount = notebook.faultyParts.length + notebook.repairSequence.length;
  const totalSteps = deviceCase.steps.length;
  const activeStep = deviceCase.steps[currentStepIndex] ?? null;
  const isCompleted = currentStepIndex >= totalSteps;
  const isReadyForPowerTest = activeStep?.actionKind === 'power_test';
  const inspectedPart = hoveredPart ?? selectedPart;

  const toastClasses =
    toast?.tone === 'danger'
      ? 'border-red-500/60 bg-[#2a1215] text-red-100'
      : toast?.tone === 'warning'
        ? 'border-amber-500/60 bg-[#271d0f] text-amber-100'
        : toast?.tone === 'success'
          ? 'border-emerald-500/60 bg-[#0e261d] text-emerald-100'
          : 'border-sky-500/50 bg-[#101c2d] text-sky-100';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between h-dvh overflow-hidden">
      {/* WebGL Context Lost Banner */}
      {contextLost && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6">
          <div className="max-w-md rounded-xl border border-slate-700 bg-[#111824] p-5 text-center space-y-2.5">
            <h2 className="font-display text-lg font-bold text-amber-400">
              Konteks WebGL Terputus
            </h2>
            <p className="text-xs text-slate-300">
              Driver grafis sedang memulihkan tampilan 3D. Jika terus berulang, turunkan Kualitas
              Grafik ke Rendah di Pengaturan FPS.
            </p>
          </div>
        </div>
      )}

      {/* TOP BAR + COMPACT ACTIVE STEP STRIP */}
      <div className="safe-px flex flex-col items-center gap-1.5 pt-2">
        <header className="pointer-events-auto flex w-full max-w-6xl items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0e141f]/95 px-3 py-1.5 shadow-lg">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={onBackToMenu}
              className="flex items-center gap-1 rounded-lg bg-slate-800/90 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors shrink-0"
              title="Kembali ke Daftar Perangkat"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Daftar</span>
            </button>
            <div className="flex items-baseline gap-2 min-w-0">
              <div className="truncate font-display text-xs sm:text-sm font-bold text-slate-100">
                {deviceCase.name}
              </div>
              <div className="font-mono-tabular text-[11px] text-slate-400 whitespace-nowrap shrink-0 flex items-center gap-1.5">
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
                  title="Batas kesalahan sebelum litar pintas (maks 5 kali)"
                >
                  · Kesalahan {mistakeCount}/{maxMistakes}
                </span>
                {settings.showFpsCounter && (
                  <span className="text-emerald-400">· {telemetry.fps} FPS</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onEnterFullscreenLandscape}
              className="hidden sm:flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              title="Skrin Penuh Landskap"
            >
              <Maximize2 className="h-3.5 w-3.5 text-emerald-400" />
            </button>
            <button
              onClick={onToggleNotes}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                notesOpen
                  ? 'border-red-500/60 bg-red-500/20 text-red-100'
                  : 'border-slate-700 bg-slate-800/90 text-slate-200 hover:bg-slate-700'
              }`}
              title="Buku Catatan Teknisi (N)"
            >
              <NotebookPen className="h-3.5 w-3.5 text-red-400" />
              <span>Catatan{totalNoteCount > 0 ? ` (${totalNoteCount})` : ''}</span>
            </button>
            <button
              onClick={onOpenGuide}
              className="flex items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Panduan Real-Life</span>
              <span className="sm:hidden">Panduan</span>
            </button>
            <button
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <MonitorCog className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">FPS &amp; Grafik</span>
              <span className="sm:hidden">FPS</span>
            </button>
          </div>
        </header>

        {/* Compact Active Step Guide Strip (Fits tightly in landscape) */}
        <div className="pointer-events-auto w-full max-w-4xl rounded-xl border border-slate-800 bg-[#0e141f]/94 px-3 py-1.5 shadow-md">
          {isCompleted ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold truncate">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  Perbaikan selesai! Bebas inspeksi 3D atau ukur komponen.
                </span>
              </div>
              <button
                onClick={onRestartDevice}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 shrink-0"
              >
                Ulangi
              </button>
            </div>
          ) : activeStep ? (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold text-amber-300 truncate">
                  <span>
                    Langkah {currentStepIndex + 1}: {activeStep.title}
                  </span>
                  <span className="text-sky-300 font-medium">
                    · {TOOL_INFO.find((t) => t.id === activeStep.requiredTool)?.shortName}
                    {activeStep.requiredMultimeterMode &&
                      ` (${activeStep.requiredMultimeterMode.replace('_', ' ').toUpperCase()})`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-200 leading-tight truncate">
                  {activeStep.instruction}
                </p>
              </div>
              <div className="hidden lg:block max-w-xs truncate text-[11px] text-slate-400 shrink-0">
                Tip: {activeStep.realLifeTip}
              </div>
            </div>
          ) : null}
        </div>

        {/* Feedback Toast */}
        {toast && (
          <div
            className={`pointer-events-auto max-w-xl rounded-lg border px-3 py-1.5 text-[11px] sm:text-xs font-medium shadow-lg ${toastClasses}`}
          >
            {toast.message}
          </div>
        )}
      </div>

      {/* MIDDLE LEFT/RIGHT CORNERS ONLY (Center 3D Viewport stays 100% open) */}
      <div className="safe-px flex items-end justify-between gap-3 py-1">
        {/* Component Inspector Readout (Bottom-Left on wide screens) */}
        <div className="hidden lg:block">
          {inspectedPart && (
            <div className="pointer-events-auto w-64 rounded-xl border border-slate-800 bg-[#0e141f]/95 p-3 shadow-xl text-xs space-y-1">
              <div className="text-[10px] font-medium text-amber-400">
                {inspectedPart.category}
              </div>
              <div className="font-display text-xs font-bold text-slate-100 leading-tight">
                {inspectedPart.name}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                {inspectedPart.functionDesc}
              </p>
              <div className="border-t border-slate-800 pt-1 text-[10px] text-sky-300/90 leading-snug line-clamp-2">
                Cek Nyata: {inspectedPart.realLifeCheck}
              </div>
            </div>
          )}
        </div>

        {/* Digital Multimeter or Thermal Camera IR Live Panel (Bottom-Right) */}
        <div className={`ml-auto transition-transform ${notesOpen ? 'md:mr-[388px]' : ''}`}>
          {currentTool === 'multimeter' && (
            <MultimeterWidget
              mode={multimeterMode}
              probe={multimeterProbe}
              onModeChange={onMultimeterModeChange}
            />
          )}
          {currentTool === 'thermal_cam' && (
            <ThermalCameraWidget
              probe={thermalProbe}
              onPaletteChange={onThermalPaletteChange}
            />
          )}
        </div>
      </div>

      {/* COLLAPSIBLE BOTTOM WORKBENCH DOCK */}
      <div className="safe-px safe-pb flex flex-col items-center">
        <button
          onClick={onToggleDock}
          className="pointer-events-auto mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700/80 bg-[#0e141f]/95 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300 hover:text-white transition-colors"
          title="Shortcut tombol H"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3 w-3" />
              Alat (H)
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" />
              Sembunyikan (H)
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-[1040px] rounded-xl border border-slate-700/80 bg-[#0e141f]/96 p-2 shadow-2xl space-y-1.5">
            {/* Row 1: All 7 Workbench Tools in Single Compact Landscape Row */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {TOOL_INFO.map((tool) => {
                const Icon = TOOL_ICONS[tool.id];
                const active = currentTool === tool.id;
                const isSuggested = activeStep?.requiredTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    onClick={() => onSelectTool(tool.id)}
                    title={`${tool.name} (${tool.key}) — ${tool.desc}`}
                    className={`flex items-center justify-center sm:justify-start gap-1.5 rounded-lg border px-1.5 sm:px-2.5 py-1.5 text-left transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                        : isSuggested
                          ? 'border-sky-500/60 bg-sky-500/10 text-sky-100 hover:bg-sky-500/20'
                          : 'border-slate-800 bg-[#141c2b] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                    <div className="min-w-0 hidden min-[480px]:block">
                      <div className="truncate text-[10px] sm:text-[11px] font-semibold leading-tight">
                        {tool.shortName}
                      </div>
                      <div className="hidden md:block font-mono-tabular text-[9px] text-slate-400">
                        [{tool.key}]
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Row 2: Exploded View Slider + Camera Presets + Power Test CTA */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-1.5">
              <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                <Layers className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="text-[10px] sm:text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  Lapisan 3D
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(explodedAmount * 100)}
                  onChange={(e) => onExplodedChange(Number(e.target.value) / 100)}
                  className="bench-slider flex-1 max-w-[140px]"
                  aria-label="Buka Lapisan 3D"
                />
                <span className="font-mono-tabular text-[10px] text-slate-400 w-8 text-right">
                  {Math.round(explodedAmount * 100)}%
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'overview', label: 'Utama' },
                    { id: 'top', label: 'Atas' },
                    { id: 'macro', label: 'Makro' },
                  ] as const
                ).map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => onCameraPreset(cam.id)}
                    className="rounded-lg border border-slate-800 bg-[#141c2b] px-2 py-1 text-[10px] sm:text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    {cam.label}
                  </button>
                ))}

                <button
                  onClick={onRunPowerTest}
                  className={`flex items-center gap-1 rounded-lg px-2.5 sm:px-3 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    isReadyForPowerTest
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  Uji Nyala
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* POWER TEST COMPLETION REPORT MODAL */}
      {powerTestOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-xl border border-emerald-500/40 bg-[#111824] p-5 shadow-2xl space-y-3.5 text-slate-100">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-emerald-400">
                  Uji Fungsi &amp; Diagnostik Lulus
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

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                onClick={onClosePowerTest}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Lihat Hasil 3D
              </button>
              <button
                onClick={onBackToMenu}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                Pilih Perangkat Lain
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REPAIR FAILED (5 MISTAKES SHORT-CIRCUIT SPARK) MODAL */}
      {repairFailed && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-red-500/60 bg-[#140e12] p-5 shadow-2xl space-y-3.5 text-slate-100">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/20 text-red-400 shrink-0">
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-red-400">
                  Litar Pintas / Kerosakan Berlaku ({mistakeCount}/{maxMistakes})
                </div>
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  Pembaikan Gagal — Komponen Terbakar!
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
              Dalam dunia nyata, kesalahan berulang seperti menyentuh kapasitor bermuatan, salah
              mode multimeter, atau salah alat saat komponen berarus dapat menyebabkan percikan
              api (spark) dan merusak jalur PCB.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                onClick={onBackToMenu}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Menu Awal
              </button>
              <button
                onClick={onRestartDevice}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ulangi Pembaikan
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
        selectedPart={selectedPart}
        multimeterProbe={multimeterProbe}
        onUpdateNotebook={onUpdateNotebook}
        onClose={onToggleNotes}
      />
    </div>
  );
}
