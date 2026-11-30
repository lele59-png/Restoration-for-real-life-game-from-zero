import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPreset,
  DeviceId,
  MultimeterMode,
  MultimeterProbeState,
  PartSpec,
  PerformanceTelemetry,
  RepairSettings,
  ThermalPalette,
  ThermalProbeState,
  ToolId,
} from '../types/repair';
import { DEVICE_CASES } from '../data/devices';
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
  onStepCompleted: (nextStepIndex: number) => void;
  onFeedbackToast: (tone: 'info' | 'success' | 'warning' | 'danger', message: string) => void;
  onMistake: (count: number, reason: string) => void;
  onRepairFailed: (reason: string) => void;
  onPowerTestComplete: () => void;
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
  private readonly maxMistakes = 5;
  private repairFailed = false;

  // Thermal Camera state
  private thermalPalette: ThermalPalette = 'ironbow';
  private thermalActive = false;
  private originalMeshMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private thermalPartMaterials = new Map<string, THREE.ShaderMaterial>();
  private thermalBaseMaterial: THREE.ShaderMaterial | null = null;
  private currentThermalSnapshot: ComputedThermalSnapshot | null = null;

  private hoveredPartId: string | null = null;
  private selectedPartId: string | null = null;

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
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.deviceId = initialDevice;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;

    this.detectSoftwareGl();
    this.initScene();
    this.loadDevice(initialDevice);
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

  public loadDevice(deviceId: DeviceId): void {
    this.setThermalViewActive(false);
    this.disposeThermalMaterials();

    if (this.assembly) {
      this.scene.remove(this.assembly.root);
      this.assembly.dispose();
      this.assembly = null;
    }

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
    this.hoveredPartId = null;
    this.selectedPartId = null;
    this.explodedTarget = 0;
    this.explodedCurrent = 0;
    this.currentTool = 'inspect';
    this.toolRig.setTool('inspect');
    this.toolRig.setHoverPoint(null);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.assembly = buildDeviceModel(deviceId, maxAniso, this.isSoftwareGl);
    this.scene.add(this.assembly.root);
    this.refreshThermalSnapshot();

    this.setCameraPreset('overview');
    this.callbacks.onPartSelected(null);
    this.callbacks.onPartHover(null);
    this.callbacks.onMistake(0, '');
    this.callbacks.onStepCompleted(0);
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
    this.currentTool = tool;
    this.toolRig.setTool(tool);
    this.setThermalViewActive(tool === 'thermal_cam');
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
    this.currentStepIndex++;
    this.refreshThermalSnapshot();
    this.callbacks.onStepCompleted(this.currentStepIndex);
    this.callbacks.onPowerTestComplete();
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
  }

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
    if (nextHover !== this.hoveredPartId) {
      this.hoveredPartId = nextHover;
      this.renderer.domElement.style.cursor = nextHover ? 'crosshair' : 'grab';
      const spec = nextHover ? DEVICE_CASES[this.deviceId].parts[nextHover] ?? null : null;
      this.callbacks.onPartHover(spec);
      if (this.thermalActive && nextHover) {
        this.emitThermalProbe(nextHover);
      }
    }
  };

  private onPointerLeave = (): void => {
    this.toolRig.setHoverPoint(null);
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
      this.particles.emit(sparkPos, 'spark', 34);
      this.particles.emit(sparkPos, 'smoke', 24);
      this.toolRig.triggerAction('spark_fail', sparkPos);
      repairAudio.playShortCircuitPop();
      this.callbacks.onMistake(this.mistakeCount, reason);
      this.callbacks.onRepairFailed(reason);
      return;
    }

    this.particles.emit(sparkPos, 'spark', 16);
    this.toolRig.triggerAction('spark_fail', sparkPos);
    repairAudio.playErrorBuzz();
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

    // 0. Thermal Camera IR scanning (non-contact, always safe!)
    if (this.currentTool === 'thermal_cam') {
      this.toolRig.triggerAction('scan', hitPoint);
      repairAudio.playThermalScanTick();
      this.refreshThermalSnapshot();
      const probe = this.emitThermalProbe(partId);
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

      repairAudio.playMultimeterBeep(reading.isBeep);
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
        step.targetPartIds.includes(partId)
      ) {
        if (
          !step.requiredMultimeterMode ||
          step.requiredMultimeterMode === this.multimeterMode
        ) {
          this.advanceStep(`Pengukuran ${partSpec.name} selesai: ${reading.display} ${reading.unit}.`);
        } else {
          this.registerMistake(
            hitPoint,
            `Selektor Multimeter salah! Putar ke ${step.requiredMultimeterMode.replace('_', ' ').toUpperCase()} untuk ${partSpec.name}.`,
          );
        }
      } else if (step && step.actionKind === 'measure_multimeter') {
        this.registerMistake(
          hitPoint,
          `Komponen target pengukuran salah (${partSpec.name}). Ukur komponen yang disorot biru.`,
        );
      }
      return;
    }

    if (!step) {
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
      this.safetyMistakes++;
      this.registerMistake(
        hitPoint,
        'Aturan K3 Real-Life: Putuskan konektor baterai lebih dulu dengan Safety K3 (3) sebelum menyentuh board lain!',
      );
      return;
    }

    // 3. Check if user selected wrong tool or wrong target for current step
    if (this.currentTool !== step.requiredTool) {
      // Allow pure visual inspection on non-target parts without penalty
      if (this.currentTool === 'inspect' && !step.targetPartIds.includes(partId)) {
        this.toolRig.triggerAction('pry', hitPoint);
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

    if (!step.targetPartIds.includes(partId)) {
      if (this.currentTool === 'inspect') {
        this.toolRig.triggerAction('pry', hitPoint);
        this.callbacks.onFeedbackToast(
          'info',
          `Kamu mengklik ${partSpec.name}. Fokus ke target langkah yang disorot biru.`,
        );
        return;
      }
      this.registerMistake(
        hitPoint,
        `Komponen salah (${partSpec.name}) untuk "${step.title}". Klik komponen target yang disorot biru.`,
      );
      return;
    }

    // 4. Execute the valid repair action with realistic audio/visual feedback!
    switch (step.actionKind) {
      case 'safety_esd':
        this.esdProtected = true;
        this.toolRig.triggerAction('discharge', hitPoint);
        repairAudio.playCoverSnap();
        this.advanceStep('Gelang anti-statis ESD aktif — motherboard aman dari listrik statis.');
        break;

      case 'safety_discharge':
        this.hvDischarged = true;
        this.toolRig.triggerAction('discharge', hitPoint);
        repairAudio.playDischargeSnap();
        this.particles.emit(hitPoint, 'spark', 14);
        this.advanceStep('Muatan kapasitor tegangan tinggi berhasil dikosongkan ke < 0.2V DC!');
        break;

      case 'disconnect_battery':
        this.batteryDisconnected = true;
        partNode.onVisualRepair?.('clean');
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playCoverSnap();
        this.advanceStep('Konektor baterai terputus dengan aman — arus ke motherboard terisolasi.');
        break;

      case 'unscrew':
        partNode.targetRemoved = 1;
        this.toolRig.triggerAction('spin', hitPoint);
        repairAudio.playScrewTurn();
        this.advanceStep(`${partSpec.name} dilepas dan ditata rapi di wadah magnet ESD.`);
        break;

      case 'remove_cover':
        partNode.targetRemoved = 1;
        this.toolRig.triggerAction('pry', hitPoint);
        repairAudio.playCoverSnap();
        this.markSubTargetOrAdvance(partId, `${partSpec.name} berhasil diangkat.`);
        break;

      case 'clean_thermal':
        this.cleanedParts.add(partId);
        partNode.onVisualRepair?.('clean');
        this.toolRig.triggerAction('brush', hitPoint);
        repairAudio.playBrushClean();
        this.markSubTargetOrAdvance(partId, `${partSpec.name} bersih dari debu & kerak dengan IPA 99%.`);
        break;

      case 'apply_thermal':
        this.repairedParts.add(partId);
        partNode.onVisualRepair?.('repaired');
        this.toolRig.triggerAction('brush', hitPoint);
        repairAudio.playCoverSnap();
        this.advanceStep('Pasta termal baru dioleskan merata di atas die prosesor!');
        break;

      case 'desolder_replace':
      case 'reflow_solder':
        this.repairedParts.add(partId);
        partNode.onVisualRepair?.('repaired');
        if (partId === 'sm_battery') {
          this.batteryDisconnected = false;
        }
        this.toolRig.triggerAction('solder', hitPoint);
        repairAudio.playSolderSizzle();
        this.particles.emit(hitPoint, 'smoke', 18);
        this.markSubTargetOrAdvance(partId, `${partSpec.name} selesai disolder dengan timah rapi.`);
        break;

      case 'reinstall_cover':
        partNode.targetRemoved = 0;
        // Also bring screws back cleanly when cover returns
        this.assembly?.parts.forEach((p, id) => {
          if (deviceCase.parts[id]?.isScrew) {
            p.targetRemoved = 0;
          }
        });
        if (this.deviceId === 'laptop') {
          this.assembly?.parts.get('lp_battery')?.onVisualRepair?.('repaired');
        }
        this.toolRig.triggerAction('spin', hitPoint);
        repairAudio.playScrewTurn();
        this.markSubTargetOrAdvance(partId, `${partSpec.name} & sekrup terpasang kembali.`);
        break;
    }
  }

  private completedSubTargets = new Set<string>();

  private markSubTargetOrAdvance(partId: string, msg: string): void {
    const step = DEVICE_CASES[this.deviceId].steps[this.currentStepIndex];
    if (!step) return;
    this.completedSubTargets.add(partId);
    const allDone = step.targetPartIds.every((id) => this.completedSubTargets.has(id));
    if (allDone) {
      this.completedSubTargets.clear();
      this.advanceStep(msg);
    } else {
      const remaining = step.targetPartIds.filter((id) => !this.completedSubTargets.has(id)).length;
      this.callbacks.onFeedbackToast('info', `${msg} (${remaining} bagian lagi di langkah ini)`);
    }
  }

  private advanceStep(msg: string): void {
    this.completedSubTargets.clear();
    this.currentStepIndex++;
    this.refreshThermalSnapshot();
    this.callbacks.onFeedbackToast('success', msg);
    this.callbacks.onStepCompleted(this.currentStepIndex);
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
      repairAudio.playThermalScanTick();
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
    const pulse = 0.14 + Math.sin(elapsed * 4.2) * 0.08;

    this.assembly.parts.forEach((node, partId) => {
      const isHovered = partId === this.hoveredPartId;
      const isTarget = step ? step.targetPartIds.includes(partId) && !this.completedSubTargets.has(partId) : false;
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
