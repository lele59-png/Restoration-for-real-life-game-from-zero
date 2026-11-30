export type DeviceId = 'smartphone' | 'laptop' | 'psu' | 'monitor' | 'amplifier';

export type ToolId =
  | 'inspect'
  | 'screwdriver'
  | 'safety'
  | 'multimeter'
  | 'solder'
  | 'thermal'
  | 'thermal_cam';

export type ThermalPalette = 'ironbow' | 'lava' | 'arctic';

export type MultimeterMode =
  | 'dc_volts'
  | 'resistance'
  | 'continuity'
  | 'capacitance';

export type CameraPreset = 'overview' | 'top' | 'macro' | 'angle';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type FpsLimitOption = 30 | 60 | 120 | 0; // 0 = Unlimited

export interface RepairSettings {
  graphicsQuality: GraphicsQuality;
  fpsLimit: FpsLimitOption;
  shadowsEnabled: boolean;
  particlesEnabled: boolean;
  renderScale: number; // 0.75, 1.0, 1.25, 1.5
  showFpsCounter: boolean;
  soundEnabled: boolean;
}

export const DEFAULT_REPAIR_SETTINGS: RepairSettings = {
  graphicsQuality: 'medium',
  fpsLimit: 60,
  shadowsEnabled: true,
  particlesEnabled: true,
  renderScale: 1.0,
  showFpsCounter: true,
  soundEnabled: true,
};

export interface MultimeterReading {
  display: string;
  unit: string;
  isBeep: boolean;
  status: 'normal' | 'fault' | 'danger' | 'open';
  interpretation: string;
}

export interface PartSpec {
  id: string;
  name: string;
  category:
    | 'Casing & Sekrup'
    | 'Keselamatan & Daya'
    | 'PCB & IC'
    | 'Kapasitor & Fuse'
    | 'Pendingin & Termal'
    | 'Display & Audio';
  functionDesc: string;
  realLifeCheck: string;
  safetyWarning?: string;
  faultSymptom?: string;
  explodedOffset: [number, number, number];
  isScrew?: boolean;
  isCover?: boolean;
  requiresDischargeBeforeTouch?: boolean;
  requiresBatteryDisconnect?: boolean;
  readings: {
    healthy: Record<MultimeterMode, MultimeterReading>;
    faulty?: Record<MultimeterMode, MultimeterReading>;
  };
}

export type StepActionKind =
  | 'safety_esd'
  | 'safety_discharge'
  | 'disconnect_battery'
  | 'unscrew'
  | 'remove_cover'
  | 'measure_multimeter'
  | 'clean_thermal'
  | 'apply_thermal'
  | 'desolder_replace'
  | 'reflow_solder'
  | 'reinstall_cover'
  | 'fasten_screws'
  | 'power_test';

export interface RepairStep {
  id: string;
  title: string;
  actionKind: StepActionKind;
  requiredTool: ToolId;
  requiredMultimeterMode?: MultimeterMode;
  targetPartIds: string[];
  instruction: string;
  realLifeTip: string;
  safetyNote?: string;
}

export interface RealLifeGuideSection {
  title: string;
  summary: string;
  bullets: string[];
}

export interface DeviceCase {
  id: DeviceId;
  name: string;
  subtitle: string;
  difficulty: 'Pemula' | 'Menengah' | 'Lanjutan';
  estimatedMinutes: string;
  realLifeSymptom: string;
  rootCause: string;
  safetyBrief: string;
  toolsSummary: string[];
  parts: Record<string, PartSpec>;
  steps: RepairStep[];
  realLifeGuide: RealLifeGuideSection[];
  powerTestResult: {
    title: string;
    metrics: Array<{ label: string; before: string; after: string }>;
    summary: string;
  };
}

export interface PerformanceTelemetry {
  fps: number;
  frameMs: number;
  isSoftwareGl: boolean;
  gpuName: string;
}

export interface MultimeterProbeState {
  mode: MultimeterMode;
  partName: string | null;
  reading: MultimeterReading | null;
  timestamp: number;
}

export interface ThermalProbeState {
  partId: string | null;
  partName: string | null;
  spotTempC: number;
  maxBoardTempC: number;
  ambientTempC: number;
  status: 'normal' | 'warm' | 'hotspot' | 'cover_blocked';
  diagnosis: string;
  palette: ThermalPalette;
  timestamp: number;
}

export interface CareerProgress {
  completedDevices: Partial<Record<DeviceId, { completedAt: string; bestTimeSec: number; safetyMistakes: number }>>;
  totalRepairs: number;
}

export type PartNoteStatus = 'rusak' | 'cek' | 'diperbaiki';

export interface FaultyPartNote {
  id: string;
  partName: string;
  observation: string;
  status: PartNoteStatus;
  createdAt: string;
}

export interface RepairOrderNote {
  id: string;
  text: string;
  done: boolean;
}

export interface DeviceTechnicianNotebook {
  faultyParts: FaultyPartNote[];
  repairSequence: RepairOrderNote[];
  memo: string;
  updatedAt: string;
}

