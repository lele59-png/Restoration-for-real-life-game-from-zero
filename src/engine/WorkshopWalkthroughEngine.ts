import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getPhoneModelSpec } from '../data/phoneModels';
import { getLocalizedDeviceCase } from '../i18n/deviceLocalization';
import { createChamferedBlockGeo, createPillBarGeo, createRoundedSlabGeo } from './geoUtils';
import { getGpuProbeInfo } from './gpuProbe';
import { repairAudio } from './audio';
import {
  CustomerOrder,
  CustomerSpeechBubble,
  PerformanceTelemetry,
  RepairSettings,
} from '../types/repair';

export type WorkshopInteractTarget =
  | { kind: 'workbench' }
  | { kind: 'workbench_chair' }
  | { kind: 'supply_soldering' }
  | { kind: 'supply_cleaning' }
  | { kind: 'supply_components' }
  | { kind: 'counter'; customerId: string | null }
  | { kind: 'customer'; customerId: string }
  | null;

export interface WorkshopCallbacks {
  onInteractTargetChange: (target: WorkshopInteractTarget) => void;
  onTelemetry?: (t: PerformanceTelemetry) => void;
  onPrimaryInteract?: (target: WorkshopInteractTarget) => void;
  onCustomerBubblesUpdate?: (bubbles: CustomerSpeechBubble[]) => void;
}

interface CustomerAvatarNode {
  id: string;
  order: CustomerOrder;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  pos: THREE.Vector3;
  goal: THREE.Vector3;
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
  private sitAnim: {
    active: boolean;
    elapsed: number;
    duration: number;
    startPos: THREE.Vector3;
    startYaw: number;
    startPitch: number;
    startChairZ: number;
    startChairYaw: number;
    onComplete: () => void;
  } | null = null;
  private counterBeacon!: THREE.Mesh;
  private supplyBeacons: THREE.Mesh[] = [];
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

