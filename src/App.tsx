import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { DEVICE_CASES, TOOL_INFO } from './data/devices';
import { RepairSceneEngine } from './engine/RepairSceneEngine';
import { DeviceSelectScreen } from './components/DeviceSelectScreen';
import { RealLifeGuideModal } from './components/RealLifeGuideModal';
import { SettingsModal } from './components/SettingsModal';
import { WorkbenchHud } from './components/WorkbenchHud';
import {
  CameraPreset,
  CareerProgress,
  DEFAULT_REPAIR_SETTINGS,
  DeviceId,
  DeviceTechnicianNotebook,
  MultimeterMode,
  MultimeterProbeState,
  PartSpec,
  PerformanceTelemetry,
  RepairSettings,
  ThermalPalette,
  ThermalProbeState,
  ToolId,
} from './types/repair';

const SETTINGS_STORAGE_KEY = 'bengkel_elektronika_settings_v1';
const CAREER_STORAGE_KEY = 'bengkel_elektronika_career_v1';
const NOTES_STORAGE_KEY = 'rfz_technician_notes_v1';

function createEmptyNotebook(): DeviceTechnicianNotebook {
  return {
    faultyParts: [],
    repairSequence: [],
    memo: '',
    updatedAt: new Date().toISOString(),
  };
}

function loadAllNotebooks(): Partial<Record<DeviceId, DeviceTechnicianNotebook>> {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<DeviceId, DeviceTechnicianNotebook>>;
  } catch {
    return {};
  }
}

function loadSettings(): RepairSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_REPAIR_SETTINGS };
    const p = JSON.parse(raw) as Partial<RepairSettings>;
    return {
      graphicsQuality:
        p.graphicsQuality === 'low' || p.graphicsQuality === 'medium' || p.graphicsQuality === 'high'
          ? p.graphicsQuality
          : DEFAULT_REPAIR_SETTINGS.graphicsQuality,
      fpsLimit:
        p.fpsLimit === 30 || p.fpsLimit === 60 || p.fpsLimit === 120 || p.fpsLimit === 0
          ? p.fpsLimit
          : DEFAULT_REPAIR_SETTINGS.fpsLimit,
      shadowsEnabled:
        typeof p.shadowsEnabled === 'boolean'
          ? p.shadowsEnabled
          : DEFAULT_REPAIR_SETTINGS.shadowsEnabled,
      particlesEnabled:
        typeof p.particlesEnabled === 'boolean'
          ? p.particlesEnabled
          : DEFAULT_REPAIR_SETTINGS.particlesEnabled,
      renderScale:
        typeof p.renderScale === 'number' && p.renderScale >= 0.7 && p.renderScale <= 1.5
          ? p.renderScale
          : DEFAULT_REPAIR_SETTINGS.renderScale,
      showFpsCounter:
        typeof p.showFpsCounter === 'boolean'
          ? p.showFpsCounter
          : DEFAULT_REPAIR_SETTINGS.showFpsCounter,
      soundEnabled:
        typeof p.soundEnabled === 'boolean'
          ? p.soundEnabled
          : DEFAULT_REPAIR_SETTINGS.soundEnabled,
    };
  } catch {
    return { ...DEFAULT_REPAIR_SETTINGS };
  }
}

