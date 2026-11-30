import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPreset,
  DeviceId,
  DevicePowerState,
  DIFFICULTY_PROFILES,
  JournalMilestoneKind,
  MultimeterMode,
  MultimeterProbeState,
  PartSpec,
  PerformanceTelemetry,
  RepairDifficulty,
  RepairHint,
  RepairJournalMilestoneEvent,
  RepairSettings,
  RepairStep,
  SparePartId,
  StepActionKind,
  ThermalPalette,
  ThermalProbeState,
  ToolId,
} from '../types/repair';
import { DEVICE_CASES, TOOL_INFO } from '../data/devices';
import { buildDeviceModel, BuiltDeviceAssembly } from './deviceModels';
import { createESDMatTexture } from './textures';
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
  onContextLost: (lost: boolean) => void;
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
  private hemiLight!: THREE.HemisphereLight;
  private deskGroup!: THREE.Group;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private particles!: RepairParticleSystem;
  private toolRig!: WorkbenchToolRig;

  private isSoftwareGl = false;
  private gpuName = 'WebGL2 GPU';
  private settings: RepairSettings;
  private difficulty: RepairDifficulty = 'normal';

  private deviceId: DeviceId = 'smartphone';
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

  // Thermal Camera state
  private thermalPalette: ThermalPalette = 'ironbow';
  private thermalActive = false;
  private originalMeshMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private thermalPartMaterials = new Map<string, THREE.ShaderMaterial>();
  private thermalBaseMaterial: THREE.ShaderMaterial | null = null;
  private currentThermalSnapshot: ComputedThermalSnapshot | null = null;

  private hoveredPartId: string | null = null;
  private selectedPartId: string | null = null;
  private hintPulsePartId: string | null = null;
  private hintPulseUntilTs = 0;

  // Journal screenshot capture & session token
  private screenshotCanvas: HTMLCanvasElement | null = null;
  private journalSessionToken = 0;
  private journalTimers: number[] = [];

  // Camera transition state
  private camTransitionActive = false;

  // Loop & FPS pacing
  private rafId = 0;
  private timeoutId = 0;
  private disposed = false;
  private lastLoopTs = 0;
  private lastRenderTs = 0;
  private fpsWindowStart = 0;
  private fpsFrameCount = 0;
  private lastHoverRaycastTs = 0;

  // Pointer drag tracking
  private pointerDownX = 0;
  private pointerDownY = 0;

  constructor(
    container: HTMLElement,
    initialDevice: DeviceId,
    initialSettings: RepairSettings,
    initialDifficulty: RepairDifficulty,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.deviceId = initialDevice;
    this.settings = { ...initialSettings };
    this.difficulty = initialDifficulty;
    this.maxMistakes = DIFFICULTY_PROFILES[initialDifficulty].maxMistakes;
    this.callbacks = callbacks;

    this.detectSoftwareGl();
    this.initScene();
    this.loadDevice(initialDevice, initialDifficulty);
    this.applySettings(this.settings);
    this.bindEvents();
    this.startLoop();
  }

  private detectSoftwareGl(): void {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) {
        this.isSoftwareGl = true;
        this.gpuName = 'Software WebGL';
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || 'WebGL2');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      this.gpuName = gpu;
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      this.isSoftwareGl = true;
      this.gpuName = 'Software Fallback';
    }
  }

  private initScene(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d131f);
    this.scene.fog = new THREE.FogExp2(0x0d131f, 0.042);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    this.camera.position.set(0, 4.1, 4.3);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 1.8;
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

    // 3-Point Warm/Cool Workbench Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xc7dcff, 0x1e293b, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 1.95);
    this.keyLight.position.set(3.2, 6.2, 3.6);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 18;
    const d = 4.2;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.72);
    this.rimLight.position.set(-4.0, 3.4, -3.8);
    this.scene.add(this.rimLight);

    // Workbench Desk + Silicone ESD Anti-Static Mat
    this.deskGroup = new THREE.Group();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const deskMesh = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.3, 12),
      new THREE.MeshStandardMaterial({ color: 0x171d26, roughness: 0.82, metalness: 0.08 }),
    );
    deskMesh.position.y = -0.175;
    deskMesh.receiveShadow = true;
    this.deskGroup.add(deskMesh);

    const esdTex = createESDMatTexture(maxAniso);
    const matMesh = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.025, 5.2),
      new THREE.MeshStandardMaterial({
        map: esdTex,
        roughness: 0.88,
        metalness: 0.04,
      }),
    );
    matMesh.position.y = -0.0125;
    matMesh.receiveShadow = true;
    this.deskGroup.add(matMesh);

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
    contactShadow.position.y = 0.003;
    this.deskGroup.add(contactShadow);

    this.scene.add(this.deskGroup);

    this.particles = new RepairParticleSystem();
    this.scene.add(this.particles.points);

    this.toolRig = new WorkbenchToolRig();
    this.scene.add(this.toolRig.root);
    this.scene.add(this.toolRig.getReticleObject());

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public loadDevice(deviceId: DeviceId, nextDifficulty?: RepairDifficulty): void {
    this.setThermalViewActive(false);
    this.disposeThermalMaterials();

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
    this.currentStepIndex = 0;
    this.esdProtected = false;
    this.batteryDisconnected = false;
    this.hvDischarged = false;
    this.cleanedParts.clear();
    this.repairedParts.clear();
    this.poweredOn = false;
    this.safetyMistakes = 0;
    this.mistakeCount = 0;
    this.repairFailed = false;
    this.completedSubTargets.clear();
    this.paidConsumableSteps.clear();
    this.hoveredPartId = null;
    this.selectedPartId = null;
    this.hintPulsePartId = null;
    this.hintPulseUntilTs = 0;
    this.explodedTarget = 0;
    this.explodedCurrent = 0;
    this.currentTool = 'inspect';
    this.toolRig.setTool('inspect');
    this.syncToolRigSubMode();
    this.toolRig.setHoverPoint(null);
    repairAudio.setActiveToolLoop('inspect');
    repairAudio.setToolHoverActive(false, null);
    repairAudio.setPoweredFanActive(false, deviceId);

    this.clearJournalTimers();
    this.journalSessionToken++;
    const deviceCase = DEVICE_CASES[deviceId];

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.assembly = buildDeviceModel(deviceId, maxAniso, this.isSoftwareGl);
    this.scene.add(this.assembly.root);
    this.refreshThermalSnapshot();

    this.setCameraPreset('overview');
    this.callbacks.onPartSelected(null);
    this.callbacks.onPartHover(null);
    this.callbacks.onMistake(0, '');
    this.callbacks.onStepCompleted(0);
    this.emitPowerState();

    this.scheduleJournalMilestone(
      'session_start',
      0,
      'Pemeriksaan Awal Perangkat',
      deviceCase.realLifeSymptom,
      'Inspeksi',
      160,
    );
  }

  public applySettings(next: RepairSettings): void {
    this.settings = { ...next };
    repairAudio.setEnabled(next.soundEnabled);
    this.particles.setEnabled(next.particlesEnabled && next.graphicsQuality !== 'low');

    // Pixel ratio scaling (keeps software WebGL fast while letting GPU users tune crispness)
    const dprBase = this.isSoftwareGl ? 1.0 : Math.min(window.devicePixelRatio || 1, 2);
    const qualityCap =
      next.graphicsQuality === 'low' ? 0.85 : next.graphicsQuality === 'medium' ? 1.25 : 2.0;
    const effectiveRatio = Math.max(0.65, Math.min(qualityCap, dprBase * next.renderScale));
    this.renderer.setPixelRatio(effectiveRatio);

    // Shadow configuration
    const allowShadows = !this.isSoftwareGl && next.shadowsEnabled && next.graphicsQuality !== 'low';
    this.renderer.shadowMap.enabled = allowShadows;
    this.keyLight.castShadow = allowShadows;

    const targetMapSize = next.graphicsQuality === 'high' ? 2048 : 1024;
    if (this.keyLight.shadow.mapSize.width !== targetMapSize) {
      this.keyLight.shadow.mapSize.set(targetMapSize, targetMapSize);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }

    // Studio reflection intensity per graphics tier
    this.scene.environmentIntensity =
      next.graphicsQuality === 'low' ? 0.55 : next.graphicsQuality === 'medium' ? 0.85 : 1.0;

    if (this.assembly) {
      this.assembly.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = allowShadows;
        }
      });
    }
  }

  public setTool(tool: ToolId): void {
    const changed = this.currentTool !== tool;
    this.currentTool = tool;
    this.toolRig.setTool(tool);
    this.syncToolRigSubMode();
    this.setThermalViewActive(tool === 'thermal_cam');
    repairAudio.unlock();
    if (changed) {
      repairAudio.playToolSelect(tool);
    }
    repairAudio.setActiveToolLoop(tool);
  }

  private syncToolRigSubMode(): void {
    const step = DEVICE_CASES[this.deviceId]?.steps[this.currentStepIndex];
    this.toolRig.setThermalSubMode(step?.actionKind === 'apply_thermal' ? 'paste' : 'clean');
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
    this.explodedTarget = THREE.MathUtils.clamp(amount, 0, 1);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.camTransitionActive = true;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const isShortLandscape = height < 520 || width / Math.max(1, height) > 1.85;
    const distScale = isShortLandscape ? 1.18 : 1.0;

    _camGoalTarget.set(0, isShortLandscape ? 0.14 : 0.22, 0);
    if (preset === 'overview') {
      _camGoalPos.set(0, 3.85 * distScale, 4.15 * distScale);
    } else if (preset === 'top') {
      _camGoalPos.set(0, 5.1 * distScale, 0.45);
    } else if (preset === 'macro') {
      _camGoalPos.set(0.65, 2.05 * distScale, 1.95 * distScale);
    } else {
      _camGoalPos.set(-3.2 * distScale, 2.8 * distScale, 3.1 * distScale);
    }
  }

  public getSafetyMistakes(): number {
    return this.safetyMistakes;
  }

  public requestHint(level: 'subtle' | 'detailed' = 'subtle'): RepairHint {
    repairAudio.unlock();
    repairAudio.playHintChime();

    const deviceCase = DEVICE_CASES[this.deviceId];
    const step = deviceCase.steps[this.currentStepIndex];

    if (this.repairFailed) {
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: 'Perbaikan Terhenti',
        level,
        suggestion:
          'Komponen mengalami litar pintas. Mulai ulang servis pada perangkat ini dan prioritaskan langkah K3 sejak awal.',
        timestamp: Date.now(),
      };
    }

    if (!step) {
      this.hintPulsePartId = null;
      this.hintPulseUntilTs = 0;
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: 'Perbaikan Selesai',
        level,
        suggestion:
          'Seluruh rangkaian perbaikan untuk perangkat ini sudah tuntas. Anda bebas memeriksa komponen atau mencoba perangkat lain.',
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

    const requiredToolMeta = TOOL_INFO.find((t) => t.id === step.requiredTool);
    const toolLabel = requiredToolMeta
      ? `${requiredToolMeta.shortName} (${requiredToolMeta.key})`
      : step.requiredTool;
    const modeLabels: Record<MultimeterMode, string> = {
      dc_volts: 'DC Volts (V⎓)',
      resistance: 'Resistance (Ω)',
      continuity: 'Continuity / Buzzer (🔊)',
      capacitance: 'Capacitance (µF)',
    };

    const layerNote =
      nextPart && !nextPart.isScrew && !nextPart.isCover && this.explodedCurrent < 0.12
        ? 'Geser slider "Lapisan 3D" jika komponen tertutup lapisan atas.'
        : undefined;

    // 1. Power test step
    if (step.actionKind === 'power_test') {
      return {
        stepIndex: this.currentStepIndex,
        stepTitle: step.title,
        level,
        suggestion:
          level === 'subtle'
            ? 'Semua perbaikan internal dan penutupan casing sudah beres — saatnya memverifikasi suplai daya dan fungsi sistem dari dock bawah.'
            : 'Tekan tombol hijau "Uji Nyala" di pojok kanan bawah dock untuk menjalankan verifikasi akhir.',
        detailNote: step.realLifeTip,
        focusCategory: nextPart?.category,
        suggestedTool: step.requiredTool,
        targetPartId: null,
        timestamp: Date.now(),
      };
    }

    // 2. Hard-mode safety prerequisites check
    if (
      this.difficulty === 'hard' &&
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
            ? 'Sebelum menyentuh komponen dalam di mode Sulit, pastikan seluruh sekrup dan penutup casing luar sudah dibuka lebih dulu.'
            : `Buka pengunci casing dan angkat penutup menggunakan ${toolLabel}.`,
        focusCategory: 'Casing & Sekrup',
        suggestedTool: step.requiredTool,
        targetPartId: nextTargetId,
        timestamp: Date.now(),
      };
    }

    if (
      this.difficulty === 'hard' &&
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
        suggestion:
          level === 'subtle'
            ? 'Di mode Sulit, jangan sentuh PCB/IC sebelum tubuh terlindungi dari muatan elektrostatik.'
            : 'Aktifkan gelang ESD terlebih dahulu memakai Safety K3 (3) pada bodi/casing sebelum menyentuh PCB.',
        focusCategory: 'Keselamatan & Daya',
        suggestedTool: 'safety',
        targetPartId: nextTargetId,
        timestamp: Date.now(),
      };
    }

    // 3. Wrong tool currently selected
    if (this.currentTool !== step.requiredTool) {
      const actionRationales: Record<string, string> = {
        safety_esd:
          'Langkah logis pertama adalah mengamankan PCB sensitif dari listrik statis sebelum pembongkaran dimulai.',
        safety_discharge:
          'Masih ada muatan tegangan sisa di kapasitor daya — amankan dulu sebelum menyentuh atau mengukur komponen lain.',
        disconnect_battery:
          'Prioritas utama setelah casing terbuka adalah memutus jalur daya baterai agar motherboard tidak mengalami korsleting.',
        unscrew:
          'Lepaskan pengunci mekanis casing secara berurutan agar penutup tidak tertekuk saat diangkat.',
        remove_cover:
          'Angkat lapisan penutup atau rakitan pelindung yang menghalangi akses ke bagian dalam perangkat.',
        measure_multimeter:
          'Sebelum mengganti komponen, verifikasi terlebih dahulu kondisi elektriknya memakai alat ukur.',
        clean_thermal:
          'Area target tampak teroksidasi atau tertutup kerak/debu lama — bersihkan dulu dengan cairan pembersih elektronik.',
        apply_thermal:
          'Permukaan die prosesor sudah bersih; oleskan pasta termal baru sebelum memasang kembali pendingin.',
        desolder_replace:
          'Hasil diagnosa menunjukkan komponen rusak secara permanen dan perlu dilepas serta diganti dengan solder.',
        reflow_solder:
          'Sambungan timah pada kaki komponen kritis mengalami retak halus — panaskan ulang dengan flux agar solid.',
        reconnect_battery:
          'Semua perbaikan board selesai — sambungkan kembali konektor daya baterai dengan spudger sebelum menutup casing.',
        reinstall_cover:
          'Pekerjaan internal telah selesai — posisikan kembali pelindung fisik atau rakitan pendingin ke dudukan chassis.',
        fasten_screws:
          'Penutup casing sudah duduk pas — kencangkan seluruh sekrup pengunci secara merata sebelum uji daya.',
      };

      const subtleLine =
        actionRationales[step.actionKind] ??
        'Pertimbangkan untuk mengganti ke alat yang sesuai untuk langkah ini.';
      const categoryClue = nextPart
        ? ` Fokus di area ${nextPart.category}.`
        : '';

      return {
        stepIndex: this.currentStepIndex,
        stepTitle: step.title,
        level,
        suggestion:
          level === 'subtle'
            ? `${subtleLine}${categoryClue}`
            : `Pilih alat ${toolLabel}${
                step.requiredMultimeterMode
                  ? ` pada mode ${modeLabels[step.requiredMultimeterMode]}`
                  : ''
              }, lalu klik ${nextPart?.name ?? 'komponen target'}.`,
        detailNote:
          level === 'detailed'
            ? step.realLifeTip
            : layerNote ?? 'Perhatikan komponen yang berdenyut halus pada model 3D.',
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
      const modeReasons: Record<MultimeterMode, string> = {
        dc_volts: 'mengukur ada tidaknya tegangan suplai DC (Volt)',
        resistance: 'membaca nilai hambatan kumparan atau jalur resistor (Ohm)',
        continuity: 'memastikan jalur atau sekring tersambung utuh atau putus (Buzzer)',
        capacitance: 'menilai apakah kapasitas riil elco masih sesuai rating (µF)',
      };

      return {
        stepIndex: this.currentStepIndex,
        stepTitle: step.title,
        level,
        suggestion:
          level === 'subtle'
            ? `Multimeter sudah di tangan, tetapi selektor dial belum cocok untuk ${modeReasons[step.requiredMultimeterMode]}.`
            : `Putar selektor Multimeter ke mode ${modeLabels[step.requiredMultimeterMode]}, lalu ukur ${nextPart?.name ?? 'komponen target'}.`,
        detailNote: level === 'detailed' ? step.realLifeTip : layerNote,
        focusCategory: nextPart?.category,
        suggestedTool: 'multimeter',
        suggestedMultimeterMode: step.requiredMultimeterMode,
        targetPartId: nextTargetId,
        timestamp: Date.now(),
      };
    }

    // 5. Right tool (& multimeter mode) is already active — guide toward the next remaining component
    const remainingCount = remainingTargets.length;
    const multiNote =
      remainingCount > 1
        ? ` Masih ada ${remainingCount} bagian untuk diperiksa di langkah ini.`
        : '';
    const symptomClue = nextPart?.faultSymptom
      ? ` Ciri khasnya: ${nextPart.faultSymptom}`
      : nextPart?.functionDesc
        ? ` Perannya: ${nextPart.functionDesc}`
        : '';

    return {
      stepIndex: this.currentStepIndex,
      stepTitle: step.title,
      level,
      suggestion:
        level === 'subtle'
          ? `Alat sudah tepat! Periksa bagian kategori ${nextPart?.category ?? 'target'} yang kini berdenyut halus di papan 3D.${multiNote}`
          : `Klik "${nextPart?.name ?? 'komponen target'}" menggunakan ${toolLabel}.${symptomClue}`,
      detailNote:
        level === 'detailed'
          ? step.realLifeTip
          : layerNote ?? (nextPart?.faultSymptom ? `Gejala visual: ${nextPart.faultSymptom}` : undefined),
      focusCategory: nextPart?.category,
      suggestedTool: step.requiredTool,
      suggestedMultimeterMode: step.requiredMultimeterMode,
      targetPartId: nextTargetId,
      timestamp: Date.now(),
    };
  }

  public runPowerTest(): void {
    if (this.repairFailed) return;
    const deviceCase = DEVICE_CASES[this.deviceId];
    const currentStep = deviceCase.steps[this.currentStepIndex];

    if (!currentStep || currentStep.actionKind !== 'power_test') {
      this.registerMistake(
        null,
        'Uji Nyala terlalu cepat sebelum perbaikan selesai — risiko litar pintas!',
      );
      return;
    }

    if (!this.assembly) return;

    this.poweredOn = true;
    this.assembly.powerLedMaterials.forEach((m) => {
      m.emissiveIntensity = 2.4;
    });
    this.assembly.parts.forEach((p) => {
      p.onVisualRepair?.('powered');
    });

    repairAudio.playPowerOnChime();
    repairAudio.setPoweredFanActive(true, this.deviceId);
    const completedStepIndex = this.currentStepIndex;
    this.currentStepIndex++;
    this.refreshThermalSnapshot();
    this.emitPowerState();
    this.callbacks.onStepCompleted(this.currentStepIndex);
    this.callbacks.onPowerTestComplete();

    this.scheduleJournalMilestone(
      'power_test_pass',
      completedStepIndex,
      currentStep.title,
      deviceCase.powerTestResult.summary,
      'Uji Nyala',
      260,
    );
  }

  public captureThumbnail(): string | null {
    if (this.disposed || !this.renderer || !this.scene || !this.camera) return null;
    try {
      this.renderer.render(this.scene, this.camera);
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
    const deviceCase = DEVICE_CASES[this.deviceId];
    const step = deviceCase.steps[this.currentStepIndex];
    const toolMeta = TOOL_INFO.find((t) => t.id === this.currentTool);
    const selected = this.selectedPartId ? deviceCase.parts[this.selectedPartId] : null;
    const stepTitle = step ? `Snapshot · ${step.title}` : 'Snapshot · Inspeksi Akhir';
    const summary = selected
      ? `Dokumentasi visual komponen ${selected.name}.`
      : `Foto meja servis 3D pada langkah ${Math.min(this.currentStepIndex + 1, deviceCase.steps.length)}/${deviceCase.steps.length}.`;

    this.scheduleJournalMilestone(
      'manual_snapshot',
      this.currentStepIndex,
      stepTitle,
      summary,
      toolMeta?.shortName ?? 'Kamera',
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

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onDelayedResize);
    document.addEventListener('fullscreenchange', this.onDelayedResize);
  }

  private onDelayedResize = (): void => {
    this.onResize();
    window.setTimeout(this.onResize, 120);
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
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1.2 ? 50 : height < 460 ? 46 : 42;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickPart(e: PointerEvent): { partId: string; point: THREE.Vector3 } | null {
    if (!this.assembly) return null;
    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_pointer, this.camera);
    const hits = _raycaster.intersectObjects(this.assembly.interactiveMeshes, false);
    if (hits.length === 0) return null;
    const partId = hits[0].object.userData.partId as string | undefined;
    if (!partId) return null;
    return { partId, point: hits[0].point };
  }

  private onPointerDown = (e: PointerEvent): void => {
    repairAudio.unlock();
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverRaycastTs < 32) return; // throttle ~31Hz for smooth 3D tool tracking
    this.lastHoverRaycastTs = now;

    const hit = this.pickPart(e);
    this.toolRig.setHoverPoint(hit ? hit.point : null);
    const nextHover = hit ? hit.partId : null;
    const hoverSpec = nextHover ? DEVICE_CASES[this.deviceId].parts[nextHover] ?? null : null;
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

  private onPointerLeave = (): void => {
    this.toolRig.setHoverPoint(null);
    repairAudio.setToolHoverActive(false);
    if (this.hoveredPartId !== null) {
      this.hoveredPartId = null;
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onPartHover(null);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.repairFailed) return;
    const dx = e.clientX - this.pointerDownX;
    const dy = e.clientY - this.pointerDownY;
    if (dx * dx + dy * dy > 36) return; // user dragged camera, ignore click

    const hit = this.pickPart(e);
    if (!hit) {
      this.selectedPartId = null;
      this.callbacks.onPartSelected(null);
      return;
    }

    this.handlePartInteraction(hit.partId, hit.point);
  };

  private registerMistake(point: THREE.Vector3 | null, reason: string): void {
    if (this.repairFailed) return;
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
        'Litar Pintas — Perbaikan Gagal',
        reason,
        TOOL_INFO.find((t) => t.id === this.currentTool)?.shortName ?? 'Workbench',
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
      `Kesalahan ${this.mistakeCount}/${this.maxMistakes}: ${reason}`,
    );
  }

  private handlePartInteraction(partId: string, hitPoint: THREE.Vector3): void {
    if (this.repairFailed) return;
    const deviceCase = DEVICE_CASES[this.deviceId];
    const partSpec = deviceCase.parts[partId];
    const partNode = this.assembly?.parts.get(partId);
    if (!partSpec || !partNode) return;

    this.selectedPartId = partId;
    this.callbacks.onPartSelected(partSpec);

    const step = deviceCase.steps[this.currentStepIndex];
    const effectiveTargets = step ? this.getEffectiveStepTargets(step) : [];

    // 0. Thermal Camera IR scanning (non-contact, always safe!)
    if (this.currentTool === 'thermal_cam') {
      this.toolRig.triggerAction('scan', hitPoint);
      this.refreshThermalSnapshot();
      const probe = this.emitThermalProbe(partId);
      repairAudio.playThermalScanTick(probe?.status ?? 'normal', probe?.spotTempC ?? 32);
      if (probe) {
        if (probe.status === 'cover_blocked') {
          this.callbacks.onFeedbackToast('warning', probe.diagnosis);
        } else if (probe.status === 'hotspot') {
          this.callbacks.onFeedbackToast(
            'danger',
            `Hotspot Terdeteksi (${probe.spotTempC.toFixed(1)}°C): ${probe.diagnosis}`,
          );
        } else {
          this.callbacks.onFeedbackToast(
            'info',
            `Kamera IR (${partSpec.name}): ${probe.spotTempC.toFixed(1)}°C — ${probe.diagnosis}`,
          );
        }
      }
      return;
    }

    // Strict Hard Mode: touching internal parts while casing cover is still closed
    if (
      this.difficulty === 'hard' &&
      !partSpec.isScrew &&
      !partSpec.isCover &&
      !this.isDeviceCoverRemoved() &&
      !(this.currentTool === 'safety' && step?.actionKind === 'safety_esd') &&
      this.currentTool !== 'inspect'
    ) {
      this.safetyMistakes++;
      this.registerMistake(
        hitPoint,
        'Mode Sulit: Casing masih tertutup! Buka sekrup & penutup casing lebih dulu sebelum menyentuh komponen dalam.',
      );
      return;
    }

    // Hard Mode: allow activating ESD wrist strap proactively with Safety K3 on casing/screws
    if (
      this.difficulty === 'hard' &&
      this.currentTool === 'safety' &&
      !this.esdProtected &&
      step?.actionKind !== 'safety_esd' &&
      (partSpec.isCover || partSpec.isScrew)
    ) {
      this.esdProtected = true;
      this.toolRig.triggerAction('discharge', hitPoint);
      repairAudio.playEsdSnap();
      this.callbacks.onFeedbackToast('info', 'Gelang ESD aktif — proteksi anti-statis siap.');
      return;
    }

    // 1. Multimeter probing
    if (this.currentTool === 'multimeter') {
      this.toolRig.triggerAction('probe', hitPoint);

      // Real-life hazard: probing an undischarged HV capacitor in Ω / Continuity / Capacitance mode blows fuse & sparks!
      if (
        partSpec.requiresDischargeBeforeTouch &&
        !this.hvDischarged &&
        this.multimeterMode !== 'dc_volts'
      ) {
        this.safetyMistakes++;
        this.registerMistake(
          hitPoint,
          'Kapasitor 400V masih bermuatan! Jangan ukur pakai mode Ω/Buzzer sebelum di-discharge (pakai V DC atau Safety K3).',
        );
        return;
      }

      const isFaultyState = this.checkIsPartCurrentlyFaulty(partId);
      const readingSet =
        isFaultyState && partSpec.readings.faulty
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

      // Check if this measurement satisfies the active step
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
              `${partSpec.name} sudah diukur (${reading.display} ${reading.unit}). Lanjutkan ke komponen target berikutnya.`,
            );
          } else {
            this.markSubTargetOrAdvance(
              partId,
              `Pengukuran ${partSpec.name} selesai: ${reading.display} ${reading.unit}.`,
            );
          }
        } else if (this.difficulty === 'easy') {
          this.callbacks.onFeedbackToast(
            'warning',
            `Tips Mudah: Putar selektor Multimeter ke ${step.requiredMultimeterMode.replace('_', ' ').toUpperCase()} untuk ${partSpec.name}.`,
          );
        } else {
          this.registerMistake(
            hitPoint,
            `Selektor Multimeter salah! Putar ke ${step.requiredMultimeterMode.replace('_', ' ').toUpperCase()} untuk ${partSpec.name}.`,
          );
        }
      } else if (step && step.actionKind === 'measure_multimeter') {
        if (this.difficulty === 'easy') {
          this.callbacks.onFeedbackToast(
            'info',
            `Bacaan ${partSpec.name}: ${reading.display} ${reading.unit}. Ukur komponen yang disorot biru.`,
          );
        } else {
          this.registerMistake(
            hitPoint,
            `Komponen target pengukuran salah (${partSpec.name}). Ukur komponen yang disorot atau sesuai diagnosa.`,
          );
        }
      }
      return;
    }

    if (!step) {
      repairAudio.playPartInspect(partSpec, this.deviceId);
      this.callbacks.onFeedbackToast('info', `${partSpec.name}: Perbaikan perangkat ini telah selesai.`);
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
        this.callbacks.onFeedbackToast(
          'warning',
          'Tips K3 (Mudah): Kapasitor tegangan tinggi belum di-discharge! Pakai Safety K3 (3) dulu.',
        );
        return;
      }
      this.safetyMistakes++;
      this.registerMistake(
        hitPoint,
        'BAHAYA K3! Kapasitor tegangan tinggi belum di-discharge! Gunakan Safety K3 (3) pada kapasitor utama dulu.',
      );
      return;
    }

    if (
      partSpec.requiresBatteryDisconnect &&
      partId !== 'sm_battery' &&
      partId !== 'lp_battery' &&
      !this.batteryDisconnected &&
      (this.deviceId === 'smartphone' || this.deviceId === 'laptop') &&
      step.actionKind !== 'unscrew' &&
      step.actionKind !== 'remove_cover' &&
      step.actionKind !== 'safety_esd'
    ) {
      if (this.difficulty === 'easy' && this.currentTool === 'inspect') {
        this.callbacks.onFeedbackToast(
          'warning',
          'Tips K3 (Mudah): Putuskan konektor baterai lebih dulu dengan Safety K3 (3) sebelum menyentuh board lain.',
        );
        return;
      }
      this.safetyMistakes++;
      this.registerMistake(
        hitPoint,
        'Aturan K3 Real-Life: Putuskan konektor baterai lebih dulu dengan Safety K3 (3) sebelum menyentuh board lain!',
      );
      return;
    }

    // Hard Mode: touching exposed PCB/IC without ESD protection
    if (
      this.difficulty === 'hard' &&
      !this.esdProtected &&
      !partSpec.isScrew &&
      !partSpec.isCover &&
      step.actionKind !== 'safety_esd' &&
      step.actionKind !== 'disconnect_battery' &&
      step.actionKind !== 'safety_discharge' &&
      this.currentTool !== 'safety'
    ) {
      this.safetyMistakes++;
      this.registerMistake(
        hitPoint,
        'PELANGGARAN K3 (Mode Sulit): Sentuhan tanpa proteksi ESD! Aktifkan Safety K3 (3) terlebih dahulu.',
      );
      return;
    }

    // 3. Check if user selected wrong tool or wrong target for current step
    if (this.currentTool !== step.requiredTool) {
      // Allow pure visual inspection on non-target parts without penalty
      if (this.currentTool === 'inspect' && !effectiveTargets.includes(partId)) {
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playPartInspect(partSpec, this.deviceId);
        this.callbacks.onFeedbackToast(
          'info',
          `Inspeksi ${partSpec.name}. Pilih ${DEVICE_CASES[this.deviceId].steps[this.currentStepIndex].title} dengan alat yang sesuai.`,
        );
        return;
      }
      this.registerMistake(
        hitPoint,
        `Alat salah untuk "${step.title}"! Gunakan alat yang sesuai pada petunjuk langkah.`,
      );
      return;
    }

    if (!effectiveTargets.includes(partId)) {
      if (this.currentTool === 'inspect') {
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playPartInspect(partSpec, this.deviceId);
        this.callbacks.onFeedbackToast(
          'info',
          `Kamu mengklik ${partSpec.name}. Fokus ke komponen target langkah ini.`,
        );
        return;
      }
      this.registerMistake(
        hitPoint,
        `Komponen salah (${partSpec.name}) untuk "${step.title}".`,
      );
      return;
    }

    // 4. Execute the valid repair action with realistic audio/visual feedback!
    switch (step.actionKind) {
      case 'safety_esd':
        this.esdProtected = true;
        this.toolRig.triggerAction('discharge', hitPoint);
        repairAudio.playEsdSnap();
        this.advanceStep('Gelang anti-statis ESD aktif — motherboard aman dari listrik statis.');
        break;

      case 'safety_discharge':
        this.esdProtected = true;
        this.hvDischarged = true;
        this.toolRig.triggerAction('discharge', hitPoint);
        repairAudio.playDischargeSnap(this.deviceId);
        this.particles.emit(hitPoint, 'spark', 14);
        this.advanceStep('Muatan kapasitor tegangan tinggi berhasil dikosongkan ke < 0.2V DC!');
        break;

      case 'disconnect_battery':
        this.esdProtected = true;
        this.batteryDisconnected = true;
        partNode.onVisualRepair?.('clean');
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playCoverSnap(this.deviceId, 'connector');
        this.advanceStep('Konektor baterai terputus dengan aman — arus ke motherboard terisolasi.');
        break;

      case 'unscrew':
        partNode.targetRemoved = 1;
        this.toolRig.triggerAction('spin', hitPoint);
        repairAudio.playScrewTurn('loosen', this.deviceId);
        this.advanceStep(`${partSpec.name} dilepas dan ditata rapi di wadah magnet ESD.`);
        break;

      case 'remove_cover':
        partNode.targetRemoved = 1;
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playCoverSnap(this.deviceId, partId === 'lp_heatsink' ? 'heatsink' : 'cover');
        this.markSubTargetOrAdvance(partId, `${partSpec.name} berhasil diangkat.`);
        break;

      case 'clean_thermal': {
        if (this.completedSubTargets.has(partId)) {
          this.callbacks.onFeedbackToast(
            'info',
            `${partSpec.name} sudah dibersihkan. Lanjutkan ke target berikutnya di langkah ini.`,
          );
          break;
        }
        if (!this.paidConsumableSteps.has(step.id) && this.callbacks.onConsumeSparePart) {
          const res = this.callbacks.onConsumeSparePart({
            deviceId: this.deviceId,
            stepId: step.id,
            actionKind: step.actionKind,
            targetPartId: partId,
          });
          if (!res.ok && res.sparePartId && res.sparePartName) {
            repairAudio.playErrorBuzz();
            this.callbacks.onSparePartShortage?.(
              res.sparePartId,
              res.sparePartName,
              res.unitPrice ?? 0,
            );
            return;
          }
          this.paidConsumableSteps.add(step.id);
        }
        this.cleanedParts.add(partId);
        partNode.onVisualRepair?.('clean');
        this.toolRig.triggerAction('brush', hitPoint);
        repairAudio.playBrushClean(partSpec.category);
        this.markSubTargetOrAdvance(partId, `${partSpec.name} bersih dari debu & kerak dengan IPA 99%.`);
        break;
      }

      case 'apply_thermal': {
        if (this.callbacks.onConsumeSparePart) {
          const res = this.callbacks.onConsumeSparePart({
            deviceId: this.deviceId,
            stepId: step.id,
            actionKind: step.actionKind,
            targetPartId: partId,
          });
          if (!res.ok && res.sparePartId && res.sparePartName) {
            repairAudio.playErrorBuzz();
            this.callbacks.onSparePartShortage?.(
              res.sparePartId,
              res.sparePartName,
              res.unitPrice ?? 0,
            );
            return;
          }
        }
        this.repairedParts.add(partId);
        partNode.onVisualRepair?.('repaired');
        this.toolRig.triggerAction('brush', hitPoint);
        repairAudio.playThermalPasteApply();
        this.advanceStep('Pasta termal baru dioleskan merata di atas die prosesor!');
        break;
      }

      case 'desolder_replace':
      case 'reflow_solder': {
        if (this.completedSubTargets.has(partId)) {
          this.callbacks.onFeedbackToast(
            'info',
            `${partSpec.name} sudah dikerjakan. Lanjutkan ke komponen target berikutnya.`,
          );
          break;
        }
        if (this.callbacks.onConsumeSparePart) {
          const res = this.callbacks.onConsumeSparePart({
            deviceId: this.deviceId,
            stepId: step.id,
            actionKind: step.actionKind,
            targetPartId: partId,
          });
          if (!res.ok && res.sparePartId && res.sparePartName) {
            repairAudio.playErrorBuzz();
            this.callbacks.onSparePartShortage?.(
              res.sparePartId,
              res.sparePartName,
              res.unitPrice ?? 0,
            );
            return;
          }
        }
        this.repairedParts.add(partId);
        partNode.onVisualRepair?.('repaired');
        if (partId === 'sm_battery') {
          // Keep battery FPC connector physically unplugged until reconnect_battery step
          partNode.onVisualRepair?.('clean');
        }
        this.toolRig.triggerAction('solder', hitPoint);
        repairAudio.playSolderAction(step.actionKind, partSpec);
        this.particles.emit(hitPoint, 'smoke', 18);
        this.markSubTargetOrAdvance(
          partId,
          partId === 'sm_battery'
            ? 'Sel baterai baru terpasang rapi di kompartemen (konektor FPC masih dilepas demi K3).'
            : `${partSpec.name} selesai disolder dengan timah rapi.`,
        );
        break;
      }

      case 'reconnect_battery':
        this.batteryDisconnected = false;
        partNode.onVisualRepair?.('repaired');
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playCoverSnap(this.deviceId, 'connector');
        this.advanceStep(`${partSpec.name} tersambung kembali dengan klik soket yang solid.`);
        break;

      case 'reinstall_cover':
        partNode.targetRemoved = 0;
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playCoverSnap(
          this.deviceId,
          partId === 'lp_heatsink' ? 'heatsink' : 'cover',
        );
        this.markSubTargetOrAdvance(partId, `${partSpec.name} terpasang pas di dudukannya.`);
        break;

      case 'fasten_screws':
        partNode.targetRemoved = 0;
        this.toolRig.triggerAction('spin', hitPoint);
        repairAudio.playScrewTurn('tighten', this.deviceId);
        this.advanceStep(`${partSpec.name} dikencangkan menyilang secara merata.`);
        break;
    }
  }

  private completedSubTargets = new Set<string>();

  private getEffectiveStepTargets(step: RepairStep): string[] {
    if (
      DIFFICULTY_PROFILES[this.difficulty].multiFaultDiagnostics &&
      step.actionKind === 'measure_multimeter'
    ) {
      if (step.id === 'sm_step_5') return ['sm_battery', 'sm_usbc_board'];
      if (step.id === 'lp_step_4') return ['lp_fan', 'lp_cpu_die'];
      if (step.id === 'psu_step_4') return ['psu_fuse', 'psu_pcb'];
      if (step.id === 'mon_step_4') return ['mon_led_strip', 'mon_tcon'];
      if (step.id === 'amp_step_4') return ['amp_ic_solder', 'amp_filter_caps'];
    }
    return step.targetPartIds;
  }

  private isDeviceCoverRemoved(): boolean {
    const parts = DEVICE_CASES[this.deviceId].parts;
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

  private markSubTargetOrAdvance(partId: string, msg: string): void {
    const step = DEVICE_CASES[this.deviceId].steps[this.currentStepIndex];
    if (!step) return;
    const targets = this.getEffectiveStepTargets(step);
    this.completedSubTargets.add(partId);
    const allDone = targets.every((id) => this.completedSubTargets.has(id));
    if (allDone) {
      this.completedSubTargets.clear();
      this.advanceStep(msg);
    } else {
      const remaining = targets.filter((id) => !this.completedSubTargets.has(id)).length;
      this.callbacks.onFeedbackToast('info', `${msg} (${remaining} bagian lagi di langkah ini)`);
    }
  }

  private advanceStep(msg: string): void {
    const completedStepIdx = this.currentStepIndex;
    const completedStep = DEVICE_CASES[this.deviceId].steps[completedStepIdx];
    const toolMeta = completedStep
      ? TOOL_INFO.find((t) => t.id === completedStep.requiredTool)
      : undefined;

    this.completedSubTargets.clear();
    this.hintPulsePartId = null;
    this.hintPulseUntilTs = 0;
    this.currentStepIndex++;
    this.syncToolRigSubMode();
    this.refreshThermalSnapshot();
    this.emitPowerState();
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
        completedStep.actionKind === 'reflow_solder'
      ) {
        milestoneKind = 'repair_action';
        delayMs = 150;
      } else if (
        (completedStep.actionKind === 'fasten_screws' && this.deviceId !== 'smartphone') ||
        (completedStep.actionKind === 'reinstall_cover' &&
          completedStep.targetPartIds.includes('sm_backcover'))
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
    if (this.deviceId === 'smartphone') {
      const replaced = this.repairedParts.has('sm_battery');
      if (this.poweredOn) {
        return {
          deviceId: 'smartphone',
          chargePercent: 91,
          voltageDisplay: '3.94 V',
          sourceLabel: 'Baterai Li-Po 3.85V 4500mAh',
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: 'FAST CHARGE',
          warningMessage: null,
        };
      }
      if (replaced && this.batteryDisconnected) {
        return {
          deviceId: 'smartphone',
          chargePercent: 86,
          voltageDisplay: '3.92 V',
          sourceLabel: 'Baterai Li-Po Baru 3.85V',
          powerRole: 'battery',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: 'BARU · TERPUTUS',
          warningMessage:
            'Sel baterai baru siap — sambungkan konektor FPC dengan Spudger/Inspeksi (1).',
        };
      }
      if (replaced) {
        return {
          deviceId: 'smartphone',
          chargePercent: 86,
          voltageDisplay: '3.92 V',
          sourceLabel: 'Baterai Li-Po Baru 3.85V',
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: 'SEHAT · SIAP',
          warningMessage: null,
        };
      }
      const pct = Math.max(2, 7 - this.mistakeCount);
      return {
        deviceId: 'smartphone',
        chargePercent: pct,
        voltageDisplay: '2.08 V',
        sourceLabel: 'Baterai Li-Po 3.85V (Soak)',
        powerRole: 'battery',
        isConnected: !this.batteryDisconnected,
        isCritical: true,
        severity: 'critical',
        statusLabel: this.batteryDisconnected ? 'KRITIS · TERISOLASI' : 'KRITIS · TERHUBUNG',
        warningMessage: this.batteryDisconnected
          ? `Daya kritis (${pct}% · 2.08V). Ganti sel baterai dengan Solder (5).`
          : `Daya kritis (${pct}% · 2.08V) & konektor masih aktif! Putus dengan Safety K3 (3).`,
      };
    }

    if (this.deviceId === 'laptop') {
      if (this.poweredOn) {
        return {
          deviceId: 'laptop',
          chargePercent: 82,
          voltageDisplay: '11.48 V',
          sourceLabel: 'Baterai Internal 3-Cell 54Wh',
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: 'SEHAT · STABIL',
          warningMessage: null,
        };
      }
      if (!this.batteryDisconnected && this.currentStepIndex >= 8) {
        return {
          deviceId: 'laptop',
          chargePercent: 24,
          voltageDisplay: '10.95 V',
          sourceLabel: 'Baterai Internal 3-Cell 54Wh',
          powerRole: 'battery',
          isConnected: true,
          isCritical: false,
          severity: 'warning',
          statusLabel: 'DAYA RENDAH',
          warningMessage: 'Daya tersisa 24%. Jalankan Uji Nyala & hubungkan adaptor AC.',
        };
      }
      const pct = Math.max(4, 14 - this.mistakeCount * 2);
      return {
        deviceId: 'laptop',
        chargePercent: pct,
        voltageDisplay: '10.58 V',
        sourceLabel: 'Baterai Internal 3-Cell 54Wh',
        powerRole: 'battery',
        isConnected: !this.batteryDisconnected,
        isCritical: true,
        severity: 'critical',
        statusLabel: this.batteryDisconnected ? 'KRITIS · TERPUTUS' : 'KRITIS · BERARUS',
        warningMessage: this.batteryDisconnected
          ? `Daya laptop kritis (${pct}% · 10.58V), soket aman terputus.`
          : `Daya laptop kritis (${pct}% · 10.58V) & baterai masih aktif! Putus dengan Safety K3 (3).`,
      };
    }

    if (this.deviceId === 'psu') {
      if (this.poweredOn) {
        return {
          deviceId: 'psu',
          chargePercent: 100,
          voltageDisplay: '+12.04 V',
          sourceLabel: 'Rel Output SMPS 500W',
          powerRole: 'capacitor_hv',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: 'OUTPUT STABIL',
          warningMessage: null,
        };
      }
      if (this.hvDischarged) {
        return {
          deviceId: 'psu',
          chargePercent: 0,
          voltageDisplay: '0.2 V',
          sourceLabel: 'Elco Primer 400V (Aman)',
          powerRole: 'capacitor_hv',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: 'DISCHARGED',
          warningMessage: null,
        };
      }
      return {
        deviceId: 'psu',
        chargePercent: 4,
        voltageDisplay: '308 V DC',
        sourceLabel: 'Elco Primer 400V 470µF',
        powerRole: 'capacitor_hv',
        isConnected: true,
        isCritical: true,
        severity: 'critical',
        statusLabel: 'KRITIS · 308V HV',
        warningMessage: 'Daya suplai mati (4%) tetapi Elco menyimpan 308V DC! Wajib Discharge (3).',
      };
    }

    if (this.deviceId === 'monitor') {
      if (this.poweredOn) {
        return {
          deviceId: 'monitor',
          chargePercent: 100,
          voltageDisplay: '42.4 V',
          sourceLabel: 'Driver LED Backlight LIPS',
          powerRole: 'capacitor_hv',
          isConnected: true,
          isCritical: false,
          severity: 'healthy',
          statusLabel: 'BACKLIGHT AKTIF',
          warningMessage: null,
        };
      }
      if (this.hvDischarged) {
        return {
          deviceId: 'monitor',
          chargePercent: 0,
          voltageDisplay: '0.2 V',
          sourceLabel: 'Board Power LIPS (Aman)',
          powerRole: 'capacitor_hv',
          isConnected: false,
          isCritical: false,
          severity: 'isolated',
          statusLabel: 'DISCHARGED',
          warningMessage: null,
        };
      }
      return {
        deviceId: 'monitor',
        chargePercent: 8,
        voltageDisplay: '265 V DC',
        sourceLabel: 'Elco Primer LIPS 400V',
        powerRole: 'capacitor_hv',
        isConnected: true,
        isCritical: true,
        severity: 'critical',
        statusLabel: 'KRITIS · 265V LIPS',
        warningMessage: 'Daya backlight kritis (8%) & Elco menyimpan 265V DC! Discharge dulu (3).',
      };
    }

    // amplifier
    if (this.poweredOn) {
      return {
        deviceId: 'amplifier',
        chargePercent: 100,
        voltageDisplay: '±24.2 V',
        sourceLabel: 'Suplai Simetris Trafo Stereo',
        powerRole: 'capacitor_hv',
        isConnected: true,
        isCritical: false,
        severity: 'healthy',
        statusLabel: 'AUDIO JERNIH',
        warningMessage: null,
      };
    }
    if (this.hvDischarged) {
      return {
        deviceId: 'amplifier',
        chargePercent: 0,
        voltageDisplay: '0.1 V',
        sourceLabel: 'Elco Filter 4700µF (Aman)',
        powerRole: 'capacitor_hv',
        isConnected: false,
        isCritical: false,
        severity: 'isolated',
        statusLabel: 'DISCHARGED',
        warningMessage: null,
      };
    }
    return {
      deviceId: 'amplifier',
      chargePercent: 11,
      voltageDisplay: '24.6 V DC',
      sourceLabel: 'Dual Elco Filter 4700µF',
      powerRole: 'capacitor_hv',
      isConnected: true,
      isCritical: true,
      severity: 'critical',
      statusLabel: 'KRITIS · 24.6V CAP',
      warningMessage: 'Daya suplai kritis (11%) & Elco menyimpan 24.6V DC! Discharge dulu (3).',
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
      difficulty: this.difficulty,
      cleanedParts: this.cleanedParts,
      repairedParts: this.repairedParts,
      hvDischarged: this.hvDischarged,
      batteryDisconnected: this.batteryDisconnected,
      poweredOn: this.poweredOn,
      assembly: this.assembly,
    });
    this.syncThermalUniforms(0);
    if (this.thermalActive) {
      this.emitThermalProbe(this.hoveredPartId ?? this.selectedPartId);
    }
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

    const deviceCase = DEVICE_CASES[this.deviceId];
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
      diagnosis: reading
        ? reading.diagnosis
        : snap.maxBoardTempC >= 65
          ? `Titik panas terdeteksi (${snap.maxBoardTempC.toFixed(1)}°C)! Arahkan kursor atau klik komponen yang menyala kuning/putih.`
          : 'Distribusi suhu PCB dalam batas normal.',
      palette: this.thermalPalette,
      timestamp: Date.now(),
    };

    this.callbacks.onThermalProbe(probe);
    return probe;
  }

  private checkIsPartCurrentlyFaulty(partId: string): boolean {
    if (partId === 'psu_hv_cap' || partId === 'mon_driver_board' || partId === 'amp_filter_caps') {
      return !this.hvDischarged;
    }
    if (partId === 'sm_usbc_board' || partId === 'amp_pot') {
      return !this.cleanedParts.has(partId) && !this.repairedParts.has(partId);
    }
    return !this.repairedParts.has(partId);
  }

  private updateHighlights(elapsed: number): void {
    if (!this.assembly || this.thermalActive) return;
    const step = DEVICE_CASES[this.deviceId].steps[this.currentStepIndex];
    const showTargetGlow = DIFFICULTY_PROFILES[this.difficulty].showTargetHighlights;
    const effectiveTargets = step && showTargetGlow ? this.getEffectiveStepTargets(step) : [];
    const pulse = 0.14 + Math.sin(elapsed * 4.2) * 0.08;
    const hintActive = Boolean(this.hintPulsePartId && performance.now() < this.hintPulseUntilTs);
    if (!hintActive && this.hintPulsePartId) {
      this.hintPulsePartId = null;
    }
    const hintPulse = 0.18 + Math.sin(elapsed * 5.6) * 0.11;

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
          (this.assembly?.powerLedMaterials.includes(mat) || partId === 'mon_led_strip')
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
        } else {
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

    if (this.assembly) {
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

      // Spin cooling fans smoothly when device is powered on!
      if (this.poweredOn) {
        this.assembly.animatedFans.forEach((fan) => {
          fan.rotation.y += delta * 18.0;
        });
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
    this.toolRig.update(delta, elapsed);
    if (this.thermalActive) {
      this.syncThermalUniforms(elapsed);
    }
    this.updateHighlights(elapsed);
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
      const minIntervalMs = fpsLimit > 0 ? 1000 / fpsLimit - 1.5 : 0;

      if (!this.isSoftwareGl && minIntervalMs > 0 && ts - this.lastRenderTs < minIntervalMs) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      const delta = Math.min(0.08, Math.max(0.001, (ts - this.lastLoopTs) / 1000));
      this.lastLoopTs = ts;
      this.lastRenderTs = ts;

      this.controls.update();
      this.updateAnimations(delta, ts / 1000);
      this.renderer.render(this.scene, this.camera);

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

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onDelayedResize);
    document.removeEventListener('fullscreenchange', this.onDelayedResize);

    repairAudio.stopAllLoops();
    this.setThermalViewActive(false);
    this.disposeThermalMaterials();
    this.assembly?.dispose();
    this.particles.dispose();
    this.toolRig.dispose();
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