    // Entrance door swung open inward/sideways at x = 0.45..2.1 (walkable entrance)
    const openDoorFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.06, 2.55, 1.15)), trimMat);
    openDoorFrame.position.set(0.48, 1.28, -3.38);
    this.scene.add(openDoorFrame);
    const openDoorGlass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.03, 2.35, 1.05)), glassMat);
    openDoorGlass.position.set(0.48, 1.28, -3.38);
    this.scene.add(openDoorGlass);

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

    // Curved spine + high-back ergonomic backrest (chair sits on +Z facing workbench -Z, so backrest is at +Z)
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
    this.benchChairGroup.add(spine, backrest, lumbarPad);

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

  private createCustomerAvatar(order: CustomerOrder): CustomerAvatarNode {
    const app = order.appearance;
    const root = new THREE.Group();

    const shirtMat = this.trackMat(new THREE.MeshStandardMaterial({ color: app.shirtHex, roughness: 0.72 }));
    const pantsMat = this.trackMat(new THREE.MeshStandardMaterial({ color: app.pantsHex, roughness: 0.8 }));
    const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: app.skinHex, roughness: 0.65 }));
    const hairMat = this.trackMat(new THREE.MeshStandardMaterial({ color: app.hairHex, roughness: 0.85 }));
    const shoeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }));
    const boxMat = this.trackMat(new THREE.MeshStandardMaterial({ color: app.accentHex, roughness: 0.45 }));

    const legGeo = this.trackGeo(new THREE.CapsuleGeometry(0.075, 0.56, 6, 12));
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.1, 0.36, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.1, 0.36, 0);

    const torso = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.42, 0.56, 0.24, 0.075, 0.025, 4)),
      shirtMat,
    );
    torso.position.y = 1.02;

    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.155, 16, 12)), skinMat);
    head.scale.set(0.94, 1.04, 0.96);
    head.position.y = 1.48;

    const hair = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.162, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      hairMat,
    );
    hair.position.set(0, 1.5, -0.015);

    const eyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.02, 8, 8));
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.052, 1.49, 0.135);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.052, 1.49, 0.135);
    const mouth = new THREE.Mesh(
      this.trackGeo(createPillBarGeo(0.06, 0.015, 0.015, 3)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0x9a3412 })),
    );
    mouth.position.set(0, 1.41, 0.14);

    const armGeo = this.trackGeo(new THREE.CapsuleGeometry(0.06, 0.36, 6, 10));
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.28, 1.02, 0);
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.28, 1.02, 0.08);
    rightArm.rotation.x = -0.35;

    // Small broken device parcel held in hand
    const parcel = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.22, 0.08, 0.18, 0.025, 0.008, 4)),
      boxMat,
    );
    parcel.position.set(0.22, 0.84, 0.24);

    if (app.hasCap) {
      const capBrim = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(0.28, 0.036, 0.15, 0.04, 0.008, 4)),
        boxMat,
      );
      capBrim.position.set(0, 1.57, 0.13);
      root.add(capBrim);
    }
    if (app.hasGlasses) {
      const glassFrame = new THREE.Mesh(
        this.trackGeo(createPillBarGeo(0.24, 0.045, 0.035, 3)),
        shoeMat,
      );
      glassFrame.position.set(0, 1.495, 0.145);
      root.add(glassFrame);
    }

    // Invisible interaction collider for customer
    const hitBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.72, 1.75, 0.72)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitBox.position.y = 0.88;
    hitBox.userData.interactKind = 'customer';
    hitBox.userData.customerId = order.id;
    this.interactMeshes.push(hitBox);

    root.add(
      leftLeg,
      rightLeg,
      torso,
      head,
      hair,
      leftEye,
      rightEye,
      mouth,
      leftArm,
      rightArm,
      parcel,
      hitBox,
    );

    // Spawn just outside the glass doorway so player sees them walk in from the street!
    const pos = new THREE.Vector3(1.25, 0, -5.8);
    root.position.copy(pos);
    this.scene.add(root);

    return {
      id: order.id,
      order,
      root,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      pos,
      goal: new THREE.Vector3(1.85, 0, -2.55),
      walkPhase: 0,
      leaving: false,
    };
  }

  public syncCustomers(orders: CustomerOrder[]): void {
    const incomingIds = new Set(orders.map((o) => o.id));

    // Remove or depart customers no longer in queue
    for (const [id, node] of this.customers.entries()) {
      if (!incomingIds.has(id)) {
        node.leaving = true;
        node.goal.set(1.25, 0, -6.5);
      }
    }

    const waitingOrders = orders.filter((o) => o.status === 'waiting' || o.status === 'ready_to_pay');
    waitingOrders.forEach((order, index) => {
      let node = this.customers.get(order.id);
      if (!node) {
        node = this.createCustomerAvatar(order);
        this.customers.set(order.id, node);
      } else {
        node.order = order;
        node.leaving = false;
      }

      if (index === 0) {
        // First customer stands right in front of the service counter
        node.goal.set(1.88, 0, -2.52);
      } else {
        // Waiting customer stands near lounge / inside doorway
        node.goal.set(-1.35 + index * 0.85, 0, -2.85);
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

  public startSitDownAnimation(onComplete: () => void): void {
    if (this.sitAnim?.active) return;
    this.isDragging = false;
    this.lookPointerId = null;
    this.keysPressed.clear();
    this.virtualMove.set(0, 0);
    repairAudio.unlock();
    repairAudio.playChairSitDown();

    this.sitAnim = {
      active: true,
      elapsed: 0,
      duration: 0.94,
      startPos: this.playerPos.clone(),
      startYaw: this.yaw,
      startPitch: this.pitch,
      startChairZ: this.benchChairGroup.position.z,
      startChairYaw: this.benchChairGroup.rotation.y,
      onComplete,
    };
  }

  public resetSitState(): void {
    this.sitAnim = null;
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
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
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

  private updatePlayerMovement(delta: number): void {
    if (this.sitAnim?.active) {
      const s = this.sitAnim;
      s.elapsed += delta;
      const p = Math.min(1, s.elapsed / s.duration);
      const approachX = -2.45;
      const approachZ = 1.12;
      const sitX = -2.45;
      const sitZ = 0.74;

      if (p < 0.44) {
        const t = p / 0.44;
        const ease = 1 - Math.pow(1 - t, 3);
        this.playerPos.x = THREE.MathUtils.lerp(s.startPos.x, approachX, ease);
        this.playerPos.z = THREE.MathUtils.lerp(s.startPos.z, approachZ, ease);
        this.playerPos.y = THREE.MathUtils.lerp(s.startPos.y, 1.56, ease);

        // Shortest-angle yaw lerp toward workbench (-Z => yaw ~ 0.02)
        let dYaw = ((0.02 - s.startYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.yaw = s.startYaw + dYaw * ease;
        this.pitch = THREE.MathUtils.lerp(s.startPitch, -0.32, ease);

        // Pull chair back slightly & straighten swivel ready to sit
        this.benchChairGroup.position.z = THREE.MathUtils.lerp(s.startChairZ, 0.87, ease);
        this.benchChairGroup.rotation.y = THREE.MathUtils.lerp(s.startChairYaw, 0.0, ease);
      } else {
        const t = (p - 0.44) / 0.56;
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const cushionDip = Math.sin(t * Math.PI) * 0.032;
        this.playerPos.x = THREE.MathUtils.lerp(approachX, sitX, ease);
        this.playerPos.z = THREE.MathUtils.lerp(approachZ, sitZ, ease);
        this.playerPos.y = THREE.MathUtils.lerp(1.56, 1.16, ease) - cushionDip;
        this.pitch = THREE.MathUtils.lerp(-0.32, -0.52, ease);

        // Roll chair gently forward under the desk
        this.benchChairGroup.position.z = THREE.MathUtils.lerp(0.87, 0.72, ease);
        this.benchChairGroup.rotation.y = 0;
      }

      this.walkBob = 0;
      this.syncCameraPose();

      if (p >= 1) {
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

    // 2. Update customer avatars
    for (const [id, node] of this.customers.entries()) {
      const dx = node.goal.x - node.pos.x;
      const dz = node.goal.z - node.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.08) {
        const step = Math.min(dist, 1.45 * delta);
        node.pos.x += (dx / dist) * step;
        node.pos.z += (dz / dist) * step;
        node.walkPhase += delta * 8.5;
        const swing = Math.sin(node.walkPhase) * 0.42;
        node.leftLeg.rotation.x = swing;
        node.rightLeg.rotation.x = -swing;
        node.leftArm.rotation.x = -swing * 0.7;
        node.root.position.set(node.pos.x, Math.abs(Math.sin(node.walkPhase)) * 0.035, node.pos.z);
        node.root.rotation.y = Math.atan2(dx, dz);
      } else {
        if (node.leaving) {
          this.scene.remove(node.root);
          node.root.traverse((obj) => {
            const idx = this.interactMeshes.indexOf(obj);
            if (idx !== -1) this.interactMeshes.splice(idx, 1);
          });
          this.customers.delete(id);
          continue;
        }
        node.leftLeg.rotation.x = 0;
        node.rightLeg.rotation.x = 0;
        node.leftArm.rotation.x = 0;
        node.root.position.set(node.pos.x, 0, node.pos.z);
        // Face counter / player inside workshop
        node.root.rotation.y = Math.atan2(
          this.counterPos.x - node.pos.x,
          this.counterPos.z - node.pos.z,
        );
      }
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
