import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ActionProgressState,
  CabinetDrawerId,
  CabinetPromptState,
  CameraPreset,
  DeviceId,
  DeviceCase,
  DevicePowerState,
  DIFFICULTY_PROFILES,
  HotAirSettings,
  JournalMilestoneKind,
  JumperGaugeId,
  JumperWireState,
  LeadTrimState,
  MultimeterMode,
  MultimeterProbeState,
  PartMountKind,
  PartSpec,
  PcbState,
  PerformanceTelemetry,
  PhoneFaultType,
  PhoneModelId,
  PowerTestProgressState,
  RepairDifficulty,
  RepairHint,
  RepairJournalMilestoneEvent,
  RepairSettings,
  RepairStep,
  ScrubCleanState,
  SolderThermalState,
  SparePartId,
  SparePartStockEntry,
  StepActionKind,
  StepSubTargetProgress,
  ThermalPalette,
  ThermalProbeState,
  ToolId,
  ToolMaintenanceState,
  VisualCheckPoint,
} from '../types/repair';
import { getRequiredJumperGauge, getTraceLineLabel } from '../data/phoneFaults';
import { createRoundedSlabGeo } from './geoUtils';
import { getPartMountKind, THT_PART_IDS } from '../data/devices';
import {
  createDefaultToolMaintenanceState,
  TOOL_MAINTENANCE_SPECS,
} from '../data/toolMaintenance';
import {
  getDefaultPhoneModelForDevice,
  getPhoneModelSpec,
  isSmartphoneDevice,
} from '../data/phoneModels';
import { getRequiredSparePartForStep, SPARE_PART_MAP } from '../data/spareParts';
import { getLocalizedDeviceCase, getLocalizedSparePart } from '../i18n/deviceLocalization';
import { getDifficultyProfiles, getLocalizedToolInfo, getUiText } from '../i18n/translations';
import { buildDeviceModel, BuiltDeviceAssembly } from './deviceModels';
import {
  ComponentCabinetRig,
  getDrawerForSparePart,
  getDrawerTitle,
} from './componentCabinet';
import { ServiceToolRackRig } from './serviceToolRack';
import { getPartProcessCoordinates, PartProcessCoordinates } from './partPinTargets';
import { createESDMatTexture } from './textures';
import { getGpuProbeInfo } from './gpuProbe';
import { RepairParticleSystem } from './particles';
import { repairAudio } from './audio';
import { WorkbenchToolRig } from './toolRig';
import {
  ComputedThermalSnapshot,
  computeThermalSnapshot,
  createThermalMaterial,
} from './thermalCamera';

// Reusable math objects (Zero GC in render loop)
const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _seqPosA = new THREE.Vector3();
const _seqPosB = new THREE.Vector3();

interface ActiveActionSequence {
  kind:
    | 'measure_multimeter'
    | 'desolder_replace'
    | 'reflow_solder'
    | 'clean_thermal'
    | 'apply_thermal'
    | 'unscrew'
    | 'fasten_screws'
    | 'safety_discharge'
    | 'spudger_toggle'
    | 'open_phone_cover'
    | 'apply_glue'
    | 'close_phone_cover'
    | 'pull_excess_trace'
    | 'apply_epoxy';
  stepId: string;
  actionKind: StepActionKind;
  partId: string;
  partName: string;
  tool: ToolId;
  elapsed: number;
  duration: number;
  coords: PartProcessCoordinates;
  screwPositions: THREE.Vector3[];
  stageFlags: {
    blackTouched?: boolean;
    redTouched?: boolean;
    meterReadEmitted?: boolean;
    installTriggered?: boolean;
    pasteApplied?: boolean;
    heated?: boolean;
    coverLifted?: boolean;
    pressedCorners?: boolean;
    lastCornerIdx?: number;
    lastPinIndex?: number;
    lastScrewIndex?: number;
    lastSmokeTs?: number;
    lastSparkTs?: number;
    lastBrushTs?: number;
    lastGlueParticleTs?: number;
  };
  onComplete: () => void;
}

export interface EngineCallbacks {
  onTelemetry: (t: PerformanceTelemetry) => void;
  onPartHover: (part: PartSpec | null) => void;
  onPartSelected: (part: PartSpec | null) => void;
  onMultimeterProbe: (probe: MultimeterProbeState) => void;
  onThermalProbe: (probe: ThermalProbeState) => void;
  onPowerStateChange: (power: DevicePowerState) => void;
  onStepCompleted: (nextStepIndex: number) => void;
  onFeedbackToast: (tone: 'info' | 'success' | 'warning' | 'danger', message: string) => void;
  onMistake: (count: number, reason: string) => void;
  onRepairFailed: (reason: string) => void;
  onPowerTestComplete: () => void;
  onJournalMilestone: (event: RepairJournalMilestoneEvent) => void;
  onConsumeSparePart?: (req: {
    deviceId: DeviceId;
    stepId: string;
    actionKind: StepActionKind;
    targetPartId: string;
  }) => {
    ok: boolean;
    sparePartId: SparePartId | null;
    sparePartName?: string;
    unitPrice?: number;
  };
  onSparePartShortage?: (partId: SparePartId, partName: string, unitPrice: number) => void;
  onActionProgress?: (state: ActionProgressState | null) => void;
  onCabinetPromptChange?: (prompt: CabinetPromptState | null) => void;
  onCabinetOpenChange?: (isOpen: boolean) => void;
  onToolSelected?: (tool: ToolId) => void;
  onSolderThermalState?: (state: SolderThermalState | null) => void;
  onJumperWireState?: (state: JumperWireState | null) => void;
  onLeadTrimState?: (state: LeadTrimState | null) => void;
  onScrubState?: (state: ScrubCleanState | null) => void;
  onToolWear?: (toolId: ToolId, drainAmount: number) => void;
  onToolUnavailable?: (toolId: ToolId, reason: 'battery_empty' | 'broken') => void;
  onPowerTestProgress?: (state: PowerTestProgressState | null) => void;
  onAnalysisStateChange?: (completed: boolean) => void;
  onAnalysisFlipChange?: (flipped: boolean) => void;
  onPcbStateChange?: (state: PcbState) => void;
  onMultimeterModeChange?: (mode: MultimeterMode) => void;
  onSubTargetProgress?: (progress: StepSubTargetProgress | null) => void;
  onContextLost: (lost: boolean) => void;
  onReady?: () => void;
}