function loadCareer(): CareerProgress {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return { completedDevices: {}, totalRepairs: 0 };
    const p = JSON.parse(raw) as Partial<CareerProgress>;
    return {
      completedDevices: p.completedDevices ?? {},
      totalRepairs: typeof p.totalRepairs === 'number' ? p.totalRepairs : 0,
    };
  } catch {
    return { completedDevices: {}, totalRepairs: 0 };
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RepairSceneEngine | null>(null);

  const [inWorkbench, setInWorkbench] = useState(false);
  const [activeDeviceId, setActiveDeviceId] = useState<DeviceId>('smartphone');
  const [settings, setSettings] = useState<RepairSettings>(() => loadSettings());
  const [career, setCareer] = useState<CareerProgress>(() => loadCareer());
  const [notebooks, setNotebooks] = useState<Partial<Record<DeviceId, DeviceTechnicianNotebook>>>(() =>
    loadAllNotebooks(),
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [powerTestOpen, setPowerTestOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
  );
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [currentTool, setCurrentTool] = useState<ToolId>('inspect');
  const [multimeterMode, setMultimeterMode] = useState<MultimeterMode>('dc_volts');
  const [explodedAmount, setExplodedAmount] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [repairFailed, setRepairFailed] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  const [hoveredPart, setHoveredPart] = useState<PartSpec | null>(null);
  const [selectedPart, setSelectedPart] = useState<PartSpec | null>(null);
  const [multimeterProbe, setMultimeterProbe] = useState<MultimeterProbeState>({
    mode: 'dc_volts',
    partName: null,
    reading: null,
    timestamp: 0,
  });
  const [thermalProbe, setThermalProbe] = useState<ThermalProbeState>({
    partId: null,
    partName: null,
    spotTempC: 25.4,
    maxBoardTempC: 25.4,
    ambientTempC: 25.4,
    status: 'normal',
    diagnosis: 'Arahkan kursor ke komponen PCB untuk memindai suhu inframerah.',
    palette: 'ironbow',
    timestamp: 0,
  });

  const [telemetry, setTelemetry] = useState<PerformanceTelemetry>({
    fps: 60,
    frameMs: 16.7,
    isSoftwareGl: false,
    gpuName: 'WebGL2',
  });

  const [toast, setToast] = useState<{
    tone: 'info' | 'success' | 'warning' | 'danger';
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  const showToast = useCallback(
    (tone: 'info' | 'success' | 'warning' | 'danger', message: string) => {
      setToast({ tone, message });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4200);
    },
    [],
  );

  // Track viewport orientation cleanly
  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (!portrait) {
        setPortraitDismissed(false);
      }
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const handleEnterFullscreenLandscape = useCallback(async () => {
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
      }
      const orientationApi = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientationApi?.lock) {
        await orientationApi.lock('landscape').catch(() => {});
      }
    } catch {
      // Browser may disallow orientation lock outside fullscreen/PWA
    }
  }, []);

  // Save settings
  const handleSettingsChange = useCallback((next: RepairSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    engineRef.current?.applySettings(next);
  }, []);

  // Mount Three.js engine once when entering workbench
  useEffect(() => {
    if (!inWorkbench || !canvasMountRef.current) return;

    const engine = new RepairSceneEngine(canvasMountRef.current, activeDeviceId, settings, {
      onTelemetry: (t) => setTelemetry(t),
      onPartHover: (part) => setHoveredPart(part),
      onPartSelected: (part) => setSelectedPart(part),
      onMultimeterProbe: (probe) => setMultimeterProbe(probe),
      onThermalProbe: (probe) => setThermalProbe(probe),
      onStepCompleted: (nextIdx) => setCurrentStepIndex(nextIdx),
      onFeedbackToast: (tone, msg) => showToast(tone, msg),
      onMistake: (count) => setMistakeCount(count),
      onRepairFailed: (reason) => {
        setRepairFailed(true);
        setFailureReason(reason);
      },
      onPowerTestComplete: () => {
        setPowerTestOpen(true);
        const elapsedSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
        const mistakes = engine.getSafetyMistakes();
        setCareer((prev) => {
          const prevRecord = prev.completedDevices[activeDeviceId];
          const next: CareerProgress = {
            totalRepairs: prev.totalRepairs + 1,
            completedDevices: {
              ...prev.completedDevices,
              [activeDeviceId]: {
                completedAt: new Date().toISOString(),
                bestTimeSec: prevRecord ? Math.min(prevRecord.bestTimeSec, elapsedSec) : elapsedSec,
                safetyMistakes: mistakes,
              },
            },
          };
          try {
            localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      },
      onContextLost: (lost) => setContextLost(lost),
    });

    engineRef.current = engine;
    sessionStartRef.current = Date.now();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inWorkbench]);

  // Keyboard shortcuts in workbench (1-6 tools, H dock toggle, R reset camera, N notebook)
  useEffect(() => {
    if (!inWorkbench) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen || guideOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const toolMatch = TOOL_INFO.find((t) => t.key === e.key);
      if (toolMatch) {
        setCurrentTool(toolMatch.id);
        engineRef.current?.setTool(toolMatch.id);
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'n' || e.key === 'N') {
        setNotesOpen((n) => !n);
      } else if (e.key === 'r' || e.key === 'R') {
        engineRef.current?.setCameraPreset('overview');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inWorkbench, settingsOpen, guideOpen]);

  const handleSelectDevice = useCallback((id: DeviceId) => {
    setActiveDeviceId(id);
    setCurrentStepIndex(0);
    setCurrentTool('inspect');
    setExplodedAmount(0);
    setHoveredPart(null);
    setSelectedPart(null);
    setPowerTestOpen(false);
    setMistakeCount(0);
    setRepairFailed(false);
    setFailureReason(null);
    setToast(null);
    setMultimeterProbe({ mode: 'dc_volts', partName: null, reading: null, timestamp: 0 });
    sessionStartRef.current = Date.now();
    if (engineRef.current) {
      engineRef.current.loadDevice(id);
      engineRef.current.setTool('inspect');
    } else {
      setInWorkbench(true);
    }
  }, []);

  const handleSelectTool = useCallback((tool: ToolId) => {
    setCurrentTool(tool);
    engineRef.current?.setTool(tool);
  }, []);

  const handleMultimeterModeChange = useCallback((mode: MultimeterMode) => {
    setMultimeterMode(mode);
    engineRef.current?.setMultimeterMode(mode);
  }, []);

  const handleThermalPaletteChange = useCallback((palette: ThermalPalette) => {
    engineRef.current?.setThermalPalette(palette);
  }, []);

  const handleExplodedChange = useCallback((val: number) => {
    setExplodedAmount(val);
    engineRef.current?.setExplodedView(val);
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleRunPowerTest = useCallback(() => {
    engineRef.current?.runPowerTest();
  }, []);

  const handleRestartDevice = useCallback(() => {
    handleSelectDevice(activeDeviceId);
  }, [activeDeviceId, handleSelectDevice]);

  const handleUpdateNotebook = useCallback(
    (nextNotebook: DeviceTechnicianNotebook) => {
      setNotebooks((prev) => {
        const updated = { ...prev, [activeDeviceId]: nextNotebook };
        try {
          localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // ignore storage quota
        }
        return updated;
      });
    },
    [activeDeviceId],
  );

  const activeDeviceCase = DEVICE_CASES[activeDeviceId];
  const activeNotebook = notebooks[activeDeviceId] ?? createEmptyNotebook();

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0b0f17]">
      {/* Isolated WebGL Canvas Mount */}
      {inWorkbench && <div ref={canvasMountRef} className="fixed inset-0 z-0" />}

      {/* Device Selection Home Screen */}
      {!inWorkbench && (
        <DeviceSelectScreen
          career={career}
          settings={settings}
          onSelectDevice={handleSelectDevice}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onEnterFullscreenLandscape={handleEnterFullscreenLandscape}
        />
      )}

      {/* 3D Workbench HUD */}
      {inWorkbench && (
        <WorkbenchHud
          deviceCase={activeDeviceCase}
          currentStepIndex={currentStepIndex}
          currentTool={currentTool}
          multimeterMode={multimeterMode}
          multimeterProbe={multimeterProbe}
          thermalProbe={thermalProbe}
          explodedAmount={explodedAmount}
          dockCollapsed={dockCollapsed}
          hoveredPart={hoveredPart}
          selectedPart={selectedPart}
          toast={toast}
          powerTestOpen={powerTestOpen}
          telemetry={telemetry}
          settings={settings}
          contextLost={contextLost}
          notesOpen={notesOpen}
          notebook={activeNotebook}
          mistakeCount={mistakeCount}
          maxMistakes={5}
          repairFailed={repairFailed}
          failureReason={failureReason}
          onSelectTool={handleSelectTool}
          onMultimeterModeChange={handleMultimeterModeChange}
          onThermalPaletteChange={handleThermalPaletteChange}
          onExplodedChange={handleExplodedChange}
          onCameraPreset={handleCameraPreset}
          onRunPowerTest={handleRunPowerTest}
          onToggleDock={() => setDockCollapsed((c) => !c)}
          onToggleNotes={() => setNotesOpen((n) => !n)}
          onUpdateNotebook={handleUpdateNotebook}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onEnterFullscreenLandscape={handleEnterFullscreenLandscape}
          onBackToMenu={() => {
            setPowerTestOpen(false);
            setNotesOpen(false);
            setMistakeCount(0);
            setRepairFailed(false);
            setFailureReason(null);
            setInWorkbench(false);
          }}
          onRestartDevice={handleRestartDevice}
          onClosePowerTest={() => setPowerTestOpen(false)}
        />
      )}

      {/* Portrait Orientation Prompt Overlay (Guides to Landscape Mode) */}
      {isPortrait && !portraitDismissed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f17]/96 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-slate-700 bg-[#111824] p-6 space-y-4 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Smartphone className="h-8 w-8 rotate-90" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-bold text-slate-100">
                Putar ke Mode Landskap
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Meja servis 3D dirancang untuk tampilan mendatar (landskap) agar seluruh komponen
                PCB dan alat ukur muat penuh di skrin.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={handleEnterFullscreenLandscape}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <Maximize2 className="h-4 w-4" />
                Kunci Skrin Penuh Landskap
              </button>
              <button
                onClick={() => setPortraitDismissed(true)}
                className="w-full rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
              >
                Tetap Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FPS & Graphics Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        telemetry={telemetry}
        onChange={handleSettingsChange}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Real-Life Technician Guide Modal */}
      <RealLifeGuideModal
        open={guideOpen}
        deviceCase={activeDeviceCase}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
}
