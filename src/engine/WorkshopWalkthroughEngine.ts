import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getPhoneModelSpec } from '../data/phoneModels';
import { getLocalizedDeviceCase } from '../i18n/deviceLocalization';
import {
  createClothingPantsTexture,
  createClothingShirtTexture,
  createLimbSkinTexture,
  createRealisticFaceTexture,
  createShoeTexture,
  hashStringSeed,
} from './characterTextures';
import { createChamferedBlockGeo, createPillBarGeo, createRoundedSlabGeo } from './geoUtils';
import { getGpuProbeInfo } from './gpuProbe';
import { repairAudio } from './audio';
import {
  CustomerOrder,
  CustomerSpeechBubble,
  PerformanceTelemetry,
  RepairSettings,
} from '../types/repair';

const FEMALE_CUSTOMER_NAMES = new Set([
  'Siti Nurhaliza',
  'Mei Ling',
  'Dewi Lestari',
  'Nadia Sofea',
  'Putri Amanda',
  'Hannah Wong',
]);

export type WorkshopInteractTarget =
  | { kind: 'workbench' }
  | { kind: 'workbench_chair' }
  | { kind: 'supply_soldering' }
  | { kind: 'supply_cleaning' }
  | { kind: 'supply_components' }
  | { kind: 'counter'; customerId: string | null }
  | { kind: 'customer'; customerId: string }
  | null;

export type WalkSitCinematicPhase = 'pickup' | 'walk' | 'sit' | 'focus';

export interface WorkshopCallbacks {
  onInteractTargetChange: (target: WorkshopInteractTarget) => void;
  onTelemetry?: (t: PerformanceTelemetry) => void;
  onPrimaryInteract?: (target: WorkshopInteractTarget) => void;
  onCustomerBubblesUpdate?: (bubbles: CustomerSpeechBubble[]) => void;
}

interface ArticulatedHumanRig {
  root: THREE.Group;
  hipsGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  parcelGroup: THREE.Group;
  disposeResources: () => void;
}

interface CustomerAvatarNode {
  id: string;
  order: CustomerOrder;
  root: THREE.Group;
  rig: ArticulatedHumanRig;
  pos: THREE.Vector3;
  goal: THREE.Vector3;
  waypoints: THREE.Vector3[];
  walkPhase: number;
  leaving: boolean;
}

interface TrafficVehicle {
  mesh: THREE.Group;
  laneZ: number;
  speed: number;
  minX: number;
  maxX: number;
}

// Pre-allocated math helpers (zero GC inside render loop)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDelta = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndcCenter = new THREE.Vector2(0, 0);
const _tmpVec = new THREE.Vector3();

interface AabbBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function createWindowFacadeTexture(seed: number, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 256, 512);

  let h = (seed * 9301 + 49297) >>> 0;
  const rand = () => {
    h = (h * 1664525 + 1013904223) >>> 0;
    return h / 4294967296;
  };

  const cols = 6;
  const rows = 14;
  const padX = 12;
  const padY = 14;
  const cellW = (256 - padX * 2) / cols;
  const cellH = (512 - padY * 2) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const litRoll = rand();
      if (litRoll < 0.42) {
        ctx.fillStyle = litRoll < 0.24 ? '#fde68a' : litRoll < 0.35 ? '#bae6fd' : accentHex;
        ctx.globalAlpha = 0.65 + rand() * 0.35;
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.globalAlpha = 0.9;
      }
      ctx.fillRect(padX + c * cellW + 4, padY + r * cellH + 4, cellW - 8, cellH - 8);
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createShopSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1320';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('restoration from zer0', 256, 52);

  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('ELECTRONICS SERVICE · QR & CASH', 256, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFloorTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1a2230';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#263246';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.needsUpdate = true;
  return tex;
}

function createQrStandeeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 160);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 128, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZER QR PAY', 64, 19);

  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if ((r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3) || (r + c * 3) % 2 === 0) {
        ctx.fillRect(19 + c * 10, 42 + r * 10, 8, 8);
      }
    }
  }
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('SCAN HERE', 64, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSupplyBaySignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1320';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 10);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 42);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 14px monospace';
  ctx.fillText(subtitle, 128, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class WorkshopWalkthroughEngine {
  private container: HTMLElement;
  private callbacks: WorkshopCallbacks;
  private settings: RepairSettings;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private shopLight!: THREE.PointLight;
  private benchLight!: THREE.PointLight;
  private cityMoon!: THREE.DirectionalLight;
  private isSoftwareGl = false;
  private gpuName = 'WebGL2';

  // Player first-person state
  private playerPos = new THREE.Vector3(-0.35, 1.62, 2.25);
  private yaw = 0.08; // facing -Z toward storefront & city + counter/workbench
  private pitch = -0.05;
  private walkBob = 0;
  private keysPressed = new Set<string>();
  private virtualMove = new THREE.Vector2(0, 0);

  // Pointer drag look
  private isDragging = false;
  private dragMoved = false;
  private lookPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Interactive zones & raycast targets
  private interactMeshes: THREE.Object3D[] = [];
  private currentTarget: WorkshopInteractTarget = null;
  private workbenchPos = new THREE.Vector3(-2.3, 0.9, -0.35);
  private counterPos = new THREE.Vector3(1.9, 1.0, -1.65);
  private supplySolderingPos = new THREE.Vector3(4.25, 1.15, -0.65);
  private supplyCleaningPos = new THREE.Vector3(4.25, 1.15, 0.78);
  private supplyComponentsPos = new THREE.Vector3(4.25, 1.15, 2.22);
  private workbenchBeacon!: THREE.Mesh;
  private chairBeacon!: THREE.Mesh;
  private benchChairGroup!: THREE.Group;
  private benchChairPos = new THREE.Vector3(-2.45, 0, 0.78);
  private playerAvatar!: ArticulatedHumanRig;
  private sitAnim: {
    active: boolean;
    mode: 'counter_walk_sit' | 'chair_sit';
    elapsed: number;
    duration: number;
    startPos: THREE.Vector3;
    startYaw: number;
    startPitch: number;
    startChairZ: number;
    startChairYaw: number;
    walkCurve: THREE.CatmullRomCurve3;
    walkPhase: number;
    camPos: THREE.Vector3;
    camLook: THREE.Vector3;
    lastPhase: WalkSitCinematicPhase | '';
    onPhaseChange?: (phase: WalkSitCinematicPhase) => void;
    onComplete: () => void;
  } | null = null;
  private counterBeacon!: THREE.Mesh;
  private supplyBeacons: THREE.Mesh[] = [];
  private entranceDoorPivot: THREE.Group | null = null;
  private entranceDoorOpenAmount = 0;
  private supplyCabinetDoors: Array<{
    kind: 'supply_soldering' | 'supply_cleaning' | 'supply_components';
    posZ: number;
    leftPivot: THREE.Group;
    rightPivot: THREE.Group;
    openAmount: number;
  }> = [];

  // Collision AABBs
  private colliders: AabbBox[] = [];

  // Customers & City traffic
  private customers = new Map<string, CustomerAvatarNode>();
  private traffic: TrafficVehicle[] = [];
  private disposed = false;
  private rafId = 0;
  private timeoutId = 0;
  private lastLoopTs = 0;
  private lastRenderTs = 0;
  private fpsWindowStart = 0;
  private fpsFrameCount = 0;
  private lastInteractCheckTs = 0;
  private lastBubbleEmitTs = 0;
  private hadVisibleBubbles = false;
  private isMobileViewport = false;
  private lastViewportW = 0;
  private lastViewportH = 0;
  private maxAniso = 1;

  // Dispose tracking
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    initialSettings: RepairSettings,
    initialOrders: CustomerOrder[],
    callbacks: WorkshopCallbacks,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;

    this.detectSoftwareGl();
    this.initScene();
    this.buildWorkshopAndCity();
    this.syncCustomers(initialOrders);
    this.applySettings(this.settings);
    this.bindEvents();
    this.startLoop();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    t.anisotropy = Math.max(t.anisotropy || 1, this.maxAniso);
    this.textures.push(t);
    return t;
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
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1528);
    this.scene.fog = new THREE.FogExp2(0x0b1528, 0.017);

    const aspect = width / Math.max(1, height);
    this.camera = new THREE.PerspectiveCamera(64, aspect, 0.1, 95);
    this.camera.rotation.order = 'YXZ';
    this.syncCameraPose();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.7;
    pmrem.dispose();

    // Lighting: Hemisphere + Interior warm workshop sun/overhead + Cool city moonlight
    const hemi = new THREE.HemisphereLight(0xa5c9ff, 0x1a202c, 0.72);
    this.scene.add(hemi);

    this.shopLight = new THREE.PointLight(0xfff1d6, 2.2, 14, 1.4);
    this.shopLight.position.set(0, 3.05, 0.2);
    this.shopLight.shadow.bias = -0.0008;
    this.scene.add(this.shopLight);

    this.benchLight = new THREE.PointLight(0xe0f2fe, 1.4, 8, 1.5);
    this.benchLight.position.set(-2.3, 2.4, -0.3);
    this.scene.add(this.benchLight);

    this.cityMoon = new THREE.DirectionalLight(0x93c5fd, 0.95);
    this.cityMoon.position.set(8, 18, -22);
    this.cityMoon.shadow.camera.near = 2;
    this.cityMoon.shadow.camera.far = 50;
    this.cityMoon.shadow.camera.left = -8;
    this.cityMoon.shadow.camera.right = 8;
    this.cityMoon.shadow.camera.top = 8;
    this.cityMoon.shadow.camera.bottom = -8;
    this.cityMoon.shadow.bias = -0.0008;
    this.cityMoon.shadow.normalBias = 0.025;
    this.scene.add(this.cityMoon);
  }

  private buildWorkshopAndCity(): void {
    // 1. Workshop Interior Floor & Walls
    const floorTex = this.trackTex(createFloorTileTexture());
    const floor = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(10.2, 8.2)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.08 })),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e2636, roughness: 0.88, metalness: 0.05 }),
    );
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.35 }),
    );

    // Ceiling
    const ceiling = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(10.2, 8.2)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x121823, roughness: 0.9 })),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.35;
    this.scene.add(ceiling);

    // Overhead LED Light Panels
    const ledMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff4d6,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      }),
    );
    [-2.2, 1.8].forEach((lx) => {
      const bar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.9, 0.06, 0.35)), ledMat);
      bar.position.set(lx, 3.3, 0.2);
      this.scene.add(bar);
    });

    // Back wall (z = +4.1), Left wall (x = -5.1), Right wall (x = +5.1)
    const backWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10.4, 3.4, 0.2)), wallMat);
    backWall.position.set(0, 1.7, 4.15);
    this.scene.add(backWall);

    const leftWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.2, 3.4, 8.4)), wallMat);
    leftWall.position.set(-5.15, 1.7, 0);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.2, 3.4, 8.4)), wallMat);
    rightWall.position.set(5.15, 1.7, 0);
    this.scene.add(rightWall);

    // Storefront Panoramic Window & Entrance Door at z = -3.95 (City clearly visible!)
    const glassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.14,
        roughness: 0.08,
        metalness: 0.1,
        depthWrite: false,
      }),
    );

    // Low concrete bulkhead under left panoramic window (0.68m tall so city street & buildings are wide open)
    const bulkhead = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 0.68, 0.2)), trimMat);
    bulkhead.position.set(-2.3, 0.34, -3.95);
    this.scene.add(bulkhead);

    // Wide panoramic glass pane (left-center)
    const frontGlass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.4, 2.35, 0.04)), glassMat);
    frontGlass.position.set(-2.3, 1.85, -3.95);
    this.scene.add(frontGlass);

    // Upper header beam across storefront + Shop Sign facing outside/inside
    const headerBeam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10.4, 0.42, 0.24)), trimMat);
    headerBeam.position.set(0, 3.18, -3.95);
    this.scene.add(headerBeam);

    // Vertical window mullions
    [-5.0, -2.3, 0.4, 2.15, 5.0].forEach((mx) => {
      const post = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.14, 3.35, 0.18)), trimMat);
      post.position.set(mx, 1.67, -3.95);
      this.scene.add(post);
    });

    // Right side glass panel beside door (x = 2.15..5.0)
    const rightBulkhead = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.85, 0.68, 0.2)), trimMat);
    rightBulkhead.position.set(3.58, 0.34, -3.95);
    this.scene.add(rightBulkhead);

    const rightGlass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.8, 2.35, 0.04)), glassMat);
    rightGlass.position.set(3.58, 1.85, -3.95);
    this.scene.add(rightGlass);

    // Articulated Hinged Glass Entrance Door at x = 0.47..2.07, z = -3.95 (swings inward smoothly on approach)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(0.47, 0, -3.95);
    const doorW = 1.6;
    const doorH = 2.68;
    const doorTopBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(doorW, 0.08, 0.06)), trimMat);
    doorTopBar.position.set(doorW * 0.5, doorH - 0.04, 0);
    const doorBottomBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(doorW, 0.12, 0.06)), trimMat);
    doorBottomBar.position.set(doorW * 0.5, 0.06, 0);
    const doorHingeStile = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.07, doorH, 0.06)), trimMat);
    doorHingeStile.position.set(0.035, doorH * 0.5, 0);
    const doorLockStile = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.07, doorH, 0.06)), trimMat);
    doorLockStile.position.set(doorW - 0.035, doorH * 0.5, 0);
    const doorLeafGlass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(doorW - 0.14, doorH - 0.2, 0.028)),
      glassMat,
    );
    doorLeafGlass.position.set(doorW * 0.5, doorH * 0.5 + 0.02, 0);

    const handleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 }),
    );
    const doorPullBar = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 10)),
      handleMat,
    );
    doorPullBar.position.set(doorW - 0.18, 1.08, -0.055);
    const doorPushBar = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 10)),
      handleMat,
    );
    doorPushBar.position.set(doorW - 0.18, 1.08, 0.055);
    const doorMidRail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(doorW - 0.14, 0.045, 0.04)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })),
    );
    doorMidRail.position.set(doorW * 0.5, 1.08, 0);

    doorPivot.add(
      doorTopBar,
      doorBottomBar,
      doorHingeStile,
      doorLockStile,
      doorLeafGlass,
      doorPullBar,
      doorPushBar,
      doorMidRail,
    );
    this.scene.add(doorPivot);
    this.entranceDoorPivot = doorPivot;

    // Welcome mat cleanly framing the entrance threshold
    const welcomeMat = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.42, 0.014, 0.82)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 })),
    );
    welcomeMat.position.set(1.28, 0.007, -3.95);
    this.scene.add(welcomeMat);

    // Shop signboard suspended from header beam inside storefront
    const signTex = this.trackTex(createShopSignTexture());
    const signBoard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.45, 0.56, 0.08)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.3 })),
    );
    signBoard.position.set(-1.35, 2.66, -3.76);
    [-2.25, -0.45].forEach((rx) => {
      const rod = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8)), trimMat);
      rod.position.set(rx, 3.04, -3.76);
      this.scene.add(rod);
    });
    this.scene.add(signBoard);

    // 2. Interactive Repair Workbench (left-center)
    const benchGroup = new THREE.Group();
    benchGroup.position.set(-2.4, 0, -0.3);
    const darkMetal = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.32 }));
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 }));
    const esdMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.85 }));

    const tableTop = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(2.4, 0.1, 1.25, 0.08, 0.015, 4)),
      woodMat,
    );
    tableTop.position.y = 0.85;
    const matPad = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(1.75, 0.02, 0.92, 0.04, 0.004, 4)),
      esdMat,
    );
    matPad.position.set(-0.1, 0.91, 0.04);
    [
      [-1.08, -0.52],
      [1.08, -0.52],
      [-1.08, 0.52],
      [1.08, 0.52],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.045, 0.042, 0.85, 10)),
        darkMetal,
      );
      leg.position.set(lx, 0.425, lz);
      benchGroup.add(leg);
    });

    // Workbench props: Diagnostic monitor, Solder station, Device under lamp
    const monScreen = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.75, 0.44, 0.04, 0.03, 0.008, 4)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x0284c7,
          emissiveIntensity: 0.45,
        }),
      ),
    );
    monScreen.position.set(-0.55, 1.22, -0.38);
    const monStand = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.04, 0.08, 0.3, 12)), darkMetal);
    monStand.position.set(-0.55, 1.0, -0.4);

    const solderBox = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.28, 0.18, 0.24, 0.03, 0.01, 4)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })),
    );
    solderBox.position.set(0.82, 0.99, -0.25);

    const dmmProp = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.2, 0.06, 0.28, 0.025, 0.008, 4)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })),
    );
    dmmProp.position.set(0.45, 0.94, 0.18);

    const samplePhone = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.22, 0.03, 0.38, 0.03, 0.005, 4)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x064e3b, emissiveIntensity: 0.4 })),
    );
    samplePhone.position.set(-0.08, 0.935, 0.06);

    // Interactive invisible hit volume + floating marker ring for workbench
    const benchHit = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.5, 1.4, 1.4)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    benchHit.position.y = 0.85;
    benchHit.userData.interactKind = 'workbench';
    this.interactMeshes.push(benchHit);

    this.workbenchBeacon = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.18, 0.24, 24)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        }),
      ),
    );
    this.workbenchBeacon.rotation.x = -Math.PI / 2;
    this.workbenchBeacon.position.set(-0.08, 0.96, 0.06);

    benchGroup.add(
      tableTop,
      matPad,
      monScreen,
      monStand,
      solderBox,
      dmmProp,
      samplePhone,
      benchHit,
      this.workbenchBeacon,
    );
    this.scene.add(benchGroup);
    this.colliders.push({ minX: -3.75, maxX: -1.05, minZ: -1.05, maxZ: 0.45 });

    // 2B. Ergonomic Technician Rolling Chair in front of Workbench
    this.benchChairGroup = new THREE.Group();
    this.benchChairGroup.position.copy(this.benchChairPos);
    this.benchChairGroup.rotation.y = 0.14;

    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 }),
    );
    const cushionMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x161d29, metalness: 0.08, roughness: 0.72 }),
    );
    const cushionTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.25, roughness: 0.5 }),
    );

    // 5-star caster base + 5 dual-wheel casters flush on y = 0
    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.06, 12)),
      chromeMat,
    );
    hub.position.y = 0.07;
    this.benchChairGroup.add(hub);

    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        this.trackGeo(createPillBarGeo(0.28, 0.026, 0.036, 4)),
        chromeMat,
      );
      spoke.position.set(Math.cos(ang) * 0.14, 0.06, Math.sin(ang) * 0.14);
      spoke.rotation.y = -ang;
      this.benchChairGroup.add(spoke);

      const wheel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.036, 10)),
        darkMetal,
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.rotation.y = -ang + Math.PI / 2;
      wheel.position.set(Math.cos(ang) * 0.27, 0.028, Math.sin(ang) * 0.27);
      this.benchChairGroup.add(wheel);
    }

    // Pneumatic gas-lift cylinder + height lever
    const liftCylinder = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.36, 12)),
      chromeMat,
    );
    liftCylinder.position.y = 0.25;
    const seatBracket = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.24, 0.04, 0.24, 0.03, 0.008, 3)),
      darkMetal,
    );
    seatBracket.position.y = 0.43;
    const heightLever = new THREE.Mesh(
      this.trackGeo(createPillBarGeo(0.16, 0.012, 0.028, 3)),
      darkMetal,
    );
    heightLever.position.set(0.14, 0.42, 0.02);
    this.benchChairGroup.add(liftCylinder, seatBracket, heightLever);

    // Contoured seat cushion + subtle amber accent strip
    const seatCushion = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.5, 0.085, 0.48, 0.08, 0.018, 4)),
      cushionMat,
    );
    seatCushion.position.y = 0.485;
    const seatTrim = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.51, 0.018, 0.49, 0.08, 0.005, 4)),
      cushionTrimMat,
    );
    seatTrim.position.y = 0.455;
    this.benchChairGroup.add(seatCushion, seatTrim);

    // Left & Right ergonomic armrests
    [-0.27, 0.27].forEach((ax) => {
      const post = new THREE.Mesh(
        this.trackGeo(createPillBarGeo(0.18, 0.024, 0.042, 3)),
        darkMetal,
      );
      post.rotation.z = Math.PI / 2;
      post.position.set(ax, 0.56, 0.03);
      const pad = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(0.065, 0.03, 0.26, 0.02, 0.008, 3)),
        cushionMat,
      );
      pad.position.set(ax, 0.65, 0.01);
      this.benchChairGroup.add(post, pad);
    });

    // Curved spine + connecting arm + high-back ergonomic backrest (chair sits on +Z facing workbench -Z, so backrest is at +Z)
    const spineArm = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.06, 0.028, 0.18, 0.012, 0.005, 3)),
      chromeMat,
    );
    spineArm.position.set(0, 0.432, 0.165);

    const spine = new THREE.Mesh(
      this.trackGeo(createPillBarGeo(0.46, 0.028, 0.056, 4)),
      chromeMat,
    );
    spine.rotation.z = Math.PI / 2;
    spine.rotation.x = 0.1;
    spine.position.set(0, 0.66, 0.245);

    const backrest = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.44, 0.46, 0.07, 0.07, 0.015, 4)),
      cushionMat,
    );
    backrest.position.set(0, 0.85, 0.235);
    backrest.rotation.x = 0.1;

    const lumbarPad = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.32, 0.11, 0.035, 0.03, 0.008, 3)),
      cushionTrimMat,
    );
    lumbarPad.position.set(0, 0.69, 0.195);
    lumbarPad.rotation.x = 0.08;
    this.benchChairGroup.add(spineArm, spine, backrest, lumbarPad);

    // Invisible interaction hit box for chair + subtle floor beacon
    const chairHit = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.75, 1.15, 0.75)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    chairHit.position.y = 0.58;
    chairHit.userData.interactKind = 'workbench_chair';
    this.interactMeshes.push(chairHit);

    this.chairBeacon = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.14, 0.2, 24)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        }),
      ),
    );
    this.chairBeacon.rotation.x = -Math.PI / 2;
    this.chairBeacon.position.set(0, 0.535, 0);

    this.benchChairGroup.add(chairHit, this.chairBeacon);
    this.benchChairGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj !== chairHit && obj !== this.chairBeacon) {
        const allowChairShadow = this.renderer.shadowMap.enabled;
        obj.castShadow = allowChairShadow;
        obj.receiveShadow = allowChairShadow;
      }
    });
    this.scene.add(this.benchChairGroup);
    this.colliders.push({ minX: -2.84, maxX: -2.06, minZ: 0.48, maxZ: 1.06 });

    // Articulated Player Technician Avatar (revealed during third-person cinematic walk & sit!)
    this.playerAvatar = this.buildArticulatedHumanRig({
      nameSeed: 'Technician zer0 Master',
      shirtHex: 0x1e293b,
      pantsHex: 0x1e3a5f,
      skinHex: 0xe0ac69,
      hairHex: 0x111827,
      accentHex: 0xf59e0b,
      hasGlasses: false,
      hasCap: false,
      isFemale: false,
      isTechnician: true,
      castShadow: true,
    });
    this.playerAvatar.root.visible = false;
    this.scene.add(this.playerAvatar.root);

    // Pegboard behind left wall next to workbench
    const pegboard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, 1.4, 2.6)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })),
    );
    pegboard.position.set(-4.98, 1.75, -0.3);
    this.scene.add(pegboard);

    // 3. Service Counter + Shop QR Standee (right-front near doorway)
    const counterGroup = new THREE.Group();
    counterGroup.position.set(1.9, 0, -1.55);
    const counterBody = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(2.1, 0.98, 0.82, 0.07, 0.015, 4)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })),
    );
    counterBody.position.y = 0.49;
    const counterTop = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(2.22, 0.07, 0.94, 0.08, 0.014, 4)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45 })),
    );
    counterTop.position.y = 1.01;

    // QR Code Standee on counter!
    const qrStandBase = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.24, 0.03, 0.16, 0.025, 0.005, 4)),
      darkMetal,
    );
    qrStandBase.position.set(-0.52, 1.06, -0.15);
    const qrTex = this.trackTex(createQrStandeeTexture());
    const qrCard = new THREE.Mesh(
      this.trackGeo(createChamferedBlockGeo(0.22, 0.28, 0.02, 0.004)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: qrTex, roughness: 0.3 })),
    );
    qrCard.position.set(-0.52, 1.2, -0.15);
    qrCard.rotation.x = -0.18;

    // Sleek compact POS Terminal (dark aluminum bezel + recessed display, positioned neatly on counter edge)
    const posStand = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.025, 0.055, 0.14, 10)),
      darkMetal,
    );
    posStand.position.set(0.58, 1.11, -0.14);
    const posFrame = new THREE.Mesh(
      this.trackGeo(createChamferedBlockGeo(0.32, 0.22, 0.028, 0.006)),
      darkMetal,
    );
    posFrame.position.set(0.58, 1.24, -0.14);
    posFrame.rotation.y = -0.35;
    const posMonitor = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.28, 0.18)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0b1628,
          emissive: 0x0284c7,
          emissiveIntensity: 0.28,
        }),
      ),
    );
    posMonitor.position.set(0.574, 1.24, -0.125);
    posMonitor.rotation.y = -0.35;

    const counterHit = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.3, 1.5, 1.2)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    counterHit.position.y = 0.9;
    counterHit.userData.interactKind = 'counter';
    this.interactMeshes.push(counterHit);

    this.counterBeacon = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.16, 0.22, 24)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        }),
      ),
    );
    this.counterBeacon.rotation.x = -Math.PI / 2;
    this.counterBeacon.position.set(0, 1.06, 0);

    counterGroup.add(counterBody, counterTop, qrStandBase, qrCard, posStand, posFrame, posMonitor, counterHit, this.counterBeacon);
    this.scene.add(counterGroup);
    this.colliders.push({ minX: 0.72, maxX: 3.08, minZ: -2.08, maxZ: -1.02 });

    // 4. 3-Zone Check Supply Bay along the Right Wall (Soldering · Cleaning · Components)
    const supplyBannerTex = this.trackTex(
      createSupplyBaySignTexture('CHECK SUPPLY', 'MEMATERI · PEMBERSIHAN · KOMPONEN', '#38bdf8'),
    );
    const supplyBanner = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, 0.44, 3.6)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: supplyBannerTex, roughness: 0.35 })),
    );
    supplyBanner.position.set(4.95, 2.86, 0.78);
    this.scene.add(supplyBanner);

    const frameMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 }),
    );
    const silverMetalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 }),
    );
    const copperSpoolMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.7, roughness: 0.3 }),
    );
    const whiteBottleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 }),
    );

    const baySpecs: Array<{
      kind: 'supply_soldering' | 'supply_cleaning' | 'supply_components';
      z: number;
      title: string;
      sub: string;
      accent: string;
      accentHex: number;
    }> = [
      {
        kind: 'supply_soldering',
        z: -0.65,
        title: 'BAHAN MEMATERI',
        sub: 'TIMAH · FLUKS · WICK',
        accent: '#f59e0b',
        accentHex: 0xf59e0b,
      },
      {
        kind: 'supply_cleaning',
        z: 0.78,
        title: 'PEMBERSIHAN',
        sub: 'IPA 99% · BERUS ESD',
        accent: '#14b8a6',
        accentHex: 0x14b8a6,
      },
      {
        kind: 'supply_components',
        z: 2.22,
        title: 'KOMPONEN',
        sub: 'BATERI · CAP · SMD',
        accent: '#38bdf8',
        accentHex: 0x38bdf8,
      },
    ];

    baySpecs.forEach((bay) => {
      const rack = new THREE.Group();
      rack.position.set(4.42, 0, bay.z);

      // Upright corner posts
      [
        [-0.32, -0.58],
        [0.32, -0.58],
        [-0.32, 0.58],
        [0.32, 0.58],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 2.25, 0.05)), frameMat);
        post.position.set(px, 1.125, pz);
        rack.add(post);
      });

      // 3 Shelves
      [0.36, 1.0, 1.66].forEach((sy) => {
        const shelf = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.72, 0.05, 1.24)), frameMat);
        shelf.position.y = sy;
        rack.add(shelf);
      });

      // Bay top header signboard facing the player (-X direction)
      const signTex = this.trackTex(createSupplyBaySignTexture(bay.title, bay.sub, bay.accent));
      const signPlate = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.06, 0.34, 1.18)),
        this.trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.3 })),
      );
      signPlate.position.set(-0.34, 2.18, 0);
      rack.add(signPlate);

      // Floor zone strip in front of each rack
      const floorLine = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.28, 1.12)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            color: bay.accentHex,
            transparent: true,
            opacity: 0.36,
          }),
        ),
      );
      floorLine.rotation.x = -Math.PI / 2;
      floorLine.position.set(-0.62, 0.012, 0);
      rack.add(floorLine);

      // Visual Props specific to each supply section!
      if (bay.kind === 'supply_soldering') {
        // Solder wire spools on middle shelf
        [-0.32, 0.02].forEach((sz) => {
          const spool = new THREE.Mesh(
            this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 14)),
            this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 })),
          );
          spool.position.set(-0.04, 1.11, sz);
          const tin = new THREE.Mesh(
            this.trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 14)),
            silverMetalMat,
          );
          tin.position.set(-0.04, 1.11, sz);
          rack.add(spool, tin);
        });
        // Brass wool cleaner cup & flux jars
        const brassCup = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.09, 0.08, 0.11, 14)),
          copperSpoolMat,
        );
        brassCup.position.set(0.02, 1.08, 0.34);
        rack.add(brassCup);

        // Upper shelf: thermal paste syringes & solder wick reels
        [-0.28, 0.05, 0.34].forEach((sz, idx) => {
          const box = new THREE.Mesh(
            this.trackGeo(createRoundedSlabGeo(0.22, 0.14, 0.22, 0.025, 0.008, 4)),
            this.trackMat(
              new THREE.MeshStandardMaterial({
                color: idx === 0 ? 0xf59e0b : idx === 1 ? 0x0284c7 : 0xd97706,
                roughness: 0.5,
              }),
            ),
          );
          box.position.set(0, 1.76, sz);
          rack.add(box);
        });
        // Lower shelf storage crate
        const lowerCrate = new THREE.Mesh(
          this.trackGeo(createRoundedSlabGeo(0.5, 0.28, 0.92, 0.04, 0.012, 4)),
          this.trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })),
        );
        lowerCrate.position.set(0, 0.52, 0);
        rack.add(lowerCrate);
      } else if (bay.kind === 'supply_cleaning') {
        // Middle shelf: IPA 99% blue & white spray bottles
        [-0.36, -0.1, 0.16].forEach((sz, idx) => {
          const bottle = new THREE.Mesh(
            this.trackGeo(new THREE.CylinderGeometry(0.075, 0.08, 0.26, 12)),
            this.trackMat(
              new THREE.MeshStandardMaterial({
                color: idx === 1 ? 0x0ea5e9 : 0x14b8a6,
                roughness: 0.35,
              }),
            ),
          );
          bottle.position.set(-0.04, 1.16, sz);
          const cap = new THREE.Mesh(
            this.trackGeo(new THREE.CylinderGeometry(0.032, 0.042, 0.07, 10)),
            whiteBottleMat,
          );
          cap.position.set(-0.04, 1.32, sz);
          rack.add(bottle, cap);
        });
        // Lint-free wipe box on top shelf + ESD brush jar
        const wipeBox = new THREE.Mesh(
          this.trackGeo(createRoundedSlabGeo(0.32, 0.18, 0.42, 0.03, 0.01, 4)),
          whiteBottleMat,
        );
        wipeBox.position.set(0, 1.78, -0.2);
        const brushCup = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 12)),
          this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 })),
        );
        brushCup.position.set(0, 1.77, 0.28);
        rack.add(wipeBox, brushCup);

        const lowerCrate = new THREE.Mesh(
          this.trackGeo(createRoundedSlabGeo(0.5, 0.28, 0.92, 0.04, 0.012, 4)),
          this.trackMat(new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.6 })),
        );
        lowerCrate.position.set(0, 0.52, 0);
        rack.add(lowerCrate);
      } else {
        // Components: Multi-bin ESD drawers on shelves
        [0.49, 1.14, 1.8].forEach((sy, sIdx) => {
          [-0.36, 0.0, 0.36].forEach((bz, bIdx) => {
            const binColor = [0x0284c7, 0x2563eb, 0x059669, 0xd97706][(sIdx + bIdx) % 4];
            const bin = new THREE.Mesh(
              this.trackGeo(createRoundedSlabGeo(0.5, 0.22, 0.3, 0.03, 0.01, 4)),
              this.trackMat(new THREE.MeshStandardMaterial({ color: binColor, roughness: 0.52 })),
            );
            bin.position.set(-0.02, sy, bz);
            rack.add(bin);
          });
        });
      }

      const hitVol = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.05, 2.4, 1.3)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
      );
      hitVol.position.y = 1.2;
      hitVol.userData.interactKind = bay.kind;
      this.interactMeshes.push(hitVol);

      const beacon = new THREE.Mesh(
        this.trackGeo(new THREE.RingGeometry(0.12, 0.18, 20)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            color: bay.accentHex,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
          }),
        ),
      );
      beacon.rotation.y = -Math.PI / 2;
      beacon.position.set(-0.42, 1.38, 0);
      this.supplyBeacons.push(beacon);

      // Hinged translucent cabinet doors (swing open when player approaches, close when stepping back)
      const doorMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xdbeafe,
          roughness: 0.14,
          metalness: 0.08,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
        }),
      );
      const doorFrameMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: bay.accentHex,
          roughness: 0.35,
          metalness: 0.65,
        }),
      );
      const makeDoorLeaf = (hingeZ: number, spanSign: 1 | -1) => {
        const pivot = new THREE.Group();
        pivot.position.set(-0.33, 1.02, hingeZ);
        const leafGlass = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.024, 1.62, 0.56)),
          doorMat,
        );
        leafGlass.position.set(0, 0, spanSign * 0.28);
        const handle = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.036, 0.22, 0.03)),
          doorFrameMat,
        );
        handle.position.set(-0.022, 0, spanSign * 0.51);
        pivot.add(leafGlass, handle);
        rack.add(pivot);
        return pivot;
      };
      const leftDoorPivot = makeDoorLeaf(-0.56, 1);
      const rightDoorPivot = makeDoorLeaf(0.56, -1);
      this.supplyCabinetDoors.push({
        kind: bay.kind,
        posZ: bay.z,
        leftPivot: leftDoorPivot,
        rightPivot: rightDoorPivot,
        openAmount: 0,
      });

      rack.add(hitVol, beacon);
      this.scene.add(rack);
    });

    this.colliders.push({ minX: 3.92, maxX: 5.0, minZ: -1.35, maxZ: 2.95 });

    // 5. Waiting Bench (front-left near window)
    const benchSeat = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.7, 0.1, 0.55)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })),
    );
    benchSeat.position.set(-3.4, 0.48, -2.95);
    this.scene.add(benchSeat);
    this.colliders.push({ minX: -4.35, maxX: -2.45, minZ: -3.35, maxZ: -2.55 });

    // ==============================================
    // 6. VISIBLE CITY EXTERIOR OUTSIDE THE WORKSHOP!
    // ==============================================
    // Sidewalk & Curb
    const sidewalk = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(64, 0.14, 3.8)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })),
    );
    sidewalk.position.set(0, -0.04, -5.85);
    this.scene.add(sidewalk);

    // Asphalt Road
    const road = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(76, 8.6)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 })),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.09, -12.0);
    this.scene.add(road);

    // Dashed Lane Markings
    const laneMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    for (let lx = -30; lx <= 30; lx += 3.6) {
      const dash = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1.7, 0.16)), laneMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(lx, -0.075, -12.0);
      this.scene.add(dash);
    }

    // Opposite Sidewalk
    const farSidewalk = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(76, 0.16, 40)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 })),
    );
    farSidewalk.position.set(0, -0.04, -36.0);
    this.scene.add(farSidewalk);

    // Streetlamps with warm glowing globes
    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.3 }));
    const lampBulbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfbbf24,
        emissiveIntensity: 2.2,
      }),
    );
    [-9, -2.5, 4.5, 11.5].forEach((px) => {
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 8)), poleMat);
      pole.position.set(px, 2.0, -7.2);
      const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.1, 0.08, 0.9)), poleMat);
      arm.position.set(px, 4.05, -7.6);
      const bulb = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.36)), lampBulbMat);
      bulb.position.set(px, 3.98, -7.95);
      this.scene.add(pole, arm, bulb);
    });

    // City Skyline Buildings across the street (composite towers + lit window facades)
    const buildingSpecs = [
      { x: -16, z: -23, w: 6.4, h: 16, d: 5.5, accent: '#38bdf8', seed: 11 },
      { x: -9.5, z: -21, w: 5.0, h: 11.5, d: 4.8, accent: '#fbbf24', seed: 23 },
      { x: -3.2, z: -22.5, w: 5.8, h: 19.5, d: 5.5, accent: '#34d399', seed: 37 },
      { x: 3.4, z: -20.5, w: 5.2, h: 13.0, d: 5.0, accent: '#f472b6', seed: 49 },
      { x: 10.2, z: -23.5, w: 6.8, h: 21.0, d: 6.0, accent: '#60a5fa', seed: 61 },
      { x: 17.5, z: -21.5, w: 5.5, h: 14.0, d: 5.2, accent: '#f59e0b', seed: 73 },
      // Second background skyline row
      { x: -12, z: -33, w: 7.5, h: 26, d: 7, accent: '#38bdf8', seed: 83 },
      { x: 0, z: -35, w: 8.2, h: 30, d: 7.5, accent: '#a78bfa', seed: 97 },
      { x: 12.5, z: -32, w: 7.0, h: 24, d: 7, accent: '#fbbf24', seed: 109 },
    ];

    buildingSpecs.forEach((b) => {
      const facadeTex = this.trackTex(createWindowFacadeTexture(b.seed, b.accent));
      const bMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: facadeTex,
          emissiveMap: facadeTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.42,
          roughness: 0.65,
        }),
      );
      const tower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(b.w, b.h, b.d)), bMat);
      tower.position.set(b.x, b.h * 0.5 - 0.1, b.z);
      this.scene.add(tower);

      // Rooftop cap + blinking-free beacon
      const crown = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(b.w * 0.65, 0.8, b.d * 0.65)),
        trimMat,
      );
      crown.position.set(b.x, b.h + 0.3, b.z);
      this.scene.add(crown);

      // Street-level neon awning sign on front buildings
      if (b.z > -26) {
        const neonSign = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(b.w * 0.62, 0.55, 0.25)),
          this.trackMat(
            new THREE.MeshStandardMaterial({
              color: b.accent,
              emissive: b.accent,
              emissiveIntensity: 1.4,
            }),
          ),
        );
        neonSign.position.set(b.x, 3.1, b.z + b.d * 0.5 + 0.12);
        this.scene.add(neonSign);
      }
    });

    // Animated City Vehicles passing outside
    const carColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0xe2e8f0, 0x10b981];
    const headLightMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
    );
    const tailLightMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    );

    const wheelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.12 }),
    );
    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 14));
    wheelGeo.rotateX(Math.PI / 2);

    for (let i = 0; i < 6; i++) {
      const car = new THREE.Group();
      const bodyColor = carColors[i % carColors.length];
      const carMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.55, roughness: 0.32 }),
      );
      const chassis = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(2.3, 0.52, 1.05, 0.14, 0.04, 4)),
        carMat,
      );
      chassis.position.y = 0.44;
      const cabin = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(1.25, 0.42, 0.9, 0.12, 0.04, 4)),
        carMat,
      );
      cabin.position.set(-0.1, 0.86, 0);

      for (const [wx, wz] of [
        [-0.72, -0.52],
        [0.72, -0.52],
        [-0.72, 0.52],
        [0.72, 0.52],
      ]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(wx, 0.2, wz);
        car.add(wheel);
      }

      const dir = i % 2 === 0 ? 1 : -1;
      const frontX = dir > 0 ? 1.15 : -1.15;
      const backX = -frontX;

      [-0.36, 0.36].forEach((lz) => {
        const hl = new THREE.Mesh(
          this.trackGeo(createChamferedBlockGeo(0.05, 0.12, 0.18, 0.01)),
          headLightMat,
        );
        hl.position.set(frontX, 0.44, lz);
        const tl = new THREE.Mesh(
          this.trackGeo(createChamferedBlockGeo(0.05, 0.12, 0.18, 0.01)),
          tailLightMat,
        );
        tl.position.set(backX, 0.46, lz);
        car.add(hl, tl);
      });

      car.add(chassis, cabin);
      const laneZ = dir > 0 ? -9.8 : -14.1;
      const startX = -26 + i * 9.5;
      car.position.set(startX, -0.06, laneZ);
      this.scene.add(car);

      this.traffic.push({
        mesh: car,
        laneZ,
        speed: dir * (4.2 + (i % 3) * 1.4),
        minX: -32,
        maxX: 32,
      });
    }
  }

  private buildArticulatedHumanRig(opts: {
    nameSeed: string;
    shirtHex: number;
    pantsHex: number;
    skinHex: number;
    hairHex: number;
    accentHex: number;
    hasGlasses: boolean;
    hasCap: boolean;
    isFemale: boolean;
    isTechnician: boolean;
    castShadow?: boolean;
  }): ArticulatedHumanRig {
    const seed = hashStringSeed(opts.nameSeed);
    const root = new THREE.Group();
    const localGeos: THREE.BufferGeometry[] = [];
    const localMats: THREE.Material[] = [];
    const localTexs: THREE.Texture[] = [];
    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      localGeos.push(g);
      return this.trackGeo(g);
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      localMats.push(m);
      return this.trackMat(m);
    };
    const regTex = <T extends THREE.Texture>(t: T): T => {
      localTexs.push(t);
      return this.trackTex(t);
    };

    const faceTex = regTex(
      createRealisticFaceTexture({
        skinHex: opts.skinHex,
        hairHex: opts.hairHex,
        accentHex: opts.accentHex,
        isFemale: opts.isFemale,
        isTechnician: opts.isTechnician,
        seed,
      }),
    );
    const shirtTex = regTex(
      createClothingShirtTexture({
        shirtHex: opts.shirtHex,
        accentHex: opts.accentHex,
        isTechnician: opts.isTechnician,
        isFemale: opts.isFemale,
      }),
    );
    const pantsTex = regTex(createClothingPantsTexture(opts.pantsHex));
    const limbSkinTex = regTex(createLimbSkinTexture(opts.skinHex));
    const shoeTex = regTex(createShoeTexture(opts.accentHex));

    const faceMat = regMat(
      new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.56, metalness: 0.02 }),
    );
    const limbSkinMat = regMat(
      new THREE.MeshStandardMaterial({ map: limbSkinTex, roughness: 0.6, metalness: 0.02 }),
    );
    const shirtMat = regMat(
      new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.78 }),
    );
    const pantsMat = regMat(
      new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.84 }),
    );
    const hairMat = regMat(
      new THREE.MeshStandardMaterial({ color: opts.hairHex, roughness: 0.82 }),
    );
    const shoeMat = regMat(
      new THREE.MeshStandardMaterial({ map: shoeTex, roughness: 0.68 }),
    );
    const darkTrimMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.25 }),
    );
    const boxMat = regMat(
      new THREE.MeshStandardMaterial({ color: opts.accentHex, roughness: 0.42, metalness: 0.15 }),
    );

    const hipsGroup = new THREE.Group();
    hipsGroup.position.set(0, 0.88, 0);
    root.add(hipsGroup);

    // Legs (hip -> thigh -> knee -> shin -> sneaker)
    const thighGeo = regGeo(new THREE.CapsuleGeometry(0.072, 0.24, 6, 12));
    const shinGeo = regGeo(new THREE.CapsuleGeometry(0.06, 0.24, 6, 12));
    const shoeGeo = regGeo(createRoundedSlabGeo(0.115, 0.082, 0.235, 0.032, 0.01, 4));

    const buildLeg = (sideX: number) => {
      const hip = new THREE.Group();
      hip.position.set(sideX, 0, 0);
      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.set(0, -0.2, 0);
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.4, 0);
      const shin = new THREE.Mesh(shinGeo, pantsMat);
      shin.position.set(0, -0.19, 0);
      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.position.set(0, -0.432, 0.042);
      knee.add(shin, shoe);
      hip.add(knee);
      hipsGroup.add(hip);
      return { hip, knee };
    };

    const leftLegRig = buildLeg(-0.1);
    const rightLegRig = buildLeg(0.1);

    // Torso, Waist, Collar & Neck
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.02, 0);
    hipsGroup.add(torsoGroup);

    const belt = new THREE.Mesh(
      regGeo(createRoundedSlabGeo(0.39, 0.095, 0.225, 0.042, 0.015, 4)),
      pantsMat,
    );
    belt.position.set(0, 0.04, 0);

    const torsoWidth = opts.isFemale ? 0.39 : 0.43;
    const torsoDepth = opts.isFemale ? 0.22 : 0.245;
    const torso = new THREE.Mesh(
      regGeo(createRoundedSlabGeo(torsoWidth, 0.48, torsoDepth, 0.072, 0.024, 4)),
      shirtMat,
    );
    torso.position.set(0, 0.29, 0);

    const collarRing = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.082, 0.115, 0.055, 14)),
      shirtMat,
    );
    collarRing.position.set(0, 0.52, 0.005);

    const neck = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.055, 0.064, 0.13, 14)),
      limbSkinMat,
    );
    neck.position.set(0, 0.565, 0.005);

    torsoGroup.add(belt, torso, collarRing, neck);

    // Head with Realistic Face CanvasTexture + Sculpted Anatomical Head Mesh (jawline, chin, cheekbones, brow)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.675, 0.008);
    torsoGroup.add(headGroup);

    const headGeo = regGeo(
      new THREE.SphereGeometry(0.152, 32, 24, -Math.PI / 2, Math.PI * 2),
    );
    const posAttr = headGeo.attributes.position;
    const jawSlim = opts.isFemale ? 0.84 : 0.92;
    for (let i = 0; i < posAttr.count; i++) {
      let vx = posAttr.getX(i);
      let vy = posAttr.getY(i);
      let vz = posAttr.getZ(i);

      const ny = vy / 0.152; // -1 chin .. +1 crown
      const nz = vz / 0.152;
      const nx = vx / 0.152;

      // Elongate vertical human cranial oval slightly
      vy *= 1.13;

      // Flatten lateral temple planes slightly (humans are narrower across temples than depth)
      vx *= 0.88;

      if (ny > 0.12) {
        // Cranium & forehead taper gently toward crown, fuller occipital back
        const tUp = (ny - 0.12) / 0.88;
        if (nz > 0) {
          vz *= 1 - tUp * 0.12;
        } else {
          vz *= 1 + Math.sin(tUp * Math.PI) * 0.06;
        }
      } else {
        // Lower face: cheekbone -> hollow -> tapered mandible jawline & defined chin
        const tDown = Math.min(1, (-ny + 0.12) / 1.12);
        // Width tapers clearly toward chin (eliminates round ball look!)
        const widthFactor =
          ny > -0.25
            ? 1.0 - tDown * 0.16
            : jawSlim - Math.pow((tDown - 0.33) / 0.67, 1.35) * (opts.isFemale ? 0.34 : 0.25);
        vx *= Math.max(0.45, widthFactor);

        // Front chin protrudes slightly forward while sides recede into jaw
        if (nz > 0.2) {
          const chinFocus = Math.max(0, 1 - Math.abs(nx) * 2.1);
          vz += tDown * chinFocus * 0.022;
        } else {
          // Under-jaw taper at back/sides
          vz *= 1 - tDown * 0.18;
        }
      }

      // Zygomatic cheekbone flare (just below eye level, forward sides)
      if (ny > -0.28 && ny < 0.08 && nz > 0.25 && Math.abs(nx) > 0.25) {
        const cheekBell =
          Math.exp(-Math.pow((ny + 0.1) / 0.16, 2)) *
          Math.exp(-Math.pow((Math.abs(nx) - 0.56) / 0.26, 2));
        vx += Math.sign(vx) * cheekBell * 0.011;
        vz += cheekBell * 0.012;
      }

      // Subtle brow ridge & orbital socket recess on front face
      if (nz > 0.55) {
        const browBell =
          Math.exp(-Math.pow((ny - 0.22) / 0.11, 2)) *
          Math.exp(-Math.pow(nx / 0.55, 2));
        vz += browBell * 0.009;

        const eyeSocket =
          Math.exp(-Math.pow((ny - 0.04) / 0.12, 2)) *
          Math.exp(-Math.pow((Math.abs(nx) - 0.3) / 0.18, 2));
        vz -= eyeSocket * 0.008;
      }

      posAttr.setXYZ(i, vx, vy, vz);
    }
    headGeo.computeVertexNormals();

    const headMesh = new THREE.Mesh(headGeo, faceMat);
    headGroup.add(headMesh);

    // Sculpted anatomical nose (bridge + tip + nostrils base, not a round blob)
    const noseGroup = new THREE.Group();
    const noseBridge = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.0065, 0.0125, 0.046, 6)),
      limbSkinMat,
    );
    noseBridge.scale.set(0.75, 1, 1.15);
    noseBridge.position.set(0, -0.006, 0.144);
    noseBridge.rotation.x = 0.32;
    const noseTip = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.0115, 10, 8)),
      limbSkinMat,
    );
    noseTip.scale.set(0.95, 0.78, 1.08);
    noseTip.position.set(0, -0.029, 0.154);
    noseGroup.add(noseBridge, noseTip);
    headGroup.add(noseGroup);

    // Contoured human ears (angled auricle silhouette instead of spheres)
    const earGeo = regGeo(new THREE.CylinderGeometry(0.017, 0.013, 0.042, 10));
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(earGeo, limbSkinMat);
      ear.scale.set(0.36, 1.0, 0.68);
      ear.position.set(side * 0.132, -0.01, -0.012);
      ear.rotation.z = side * -0.14;
      ear.rotation.y = side * 0.24;
      headGroup.add(ear);
    });

    if (opts.hasCap) {
      const capCrown = new THREE.Mesh(
        regGeo(new THREE.SphereGeometry(0.162, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)),
        boxMat,
      );
      capCrown.scale.set(0.89, 1.07, 1.01);
      capCrown.position.set(0, 0.036, -0.008);
      const capBrim = new THREE.Mesh(
        regGeo(createRoundedSlabGeo(0.23, 0.024, 0.145, 0.04, 0.008, 4)),
        darkTrimMat,
      );
      capBrim.position.set(0, 0.082, 0.126);
      capBrim.rotation.x = 0.12;
      headGroup.add(capCrown, capBrim);
    } else {
      const hairCap = new THREE.Mesh(
        regGeo(new THREE.SphereGeometry(0.16, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
        hairMat,
      );
      hairCap.scale.set(0.89, 1.08, 1.01);
      hairCap.position.set(0, 0.034, -0.008);

      const frontHair = new THREE.Mesh(
        regGeo(createRoundedSlabGeo(0.205, 0.052, 0.09, 0.032, 0.014, 3)),
        hairMat,
      );
      frontHair.position.set(0, 0.126, 0.088);
      frontHair.rotation.x = 0.34;
      headGroup.add(hairCap, frontHair);

      if (opts.isFemale) {
        const backHair = new THREE.Mesh(
          regGeo(createRoundedSlabGeo(0.245, 0.28, 0.115, 0.055, 0.022, 4)),
          hairMat,
        );
        backHair.position.set(0, -0.062, -0.098);
        headGroup.add(backHair);
      }
    }

    if (opts.hasGlasses) {
      const lensMat = regMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.24,
          roughness: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const addRoundedRectPath = (
        path: THREE.Path,
        w: number,
        h: number,
        r: number,
      ) => {
        const hw = w * 0.5;
        const hh = h * 0.5;
        path.moveTo(-hw + r, -hh);
        path.lineTo(hw - r, -hh);
        path.quadraticCurveTo(hw, -hh, hw, -hh + r);
        path.lineTo(hw, hh - r);
        path.quadraticCurveTo(hw, hh, hw - r, hh);
        path.lineTo(-hw + r, hh);
        path.quadraticCurveTo(-hw, hh, -hw, hh - r);
        path.lineTo(-hw, -hh + r);
        path.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
      };
      const frameShape = new THREE.Shape();
      addRoundedRectPath(frameShape, 0.08, 0.048, 0.011);
      const innerHole = new THREE.Path();
      addRoundedRectPath(innerHole, 0.064, 0.033, 0.007);
      frameShape.holes.push(innerHole);

      const frameGeo = regGeo(
        new THREE.ExtrudeGeometry(frameShape, {
          depth: 0.007,
          bevelEnabled: true,
          bevelThickness: 0.0015,
          bevelSize: 0.0015,
          bevelSegments: 2,
          curveSegments: 6,
        }),
      );
      frameGeo.translate(0, 0, -0.0035);

      const lensGeo = regGeo(new THREE.PlaneGeometry(0.064, 0.033));
      const templeGeo = regGeo(createPillBarGeo(0.006, 0.007, 0.155, 3));

      [-0.047, 0.047].forEach((gx) => {
        const side = gx < 0 ? -1 : 1;
        const rim = new THREE.Mesh(frameGeo, darkTrimMat);
        rim.position.set(gx, 0.008, 0.155);
        const lens = new THREE.Mesh(lensGeo, lensMat);
        lens.position.set(gx, 0.008, 0.155);
        const temple = new THREE.Mesh(templeGeo, darkTrimMat);
        temple.position.set(side * 0.106, 0.012, 0.078);
        temple.rotation.y = -side * 0.28;
        headGroup.add(rim, lens, temple);
      });
      const bridge = new THREE.Mesh(
        regGeo(createPillBarGeo(0.026, 0.007, 0.007, 3)),
        darkTrimMat,
      );
      bridge.position.set(0, 0.012, 0.156);
      headGroup.add(bridge);
    }

    // Articulated Arms (shoulder -> short sleeve upper arm -> elbow -> skin forearm + hand)
    const upperArmGeo = regGeo(new THREE.CapsuleGeometry(0.056, 0.15, 6, 12));
    const foreArmGeo = regGeo(new THREE.CapsuleGeometry(0.046, 0.16, 6, 12));
    const handGeo = regGeo(new THREE.SphereGeometry(0.045, 12, 10));

    const buildArm = (sideX: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(sideX, 0.455, 0);
      const upperArm = new THREE.Mesh(upperArmGeo, shirtMat);
      upperArm.position.set(0, -0.105, 0);
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.225, 0);
      const foreArm = new THREE.Mesh(foreArmGeo, limbSkinMat);
      foreArm.position.set(0, -0.105, 0);
      const hand = new THREE.Mesh(handGeo, limbSkinMat);
      hand.scale.set(0.84, 1.12, 0.72);
      hand.position.set(0, -0.235, 0.01);
      elbow.add(foreArm, hand);
      shoulder.add(elbow);
      torsoGroup.add(shoulder);
      return { shoulder, elbow };
    };

    const leftArmRig = buildArm(opts.isFemale ? -0.245 : -0.265);
    const rightArmRig = buildArm(opts.isFemale ? 0.245 : 0.265);

    // Held device parcel inside right hand
    const parcelGroup = new THREE.Group();
    parcelGroup.position.set(-0.04, -0.22, 0.11);
    const parcelBox = new THREE.Mesh(
      regGeo(createRoundedSlabGeo(0.2, 0.055, 0.15, 0.02, 0.006, 4)),
      boxMat,
    );
    const parcelScreen = new THREE.Mesh(
      regGeo(createRoundedSlabGeo(0.15, 0.012, 0.095, 0.015, 0.003, 3)),
      darkTrimMat,
    );
    parcelScreen.position.y = 0.028;
    parcelGroup.add(parcelBox, parcelScreen);
    rightArmRig.elbow.add(parcelGroup);

    if (opts.castShadow && this.renderer?.shadowMap?.enabled) {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
        }
      });
    }

    const disposeResources = () => {
      for (const g of localGeos) {
        g.dispose();
        const idx = this.geometries.indexOf(g);
        if (idx !== -1) this.geometries.splice(idx, 1);
      }
      for (const m of localMats) {
        m.dispose();
        const idx = this.materials.indexOf(m);
        if (idx !== -1) this.materials.splice(idx, 1);
      }
      for (const t of localTexs) {
        t.dispose();
        const idx = this.textures.indexOf(t);
        if (idx !== -1) this.textures.splice(idx, 1);
      }
    };

    return {
      root,
      hipsGroup,
      torsoGroup,
      headGroup,
      leftHip: leftLegRig.hip,
      rightHip: rightLegRig.hip,
      leftKnee: leftLegRig.knee,
      rightKnee: rightLegRig.knee,
      leftShoulder: leftArmRig.shoulder,
      rightShoulder: rightArmRig.shoulder,
      leftElbow: leftArmRig.elbow,
      rightElbow: rightArmRig.elbow,
      parcelGroup,
      disposeResources,
    };
  }

  private createCustomerAvatar(order: CustomerOrder): CustomerAvatarNode {
    const app = order.appearance;
    const isFemale = FEMALE_CUSTOMER_NAMES.has(order.customerName);
    const rig = this.buildArticulatedHumanRig({
      nameSeed: order.customerName + order.id,
      shirtHex: app.shirtHex,
      pantsHex: app.pantsHex,
      skinHex: app.skinHex,
      hairHex: app.hairHex,
      accentHex: app.accentHex,
      hasGlasses: app.hasGlasses,
      hasCap: app.hasCap,
      isFemale,
      isTechnician: false,
    });
    rig.rightShoulder.rotation.x = -0.32;
    rig.rightElbow.rotation.x = -0.55;

    // Invisible interaction collider for customer
    const hitBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.72, 1.75, 0.72)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitBox.position.y = 0.88;
    hitBox.userData.interactKind = 'customer';
    hitBox.userData.customerId = order.id;
    this.interactMeshes.push(hitBox);
    rig.root.add(hitBox);

    // Spawn outside on the city sidewalk so player sees them walk up to the door and enter through it!
    const fromLeftSidewalk = (hashStringSeed(order.id) & 1) === 0;
    const pos = new THREE.Vector3(fromLeftSidewalk ? -2.9 : 4.35, 0.03, -5.25);
    rig.root.position.copy(pos);
    rig.root.rotation.y = fromLeftSidewalk ? Math.PI * 0.45 : -Math.PI * 0.45;
    this.scene.add(rig.root);

    const defaultGoal = new THREE.Vector3(1.88, 0, -2.52);
    return {
      id: order.id,
      order,
      root: rig.root,
      rig,
      pos,
      goal: defaultGoal.clone(),
      waypoints: [
        new THREE.Vector3(1.32, 0.03, -4.85),
        new THREE.Vector3(1.32, 0.015, -3.95),
        new THREE.Vector3(1.32, 0, -2.85),
        defaultGoal.clone(),
      ],
      walkPhase: 0,
      leaving: false,
    };
  }

  private routeCustomerThroughDoor(
    node: CustomerAvatarNode,
    targetSlot: THREE.Vector3,
    leaving: boolean,
  ): void {
    const doorOut = new THREE.Vector3(1.32, 0.03, -4.85);
    const doorFrame = new THREE.Vector3(1.32, 0.015, -3.95);
    const doorIn = new THREE.Vector3(1.32, 0, -2.85);

    node.goal.copy(targetSlot);

    if (leaving) {
      if (node.pos.z > -3.75) {
        // Inside workshop: must exit back through doorway before leaving along sidewalk
        node.waypoints = [doorIn, doorFrame, doorOut, targetSlot.clone()];
      } else if (node.pos.z > -4.6) {
        node.waypoints = [doorOut, targetSlot.clone()];
      } else {
        node.waypoints = [targetSlot.clone()];
      }
      return;
    }

    if (node.pos.z <= -4.45) {
      // On sidewalk outside: walk to doorstep, pass through glass doorway, then to target slot
      node.waypoints = [doorOut, doorFrame, doorIn, targetSlot.clone()];
    } else if (node.pos.z <= -3.45) {
      // Currently passing through doorway: finish stepping inside before turning
      node.waypoints = [doorIn, targetSlot.clone()];
    } else {
      // Already inside workshop: walk cleanly inside to updated slot
      node.waypoints = [targetSlot.clone()];
    }
  }

  public syncCustomers(orders: CustomerOrder[]): void {
    const incomingIds = new Set(orders.map((o) => o.id));

    // Remove or depart customers no longer in queue through the front door
    for (const [id, node] of this.customers.entries()) {
      if (!incomingIds.has(id) && !node.leaving) {
        node.leaving = true;
        const exitRight = (hashStringSeed(node.id) & 2) === 0;
        this.routeCustomerThroughDoor(
          node,
          new THREE.Vector3(exitRight ? 5.2 : -4.4, 0.03, -5.35),
          true,
        );
      }
    }

    const waitingOrders = orders.filter((o) => o.status === 'waiting' || o.status === 'ready_to_pay');
    waitingOrders.forEach((order, index) => {
      const targetSlot =
        index === 0
          ? new THREE.Vector3(1.88, 0, -2.52)
          : new THREE.Vector3(-0.35 - (index - 1) * 0.85, 0, -2.65);

      let node = this.customers.get(order.id);
      if (!node) {
        node = this.createCustomerAvatar(order);
        this.customers.set(order.id, node);
        this.routeCustomerThroughDoor(node, targetSlot, false);
      } else {
        node.order = order;
        node.leaving = false;
        if (node.goal.distanceToSquared(targetSlot) > 0.002) {
          this.routeCustomerThroughDoor(node, targetSlot, false);
        }
      }
    });
    this.renderer.shadowMap.needsUpdate = true;
  }

  public setMoveInput(x: number, z: number): void {
    this.virtualMove.set(THREE.MathUtils.clamp(x, -1, 1), THREE.MathUtils.clamp(z, -1, 1));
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
    const targetRatio = Math.max(this.settings.renderScale < 1 ? 0.75 : 1.0, rawRatio);
    if (Math.abs(this.renderer.getPixelRatio() - targetRatio) > 0.02) {
      this.renderer.setPixelRatio(targetRatio);
    }
  }

  public applySettings(next: RepairSettings): void {
    this.settings = { ...next };
    this.applyEffectivePixelRatio();

    this.scene.environmentIntensity =
      next.graphicsQuality === 'low'
        ? 0.5
        : next.graphicsQuality === 'medium'
          ? 0.72
          : next.graphicsQuality === 'high'
            ? 0.98
            : 1.22;
    this.renderer.toneMappingExposure =
      next.graphicsQuality === 'low'
        ? 0.98
        : next.graphicsQuality === 'medium'
          ? 1.04
          : next.graphicsQuality === 'high'
            ? 1.09
            : 1.14;

    const allowShadows = !this.isSoftwareGl && next.shadowsEnabled && next.graphicsQuality !== 'low';
    this.renderer.shadowMap.enabled = allowShadows;
    this.renderer.shadowMap.autoUpdate = allowShadows;
    this.cityMoon.castShadow = allowShadows;
    // Never cast 6-face cubemap PointLight shadows in walkthrough (prevents GPU stall in High/Ultra)
    this.shopLight.castShadow = false;

    const maxTex = this.renderer.capabilities.maxTextureSize || 2048;
    const targetShadowSize =
      next.graphicsQuality === 'ultra' || next.graphicsQuality === 'high'
        ? Math.min(2048, maxTex)
        : Math.min(1024, maxTex);
    if (this.cityMoon.shadow.mapSize.width !== targetShadowSize) {
      this.cityMoon.shadow.mapSize.set(targetShadowSize, targetShadowSize);
      this.cityMoon.shadow.map?.dispose();
      this.cityMoon.shadow.map = null;
    }
    this.renderer.shadowMap.needsUpdate = allowShadows;
  }

  public triggerPrimaryInteract(): void {
    this.callbacks.onPrimaryInteract?.(this.currentTarget);
  }

  public startSitDownAnimation(
    onComplete: () => void,
    options?: {
      fromCounter?: boolean;
      onPhaseChange?: (phase: WalkSitCinematicPhase) => void;
    },
  ): void {
    if (this.sitAnim?.active) return;
    this.isDragging = false;
    this.lookPointerId = null;
    this.keysPressed.clear();
    this.virtualMove.set(0, 0);
    repairAudio.unlock();

    const distToCounter = Math.hypot(this.playerPos.x - 1.88, this.playerPos.z - -0.74);
    const distToChair = Math.hypot(this.playerPos.x - -2.45, this.playerPos.z - 1.12);
    const useCounterWalk = Boolean(options?.fromCounter) || distToChair > 1.75;

    let startGroundPos: THREE.Vector3;
    if (options?.fromCounter && distToCounter > 1.75) {
      startGroundPos = new THREE.Vector3(1.88, 0, -0.74);
    } else {
      const clampedX = THREE.MathUtils.clamp(this.playerPos.x, -4.1, 4.1);
      const clampedZ = THREE.MathUtils.clamp(this.playerPos.z, -0.82, 3.2);
      startGroundPos = new THREE.Vector3(clampedX, 0, clampedZ);
    }

    const walkCurve = useCounterWalk
      ? new THREE.CatmullRomCurve3([
          startGroundPos.clone(),
          new THREE.Vector3(THREE.MathUtils.lerp(startGroundPos.x, 0.65, 0.55), 0, 0.48),
          new THREE.Vector3(-0.48, 0, 1.18),
          new THREE.Vector3(-1.98, 0, 1.32),
          new THREE.Vector3(-2.45, 0, 1.14),
        ])
      : new THREE.CatmullRomCurve3([
          startGroundPos.clone(),
          new THREE.Vector3(-2.45, 0, 1.14),
        ]);

    // Reveal articulated technician avatar at start position
    this.playerAvatar.root.visible = true;
    this.playerAvatar.root.position.copy(startGroundPos);
    this.playerAvatar.root.rotation.y = useCounterWalk ? Math.PI : Math.PI;
    this.playerAvatar.hipsGroup.position.set(0, 0.88, 0);
    this.playerAvatar.torsoGroup.rotation.set(0, 0, 0);
    this.playerAvatar.headGroup.rotation.set(0, 0, 0);
    this.playerAvatar.leftHip.rotation.set(0, 0, 0);
    this.playerAvatar.rightHip.rotation.set(0, 0, 0);
    this.playerAvatar.leftKnee.rotation.set(0, 0, 0);
    this.playerAvatar.rightKnee.rotation.set(0, 0, 0);
    this.playerAvatar.leftShoulder.rotation.set(0, 0, 0);
    this.playerAvatar.rightShoulder.rotation.set(-0.35, 0, 0);
    this.playerAvatar.leftElbow.rotation.set(-0.18, 0, 0);
    this.playerAvatar.rightElbow.rotation.set(-0.62, 0, 0);
    this.playerAvatar.parcelGroup.visible = true;

    const initialCamPos = useCounterWalk
      ? new THREE.Vector3(3.15, 1.5, -1.12)
      : this.camera.position.clone();
    const initialCamLook = useCounterWalk
      ? new THREE.Vector3(startGroundPos.x, 1.32, startGroundPos.z - 0.15)
      : new THREE.Vector3(-2.42, 1.1, 0.4);

    if (!useCounterWalk) {
      repairAudio.playChairSitDown();
    }

    const firstPhase: WalkSitCinematicPhase = useCounterWalk ? 'pickup' : 'sit';
    options?.onPhaseChange?.(firstPhase);

    this.sitAnim = {
      active: true,
      mode: useCounterWalk ? 'counter_walk_sit' : 'chair_sit',
      elapsed: 0,
      duration: useCounterWalk ? 4.35 : 1.9,
      startPos: this.playerPos.clone(),
      startYaw: this.yaw,
      startPitch: this.pitch,
      startChairZ: this.benchChairGroup.position.z,
      startChairYaw: this.benchChairGroup.rotation.y,
      walkCurve,
      walkPhase: 0,
      camPos: initialCamPos,
      camLook: initialCamLook,
      lastPhase: firstPhase,
      onPhaseChange: options?.onPhaseChange,
      onComplete,
    };
  }

  public skipSitAnimation(): void {
    const s = this.sitAnim;
    if (!s?.active) return;
    this.sitAnim = null;
    this.playerAvatar.root.visible = false;
    this.benchChairGroup.position.z = 0.72;
    this.benchChairGroup.rotation.y = 0;
    this.playerPos.set(-2.45, 1.16, 0.74);
    this.yaw = 0.02;
    this.pitch = -0.52;
    this.syncCameraPose();
    s.onComplete();
  }

  public resetSitState(): void {
    this.sitAnim = null;
    if (this.playerAvatar) {
      this.playerAvatar.root.visible = false;
    }
    if (this.benchChairGroup) {
      this.benchChairGroup.position.copy(this.benchChairPos);
      this.benchChairGroup.rotation.y = 0.14;
    }
    this.playerPos.y = 1.62;
  }

  private syncCameraPose(): void {
    this.camera.position.set(
      this.playerPos.x,
      this.playerPos.y + Math.sin(this.walkBob) * 0.028,
      this.playerPos.z,
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private onWindowBlur = (): void => {
    this.isDragging = false;
    this.lookPointerId = null;
    this.keysPressed.clear();
    this.virtualMove.set(0, 0);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.sitAnim?.active) return;
    if (this.isDragging && this.lookPointerId !== null) return;
    this.isDragging = true;
    this.dragMoved = false;
    this.lookPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.sitAnim?.active) return;
    if (!this.isDragging || e.pointerId !== this.lookPointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (Math.abs(dx) + Math.abs(dy) > 3) {
      this.dragMoved = true;
    }

    const sens = 0.0036;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -0.78, 0.72);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.lookPointerId) return;
    if (!this.sitAnim?.active && this.isDragging && !this.dragMoved && this.currentTarget) {
      this.callbacks.onPrimaryInteract?.(this.currentTarget);
    }
    this.isDragging = false;
    this.lookPointerId = null;
  };

  private onPointerCancel = (e: PointerEvent): void => {
    if (e.pointerId !== this.lookPointerId) return;
    this.isDragging = false;
    this.lookPointerId = null;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    this.keysPressed.add(k);
    if (k === 'e' && this.currentTarget) {
      this.callbacks.onPrimaryInteract?.(this.currentTarget);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    if (w === this.lastViewportW && h === this.lastViewportH) return;
    this.lastViewportW = w;
    this.lastViewportH = h;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private resolveCollisions(nx: number, nz: number): { x: number; z: number } {
    let x = THREE.MathUtils.clamp(nx, -4.55, 4.55);
    let z = THREE.MathUtils.clamp(nz, -3.45, 3.55);
    const radius = 0.36;
    for (const box of this.colliders) {
      const cX = THREE.MathUtils.clamp(x, box.minX, box.maxX);
      const cZ = THREE.MathUtils.clamp(z, box.minZ, box.maxZ);
      const dx = x - cX;
      const dz = z - cZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = radius - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      }
    }
    return { x, z };
  }

  private lerpAngle(from: number, to: number, t: number): number {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return from + diff * t;
  }

  private updatePlayerMovement(delta: number): void {
    if (this.sitAnim?.active) {
      const s = this.sitAnim;
      s.elapsed += delta;
      const p = Math.min(1, s.elapsed / s.duration);
      const rig = this.playerAvatar;

      const emitPhase = (phase: WalkSitCinematicPhase) => {
        if (s.lastPhase !== phase) {
          s.lastPhase = phase;
          s.onPhaseChange?.(phase);
          if (phase === 'sit') {
            repairAudio.playChairSitDown();
          }
        }
      };

      const clampCamRoom = (v: THREE.Vector3) => {
        v.x = THREE.MathUtils.clamp(v.x, -4.55, 4.55);
        v.y = THREE.MathUtils.clamp(v.y, 0.72, 2.95);
        v.z = THREE.MathUtils.clamp(v.z, -3.45, 3.65);
      };

      if (s.mode === 'counter_walk_sit') {
        // Multi-stage Counter -> Workshop Walk -> Chair Sit -> Workbench POV
        if (p < 0.16) {
          emitPhase('pickup');
          const t = p / 0.16;
          const ease = t * t * (3 - 2 * t);
          const p0 = s.walkCurve.getPoint(0);
          const tan0 = s.walkCurve.getTangent(0);
          const targetWalkYaw = Math.atan2(tan0.x, tan0.z);

          rig.root.position.copy(p0);
          // Start facing counter/customer (Math.PI), then turn gracefully toward workshop aisle
          const turnEase = THREE.MathUtils.smoothstep(t, 0.42, 1.0);
          rig.root.rotation.y = this.lerpAngle(Math.PI, targetWalkYaw, turnEase);
          rig.hipsGroup.position.y = 0.88;
          rig.torsoGroup.rotation.x = Math.sin(t * Math.PI) * 0.12;
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.1, -0.15, ease);

          // Reach toward counter to pick up parcel, then tuck into right hand
          const reach = Math.sin(t * Math.PI);
          rig.rightShoulder.rotation.x = -0.35 - reach * 0.48;
          rig.rightElbow.rotation.x = -0.58 - reach * 0.25;
          rig.leftShoulder.rotation.x = 0.06;

          const desiredCam = new THREE.Vector3(
            THREE.MathUtils.lerp(3.15, 2.55, ease),
            THREE.MathUtils.lerp(1.5, 1.54, ease),
            THREE.MathUtils.lerp(-1.12, 0.52, ease),
          );
          const desiredLook = new THREE.Vector3(p0.x, 1.32, p0.z - 0.15);
          s.camPos.lerp(desiredCam, Math.min(1, delta * 8));
          s.camLook.lerp(desiredLook, Math.min(1, delta * 9));
        } else if (p < 0.66) {
          emitPhase('walk');
          const walkFrac = (p - 0.16) / 0.5;
          const ease = walkFrac < 0.5
            ? 2 * walkFrac * walkFrac
            : 1 - Math.pow(-2 * walkFrac + 2, 2) / 2;
          const pos = s.walkCurve.getPoint(ease);
          const tan = s.walkCurve.getTangent(ease);

          rig.root.position.copy(pos);
          const headingYaw = Math.atan2(tan.x, tan.z);
          rig.root.rotation.y = this.lerpAngle(rig.root.rotation.y, headingYaw, Math.min(1, delta * 9));

          // Natural stride animation
          s.walkPhase += delta * 10.2;
          const swing = Math.sin(s.walkPhase);
          rig.hipsGroup.position.y = 0.88 + Math.abs(swing) * 0.028;
          rig.torsoGroup.rotation.x = 0.05;
          rig.torsoGroup.rotation.y = swing * 0.05;
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.12, 0.08, walkFrac);

          rig.leftHip.rotation.x = swing * 0.54;
          rig.rightHip.rotation.x = -swing * 0.54;
          rig.leftKnee.rotation.x = Math.max(0, -swing) * 0.72;
          rig.rightKnee.rotation.x = Math.max(0, swing) * 0.72;

          rig.leftShoulder.rotation.x = -swing * 0.42;
          rig.leftElbow.rotation.x = -0.22 - Math.max(0, swing) * 0.24;
          rig.rightShoulder.rotation.x = -0.28 + swing * 0.14;
          rig.rightElbow.rotation.x = -0.68;

          // Front-side 3/4 dolly camera sweeping smoothly along open floor, ending at side-rear of chair
          const camOffX =
            walkFrac < 0.72
              ? THREE.MathUtils.lerp(0.65, -0.95, walkFrac / 0.72)
              : THREE.MathUtils.lerp(-0.95, 1.25, (walkFrac - 0.72) / 0.28);
          const camOffZ = THREE.MathUtils.lerp(1.28, 1.05, ease);
          const desiredCam = new THREE.Vector3(pos.x + camOffX, 1.52, pos.z + camOffZ);
          clampCamRoom(desiredCam);
          const desiredLook = new THREE.Vector3(pos.x, 1.24, pos.z - 0.08);
          s.camPos.lerp(desiredCam, Math.min(1, delta * 7.5));
          s.camLook.lerp(desiredLook, Math.min(1, delta * 9));
        } else if (p < 0.87) {
          emitPhase('sit');
          const sitT = (p - 0.66) / 0.21;
          const chairPull = THREE.MathUtils.smoothstep(sitT, 0, 0.36);
          const sitEase = THREE.MathUtils.smoothstep(sitT, 0.24, 1.0);
          const cushionDip = Math.sin(sitEase * Math.PI) * 0.028;

          rig.root.position.x = THREE.MathUtils.lerp(-2.45, -2.45, sitEase);
          rig.root.position.z = THREE.MathUtils.lerp(1.14, 0.75, sitEase);
          rig.root.rotation.y = this.lerpAngle(rig.root.rotation.y, Math.PI, Math.min(1, delta * 12));

          // Chair straightens & pulls out, then rolls gently forward under desk
          this.benchChairGroup.rotation.y = THREE.MathUtils.lerp(s.startChairYaw, 0, chairPull);
          this.benchChairGroup.position.z =
            sitT < 0.42
              ? THREE.MathUtils.lerp(s.startChairZ, 0.94, sitT / 0.42)
              : THREE.MathUtils.lerp(0.94, 0.72, (sitT - 0.42) / 0.58);

          // Articulated hip + knee fold onto chair cushion
          rig.hipsGroup.position.y = THREE.MathUtils.lerp(0.88, 0.59, sitEase) - cushionDip;
          rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(0.05, 0.11, sitEase);
          rig.torsoGroup.rotation.y = 0;
          rig.headGroup.rotation.set(THREE.MathUtils.lerp(0, -0.22, sitEase), 0, 0);

          rig.leftHip.rotation.x = THREE.MathUtils.lerp(0, -1.48, sitEase);
          rig.rightHip.rotation.x = THREE.MathUtils.lerp(0, -1.48, sitEase);
          rig.leftKnee.rotation.x = THREE.MathUtils.lerp(0, 1.42, sitEase);
          rig.rightKnee.rotation.x = THREE.MathUtils.lerp(0, 1.42, sitEase);

          rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(0, -0.58, sitEase);
          rig.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.2, -0.55, sitEase);
          rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(-0.28, -0.68, sitEase);
          rig.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.68, -0.45, sitEase);
          if (sitT > 0.78) {
            rig.parcelGroup.visible = false;
          }

          const desiredCam = new THREE.Vector3(
            THREE.MathUtils.lerp(-1.02, -1.38, sitEase),
            THREE.MathUtils.lerp(1.48, 1.38, sitEase),
            THREE.MathUtils.lerp(1.58, 1.32, sitEase),
          );
          clampCamRoom(desiredCam);
          const desiredLook = new THREE.Vector3(-2.42, 1.02, 0.25);
          s.camPos.lerp(desiredCam, Math.min(1, delta * 8));
          s.camLook.lerp(desiredLook, Math.min(1, delta * 9));
        } else {
          emitPhase('focus');
          const focusT = (p - 0.87) / 0.13;
          const ease = focusT * focusT * (3 - 2 * focusT);

          // Hide player head/body cleanly right before camera arrives at eye position
          if (focusT > 0.38) {
            rig.root.visible = false;
          }
          const eyePos = new THREE.Vector3(-2.45, 1.16, 0.72);
          const deskLook = new THREE.Vector3(-2.42, 0.9, -0.32);

          this.camera.position.lerpVectors(s.camPos, eyePos, ease);
          _tmpVec.lerpVectors(s.camLook, deskLook, ease);
          this.camera.lookAt(_tmpVec);

          if (p >= 1) {
            rig.root.visible = false;
            this.benchChairGroup.position.z = 0.72;
            this.benchChairGroup.rotation.y = 0;
            this.playerPos.set(-2.45, 1.16, 0.74);
            this.yaw = 0.02;
            this.pitch = -0.52;
            this.syncCameraPose();
            const done = s.onComplete;
            this.sitAnim = null;
            done();
          }
          return;
        }

        this.camera.position.copy(s.camPos);
        this.camera.lookAt(s.camLook);
      } else {
        // Direct chair_sit third-person cinematic
        if (p < 0.76) {
          emitPhase('sit');
          const sitT = p / 0.76;
          const approachT = THREE.MathUtils.smoothstep(sitT, 0, 0.42);
          const sitEase = THREE.MathUtils.smoothstep(sitT, 0.34, 1.0);
          const cushionDip = Math.sin(sitEase * Math.PI) * 0.028;

          const startG = s.walkCurve.getPoint(0);
          rig.root.position.x = THREE.MathUtils.lerp(startG.x, -2.45, approachT);
          rig.root.position.z =
            sitT < 0.42
              ? THREE.MathUtils.lerp(startG.z, 1.14, approachT)
              : THREE.MathUtils.lerp(1.14, 0.75, sitEase);
          rig.root.rotation.y = this.lerpAngle(rig.root.rotation.y, Math.PI, Math.min(1, delta * 10));

          this.benchChairGroup.rotation.y = THREE.MathUtils.lerp(s.startChairYaw, 0, approachT);
          this.benchChairGroup.position.z =
            sitT < 0.46
              ? THREE.MathUtils.lerp(s.startChairZ, 0.94, sitT / 0.46)
              : THREE.MathUtils.lerp(0.94, 0.72, (sitT - 0.46) / 0.54);

          if (sitT < 0.42) {
            s.walkPhase += delta * 9.0;
          }
          const walkWeight = 1 - THREE.MathUtils.smoothstep(sitT, 0.28, 0.5);
          const swing = Math.sin(s.walkPhase) * 0.45 * walkWeight;
          rig.leftHip.rotation.x = THREE.MathUtils.lerp(swing, -1.48, sitEase);
          rig.rightHip.rotation.x = THREE.MathUtils.lerp(-swing, -1.48, sitEase);
          rig.leftKnee.rotation.x = THREE.MathUtils.lerp(Math.max(0, -swing) * 0.65, 1.42, sitEase);
          rig.rightKnee.rotation.x = THREE.MathUtils.lerp(Math.max(0, swing) * 0.65, 1.42, sitEase);

          rig.hipsGroup.position.y = THREE.MathUtils.lerp(0.88, 0.59, sitEase) - cushionDip;
          rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(0.04, 0.11, sitEase);
          rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(0, -0.56, sitEase);
          rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(-0.28, -0.66, sitEase);
          rig.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.18, -0.52, sitEase);
          rig.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.55, -0.45, sitEase);

          const desiredCam = new THREE.Vector3(-1.26, 1.42, 1.38);
          const desiredLook = new THREE.Vector3(-2.42, 1.05, 0.35);
          s.camPos.lerp(desiredCam, Math.min(1, delta * 7));
          s.camLook.lerp(desiredLook, Math.min(1, delta * 8));
          this.camera.position.copy(s.camPos);
          this.camera.lookAt(s.camLook);
        } else {
          emitPhase('focus');
          const focusT = (p - 0.76) / 0.24;
          const ease = focusT * focusT * (3 - 2 * focusT);
          if (focusT > 0.35) {
            rig.root.visible = false;
          }
          const eyePos = new THREE.Vector3(-2.45, 1.16, 0.72);
          const deskLook = new THREE.Vector3(-2.42, 0.9, -0.32);
          this.camera.position.lerpVectors(s.camPos, eyePos, ease);
          _tmpVec.lerpVectors(s.camLook, deskLook, ease);
          this.camera.lookAt(_tmpVec);
        }
      }

      this.walkBob = 0;
      if (p >= 1) {
        rig.root.visible = false;
        this.benchChairGroup.position.z = 0.72;
        this.benchChairGroup.rotation.y = 0;
        this.playerPos.set(-2.45, 1.16, 0.74);
        this.yaw = 0.02;
        this.pitch = -0.52;
        this.syncCameraPose();
        const done = s.onComplete;
        this.sitAnim = null;
        done();
      }
      return;
    }

    let moveRight = this.virtualMove.x;
    let moveFwd = this.virtualMove.y;

    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) moveFwd += 1;
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) moveFwd -= 1;
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) moveRight += 1;
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) moveRight -= 1;

    const len = Math.hypot(moveRight, moveFwd);
    if (len > 0.01) {
      const normR = moveRight / Math.max(1, len);
      const normF = moveFwd / Math.max(1, len);
      const speed = 3.25;

      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      _moveDelta
        .set(0, 0, 0)
        .addScaledVector(_forward, normF * speed * delta)
        .addScaledVector(_right, normR * speed * delta);

      const resolved = this.resolveCollisions(
        this.playerPos.x + _moveDelta.x,
        this.playerPos.z + _moveDelta.z,
      );
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;
      this.walkBob += delta * 10.5;
    } else {
      this.walkBob = THREE.MathUtils.damp(this.walkBob, 0, 8, delta);
    }

    this.syncCameraPose();
  }

  private updateCustomersAndTraffic(delta: number, elapsed: number): void {
    // 1. Update city traffic smoothly
    for (const v of this.traffic) {
      v.mesh.position.x += v.speed * delta;
      if (v.speed > 0 && v.mesh.position.x > v.maxX) v.mesh.position.x = v.minX;
      if (v.speed < 0 && v.mesh.position.x < v.minX) v.mesh.position.x = v.maxX;
    }

    // 2. Update customer avatars along strict doorway waypoints & trigger entrance door swing
    let someoneNearDoor =
      Math.hypot(this.playerPos.x - 1.28, this.playerPos.z - -3.95) < 2.2;

    for (const [id, node] of this.customers.entries()) {
      while (
        node.waypoints.length > 1 &&
        Math.hypot(node.waypoints[0].x - node.pos.x, node.waypoints[0].z - node.pos.z) <= 0.08
      ) {
        node.waypoints.shift();
      }
      const activeTarget = node.waypoints[0] ?? node.goal;
      const dx = activeTarget.x - node.pos.x;
      const dz = activeTarget.z - node.pos.z;
      const dist = Math.hypot(dx, dz);

      if (
        node.pos.x > 0.1 &&
        node.pos.x < 2.55 &&
        node.pos.z > -5.5 &&
        node.pos.z < -2.75
      ) {
        someoneNearDoor = true;
      }

      if (dist > 0.08) {
        const step = Math.min(dist, 1.55 * delta);
        node.pos.x += (dx / dist) * step;
        node.pos.z += (dz / dist) * step;
        const groundY = node.pos.z < -3.95 ? THREE.MathUtils.clamp((-3.95 - node.pos.z) * 0.04, 0, 0.03) : 0;
        node.pos.y = groundY;
        node.walkPhase += delta * 8.5;
        const swing = Math.sin(node.walkPhase);
        node.rig.leftHip.rotation.x = swing * 0.46;
        node.rig.rightHip.rotation.x = -swing * 0.46;
        node.rig.leftKnee.rotation.x = Math.max(0, -swing) * 0.62;
        node.rig.rightKnee.rotation.x = Math.max(0, swing) * 0.62;
        node.rig.leftShoulder.rotation.x = -swing * 0.36;
        node.rig.leftElbow.rotation.x = -0.2;
        node.rig.hipsGroup.position.y = 0.88 + Math.abs(swing) * 0.024;
        node.root.position.set(node.pos.x, groundY, node.pos.z);
        node.root.rotation.y = this.lerpAngle(
          node.root.rotation.y,
          Math.atan2(dx, dz),
          Math.min(1, delta * 10),
        );
      } else {
        if (node.waypoints.length > 0) {
          node.waypoints.shift();
        }
        if (node.leaving && node.waypoints.length === 0) {
          this.scene.remove(node.root);
          node.root.traverse((obj) => {
            const idx = this.interactMeshes.indexOf(obj);
            if (idx !== -1) this.interactMeshes.splice(idx, 1);
          });
          node.rig.disposeResources();
          this.customers.delete(id);
          continue;
        }
        node.rig.leftHip.rotation.x = THREE.MathUtils.damp(node.rig.leftHip.rotation.x, 0, 8, delta);
        node.rig.rightHip.rotation.x = THREE.MathUtils.damp(node.rig.rightHip.rotation.x, 0, 8, delta);
        node.rig.leftKnee.rotation.x = THREE.MathUtils.damp(node.rig.leftKnee.rotation.x, 0, 8, delta);
        node.rig.rightKnee.rotation.x = THREE.MathUtils.damp(node.rig.rightKnee.rotation.x, 0, 8, delta);
        node.rig.leftShoulder.rotation.x = THREE.MathUtils.damp(node.rig.leftShoulder.rotation.x, 0, 8, delta);
        node.rig.hipsGroup.position.y = 0.88 + Math.sin(elapsed * 1.8 + node.pos.x) * 0.006;
        node.root.position.set(node.pos.x, 0, node.pos.z);
        // Face counter / player inside workshop smoothly
        const lookYaw = Math.atan2(
          this.counterPos.x - node.pos.x,
          this.counterPos.z - node.pos.z,
        );
        node.root.rotation.y = this.lerpAngle(node.root.rotation.y, lookYaw, Math.min(1, delta * 8));
      }
    }

    if (this.entranceDoorPivot) {
      const targetDoorOpen = someoneNearDoor ? 1 : 0;
      this.entranceDoorOpenAmount = THREE.MathUtils.damp(
        this.entranceDoorOpenAmount,
        targetDoorOpen,
        6.5,
        delta,
      );
      this.entranceDoorPivot.rotation.y = -this.entranceDoorOpenAmount * Math.PI * 0.48;
    }
    // 3. Beacon hover pulse & Supply cabinet doors smooth open/close
    const s = 1 + Math.sin(elapsed * 4.5) * 0.08;
    this.workbenchBeacon.scale.set(s, s, 1);
    this.chairBeacon.scale.set(s, s, 1);
    this.counterBeacon.scale.set(s, s, 1);
    for (const sb of this.supplyBeacons) {
      sb.scale.set(s, s, 1);
    }

    for (const cab of this.supplyCabinetDoors) {
      const d = Math.hypot(this.playerPos.x - 4.25, this.playerPos.z - cab.posZ);
      const isTarget = this.currentTarget?.kind === cab.kind;
      const targetOpen = isTarget || d < 2.25 ? 1 : 0;
      cab.openAmount = THREE.MathUtils.damp(cab.openAmount, targetOpen, 7.5, delta);
      const swing = cab.openAmount * Math.PI * 0.56;
      cab.leftPivot.rotation.y = -swing;
      cab.rightPivot.rotation.y = swing;
    }
  }

  private updateInteractTarget(now: number): void {
    if (this.sitAnim?.active) return;
    if (now - this.lastInteractCheckTs < 90) return;
    this.lastInteractCheckTs = now;

    _raycaster.setFromCamera(_ndcCenter, this.camera);
    _raycaster.far = 4.8;
    const hits = _raycaster.intersectObjects(this.interactMeshes, false);

    let next: WorkshopInteractTarget = null;
    if (hits.length > 0) {
      const ud = hits[0].object.userData;
      if (ud.interactKind === 'workbench') {
        next = { kind: 'workbench' };
      } else if (ud.interactKind === 'workbench_chair') {
        next = { kind: 'workbench_chair' };
      } else if (ud.interactKind === 'supply_soldering') {
        next = { kind: 'supply_soldering' };
      } else if (ud.interactKind === 'supply_cleaning') {
        next = { kind: 'supply_cleaning' };
      } else if (ud.interactKind === 'supply_components') {
        next = { kind: 'supply_components' };
      } else if (ud.interactKind === 'customer' && ud.customerId) {
        next = { kind: 'customer', customerId: ud.customerId as string };
      } else if (ud.interactKind === 'counter') {
        const firstCust = Array.from(this.customers.values()).find((c) => !c.leaving);
        next = { kind: 'counter', customerId: firstCust?.id ?? null };
      }
    } else {
      // Fallback proximity check if player walks right up to a station
      const dBench = Math.hypot(
        this.playerPos.x - this.workbenchPos.x,
        this.playerPos.z - this.workbenchPos.z,
      );
      const dChair = Math.hypot(
        this.playerPos.x - this.benchChairPos.x,
        this.playerPos.z - this.benchChairPos.z,
      );
      const dCounter = Math.hypot(
        this.playerPos.x - this.counterPos.x,
        this.playerPos.z - this.counterPos.z,
      );
      const dSol = Math.hypot(
        this.playerPos.x - this.supplySolderingPos.x,
        this.playerPos.z - this.supplySolderingPos.z,
      );
      const dCln = Math.hypot(
        this.playerPos.x - this.supplyCleaningPos.x,
        this.playerPos.z - this.supplyCleaningPos.z,
      );
      const dCmp = Math.hypot(
        this.playerPos.x - this.supplyComponentsPos.x,
        this.playerPos.z - this.supplyComponentsPos.z,
      );

      if (dChair < 1.35) next = { kind: 'workbench_chair' };
      else if (dBench < 2.2) next = { kind: 'workbench' };
      else if (dCounter < 2.2) {
        const firstCust = Array.from(this.customers.values()).find((c) => !c.leaving);
        next = { kind: 'counter', customerId: firstCust?.id ?? null };
      } else if (dSol <= dCln && dSol <= dCmp && dSol < 2.15) {
        next = { kind: 'supply_soldering' };
      } else if (dCln <= dSol && dCln <= dCmp && dCln < 2.15) {
        next = { kind: 'supply_cleaning' };
      } else if (dCmp < 2.15) {
        next = { kind: 'supply_components' };
      }
    }

    const same =
      (next === null && this.currentTarget === null) ||
      (next !== null &&
        this.currentTarget !== null &&
        next.kind === this.currentTarget.kind &&
        ((next.kind !== 'customer' && next.kind !== 'counter') ||
          (this.currentTarget as { customerId?: string | null }).customerId ===
            (next as { customerId?: string | null }).customerId));

    if (!same) {
      this.currentTarget = next;
      this.callbacks.onInteractTargetChange(next);
    }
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
      const minInterval = fpsLimit === 30 ? 31 : fpsLimit === 120 ? 7.5 : 0;

      if (!this.isSoftwareGl && minInterval > 0 && ts - this.lastRenderTs < minInterval) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      const delta = Math.min(0.08, Math.max(0.001, (ts - this.lastLoopTs) / 1000));
      this.lastLoopTs = ts;
      this.lastRenderTs = ts;

      this.updatePlayerMovement(delta);
      this.updateCustomersAndTraffic(delta, ts / 1000);
      this.updateInteractTarget(ts);

      this.renderer.render(this.scene, this.camera);
      this.updateCustomerBubbles(ts);

      this.fpsFrameCount++;
      const winElapsed = ts - this.fpsWindowStart;
      if (winElapsed >= 500) {
        const fps = Math.round((this.fpsFrameCount * 1000) / winElapsed);
        const frameMs = Math.round((winElapsed / Math.max(1, this.fpsFrameCount)) * 10) / 10;
        this.fpsFrameCount = 0;
        this.fpsWindowStart = ts;

        this.callbacks.onTelemetry?.({
          fps,
          frameMs,
          isSoftwareGl: this.isSoftwareGl,
          gpuName: this.gpuName,
        });
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.timeoutId = window.setTimeout(tick, 16);
    } else {
      this.rafId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);
    this.resizeObserver?.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);

    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.envRenderTarget?.dispose();
    this.renderer.dispose();
    dom.remove();
  }

  private updateCustomerBubbles(now: number): void {
    if (!this.callbacks.onCustomerBubblesUpdate) return;
    if (now - this.lastBubbleEmitTs < 55) return;
    this.lastBubbleEmitTs = now;

    const bubbles: CustomerSpeechBubble[] = [];
    const lang = this.settings.language ?? 'ms';
    this.camera.getWorldDirection(_forward);

    for (const node of this.customers.values()) {
      if (node.leaving) continue;

      _tmpVec.set(node.pos.x, 1.98, node.pos.z);
      _moveDelta.copy(_tmpVec).sub(this.camera.position);
      if (_moveDelta.dot(_forward) <= 0.2) continue;

      const distance = Math.round(node.pos.distanceTo(this.playerPos) * 10) / 10;
      if (distance > 10.5) continue;

      _tmpVec.project(this.camera);
      if (_tmpVec.z < -1 || _tmpVec.z > 1) continue;

      const xPct = Math.round(((_tmpVec.x * 0.5 + 0.5) * 100) * 10) / 10;
      const yPct = Math.round(((-_tmpVec.y * 0.5 + 0.5) * 100) * 10) / 10;
      if (xPct < -6 || xPct > 106 || yPct < 6 || yPct > 90) continue;

      const phoneSpec = node.order.phoneModelId
        ? getPhoneModelSpec(node.order.phoneModelId, node.order.deviceId)
        : null;
      const deviceName = phoneSpec
        ? phoneSpec.name
        : getLocalizedDeviceCase(node.order.deviceId, lang).name;
      const faultLabel = node.order.serviceTag;

      bubbles.push({
        orderId: node.order.id,
        customerName: node.order.customerName,
        appearance: node.order.appearance,
        deviceName,
        faultLabel,
        complaint: node.order.complaint,
        paymentMethod: node.order.paymentMethod,
        xPct,
        yPct,
        distance,
        status: node.order.status,
      });
    }

    bubbles.sort((a, b) => b.distance - a.distance);
    if (bubbles.length > 0 || this.hadVisibleBubbles) {
      this.hadVisibleBubbles = bubbles.length > 0;
      this.callbacks.onCustomerBubblesUpdate(bubbles);
    }
  }
}

void _rayOrigin;
void _rayDir;