export class RepairSceneEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private deskGroup!: THREE.Group;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private particles!: RepairParticleSystem;
  private toolRig!: WorkbenchToolRig;
  private cabinet!: ComponentCabinetRig;
  private toolRack!: ServiceToolRackRig;

  private isSoftwareGl = false;
  private gpuName = 'WebGL2 GPU';
  private settings: RepairSettings;
  private difficulty: RepairDifficulty = 'normal';

  private deviceId: DeviceId = 'smartphone_android';
  private phoneModelId?: PhoneModelId;
  private phoneFault?: PhoneFaultType;
  private assembly: BuiltDeviceAssembly | null = null;

  private currentTool: ToolId = 'inspect';
  private multimeterMode: MultimeterMode = 'dc_volts';
  private explodedTarget = 0;
  private explodedCurrent = 0;

  // Repair simulation state
  private currentStepIndex = 0;
  private esdProtected = false;
  private batteryDisconnected = false;
  private hvDischarged = false;
  private cleanedParts = new Set<string>();
  private repairedParts = new Set<string>();
  private poweredOn = false;
  private safetyMistakes = 0;
  private mistakeCount = 0;
  private maxMistakes = 5;
  private repairFailed = false;
  private paidConsumableSteps = new Set<string>();
  private stagedStepPartKeys = new Set<string>();
  private inventoryStock: Partial<Record<SparePartId, SparePartStockEntry>> = {};
  private activeSequence: ActiveActionSequence | null = null;
  private lastActionProgressEmit = 0;
  private glueApplied = false;
  private displayFlipCurrent = 0;
  private displayFlipTarget = 0;
  private pcbOpenTarget = 0;
  private pcbOpenCurrent = 0;
  private pcbFlipTarget = 0;
  private pcbFlipCurrent = 0;
  private pendingPinRefocus: 'solder' | 'trim' | null = null;
  private analysisCompleted = false;
  private analysisFocusPoint: VisualCheckPoint | null = null;
  private analysisMarkerGroup!: THREE.Group;
  private analysisMarkerOuter!: THREE.Mesh;
  private analysisMarkerInner!: THREE.Mesh;
  private powerTestState: {
    active: boolean;
    phase: PowerTestProgressState['phase'];
    cableConnected: boolean;
    cableProgress: number;
    powerPressed: boolean;
    bootProgress: number;
    railChecked: boolean;
    functionChecked: boolean;
    thermalChecked: boolean;
  } | null = null;
  private lastPowerTestEmitTs = 0;

  // Interactive motion-based scrub cleaning state
  private scrubProgressByPart = new Map<string, number>();
  private interactiveScrub: {
    stepId: string;
    partId: string;
    partName: string;
    progress: number;
    lastX: number;
    lastY: number;
    lastTickAudioTs: number;
    lastParticleTs: number;
    lastUiEmitTs: number;
    lastRaycastTs: number;
    cachedOverPart: boolean;
    cachedBrushPoint: THREE.Vector3 | null;
    sweepPhase: number;
    mode: 'clean' | 'scrape';
    coords: PartProcessCoordinates;
  } | null = null;

  // Interactive component-pin thermal soldering session
  private solderSession: {
    stepId: string;
    partId: string;
    partName: string;
    mountKind: PartMountKind;
    upsideDown: boolean;
    parentGroup: THREE.Group | null;
    localPins: THREE.Vector3[];
    phase: 'desolder' | 'solder' | 'reflow' | 'tin_pad' | 'solder_jumper';
    pins: THREE.Vector3[];
    pinTempsC: number[];
    pinProgress: number[];
    pinSolderRemaining: number[];
    pinDone: boolean[];
    meltNotifiedPins: boolean[];
    activePinIndex: number;
    isTouching: boolean;
    overheatWarned: boolean;
    lastSmokeTs: number;
    lastSoundTs: number;
    lastUiEmitTs: number;
    coords: PartProcessCoordinates;
  } | null = null;

  // Interactive THT wire lead trimming session (Flush Cutter tool)
  private trimSession: {
    stepId: string;
    partId: string;
    partName: string;
    upsideDown: boolean;
    parentGroup: THREE.Group | null;
    localPins: THREE.Vector3[];
    pins: THREE.Vector3[];
    trimmedPins: boolean[];
    activePinIndex: number;
    trimLengthMm: number;
  } | null = null;
  private savedJointPartIds = new Set<string>();
  private selectedJumperGauge: JumperGaugeId = '0.02mm';
  private brokenTraceStage = 0;

  // Adjustable Hot Air Blower (858D) settings & Tool Maintenance state
  private hotAirSettings: HotAirSettings = { tempC: 350, airflow: 60 };
  private toolMaintenance: ToolMaintenanceState = createDefaultToolMaintenanceState();
  private freeHotAirHold: {
    partId: string;
    point: THREE.Vector3;
    lastParticleTs: number;
  } | null = null;
  private hotAirHighAirflowWarned = false;

  // Thermal Camera state
  private thermalPalette: ThermalPalette = 'ironbow';
  private thermalActive = false;
  private originalMeshMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private thermalPartMaterials = new Map<string, THREE.ShaderMaterial>();
  private thermalBaseMaterial: THREE.ShaderMaterial | null = null;
  private currentThermalSnapshot: ComputedThermalSnapshot | null = null;

  private hoveredPartId: string | null = null;
  private hoveredDrawerId: CabinetDrawerId | null = null;
  private hoveredRackTool: ToolId | null = null;
  private selectedPartId: string | null = null;
  private hintPulsePartId: string | null = null;
  private hintPulseUntilTs = 0;

  // Journal screenshot capture & session token
  private screenshotCanvas: HTMLCanvasElement | null = null;
  private journalSessionToken = 0;
  private journalTimers: number[] = [];

  // Camera transition state
  private camTransitionActive = false;

  // Loop, caching & FPS anti-lag pacing
  private rafId = 0;
  private timeoutId = 0;
  private disposed = false;
  private hasEmittedReady = false;
  private lastLoopTs = 0;
  private lastRenderTs = 0;
  private fpsWindowStart = 0;
  private fpsFrameCount = 0;
  private lastHoverRaycastTs = 0;
  private lastDragRaycastTs = 0;
  private cachedDeviceCase: DeviceCase | null = null;
  private cachedCaseKey = '';
  private lastHighlightSignature = '';
  private isMobileViewport = false;
  private lastViewportW = 0;
  private lastViewportH = 0;

  // Pointer drag tracking
  private pointerDownX = 0;
  private pointerDownY = 0;
  private delayedResizeTimer = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    initialDevice: DeviceId,
    initialSettings: RepairSettings,
    initialDifficulty: RepairDifficulty,
    callbacks: EngineCallbacks,
    initialPhoneModelId?: PhoneModelId,
    initialPhoneFault?: PhoneFaultType,
  ) {
    this.container = container;
    this.deviceId = initialDevice;
    this.phoneModelId = initialPhoneModelId;
    this.phoneFault = initialPhoneFault;
    this.settings = { ...initialSettings };
    this.difficulty = initialDifficulty;
    this.maxMistakes = DIFFICULTY_PROFILES[initialDifficulty].maxMistakes;
    this.callbacks = callbacks;

    this.detectSoftwareGl();
    this.initScene();
    this.loadDevice(initialDevice, initialDifficulty, initialPhoneModelId, initialPhoneFault);
    this.applySettings(this.settings);
    this.bindEvents();
    this.startLoop();
  }

  private getActiveDeviceCase(lang: RepairSettings['language'] = this.settings.language): DeviceCase {
    const key = `${lang}|${this.deviceId}|${this.phoneModelId ?? ''}|${this.phoneFault ?? ''}`;
    if (this.cachedDeviceCase && this.cachedCaseKey === key) {
      return this.cachedDeviceCase;
    }
    const localized = getLocalizedDeviceCase(
      this.deviceId,
      lang,
      this.phoneFault,
      this.phoneModelId,
    );
    this.cachedDeviceCase = localized;
    this.cachedCaseKey = key;
    return localized;
  }

  private detectSoftwareGl(): void {
    const probe = getGpuProbeInfo();
    this.isSoftwareGl = probe.isSoftwareGl;
    this.gpuName = probe.gpuName;
  }

  private initScene(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.isMobileViewport =
      (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0) ||
      Math.min(width, height) < 640;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.lastViewportW = width;
    this.lastViewportH = height;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d131f);
    this.scene.fog = new THREE.FogExp2(0x0d131f, 0.042);

    const aspect = width / Math.max(1, height);
    this.camera = new THREE.PerspectiveCamera(
      height < 460 ? 44 : aspect > 2.0 ? 43 : 42,
      aspect,
      0.1,
      80,
    );
    this.camera.position.set(0, 4.1, 4.3);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 0.36;
    this.controls.maxDistance = 9.5;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = 0.12;
    this.controls.target.set(0, 0.2, 0);
    this.controls.addEventListener('start', () => {
      this.camTransitionActive = false;
    });

    // Studio Reflection Environment (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    // 3-Point Warm/Cool Workbench Lighting Rig + Fast Overhead Soft Fill
    this.hemiLight = new THREE.HemisphereLight(0xc7dcff, 0x1e293b, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 1.95);
    this.keyLight.position.set(3.2, 6.2, 3.6);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 14;
    const d = 2.6;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0008;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.72);
    this.rimLight.position.set(-4.0, 3.4, -3.8);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xfff5e8, 0.5);
    this.fillLight.position.set(1.2, 4.8, 0.8);
    this.scene.add(this.fillLight);

    // Workbench Desk + Silicone ESD Anti-Static Mat
    this.deskGroup = new THREE.Group();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const deskMesh = new THREE.Mesh(
      createRoundedSlabGeo(16, 0.3, 12, 0.25, 0.04, 4),
      new THREE.MeshStandardMaterial({ color: 0x171d26, roughness: 0.82, metalness: 0.08 }),
    );
    deskMesh.position.y = -0.175;
    deskMesh.receiveShadow = true;
    this.deskGroup.add(deskMesh);

    const esdTex = createESDMatTexture(maxAniso);
    const matMesh = new THREE.Mesh(
      createRoundedSlabGeo(7.2, 0.025, 5.2, 0.14, 0.006, 4),
      new THREE.MeshStandardMaterial({
        map: esdTex,
        roughness: 0.86,
        metalness: 0.04,
      }),
    );
    matMesh.position.y = -0.0125;
    matMesh.receiveShadow = true;
    this.deskGroup.add(matMesh);

    // 10mm Brass/Nickel ESD Ground Snap Terminal & Coiled Grounding Cord on front-left of ESD mat
    const snapBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.125, 0.018, 24),
      new THREE.MeshStandardMaterial({ color: 0xb4b9c2, roughness: 0.28, metalness: 0.88 }),
    );
    snapBase.position.set(-3.15, 0.009, 2.18);
    this.deskGroup.add(snapBase);

    const snapStud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.026, 20),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.92 }),
    );
    snapStud.position.set(-3.15, 0.016, 2.18);
    this.deskGroup.add(snapStud);

    const esdWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.15, 0.018, 2.18),
      new THREE.Vector3(-3.36, 0.014, 2.28),
      new THREE.Vector3(-3.65, 0.008, 2.45),
      new THREE.Vector3(-4.05, -0.02, 2.68),
    ]);
    const esdWire = new THREE.Mesh(
      new THREE.TubeGeometry(esdWireCurve, 20, 0.016, 10, false),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.1 }),
    );
    this.deskGroup.add(esdWire);

    // Magnetic Screw Organizer Pad at top-right of ESD mat
    const magTray = new THREE.Mesh(
      createRoundedSlabGeo(1.15, 0.014, 0.72, 0.08, 0.004, 4),
      new THREE.MeshStandardMaterial({ color: 0x1e2736, roughness: 0.45, metalness: 0.55 }),
    );
    magTray.position.set(2.75, 0.007, -2.02);
    this.deskGroup.add(magTray);
    const magTrayInner = new THREE.Mesh(
      createRoundedSlabGeo(1.04, 0.008, 0.61, 0.06, 0.002, 4),
      new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.65, metalness: 0.15 }),
    );
    magTrayInner.position.set(2.75, 0.013, -2.02);
    this.deskGroup.add(magTrayInner);

    // Subtle grounded contact shadow beneath the device
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(128, 128, 24, 128, 128, 122);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 256, 256);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 3.8),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.001;
    this.deskGroup.add(contactShadow);

    this.scene.add(this.deskGroup);

    this.particles = new RepairParticleSystem();
    this.scene.add(this.particles.points);

    this.toolRig = new WorkbenchToolRig();
    this.scene.add(this.toolRig.root);
    this.scene.add(this.toolRig.getReticleObject());
    this.scene.add(this.toolRig.getWorldFxObject());

    this.cabinet = new ComponentCabinetRig(maxAniso, this.settings.language);
    this.scene.add(this.cabinet.root);

    this.toolRack = new ServiceToolRackRig(maxAniso, this.settings.language);
    this.scene.add(this.toolRack.root);

    // 3D Analysis Inspection Marker Ring (attached to active device root during workbench analysis)
    this.analysisMarkerGroup = new THREE.Group();
    this.analysisMarkerGroup.visible = false;
    this.analysisMarkerOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.21, 28),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      }),
    );
    this.analysisMarkerOuter.rotation.x = -Math.PI / 2;
    this.analysisMarkerInner = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      }),
    );
    this.analysisMarkerOuter.renderOrder = 20;
    this.analysisMarkerInner.renderOrder = 21;
    this.analysisMarkerGroup.add(this.analysisMarkerOuter, this.analysisMarkerInner);
  }

  private ensureUltraComposer(): void {
    if (this.composer || this.isSoftwareGl) return;
    const width = this.lastViewportW || this.container.clientWidth || window.innerWidth;
    const height = this.lastViewportH || this.container.clientHeight || window.innerHeight;
    const maxSamples = this.renderer.capabilities.maxSamples || 0;
    const composerTarget = new THREE.WebGLRenderTarget(
      Math.max(1, width),
      Math.max(1, height),
      {
        type: THREE.HalfFloatType,
        samples: Math.min(4, maxSamples),
      },
    );
    this.composer = new EffectComposer(this.renderer, composerTarget);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
      0.15,
      0.45,
      0.96,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  public loadDevice(
    deviceId: DeviceId,
    nextDifficulty?: RepairDifficulty,
    phoneModelId?: PhoneModelId,
    phoneFault?: PhoneFaultType,
  ): void {
    this.setThermalViewActive(false);
    this.disposeThermalMaterials();
    this.toolRig.setPcbJointContainer(null);

    if (this.assembly) {
      this.scene.remove(this.assembly.root);
      this.assembly.dispose();
      this.assembly = null;
    }

    if (nextDifficulty) {
      this.difficulty = nextDifficulty;
    }
    this.maxMistakes = DIFFICULTY_PROFILES[this.difficulty].maxMistakes;

    this.deviceId = deviceId;
    this.phoneModelId = isSmartphoneDevice(deviceId)
      ? (phoneModelId ?? getDefaultPhoneModelForDevice(deviceId))
      : undefined;
    this.phoneFault = isSmartphoneDevice(deviceId)
      ? (phoneFault ??
          (deviceId === 'smartphone_android'
            ? 'swollen_battery'
            : deviceId === 'smartphone_4g'
              ? 'charging_port'
              : 'mainboard_short'))
      : undefined;
    this.currentStepIndex = 0;
    this.esdProtected = false;
    this.batteryDisconnected = false;
    this.hvDischarged = false;
    this.cleanedParts.clear();
    this.repairedParts.clear();
    this.poweredOn = false;
    this.glueApplied = false;
    this.displayFlipCurrent = 0;
    this.displayFlipTarget = 0;
    this.pcbOpenTarget = 0;
    this.pcbOpenCurrent = 0;
    this.pcbFlipTarget = 0;
    this.pcbFlipCurrent = 0;
    this.pendingPinRefocus = null;
    this.analysisCompleted = false;
    this.analysisFocusPoint = null;
    if (this.analysisMarkerGroup) {
      this.analysisMarkerGroup.visible = false;
      this.analysisMarkerGroup.removeFromParent();
    }
    this.powerTestState = null;
    this.safetyMistakes = 0;
    this.mistakeCount = 0;
    this.repairFailed = false;
    this.completedSubTargets.clear();
    this.paidConsumableSteps.clear();
    this.stagedStepPartKeys.clear();
    this.scrubProgressByPart.clear();
    this.interactiveScrub = null;
    this.freeHotAirHold = null;
    this.solderSession = null;
    this.trimSession = null;
    this.savedJointPartIds.clear();
    this.selectedJumperGauge = '0.02mm';
    this.brokenTraceStage = 0;
    this.controls.enabled = true;
    this.activeSequence = null;
    this.hoveredPartId = null;
    this.hoveredDrawerId = null;
    this.hoveredRackTool = null;
    this.selectedPartId = null;
    this.hintPulsePartId = null;
    this.hintPulseUntilTs = 0;
    this.explodedTarget = 0;
    this.explodedCurrent = 0;
    this.currentTool = 'inspect';
    this.multimeterMode = 'dc_volts';
    this.toolRig.endScriptedMode();
    this.toolRig.clearSolderBeads();
    this.toolRig.clearCompletedJoints();
    this.toolRig.clearInitialThtJoints();
    this.toolRig.updateSolderPins(null);
    this.toolRig.setTool('inspect');
    this.toolRack.setActiveTool('inspect');
    this.toolRack.setHoveredTool(null);
    this.toolRack.setOverDevice(false);
    this.syncToolRigSubMode();
    this.toolRig.setHoverPoint(null);
    this.cabinet.clearStaged();
    repairAudio.setActiveToolLoop('inspect');
    repairAudio.setToolHoverActive(false, null);
    repairAudio.setPoweredFanActive(false, deviceId);

    this.clearJournalTimers();
    this.journalSessionToken++;
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);

    this.cachedDeviceCase = null;
    this.cachedCaseKey = '';
    this.lastHighlightSignature = '';

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.assembly = buildDeviceModel(
      deviceId,
      maxAniso,
      this.isSoftwareGl,
      this.phoneModelId,
      this.phoneFault,
    );
    const allowShadows =
      !this.isSoftwareGl && this.settings.shadowsEnabled && this.settings.graphicsQuality !== 'low';
    this.assembly.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = allowShadows;
      }
    });
    this.renderer.shadowMap.needsUpdate = allowShadows;
    this.scene.add(this.assembly.root);
    this.assembly.root.add(this.analysisMarkerGroup);
    this.assembly.setGlueProgress?.(0, 0);
    this.assembly.setTestCableState?.(false, 0);
    this.assembly.setBrokenTraceState?.({ stage: 0 });
    if (this.assembly.pcbAssembly) {
      const thtItems: Array<{
        partId: string;
        pins: THREE.Vector3[];
        parentGroup: THREE.Group;
        upsideDown?: boolean;
      }> = [];
      for (const mountedId of this.assembly.pcbAssembly.mountedPartIds) {
        if (!THT_PART_IDS.has(mountedId)) continue;
        const partNode = this.assembly.parts.get(mountedId);
        if (!partNode) continue;
        const coords = getPartProcessCoordinates(
          deviceId,
          mountedId,
          partNode.group.position.clone(),
          this.phoneFault,
        );
        const localPins = coords.thtUndersidePins.map((p) =>
          p.clone().add(partNode.group.position),
        );
        if (localPins.length > 0) {
          thtItems.push({
            partId: mountedId,
            pins: localPins,
            parentGroup: this.assembly.pcbAssembly.jointContainer,
            upsideDown: true,
          });
        }
      }
      if (thtItems.length > 0) {
        this.toolRig.initInitialThtJoints(thtItems);
      }
    }
    this.refreshThermalSnapshot();

    // Gentle seated arrival ease into workbench overview
    this.camera.position.set(0, 4.45, 4.75);
    this.controls.target.set(0, 0.16, 0);
    this.setCameraPreset('overview');
    this.callbacks.onPartSelected(null);
    this.callbacks.onPartHover(null);
    this.callbacks.onMistake(0, '');
    this.callbacks.onStepCompleted(0);
    this.callbacks.onActionProgress?.(null);
    this.callbacks.onSolderThermalState?.(null);
    this.callbacks.onJumperWireState?.(null);
    this.callbacks.onLeadTrimState?.(null);
    this.callbacks.onScrubState?.(null);
    this.callbacks.onPowerTestProgress?.(null);
    this.callbacks.onAnalysisStateChange?.(false);
    this.callbacks.onAnalysisFlipChange?.(false);
    this.callbacks.onMultimeterModeChange?.('dc_volts');
    this.emitPcbState();
    this.emitCabinetPrompt();
    this.emitSubTargetProgress();
    this.emitPowerState();
    this.syncSolderSessionForStep();
    this.syncTrimSessionForStep();

    const phoneSpec = getPhoneModelSpec(this.phoneModelId, deviceId);
    const startDesc = phoneSpec
      ? `${phoneSpec.name} (${phoneSpec.socChip}) · ${deviceCase.realLifeSymptom}`
      : deviceCase.realLifeSymptom;

    this.scheduleJournalMilestone(
      'session_start',
      0,
      ui.journalModal.milestoneLabels.session_start,
      startDesc,
      ui.appToasts.journalStartedTool,
      160,
    );
  }

  public syncInventoryStock(stock: Record<SparePartId, SparePartStockEntry>): void {
    this.inventoryStock = stock;
    this.cabinet.syncStock(stock);
    this.emitCabinetPrompt();
  }

  private applyEffectivePixelRatio(): void {
    const dprCap = this.isMobileViewport ? 1.75 : 2.0;
    const dprBase = this.isSoftwareGl ? 1.0 : Math.min(window.devicePixelRatio || 1, dprCap);
    const qualityCap =
      this.settings.graphicsQuality === 'low'
        ? 1.0
        : this.settings.graphicsQuality === 'medium'
          ? 1.35
          : this.settings.graphicsQuality === 'high'
            ? 1.75
            : dprCap;
    const rawRatio = Math.min(qualityCap, dprBase * this.settings.renderScale);
    const effectiveRatio = Math.max(this.settings.renderScale < 1 ? 0.75 : 1.0, rawRatio);
    if (Math.abs(this.renderer.getPixelRatio() - effectiveRatio) > 0.02) {
      this.renderer.setPixelRatio(effectiveRatio);
      this.composer?.setPixelRatio(effectiveRatio);
    }
  }

  public applySettings(next: RepairSettings): void {
    const langChanged = next.language !== this.settings.language;
    this.settings = { ...next };
    this.lastHighlightSignature = '';
    if (langChanged) {
      this.cachedDeviceCase = null;
      this.cachedCaseKey = '';
    }
    repairAudio.setEnabled(next.soundEnabled);
    this.particles.setEnabled(next.particlesEnabled && next.graphicsQuality !== 'low');

    this.applyEffectivePixelRatio();

    // Shadow configuration (crisp 1024-2048 tight frustum prevents blocky square shadows)
    const allowShadows = !this.isSoftwareGl && next.shadowsEnabled && next.graphicsQuality !== 'low';
    this.renderer.shadowMap.enabled = allowShadows;
    this.renderer.shadowMap.autoUpdate = allowShadows;
    this.keyLight.castShadow = allowShadows;

    const maxTex = this.renderer.capabilities.maxTextureSize || 2048;
    const targetMapSize =
      next.graphicsQuality === 'ultra' || next.graphicsQuality === 'high'
        ? Math.min(2048, maxTex)
        : Math.min(1024, maxTex);
    if (this.keyLight.shadow.mapSize.width !== targetMapSize) {
      this.keyLight.shadow.mapSize.set(targetMapSize, targetMapSize);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }

    // Studio reflection, exposure, directional fill & bloom per graphics tier
    this.scene.environmentIntensity =
      next.graphicsQuality === 'low'
        ? 0.5
        : next.graphicsQuality === 'medium'
          ? 0.86
          : next.graphicsQuality === 'high'
            ? 1.18
            : 1.45;
    this.renderer.toneMappingExposure =
      next.graphicsQuality === 'low'
        ? 1.0
        : next.graphicsQuality === 'medium'
          ? 1.06
          : next.graphicsQuality === 'high'
            ? 1.1
            : 1.14;

    this.fillLight.intensity =
      next.graphicsQuality === 'low'
        ? 0.25
        : next.graphicsQuality === 'medium'
          ? 0.42
          : next.graphicsQuality === 'high'
            ? 0.68
            : 0.92;

    if (!this.isSoftwareGl && next.graphicsQuality === 'ultra') {
      this.ensureUltraComposer();
    }
    if (this.bloomPass) {
      this.bloomPass.strength = next.graphicsQuality === 'ultra' ? 0.15 : 0;
      this.bloomPass.enabled = next.graphicsQuality === 'ultra';
    }

    if (this.assembly) {
      this.assembly.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = allowShadows;
        }
      });
    }
    this.renderer.shadowMap.needsUpdate = allowShadows;

    this.toolRack.setVisible(next.showServiceTools);
    this.toolRig.setToolsVisible(next.showServiceTools);

    if (langChanged) {
      const aniso = this.renderer.capabilities.getMaxAnisotropy();
      this.cabinet.setLanguage(next.language, aniso);
      this.toolRack.setLanguage(next.language, aniso);
      this.emitCabinetPrompt();
      this.emitSubTargetProgress();
      this.refreshThermalSnapshot();
      this.emitPowerState();
      this.emitJumperWireState();
      if (this.selectedPartId) {
        const localized = this.getActiveDeviceCase(this.settings.language);
        this.callbacks.onPartSelected(localized.parts[this.selectedPartId] ?? null);
      }
    }
  }

  private getAnalysisGateMessage(lang = this.settings.language): string {
    if (lang === 'en') {
      return 'Finish workbench damage analysis first before disassembling this device!';
    }
    if (lang === 'id') {
      return 'Selesaikan analisis kerusakan di meja kerja dulu sebelum membongkar barang!';
    }
    return 'Selesaikan analisis kerosakan di meja kerja dahulu sebelum membongkar barangan!';
  }

  public isAnalysisCompleted(): boolean {
    return this.analysisCompleted;
  }

  public setAnalysisInspectFocus(point: VisualCheckPoint | null): void {
    this.analysisFocusPoint = point;
    if (!point) {
      this.analysisMarkerGroup.visible = false;
      return;
    }

    const colHex =
      point.severity === 'critical'
        ? 0xf43f5e
        : point.severity === 'warning'
          ? 0xf59e0b
          : 0x38bdf8;
    (this.analysisMarkerOuter.material as THREE.MeshBasicMaterial).color.setHex(colHex);
    (this.analysisMarkerInner.material as THREE.MeshBasicMaterial).color.setHex(colHex);

    this.analysisMarkerGroup.position.set(
      point.markerLocalPos[0],
      point.markerLocalPos[1],
      point.markerLocalPos[2],
    );
    this.analysisMarkerOuter.rotation.x = point.zone === 'ports_buttons' ? 0 : -Math.PI / 2;
    this.analysisMarkerGroup.visible = true;

    const wantFlip = point.flipDevice ? 1 : 0;
    if (this.displayFlipTarget !== wantFlip) {
      this.displayFlipTarget = wantFlip;
      this.callbacks.onAnalysisFlipChange?.(point.flipDevice);
    }

    const r = point.focusZoom;
    const pitch = point.focusPitch;
    const yaw = point.focusYaw;
    _camGoalPos.set(
      Math.sin(yaw) * Math.cos(pitch) * r,
      Math.sin(pitch) * r + 0.25,
      Math.cos(yaw) * Math.cos(pitch) * r,
    );
    _camGoalTarget.set(
      point.flipDevice ? -point.markerLocalPos[0] * 0.45 : point.markerLocalPos[0] * 0.45,
      0.16,
      point.markerLocalPos[2] * 0.45,
    );
    this.camTransitionActive = true;
  }

  public setAnalysisDeviceFlip(flipped: boolean): void {
    if (this.analysisCompleted) return;
    this.displayFlipTarget = flipped ? 1 : 0;
    this.callbacks.onAnalysisFlipChange?.(flipped);
  }

  public completeWorkbenchAnalysis(): void {
    if (this.analysisCompleted) return;
    this.analysisCompleted = true;
    this.analysisFocusPoint = null;
    this.analysisMarkerGroup.visible = false;
    this.displayFlipTarget = 0;
    this.callbacks.onAnalysisFlipChange?.(false);
    this.callbacks.onAnalysisStateChange?.(true);
    this.setCameraPreset('overview');
    repairAudio.unlock();
    repairAudio.playAnalysisConfirm();

    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const doneMsg =
      lang === 'en'
        ? 'Analysis complete! Disassembly and repair tools are now unlocked.'
        : lang === 'id'
          ? 'Analisis selesai! Alat bongkar dan perbaikan kini terbuka.'
          : 'Analisis selesai! Alat bongkar dan baik pulih kini dibuka.';
    this.callbacks.onFeedbackToast('success', doneMsg);

    this.scheduleJournalMilestone(
      'diagnosis',
      this.currentStepIndex,
      ui.journalModal.milestoneLabels.diagnosis,
      deviceCase.realLifeSymptom,
      ui.journalModal.milestoneLabels.diagnosis,
      140,
    );
  }

  public setTool(tool: ToolId): void {
    if (this.activeSequence) return;
    if (
      !this.analysisCompleted &&
      tool !== 'inspect' &&
      tool !== 'multimeter' &&
      tool !== 'thermal_cam' &&
      tool !== 'safety'
    ) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', this.getAnalysisGateMessage());
      this.callbacks.onToolSelected?.(this.currentTool);
      return;
    }
    const changed = this.currentTool !== tool;
    this.currentTool = tool;
    this.toolRig.setTool(tool);
    this.toolRack.setActiveTool(tool);
    this.syncToolRigSubMode();
    this.setThermalViewActive(tool === 'thermal_cam');
    if (tool !== 'solder' && tool !== 'hot_air' && this.solderSession?.isTouching) {
      this.solderSession.isTouching = false;
      this.controls.enabled = true;
      this.toolRig.endScriptedMode();
    }
    if (tool !== 'hot_air' && this.freeHotAirHold) {
      this.freeHotAirHold = null;
      this.controls.enabled = true;
      this.toolRig.setInteractiveHotAirHold(null, 0, 0, false);
    }
    this.emitSolderThermalState(true);
    if ((tool === 'solder' || tool === 'hot_air') && this.solderSession) {
      this.focusSolderPins(this.solderSession.activePinIndex);
    }
    if (tool === 'cutter' && this.trimSession) {
      this.focusLeadTrimPins(this.trimSession.activePinIndex);
    }
    repairAudio.unlock();
    if (changed) {
      repairAudio.playToolSelect(tool);
    }
    repairAudio.setHotAirParams(this.hotAirSettings.airflow, this.hotAirSettings.tempC, false);
    repairAudio.setActiveToolLoop(tool);
  }

  public setHotAirSettings(next: HotAirSettings): void {
    this.hotAirSettings = {
      tempC: Math.max(100, Math.min(480, Math.round(next.tempC))),
      airflow: Math.max(10, Math.min(100, Math.round(next.airflow))),
    };
    this.toolRig.setHotAirSettings(this.hotAirSettings.tempC, this.hotAirSettings.airflow);
    const isBlowing = Boolean(
      this.freeHotAirHold || (this.solderSession?.isTouching && this.currentTool === 'hot_air'),
    );
    repairAudio.setHotAirParams(this.hotAirSettings.airflow, this.hotAirSettings.tempC, isBlowing);
  }

  public syncToolMaintenance(next: ToolMaintenanceState): void {
    this.toolMaintenance = next;
  }

  private checkToolReady(toolId: ToolId): boolean {
    const entry = this.toolMaintenance.tools[toolId];
    if (!entry || entry.level > 0) return true;

    const lang = this.settings.language;
    const spec = TOOL_MAINTENANCE_SPECS[toolId];
    const toolName = spec.localized[lang]?.name ?? toolId;
    repairAudio.playErrorBuzz();

    if (toolId === 'multimeter') {
      this.callbacks.onMultimeterProbe({
        mode: this.multimeterMode,
        partName: toolName,
        reading: {
          display: 'LO BAT',
          unit: '0%',
          isBeep: false,
          status: 'danger',
          interpretation:
            lang === 'en'
              ? '9V battery depleted! Open Tool Maintenance to replace.'
              : lang === 'id'
                ? 'Baterai 9V habis! Buka Maintenance Alat untuk mengganti.'
                : 'Bateri 9V habis! Buka Maintenance Alatan untuk ganti bateri.',
        },
        timestamp: Date.now(),
      });
    }

    const msg =
      entry.kind === 'battery'
        ? lang === 'en'
          ? `${toolName} battery is 0%! Open Tool Maintenance to replace battery.`
          : lang === 'id'
            ? `Baterai ${toolName} habis (0%)! Buka Maintenance Alat untuk ganti baterai.`
            : `Bateri ${toolName} habis (0%)! Buka Maintenance Alatan untuk ganti bateri.`
        : lang === 'en'
          ? `${toolName} is damaged (0%)! Repair or buy a new unit in Tool Maintenance.`
          : lang === 'id'
            ? `${toolName} rusak (0%)! Perbaiki atau beli baru di Maintenance Alat.`
            : `${toolName} rosak (0%)! Perbaiki atau beli baharu di Maintenance Alatan.`;

    this.callbacks.onFeedbackToast('danger', msg);
    this.callbacks.onToolUnavailable?.(toolId, entry.kind === 'battery' ? 'battery_empty' : 'broken');
    return false;
  }

  private emitToolWear(toolId: ToolId, multiplier = 1): void {
    const base = TOOL_MAINTENANCE_SPECS[toolId]?.wearPerUse ?? 2;
    const drain = Math.max(0.5, Math.round(base * multiplier * 10) / 10);
    this.callbacks.onToolWear?.(toolId, drain);
  }

  private syncToolRigSubMode(): void {
    const step = this.getActiveDeviceCase()?.steps[this.currentStepIndex];
    this.toolRig.setThermalSubMode(
      step?.actionKind === 'apply_thermal'
        ? 'paste'
        : step?.actionKind === 'apply_glue'
          ? 'glue'
          : step?.actionKind === 'apply_epoxy'
            ? 'epoxy'
            : 'clean',
    );
  }

  public setThermalPalette(palette: ThermalPalette): void {
    this.thermalPalette = palette;
    const pIdx = palette === 'ironbow' ? 0 : palette === 'lava' ? 1 : 2;
    this.thermalPartMaterials.forEach((m) => {
      m.uniforms.uPalette.value = pIdx;
    });
    if (this.thermalBaseMaterial) {
      this.thermalBaseMaterial.uniforms.uPalette.value = pIdx;
    }
    this.emitThermalProbe(this.hoveredPartId ?? this.selectedPartId);
  }

  public setMultimeterMode(mode: MultimeterMode): void {
    if (this.multimeterMode !== mode) {
      repairAudio.unlock();
      repairAudio.playMultimeterDialClick();
    }
    this.multimeterMode = mode;
  }

  public setExplodedView(amount: number): void {
    if (!this.analysisCompleted && amount > 0.01) {
      this.explodedTarget = 0;
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', this.getAnalysisGateMessage());
      return;
    }
    this.explodedTarget = THREE.MathUtils.clamp(amount, 0, 1);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.camTransitionActive = true;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);
    const isShortLandscape = height < 500 || aspect > 1.82;
    const distScale = height < 410 ? 1.24 : isShortLandscape ? 1.15 : 1.0;

    _camGoalTarget.set(0, isShortLandscape ? 0.12 : 0.22, 0);
    if (preset === 'overview') {
      _camGoalPos.set(0, 3.85 * distScale, 4.15 * distScale);
    } else if (preset === 'top') {
      _camGoalPos.set(0, 5.1 * distScale, 0.45);
    } else if (preset === 'macro') {
      if (this.focusFaultyComponent(distScale)) {
        return;
      }
      _camGoalPos.set(0.45, 1.45 * distScale, 1.35 * distScale);
    } else {
      _camGoalPos.set(-3.2 * distScale, 2.8 * distScale, 3.1 * distScale);
    }
  }

  private getMacroTargetPartId(): string | null {
    if (!this.assembly) return null;
    const deviceCase = this.getActiveDeviceCase();
    const step = deviceCase.steps[this.currentStepIndex];

    const COMPONENT_FOCUS_ACTIONS = new Set<StepActionKind>([
      'measure_multimeter',
      'desolder_replace',
      'reflow_solder',
      'clean_thermal',
      'apply_thermal',
      'trim_leads',
      'pull_excess_trace',
      'scrape_pad',
      'tin_pad',
      'solder_jumper',
      'apply_epoxy',
      'disconnect_battery',
      'safety_discharge',
      'reconnect_battery',
    ]);

    if (this.analysisCompleted && step && COMPONENT_FOCUS_ACTIONS.has(step.actionKind)) {
      const effectiveTargets = this.getEffectiveStepTargets(step);
      const nextTarget =
        effectiveTargets.find((id) => !this.completedSubTargets.has(id)) ?? effectiveTargets[0];
      if (nextTarget && this.assembly.parts.has(nextTarget)) {
        return nextTarget;
      }
    }

    const REPAIR_PRIORITY_ACTIONS = new Set<StepActionKind>([
      'desolder_replace',
      'reflow_solder',
      'pull_excess_trace',
      'scrape_pad',
      'tin_pad',
      'solder_jumper',
      'clean_thermal',
      'apply_thermal',
      'trim_leads',
    ]);

    let firstRepairTarget: string | null = null;
    for (const s of deviceCase.steps) {
      if (!REPAIR_PRIORITY_ACTIONS.has(s.actionKind)) continue;
      for (const id of this.getEffectiveStepTargets(s)) {
        if (!this.assembly.parts.has(id)) continue;
        if (!firstRepairTarget) firstRepairTarget = id;
        const alreadyFixed =
          s.actionKind === 'clean_thermal'
            ? this.cleanedParts.has(id)
            : this.repairedParts.has(id);
        if (!alreadyFixed) {
          return id;
        }
      }
    }
    if (firstRepairTarget) return firstRepairTarget;

    for (const s of deviceCase.steps) {
      if (s.actionKind !== 'measure_multimeter') continue;
      for (const id of this.getEffectiveStepTargets(s)) {
        if (this.assembly.parts.has(id)) return id;
      }
    }

    for (const [id, spec] of Object.entries(deviceCase.parts)) {
      if ((spec.faultSymptom || spec.readings.faulty) && this.assembly.parts.has(id)) {
        return id;
      }
    }

    if (step) {
      const fallbackId = this.getEffectiveStepTargets(step).find((id) =>
        this.assembly?.parts.has(id),
      );
      if (fallbackId) return fallbackId;
    }

    return null;
  }

  private focusFaultyComponent(distScale = 1.0): boolean {
    if (!this.assembly) return false;

    if (this.analysisCompleted && this.solderSession && this.solderSession.pins.length > 0) {
      this.focusSolderPins(this.solderSession.activePinIndex);
      return true;
    }
    if (this.analysisCompleted && this.trimSession && this.trimSession.pins.length > 0) {
      this.focusLeadTrimPins(this.trimSession.activePinIndex);
      return true;
    }

    const targetPartId = this.getMacroTargetPartId();
    if (!targetPartId) return false;
    const partNode = this.assembly.parts.get(targetPartId);
    if (!partNode) return false;

    this.assembly.root.updateMatrixWorld(true);

    const focusCenter = new THREE.Vector3();
    let spanRadius = 0.3;

    const isTracePointFocus =
      this.phoneFault === 'broken_trace' &&
      (targetPartId === 'sm_mainboard' ||
        targetPartId === 's4g_mainboard' ||
        targetPartId === 'ios_mainboard');

    if (isTracePointFocus) {
      const coords = getPartProcessCoordinates(
        this.deviceId,
        targetPartId,
        partNode.group.position.clone(),
        this.phoneFault,
      );
      focusCenter.copy(coords.installTarget).add(partNode.group.position);
      const partParent = partNode.group.parent;
      if (partParent) {
        partParent.updateMatrixWorld(true);
        focusCenter.applyMatrix4(partParent.matrixWorld);
      }
      spanRadius = 0.22;
    } else {
      const box = new THREE.Box3().setFromObject(partNode.group);
      if (!box.isEmpty()) {
        box.getCenter(focusCenter);
        const size = new THREE.Vector3();
        box.getSize(size);
        spanRadius = Math.max(0.18, Math.min(0.95, size.length() * 0.48));
      } else {
        const coords = getPartProcessCoordinates(
          this.deviceId,
          targetPartId,
          partNode.group.position.clone(),
          this.phoneFault,
        );
        focusCenter.copy(coords.installTarget).add(partNode.group.position);
        const partParent = partNode.group.parent;
        if (partParent) {
          partParent.updateMatrixWorld(true);
          focusCenter.applyMatrix4(partParent.matrixWorld);
        }
      }
    }

    const camDist = Math.max(0.78, Math.min(2.35, 0.58 + spanRadius * 1.65)) * distScale;
    _camGoalTarget.copy(focusCenter);
    _camGoalPos.set(
      focusCenter.x + camDist * 0.22,
      focusCenter.y + camDist * 0.92,
      focusCenter.z + camDist * 0.72,
    );
    this.camTransitionActive = true;
    return true;
  }

  public getSafetyMistakes(): number {
    return this.safetyMistakes;
  }

  public requestHint(level: 'subtle' | 'detailed' = 'subtle'): RepairHint {
    repairAudio.unlock();
    repairAudio.playHintChime();

    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const toolInfo = getLocalizedToolInfo(lang);
    const step = deviceCase.steps[this.currentStepIndex];

    if (this.repairFailed) {
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: ui.hud.failureOverlay.title,
        level,
        suggestion: ui.hud.failureOverlay.body,
        timestamp: Date.now(),
      };
    }

    if (!step) {
      this.hintPulsePartId = null;
      this.hintPulseUntilTs = 0;
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: ui.hud.stepCompletedBadge,
        level,
        suggestion: ui.engine.powerTestSuccess,
        timestamp: Date.now(),
      };
    }

    const effectiveTargets = this.getEffectiveStepTargets(step);
    const remainingTargets = effectiveTargets.filter((id) => !this.completedSubTargets.has(id));
    const nextTargetId = remainingTargets[0] ?? effectiveTargets[0] ?? null;
    const nextPart = nextTargetId ? deviceCase.parts[nextTargetId] ?? null : null;

    if (nextTargetId && step.actionKind !== 'power_test') {
      this.hintPulsePartId = nextTargetId;
      this.hintPulseUntilTs = performance.now() + 4500;
    } else {
      this.hintPulsePartId = null;
      this.hintPulseUntilTs = 0;
    }

    const requiredToolMeta = toolInfo.find((t) => t.id === step.requiredTool);
    const toolLabel = requiredToolMeta
      ? `${requiredToolMeta.shortName} (${requiredToolMeta.key})`
      : step.requiredTool;

    const layerNote =
      nextPart && !nextPart.isScrew && !nextPart.isCover && this.explodedCurrent < 0.12
        ? lang === 'en'
          ? 'Use the "Explode" slider if an upper cover blocks the component.'
          : lang === 'ms'
            ? 'Gunakan penggelongsor "Cerai" jika komponen tertutup lapisan atas.'
            : 'Geser slider "Urai" jika komponen tertutup lapisan atas.'
        : undefined;

    // 1. Power test step
    if (step.actionKind === 'power_test') {
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: step.title,
        level,
        suggestion:
          level === 'subtle'
            ? ui.hud.readyPowerTest
            : `${step.instruction}`,
        detailNote: step.realLifeTip,
        focusCategory: nextPart?.category,
        suggestedTool: step.requiredTool,
        targetPartId: null,
        timestamp: Date.now(),
      };
    }

    // 2. Hard/Expert-mode safety prerequisites check
    const isStrictMode = this.difficulty === 'hard' || this.difficulty === 'expert';
    if (
      isStrictMode &&
      !this.isDeviceCoverRemoved() &&
      step.actionKind !== 'unscrew' &&
      step.actionKind !== 'remove_cover' &&
      step.actionKind !== 'safety_esd' &&
      step.actionKind !== 'reinstall_cover' &&
      step.actionKind !== 'fasten_screws' &&
      step.actionKind !== 'reconnect_battery'
    ) {
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: step.title,
        level,
        suggestion:
          level === 'subtle'
            ? ui.engine.coverBlockedWarning
            : step.instruction,
        focusCategory: nextPart?.category ?? ui.engine.hintFallbackCategory,
        suggestedTool: step.requiredTool,
        targetPartId: nextTargetId,
        timestamp: Date.now(),
      };
    }

    if (
      isStrictMode &&
      !this.esdProtected &&
      step.actionKind !== 'unscrew' &&
      step.actionKind !== 'remove_cover' &&
      step.actionKind !== 'safety_esd' &&
      step.actionKind !== 'disconnect_battery' &&
      step.actionKind !== 'safety_discharge' &&
      step.actionKind !== 'reconnect_battery' &&
      step.actionKind !== 'reinstall_cover' &&
      step.actionKind !== 'fasten_screws'
    ) {
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: step.title,
        level,
        suggestion: ui.engine.needEsdWarning,
        focusCategory: nextPart?.category ?? ui.engine.hintFallbackCategory,
        suggestedTool: 'safety',
        targetPartId: nextTargetId,
        timestamp: Date.now(),
      };
    }

    const modeNote = step.requiredMultimeterMode
      ? ui.engine.hintMultimeterModeNote(step.requiredMultimeterMode)
      : '';

    // 3. Wrong tool currently selected
    if (this.currentTool !== step.requiredTool) {
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: step.title,
        level,
        suggestion:
          level === 'subtle'
            ? ui.engine.hintSubtle(
                this.currentStepIndex + 1,
                nextPart?.category ?? ui.engine.hintFallbackCategory,
                toolLabel,
                modeNote,
              )
            : ui.engine.hintDetailed(nextPart?.name ?? ui.engine.hintFallbackCategory, step.instruction),
        detailNote: level === 'detailed' ? step.realLifeTip : layerNote,
        focusCategory: nextPart?.category,
        suggestedTool: step.requiredTool,
        suggestedMultimeterMode: step.requiredMultimeterMode,
        targetPartId: nextTargetId,
        timestamp: Date.now(),
      };
    }

    // 4. Right tool is multimeter, check dial selector mode
    if (
      step.actionKind === 'measure_multimeter' &&
      step.requiredMultimeterMode &&
      this.multimeterMode !== step.requiredMultimeterMode
    ) {
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: step.title,
        level,
        suggestion:
          level === 'subtle'
            ? ui.engine.multimeterWrongMode(step.requiredMultimeterMode)
            : ui.engine.hintDetailed(nextPart?.name ?? ui.engine.hintFallbackCategory, step.instruction),
        detailNote: level === 'detailed' ? step.realLifeTip : layerNote,
        focusCategory: nextPart?.category,
        suggestedTool: 'multimeter',
        suggestedMultimeterMode: step.requiredMultimeterMode,
        targetPartId: nextTargetId,
        timestamp: Date.now(),
      };
    }

    // 5. Right tool (& multimeter mode) is already active — guide toward the next remaining component
    return {
      stepIndex: this.currentStepIndex,
      stepTitle: step.title,
      level,
      suggestion:
        level === 'subtle'
          ? ui.engine.hintSubtle(
              this.currentStepIndex + 1,
              nextPart?.category ?? ui.engine.hintFallbackCategory,
              toolLabel,
              modeNote,
            )
          : ui.engine.hintDetailed(nextPart?.name ?? ui.engine.hintFallbackCategory, step.instruction),
      detailNote:
        level === 'detailed'
          ? step.realLifeTip
          : layerNote ?? nextPart?.faultSymptom,
      focusCategory: nextPart?.category,
      suggestedTool: step.requiredTool,
      suggestedMultimeterMode: step.requiredMultimeterMode,
      targetPartId: nextTargetId,
      timestamp: Date.now(),
    };
  }

  public focusMultimeterPins(blackPin: THREE.Vector3, redPin: THREE.Vector3): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const isShortLandscape = height < 460 || width / Math.max(1, height) > 1.9;
    const zoomScale = isShortLandscape ? 1.14 : 1.0;

    const midX = (blackPin.x + redPin.x) * 0.5;
    const midY = (blackPin.y + redPin.y) * 0.5;
    const midZ = (blackPin.z + redPin.z) * 0.5;
    const span = blackPin.distanceTo(redPin);
    const distMul = Math.max(0.46, Math.min(1.25, 0.42 + span * 0.65)) * zoomScale;

    _camGoalTarget.set(midX, midY + 0.015, midZ);
    _camGoalPos.set(
      midX + 0.12 * distMul,
      midY + 0.68 * distMul,
      midZ + 0.52 * distMul,
    );
    this.camTransitionActive = true;
  }

  public getPcbState(): PcbState {
    const rig = this.assembly?.pcbAssembly;
    if (!rig) {
      return {
        supported: false,
        opened: false,
        flipped: false,
        coverRemoved: true,
        needsFlipForCurrentStep: false,
        needsSeatForCurrentStep: false,
      };
    }

    const coverNode = rig.coverPartId ? this.assembly?.parts.get(rig.coverPartId) : null;
    const coverRemoved = coverNode ? coverNode.targetRemoved >= 0.5 : this.isDeviceCoverRemoved();
    const opened = this.pcbOpenTarget >= 0.5;
    const flipped = this.pcbFlipTarget >= 0.5;
    const step = this.getActiveDeviceCase()?.steps[this.currentStepIndex];

    let needsFlipForCurrentStep = false;
    let needsSeatForCurrentStep = false;
    if (step) {
      const targets = this.getEffectiveStepTargets(step);
      const isThtStep =
        (step.actionKind === 'desolder_replace' ||
          step.actionKind === 'reflow_solder' ||
          step.actionKind === 'trim_leads') &&
        targets.some((id) => THT_PART_IDS.has(id) || getPartMountKind(this.deviceId, id) === 'tht');
      if (isThtStep && !flipped) {
        needsFlipForCurrentStep = true;
      }
      if (
        (step.actionKind === 'fasten_screws' ||
          step.actionKind === 'reinstall_cover' ||
          step.actionKind === 'power_test') &&
        (opened || flipped)
      ) {
        needsSeatForCurrentStep = true;
      }
    }

    return {
      supported: true,
      opened,
      flipped,
      coverRemoved,
      needsFlipForCurrentStep,
      needsSeatForCurrentStep,
    };
  }

  private emitPcbState(): void {
    this.callbacks.onPcbStateChange?.(this.getPcbState());
  }

  public togglePcbOpen(): void {
    const rig = this.assembly?.pcbAssembly;
    if (!rig || this.repairFailed || this.activeSequence) return;
    const lang = this.settings.language;
    const ui = getUiText(lang);

    if (!this.analysisCompleted) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', this.getAnalysisGateMessage(lang));
      return;
    }

    const state = this.getPcbState();
    if (!state.opened && !state.coverRemoved) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', ui.engine.needCoverBeforePcbOpen);
      return;
    }

    if (this.solderSession?.isTouching) {
      this.solderSession.isTouching = false;
      this.controls.enabled = true;
      this.toolRig.endScriptedMode();
    }

    if (state.opened) {
      this.pcbFlipTarget = 0;
      this.pcbOpenTarget = 0;
      this.callbacks.onFeedbackToast('info', ui.engine.pcbSeatedToast);
    } else {
      this.pcbOpenTarget = 1;
      this.callbacks.onFeedbackToast('info', ui.engine.pcbOpenedToast);
    }

    repairAudio.unlock();
    repairAudio.playCoverSnap(this.deviceId, 'connector');
    if (this.solderSession) this.pendingPinRefocus = 'solder';
    else if (this.trimSession) this.pendingPinRefocus = 'trim';
    this.emitPcbState();
  }

  public togglePcbFlip(): void {
    const rig = this.assembly?.pcbAssembly;
    if (!rig || this.repairFailed || this.activeSequence) return;
    const lang = this.settings.language;
    const ui = getUiText(lang);

    if (!this.analysisCompleted) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', this.getAnalysisGateMessage(lang));
      return;
    }

    const state = this.getPcbState();
    if (!state.coverRemoved) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', ui.engine.needCoverBeforePcbOpen);
      return;
    }
    if (!state.opened) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', ui.engine.needPcbOpenForFlip);
      return;
    }

    if (this.solderSession?.isTouching) {
      this.solderSession.isTouching = false;
      this.controls.enabled = true;
      this.toolRig.endScriptedMode();
    }

    this.pcbFlipTarget = state.flipped ? 0 : 1;
    repairAudio.unlock();
    repairAudio.playCoverSnap(this.deviceId, 'connector');
    this.callbacks.onFeedbackToast(
      'info',
      this.pcbFlipTarget >= 0.5 ? ui.engine.pcbFlippedToast : ui.engine.pcbReturnedToast,
    );
    if (this.solderSession) this.pendingPinRefocus = 'solder';
    else if (this.trimSession) this.pendingPinRefocus = 'trim';
    this.emitPcbState();
  }

  public focusSolderPins(pinIndex?: number): void {
    const s = this.solderSession;
    if (!s || s.pins.length === 0) return;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const isShortLandscape = height < 460 || width / Math.max(1, height) > 1.9;
    const zoomScale = isShortLandscape ? 1.16 : 1.0;

    if (typeof pinIndex === 'number' && pinIndex >= 0 && pinIndex < s.pins.length) {
      const p = s.pins[pinIndex];
      _camGoalTarget.set(p.x, p.y + 0.02, p.z);
      _camGoalPos.set(
        p.x + 0.14 * zoomScale,
        p.y + 0.88 * zoomScale,
        p.z + 0.62 * zoomScale,
      );
    } else {
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (let i = 0; i < s.pins.length; i++) {
        sx += s.pins[i].x;
        sy += s.pins[i].y;
        sz += s.pins[i].z;
      }
      const inv = 1 / s.pins.length;
      _camGoalTarget.set(sx * inv, sy * inv + 0.02, sz * inv);
      _camGoalPos.set(
        _camGoalTarget.x + 0.2 * zoomScale,
        _camGoalTarget.y + 1.06 * zoomScale,
        _camGoalTarget.z + 0.78 * zoomScale,
      );
    }
    this.camTransitionActive = true;
  }

  public setJumperGauge(gauge: JumperGaugeId): void {
    this.selectedJumperGauge = gauge;
    if (this.brokenTraceStage >= 4) {
      this.assembly?.setBrokenTraceState?.({
        stage: this.brokenTraceStage,
        scrapeProgress: 1,
        gauge,
      });
    }
    this.emitJumperWireState();
  }

  public focusJumperPads(): void {
    this.focusSolderPins();
  }

  private emitJumperWireState(): void {
    if (!this.callbacks.onJumperWireState) return;
    const lang = this.settings.language;
    const deviceCase = this.getActiveDeviceCase(lang);
    const step = deviceCase.steps[this.currentStepIndex];
    if (!step || step.actionKind !== 'solder_jumper') {
      this.callbacks.onJumperWireState(null);
      return;
    }
    const targetId = step.targetPartIds[0];
    const partName = (targetId && deviceCase.parts[targetId]?.name) || step.title;
    const requiredGauge = getRequiredJumperGauge(this.deviceId);
    this.callbacks.onJumperWireState({
      active: true,
      partName,
      requiredGauge,
      selectedGauge: this.selectedJumperGauge,
      traceLineLabel: getTraceLineLabel(this.deviceId, lang),
      gaugeMatched: this.selectedJumperGauge === requiredGauge,
    });
  }

  public setLeadTrimLength(mm: number): void {
    const clamped = Math.max(0.5, Math.min(4.0, Math.round(mm * 10) / 10));
    if (!this.trimSession) return;
    this.trimSession.trimLengthMm = clamped;
    this.emitLeadTrimState();
  }

  public focusLeadTrimPins(pinIndex?: number): void {
    const t = this.trimSession;
    if (!t || t.pins.length === 0) return;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const isShortLandscape = height < 460 || width / Math.max(1, height) > 1.9;
    const zoomScale = isShortLandscape ? 1.16 : 1.0;

    if (typeof pinIndex === 'number' && pinIndex >= 0 && pinIndex < t.pins.length) {
      const p = t.pins[pinIndex];
      _camGoalTarget.set(p.x, p.y + 0.05, p.z);
      _camGoalPos.set(
        p.x + 0.14 * zoomScale,
        p.y + 0.85 * zoomScale,
        p.z + 0.62 * zoomScale,
      );
    } else {
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (let i = 0; i < t.pins.length; i++) {
        sx += t.pins[i].x;
        sy += t.pins[i].y;
        sz += t.pins[i].z;
      }
      const inv = 1 / t.pins.length;
      _camGoalTarget.set(sx * inv, sy * inv + 0.05, sz * inv);
      _camGoalPos.set(
        _camGoalTarget.x + 0.2 * zoomScale,
        _camGoalTarget.y + 1.02 * zoomScale,
        _camGoalTarget.z + 0.76 * zoomScale,
      );
    }
    this.camTransitionActive = true;
  }

  private emitPowerTestProgress(force = false): void {
    if (!this.callbacks.onPowerTestProgress) return;
    const st = this.powerTestState;
    if (!st) {
      this.callbacks.onPowerTestProgress(null);
      return;
    }
    const now = performance.now();
    if (!force && now - this.lastPowerTestEmitTs < 55) return;
    this.lastPowerTestEmitTs = now;

    const ps = this.computePowerState();
    const isPhone = isSmartphoneDevice(this.deviceId);
    const currentText = !st.cableConnected
      ? '0.00 A'
      : st.powerPressed
        ? isPhone
          ? this.phoneFault === 'charging_port'
            ? '2.40 A (PD)'
            : '1.85 A'
          : this.deviceId === 'laptop'
            ? '3.10 A'
            : this.deviceId === 'inverter'
              ? '14.5 A'
              : this.deviceId === 'powerbank'
                ? '2.40 A (PD)'
                : this.deviceId === 'adapter'
                  ? '3.20 A'
                  : '1.42 A'
        : isPhone || this.deviceId === 'powerbank'
          ? '0.45 A'
          : '0.08 A';

    const tempText = st.powerPressed
      ? this.deviceId === 'laptop'
        ? '46.2°C'
        : this.deviceId === 'psu' || this.deviceId === 'inverter'
          ? '38.4°C'
          : '34.8°C'
      : '26.5°C';

    this.callbacks.onPowerTestProgress({
      active: st.active,
      phase: st.phase,
      cableConnected: st.cableConnected,
      powerPressed: st.powerPressed,
      bootProgress: st.bootProgress,
      loadChecked: {
        railVoltage: st.railChecked,
        primaryFunction: st.functionChecked,
        thermalLoad: st.thermalChecked,
      },
      voltageText: st.cableConnected ? ps.voltageDisplay : '0.00 V (Idle)',
      currentText,
      tempText,
    });
  }

  public runPowerTest(): void {
    if (this.repairFailed) return;
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const currentStep = deviceCase.steps[this.currentStepIndex];

    if (!currentStep || currentStep.actionKind !== 'power_test') {
      this.registerMistake(null, ui.engine.powerTestBlocked);
      return;
    }

    if (
      this.assembly?.pcbAssembly &&
      (this.pcbOpenTarget >= 0.5 || this.pcbFlipTarget >= 0.5)
    ) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', ui.engine.needPcbSeatBeforeClose);
      this.emitPcbState();
      return;
    }

    if (!this.assembly) return;

    if (this.powerTestState?.active) {
      this.advancePowerTestStep();
      return;
    }

    this.powerTestState = {
      active: true,
      phase: 'connect_power',
      cableConnected: false,
      cableProgress: 0,
      powerPressed: false,
      bootProgress: 0,
      railChecked: false,
      functionChecked: false,
      thermalChecked: false,
    };

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const distScale = height < 460 || width / Math.max(1, height) > 1.9 ? 1.15 : 1.0;
    _camGoalTarget.set(0, 0.18, 0.2);
    _camGoalPos.set(0.32 * distScale, 3.05 * distScale, 3.35 * distScale);
    this.camTransitionActive = true;

    repairAudio.unlock();
    repairAudio.playHintChime();
    this.emitPowerTestProgress(true);
  }

  public advancePowerTestStep(): void {
    const st = this.powerTestState;
    if (!st || !st.active || !this.assembly) return;

    if (st.phase === 'connect_power') {
      st.cableConnected = true;
      st.cableProgress = 0.02;
      st.phase = 'press_power';
      repairAudio.playCoverSnap(this.deviceId, 'connector');
      this.assembly.setTestCableState?.(true, 0.02);
      this.emitPowerTestProgress(true);
      return;
    }

    if (st.phase === 'press_power') {
      st.powerPressed = true;
      st.bootProgress = 0.02;
      st.phase = 'verify_load';
      this.poweredOn = true;

      if (this.assembly.isBackDisplayPhone || this.deviceId === 'monitor') {
        this.displayFlipTarget = 1;
      }

      this.assembly.powerLedMaterials.forEach((m) => {
        m.emissiveIntensity = 2.4;
      });
      this.assembly.onPowerButtonPress?.();
      this.assembly.onPowerDisplay?.();
      this.assembly.parts.forEach((p) => {
        p.onVisualRepair?.('powered');
      });

      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      const distScale = height < 460 || width / Math.max(1, height) > 1.9 ? 1.14 : 1.0;
      _camGoalTarget.set(0, 0.25, 0);
      _camGoalPos.set(0.12, 3.35 * distScale, 2.15 * distScale);
      this.camTransitionActive = true;

      repairAudio.playPowerOnChime();
      repairAudio.setPoweredFanActive(true, this.deviceId);
      this.refreshThermalSnapshot();
      this.emitPowerState();
      this.emitPowerTestProgress(true);
      return;
    }

    if (st.phase === 'passed') {
      this.confirmPowerTestCompletion();
    }
  }

  public triggerPhonePowerButtonVisual(): void {
    this.assembly?.onPowerButtonPress?.();
    repairAudio.unlock();
    repairAudio.playCoverSnap(this.deviceId, 'connector');
  }

  public setPhoneScreenAwake(awake: boolean): void {
    if (!this.assembly) return;
    if (awake) {
      this.assembly.onPowerDisplay?.();
      if (this.assembly.isBackDisplayPhone || this.deviceId === 'monitor') {
        this.displayFlipTarget = 1;
      }
    }
    this.assembly.poweredDisplayMaterials.forEach((mat) => {
      if (awake) {
        mat.color.setHex(0xffffff);
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 1.32;
      } else {
        mat.color.setHex(0x111827);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
      mat.needsUpdate = true;
    });
    this.assembly.powerLedMaterials.forEach((m) => {
      m.emissiveIntensity = awake ? 2.4 : 0.3;
    });
  }

  public confirmPowerTestCompletion(): void {
    const st = this.powerTestState;
    if (!st || !st.active || st.phase !== 'passed') return;

    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const currentStep = deviceCase.steps[this.currentStepIndex];

    this.powerTestState = null;
    this.callbacks.onPowerTestProgress?.(null);

    const completedStepIndex = this.currentStepIndex;
    if (currentStep && currentStep.actionKind === 'power_test') {
      this.currentStepIndex++;
      this.callbacks.onStepCompleted(this.currentStepIndex);
    }
    this.refreshThermalSnapshot();
    this.emitPowerState();
    this.callbacks.onPowerTestComplete();

    this.scheduleJournalMilestone(
      'power_test_pass',
      completedStepIndex,
      currentStep?.title ?? ui.hud.powerTestBtn,
      deviceCase.powerTestResult.summary,
      ui.hud.powerTestBtn,
      260,
    );
  }

  public captureThumbnail(): string | null {
    if (this.disposed || !this.renderer || !this.scene || !this.camera) return null;
    try {
      this.renderScene();
      const src = this.renderer.domElement;
      if (!src.width || !src.height) return null;

      if (!this.screenshotCanvas) {
        this.screenshotCanvas = document.createElement('canvas');
        this.screenshotCanvas.width = 420;
        this.screenshotCanvas.height = 236;
      }

      const dst = this.screenshotCanvas;
      const ctx = dst.getContext('2d');
      if (!ctx) return null;

      // Center-crop / cover into crisp 16:9 thumbnail
      const targetW = dst.width;
      const targetH = dst.height;
      const srcAspect = src.width / src.height;
      const dstAspect = targetW / targetH;
      let sx = 0;
      let sy = 0;
      let sw = src.width;
      let sh = src.height;

      if (srcAspect > dstAspect) {
        sw = Math.round(src.height * dstAspect);
        sx = Math.round((src.width - sw) / 2);
      } else {
        sh = Math.round(src.width / dstAspect);
        sy = Math.round((src.height - sh) / 2);
      }

      ctx.fillStyle = '#0b0f17';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(src, sx, sy, sw, sh, 0, 0, targetW, targetH);
      return dst.toDataURL('image/jpeg', 0.74);
    } catch {
      return null;
    }
  }

  public captureManualSnapshot(): void {
    repairAudio.unlock();
    repairAudio.playThermalShutter();
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const toolInfo = getLocalizedToolInfo(lang);
    const step = deviceCase.steps[this.currentStepIndex];
    const toolMeta = toolInfo.find((t) => t.id === this.currentTool);
    const selected = this.selectedPartId ? deviceCase.parts[this.selectedPartId] : null;
    const stepTitle = step
      ? `${ui.appToasts.journalSnapshotPrefix} · ${step.title}`
      : ui.appToasts.journalSnapshotPrefix;
    const summary = selected
      ? `${selected.name} — ${ui.appToasts.journalSnapshotSummary}`
      : ui.appToasts.journalSnapshotSummary;

    this.scheduleJournalMilestone(
      'manual_snapshot',
      this.currentStepIndex,
      stepTitle,
      summary,
      toolMeta?.shortName ?? ui.journalModal.milestoneLabels.manual_snapshot,
      0,
    );
  }

  private clearJournalTimers(): void {
    this.journalTimers.forEach((id) => window.clearTimeout(id));
    this.journalTimers = [];
  }

  private scheduleJournalMilestone(
    milestoneKind: JournalMilestoneKind,
    stepIndex: number,
    stepTitle: string,
    summary: string,
    toolLabel: string,
    delayMs = 0,
  ): void {
    const token = this.journalSessionToken;
    const emit = () => {
      if (this.disposed || token !== this.journalSessionToken) return;
      const screenshotDataUrl = this.captureThumbnail();
      this.callbacks.onJournalMilestone({
        stepIndex,
        stepTitle,
        milestoneKind,
        summary,
        toolLabel,
        screenshotDataUrl,
        timestamp: new Date().toISOString(),
      });
    };

    if (delayMs <= 0) {
      emit();
      return;
    }
    const timerId = window.setTimeout(emit, delayMs);
    this.journalTimers.push(timerId);
  }

  private mapClientPointToStage(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onDelayedResize);
    document.addEventListener('fullscreenchange', this.onDelayedResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private onDelayedResize = (): void => {
    this.onResize();
    window.clearTimeout(this.delayedResizeTimer);
    this.delayedResizeTimer = window.setTimeout(this.onResize, 120);
  };

  private onPointerCancel = (): void => {
    this.releaseActiveInteractiveTools();
  };

  private onWindowBlur = (): void => {
    this.releaseActiveInteractiveTools();
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    if (width === this.lastViewportW && height === this.lastViewportH) return;
    this.lastViewportW = width;
    this.lastViewportH = height;

    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    this.camera.fov = height < 460 ? 44 : aspect > 2.0 ? 43 : 42;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
    this.bloomPass?.setSize(
      Math.max(1, Math.floor(width * 0.5)),
      Math.max(1, Math.floor(height * 0.5)),
    );
  };

  private updatePointerNdc(e: PointerEvent): void {
    const dom = this.renderer.domElement;
    const w = dom.clientWidth || 1;
    const h = dom.clientHeight || 1;
    const pt = this.mapClientPointToStage(e.clientX, e.clientY);
    _pointer.x = (pt.x / w) * 2 - 1;
    _pointer.y = -(pt.y / h) * 2 + 1;
  }

  private resolveFlippedPcbHit(
    rawHit: { partId: string; point: THREE.Vector3 } | null,
  ): { partId: string; point: THREE.Vector3 } | null {
    const pcbRig = this.assembly?.pcbAssembly;
    if (!pcbRig || (this.pcbFlipTarget < 0.5 && this.pcbFlipCurrent < 0.5)) {
      return rawHit;
    }
    if (!this.analysisCompleted) return rawHit;
    const step = this.getActiveDeviceCase()?.steps[this.currentStepIndex];
    if (!step) return rawHit;

    const effectiveTargets = this.getEffectiveStepTargets(step);
    if (
      rawHit &&
      effectiveTargets.includes(rawHit.partId) &&
      !this.completedSubTargets.has(rawHit.partId)
    ) {
      return rawHit;
    }

    const candIds = effectiveTargets.filter(
      (id) => pcbRig.mountedPartIds.has(id) && !this.completedSubTargets.has(id),
    );
    if (candIds.length === 0) return rawHit;

    pcbRig.jointContainer.updateMatrixWorld(true);
    let bestCandId: string | null = null;
    let bestPinWorld: THREE.Vector3 | null = null;
    let bestDist = Infinity;

    for (const candId of candIds) {
      let worldPins: THREE.Vector3[] = [];
      if (this.solderSession && this.solderSession.partId === candId) {
        worldPins = this.solderSession.pins;
      } else if (this.trimSession && this.trimSession.partId === candId) {
        worldPins = this.trimSession.pins;
      } else {
        const partNode = this.assembly?.parts.get(candId);
        if (!partNode) continue;
        const coords = getPartProcessCoordinates(
          this.deviceId,
          candId,
          partNode.group.position.clone(),
          this.phoneFault,
        );
        const mountKind = getPartMountKind(this.deviceId, candId);
        const rawPins = mountKind === 'tht' ? coords.thtUndersidePins : coords.solderPins;
        worldPins = rawPins.map((p) =>
          p.clone().add(partNode.group.position).applyMatrix4(pcbRig.jointContainer.matrixWorld),
        );
      }

      for (const wp of worldPins) {
        const d = _raycaster.ray.distanceToPoint(wp);
        if (d < bestDist) {
          bestDist = d;
          bestCandId = candId;
          bestPinWorld = wp;
        }
      }
    }

    const hitPcbCarrier = Boolean(rawHit && pcbRig.mountedPartIds.has(rawHit.partId));
    if (bestCandId && bestPinWorld && bestDist < (hitPcbCarrier ? 1.85 : 0.95)) {
      return { partId: bestCandId, point: bestPinWorld.clone() };
    }

    return rawHit;
  }

  private pickTarget(
    e: PointerEvent,
  ):
    | { kind: 'part'; partId: string; point: THREE.Vector3 }
    | { kind: 'cabinet'; drawerId: CabinetDrawerId; point: THREE.Vector3 }
    | { kind: 'cabinet_toggle_all'; point: THREE.Vector3 }
    | { kind: 'rack_tool'; toolId: ToolId; point: THREE.Vector3 }
    | null {
    if (!this.assembly) return null;
    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_pointer, this.camera);

    const partHits = _raycaster.intersectObjects(this.assembly.interactiveMeshes, false);
    const cabHits = _raycaster.intersectObjects(this.cabinet.interactiveMeshes, false);
    const rackHits = this.toolRack.root.visible
      ? _raycaster.intersectObjects(this.toolRack.interactiveMeshes, false)
      : [];

    const bestPart = partHits[0];
    const bestCab = cabHits[0];
    const bestRack = rackHits[0];

    let bestDist = Infinity;
    let choice:
      | { kind: 'part'; partId: string; point: THREE.Vector3 }
      | { kind: 'cabinet'; drawerId: CabinetDrawerId; point: THREE.Vector3 }
      | { kind: 'cabinet_toggle_all'; point: THREE.Vector3 }
      | { kind: 'rack_tool'; toolId: ToolId; point: THREE.Vector3 }
      | null = null;

    if (bestCab && bestCab.distance < bestDist) {
      if (bestCab.object.userData.cabinetToggleAll) {
        bestDist = bestCab.distance;
        choice = { kind: 'cabinet_toggle_all', point: bestCab.point };
      } else {
        const drawerId = bestCab.object.userData.cabinetDrawerId as CabinetDrawerId | undefined;
        if (drawerId) {
          bestDist = bestCab.distance;
          choice = { kind: 'cabinet', drawerId, point: bestCab.point };
        }
      }
    }

    if (bestRack && bestRack.distance < bestDist) {
      const toolId = bestRack.object.userData.rackToolId as ToolId | undefined;
      if (toolId) {
        bestDist = bestRack.distance;
        choice = { kind: 'rack_tool', toolId, point: bestRack.point };
      }
    }

    if (bestPart && bestPart.distance < bestDist) {
      const partId = bestPart.object.userData.partId as string | undefined;
      if (partId) {
        bestDist = bestPart.distance;
        choice = { kind: 'part', partId, point: bestPart.point };
      }
    }

    if (choice === null || choice.kind === 'part') {
      const resolved = this.resolveFlippedPcbHit(
        choice ? { partId: choice.partId, point: choice.point } : null,
      );
      if (resolved) {
        choice = { kind: 'part', partId: resolved.partId, point: resolved.point };
      }
    }

    return choice;
  }

  private pickAssemblyPart(e: PointerEvent): { partId: string; point: THREE.Vector3 } | null {
    if (!this.assembly) return null;
    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_pointer, this.camera);
    const hits = _raycaster.intersectObjects(this.assembly.interactiveMeshes, false);
    const best = hits[0];
    const rawPartId = best?.object.userData.partId as string | undefined;
    const rawHit = best && rawPartId ? { partId: rawPartId, point: best.point } : null;
    return this.resolveFlippedPcbHit(rawHit);
  }

  private checkSafetyAndStagingForPart(partId: string, hitPoint: THREE.Vector3): boolean {
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const partSpec = deviceCase.parts[partId];
    const step = deviceCase.steps[this.currentStepIndex];
    if (!partSpec || !step) return false;

    if (
      (this.difficulty === 'hard' || this.difficulty === 'expert') &&
      !partSpec.isScrew &&
      !partSpec.isCover &&
      !this.isDeviceCoverRemoved() &&
      !(this.currentTool === 'safety' && step.actionKind === 'safety_esd') &&
      !(!this.analysisCompleted && this.currentTool === 'multimeter') &&
      this.currentTool !== 'inspect'
    ) {
      this.safetyMistakes++;
      this.registerMistake(hitPoint, ui.engine.coverBlockedWarning);
      return false;
    }

    if (
      partSpec.requiresDischargeBeforeTouch &&
      !this.hvDischarged &&
      this.currentTool !== 'safety' &&
      step.actionKind !== 'unscrew' &&
      step.actionKind !== 'remove_cover'
    ) {
      this.safetyMistakes++;
      this.registerMistake(hitPoint, ui.engine.needDischargeWarning(partSpec.name));
      return false;
    }

    if (
      partSpec.requiresBatteryDisconnect &&
      partId !== 'sm_battery' &&
      partId !== 's4g_battery' &&
      partId !== 'ios_battery' &&
      partId !== 'lp_battery' &&
      partId !== 'pb_battery' &&
      !this.batteryDisconnected &&
      (this.deviceId === 'smartphone_android' ||
        this.deviceId === 'smartphone_4g' ||
        this.deviceId === 'smartphone_ios' ||
        this.deviceId === 'laptop' ||
        this.deviceId === 'powerbank') &&
      step.actionKind !== 'unscrew' &&
      step.actionKind !== 'remove_cover' &&
      step.actionKind !== 'safety_esd'
    ) {
      this.safetyMistakes++;
      this.registerMistake(hitPoint, ui.engine.needBatteryDisconnectWarning(partSpec.name));
      return false;
    }

    if (
      (this.difficulty === 'hard' || this.difficulty === 'expert') &&
      !this.esdProtected &&
      !partSpec.isScrew &&
      !partSpec.isCover &&
      step.actionKind !== 'safety_esd' &&
      step.actionKind !== 'disconnect_battery' &&
      step.actionKind !== 'safety_discharge' &&
      this.currentTool !== 'safety'
    ) {
      this.safetyMistakes++;
      this.registerMistake(hitPoint, ui.engine.needEsdWarning);
      return false;
    }

    const screwCoverPair: Record<string, string> = {
      sm_screws: 'sm_backcover',
      s4g_screws: 's4g_backcover',
      pb_screws: 'pb_cover',
    };
    const reqCoverForScrew = screwCoverPair[partId];
    if (reqCoverForScrew) {
      const coverNode = this.assembly?.parts.get(reqCoverForScrew);
      if (coverNode && coverNode.targetRemoved < 0.5) {
        this.safetyMistakes++;
        this.registerMistake(hitPoint, `${ui.engine.coverFirstForScrews} (${partSpec.name})`);
        return false;
      }
    }

    const isThtWorkStep =
      (step.actionKind === 'desolder_replace' ||
        step.actionKind === 'reflow_solder' ||
        step.actionKind === 'trim_leads') &&
      (THT_PART_IDS.has(partId) || getPartMountKind(this.deviceId, partId) === 'tht');
    if (isThtWorkStep && this.assembly?.pcbAssembly && this.pcbFlipTarget < 0.5) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', `${ui.engine.needPcbFlipForTht} (${partSpec.name})`);
      this.emitPcbState();
      return false;
    }

    if (
      (step.actionKind === 'fasten_screws' || step.actionKind === 'reinstall_cover') &&
      this.assembly?.pcbAssembly &&
      (this.pcbOpenTarget >= 0.5 || this.pcbFlipTarget >= 0.5)
    ) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', ui.engine.needPcbSeatBeforeClose);
      this.emitPcbState();
      return false;
    }

    const neededSpareId = getRequiredSparePartForStep(this.deviceId, step.actionKind, partId);
    if (
      neededSpareId &&
      !this.completedSubTargets.has(partId) &&
      !this.stagedStepPartKeys.has(`${step.id}:${neededSpareId}`)
    ) {
      const targetDrawerId = getDrawerForSparePart(neededSpareId);
      const drawerTitle = getDrawerTitle(targetDrawerId, lang);
      const partName =
        getLocalizedSparePart(SPARE_PART_MAP[neededSpareId], lang)?.name ?? neededSpareId;
      this.cabinet.flashDrawerPrompt(targetDrawerId);
      repairAudio.playHintChime();
      this.callbacks.onFeedbackToast(
        'warning',
        ui.engine.cabinet.needPickupToast(partName, drawerTitle),
      );
      return false;
    }

    return true;
  }

  private findClosestPinToRay(pins: THREE.Vector3[], pinDone: boolean[]): number {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < pins.length; i++) {
      if (pinDone[i]) continue;
      const d = _raycaster.ray.distanceToPoint(pins[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestDist < 0.45 ? bestIdx : -1;
  }

  private onPointerDown = (e: PointerEvent): void => {
    repairAudio.unlock();
    const pt = this.mapClientPointToStage(e.clientX, e.clientY);
    this.pointerDownX = pt.x;
    this.pointerDownY = pt.y;

    if (this.repairFailed || this.activeSequence) return;
    if (!this.analysisCompleted) return;
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const step = deviceCase.steps[this.currentStepIndex];
    if (!step) return;

    // 1. Interactive motion-based cleaning / pad scraping (press & drag back and forth!)
    if (
      (step.actionKind === 'clean_thermal' && this.currentTool === 'thermal') ||
      (step.actionKind === 'scrape_pad' && this.currentTool === 'inspect')
    ) {
      const hit = this.pickTarget(e);
      const effectiveTargets = this.getEffectiveStepTargets(step);
      if (
        hit?.kind === 'part' &&
        effectiveTargets.includes(hit.partId) &&
        !this.completedSubTargets.has(hit.partId)
      ) {
        if (!this.checkSafetyAndStagingForPart(hit.partId, hit.point)) {
          return;
        }
        const partNode = this.assembly?.parts.get(hit.partId);
        const partSpec = deviceCase.parts[hit.partId];
        if (!partNode || !partSpec) return;

        const mode: 'clean' | 'scrape' = step.actionKind === 'scrape_pad' ? 'scrape' : 'clean';
        const coords = getPartProcessCoordinates(
          this.deviceId,
          hit.partId,
          hit.point,
          this.phoneFault,
        );
        const partOffset = partNode.group.position;
        coords.installTarget.add(partOffset);
        coords.cleanPoints.forEach((p) => p.add(partOffset));

        const prevProgress = this.scrubProgressByPart.get(hit.partId) ?? 0;
        this.controls.enabled = false;
        this.interactiveScrub = {
          stepId: step.id,
          partId: hit.partId,
          partName: partSpec.name,
          progress: prevProgress,
          lastX: pt.x,
          lastY: pt.y,
          lastTickAudioTs: 0,
          lastParticleTs: 0,
          lastUiEmitTs: performance.now(),
          lastRaycastTs: performance.now(),
          cachedOverPart: true,
          cachedBrushPoint: hit.point.clone(),
          sweepPhase: 0,
          mode,
          coords,
        };
        this.toolRig.setInteractiveScrubBrush(
          hit.point,
          0,
          mode === 'scrape' ? 'inspect' : 'thermal',
        );
        this.callbacks.onScrubState?.({
          active: true,
          mode,
          partName: partSpec.name,
          progress: prevProgress,
          isMoving: false,
        });
        this.callbacks.onFeedbackToast(
          'info',
          mode === 'scrape' ? ui.hud.scrapePanel.idleHint : ui.engine.cabinet.processCleanIpaDetail,
        );
        return;
      }
    }

    // 2. Interactive thermal soldering / Hot Air rework (hold tip/nozzle on pin to heat, lift to cool!)
    if (
      (step.actionKind === 'desolder_replace' ||
        step.actionKind === 'reflow_solder' ||
        step.actionKind === 'tin_pad' ||
        step.actionKind === 'solder_jumper') &&
      (this.currentTool === 'solder' || this.currentTool === 'hot_air')
    ) {
      this.updatePointerNdc(e);
      _raycaster.setFromCamera(_pointer, this.camera);
      const hit = this.pickTarget(e);
      const effectiveTargets = this.getEffectiveStepTargets(step);
      if (
        hit?.kind === 'part' &&
        effectiveTargets.includes(hit.partId) &&
        !this.completedSubTargets.has(hit.partId) &&
        this.solderSession?.partId !== hit.partId
      ) {
        if (!this.checkSafetyAndStagingForPart(hit.partId, hit.point)) {
          return;
        }
        this.syncSolderSessionForStep(hit.partId);
      }

      if (this.solderSession) {
        const nearPinIdx = this.findClosestPinToRay(
          this.solderSession.pins,
          this.solderSession.pinDone,
        );
        const hitTargetPart =
          hit?.kind === 'part' && hit.partId === this.solderSession.partId;

        if (nearPinIdx !== -1 || hitTargetPart) {
          if (!this.checkToolReady(this.currentTool)) {
            return;
          }
        const refPoint =
          nearPinIdx !== -1
            ? this.solderSession.pins[nearPinIdx]
            : (hit?.point ?? this.solderSession.pins[0]);

        if (!this.checkSafetyAndStagingForPart(this.solderSession.partId, refPoint)) {
          return;
        }

        if (step.actionKind === 'solder_jumper') {
          const reqGauge = getRequiredJumperGauge(this.deviceId);
          if (this.selectedJumperGauge !== reqGauge) {
            repairAudio.playErrorBuzz();
            this.callbacks.onFeedbackToast(
              'warning',
              ui.engine.jumperGaugeMismatch(this.selectedJumperGauge, reqGauge),
            );
            this.emitJumperWireState();
            return;
          }
        }

        const chosenIdx =
          nearPinIdx !== -1
            ? nearPinIdx
            : this.solderSession.pinDone.findIndex((d) => !d);
        if (chosenIdx !== -1) {
          this.controls.enabled = false;
          this.solderSession.activePinIndex = chosenIdx;
          this.solderSession.isTouching = true;
          this.solderSession.overheatWarned = false;
          this.hotAirHighAirflowWarned = false;
          const pinPos = this.solderSession.pins[chosenIdx];
          const heat01 = THREE.MathUtils.clamp(
            (this.solderSession.pinTempsC[chosenIdx] - 120) / 260,
            0,
            1,
          );
          if (this.currentTool === 'hot_air') {
            this.toolRig.setInteractiveHotAirHold(
              pinPos,
              Math.max(heat01, (this.hotAirSettings.tempC - 100) / 380),
              this.hotAirSettings.airflow / 100,
              true,
            );
            repairAudio.setHotAirParams(
              this.hotAirSettings.airflow,
              this.hotAirSettings.tempC,
              true,
            );
          } else {
            this.toolRig.setInteractiveSolderHold(pinPos, heat01, true);
          }
          this.emitSolderThermalState(true);
          return;
        }
      }
    }
    }

    // 3. Free Hot Air Blower continuous airflow/pre-heat when holding over any board part
    if (this.currentTool === 'hot_air') {
      const hit = this.pickTarget(e);
      if (hit?.kind === 'part') {
        if (!this.checkToolReady('hot_air')) return;
        this.controls.enabled = false;
        this.freeHotAirHold = {
          partId: hit.partId,
          point: hit.point.clone(),
          lastParticleTs: performance.now(),
        };
        const heat01 = (this.hotAirSettings.tempC - 100) / 380;
        const air01 = this.hotAirSettings.airflow / 100;
        this.toolRig.setInteractiveHotAirHold(hit.point, heat01, air01, true);
        repairAudio.setHotAirParams(this.hotAirSettings.airflow, this.hotAirSettings.tempC, true);
        this.particles.emit(hit.point, 'hotair', 3, 0.5 + air01 * 0.9);
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now();

    // High-frequency path for motion-based scrubbing (throttled raycast, full-rate stroke tracking)
    if (this.interactiveScrub) {
      const scrub = this.interactiveScrub;
      const pt = this.mapClientPointToStage(e.clientX, e.clientY);
      const dist = Math.hypot(pt.x - scrub.lastX, pt.y - scrub.lastY);
      scrub.lastX = pt.x;
      scrub.lastY = pt.y;

      if (now - scrub.lastRaycastTs >= 28) {
        scrub.lastRaycastTs = now;
        const hit = this.pickAssemblyPart(e);
        const isHit = Boolean(hit && hit.partId === scrub.partId);
        scrub.cachedOverPart = isHit;
        if (isHit && hit) {
          if (!scrub.cachedBrushPoint) scrub.cachedBrushPoint = hit.point.clone();
          else scrub.cachedBrushPoint.copy(hit.point);
        }
      }

      const overPart = scrub.cachedOverPart;
      const brushPos =
        overPart && scrub.cachedBrushPoint
          ? scrub.cachedBrushPoint
          : (scrub.coords.cleanPoints[
              Math.floor(scrub.progress * Math.max(1, scrub.coords.cleanPoints.length - 1))
            ] ?? scrub.coords.installTarget);

      if (dist > 0.6) {
        const gain = (overPart ? dist : dist * 0.62) / 460;
        scrub.progress = Math.min(1, scrub.progress + gain);
        this.scrubProgressByPart.set(scrub.partId, scrub.progress);
        scrub.sweepPhase += dist * 0.085;
        this.toolRig.setInteractiveScrubBrush(
          brushPos,
          Math.sin(scrub.sweepPhase),
          scrub.mode === 'scrape' ? 'inspect' : 'thermal',
        );
        if (scrub.mode === 'scrape') {
          this.assembly?.setBrokenTraceState?.({
            stage: 1,
            scrapeProgress: scrub.progress,
          });
        }

        if (now - scrub.lastParticleTs > 75) {
          scrub.lastParticleTs = now;
          this.particles.emit(brushPos, 'smoke', 2);
        }
        if (dist > 2.2 && now - scrub.lastTickAudioTs > 95) {
          scrub.lastTickAudioTs = now;
          repairAudio.playScrubTick();
        }
      }

      if (now - scrub.lastUiEmitTs > 55 || scrub.progress >= 1) {
        scrub.lastUiEmitTs = now;
        this.callbacks.onScrubState?.({
          active: true,
          mode: scrub.mode,
          partName: scrub.partName,
          progress: scrub.progress,
          isMoving: dist > 0.8,
        });
      }

      if (scrub.progress >= 1) {
        this.completeInteractiveScrub();
      }
      return;
    }

    // Free Hot Air Blower continuous nozzle hover & particle jet (throttled raycast)
    if (this.freeHotAirHold) {
      if (now - this.lastDragRaycastTs >= 28) {
        this.lastDragRaycastTs = now;
        const hit = this.pickAssemblyPart(e);
        if (hit) {
          this.freeHotAirHold.point.copy(hit.point);
          this.freeHotAirHold.partId = hit.partId;
        }
      }
      const heat01 = (this.hotAirSettings.tempC - 100) / 380;
      const air01 = this.hotAirSettings.airflow / 100;
      this.toolRig.setInteractiveHotAirHold(this.freeHotAirHold.point, heat01, air01, true);
      if (now - this.freeHotAirHold.lastParticleTs > 85) {
        this.freeHotAirHold.lastParticleTs = now;
        this.particles.emit(this.freeHotAirHold.point, 'hotair', 3, 0.5 + air01 * 0.9);
      }
      return;
    }

    // Pin switching if dragging soldering iron or hot air nozzle across pins (throttled)
    if (this.solderSession?.isTouching) {
      if (now - this.lastDragRaycastTs >= 28) {
        this.lastDragRaycastTs = now;
        this.updatePointerNdc(e);
        _raycaster.setFromCamera(_pointer, this.camera);
        const nearIdx = this.findClosestPinToRay(
          this.solderSession.pins,
          this.solderSession.pinDone,
        );
        if (nearIdx !== -1 && nearIdx !== this.solderSession.activePinIndex) {
          this.solderSession.activePinIndex = nearIdx;
          this.solderSession.overheatWarned = false;
          this.emitSolderThermalState(true);
        }
      }
      return;
    }

    if (now - this.lastHoverRaycastTs < 32) return; // throttle ~31Hz for smooth 3D tool tracking
    this.lastHoverRaycastTs = now;

    if (this.activeSequence) {
      this.toolRig.setHoverPoint(null);
      this.toolRack.setOverDevice(false);
      return;
    }

    const hit = this.pickTarget(e);
    if (hit?.kind === 'cabinet' || hit?.kind === 'cabinet_toggle_all') {
      this.toolRig.setHoverPoint(null);
      this.toolRack.setOverDevice(false);
      this.toolRack.setHoveredTool(null);
      this.hoveredRackTool = null;
      const nextDrawer = hit.kind === 'cabinet' ? hit.drawerId : null;
      this.cabinet.setHoveredDrawer(nextDrawer);
      this.hoveredDrawerId = nextDrawer;
      repairAudio.setToolHoverActive(false, null);
      if (this.hoveredPartId !== null) {
        this.hoveredPartId = null;
        this.callbacks.onPartHover(null);
      }
      this.renderer.domElement.style.cursor = 'pointer';
      return;
    }

    if (hit?.kind === 'rack_tool') {
      this.toolRig.setHoverPoint(null);
      this.toolRack.setOverDevice(false);
      if (this.hoveredDrawerId !== null) {
        this.hoveredDrawerId = null;
        this.cabinet.setHoveredDrawer(null);
      }
      this.hoveredRackTool = hit.toolId;
      this.toolRack.setHoveredTool(hit.toolId);
      repairAudio.setToolHoverActive(false, null);
      if (this.hoveredPartId !== null) {
        this.hoveredPartId = null;
        this.callbacks.onPartHover(null);
      }
      this.renderer.domElement.style.cursor = 'pointer';
      return;
    }

    if (this.hoveredDrawerId !== null) {
      this.hoveredDrawerId = null;
      this.cabinet.setHoveredDrawer(null);
    }
    if (this.hoveredRackTool !== null) {
      this.hoveredRackTool = null;
      this.toolRack.setHoveredTool(null);
    }

    const isOverPart = hit?.kind === 'part';
    this.toolRig.setHoverPoint(isOverPart ? hit.point : null);
    this.toolRack.setOverDevice(isOverPart);
    const nextHover = isOverPart ? hit.partId : null;
    const hoverSpec = nextHover
      ? this.getActiveDeviceCase(this.settings.language).parts[nextHover] ?? null
      : null;
    repairAudio.setToolHoverActive(Boolean(hit), hoverSpec?.category ?? null);
    if (nextHover !== this.hoveredPartId) {
      this.hoveredPartId = nextHover;
      this.renderer.domElement.style.cursor = nextHover ? 'crosshair' : 'grab';
      this.callbacks.onPartHover(hoverSpec);
      if (this.thermalActive && nextHover) {
        this.emitThermalProbe(nextHover);
      }
    }
  };

  private releaseActiveInteractiveTools(): boolean {
    let handled = false;
    if (this.interactiveScrub) {
      const scrub = this.interactiveScrub;
      this.interactiveScrub = null;
      this.controls.enabled = true;
      this.toolRig.setInteractiveScrubBrush(null);
      this.callbacks.onScrubState?.({
        active: true,
        mode: scrub.mode,
        partName: scrub.partName,
        progress: scrub.progress,
        isMoving: false,
      });
      handled = true;
    }
    if (this.freeHotAirHold) {
      const partId = this.freeHotAirHold.partId;
      this.freeHotAirHold = null;
      this.controls.enabled = true;
      this.toolRig.setInteractiveHotAirHold(null, 0, 0, false);
      repairAudio.setHotAirParams(this.hotAirSettings.airflow, this.hotAirSettings.tempC, false);
      this.emitToolWear('hot_air', 0.45);
      const partSpec = this.getActiveDeviceCase(this.settings.language).parts[partId];
      if (partSpec) {
        const lang = this.settings.language;
        const msg =
          lang === 'en'
            ? `Pre-heated ${partSpec.name} (${this.hotAirSettings.tempC}°C · ${this.hotAirSettings.airflow}% airflow).`
            : lang === 'id'
              ? `Memanaskan ${partSpec.name} (${this.hotAirSettings.tempC}°C · Angin ${this.hotAirSettings.airflow}%).`
              : `Memanaskan ${partSpec.name} (${this.hotAirSettings.tempC}°C · Angin ${this.hotAirSettings.airflow}%).`;
        this.callbacks.onFeedbackToast('info', msg);
      }
      handled = true;
    }
    if (this.solderSession?.isTouching) {
      this.solderSession.isTouching = false;
      this.controls.enabled = true;
      this.toolRig.endScriptedMode();
      repairAudio.setHotAirParams(this.hotAirSettings.airflow, this.hotAirSettings.tempC, false);
      this.emitSolderThermalState(true);
      handled = true;
    }
    return handled;
  }

  private onPointerLeave = (): void => {
    this.releaseActiveInteractiveTools();
    this.toolRig.setHoverPoint(null);
    this.toolRack.setOverDevice(false);
    repairAudio.setToolHoverActive(false);
    if (this.hoveredDrawerId !== null) {
      this.hoveredDrawerId = null;
      this.cabinet.setHoveredDrawer(null);
    }
    if (this.hoveredRackTool !== null) {
      this.hoveredRackTool = null;
      this.toolRack.setHoveredTool(null);
    }
    if (this.hoveredPartId !== null) {
      this.hoveredPartId = null;
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onPartHover(null);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const wasInteractive = this.releaseActiveInteractiveTools();
    if (wasInteractive) return;
    if (this.repairFailed || this.activeSequence) return;
    const pt = this.mapClientPointToStage(e.clientX, e.clientY);
    const dx = pt.x - this.pointerDownX;
    const dy = pt.y - this.pointerDownY;
    if (dx * dx + dy * dy > 36) return; // user dragged camera, ignore click

    const hit = this.pickTarget(e);
    if (!hit) {
      this.selectedPartId = null;
      this.callbacks.onPartSelected(null);
      return;
    }

    if (hit.kind === 'cabinet') {
      this.handleCabinetDrawerClick(hit.drawerId);
      return;
    }

    if (hit.kind === 'cabinet_toggle_all') {
      this.toggleCabinet();
      return;
    }

    if (hit.kind === 'rack_tool') {
      const ui = getUiText(this.settings.language);
      this.setTool(hit.toolId);
      this.callbacks.onToolSelected?.(hit.toolId);
      this.callbacks.onFeedbackToast(
        'info',
        ui.engine.toolPickedFromRack(ui.engine.toolNames[hit.toolId]),
      );
      return;
    }

    if (this.powerTestState?.active && hit.kind === 'part') {
      this.advancePowerTestStep();
      return;
    }

    if (
      this.poweredOn &&
      hit.kind === 'part' &&
      (hit.partId === 'sm_power_btn' ||
        hit.partId === 's4g_power_btn' ||
        hit.partId === 'ios_power_btn')
    ) {
      this.triggerPhonePowerButtonVisual();
      return;
    }

    this.handlePartInteraction(hit.partId, hit.point);
  };

  private registerMistake(point: THREE.Vector3 | null, reason: string): void {
    if (this.repairFailed) return;
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const toolInfo = getLocalizedToolInfo(lang);
    this.mistakeCount = Math.min(this.maxMistakes, this.mistakeCount + 1);
    const sparkPos = point ?? _vec3.set(0, 0.28, 0);

    if (this.mistakeCount >= this.maxMistakes) {
      this.repairFailed = true;
      repairAudio.stopAllLoops();
      this.particles.emit(sparkPos, 'spark', 34);
      this.particles.emit(sparkPos, 'smoke', 24);
      this.toolRig.triggerAction('spark_fail', sparkPos);
      repairAudio.playShortCircuitPop();
      this.callbacks.onMistake(this.mistakeCount, reason);
      this.callbacks.onRepairFailed(reason);
      this.emitPowerState();
      this.scheduleJournalMilestone(
        'power_test_fail',
        this.currentStepIndex,
        ui.hud.failureOverlay.title,
        reason,
        toolInfo.find((t) => t.id === this.currentTool)?.shortName ?? 'Workbench',
        120,
      );
      return;
    }

    this.particles.emit(sparkPos, 'spark', 16);
    this.toolRig.triggerAction('spark_fail', sparkPos);
    repairAudio.playErrorBuzz();
    this.emitPowerState();
    this.callbacks.onMistake(this.mistakeCount, reason);
    this.callbacks.onFeedbackToast(
      'danger',
      `${ui.hud.mistakesShort} ${this.mistakeCount}/${this.maxMistakes}: ${reason}`,
    );
  }

  private handlePartInteraction(partId: string, hitPoint: THREE.Vector3): void {
    if (this.repairFailed) return;
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const partSpec = deviceCase.parts[partId];
    const partNode = this.assembly?.parts.get(partId);
    if (!partSpec || !partNode) return;

    this.selectedPartId = partId;
    this.callbacks.onPartSelected(partSpec);

    const step = deviceCase.steps[this.currentStepIndex];
    const effectiveTargets = step ? this.getEffectiveStepTargets(step) : [];

    // 0. Thermal Camera IR scanning (non-contact, always safe!)
    if (this.currentTool === 'thermal_cam') {
      if (!this.checkToolReady('thermal_cam')) return;
      this.toolRig.triggerAction('scan', hitPoint);
      this.refreshThermalSnapshot();
      const probe = this.emitThermalProbe(partId);
      this.emitToolWear('thermal_cam', 1);
      repairAudio.playThermalScanTick(probe?.status ?? 'normal', probe?.spotTempC ?? 32);
      if (probe) {
        if (probe.status === 'cover_blocked') {
          this.callbacks.onFeedbackToast('warning', probe.diagnosis);
        } else if (probe.status === 'hotspot') {
          this.callbacks.onFeedbackToast(
            'danger',
            ui.engine.thermalInspectInfo(partSpec.name, probe.spotTempC, probe.diagnosis),
          );
        } else {
          this.callbacks.onFeedbackToast(
            'info',
            ui.engine.thermalInspectInfo(partSpec.name, probe.spotTempC, probe.diagnosis),
          );
        }
      }
      return;
    }

    // Strict Hard/Expert Mode: touching internal parts while casing cover is still closed
    if (
      (this.difficulty === 'hard' || this.difficulty === 'expert') &&
      !partSpec.isScrew &&
      !partSpec.isCover &&
      !this.isDeviceCoverRemoved() &&
      !(this.currentTool === 'safety' && step?.actionKind === 'safety_esd') &&
      !(!this.analysisCompleted && this.currentTool === 'multimeter') &&
      this.currentTool !== 'inspect'
    ) {
      this.safetyMistakes++;
      this.registerMistake(hitPoint, ui.engine.coverBlockedWarning);
      return;
    }

    // Hard/Expert Mode: allow activating ESD wrist strap proactively with Safety K3 on casing/screws
    if (
      (this.difficulty === 'hard' || this.difficulty === 'expert') &&
      this.currentTool === 'safety' &&
      !this.esdProtected &&
      step?.actionKind !== 'safety_esd' &&
      (partSpec.isCover || partSpec.isScrew)
    ) {
      if (!this.checkToolReady('safety')) return;
      this.esdProtected = true;
      this.toolRig.triggerAction('discharge', hitPoint);
      repairAudio.playEsdSnap();
      this.emitToolWear('safety', 0.6);
      this.callbacks.onFeedbackToast('info', ui.engine.esdSecured);
      return;
    }

    // 1. Careful Dual-Probe Multimeter Testing (Black Probe - COM then Red Probe + VΩmA)
    if (this.currentTool === 'multimeter') {
      if (!this.checkToolReady('multimeter')) return;
      // Real-life hazard: probing an undischarged HV capacitor in Ω / Continuity / Capacitance mode blows fuse & sparks!
      if (
        partSpec.requiresDischargeBeforeTouch &&
        !this.hvDischarged &&
        this.multimeterMode !== 'dc_volts'
      ) {
        this.safetyMistakes++;
        this.registerMistake(hitPoint, ui.engine.needDischargeWarning(partSpec.name));
        return;
      }

      // Fast-fail before running probe animation if dial mode doesn't match the step's required mode
      if (
        step &&
        step.actionKind === 'measure_multimeter' &&
        effectiveTargets.includes(partId) &&
        step.requiredMultimeterMode &&
        step.requiredMultimeterMode !== this.multimeterMode
      ) {
        repairAudio.playErrorBuzz();
        if (this.difficulty === 'easy' || this.difficulty === 'normal') {
          this.callbacks.onFeedbackToast(
            'warning',
            ui.engine.multimeterWrongMode(step.requiredMultimeterMode),
          );
        } else {
          this.registerMistake(
            hitPoint,
            ui.engine.multimeterWrongMode(step.requiredMultimeterMode),
          );
        }
        return;
      }

      const isFaultyState = this.checkIsPartCurrentlyFaulty(partId);
      const readingSet =
        isFaultyState && partSpec.readings.faulty
          ? partSpec.readings.faulty
          : partSpec.readings.healthy;
      const reading = readingSet[this.multimeterMode];
      const coords = getPartProcessCoordinates(
        this.deviceId,
        partId,
        hitPoint,
        this.phoneFault,
      );
      const partParent = partNode.group.parent;
      if (partParent) {
        partParent.updateMatrixWorld(true);
        coords.blackPin.add(partNode.group.position).applyMatrix4(partParent.matrixWorld);
        coords.redPin.add(partNode.group.position).applyMatrix4(partParent.matrixWorld);
      } else {
        const partOffset = partNode.group.position;
        coords.blackPin.add(partOffset);
        coords.redPin.add(partOffset);
      }

      this.focusMultimeterPins(coords.blackPin, coords.redPin);

      this.startSequence({
        kind: 'measure_multimeter',
        stepId: step?.id ?? 'free_probe',
        actionKind: 'measure_multimeter',
        partId,
        partName: partSpec.name,
        tool: 'multimeter',
        elapsed: 0,
        duration: 1.65,
        coords,
        screwPositions: [],
        stageFlags: {},
        onComplete: () => {
          this.emitToolWear('multimeter', 1);
          if (
            step &&
            step.actionKind === 'measure_multimeter' &&
            effectiveTargets.includes(partId)
          ) {
            if (
              !step.requiredMultimeterMode ||
              step.requiredMultimeterMode === this.multimeterMode
            ) {
              if (this.completedSubTargets.has(partId)) {
                this.callbacks.onFeedbackToast(
                  'info',
                  ui.engine.multimeterMeasured(
                    partSpec.name,
                    reading.display,
                    reading.unit,
                    reading.interpretation,
                  ),
                );
              } else {
                this.markSubTargetOrAdvance(
                  partId,
                  ui.engine.multimeterMeasured(
                    partSpec.name,
                    reading.display,
                    reading.unit,
                    reading.interpretation,
                  ),
                );
              }
            } else if (this.difficulty === 'easy' || this.difficulty === 'normal') {
              this.callbacks.onFeedbackToast(
                'warning',
                ui.engine.multimeterWrongMode(step.requiredMultimeterMode),
              );
            } else {
              this.registerMistake(
                hitPoint,
                ui.engine.multimeterWrongMode(step.requiredMultimeterMode),
              );
            }
          } else if (step && step.actionKind === 'measure_multimeter') {
            if (this.difficulty === 'easy' || this.difficulty === 'normal') {
              this.callbacks.onFeedbackToast(
                'info',
                ui.engine.multimeterMeasured(
                  partSpec.name,
                  reading.display,
                  reading.unit,
                  reading.interpretation,
                ),
              );
            } else {
              this.registerMistake(
                hitPoint,
                ui.engine.wrongStepTool(step.title, ui.engine.toolNames[step.requiredTool]),
              );
            }
          } else {
            this.callbacks.onFeedbackToast(
              'info',
              ui.engine.multimeterMeasured(
                partSpec.name,
                reading.display,
                reading.unit,
                reading.interpretation,
              ),
            );
          }
        },
      });
      return;
    }

    if (!this.analysisCompleted) {
      if (this.currentTool === 'inspect') {
        this.toolRig.triggerAction('scan', hitPoint);
        repairAudio.playPartInspect(partSpec, this.deviceId);
        this.callbacks.onFeedbackToast(
          'info',
          `${partSpec.name} — ${partSpec.realLifeCheck}`,
        );
        return;
      }
      if (this.currentTool === 'safety') {
        this.esdProtected = true;
        this.toolRig.triggerAction('discharge', hitPoint);
        repairAudio.playEsdSnap();
        this.callbacks.onFeedbackToast('info', ui.engine.esdSecured);
        return;
      }
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', this.getAnalysisGateMessage(lang));
      return;
    }

    if (!step) {
      repairAudio.playPartInspect(partSpec, this.deviceId);
      this.callbacks.onFeedbackToast(
        'info',
        ui.engine.wrongToolInspect(partSpec.name, ui.hud.stepCompletedBadge),
      );
      return;
    }

    // 2. Real-life safety interlock checks!
    if (
      partSpec.requiresDischargeBeforeTouch &&
      !this.hvDischarged &&
      this.currentTool !== 'safety' &&
      step.actionKind !== 'unscrew' &&
      step.actionKind !== 'remove_cover'
    ) {
      if (this.difficulty === 'easy' && this.currentTool === 'inspect') {
        this.callbacks.onFeedbackToast('warning', ui.engine.needDischargeWarning(partSpec.name));
        return;
      }
      this.safetyMistakes++;
      this.registerMistake(hitPoint, ui.engine.needDischargeWarning(partSpec.name));
      return;
    }

    if (
      partSpec.requiresBatteryDisconnect &&
      partId !== 'sm_battery' &&
      partId !== 's4g_battery' &&
      partId !== 'ios_battery' &&
      partId !== 'lp_battery' &&
      partId !== 'pb_battery' &&
      !this.batteryDisconnected &&
      (this.deviceId === 'smartphone_android' ||
        this.deviceId === 'smartphone_4g' ||
        this.deviceId === 'smartphone_ios' ||
        this.deviceId === 'laptop' ||
        this.deviceId === 'powerbank') &&
      step.actionKind !== 'unscrew' &&
      step.actionKind !== 'remove_cover' &&
      step.actionKind !== 'safety_esd'
    ) {
      if (this.difficulty === 'easy' && this.currentTool === 'inspect') {
        this.callbacks.onFeedbackToast(
          'warning',
          ui.engine.needBatteryDisconnectWarning(partSpec.name),
        );
        return;
      }
      this.safetyMistakes++;
      this.registerMistake(hitPoint, ui.engine.needBatteryDisconnectWarning(partSpec.name));
      return;
    }

    // Hard/Expert Mode: touching exposed PCB/IC without ESD protection
    if (
      (this.difficulty === 'hard' || this.difficulty === 'expert') &&
      !this.esdProtected &&
      !partSpec.isScrew &&
      !partSpec.isCover &&
      step.actionKind !== 'safety_esd' &&
      step.actionKind !== 'disconnect_battery' &&
      step.actionKind !== 'safety_discharge' &&
      this.currentTool !== 'safety'
    ) {
      this.safetyMistakes++;
      this.registerMistake(hitPoint, ui.engine.needEsdWarning);
      return;
    }

    // 3. Check if user selected wrong tool or wrong target for current step
    const toolMatchesStep =
      this.currentTool === step.requiredTool ||
      (this.currentTool === 'sucker' && step.actionKind === 'desolder_replace') ||
      (this.currentTool === 'hot_air' &&
        (step.actionKind === 'desolder_replace' || step.actionKind === 'reflow_solder'));

    if (!toolMatchesStep) {
      if (this.currentTool === 'inspect' && !effectiveTargets.includes(partId)) {
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playPartInspect(partSpec, this.deviceId);
        this.callbacks.onFeedbackToast(
          'info',
          ui.engine.wrongToolInspect(partSpec.name, step.title),
        );
        return;
      }
      this.registerMistake(
        hitPoint,
        ui.engine.wrongStepTool(step.title, ui.engine.toolNames[step.requiredTool]),
      );
      return;
    }

    if (!this.checkToolReady(this.currentTool)) {
      return;
    }

    if (!effectiveTargets.includes(partId)) {
      if (this.currentTool === 'inspect') {
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playPartInspect(partSpec, this.deviceId);
        this.callbacks.onFeedbackToast(
          'info',
          ui.engine.wrongToolInspect(partSpec.name, step.title),
        );
        return;
      }
      this.registerMistake(
        hitPoint,
        ui.engine.wrongStepTool(step.title, ui.engine.toolNames[step.requiredTool]),
      );
      return;
    }

    const screwCoverPair: Record<string, string> = {
      sm_screws: 'sm_backcover',
      s4g_screws: 's4g_backcover',
      pb_screws: 'pb_cover',
    };
    const reqCoverForScrew = screwCoverPair[partId];
    if (reqCoverForScrew) {
      const coverNode = this.assembly?.parts.get(reqCoverForScrew);
      if (coverNode && coverNode.targetRemoved < 0.5) {
        this.safetyMistakes++;
        this.registerMistake(hitPoint, `${ui.engine.coverFirstForScrews} (${partSpec.name})`);
        return;
      }
    }

    if (
      (step.actionKind === 'fasten_screws' || step.actionKind === 'reinstall_cover') &&
      this.assembly?.pcbAssembly &&
      (this.pcbOpenTarget >= 0.5 || this.pcbFlipTarget >= 0.5)
    ) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', ui.engine.needPcbSeatBeforeClose);
      this.emitPcbState();
      return;
    }

    const isThtStepForPart =
      (step.actionKind === 'desolder_replace' ||
        step.actionKind === 'reflow_solder' ||
        step.actionKind === 'trim_leads') &&
      (THT_PART_IDS.has(partId) || getPartMountKind(this.deviceId, partId) === 'tht');
    if (isThtStepForPart && this.assembly?.pcbAssembly && this.pcbFlipTarget < 0.5) {
      repairAudio.playErrorBuzz();
      this.callbacks.onFeedbackToast('warning', `${ui.engine.needPcbFlipForTht} (${partSpec.name})`);
      this.emitPcbState();
      return;
    }

    // 4. Require picking replacement parts / consumables from the 3D Almari Komponen first!
    const neededSpareId = getRequiredSparePartForStep(this.deviceId, step.actionKind, partId);
    if (
      neededSpareId &&
      !this.completedSubTargets.has(partId) &&
      !this.stagedStepPartKeys.has(`${step.id}:${neededSpareId}`)
    ) {
      const targetDrawerId = getDrawerForSparePart(neededSpareId);
      const drawerTitle = getDrawerTitle(targetDrawerId, lang);
      const partName =
        getLocalizedSparePart(SPARE_PART_MAP[neededSpareId], lang)?.name ?? neededSpareId;
      this.cabinet.flashDrawerPrompt(targetDrawerId);
      repairAudio.playHintChime();
      this.callbacks.onFeedbackToast(
        'warning',
        ui.engine.cabinet.needPickupToast(partName, drawerTitle),
      );
      return;
    }

    const coords = getPartProcessCoordinates(
      this.deviceId,
      partId,
      hitPoint,
      this.phoneFault,
    );
    const partParent = partNode.group.parent;
    if (partParent) {
      partParent.updateMatrixWorld(true);
      coords.blackPin.add(partNode.group.position).applyMatrix4(partParent.matrixWorld);
      coords.redPin.add(partNode.group.position).applyMatrix4(partParent.matrixWorld);
      coords.installTarget.add(partNode.group.position).applyMatrix4(partParent.matrixWorld);
      coords.solderPins.forEach((p) => p.add(partNode.group.position).applyMatrix4(partParent.matrixWorld));
      coords.thtUndersidePins.forEach((p) =>
        p.add(partNode.group.position).applyMatrix4(partParent.matrixWorld),
      );
      coords.cleanPoints.forEach((p) => p.add(partNode.group.position).applyMatrix4(partParent.matrixWorld));
    } else {
      const partOffset = partNode.group.position;
      coords.blackPin.add(partOffset);
      coords.redPin.add(partOffset);
      coords.installTarget.add(partOffset);
      coords.solderPins.forEach((p) => p.add(partOffset));
      coords.thtUndersidePins.forEach((p) => p.add(partOffset));
      coords.cleanPoints.forEach((p) => p.add(partOffset));
    }

    const getScrewWorldPositions = (): THREE.Vector3[] => {
      if (!partNode.screwMeshes || partNode.screwMeshes.length === 0) {
        return [hitPoint.clone()];
      }
      return partNode.screwMeshes.map((s) => {
        const wp = new THREE.Vector3();
        s.getWorldPosition(wp);
        return wp;
      });
    };

    // 5. Execute detailed multi-phase 3D repair action sequences!
    switch (step.actionKind) {
      case 'safety_esd':
        this.esdProtected = true;
        this.toolRig.triggerAction('discharge', hitPoint);
        repairAudio.playEsdSnap();
        this.advanceStep(ui.engine.esdSecured);
        break;

      case 'safety_discharge':
        this.startSequence({
          kind: 'safety_discharge',
          stepId: step.id,
          actionKind: step.actionKind,
          partId,
          partName: partSpec.name,
          tool: 'safety',
          elapsed: 0,
          duration: 1.1,
          coords,
          screwPositions: [],
          stageFlags: {},
          onComplete: () => {
            this.esdProtected = true;
            this.hvDischarged = true;
            repairAudio.playDischargeSnap(this.deviceId);
            this.particles.emit(coords.redPin, 'spark', 16);
            this.advanceStep(ui.engine.dischargedSuccess(partSpec.name));
          },
        });
        break;

      case 'disconnect_battery':
        this.startSequence({
          kind: 'spudger_toggle',
          stepId: step.id,
          actionKind: step.actionKind,
          partId,
          partName: partSpec.name,
          tool: 'safety',
          elapsed: 0,
          duration: 0.72,
          coords,
          screwPositions: [],
          stageFlags: {},
          onComplete: () => {
            this.esdProtected = true;
            this.batteryDisconnected = true;
            partNode.onVisualRepair?.('clean');
            repairAudio.playCoverSnap(this.deviceId, 'connector');
            this.advanceStep(ui.engine.batteryDisconnected(partSpec.name));
          },
        });
        break;

      case 'unscrew': {
        const screwPositions = getScrewWorldPositions();
        this.startSequence({
          kind: 'unscrew',
          stepId: step.id,
          actionKind: step.actionKind,
          partId,
          partName: partSpec.name,
          tool: 'screwdriver',
          elapsed: 0,
          duration: Math.max(0.85, Math.min(1.8, screwPositions.length * 0.25)),
          coords,
          screwPositions,
          stageFlags: {},
          onComplete: () => {
            partNode.targetRemoved = 1;
            this.advanceStep(ui.engine.unscrewedSuccess(partSpec.name));
          },
        });
        break;
      }

      case 'remove_cover':
        if (partId === 'sm_backcover' || partId === 's4g_backcover' || partId === 'ios_display') {
          this.startSequence({
            kind: 'open_phone_cover',
            stepId: step.id,
            actionKind: step.actionKind,
            partId,
            partName: partSpec.name,
            tool: 'inspect',
            elapsed: 0,
            duration: 2.35,
            coords,
            screwPositions: [],
            stageFlags: {},
            onComplete: () => {
              partNode.targetRemoved = 1;
              repairAudio.playCoverSnap(this.deviceId, 'cover');
              this.markSubTargetOrAdvance(partId, ui.engine.removedCover(partSpec.name));
            },
          });
        } else {
          this.startSequence({
            kind: 'spudger_toggle',
            stepId: step.id,
            actionKind: step.actionKind,
            partId,
            partName: partSpec.name,
            tool: 'inspect',
            elapsed: 0,
            duration: 0.75,
            coords,
            screwPositions: [],
            stageFlags: {},
            onComplete: () => {
              partNode.targetRemoved = 1;
              repairAudio.playCoverSnap(
                this.deviceId,
                partId === 'lp_heatsink' ? 'heatsink' : 'cover',
              );
              this.markSubTargetOrAdvance(partId, ui.engine.removedCover(partSpec.name));
            },
          });
        }
        break;

      case 'clean_thermal': {
        if (this.completedSubTargets.has(partId)) {
          this.callbacks.onFeedbackToast('info', ui.engine.cleanedPart(partSpec.name));
          break;
        }
        const curProg = this.scrubProgressByPart.get(partId) ?? 0;
        const msg =
          lang === 'en'
            ? `Press & drag back-and-forth across ${partSpec.name} to scrub (${Math.round(curProg * 100)}%)!`
            : lang === 'id'
              ? `Tekan & geser bolak-balik di ${partSpec.name} untuk membersihkan (${Math.round(curProg * 100)}%)!`
              : `Tekan & seret ulang-alik pada ${partSpec.name} untuk membersihkan (${Math.round(curProg * 100)}%)!`;
        this.callbacks.onFeedbackToast('info', msg);
        this.callbacks.onScrubState?.({
          active: true,
          partName: partSpec.name,
          progress: curProg,
          isMoving: false,
        });
        break;
      }

      case 'apply_thermal': {
        this.cabinet.consumeStaged();
        this.startSequence({
          kind: 'apply_thermal',
          stepId: step.id,
          actionKind: step.actionKind,
          partId,
          partName: partSpec.name,
          tool: 'thermal',
          elapsed: 0,
          duration: 1.55,
          coords,
          screwPositions: [],
          stageFlags: {},
          onComplete: () => {
            this.repairedParts.add(partId);
            partNode.onVisualRepair?.('repaired');
            this.advanceStep(ui.engine.appliedPaste(partSpec.name));
          },
        });
        break;
      }

      case 'desolder_replace':
      case 'reflow_solder': {
        if (this.completedSubTargets.has(partId)) {
          this.callbacks.onFeedbackToast(
            'info',
            step.actionKind === 'desolder_replace'
              ? ui.engine.replacedPart(partSpec.name)
              : ui.engine.reflowedPart(partSpec.name),
          );
          break;
        }
        if (this.currentTool === 'sucker' && step.actionKind === 'desolder_replace') {
          this.handleSuckerClickOnPart(partId, hitPoint);
          break;
        }
        const tipMsg =
          step.actionKind === 'desolder_replace'
            ? lang === 'en'
              ? `Heat old solder with Soldering Iron (5) until molten (>=183°C), then vacuum it with Sucker (0)!`
              : lang === 'id'
                ? `Panaskan timah lama dengan Solder (5) hingga cair (>=183°C), lalu sedot dengan Sucker (0)!`
                : `Panaskan timah lama dengan Solder (5) hingga cair (>=183°C), kemudian sedut dengan Sucker (0)!`
            : lang === 'en'
              ? `Touch & hold soldering iron tip on each copper pin (285–365°C). Lift iron to cool!`
              : lang === 'id'
                ? `Sentuh & tahan ujung solder di tiap kaki komponen (285–365°C). Angkat untuk mendinginkan!`
                : `Sentuh & tahan hujung pateri pada setiap kaki tembaga (285–365°C). Angkat untuk sejukkan!`;
        this.callbacks.onFeedbackToast('info', tipMsg);
        this.emitSolderThermalState(true);
        break;
      }

      case 'trim_leads': {
        this.syncTrimSessionForStep();
        const t = this.trimSession;
        if (!t || t.partId !== partId) break;

        if (t.trimLengthMm < 1.0) {
          repairAudio.playErrorBuzz();
          this.callbacks.onFeedbackToast('warning', ui.engine.trimTooShort(t.trimLengthMm));
          break;
        }
        if (t.trimLengthMm > 2.0) {
          repairAudio.playErrorBuzz();
          this.callbacks.onFeedbackToast('warning', ui.engine.trimTooLong(t.trimLengthMm));
          break;
        }

        // Find closest untrimmed pin to click point
        let chosenIdx = -1;
        let bestDist = Infinity;
        for (let i = 0; i < t.pins.length; i++) {
          if (t.trimmedPins[i]) continue;
          const d = t.pins[i].distanceTo(hitPoint);
          if (d < bestDist) {
            bestDist = d;
            chosenIdx = i;
          }
        }
        if (chosenIdx === -1) {
          chosenIdx = t.trimmedPins.findIndex((done) => !done);
        }
        if (chosenIdx === -1) break;

        const pinPos = t.pins[chosenIdx];
        this.toolRig.triggerAction('snip', pinPos);
        this.particles.emit(pinPos, 'wire_cut', 11);
        repairAudio.playWireCutSnip();
        this.toolRig.trimCompletedPin(t.partId, chosenIdx);
        this.emitToolWear('cutter', 0.6);

        t.trimmedPins[chosenIdx] = true;
        const nextIdx = t.trimmedPins.findIndex((done) => !done);
        if (nextIdx !== -1) {
          t.activePinIndex = nextIdx;
          this.toolRig.updateTrimPinVisuals(t.partId, t.trimmedPins, nextIdx, performance.now() / 1000);
          this.emitLeadTrimState();
          this.focusLeadTrimPins(nextIdx);
          const leftCount = t.trimmedPins.filter((d) => !d).length;
          const pinMsg =
            lang === 'en'
              ? `Snipped Pin ${chosenIdx + 1} (${t.trimLengthMm.toFixed(1)} mm) — ${leftCount} lead(s) remaining.`
              : lang === 'id'
                ? `Kaki Pin ${chosenIdx + 1} dipotong (${t.trimLengthMm.toFixed(1)} mm) — sisa ${leftCount} kaki lagi.`
                : `Kaki Pin ${chosenIdx + 1} dipotong (${t.trimLengthMm.toFixed(1)} mm) — baki ${leftCount} kaki lagi.`;
          this.callbacks.onFeedbackToast('info', pinMsg);
        } else {
          const cutMm = t.trimLengthMm;
          const cutName = t.partName;
          this.trimSession = null;
          this.toolRig.updateTrimPinVisuals(null, [], -1, 0);
          this.callbacks.onLeadTrimState?.(null);
          this.markSubTargetOrAdvance(partId, ui.engine.trimmedSuccess(cutName, cutMm));
        }
        break;
      }

      case 'reconnect_battery':
        this.startSequence({
          kind: 'spudger_toggle',
          stepId: step.id,
          actionKind: step.actionKind,
          partId,
          partName: partSpec.name,
          tool: 'inspect',
          elapsed: 0,
          duration: 0.72,
          coords,
          screwPositions: [],
          stageFlags: {},
          onComplete: () => {
            this.batteryDisconnected = false;
            partNode.onVisualRepair?.('repaired');
            repairAudio.playCoverSnap(this.deviceId, 'connector');
            this.advanceStep(ui.engine.batteryReconnected(partSpec.name));
          },
        });
        break;

      case 'apply_glue': {
        this.cabinet.consumeStaged();
        this.syncToolRigSubMode();
        this.startSequence({
          kind: 'apply_glue',
          stepId: step.id,
          actionKind: step.actionKind,
          partId,
          partName: partSpec.name,
          tool: 'thermal',
          elapsed: 0,
          duration: 2.1,
          coords,
          screwPositions: [],
          stageFlags: {},
          onComplete: () => {
            this.glueApplied = true;
            this.assembly?.setGlueProgress?.(1, 0.92);
            repairAudio.playThermalPasteApply();
            this.advanceStep(ui.engine.appliedGlue(partSpec.name));
          },
        });
        break;
      }

      case 'pull_excess_trace': {
        this.startSequence({
          kind: 'pull_excess_trace',
          stepId: step.id,
          actionKind: step.actionKind,
          partId,
          partName: partSpec.name,
          tool: 'inspect',
          elapsed: 0,
          duration: 0.95,
          coords,
          screwPositions: [],
          stageFlags: {},
          onComplete: () => {
            this.brokenTraceStage = 1;
            this.assembly?.setBrokenTraceState?.({ stage: 1 });
            repairAudio.playCoverSnap(this.deviceId, 'connector');
            this.advanceStep(ui.engine.pullExcessTrace(partSpec.name));
          },
        });
        break;
      }

      case 'scrape_pad': {
        if (this.completedSubTargets.has(partId)) {
          this.callbacks.onFeedbackToast('info', ui.engine.scrapedPad(partSpec.name));
          break;
        }
        const curProg = this.scrubProgressByPart.get(partId) ?? 0;
        const msg =
          lang === 'en'
            ? `Press & drag back-and-forth across the broken pads on ${partSpec.name} (${Math.round(curProg * 100)}%)!`
            : lang === 'id'
              ? `Tekan & geser bolak-balik di atas dua pad terputus ${partSpec.name} (${Math.round(curProg * 100)}%)!`
              : `Tekan & seret ulang-alik di atas dua pad terputus ${partSpec.name} (${Math.round(curProg * 100)}%)!`;
        this.callbacks.onFeedbackToast('info', msg);
        this.callbacks.onScrubState?.({
          active: true,
          mode: 'scrape',
          partName: partSpec.name,
          progress: curProg,
          isMoving: false,
        });
        break;
      }

      case 'tin_pad': {
        const tipMsg =
          lang === 'en'
            ? `Touch & hold soldering iron on both scraped pads (285–365°C) to pre-tin lightly!`
            : lang === 'id'
              ? `Sentuh & tahan ujung solder di kedua pad (285–365°C) untuk memberi timah sedikit!`
              : `Sentuh & tahan hujung pateri pada kedua-dua pad (285–365°C) untuk taruh timah sedikit!`;
        this.callbacks.onFeedbackToast('info', tipMsg);
        this.emitSolderThermalState(true);
        break;
      }

      case 'solder_jumper': {
        const reqGauge = getRequiredJumperGauge(this.deviceId);
        if (this.selectedJumperGauge !== reqGauge) {
          repairAudio.playErrorBuzz();
          this.callbacks.onFeedbackToast(
            'warning',
            ui.engine.jumperGaugeMismatch(this.selectedJumperGauge, reqGauge),
          );
          this.emitJumperWireState();
          break;
        }
        const tipMsg =
          lang === 'en'
            ? `Gauge ${this.selectedJumperGauge} matched! Touch & hold iron on Pad 1 & Pad 2 to bridge jumper wire.`
            : lang === 'id'
              ? `Ukuran ${this.selectedJumperGauge} pas! Sentuh & tahan solder di Pad 1 & Pad 2 untuk menyambung jumper.`
              : `Saiz ${this.selectedJumperGauge} tepat! Sentuh & tahan pateri pada Pad 1 & Pad 2 untuk sambung jumper.`;
        this.callbacks.onFeedbackToast('info', tipMsg);
        this.emitSolderThermalState(true);
        this.emitJumperWireState();
        break;
      }

      case 'apply_epoxy': {
        this.cabinet.consumeStaged();
        this.syncToolRigSubMode();
        this.startSequence({
          kind: 'apply_epoxy',
          stepId: step.id,
          actionKind: step.actionKind,
          partId,
          partName: partSpec.name,
          tool: 'thermal',
          elapsed: 0,
          duration: 1.5,
          coords,
          screwPositions: [],
          stageFlags: {},
          onComplete: () => {
            this.brokenTraceStage = 5;
            this.assembly?.setBrokenTraceState?.({
              stage: 5,
              scrapeProgress: 1,
              gauge: this.selectedJumperGauge,
              epoxyProgress: 1,
            });
            repairAudio.playThermalPasteApply();
            this.advanceStep(ui.engine.epoxyApplied(partSpec.name));
          },
        });
        break;
      }

      case 'reinstall_cover':
        if (partId === 'sm_backcover' || partId === 's4g_backcover' || partId === 'ios_display') {
          this.startSequence({
            kind: 'close_phone_cover',
            stepId: step.id,
            actionKind: step.actionKind,
            partId,
            partName: partSpec.name,
            tool: 'inspect',
            elapsed: 0,
            duration: 1.4,
            coords,
            screwPositions: [],
            stageFlags: {},
            onComplete: () => {
              partNode.targetRemoved = 0;
              partNode.onVisualRepair?.('repaired');
              this.assembly?.setGlueProgress?.(1, 0.16);
              repairAudio.playCoverSnap(this.deviceId, 'cover');
              this.markSubTargetOrAdvance(partId, ui.engine.reinstalledCover(partSpec.name));
            },
          });
        } else {
          this.startSequence({
            kind: 'spudger_toggle',
            stepId: step.id,
            actionKind: step.actionKind,
            partId,
            partName: partSpec.name,
            tool: 'inspect',
            elapsed: 0,
            duration: 0.75,
            coords,
            screwPositions: [],
            stageFlags: {},
            onComplete: () => {
              partNode.targetRemoved = 0;
              repairAudio.playCoverSnap(
                this.deviceId,
                partId === 'lp_heatsink' ? 'heatsink' : 'cover',
              );
              this.markSubTargetOrAdvance(partId, ui.engine.reinstalledCover(partSpec.name));
            },
          });
        }
        break;

      case 'fasten_screws': {
        const screwPositions = getScrewWorldPositions();
        this.startSequence({
          kind: 'fasten_screws',
          stepId: step.id,
          actionKind: step.actionKind,
          partId,
          partName: partSpec.name,
          tool: 'screwdriver',
          elapsed: 0,
          duration: Math.max(0.85, Math.min(1.8, screwPositions.length * 0.25)),
          coords,
          screwPositions,
          stageFlags: {},
          onComplete: () => {
            partNode.targetRemoved = 0;
            this.advanceStep(ui.engine.fastenedSuccess(partSpec.name));
          },
        });
        break;
      }
    }
  }

  private completedSubTargets = new Set<string>();

  private getEffectiveStepTargets(step: RepairStep): string[] {
    if (
      getDifficultyProfiles(this.settings.language)[this.difficulty].multiFaultDiagnostics &&
      step.actionKind === 'measure_multimeter'
    ) {
      if (step.id === 'sm_step_5') return ['sm_battery', 'sm_usbc_board'];
      if (step.id === 'ios_step_6') return ['ios_battery', 'ios_charge_flex'];
      if (step.id === 'lp_step_4') return ['lp_fan', 'lp_cpu_die'];
      if (step.id === 'psu_step_4') return ['psu_fuse', 'psu_pcb'];
      if (step.id === 'mon_step_4') return ['mon_led_strip', 'mon_tcon'];
      if (step.id === 'inv_step_4') return ['inv_fuse', 'inv_trafo'];
    }
    return step.targetPartIds;
  }

  private isDeviceCoverRemoved(): boolean {
    const parts = this.getActiveDeviceCase().parts;
    for (const [id, spec] of Object.entries(parts)) {
      if (spec.isCover) {
        const node = this.assembly?.parts.get(id);
        if (node && node.targetRemoved < 0.5) {
          return false;
        }
      }
    }
    return true;
  }

  private emitSubTargetProgress(): void {
    if (!this.callbacks.onSubTargetProgress) return;
    const step = this.getActiveDeviceCase()?.steps[this.currentStepIndex];
    if (!step) {
      this.callbacks.onSubTargetProgress(null);
      return;
    }
    const targets = this.getEffectiveStepTargets(step);
    if (targets.length <= 1 || step.actionKind === 'apply_glue') {
      this.callbacks.onSubTargetProgress(null);
      return;
    }
    const doneIds = targets.filter((id) => this.completedSubTargets.has(id));
    const remainingIds = targets.filter((id) => !this.completedSubTargets.has(id));
    this.callbacks.onSubTargetProgress({
      doneIds,
      remainingIds,
      totalCount: targets.length,
    });
  }

  private markSubTargetOrAdvance(partId: string, msg: string): void {
    const step = this.getActiveDeviceCase().steps[this.currentStepIndex];
    if (!step) return;
    const targets = this.getEffectiveStepTargets(step);
    this.completedSubTargets.add(partId);
    const allDone = targets.every((id) => this.completedSubTargets.has(id));
    if (allDone) {
      this.completedSubTargets.clear();
      this.advanceStep(msg);
    } else {
      const lang = this.settings.language;
      const ui = getUiText(lang);
      const deviceCase = this.getActiveDeviceCase(lang);
      const remainingIds = targets.filter((id) => !this.completedSubTargets.has(id));
      const doneCount = targets.length - remainingIds.length;
      const nextPartId = remainingIds[0];
      const nextPartName = nextPartId ? (deviceCase.parts[nextPartId]?.name ?? nextPartId) : '';
      this.emitSubTargetProgress();
      this.emitPcbState();
      this.emitCabinetPrompt();
      this.syncSolderSessionForStep();
      this.syncTrimSessionForStep();
      const progressNote = nextPartName
        ? ` · ${ui.engine.subTargetRemaining(doneCount, targets.length, nextPartName)}`
        : '';
      this.callbacks.onFeedbackToast('info', `${msg}${progressNote}`);
    }
  }

  private advanceStep(msg: string): void {
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const localizedCase = this.getActiveDeviceCase(lang);
    const toolInfo = getLocalizedToolInfo(lang);
    const completedStepIdx = this.currentStepIndex;
    const completedStep = localizedCase.steps[completedStepIdx];
    const toolMeta = completedStep
      ? toolInfo.find((t) => t.id === completedStep.requiredTool)
      : undefined;

    this.completedSubTargets.clear();
    this.scrubProgressByPart.clear();
    this.interactiveScrub = null;
    this.freeHotAirHold = null;
    this.solderSession = null;
    this.trimSession = null;
    this.controls.enabled = true;
    this.toolRig.endScriptedMode();
    this.toolRig.clearSolderBeads();
    this.toolRig.updateSolderPins(null);
    this.toolRig.updateTrimPinVisuals(null, [], -1, 0);
    this.callbacks.onScrubState?.(null);
    this.callbacks.onSolderThermalState?.(null);
    this.callbacks.onJumperWireState?.(null);
    this.callbacks.onLeadTrimState?.(null);
    this.hintPulsePartId = null;
    this.hintPulseUntilTs = 0;
    this.currentStepIndex++;
    if (
      completedStep &&
      completedStep.actionKind !== 'measure_multimeter' &&
      completedStep.actionKind !== 'desolder_replace' &&
      completedStep.actionKind !== 'reflow_solder' &&
      completedStep.actionKind !== 'tin_pad' &&
      completedStep.actionKind !== 'solder_jumper' &&
      completedStep.actionKind !== 'trim_leads' &&
      completedStep.actionKind !== 'power_test'
    ) {
      this.emitToolWear(completedStep.requiredTool, 1);
    }
    this.syncToolRigSubMode();
    this.emitPcbState();
    this.emitCabinetPrompt();
    this.emitSubTargetProgress();
    this.refreshThermalSnapshot();
    this.emitPowerState();
    this.syncSolderSessionForStep();
    this.emitJumperWireState();
    this.syncTrimSessionForStep();
    this.callbacks.onFeedbackToast('success', msg);
    this.callbacks.onStepCompleted(this.currentStepIndex);

    if (completedStep) {
      let milestoneKind: JournalMilestoneKind | null = null;
      let delayMs = 90;
      if (
        completedStep.actionKind === 'safety_esd' ||
        completedStep.actionKind === 'safety_discharge' ||
        completedStep.actionKind === 'disconnect_battery'
      ) {
        milestoneKind = 'safety_secured';
      } else if (completedStep.actionKind === 'remove_cover') {
        milestoneKind = 'teardown';
        delayMs = 340;
      } else if (completedStep.actionKind === 'measure_multimeter') {
        milestoneKind = 'diagnosis';
      } else if (
        completedStep.actionKind === 'clean_thermal' ||
        completedStep.actionKind === 'apply_thermal' ||
        completedStep.actionKind === 'desolder_replace' ||
        completedStep.actionKind === 'reflow_solder' ||
        completedStep.actionKind === 'trim_leads' ||
        completedStep.actionKind === 'pull_excess_trace' ||
        completedStep.actionKind === 'scrape_pad' ||
        completedStep.actionKind === 'tin_pad' ||
        completedStep.actionKind === 'solder_jumper' ||
        completedStep.actionKind === 'apply_epoxy'
      ) {
        milestoneKind = 'repair_action';
        delayMs = 150;
      } else if (
        (completedStep.actionKind === 'fasten_screws' &&
          this.deviceId !== 'smartphone_android' &&
          this.deviceId !== 'smartphone_4g') ||
        (completedStep.actionKind === 'reinstall_cover' &&
          (completedStep.targetPartIds.includes('sm_backcover') ||
            completedStep.targetPartIds.includes('s4g_backcover')))
      ) {
        milestoneKind = 'reassembly';
        delayMs = 340;
      }

      if (milestoneKind) {
        this.scheduleJournalMilestone(
          milestoneKind,
          completedStepIdx,
          completedStep.title,
          msg,
          toolMeta?.shortName ?? completedStep.requiredTool,
          delayMs,
        );
      }
    }
  }

  private computePowerState(): DevicePowerState {
    const ps = getUiText(this.settings.language).engine.powerState;
    const phoneSpec = getPhoneModelSpec(this.phoneModelId, this.deviceId);
    const phoneSourceLabel = phoneSpec
      ? `${phoneSpec.name} · ${phoneSpec.batteryCode} (${phoneSpec.batteryMah}mAh)`
      : null;

    if (this.deviceId === 'smartphone_android') {
      const fault = this.phoneFault ?? 'swollen_battery';
      const replaced = this.repairedParts.has('sm_battery');
      const mbFixed = this.repairedParts.has('sm_mainboard');
      const androidLabel = phoneSourceLabel ?? ps.androidSource;
      if (this.poweredOn) {
        return {
          deviceId: 'smartphone_android',
          chargePercent: 91,
          voltageDisplay: '3.94 V',
          sourceLabel: androidLabel,
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: 'FAST CHARGE',
          warningMessage: null,
        };
      }
      if (this.batteryDisconnected) {
        return {
          deviceId: 'smartphone_android',
          chargePercent: fault === 'swollen_battery' && !replaced ? 18 : 76,
          voltageDisplay: fault === 'swollen_battery' && !replaced ? '2.08 V' : '3.88 V',
          sourceLabel: androidLabel,
          powerRole: 'battery',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: ps.batDisconnectedStatus,
          warningMessage: null,
        };
      }
      if (fault === 'mainboard_short' && !mbFixed) {
        return {
          deviceId: 'smartphone_android',
          chargePercent: 64,
          voltageDisplay: '0.18 V (SHORT)',
          sourceLabel: androidLabel,
          powerRole: 'battery',
          isConnected: true,
          isCritical: true,
          severity: 'critical',
          statusLabel: 'VPH_PWR SHORT',
          warningMessage: null,
        };
      }
      if (fault === 'broken_trace' && !mbFixed) {
        return {
          deviceId: 'smartphone_android',
          chargePercent: 72,
          voltageDisplay: '0.00 V (OPEN)',
          sourceLabel: androidLabel,
          powerRole: 'battery',
          isConnected: true,
          isCritical: true,
          severity: 'critical',
          statusLabel: 'TRACE OPEN (OL)',
          warningMessage: null,
        };
      }
      if (replaced || fault !== 'swollen_battery') {
        return {
          deviceId: 'smartphone_android',
          chargePercent: 86,
          voltageDisplay: '3.92 V',
          sourceLabel: androidLabel,
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: replaced ? ps.batReplacedStatus : ps.batHealthyStatus,
          warningMessage: null,
        };
      }
      const pct = Math.max(2, 7 - this.mistakeCount);
      return {
        deviceId: 'smartphone_android',
        chargePercent: pct,
        voltageDisplay: '2.08 V',
        sourceLabel: androidLabel,
        powerRole: 'battery',
        isConnected: !this.batteryDisconnected,
        isCritical: true,
        severity: 'critical',
        statusLabel: ps.batDropStatus,
        warningMessage: ps.batWarningPhone,
      };
    }

    if (this.deviceId === 'smartphone_4g') {
      const fault = this.phoneFault ?? 'charging_port';
      const replaced = this.repairedParts.has('s4g_battery');
      const mbFixed = this.repairedParts.has('s4g_mainboard');
      const label4g = phoneSourceLabel ?? ps.phone4gSource;
      if (this.poweredOn) {
        return {
          deviceId: 'smartphone_4g',
          chargePercent: 88,
          voltageDisplay: '3.90 V',
          sourceLabel: label4g,
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: '4G LTE · 10W CHARGE',
          warningMessage: null,
        };
      }
      if (this.batteryDisconnected) {
        return {
          deviceId: 'smartphone_4g',
          chargePercent: fault === 'swollen_battery' && !replaced ? 19 : 74,
          voltageDisplay: fault === 'swollen_battery' && !replaced ? '2.18 V' : '3.86 V',
          sourceLabel: label4g,
          powerRole: 'battery',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: ps.batDisconnectedStatus,
          warningMessage: null,
        };
      }
      if (fault === 'mainboard_short' && !mbFixed) {
        return {
          deviceId: 'smartphone_4g',
          chargePercent: 58,
          voltageDisplay: '0.16 V (SHORT)',
          sourceLabel: label4g,
          powerRole: 'battery',
          isConnected: true,
          isCritical: true,
          severity: 'critical',
          statusLabel: 'VSYS SHORT',
          warningMessage: null,
        };
      }
      if (fault === 'broken_trace' && !mbFixed) {
        return {
          deviceId: 'smartphone_4g',
          chargePercent: 72,
          voltageDisplay: '0.00 V (OPEN)',
          sourceLabel: label4g,
          powerRole: 'battery',
          isConnected: true,
          isCritical: true,
          severity: 'critical',
          statusLabel: 'TRACE OPEN (OL)',
          warningMessage: null,
        };
      }
      if (replaced || fault !== 'swollen_battery') {
        return {
          deviceId: 'smartphone_4g',
          chargePercent: 84,
          voltageDisplay: '3.90 V',
          sourceLabel: label4g,
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: replaced ? ps.batReplacedStatus : ps.batHealthyStatus,
          warningMessage: null,
        };
      }
      const pct = Math.max(3, 9 - this.mistakeCount);
      return {
        deviceId: 'smartphone_4g',
        chargePercent: pct,
        voltageDisplay: '2.18 V',
        sourceLabel: label4g,
        powerRole: 'battery',
        isConnected: !this.batteryDisconnected,
        isCritical: true,
        severity: 'critical',
        statusLabel: ps.batDropStatus,
        warningMessage: ps.batWarningPhone,
      };
    }

    if (this.deviceId === 'smartphone_ios') {
      const fault = this.phoneFault ?? 'mainboard_short';
      const replaced = this.repairedParts.has('ios_battery');
      const mbFixed = this.repairedParts.has('ios_mainboard');
      const iosLabel = phoneSourceLabel ?? ps.iosSource;
      if (this.poweredOn) {
        return {
          deviceId: 'smartphone_ios',
          chargePercent: 96,
          voltageDisplay: '3.96 V',
          sourceLabel: iosLabel,
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: 'USB-C PD · 100%',
          warningMessage: null,
        };
      }
      if (this.batteryDisconnected) {
        return {
          deviceId: 'smartphone_ios',
          chargePercent: fault === 'swollen_battery' && !replaced ? 16 : 79,
          voltageDisplay: fault === 'swollen_battery' && !replaced ? '2.14 V' : '3.90 V',
          sourceLabel: iosLabel,
          powerRole: 'battery',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: ps.batDisconnectedStatus,
          warningMessage: null,
        };
      }
      if (fault === 'mainboard_short' && !mbFixed) {
        return {
          deviceId: 'smartphone_ios',
          chargePercent: 61,
          voltageDisplay: '0.14 V (SHORT)',
          sourceLabel: iosLabel,
          powerRole: 'battery',
          isConnected: true,
          isCritical: true,
          severity: 'critical',
          statusLabel: 'PP_VDD_MAIN SHORT',
          warningMessage: null,
        };
      }
      if (fault === 'broken_trace' && !mbFixed) {
        return {
          deviceId: 'smartphone_ios',
          chargePercent: 72,
          voltageDisplay: '0.00 V (OPEN)',
          sourceLabel: iosLabel,
          powerRole: 'battery',
          isConnected: true,
          isCritical: true,
          severity: 'critical',
          statusLabel: 'TRACE OPEN (OL)',
          warningMessage: null,
        };
      }
      if (replaced || fault !== 'swollen_battery') {
        return {
          deviceId: 'smartphone_ios',
          chargePercent: 89,
          voltageDisplay: '3.96 V',
          sourceLabel: iosLabel,
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: replaced ? ps.batReplacedStatus : ps.batHealthyStatus,
          warningMessage: null,
        };
      }
      const pct = Math.max(3, 8 - this.mistakeCount);
      return {
        deviceId: 'smartphone_ios',
        chargePercent: pct,
        voltageDisplay: '2.14 V',
        sourceLabel: iosLabel,
        powerRole: 'battery',
        isConnected: !this.batteryDisconnected,
        isCritical: true,
        severity: 'critical',
        statusLabel: ps.batDropStatus,
        warningMessage: ps.batWarningPhone,
      };
    }

    if (this.deviceId === 'laptop') {
      if (this.poweredOn) {
        return {
          deviceId: 'laptop',
          chargePercent: 82,
          voltageDisplay: '11.48 V',
          sourceLabel: ps.laptopSource,
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: ps.batHealthyStatus,
          warningMessage: null,
        };
      }
      if (!this.batteryDisconnected && this.currentStepIndex >= 8) {
        return {
          deviceId: 'laptop',
          chargePercent: 24,
          voltageDisplay: '10.95 V',
          sourceLabel: ps.laptopSource,
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'warning',
          statusLabel: ps.batDropStatus,
          warningMessage: null,
        };
      }
      const pct = Math.max(4, 14 - this.mistakeCount * 2);
      return {
        deviceId: 'laptop',
        chargePercent: pct,
        voltageDisplay: '10.58 V',
        sourceLabel: ps.laptopSource,
        powerRole: 'battery',
        isConnected: !this.batteryDisconnected,
        isCritical: true,
        severity: 'critical',
        statusLabel: this.batteryDisconnected ? ps.batDisconnectedStatus : ps.batDropStatus,
        warningMessage: this.batteryDisconnected ? null : ps.batWarningPhone,
      };
    }

    if (this.deviceId === 'psu') {
      if (this.poweredOn) {
        return {
          deviceId: 'psu',
          chargePercent: 100,
          voltageDisplay: '+12.04 V',
          sourceLabel: ps.hvPsuSource,
          powerRole: 'capacitor_hv',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: '+12.04V / +5.02V',
          warningMessage: null,
        };
      }
      if (this.hvDischarged) {
        return {
          deviceId: 'psu',
          chargePercent: 0,
          voltageDisplay: '0.2 V',
          sourceLabel: ps.hvPsuSource,
          powerRole: 'capacitor_hv',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: ps.hvDischargedStatus,
          warningMessage: null,
        };
      }
      return {
        deviceId: 'psu',
        chargePercent: 4,
        voltageDisplay: '308 V DC',
        sourceLabel: ps.hvPsuSource,
        powerRole: 'capacitor_hv',
        isConnected: true,
        isCritical: true,
        severity: 'critical',
        statusLabel: ps.hvChargedStatus,
        warningMessage: ps.hvWarning,
      };
    }

    if (this.deviceId === 'monitor') {
      if (this.poweredOn) {
        return {
          deviceId: 'monitor',
          chargePercent: 100,
          voltageDisplay: '42.4 V',
          sourceLabel: ps.hvMonitorSource,
          powerRole: 'capacitor_hv',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: 'LED 42.4V OK',
          warningMessage: null,
        };
      }
      if (this.hvDischarged) {
        return {
          deviceId: 'monitor',
          chargePercent: 0,
          voltageDisplay: '0.2 V',
          sourceLabel: ps.hvMonitorSource,
          powerRole: 'capacitor_hv',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: ps.hvDischargedStatus,
          warningMessage: null,
        };
      }
      return {
        deviceId: 'monitor',
        chargePercent: 8,
        voltageDisplay: '265 V DC',
        sourceLabel: ps.hvMonitorSource,
        powerRole: 'capacitor_hv',
        isConnected: true,
        isCritical: true,
        severity: 'critical',
        statusLabel: ps.hvChargedStatus,
        warningMessage: ps.hvWarning,
      };
    }

    if (this.deviceId === 'powerbank') {
      const battReplaced = this.repairedParts.has('pb_battery');
      const vDisplay = this.batteryDisconnected
        ? '0.00 V'
        : battReplaced
          ? this.poweredOn
            ? '5.12V / 9V'
            : '3.94 V'
          : '2.08 V';

      if (this.batteryDisconnected) {
        return {
          deviceId: 'powerbank',
          chargePercent: 0,
          voltageDisplay: vDisplay,
          sourceLabel: ps.pbSource,
          powerRole: 'battery',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: ps.batDisconnectedStatus,
          warningMessage: null,
        };
      }
      if (battReplaced) {
        return {
          deviceId: 'powerbank',
          chargePercent: this.poweredOn ? 94 : 78,
          voltageDisplay: vDisplay,
          sourceLabel: ps.pbSource,
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: this.poweredOn ? 'PD 9V ACTIVE' : '3.94V CELL OK',
          warningMessage: null,
        };
      }
      return {
        deviceId: 'powerbank',
        chargePercent: 100,
        voltageDisplay: vDisplay,
        sourceLabel: ps.pbSource,
        powerRole: 'battery',
        isConnected: true,
        isCritical: true,
        severity: 'critical',
        statusLabel: ps.batDropStatus,
        warningMessage: ps.batWarningPhone,
      };
    }

    if (this.deviceId === 'inverter') {
      if (this.poweredOn) {
        return {
          deviceId: 'inverter',
          chargePercent: 100,
          voltageDisplay: '221 V AC',
          sourceLabel: ps.hvInvSource,
          powerRole: 'capacitor_hv',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: '220V AC ACTIVE',
          warningMessage: null,
        };
      }
      if (this.hvDischarged) {
        return {
          deviceId: 'inverter',
          chargePercent: 0,
          voltageDisplay: '0.2 V',
          sourceLabel: ps.hvInvSource,
          powerRole: 'capacitor_hv',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: ps.hvDischargedStatus,
          warningMessage: null,
        };
      }
      return {
        deviceId: 'inverter',
        chargePercent: 10,
        voltageDisplay: '308 V DC',
        sourceLabel: ps.hvInvSource,
        powerRole: 'capacitor_hv',
        isConnected: true,
        isCritical: true,
        severity: 'critical',
        statusLabel: ps.hvChargedStatus,
        warningMessage: ps.hvWarning,
      };
    }

    if (this.deviceId === 'adapter') {
      if (this.poweredOn) {
        return {
          deviceId: 'adapter',
          chargePercent: 100,
          voltageDisplay: '12.0V / 5.0V',
          sourceLabel: ps.hvAdpSource,
          powerRole: 'capacitor_hv',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: '12V & 5V OK',
          warningMessage: null,
        };
      }
      if (this.hvDischarged) {
        return {
          deviceId: 'adapter',
          chargePercent: 0,
          voltageDisplay: '0.2 V',
          sourceLabel: ps.hvAdpSource,
          powerRole: 'capacitor_hv',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: ps.hvDischargedStatus,
          warningMessage: null,
        };
      }
      return {
        deviceId: 'adapter',
        chargePercent: 10,
        voltageDisplay: '302 V DC',
        sourceLabel: ps.hvAdpSource,
        powerRole: 'capacitor_hv',
        isConnected: true,
        isCritical: true,
        severity: 'critical',
        statusLabel: ps.hvChargedStatus,
        warningMessage: ps.hvWarning,
      };
    }

    // amplifier
    if (this.poweredOn) {
      return {
        deviceId: 'amplifier',
        chargePercent: 100,
        voltageDisplay: '±24.2 V',
        sourceLabel: ps.hvAmpSource,
        powerRole: 'capacitor_hv',
        isConnected: true,
        isCritical: false,
        severity: 'healthy',
        statusLabel: '0.02V DC OFFSET',
        warningMessage: null,
      };
    }
    if (this.hvDischarged) {
      return {
        deviceId: 'amplifier',
        chargePercent: 0,
        voltageDisplay: '0.1 V',
        sourceLabel: ps.hvAmpSource,
        powerRole: 'capacitor_hv',
        isConnected: false,
        isCritical: false,
        severity: 'isolated',
        statusLabel: ps.hvDischargedStatus,
        warningMessage: null,
      };
    }
    return {
      deviceId: 'amplifier',
      chargePercent: 11,
      voltageDisplay: '24.6 V DC',
      sourceLabel: ps.hvAmpSource,
      powerRole: 'capacitor_hv',
      isConnected: true,
      isCritical: true,
      severity: 'critical',
      statusLabel: ps.hvChargedStatus,
      warningMessage: ps.hvWarning,
    };
  }

  private emitPowerState(): void {
    this.callbacks.onPowerStateChange(this.computePowerState());
  }

  private ensureThermalMaterials(): void {
    if (!this.assembly || this.thermalBaseMaterial) return;
    this.thermalBaseMaterial = createThermalMaterial(this.thermalPalette);
    this.originalMeshMaterials.clear();

    this.assembly.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        this.originalMeshMaterials.set(mesh, mesh.material);
        const partId = mesh.userData.partId as string | undefined;
        if (partId && !this.thermalPartMaterials.has(partId)) {
          this.thermalPartMaterials.set(partId, createThermalMaterial(this.thermalPalette));
        }
      }
    });
  }

  private disposeThermalMaterials(): void {
    this.thermalPartMaterials.forEach((m) => m.dispose());
    this.thermalPartMaterials.clear();
    this.thermalBaseMaterial?.dispose();
    this.thermalBaseMaterial = null;
    this.originalMeshMaterials.clear();
    this.currentThermalSnapshot = null;
  }

  private setThermalViewActive(active: boolean): void {
    if (this.thermalActive === active) return;
    this.thermalActive = active;

    if (active) {
      this.ensureThermalMaterials();
      this.refreshThermalSnapshot();
      this.originalMeshMaterials.forEach((_origMat, mesh) => {
        const partId = mesh.userData.partId as string | undefined;
        const tMat =
          (partId ? this.thermalPartMaterials.get(partId) : undefined) ?? this.thermalBaseMaterial;
        if (tMat) {
          mesh.material = tMat;
        }
      });
      (this.scene.background as THREE.Color).setHex(0x05060f);
      if (this.scene.fog) {
        (this.scene.fog as THREE.FogExp2).color.setHex(0x05060f);
      }
      this.emitThermalProbe(this.hoveredPartId ?? this.selectedPartId);
    } else {
      this.originalMeshMaterials.forEach((origMat, mesh) => {
        mesh.material = origMat;
      });
      (this.scene.background as THREE.Color).setHex(0x0d131f);
      if (this.scene.fog) {
        (this.scene.fog as THREE.FogExp2).color.setHex(0x0d131f);
      }
    }
  }

  private refreshThermalSnapshot(): void {
    this.currentThermalSnapshot = computeThermalSnapshot({
      deviceId: this.deviceId,
      phoneFault: this.phoneFault,
      difficulty: this.difficulty,
      cleanedParts: this.cleanedParts,
      repairedParts: this.repairedParts,
      hvDischarged: this.hvDischarged,
      batteryDisconnected: this.batteryDisconnected,
      poweredOn: this.poweredOn,
      assembly: this.assembly,
      language: this.settings.language,
    });
    this.syncThermalUniforms(0);
    this.emitThermalProbe(this.hoveredPartId ?? this.selectedPartId);
  }

  private syncThermalUniforms(elapsed: number): void {
    if (!this.currentThermalSnapshot) return;
    const snap = this.currentThermalSnapshot;

    const applyUniforms = (mat: THREE.ShaderMaterial, partId: string | null) => {
      mat.uniforms.uAmbientTemp.value = snap.ambientTempC;
      mat.uniforms.uTime.value = elapsed;
      const partReading = partId ? snap.partReadings.get(partId) : undefined;
      mat.uniforms.uPartBaseTemp.value = partReading
        ? Math.min(partReading.spotTempC, snap.ambientTempC + 10)
        : snap.ambientTempC + 1.5;
      mat.uniforms.uHoverBoost.value = partId && partId === this.hoveredPartId ? 1.0 : 0.0;

      const uPos = mat.uniforms.uHotspots.value as THREE.Vector3[];
      const uTemp = mat.uniforms.uHotTemps.value as number[];
      const uRad = mat.uniforms.uHotRadii.value as number[];

      for (let i = 0; i < uPos.length; i++) {
        const hs = snap.hotspots[i];
        if (hs) {
          const node = this.assembly?.parts.get(hs.partId);
          uPos[i].copy(hs.localOffset);
          if (node) {
            uPos[i].add(node.group.position);
          }
          uTemp[i] = hs.tempC;
          uRad[i] = hs.radius;
        } else {
          uPos[i].set(0, -10, 0);
          uTemp[i] = snap.ambientTempC;
          uRad[i] = 0.2;
        }
      }
    };

    if (this.thermalBaseMaterial) {
      applyUniforms(this.thermalBaseMaterial, null);
    }
    this.thermalPartMaterials.forEach((mat, partId) => {
      applyUniforms(mat, partId);
    });
  }

  private emitThermalProbe(partId: string | null): ThermalProbeState | null {
    const snap = this.currentThermalSnapshot;
    if (!snap) return null;

    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const partSpec = partId ? deviceCase.parts[partId] : undefined;
    const reading = partId ? snap.partReadings.get(partId) : undefined;

    const probe: ThermalProbeState = {
      partId: partId ?? null,
      partName: partSpec ? partSpec.name : null,
      spotTempC: reading ? reading.spotTempC : snap.maxBoardTempC,
      maxBoardTempC: snap.maxBoardTempC,
      ambientTempC: snap.ambientTempC,
      status: reading
        ? reading.status
        : snap.maxBoardTempC >= 65
          ? 'hotspot'
          : snap.maxBoardTempC >= 40
            ? 'warm'
            : 'normal',
      diagnosis: reading ? reading.diagnosis : ui.hud.thermalWidget.prompt,
      palette: this.thermalPalette,
      timestamp: Date.now(),
    };

    this.callbacks.onThermalProbe(probe);
    return probe;
  }

  private checkIsPartCurrentlyFaulty(partId: string): boolean {
    if (
      partId === 'psu_hv_cap' ||
      partId === 'mon_driver_board' ||
      partId === 'amp_filter_caps' ||
      partId === 'inv_hv_cap' ||
      partId === 'adp_hv_cap'
    ) {
      return !this.hvDischarged;
    }
    if (
      partId === 'sm_usbc_board' ||
      partId === 's4g_usb_board' ||
      partId === 'ios_charge_flex' ||
      partId === 'sm_power_btn' ||
      partId === 's4g_power_btn' ||
      partId === 'ios_power_btn' ||
      partId === 'amp_pot' ||
      partId === 'pb_usbc_port'
    ) {
      return !this.cleanedParts.has(partId) && !this.repairedParts.has(partId);
    }
    return !this.repairedParts.has(partId);
  }

  private updateHighlights(elapsed: number): void {
    if (!this.assembly || this.thermalActive) return;
    const step = this.getActiveDeviceCase().steps[this.currentStepIndex];
    const showTargetGlow = DIFFICULTY_PROFILES[this.difficulty].showTargetHighlights;
    const effectiveTargets = step && showTargetGlow ? this.getEffectiveStepTargets(step) : [];
    const hintActive = Boolean(this.hintPulsePartId && performance.now() < this.hintPulseUntilTs);
    if (!hintActive && this.hintPulsePartId) {
      this.hintPulsePartId = null;
    }

    const isLow = this.settings.graphicsQuality === 'low';
    const sig = `${this.currentStepIndex}|${this.hoveredPartId ?? ''}|${this.selectedPartId ?? ''}|${hintActive ? this.hintPulsePartId : ''}|${this.poweredOn ? 1 : 0}|${this.completedSubTargets.size}`;
    if (isLow && sig === this.lastHighlightSignature) {
      return;
    }
    this.lastHighlightSignature = sig;

    const pulse = isLow ? 0.16 : 0.14 + Math.sin(elapsed * 4.2) * 0.08;
    const hintPulse = isLow ? 0.22 : 0.18 + Math.sin(elapsed * 5.6) * 0.11;

    this.assembly.parts.forEach((node, partId) => {
      const isHovered = partId === this.hoveredPartId;
      const isHinted = hintActive && partId === this.hintPulsePartId;
      const isTarget =
        showTargetGlow && step
          ? effectiveTargets.includes(partId) && !this.completedSubTargets.has(partId)
          : false;
      const isSelected = partId === this.selectedPartId;

      node.materials.forEach((mat) => {
        if (
          this.poweredOn &&
          (this.assembly?.powerLedMaterials.includes(mat) ||
            this.assembly?.poweredDisplayMaterials.includes(mat) ||
            partId === 'mon_led_strip')
        ) {
          return;
        }
        if (isHovered) {
          mat.emissive.setHex(0xf59e0b);
          mat.emissiveIntensity = 0.28;
        } else if (isHinted) {
          mat.emissive.setHex(0x2dd4bf);
          mat.emissiveIntensity = hintPulse;
        } else if (isTarget) {
          mat.emissive.setHex(0x38bdf8);
          mat.emissiveIntensity = pulse;
        } else if (isSelected) {
          mat.emissive.setHex(0x64748b);
          mat.emissiveIntensity = 0.12;
        } else if (mat.emissiveIntensity !== 0) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });
    });
  }

  private updateAnimations(delta: number, elapsed: number): void {
    this.explodedCurrent = THREE.MathUtils.damp(
      this.explodedCurrent,
      this.explodedTarget,
      7.5,
      delta,
    );

    this.displayFlipCurrent = THREE.MathUtils.damp(
      this.displayFlipCurrent,
      this.displayFlipTarget,
      5.8,
      delta,
    );

    if (this.assembly) {
      if (
        this.assembly.isBackDisplayPhone ||
        this.deviceId === 'monitor' ||
        !this.analysisCompleted ||
        this.displayFlipCurrent > 0.001
      ) {
        this.assembly.root.rotation.z = this.displayFlipCurrent * Math.PI;
        const flipLift =
          this.deviceId === 'monitor'
            ? 0.56
            : this.deviceId === 'laptop' || this.deviceId === 'amplifier'
              ? 0.44
              : this.deviceId === 'psu' || this.deviceId === 'inverter'
                ? 0.36
                : 0.27;
        this.assembly.root.position.y = this.displayFlipCurrent * flipLift;
      }

      if (this.analysisMarkerGroup?.visible) {
        const pulse = 1 + Math.sin(elapsed * 5.2) * 0.16;
        this.analysisMarkerOuter.scale.set(pulse, pulse, pulse);
        const sPulse = 1 + Math.sin(elapsed * 5.2) * 0.12;
        this.analysisMarkerInner.scale.set(sPulse, sPulse, sPulse);
      }

      this.assembly.parts.forEach((node) => {
        node.currentRemoved = THREE.MathUtils.damp(
          node.currentRemoved,
          node.targetRemoved,
          7.0,
          delta,
        );

        _targetPos
          .copy(node.basePos)
          .addScaledVector(node.explodedOffset, this.explodedCurrent)
          .addScaledVector(node.removedPos, node.currentRemoved);

        node.group.position.copy(_targetPos);

        // Realistic screw spin when unscrewed
        if (node.screwMeshes) {
          const spin = node.currentRemoved * Math.PI * 5;
          node.screwMeshes.forEach((s) => {
            s.rotation.y = spin;
          });
        }
      });

      // Interactive PCB Open (lift) + Flip 180° (lift before flip; unflip before seating!)
      if (this.assembly.pcbAssembly) {
        const rig = this.assembly.pcbAssembly;
        const effectiveOpenTarget =
          this.pcbOpenTarget < 0.5 && this.pcbFlipCurrent > 0.18 ? 1 : this.pcbOpenTarget;
        const effectiveFlipTarget =
          this.pcbFlipTarget >= 0.5 && this.pcbOpenCurrent < 0.72 ? 0 : this.pcbFlipTarget;

        this.pcbOpenCurrent = THREE.MathUtils.damp(
          this.pcbOpenCurrent,
          effectiveOpenTarget,
          6.8,
          delta,
        );
        this.pcbFlipCurrent = THREE.MathUtils.damp(
          this.pcbFlipCurrent,
          effectiveFlipTarget,
          6.2,
          delta,
        );

        rig.pivot.position.lerpVectors(rig.restingPos, rig.openedPos, this.pcbOpenCurrent);
        rig.pivot.rotation[rig.flipAxis] = rig.flipSign * Math.PI * this.pcbFlipCurrent;
        rig.pivot.updateMatrixWorld(true);
      }
      this.refreshActivePinWorldPositions();

      if (
        this.pendingPinRefocus &&
        Math.abs(this.pcbOpenCurrent - this.pcbOpenTarget) < 0.035 &&
        Math.abs(this.pcbFlipCurrent - this.pcbFlipTarget) < 0.035
      ) {
        const mode = this.pendingPinRefocus;
        this.pendingPinRefocus = null;
        if (mode === 'solder' && this.solderSession) {
          this.focusSolderPins(this.solderSession.activePinIndex);
        } else if (mode === 'trim' && this.trimSession) {
          this.focusLeadTrimPins(this.trimSession.activePinIndex);
        }
      }

      // Spin cooling fans smoothly when device is powered on!
      if (this.poweredOn && this.assembly.animatedFans.length > 0) {
        this.assembly.animatedFans.forEach((fan) => {
          fan.rotation.y += delta * 18.0;
        });
      }

      // Interactive Power-On & Boot Test progression
      if (this.powerTestState?.active) {
        const st = this.powerTestState;
        if (st.cableConnected && st.cableProgress < 1) {
          st.cableProgress = Math.min(1, st.cableProgress + delta * 1.9);
          this.assembly.setTestCableState?.(true, st.cableProgress);
          this.emitPowerTestProgress(st.cableProgress >= 1);
        }
        if (st.powerPressed && st.bootProgress < 1) {
          st.bootProgress = Math.min(1, st.bootProgress + delta * 0.55);
          this.assembly.poweredDisplayMaterials.forEach((mat) => {
            mat.emissive.setHex(0xffffff);
            mat.emissiveIntensity = 0.45 + st.bootProgress * 0.95;
          });
          if (st.bootProgress >= 0.38) st.railChecked = true;
          if (st.bootProgress >= 0.72) st.functionChecked = true;
          if (st.bootProgress >= 0.98) {
            st.thermalChecked = true;
            st.phase = 'passed';
          }
          this.emitPowerTestProgress(st.bootProgress >= 1);
        }
      }
    }

    if (this.camTransitionActive) {
      const alpha = 1 - Math.exp(-7.5 * delta);
      this.camera.position.lerp(_camGoalPos, alpha);
      this.controls.target.lerp(_camGoalTarget, alpha);
      if (
        this.camera.position.distanceTo(_camGoalPos) < 0.02 &&
        this.controls.target.distanceTo(_camGoalTarget) < 0.02
      ) {
        this.camTransitionActive = false;
      }
    }

    this.particles.update(delta);
    this.cabinet.update(delta, elapsed);
    this.toolRack.update(delta, elapsed);
    this.updateActiveSequence(delta);
    this.updateInteractiveSolderPhysics(delta, elapsed);
    if (this.trimSession) {
      this.toolRig.updateTrimPinVisuals(
        this.trimSession.partId,
        this.trimSession.trimmedPins,
        this.trimSession.activePinIndex,
        elapsed,
      );
    }
    this.toolRig.update(delta, elapsed);
    if (this.thermalActive) {
      this.syncThermalUniforms(elapsed);
    }
    this.updateHighlights(elapsed);
  }

  private completeInteractiveScrub(): void {
    const scrub = this.interactiveScrub;
    if (!scrub) return;
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const partNode = this.assembly?.parts.get(scrub.partId);

    this.interactiveScrub = null;
    this.controls.enabled = true;
    this.toolRig.setInteractiveScrubBrush(null);

    const step = this.getActiveDeviceCase(lang).steps[this.currentStepIndex];
    const partSpec = this.getActiveDeviceCase(lang).parts[scrub.partId];

    if (scrub.mode === 'scrape') {
      this.brokenTraceStage = 2;
      this.assembly?.setBrokenTraceState?.({ stage: 2, scrapeProgress: 1 });
      this.callbacks.onScrubState?.(null);
      repairAudio.playBrushClean(partSpec?.category);
      if (step?.actionKind === 'scrape_pad') {
        this.markSubTargetOrAdvance(scrub.partId, ui.engine.scrapedPad(scrub.partName));
      }
      return;
    }

    this.cabinet.consumeStaged();
    this.cleanedParts.add(scrub.partId);
    partNode?.onVisualRepair?.('clean');
    this.callbacks.onScrubState?.(null);

    repairAudio.playBrushClean(partSpec?.category);
    if (step?.actionKind === 'clean_thermal') {
      this.markSubTargetOrAdvance(scrub.partId, ui.engine.cleanedPart(scrub.partName));
    }
  }

  private refreshActivePinWorldPositions(): void {
    if (this.solderSession) {
      const parent = this.solderSession.parentGroup;
      if (parent) {
        parent.updateMatrixWorld(true);
        for (let i = 0; i < this.solderSession.localPins.length; i++) {
          this.solderSession.pins[i]
            .copy(this.solderSession.localPins[i])
            .applyMatrix4(parent.matrixWorld);
        }
      }
    }
    if (this.trimSession) {
      const parent = this.trimSession.parentGroup;
      if (parent) {
        parent.updateMatrixWorld(true);
        for (let i = 0; i < this.trimSession.localPins.length; i++) {
          this.trimSession.pins[i]
            .copy(this.trimSession.localPins[i])
            .applyMatrix4(parent.matrixWorld);
        }
      }
    }
  }

  private syncSolderSessionForStep(preferredPartId?: string): void {
    const lang = this.settings.language;
    const deviceCase = this.getActiveDeviceCase(lang);
    const step = deviceCase.steps[this.currentStepIndex];

    if (
      !step ||
      (step.actionKind !== 'desolder_replace' &&
        step.actionKind !== 'reflow_solder' &&
        step.actionKind !== 'tin_pad' &&
        step.actionKind !== 'solder_jumper')
    ) {
      this.solderSession = null;
      this.toolRig.setPcbJointContainer(null);
      this.toolRig.updateSolderPins(null);
      this.callbacks.onSolderThermalState?.(null);
      this.callbacks.onJumperWireState?.(null);
      return;
    }

    const targets = this.getEffectiveStepTargets(step);
    const remainingPartId =
      (preferredPartId &&
      targets.includes(preferredPartId) &&
      !this.completedSubTargets.has(preferredPartId)
        ? preferredPartId
        : targets.find((t) => !this.completedSubTargets.has(t))) ?? targets[0];
    if (!remainingPartId) return;

    if (
      this.solderSession &&
      this.solderSession.stepId === step.id &&
      this.solderSession.partId === remainingPartId
    ) {
      return;
    }

    const partNode = this.assembly?.parts.get(remainingPartId);
    const partSpec = deviceCase.parts[remainingPartId];
    if (!partNode || !partSpec) return;

    const coords = getPartProcessCoordinates(
      this.deviceId,
      remainingPartId,
      partNode.group.position.clone(),
      this.phoneFault,
    );
    const mountKind = getPartMountKind(this.deviceId, remainingPartId);
    const pcbRig = this.assembly?.pcbAssembly;
    const isPcbMounted = Boolean(pcbRig?.mountedPartIds.has(remainingPartId));
    const upsideDown = mountKind === 'tht' && Boolean(pcbRig);
    const parentGroup = isPcbMounted ? pcbRig!.jointContainer : this.assembly!.root;
    this.toolRig.setPcbJointContainer(parentGroup);

    const partOffset = partNode.group.position;
    const rawPins = upsideDown ? coords.thtUndersidePins : coords.solderPins;
    const localPins = rawPins.map((p) => p.clone().add(partOffset));

    parentGroup.updateMatrixWorld(true);
    const worldPins = localPins.map((lp) => lp.clone().applyMatrix4(parentGroup.matrixWorld));

    coords.blackPin.add(partOffset).applyMatrix4(parentGroup.matrixWorld);
    coords.redPin.add(partOffset).applyMatrix4(parentGroup.matrixWorld);
    coords.installTarget.add(partOffset).applyMatrix4(parentGroup.matrixWorld);
    coords.solderPins = worldPins;

    const pinCount = Math.max(1, localPins.length);
    const phase: 'desolder' | 'solder' | 'reflow' | 'tin_pad' | 'solder_jumper' =
      step.actionKind === 'tin_pad'
        ? 'tin_pad'
        : step.actionKind === 'solder_jumper'
          ? 'solder_jumper'
          : step.actionKind === 'desolder_replace'
            ? 'desolder'
            : 'reflow';
    const startSolder = phase === 'desolder' ? 1 : 0;

    this.toolRig.clearSolderBeads();
    this.solderSession = {
      stepId: step.id,
      partId: remainingPartId,
      partName: partSpec.name,
      mountKind,
      upsideDown,
      parentGroup,
      localPins,
      phase,
      pins: worldPins,
      pinTempsC: Array(pinCount).fill(26),
      pinProgress: Array(pinCount).fill(0),
      pinSolderRemaining: Array(pinCount).fill(startSolder),
      pinDone: Array(pinCount).fill(false),
      meltNotifiedPins: Array(pinCount).fill(false),
      activePinIndex: 0,
      isTouching: false,
      overheatWarned: false,
      lastSmokeTs: 0,
      lastSoundTs: 0,
      lastUiEmitTs: 0,
      coords,
    };

    if (startSolder > 0 && !upsideDown) {
      for (let i = 0; i < pinCount; i++) {
        this.toolRig.placeSolderBead(i, localPins[i], 0, 1, mountKind, false);
      }
    }

    this.toolRig.updateSolderPins(
      this.solderSession.localPins,
      this.solderSession.pinTempsC,
      this.solderSession.pinDone,
      0,
      0,
      mountKind,
      upsideDown,
    );
    this.emitSolderThermalState(true);
    this.emitJumperWireState();
    this.focusSolderPins(0);
  }

  private syncTrimSessionForStep(): void {
    const lang = this.settings.language;
    const deviceCase = this.getActiveDeviceCase(lang);
    const step = deviceCase.steps[this.currentStepIndex];

    if (!step || step.actionKind !== 'trim_leads') {
      this.trimSession = null;
      this.toolRig.updateTrimPinVisuals(null, [], -1, 0);
      this.callbacks.onLeadTrimState?.(null);
      return;
    }

    const targets = this.getEffectiveStepTargets(step);
    const remainingPartId = targets.find((t) => !this.completedSubTargets.has(t)) ?? targets[0];
    if (!remainingPartId) return;

    if (
      this.trimSession &&
      this.trimSession.stepId === step.id &&
      this.trimSession.partId === remainingPartId
    ) {
      return;
    }

    const partNode = this.assembly?.parts.get(remainingPartId);
    const partSpec = deviceCase.parts[remainingPartId];
    if (!partNode || !partSpec) return;

    const coords = getPartProcessCoordinates(
      this.deviceId,
      remainingPartId,
      partNode.group.position.clone(),
      this.phoneFault,
    );
    const pcbRig = this.assembly?.pcbAssembly;
    const isPcbMounted = Boolean(pcbRig?.mountedPartIds.has(remainingPartId));
    const upsideDown = Boolean(pcbRig);
    const parentGroup = isPcbMounted ? pcbRig!.jointContainer : this.assembly!.root;
    const partOffset = partNode.group.position;
    const rawPins = upsideDown ? coords.thtUndersidePins : coords.solderPins;
    const localPins = rawPins.map((p) => p.clone().add(partOffset));

    parentGroup.updateMatrixWorld(true);
    const worldPins = localPins.map((lp) => lp.clone().applyMatrix4(parentGroup.matrixWorld));

    if (!this.savedJointPartIds.has(remainingPartId)) {
      this.savedJointPartIds.add(remainingPartId);
      this.toolRig.saveCompletedJoints(
        remainingPartId,
        localPins,
        'tht',
        upsideDown,
        parentGroup,
      );
    }

    const pinCount = Math.max(1, localPins.length);
    const trimmedPins = Array(pinCount).fill(false);
    this.trimSession = {
      stepId: step.id,
      partId: remainingPartId,
      partName: partSpec.name,
      upsideDown,
      parentGroup,
      localPins,
      pins: worldPins,
      trimmedPins,
      activePinIndex: 0,
      trimLengthMm: 2.8,
    };
    this.toolRig.updateTrimPinVisuals(remainingPartId, trimmedPins, 0, performance.now() / 1000);
    this.emitLeadTrimState();
    this.focusLeadTrimPins(0);
  }

  private emitLeadTrimState(): void {
    if (!this.callbacks.onLeadTrimState) return;
    const t = this.trimSession;
    if (!t) {
      this.callbacks.onLeadTrimState(null);
      return;
    }
    this.callbacks.onLeadTrimState({
      active: true,
      partId: t.partId,
      partName: t.partName,
      pinCount: t.pins.length,
      trimmedPins: [...t.trimmedPins],
      activePinIndex: t.activePinIndex,
      trimLengthMm: t.trimLengthMm,
      idealMinMm: 1.0,
      idealMaxMm: 2.0,
    });
  }

  private emitSolderThermalState(force = false): void {
    if (!this.callbacks.onSolderThermalState) return;
    const s = this.solderSession;
    if (!s) {
      this.callbacks.onSolderThermalState(null);
      return;
    }
    const now = performance.now();
    if (!force && now - s.lastUiEmitTs < 65) return;
    s.lastUiEmitTs = now;

    const activeTemp = s.pinTempsC[s.activePinIndex] ?? 26;
    const activeDone = s.pinDone[s.activePinIndex] ?? false;
    const status: SolderThermalState['status'] = activeDone
      ? 'done'
      : activeTemp > 385
        ? 'overheat'
        : activeTemp >= 285
          ? 'optimal'
          : activeTemp >= 140
            ? 'warming'
            : 'cold';

    this.callbacks.onSolderThermalState({
      active: true,
      phase: s.phase,
      partName: s.partName,
      activePinIndex: s.activePinIndex,
      pinCount: s.pins.length,
      pinTempsC: [...s.pinTempsC],
      pinProgress: [...s.pinProgress],
      pinSolderRemaining: [...s.pinSolderRemaining],
      pinDone: [...s.pinDone],
      isTouching: s.isTouching,
      activePinTempC: activeTemp,
      optimalMinC: 285,
      optimalMaxC: 365,
      overheatTempC: 385,
      status,
    });
  }

  private handleSuckerClickOnPart(partId: string, hitPoint: THREE.Vector3): void {
    const lang = this.settings.language;
    if (!this.solderSession || this.solderSession.partId !== partId) {
      this.syncSolderSessionForStep(partId);
    }
    const s = this.solderSession;
    if (!s || s.partId !== partId) return;

    if (s.phase !== 'desolder') {
      const msg =
        lang === 'en'
          ? `New ${s.partName} is already seated! Switch to Soldering Iron (5) to solder the new pins.`
          : lang === 'id'
            ? `${s.partName} baru sudah terpasang! Pilih Solder (5) untuk menyolder kaki baru.`
            : `${s.partName} baharu sudah terpasang! Pilih Solder (5) untuk memateri kaki baharu.`;
      this.callbacks.onFeedbackToast('info', msg);
      return;
    }

    let idx = this.findClosestPinToRay(s.pins, s.pinDone);
    if (idx === -1) {
      let bestDist = Infinity;
      for (let i = 0; i < s.pins.length; i++) {
        if (s.pinDone[i]) continue;
        const d = s.pins[i].distanceTo(hitPoint);
        if (d < bestDist) {
          bestDist = d;
          idx = i;
        }
      }
    }
    if (idx === -1) {
      idx = s.pinDone.findIndex((d) => !d);
    }
    if (idx === -1) return;

    s.activePinIndex = idx;
    const pinPos = s.pins[idx];
    const temp = s.pinTempsC[idx];

    if (temp < 183) {
      this.toolRig.triggerAction('suck', pinPos);
      repairAudio.playErrorBuzz();
      const coldMsg =
        lang === 'en'
          ? `Pin ${idx + 1} solder is still solid (${Math.round(temp)}°C < 183°C)! Melt it with Solder (5) first before using Sucker (0).`
          : lang === 'id'
            ? `Timah Kaki ${idx + 1} masih padat (${Math.round(temp)}°C < 183°C)! Cairkan dengan Solder (5) dulu sebelum disedot Sucker (0).`
            : `Timah Kaki ${idx + 1} masih pepejal (${Math.round(temp)}°C < 183°C)! Cairkan dengan Solder (5) dahulu sebelum sedut dengan Sucker (0).`;
      this.callbacks.onFeedbackToast('warning', coldMsg);
      this.emitSolderThermalState(true);
      return;
    }

    const nextRem = Math.max(0, Math.round((s.pinSolderRemaining[idx] - 0.5) * 100) / 100);
    s.pinSolderRemaining[idx] = nextRem;
    s.pinProgress[idx] = Math.min(1, Math.max(0, 1 - nextRem));

    this.toolRig.triggerAction('suck', pinPos);
    repairAudio.playSolderSuckerPop();
    this.particles.emit(pinPos, 'smoke', 5);
    this.emitToolWear('sucker', 0.55);

    if (s.upsideDown) {
      this.toolRig.updateInitialThtJointVisual(s.partId, idx, nextRem, temp);
    } else {
      const heat01 = THREE.MathUtils.clamp((temp - 160) / 200, 0, 1);
      this.toolRig.placeSolderBead(idx, s.localPins[idx], heat01, nextRem, s.mountKind, false);
    }

    if (nextRem <= 0.03) {
      s.pinSolderRemaining[idx] = 0;
      s.pinProgress[idx] = 1;
      s.pinDone[idx] = true;
      repairAudio.playSolderPinTick(idx);

      const nextUndone = s.pinDone.findIndex((d) => !d);
      if (nextUndone !== -1) {
        s.activePinIndex = nextUndone;
        s.overheatWarned = false;
        const nextMsg =
          lang === 'en'
            ? `Pin ${idx + 1} solder cleared (0%)! Move to Pin ${nextUndone + 1}.`
            : lang === 'id'
              ? `Timah Kaki ${idx + 1} habis disedot (0%)! Lanjut ke Kaki ${nextUndone + 1}.`
              : `Timah Kaki ${idx + 1} habis disedut (0%)! Beralih ke Kaki ${nextUndone + 1}.`;
        this.callbacks.onFeedbackToast('info', nextMsg);
      } else {
        // All pins vacuumed clean — remove old part, seat replacement, and transition to 'solder' phase!
        const n = s.pins.length;
        s.phase = 'solder';
        s.isTouching = false;
        this.controls.enabled = true;
        s.pinTempsC.fill(26);
        s.pinProgress.fill(0);
        s.pinSolderRemaining.fill(0);
        s.pinDone.fill(false);
        s.meltNotifiedPins.fill(false);
        s.activePinIndex = 0;
        s.overheatWarned = false;
        this.toolRig.hideInitialThtJointsForPart(s.partId);
        this.toolRig.clearSolderBeads();
        this.toolRig.setInteractiveSolderHold(null, 0, false);

        const partNode = this.assembly?.parts.get(s.partId);
        const liveInstallTarget = s.coords.installTarget.clone();
        if (partNode) {
          const pCoords = getPartProcessCoordinates(
            this.deviceId,
            s.partId,
            partNode.group.position.clone(),
            this.phoneFault,
          );
          const pParent = partNode.group.parent;
          liveInstallTarget.copy(pCoords.installTarget).add(partNode.group.position);
          if (pParent) {
            pParent.updateMatrixWorld(true);
            liveInstallTarget.applyMatrix4(pParent.matrixWorld);
          }
        }
        this.cabinet.startInstallFlight(liveInstallTarget, 0.72, () => {
          if (partNode) {
            partNode.onVisualRepair?.('repaired');
            if (
              s.partId === 'sm_battery' ||
              s.partId === 's4g_battery' ||
              s.partId === 'ios_battery' ||
              s.partId === 'pb_battery'
            ) {
              partNode.onVisualRepair?.('clean');
            }
          }
        });
        repairAudio.playCoverSnap(this.deviceId, 'connector');
        const mountMsg =
          lang === 'en'
            ? `Old solder cleared & new ${s.partName} seated! Switch to Solder (5) to form new fillets on all ${n} pins.`
            : lang === 'id'
              ? `Timah lama bersih & ${s.partName} baru terpasang! Pilih Solder (5) untuk menyolder ${n} kaki baru.`
              : `Timah lama bersih & ${s.partName} baharu terpasang! Pilih Solder (5) untuk memateri semua ${n} kaki baharu.`;
        this.callbacks.onFeedbackToast('success', mountMsg);
        this.focusSolderPins(0);
      }
    } else {
      const pctLeft = Math.round(nextRem * 100);
      const suckMsg =
        lang === 'en'
          ? `Vacuumed solder on Pin ${idx + 1} (${pctLeft}% left) — click once more with Sucker (0) to clear pad!`
          : lang === 'id'
            ? `Timah Kaki ${idx + 1} berkurang (sisa ${pctLeft}%) — klik sekali lagi dengan Sucker (0) sampai bersih!`
            : `Timah Kaki ${idx + 1} berkurang (baki ${pctLeft}%) — klik sekali lagi dengan Sucker (0) hingga habis!`;
      this.callbacks.onFeedbackToast('info', suckMsg);
    }

    this.toolRig.updateSolderPins(
      s.localPins,
      s.pinTempsC,
      s.pinDone,
      s.activePinIndex,
      performance.now() / 1000,
      s.mountKind,
      s.upsideDown,
    );
    this.emitSolderThermalState(true);
  }

  private updateInteractiveSolderPhysics(delta: number, elapsed: number): void {
    const s = this.solderSession;
    if (!s) return;

    const lang = this.settings.language;
    const ui = getUiText(lang);
    const n = s.pins.length;

    // 1. Ambient cooling for all pins NOT currently touched (or all pins if iron lifted)
    for (let i = 0; i < n; i++) {
      if (!s.isTouching || i !== s.activePinIndex) {
        if (s.pinTempsC[i] > 26) {
          const isMoltenDesolder =
            s.phase === 'desolder' && s.pinSolderRemaining[i] > 0.03 && s.pinTempsC[i] > 183;
          const coolRate = isMoltenDesolder
            ? 15 + (s.pinTempsC[i] - 183) * 0.22
            : 48 + (s.pinTempsC[i] - 26) * 0.58;
          s.pinTempsC[i] = Math.max(26, s.pinTempsC[i] - coolRate * delta);
        }
      }
    }

    // Keep desolder visuals (shrinking volcano mound or SMD/wire bead + glowing molten solder) synced
    if (s.phase === 'desolder') {
      for (let i = 0; i < n; i++) {
        if (s.upsideDown) {
          this.toolRig.updateInitialThtJointVisual(
            s.partId,
            i,
            s.pinSolderRemaining[i],
            s.pinTempsC[i],
          );
        } else {
          const heat01 = THREE.MathUtils.clamp((s.pinTempsC[i] - 160) / 200, 0, 1);
          this.toolRig.placeSolderBead(
            i,
            s.localPins[i],
            heat01,
            s.pinSolderRemaining[i],
            s.mountKind,
            false,
          );
        }
      }
    }

    // 2. Active heating & wetting while soldering iron OR Hot Air Blower heats the component leg
    const isHotAir = this.currentTool === 'hot_air';
    if (s.isTouching && s.activePinIndex >= 0 && s.activePinIndex < n) {
      const idx = s.activePinIndex;
      if (!s.pinDone[idx]) {
        if (isHotAir) {
          const maxReachable = Math.max(85, this.hotAirSettings.tempC);
          const airNorm = this.hotAirSettings.airflow / 100;
          const heatRate = (this.hotAirSettings.tempC / 350) * (0.45 + 0.9 * airNorm) * 205;
          if (s.pinTempsC[idx] < maxReachable) {
            s.pinTempsC[idx] = Math.min(maxReachable, s.pinTempsC[idx] + heatRate * delta);
          } else {
            s.pinTempsC[idx] = Math.max(maxReachable, s.pinTempsC[idx] - 55 * delta);
          }
          const temp = s.pinTempsC[idx];
          const heat01 = THREE.MathUtils.clamp((temp - 100) / 300, 0, 1);
          this.toolRig.setInteractiveHotAirHold(s.pins[idx], heat01, airNorm, true);

          if (elapsed - s.lastSmokeTs > 0.14) {
            s.lastSmokeTs = elapsed;
            this.particles.emit(s.pins[idx], 'hotair', 3, 0.5 + airNorm * 0.9);
            if (temp >= 183) {
              this.particles.emit(s.pins[idx], 'smoke', 2);
            }
          }

          if (this.hotAirSettings.airflow > 85 && !this.hotAirHighAirflowWarned) {
            this.hotAirHighAirflowWarned = true;
            const airWarn =
              lang === 'en'
                ? 'Airflow >85%! Lower airflow slightly so tiny SMD components stay aligned.'
                : lang === 'id'
                  ? 'Angin terlalu kencang (>85%)! Turunkan sedikit agar komponen SMD tidak bergeser.'
                  : 'Angin terlalu kuat (>85%)! Turunkan sedikit supaya komponen SMD tidak terbang.';
            this.callbacks.onFeedbackToast('warning', airWarn);
          }
        } else {
          s.pinTempsC[idx] = Math.min(435, s.pinTempsC[idx] + 195 * delta);
          const temp = s.pinTempsC[idx];
          const heat01 = THREE.MathUtils.clamp((temp - 120) / 260, 0, 1);
          this.toolRig.setInteractiveSolderHold(s.pins[idx], heat01, true);

          if (temp >= 183 && elapsed - s.lastSmokeTs > 0.16) {
            s.lastSmokeTs = elapsed;
            this.particles.emit(s.pins[idx], 'smoke', 4);
          }
        }

        const temp = s.pinTempsC[idx];
        if (s.phase === 'desolder') {
          if (temp >= 183 && !s.meltNotifiedPins[idx]) {
            s.meltNotifiedPins[idx] = true;
            repairAudio.playSolderPinTick(idx);
            const moltenMsg =
              lang === 'en'
                ? `Pin ${idx + 1} solder is molten (${Math.round(temp)}°C)! Select Sucker (0) and click this pin to vacuum it.`
                : lang === 'id'
                  ? `Timah Kaki ${idx + 1} sudah cair (${Math.round(temp)}°C)! Pilih Sucker (0) dan klik kaki ini untuk menyedotnya.`
                  : `Timah Kaki ${idx + 1} sudah cair (${Math.round(temp)}°C)! Pilih Sucker (0) dan klik kaki ini untuk sedut timah.`;
            this.callbacks.onFeedbackToast('info', moltenMsg);
            this.emitSolderThermalState(true);
          }
        } else {
          if (s.phase === 'reflow' && s.upsideDown) {
            this.toolRig.updateInitialThtJointVisual(s.partId, idx, 1, temp);
          }
          if (temp >= 285 && temp <= 385) {
            s.pinProgress[idx] = Math.min(1, s.pinProgress[idx] + delta / 0.92);
            if (!(s.phase === 'reflow' && s.upsideDown)) {
              this.toolRig.placeSolderBead(
                idx,
                s.localPins[idx],
                THREE.MathUtils.clamp((temp - 183) / 200, 0.1, 1),
                0.35 + s.pinProgress[idx] * 0.65,
                s.mountKind,
                s.upsideDown,
              );
            }
          }
        }

        if (temp > 385 && !s.overheatWarned) {
          s.overheatWarned = true;
          const warnMsg =
            lang === 'en'
              ? 'Too hot (>385°C)! Lift tool or lower heat briefly to avoid damage!'
              : lang === 'id'
                ? 'Terlalu panas (>385°C)! Angkat alat sebentar agar komponen tidak rusak!'
                : 'Terlalu panas (>385°C)! Angkat alat sekejap supaya komponen tidak rosak!';
          this.callbacks.onFeedbackToast('warning', warnMsg);
        }

        if (temp >= 428) {
          s.isTouching = false;
          this.controls.enabled = true;
          s.pinTempsC[idx] = 355;
          if (isHotAir) {
            this.toolRig.setInteractiveHotAirHold(s.pins[idx], 0.4, 0.4, false);
            repairAudio.setHotAirParams(this.hotAirSettings.airflow, this.hotAirSettings.tempC, false);
          } else {
            this.toolRig.setInteractiveSolderHold(s.pins[idx], 0.5, false);
          }
          this.emitToolWear(isHotAir ? 'hot_air' : 'solder', 3.0);
          const dmgMsg =
            lang === 'en'
              ? `Thermal damage on ${s.partName} (>425°C)!`
              : lang === 'id'
                ? `Kerusakan panas berlebih pada ${s.partName} (>425°C)!`
                : `Kerosakan haba melampau pada ${s.partName} (>425°C)!`;
          this.registerMistake(s.pins[idx], dmgMsg);
          this.emitSolderThermalState(true);
          return;
        }

        if (s.phase !== 'desolder' && s.pinProgress[idx] >= 1) {
          s.pinDone[idx] = true;
          this.emitToolWear(isHotAir ? 'hot_air' : 'solder', 0.55);
          repairAudio.playSolderPinTick(idx);
          if (!(s.phase === 'reflow' && s.upsideDown)) {
            this.toolRig.placeSolderBead(idx, s.localPins[idx], 0.2, 1.0, s.mountKind, s.upsideDown);
          }
          this.particles.emit(s.pins[idx], 'smoke', 6);

          const nextUndone = s.pinDone.findIndex((d) => !d);
          if (nextUndone !== -1) {
            s.activePinIndex = nextUndone;
            s.overheatWarned = false;
            s.isTouching = false;
            this.controls.enabled = true;
            this.toolRig.endScriptedMode();
            repairAudio.setHotAirParams(this.hotAirSettings.airflow, this.hotAirSettings.tempC, false);
            this.emitSolderThermalState(true);
          } else {
            // Finished soldering / reflowing / tinning all pins!
            const completedPartId = s.partId;
            const completedPartName = s.partName;
            const completedPhase = s.phase;
            const completedLocalPins = s.localPins;
            const completedMountKind = s.mountKind;
            const completedUpsideDown = s.upsideDown;
            const completedParentGroup = s.parentGroup;
            const partNode = this.assembly?.parts.get(completedPartId);
            this.solderSession = null;
            this.controls.enabled = true;
            this.toolRig.endScriptedMode();
            this.toolRig.clearSolderBeads();
            this.toolRig.updateSolderPins(null);

            if (completedPhase === 'tin_pad') {
              this.brokenTraceStage = 3;
              this.assembly?.setBrokenTraceState?.({ stage: 3, scrapeProgress: 1 });
              this.callbacks.onSolderThermalState?.(null);
              this.markSubTargetOrAdvance(completedPartId, ui.engine.tinnedPad(completedPartName));
              this.syncSolderSessionForStep();
              return;
            }

            if (completedPhase === 'solder_jumper') {
              this.brokenTraceStage = 4;
              this.savedJointPartIds.add(completedPartId);
              this.toolRig.saveCompletedJoints(
                completedPartId,
                completedLocalPins,
                completedMountKind,
                completedUpsideDown,
                completedParentGroup,
              );
              this.cabinet.consumeStaged();
              this.repairedParts.add(completedPartId);
              partNode?.onVisualRepair?.('repaired');
              this.assembly?.setBrokenTraceState?.({
                stage: 4,
                scrapeProgress: 1,
                gauge: this.selectedJumperGauge,
              });
              this.callbacks.onSolderThermalState?.(null);
              this.callbacks.onJumperWireState?.(null);
              this.markSubTargetOrAdvance(
                completedPartId,
                ui.engine.jumperSoldered(completedPartName, this.selectedJumperGauge),
              );
              this.syncSolderSessionForStep();
              return;
            }

            // Persist realistic finished solder fillets (THT volcano + tall uncut legs, flat battery lap fillet, or SMD bridge)
            this.savedJointPartIds.add(completedPartId);
            this.toolRig.saveCompletedJoints(
              completedPartId,
              completedLocalPins,
              completedMountKind,
              completedUpsideDown,
              completedParentGroup,
            );
            this.cabinet.consumeStaged();
            this.repairedParts.add(completedPartId);
            partNode?.onVisualRepair?.('repaired');
            if (
              completedPartId === 'sm_battery' ||
              completedPartId === 's4g_battery' ||
              completedPartId === 'ios_battery' ||
              completedPartId === 'pb_battery'
            ) {
              partNode?.onVisualRepair?.('clean');
            }
            this.callbacks.onSolderThermalState?.(null);
            const doneMsg =
              completedPhase === 'reflow'
                ? ui.engine.reflowedPart(completedPartName)
                : ui.engine.replacedPart(completedPartName);
            this.markSubTargetOrAdvance(completedPartId, doneMsg);
            // If step has another subtarget, initialize next pins
            this.syncSolderSessionForStep();
            return;
          }
        }
      }
    }

    this.toolRig.updateSolderPins(
      s.localPins,
      s.pinTempsC,
      s.pinDone,
      s.activePinIndex,
      elapsed,
      s.mountKind,
      s.upsideDown,
    );
    this.emitSolderThermalState(false);
  }

  public isCabinetOpen(): boolean {
    return this.cabinet.isAnyDrawerOpen();
  }

  public toggleCabinet(): boolean {
    const nowOpen = this.cabinet.toggleAllDrawers();
    repairAudio.playCabinetDrawer(nowOpen ? 'open' : 'close');
    this.callbacks.onCabinetOpenChange?.(this.cabinet.isAnyDrawerOpen());
    return nowOpen;
  }

  public isPartNeededForActiveStep(partId: SparePartId): boolean {
    if (!this.analysisCompleted) return false;
    const step = this.getActiveDeviceCase()?.steps[this.currentStepIndex];
    if (!step) return false;
    const targets = this.getEffectiveStepTargets(step);
    const remainingTarget = targets.find((t) => !this.completedSubTargets.has(t)) ?? targets[0];
    const neededSpareId = getRequiredSparePartForStep(
      this.deviceId,
      step.actionKind,
      remainingTarget,
    );
    if (!neededSpareId || neededSpareId !== partId) return false;
    return !this.stagedStepPartKeys.has(`${step.id}:${neededSpareId}`);
  }

  public pickupRequiredSparePart(): boolean {
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const step = deviceCase.steps[this.currentStepIndex];
    if (!step) return false;

    const targets = this.getEffectiveStepTargets(step);
    const remainingTarget = targets.find((t) => !this.completedSubTargets.has(t)) ?? targets[0];
    const neededSpareId = getRequiredSparePartForStep(
      this.deviceId,
      step.actionKind,
      remainingTarget,
    );
    if (!neededSpareId) return false;

    const key = `${step.id}:${neededSpareId}`;
    if (this.stagedStepPartKeys.has(key)) {
      return true;
    }

    const localizedPartName =
      getLocalizedSparePart(SPARE_PART_MAP[neededSpareId], lang)?.name ?? neededSpareId;

    if (this.callbacks.onConsumeSparePart) {
      const res = this.callbacks.onConsumeSparePart({
        deviceId: this.deviceId,
        stepId: step.id,
        actionKind: step.actionKind,
        targetPartId: remainingTarget ?? '',
      });
      if (!res.ok && res.sparePartId && res.sparePartName) {
        repairAudio.playErrorBuzz();
        this.callbacks.onSparePartShortage?.(
          res.sparePartId,
          res.sparePartName,
          res.unitPrice ?? 0,
        );
        return false;
      }
    }

    this.stagedStepPartKeys.add(key);
    this.paidConsumableSteps.add(step.id);
    repairAudio.playCabinetDrawer('pick');
    this.cabinet.startPickupAnimation(neededSpareId);
    this.emitCabinetPrompt();
    this.callbacks.onFeedbackToast(
      'success',
      ui.engine.cabinet.pickedToTrayToast(localizedPartName),
    );
    return true;
  }

  private handleCabinetDrawerClick(drawerId: CabinetDrawerId): void {
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const deviceCase = this.getActiveDeviceCase(lang);
    const step = deviceCase.steps[this.currentStepIndex];
    const drawerTitle = getDrawerTitle(drawerId, lang);

    if (!step) {
      const nowOpen = this.cabinet.toggleDrawer(drawerId);
      repairAudio.playCabinetDrawer(nowOpen ? 'open' : 'close');
      this.callbacks.onCabinetOpenChange?.(this.cabinet.isAnyDrawerOpen());
      if (nowOpen) {
        this.callbacks.onFeedbackToast('info', ui.engine.cabinet.drawerInfoToast(drawerTitle));
      }
      return;
    }

    const targets = this.getEffectiveStepTargets(step);
    const remainingTarget = targets.find((t) => !this.completedSubTargets.has(t)) ?? targets[0];
    const neededSpareId = getRequiredSparePartForStep(
      this.deviceId,
      step.actionKind,
      remainingTarget,
    );

    if (neededSpareId && getDrawerForSparePart(neededSpareId) === drawerId) {
      const key = `${step.id}:${neededSpareId}`;
      const localizedPartName =
        getLocalizedSparePart(SPARE_PART_MAP[neededSpareId], lang)?.name ?? neededSpareId;

      if (this.stagedStepPartKeys.has(key)) {
        const nowOpen = this.cabinet.toggleDrawer(drawerId);
        repairAudio.playCabinetDrawer(nowOpen ? 'open' : 'close');
        if (nowOpen) {
          this.callbacks.onFeedbackToast(
            'info',
            ui.engine.cabinet.alreadyStagedToast(localizedPartName),
          );
        }
        return;
      }

      this.pickupRequiredSparePart();
      return;
    }

    const nowOpen = this.cabinet.toggleDrawer(drawerId);
    repairAudio.playCabinetDrawer(nowOpen ? 'open' : 'close');
    this.callbacks.onCabinetOpenChange?.(this.cabinet.isAnyDrawerOpen());
    if (nowOpen) {
      if (neededSpareId) {
        const reqDrawerTitle = getDrawerTitle(getDrawerForSparePart(neededSpareId), lang);
        const reqName =
          getLocalizedSparePart(SPARE_PART_MAP[neededSpareId], lang)?.name ?? neededSpareId;
        this.callbacks.onFeedbackToast(
          'info',
          ui.engine.cabinet.needPickupToast(reqName, reqDrawerTitle),
        );
      } else {
        this.callbacks.onFeedbackToast('info', ui.engine.cabinet.drawerInfoToast(drawerTitle));
      }
    }
  }

  private emitCabinetPrompt(): void {
    const step = this.getActiveDeviceCase()?.steps[this.currentStepIndex];
    if (!step) {
      this.cabinet.setTargetRequirement(null, false);
      this.callbacks.onCabinetPromptChange?.(null);
      this.callbacks.onCabinetOpenChange?.(this.cabinet.isAnyDrawerOpen());
      return;
    }

    const targets = this.getEffectiveStepTargets(step);
    const remainingTarget = targets.find((t) => !this.completedSubTargets.has(t)) ?? targets[0];
    const reqSpareId = getRequiredSparePartForStep(
      this.deviceId,
      step.actionKind,
      remainingTarget,
    );

    if (!reqSpareId) {
      this.cabinet.setTargetRequirement(null, false);
      this.callbacks.onCabinetPromptChange?.(null);
      this.callbacks.onCabinetOpenChange?.(this.cabinet.isAnyDrawerOpen());
      return;
    }

    const isStaged = this.stagedStepPartKeys.has(`${step.id}:${reqSpareId}`);
    const lang = this.settings.language;
    const drawerId = getDrawerForSparePart(reqSpareId);
    const drawerLabel = getDrawerTitle(drawerId, lang);
    const partName =
      getLocalizedSparePart(SPARE_PART_MAP[reqSpareId], lang)?.name ?? reqSpareId;
    const stockQty = this.inventoryStock[reqSpareId]?.quantity ?? 1;

    this.cabinet.setTargetRequirement(reqSpareId, isStaged);
    this.callbacks.onCabinetOpenChange?.(this.cabinet.isAnyDrawerOpen());
    this.callbacks.onCabinetPromptChange?.({
      sparePartId: reqSpareId,
      partName,
      drawerId,
      drawerLabel,
      stockQty,
      isStaged,
    });
  }

  private startSequence(seq: ActiveActionSequence): void {
    this.activeSequence = seq;
    this.lastActionProgressEmit = 0;
    this.toolRig.setTool(seq.tool);
    this.toolRig.beginScriptedMode();
    this.emitActionProgress(seq, '', '', 0);
  }

  private emitActionProgress(
    seq: ActiveActionSequence,
    phaseLabel: string,
    detailLabel: string,
    progress: number,
  ): void {
    if (!this.callbacks.onActionProgress) return;
    const now = performance.now();
    if (progress > 0 && progress < 1 && now - this.lastActionProgressEmit < 55) {
      return;
    }
    this.lastActionProgressEmit = now;
    this.callbacks.onActionProgress({
      actionKind: seq.actionKind,
      partName: seq.partName,
      phaseLabel,
      detailLabel,
      progress,
    });
  }

  private updateActiveSequence(delta: number): void {
    const seq = this.activeSequence;
    if (!seq) return;

    seq.elapsed += delta;
    const p = Math.min(1, seq.elapsed / Math.max(0.1, seq.duration));
    const lang = this.settings.language;
    const ui = getUiText(lang);
    const cabText = ui.engine.cabinet;
    const partNode = this.assembly?.parts.get(seq.partId);

    if (seq.kind === 'measure_multimeter') {
      const { blackPin, redPin } = seq.coords;
      const redHoverY = redPin.y + 0.34;
      const blackLiftY = blackPin.y + 0.28;

      if (p < 0.34) {
        // Phase 1: Black probe (- COM) descends cleanly onto Ground / Negative pad
        const sub = p / 0.34;
        const drop = Math.min(1, sub * 1.25);
        _seqPosA.set(blackPin.x, THREE.MathUtils.lerp(blackLiftY, blackPin.y, drop), blackPin.z);
        _seqPosB.set(redPin.x, redHoverY, redPin.z);
        const blackTouch = drop >= 0.88;
        if (blackTouch && !seq.stageFlags.blackTouched) {
          seq.stageFlags.blackTouched = true;
          repairAudio.playProbeTouch('black');
        }
        this.toolRig.setScriptedDualProbes(_seqPosA, _seqPosB, blackTouch, false);
        this.emitActionProgress(seq, cabText.processProbeBlack, cabText.processProbeBlackDetail, p);
      } else if (p < 0.85) {
        // Phase 2: Black probe holds GND while Red probe (+ VΩmA) seats onto Positive pin & triggers DMM reading
        const sub = (p - 0.34) / 0.51;
        const drop = Math.min(1, sub * 2.2);
        _seqPosA.copy(blackPin);
        _seqPosB.set(redPin.x, THREE.MathUtils.lerp(redHoverY, redPin.y, drop), redPin.z);
        const redTouch = drop >= 0.88;

        if (redTouch && !seq.stageFlags.redTouched) {
          seq.stageFlags.redTouched = true;
          repairAudio.playProbeTouch('red');
        }

        if (redTouch && sub > 0.45 && !seq.stageFlags.meterReadEmitted) {
          seq.stageFlags.meterReadEmitted = true;
          const deviceCase = this.getActiveDeviceCase(lang);
          const partSpec = deviceCase.parts[seq.partId];
          if (partSpec) {
            const isFaulty = this.checkIsPartCurrentlyFaulty(seq.partId);
            const readingSet =
              isFaulty && partSpec.readings.faulty
                ? partSpec.readings.faulty
                : partSpec.readings.healthy;
            const reading = readingSet[this.multimeterMode];
            repairAudio.playMultimeterProbe({
              mode: this.multimeterMode,
              reading,
              part: partSpec,
            });
            this.callbacks.onMultimeterProbe({
              mode: this.multimeterMode,
              partName: partSpec.name,
              reading,
              timestamp: Date.now(),
            });
          }
        }

        this.toolRig.setScriptedDualProbes(_seqPosA, _seqPosB, true, redTouch);
        const modeName = ui.hud.multimeterModes[this.multimeterMode].label;
        this.emitActionProgress(
          seq,
          cabText.processProbeRed,
          cabText.processProbeRedDetail(modeName),
          p,
        );
      } else {
        // Phase 3: Lift both probes gracefully
        const sub = (p - 0.85) / 0.15;
        _seqPosA.set(blackPin.x, THREE.MathUtils.lerp(blackPin.y, blackLiftY, sub), blackPin.z);
        _seqPosB.set(redPin.x, THREE.MathUtils.lerp(redPin.y, redHoverY, sub), redPin.z);
        this.toolRig.setScriptedDualProbes(_seqPosA, _seqPosB, false, false);
        this.emitActionProgress(
          seq,
          cabText.processProbeHold,
          cabText.processProbeRedDetail(ui.hud.multimeterModes[this.multimeterMode].label),
          p,
        );
      }
    } else if (seq.kind === 'desolder_replace') {
      const pins = seq.coords.solderPins;
      const pinCount = Math.max(1, pins.length);

      if (p < 0.30) {
        // Phase 1: Heat & desolder old faulty component legs + lift faulty unit
        const sub = p / 0.30;
        const idx = Math.min(pinCount - 1, Math.floor(sub * pinCount));
        const pin = pins[idx];
        const liftY = Math.sin(((sub * pinCount) % 1) * Math.PI) * 0.04;
        _seqPosA.set(pin.x, pin.y + liftY, pin.z);
        this.toolRig.setScriptedSolder(_seqPosA, 0.25, 0.85);
        if (idx !== seq.stageFlags.lastPinIndex) {
          seq.stageFlags.lastPinIndex = idx;
          repairAudio.playSolderPinTick(idx);
        }
        if (seq.elapsed - (seq.stageFlags.lastSmokeTs ?? 0) > 0.14) {
          seq.stageFlags.lastSmokeTs = seq.elapsed;
          this.particles.emit(_seqPosA, 'smoke', 5);
        }
        this.emitActionProgress(seq, cabText.processDesolder, cabText.processDesolderDetail, p);
      } else if (p < 0.56) {
        // Phase 2: Fly replacement component from Staging Tray onto PCB mount!
        if (!seq.stageFlags.installTriggered) {
          seq.stageFlags.installTriggered = true;
          seq.stageFlags.lastPinIndex = -1;
          const flightDuration = seq.duration * 0.24;
          this.cabinet.startInstallFlight(seq.coords.installTarget, flightDuration, () => {
            if (partNode) {
              partNode.onVisualRepair?.('repaired');
              if (
                seq.partId === 'sm_battery' ||
                seq.partId === 's4g_battery' ||
                seq.partId === 'ios_battery' ||
                seq.partId === 'pb_battery'
              ) {
                partNode.onVisualRepair?.('clean');
              }
            }
          });
          repairAudio.playCoverSnap(this.deviceId, 'connector');
        }
        // Hold soldering iron cleanly above PCB while part seats
        _seqPosA.set(seq.coords.installTarget.x + 0.18, seq.coords.installTarget.y + 0.34, seq.coords.installTarget.z);
        this.toolRig.setScriptedSolder(_seqPosA, 0, 0.25);
        this.emitActionProgress(seq, cabText.processMountNew, cabText.processMountNewDetail, p);
      } else {
        // Phase 3: Solder each pin sequentially with molten-to-chrome beads + tin wire feed
        const sub = (p - 0.56) / 0.44;
        const scaled = sub * pinCount;
        const curIdx = Math.min(pinCount - 1, Math.floor(scaled));
        const pinPhase = Math.min(1, scaled - curIdx);
        const curPin = pins[curIdx];
        const hoverArch = curPin.y + (1 - Math.sin(Math.min(1, pinPhase * 1.15) * Math.PI)) * 0.08;
        _seqPosA.set(curPin.x, hoverArch, curPin.z);

        const wireFeed = Math.sin(pinPhase * Math.PI);
        const heat = Math.sin(pinPhase * Math.PI);
        this.toolRig.setScriptedSolder(_seqPosA, wireFeed, heat);

        if (curIdx !== seq.stageFlags.lastPinIndex) {
          seq.stageFlags.lastPinIndex = curIdx;
          repairAudio.playSolderPinTick(curIdx);
          this.particles.emit(curPin, 'smoke', 7);
        }

        // Update all solder beads up to curIdx (cooling smoothly after tip leaves)
        const seqMountKind = getPartMountKind(this.deviceId, seq.partId);
        for (let k = 0; k <= curIdx; k++) {
          const beadHeat = k === curIdx ? Math.max(0.25, 1 - pinPhase * 0.65) : 0;
          const beadScale = k === curIdx ? Math.min(1, 0.35 + pinPhase * 0.85) : 1.0;
          this.toolRig.placeSolderBead(k, pins[k], beadHeat, beadScale, seqMountKind);
        }

        this.emitActionProgress(
          seq,
          cabText.processSolderPin(curIdx + 1, pinCount),
          cabText.processSolderPinDetail,
          p,
        );
      }
    } else if (seq.kind === 'reflow_solder') {
      const pins = seq.coords.solderPins;
      const pinCount = Math.max(1, pins.length);
      const scaled = p * pinCount;
      const curIdx = Math.min(pinCount - 1, Math.floor(scaled));
      const pinPhase = Math.min(1, scaled - curIdx);
      const curPin = pins[curIdx];
      _seqPosA.set(curPin.x, curPin.y + (1 - Math.sin(pinPhase * Math.PI)) * 0.06, curPin.z);

      this.toolRig.setScriptedSolder(_seqPosA, Math.sin(pinPhase * Math.PI), Math.sin(pinPhase * Math.PI));
      if (curIdx !== seq.stageFlags.lastPinIndex) {
        seq.stageFlags.lastPinIndex = curIdx;
        repairAudio.playSolderPinTick(curIdx);
        this.particles.emit(curPin, 'smoke', 6);
      }
      const seqMountKind = getPartMountKind(this.deviceId, seq.partId);
      for (let k = 0; k <= curIdx; k++) {
        const beadHeat = k === curIdx ? Math.max(0.25, 1 - pinPhase * 0.65) : 0;
        const beadScale = k === curIdx ? Math.min(1, 0.4 + pinPhase * 0.75) : 1.0;
        this.toolRig.placeSolderBead(k, pins[k], beadHeat, beadScale, seqMountKind);
      }
      this.emitActionProgress(
        seq,
        cabText.processReflowPin(curIdx + 1, pinCount),
        cabText.processSolderPinDetail,
        p,
      );
    } else if (seq.kind === 'clean_thermal') {
      const pts = seq.coords.cleanPoints;
      const idx = Math.min(pts.length - 1, Math.floor(p * pts.length));
      const nextIdx = Math.min(pts.length - 1, idx + 1);
      const localT = p * pts.length - idx;
      _seqPosA.lerpVectors(pts[idx], pts[nextIdx], localT);
      const sweep = Math.sin(p * Math.PI * 10);
      this.toolRig.setScriptedTool(_seqPosA, { brushSweep: sweep });
      if (seq.elapsed - (seq.stageFlags.lastBrushTs ?? -1) > 0.36) {
        seq.stageFlags.lastBrushTs = seq.elapsed;
        const partSpec = this.getActiveDeviceCase(lang).parts[seq.partId];
        repairAudio.playBrushClean(partSpec?.category);
      }
      if (p > 0.65 && partNode && !seq.stageFlags.pasteApplied) {
        seq.stageFlags.pasteApplied = true;
        partNode.onVisualRepair?.('clean');
      }
      this.emitActionProgress(seq, cabText.processCleanIpa, cabText.processCleanIpaDetail, p);
    } else if (seq.kind === 'apply_thermal') {
      const target = seq.coords.installTarget;
      const drop = p < 0.2 ? p / 0.2 : p > 0.85 ? (1 - p) / 0.15 : 1;
      const plunger = p < 0.2 ? 0 : Math.min(1, (p - 0.2) / 0.6);
      _seqPosA.set(target.x, target.y + (1 - drop) * 0.24, target.z);
      this.toolRig.setScriptedTool(_seqPosA, { plunger });
      if (p > 0.35 && !seq.stageFlags.pasteApplied) {
        seq.stageFlags.pasteApplied = true;
        repairAudio.playThermalPasteApply();
        partNode?.onVisualRepair?.('repaired');
      }
      this.emitActionProgress(
        seq,
        cabText.processPasteSyringe,
        cabText.processPasteSyringeDetail,
        p,
      );
    } else if (seq.kind === 'unscrew' || seq.kind === 'fasten_screws') {
      const screws = seq.screwPositions;
      const total = Math.max(1, screws.length);
      const scaled = p * total;
      const curIdx = Math.min(total - 1, Math.floor(scaled));
      const sPhase = Math.min(1, scaled - curIdx);
      const pos = screws[curIdx];
      const plunge = Math.sin(sPhase * Math.PI);
      _seqPosA.set(pos.x, pos.y + (1 - plunge) * 0.16, pos.z);
      const isLoosen = seq.kind === 'unscrew';
      const spin = (isLoosen ? -1 : 1) * sPhase * Math.PI * 6;
      this.toolRig.setScriptedTool(_seqPosA, { spinAngle: spin });
      if (curIdx !== seq.stageFlags.lastScrewIndex) {
        seq.stageFlags.lastScrewIndex = curIdx;
        repairAudio.playScrewTurn(isLoosen ? 'loosen' : 'tighten', this.deviceId);
      }
      this.emitActionProgress(
        seq,
        cabText.processScrew(curIdx + 1, total, isLoosen),
        seq.partName,
        p,
      );
    } else if (seq.kind === 'safety_discharge') {
      const target = seq.coords.redPin;
      const touch = Math.sin(p * Math.PI);
      _seqPosA.set(target.x, target.y + (1 - Math.min(1, touch * 1.4)) * 0.16, target.z);
      this.toolRig.setScriptedTool(_seqPosA, { arcGlow: touch });
      if (seq.elapsed - (seq.stageFlags.lastSparkTs ?? -1) > 0.18 && p > 0.15 && p < 0.85) {
        seq.stageFlags.lastSparkTs = seq.elapsed;
        this.particles.emit(target, 'spark', 5);
      }
      this.emitActionProgress(seq, cabText.processDischarge, cabText.processDischargeDetail, p);
    } else if (seq.kind === 'spudger_toggle') {
      const target = seq.coords.installTarget;
      const prySwing = Math.sin(p * Math.PI);
      _seqPosA.set(target.x, target.y + (1 - prySwing) * 0.12, target.z);
      this.toolRig.setScriptedTool(_seqPosA, { tiltZ: -prySwing * 0.36 });
      this.emitActionProgress(seq, cabText.processSpudger, cabText.processSpudgerDetail, p);
    } else if (seq.kind === 'open_phone_cover') {
      const hw = 0.81;
      const hd = 1.55;
      const surfaceY = this.deviceId === 'smartphone_ios' ? 0.27 : 0.28;
      if (p < 0.32) {
        const sub = p / 0.32;
        const ang = sub * Math.PI * 2;
        _seqPosA.set(Math.cos(ang) * hw * 0.92, surfaceY + 0.08, Math.sin(ang) * hd * 0.92);
        this.toolRig.setTool('hot_air');
        this.toolRig.setInteractiveHotAirHold(_seqPosA, 0.25 + sub * 0.3, 0.38, true);
        if (seq.elapsed - (seq.stageFlags.lastSmokeTs ?? -1) > 0.14) {
          seq.stageFlags.lastSmokeTs = seq.elapsed;
          this.particles.emit(_seqPosA, 'hotair', 2, 0.55);
        }
        this.emitActionProgress(seq, cabText.processHeatCover, cabText.processHeatCoverDetail, p);
      } else if (p < 0.78) {
        if (!seq.stageFlags.heated) {
          seq.stageFlags.heated = true;
          this.toolRig.setInteractiveHotAirHold(null, 0, 0, false);
          this.toolRig.setTool('inspect');
          this.toolRig.beginScriptedMode();
        }
        const sub = (p - 0.32) / 0.46;
        const corner = Math.min(3, Math.floor(sub * 4));
        const segT = sub * 4 - corner;
        if (corner === 0) _seqPosA.set(THREE.MathUtils.lerp(-hw, hw, segT), surfaceY, -hd);
        else if (corner === 1) _seqPosA.set(hw, surfaceY, THREE.MathUtils.lerp(-hd, hd, segT));
        else if (corner === 2) _seqPosA.set(THREE.MathUtils.lerp(hw, -hw, segT), surfaceY, hd);
        else _seqPosA.set(-hw, surfaceY, THREE.MathUtils.lerp(hd, -hd, segT));

        if (corner !== seq.stageFlags.lastCornerIdx) {
          seq.stageFlags.lastCornerIdx = corner;
          repairAudio.playCoverSnap(this.deviceId, 'cover');
        }
        this.toolRig.setScriptedTool(_seqPosA, { tiltZ: -0.32 - Math.sin(segT * Math.PI) * 0.14 });
        this.emitActionProgress(seq, cabText.processPryCover, cabText.processPryCoverDetail, p);
      } else {
        if (!seq.stageFlags.coverLifted) {
          seq.stageFlags.coverLifted = true;
          if (partNode) partNode.targetRemoved = 1;
          repairAudio.playCoverSnap(this.deviceId, 'cover');
        }
        const sub = (p - 0.78) / 0.22;
        _seqPosA.set(0, surfaceY + sub * 0.28, 0);
        this.toolRig.setScriptedTool(_seqPosA, { tiltZ: -0.18 });
        this.emitActionProgress(seq, cabText.processLiftCover, seq.partName, p);
      }
    } else if (seq.kind === 'apply_glue') {
      const hw = 0.81;
      const hd = 1.55;
      const surfaceY = this.deviceId === 'smartphone_ios' ? 0.24 : 0.23;
      const segIdx = Math.min(3, Math.floor(p * 4));
      const segT = p * 4 - segIdx;
      if (segIdx === 0) _seqPosA.set(THREE.MathUtils.lerp(-hw, hw, segT), surfaceY, -hd);
      else if (segIdx === 1) _seqPosA.set(hw, surfaceY, THREE.MathUtils.lerp(-hd, hd, segT));
      else if (segIdx === 2) _seqPosA.set(THREE.MathUtils.lerp(hw, -hw, segT), surfaceY, hd);
      else _seqPosA.set(-hw, surfaceY, THREE.MathUtils.lerp(hd, -hd, segT));

      this.toolRig.setThermalSubMode('glue');
      this.toolRig.setScriptedTool(_seqPosA, { plunger: p });
      this.assembly?.setGlueProgress?.(p, 0.92);

      if (seq.elapsed - (seq.stageFlags.lastGlueParticleTs ?? -1) > 0.12) {
        seq.stageFlags.lastGlueParticleTs = seq.elapsed;
        this.particles.emit(_seqPosA, 'smoke', 1);
      }
      if (segIdx !== seq.stageFlags.lastCornerIdx) {
        seq.stageFlags.lastCornerIdx = segIdx;
        repairAudio.playScrubTick();
      }
      this.emitActionProgress(seq, cabText.processApplyGlue, cabText.processApplyGlueDetail, p);
    } else if (seq.kind === 'close_phone_cover') {
      const hw = 0.72;
      const hd = 1.38;
      const surfaceY = 0.29;
      if (p < 0.42) {
        if (!seq.stageFlags.coverLifted) {
          seq.stageFlags.coverLifted = true;
          if (partNode) partNode.targetRemoved = 0;
          partNode?.onVisualRepair?.('repaired');
        }
        const sub = p / 0.42;
        _seqPosA.set(0, surfaceY + (1 - sub) * 0.26, 0);
        this.toolRig.setScriptedTool(_seqPosA, { tiltZ: -0.15 });
      } else {
        const sub = (p - 0.42) / 0.58;
        const corner = Math.min(3, Math.floor(sub * 4));
        const cx = corner === 0 || corner === 3 ? -hw : hw;
        const cz = corner < 2 ? -hd : hd;
        const press = Math.sin((sub * 4 - corner) * Math.PI);
        _seqPosA.set(cx, surfaceY - press * 0.03, cz);
        this.toolRig.setScriptedTool(_seqPosA, { tiltZ: -0.28 });
        this.assembly?.setGlueProgress?.(1, THREE.MathUtils.lerp(0.85, 0.16, sub));
        if (corner !== seq.stageFlags.lastCornerIdx) {
          seq.stageFlags.lastCornerIdx = corner;
          repairAudio.playCoverSnap(this.deviceId, 'cover');
        }
      }
      this.emitActionProgress(seq, cabText.processPressCover, cabText.processPressCoverDetail, p);
    } else if (seq.kind === 'pull_excess_trace') {
      const pad = seq.coords.solderPins[0] ?? seq.coords.installTarget;
      const lift = Math.max(0, (p - 0.25) / 0.75);
      const drop = p < 0.25 ? p / 0.25 : 1;
      _seqPosA.set(
        pad.x + lift * 0.08,
        pad.y + (1 - drop) * 0.14 + lift * 0.26,
        pad.z - lift * 0.05,
      );
      this.toolRig.setScriptedTool(_seqPosA, { tiltZ: -0.26 - lift * 0.18 });
      if (p > 0.65 && !seq.stageFlags.coverLifted) {
        seq.stageFlags.coverLifted = true;
        this.brokenTraceStage = 1;
        this.assembly?.setBrokenTraceState?.({ stage: 1 });
        repairAudio.playCoverSnap(this.deviceId, 'connector');
      }
      this.emitActionProgress(seq, cabText.processPullTrace, cabText.processPullTraceDetail, p);
    } else if (seq.kind === 'apply_epoxy') {
      const padA = seq.coords.solderPins[0] ?? seq.coords.installTarget;
      const padB = seq.coords.solderPins[1] ?? seq.coords.installTarget;
      const sweep = p < 0.2 ? 0 : Math.min(1, (p - 0.2) / 0.65);
      _seqPosA.lerpVectors(padA, padB, sweep);
      const drop = p < 0.2 ? p / 0.2 : p > 0.85 ? (1 - p) / 0.15 : 1;
      _seqPosA.y += (1 - drop) * 0.2 + 0.015;
      this.toolRig.setThermalSubMode('epoxy');
      this.toolRig.setScriptedTool(_seqPosA, { plunger: p });
      this.assembly?.setBrokenTraceState?.({
        stage: 4,
        scrapeProgress: 1,
        gauge: this.selectedJumperGauge,
        epoxyProgress: sweep,
      });
      if (seq.elapsed - (seq.stageFlags.lastGlueParticleTs ?? -1) > 0.15) {
        seq.stageFlags.lastGlueParticleTs = seq.elapsed;
        this.particles.emit(_seqPosA, 'smoke', 1);
      }
      this.emitActionProgress(seq, cabText.processApplyEpoxy, cabText.processApplyEpoxyDetail, p);
    }

    if (p >= 1) {
      const finish = seq.onComplete;
      this.activeSequence = null;
      this.toolRig.endScriptedMode();
      this.syncToolRigSubMode();
      this.callbacks.onActionProgress?.(null);
      finish();
    }
  }

  private renderScene(): void {
    if (
      this.composer &&
      !this.isSoftwareGl &&
      this.settings.graphicsQuality === 'ultra' &&
      !this.thermalActive
    ) {
      this.composer.render();
      return;
    }
    this.renderer.render(this.scene, this.camera);
  }

  private startLoop(): void {
    const now = performance.now();
    this.lastLoopTs = now;
    this.lastRenderTs = now;
    this.fpsWindowStart = now;

    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        this.timeoutId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (this.disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.timeoutId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          this.timeoutId = window.setTimeout(cb, 80);
        }
      };
      this.timeoutId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;

      const ts = performance.now();
      const fpsLimit = this.settings.fpsLimit;
      const minIntervalMs =
        fpsLimit === 30 ? 31 : fpsLimit === 120 ? 7.5 : 0;

      if (!this.isSoftwareGl && minIntervalMs > 0 && ts - this.lastRenderTs < minIntervalMs) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      const delta = Math.min(0.08, Math.max(0.001, (ts - this.lastLoopTs) / 1000));
      this.lastLoopTs = ts;
      this.lastRenderTs = ts;

      this.controls.update();
      this.updateAnimations(delta, ts / 1000);
      this.renderScene();
      if (!this.hasEmittedReady) {
        this.hasEmittedReady = true;
        this.callbacks.onReady?.();
      }

      // Update live FPS counter every 400ms
      this.fpsFrameCount++;
      const winElapsed = ts - this.fpsWindowStart;
      if (winElapsed >= 400) {
        const fps = Math.round((this.fpsFrameCount * 1000) / winElapsed);
        const frameMs = Math.round((winElapsed / this.fpsFrameCount) * 10) / 10;

        this.callbacks.onTelemetry({
          fps,
          frameMs,
          isSoftwareGl: this.isSoftwareGl,
          gpuName: this.gpuName,
        });
        this.fpsFrameCount = 0;
        this.fpsWindowStart = ts;
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.rafId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.clearJournalTimers();
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.timeoutId);
    window.clearTimeout(this.delayedResizeTimer);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onDelayedResize);
    document.removeEventListener('fullscreenchange', this.onDelayedResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    repairAudio.stopAllLoops();
    this.setThermalViewActive(false);
    this.disposeThermalMaterials();
    this.analysisFocusPoint = null;
    if (this.analysisMarkerGroup) {
      this.analysisMarkerGroup.removeFromParent();
      this.analysisMarkerOuter.geometry.dispose();
      (this.analysisMarkerOuter.material as THREE.Material).dispose();
      this.analysisMarkerInner.geometry.dispose();
      (this.analysisMarkerInner.material as THREE.Material).dispose();
    }
    this.assembly?.dispose();
    this.particles.dispose();
    this.cabinet.dispose();
    this.toolRack.dispose();
    this.toolRig.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.envRenderTarget?.dispose();
    this.controls.dispose();

    this.deskGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          m.dispose();
        });
      }
    });

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
