import * as THREE from 'three';
import {
  AppLanguage,
  CabinetDrawerId,
  SparePartId,
  SparePartStockEntry,
} from '../types/repair';
import { createChamferedBlockGeo, createPillBarGeo, createRoundedSlabGeo } from './geoUtils';

const _vFrom = new THREE.Vector3();
const _vTo = new THREE.Vector3();
const _vCur = new THREE.Vector3();

export interface DrawerDefinition {
  id: CabinetDrawerId;
  partIds: SparePartId[];
  code: string;
  accentHex: number;
  labels: Record<AppLanguage, string>;
}

export const CABINET_DRAWERS: DrawerDefinition[] = [
  {
    id: 'drawer_battery',
    partIds: ['part_lipo_battery', 'part_4g_battery', 'part_ios_battery', 'part_lcd_screen', 'part_led_strip'],
    code: 'L1',
    accentHex: 0x38bdf8,
    labels: {
      ms: 'BATERI & SKRIN',
      id: 'BATERAI & LAYAR',
      en: 'BATT & SCREEN',
    },
  },
  {
    id: 'drawer_cap_fuse',
    partIds: ['part_elco_cap', 'part_hv_cap', 'part_glass_fuse'],
    code: 'L2',
    accentHex: 0xf59e0b,
    labels: {
      ms: 'KAPASITOR & FIUS',
      id: 'KAPASITOR & SEKERING',
      en: 'CAPS & FUSES',
    },
  },
  {
    id: 'drawer_thermal_ipa',
    partIds: ['part_thermal_paste', 'part_ipa_cleaner', 'part_esd_brush_swab'],
    code: 'L3',
    accentHex: 0x14b8a6,
    labels: {
      ms: 'PEMBERSIHAN & TERMAL',
      id: 'PEMBERSIHAN & TERMAL',
      en: 'CLEANING & PASTE',
    },
  },
  {
    id: 'drawer_solder_smd',
    partIds: [
      'part_charging_port',
      'part_power_flex',
      'part_pmic_ic',
      'part_power_mosfet',
      'part_schottky_diode',
      'part_solder_flux',
      'part_solder_wick',
      'part_jumper_wire',
      'part_uv_epoxy',
      'part_resistor_smd',
      'part_resistor_ceramic',
    ],
    code: 'L4',
    accentHex: 0xa855f7,
    labels: {
      ms: 'PORT, IC & PATERI',
      id: 'PORT, IC & SOLDER',
      en: 'PORTS, IC & SOLDER',
    },
  },
];

export function getDrawerForSparePart(partId: SparePartId): CabinetDrawerId {
  for (const d of CABINET_DRAWERS) {
    if (d.partIds.includes(partId)) return d.id;
  }
  return 'drawer_solder_smd';
}

export function getDrawerTitle(drawerId: CabinetDrawerId, lang: AppLanguage): string {
  const def = CABINET_DRAWERS.find((d) => d.id === drawerId);
  if (!def) return drawerId;
  return `${def.code} · ${def.labels[lang] ?? def.labels.ms}`;
}

interface DrawerRuntime {
  def: DrawerDefinition;
  group: THREE.Group;
  baseZ: number;
  currentOpen: number;
  targetOpen: number;
  manualOpen: boolean;
  pulseBoost: number;
  labelMat: THREE.MeshStandardMaterial;
  frontGlowMat: THREE.MeshStandardMaterial;
  ledMat: THREE.MeshStandardMaterial;
  stockGroups: Map<SparePartId, THREE.Object3D>;
}

type StagedFlightState =
  | { kind: 'idle' }
  | {
      kind: 'to_tray';
      elapsed: number;
      duration: number;
      from: THREE.Vector3;
      to: THREE.Vector3;
    }
  | {
      kind: 'to_pcb';
      elapsed: number;
      duration: number;
      from: THREE.Vector3;
      to: THREE.Vector3;
      onArrive: () => void;
    };

export class ComponentCabinetRig {
  public readonly root = new THREE.Group();
  public readonly interactiveMeshes: THREE.Mesh[] = [];

  private cabinetGroup = new THREE.Group();
  private stagingTrayGroup = new THREE.Group();
  private stagingAnchorWorld = new THREE.Vector3(-2.52, 0.055, 1.48);

  private drawers = new Map<CabinetDrawerId, DrawerRuntime>();
  private stockCache: Partial<Record<SparePartId, number>> = {};
  private requiredPartId: SparePartId | null = null;
  private requiredAlreadyStaged = false;
  private hoveredDrawerId: CabinetDrawerId | null = null;
  private promptFlashTimer = 0;

  private stagedObject: THREE.Group | null = null;
  private stagedPartId: SparePartId | null = null;
  private stagedFlight: StagedFlightState = { kind: 'idle' };

  private language: AppLanguage = 'ms';
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  private trayLabelMat!: THREE.MeshStandardMaterial;
  private cabHeaderMat!: THREE.MeshStandardMaterial;

  constructor(maxAnisotropy: number, language: AppLanguage = 'ms') {
    this.language = language;
    this.buildCabinet(maxAnisotropy);
    this.buildStagingTray(maxAnisotropy);
    this.root.add(this.cabinetGroup, this.stagingTrayGroup);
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
    this.textures.push(t);
    return t;
  }

  private createHeaderTexture(title: string, sub: string, anisotropy: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 34px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 256, 56);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(sub, 256, 94);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, anisotropy);
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  private createDrawerLabelTexture(
    code: string,
    title: string,
    accentHex: number,
    anisotropy: number,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const hexStr = '#' + accentHex.toString(16).padStart(6, '0');

    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, 512, 128);

    ctx.fillStyle = hexStr;
    ctx.fillRect(0, 0, 92, 128);

    ctx.fillStyle = '#090d16';
    ctx.font = 'bold 46px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(code, 46, 66);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, 114, 66);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 504, 120);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, anisotropy);
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  private buildCabinet(maxAnisotropy: number): void {
    // Positioned cleanly on left side of bench, rotated slightly inward toward camera/workbench
    this.cabinetGroup.position.set(-3.28, 0, -1.52);
    this.cabinetGroup.rotation.y = 0.38;

    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b2434,
        roughness: 0.42,
        metalness: 0.65,
      }),
    );
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.32,
        metalness: 0.8,
      }),
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        roughness: 0.2,
        metalness: 0.92,
      }),
    );

    // Outer steel carcass: back, sides, bottom, top, and shelf dividers
    const W = 1.24;
    const H = 1.3;
    const D = 0.62;

    const backPanel = new THREE.Mesh(
      this.trackGeo(createChamferedBlockGeo(W, H, 0.04, 0.008)),
      steelMat,
    );
    backPanel.position.set(0, H / 2, -D / 2 + 0.02);
    backPanel.castShadow = true;
    backPanel.receiveShadow = true;

    const leftWall = new THREE.Mesh(
      this.trackGeo(createChamferedBlockGeo(0.05, H, D, 0.01)),
      steelMat,
    );
    leftWall.position.set(-W / 2 + 0.025, H / 2, 0);
    leftWall.castShadow = true;

    const rightWall = new THREE.Mesh(
      this.trackGeo(createChamferedBlockGeo(0.05, H, D, 0.01)),
      steelMat,
    );
    rightWall.position.set(W / 2 - 0.025, H / 2, 0);
    rightWall.castShadow = true;

    const bottomPlate = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(W, 0.05, D, 0.04, 0.008, 4)),
      trimMat,
    );
    bottomPlate.position.set(0, 0.025, 0);

    const topPlate = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(W + 0.04, 0.06, D + 0.03, 0.05, 0.01, 4)),
      trimMat,
    );
    topPlate.position.set(0, H - 0.01, 0.005);
    topPlate.castShadow = true;

    // Header nameplate on front top fascia
    const hdrLabel =
      this.language === 'en'
        ? ['PARTS CABINET', 'ESD STOCK STORAGE']
        : this.language === 'id'
          ? ['LEMARI KOMPONEN', 'STOK SPARE PART ESD']
          : ['ALMARI KOMPONEN', 'STOK ALAT GANTI ESD'];
    this.cabHeaderMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.createHeaderTexture(hdrLabel[0], hdrLabel[1], maxAnisotropy),
        roughness: 0.35,
        metalness: 0.25,
      }),
    );
    const headerPlaque = new THREE.Mesh(
      this.trackGeo(createChamferedBlockGeo(W - 0.06, 0.11, 0.02, 0.004)),
      this.cabHeaderMat,
    );
    headerPlaque.position.set(0, H + 0.045, D / 2 - 0.01);
    headerPlaque.userData.cabinetToggleAll = true;
    this.interactiveMeshes.push(headerPlaque);

    this.cabinetGroup.add(backPanel, leftWall, rightWall, bottomPlate, topPlate, headerPlaque);

    // 4 Stacked Drawers from top to bottom
    const drawerCentersY = [1.06, 0.78, 0.5, 0.22];
    const drawerW = W - 0.14;
    const drawerH = 0.22;
    const drawerD = D - 0.08;

    CABINET_DRAWERS.forEach((def, idx) => {
      const cy = drawerCentersY[idx];
      // Shelf divider bar under each drawer (except bottom plate)
      if (idx < CABINET_DRAWERS.length - 1) {
        const divider = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(W - 0.08, 0.02, D - 0.04)),
          trimMat,
        );
        divider.position.set(0, cy - drawerH / 2 - 0.025, 0);
        this.cabinetGroup.add(divider);
      }

      const dGroup = new THREE.Group();
      const baseZ = 0.03;
      dGroup.position.set(0, cy, baseZ);

      const trayMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.65,
          metalness: 0.22,
        }),
      );
      const frontGlowMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xcbd5e1,
          roughness: 0.14,
          metalness: 0.06,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        }),
      );

      // Drawer sides, back, and bottom
      const dBottom = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(drawerW, 0.025, drawerD, 0.03, 0.004, 4)),
        trayMat,
      );
      dBottom.position.set(0, -drawerH / 2 + 0.012, 0);

      const dLeft = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.024, drawerH - 0.02, drawerD, 0.004)),
        trayMat,
      );
      dLeft.position.set(-drawerW / 2 + 0.012, 0, 0);

      const dRight = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.024, drawerH - 0.02, drawerD, 0.004)),
        trayMat,
      );
      dRight.position.set(drawerW / 2 - 0.012, 0, 0);

      const dBack = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(drawerW, drawerH - 0.02, 0.025, 0.004)),
        trayMat,
      );
      dBack.position.set(0, 0, -drawerD / 2 + 0.012);

      // Translucent acrylic drawer face (so stock inside is visible)
      const dFront = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(drawerW, drawerH - 0.01, 0.028, 0.006)),
        frontGlowMat,
      );
      dFront.position.set(0, 0, drawerD / 2 - 0.014);

      // Front label strip at bottom of drawer front
      const labelMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: this.createDrawerLabelTexture(
            def.code,
            def.labels[this.language] ?? def.labels.ms,
            def.accentHex,
            maxAnisotropy,
          ),
          roughness: 0.38,
          metalness: 0.15,
        }),
      );
      const labelPlate = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(drawerW - 0.08, 0.075, 0.012, 0.003)),
        labelMat,
      );
      labelPlate.position.set(0, -0.042, drawerD / 2 + 0.012);

      // Metallic drawer pull handle bar
      const handleBar = new THREE.Mesh(
        this.trackGeo(createPillBarGeo(0.36, 0.024, 0.042, 4)),
        chromeMat,
      );
      handleBar.position.set(0, 0.036, drawerD / 2 + 0.022);

      // Tiny status LED on right side of drawer front
      const ledMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 0.8,
        }),
      );
      const ledDot = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.014, 12, 12)), ledMat);
      ledDot.position.set(drawerW / 2 - 0.06, 0.055, drawerD / 2 + 0.01);

      // Invisible enlarged hit-proxy slightly covering the drawer front for effortless clicking
      const hitProxy = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(drawerW, drawerH, drawerD + 0.06)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            depthWrite: false,
            colorWrite: false,
          }),
        ),
      );
      hitProxy.position.set(0, 0, 0.02);

      dGroup.add(
        dBottom,
        dLeft,
        dRight,
        dBack,
        dFront,
        labelPlate,
        handleBar,
        ledDot,
        hitProxy,
      );

      // Populate internal 3D stock meshes inside this drawer!
      const stockGroups = new Map<SparePartId, THREE.Object3D>();
      this.populateDrawerStock(def, dGroup, stockGroups);

      // Mark interactive meshes with cabinetDrawerId
      for (const m of [dFront, labelPlate, handleBar, dBottom, hitProxy]) {
        m.userData.cabinetDrawerId = def.id;
        this.interactiveMeshes.push(m);
      }

      this.cabinetGroup.add(dGroup);
      this.drawers.set(def.id, {
        def,
        group: dGroup,
        baseZ,
        currentOpen: 0,
        targetOpen: 0,
        manualOpen: false,
        pulseBoost: 0,
        labelMat,
        frontGlowMat,
        ledMat,
        stockGroups,
      });
    });
  }

  private populateDrawerStock(
    def: DrawerDefinition,
    dGroup: THREE.Group,
    stockGroups: Map<SparePartId, THREE.Object3D>,
  ): void {
    const count = def.partIds.length;
    def.partIds.forEach((partId, i) => {
      const slot = this.buildPartMesh(partId, 0.56);
      const xOff = count === 1 ? 0 : -0.34 + (i / (count - 1)) * 0.68;
      slot.position.set(xOff, -0.045, 0.02);
      dGroup.add(slot);
      stockGroups.set(partId, slot);
    });
  }

  private buildStagingTray(maxAnisotropy: number): void {
    // Front-left clear edge beside ESD snap & device
    this.stagingTrayGroup.position.set(-2.52, 0.012, 1.48);
    this.stagingTrayGroup.rotation.y = 0.16;

    const trayFrameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.35,
        metalness: 0.72,
      }),
    );
    const linerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f2738,
        roughness: 0.78,
        metalness: 0.08,
      }),
    );

    const base = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.84, 0.024, 0.58, 0.05, 0.006, 4)),
      trayFrameMat,
    );
    base.castShadow = true;
    base.receiveShadow = true;

    const liner = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(0.76, 0.014, 0.44, 0.035, 0.003, 4)),
      linerMat,
    );
    liner.position.set(0, 0.014, -0.02);

    const trayTitle =
      this.language === 'en'
        ? 'NEW PARTS TRAY'
        : this.language === 'id'
          ? 'BAKI PART BARU'
          : 'TALAM PART BAHARU';
    const traySub =
      this.language === 'en' ? 'PICKED FROM CABINET' : 'AMBIL DARI ALMARI';
    this.trayLabelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.createHeaderTexture(trayTitle, traySub, maxAnisotropy),
        roughness: 0.4,
        metalness: 0.2,
      }),
    );
    const labelStrip = new THREE.Mesh(
      this.trackGeo(createChamferedBlockGeo(0.74, 0.012, 0.09, 0.003)),
      this.trayLabelMat,
    );
    labelStrip.position.set(0, 0.014, 0.235);

    this.stagingTrayGroup.add(base, liner, labelStrip);
    this.stagingAnchorWorld.set(-2.52, 0.06, 1.46);
  }

  /**
   * Builds a recognizable 3D spare part / consumable mesh for both cabinet stock and tray/install flight.
   */
  private buildPartMesh(partId: SparePartId, scale = 1.0): THREE.Group {
    const g = new THREE.Group();
    g.scale.setScalar(scale);

    const darkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.2 }));
    const silverMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 }));
    const copperMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.85 }));
    const whiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.08 }));

    if (partId === 'part_lipo_battery' || partId === 'part_4g_battery') {
      const body = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(0.32, 0.055, 0.46, 0.035, 0.006, 4)),
        this.trackMat(
          new THREE.MeshStandardMaterial({
            color: partId === 'part_4g_battery' ? 0x1e3a5f : 0x171717,
            roughness: 0.42,
            metalness: 0.25,
          }),
        ),
      );
      const kapton = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.3, 0.06, 0.07, 0.005)),
        copperMat,
      );
      kapton.position.set(0, 0, -0.2);
      const flex = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.12, 0.012, 0.1, 0.002)),
        darkMat,
      );
      flex.position.set(0.06, 0.015, -0.26);
      g.add(body, kapton, flex);
    } else if (partId === 'part_ios_battery') {
      const mainCell = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(0.24, 0.055, 0.44, 0.03, 0.005, 4)),
        darkMat,
      );
      mainCell.position.set(-0.04, 0, -0.02);
      const footCell = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(0.28, 0.055, 0.16, 0.025, 0.005, 4)),
        darkMat,
      );
      footCell.position.set(0.06, 0, 0.14);
      const badge = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.14, 0.06, 0.14, 0.006)),
        silverMat,
      );
      badge.position.set(-0.04, 0, -0.04);
      g.add(mainCell, footCell, badge);
    } else if (partId === 'part_led_strip') {
      const bar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.02, 0.07)), whiteMat);
      g.add(bar);
      for (let i = -2; i <= 2; i++) {
        const dome = new THREE.Mesh(
          this.trackGeo(new THREE.SphereGeometry(0.026, 10, 10)),
          this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.35 })),
        );
        dome.position.set(i * 0.11, 0.018, 0);
        g.add(dome);
      }
    } else if (partId === 'part_elco_cap' || partId === 'part_hv_cap') {
      const count = partId === 'part_elco_cap' ? 2 : 1;
      const r = partId === 'part_hv_cap' ? 0.12 : 0.068;
      const h = partId === 'part_hv_cap' ? 0.28 : 0.2;
      for (let i = 0; i < count; i++) {
        const xOff = count === 2 ? (i === 0 ? -0.095 : 0.095) : 0;
        const unit = new THREE.Group();
        const cyl = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(r, r, h, 16)),
          this.trackMat(
            new THREE.MeshStandardMaterial({
              color: partId === 'part_hv_cap' ? 0x0f172a : 0x166534,
              roughness: 0.35,
              metalness: 0.3,
            }),
          ),
        );
        const top = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.01, 16)), silverMat);
        top.position.y = h * 0.5 + 0.004;
        const stripe = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.022, h * 0.85, 0.02)), whiteMat);
        stripe.position.x = r * 0.86;
        unit.add(cyl, top, stripe);

        if (partId === 'part_elco_cap') {
          // Stock THT radial electrolytic capacitors come with long uncut tinned leads
          for (const lx of [-0.026, 0.026]) {
            const leadLen = lx > 0 ? 0.22 : 0.19; // anode slightly longer than cathode
            const lead = new THREE.Mesh(
              this.trackGeo(new THREE.CylinderGeometry(0.0065, 0.0065, leadLen, 8)),
              silverMat,
            );
            lead.position.set(lx, -h * 0.5 - leadLen * 0.5, 0);
            unit.add(lead);
          }
          unit.rotation.x = Math.PI * 0.44;
          unit.position.set(xOff, r + 0.012, -0.07);
        } else {
          unit.position.set(xOff, h * 0.48, 0);
        }
        g.add(unit);
      }
    } else if (partId === 'part_glass_fuse') {
      const glass = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.22, 12)),
        this.trackMat(new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.12, transparent: true, opacity: 0.6 })),
      );
      glass.rotation.z = Math.PI / 2;
      glass.position.y = 0.04;
      const wire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 6)), copperMat);
      wire.rotation.z = Math.PI / 2;
      wire.position.y = 0.04;
      g.add(glass, wire);
      for (const sx of [-0.12, 0.12]) {
        const cap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.055, 12)), silverMat);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(sx, 0.04, 0);
        g.add(cap);
      }
    } else if (partId === 'part_thermal_paste') {
      const barrel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.28, 14)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35 })),
      );
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0, 0.05, 0);
      const plunger = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 10)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })),
      );
      plunger.rotation.z = Math.PI / 2;
      plunger.position.set(-0.2, 0.05, 0);
      const tip = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.02, 0.09, 10)), whiteMat);
      tip.rotation.z = -Math.PI / 2;
      tip.position.set(0.18, 0.05, 0);
      g.add(barrel, plunger, tip);
    } else if (partId === 'part_ipa_cleaner') {
      const bottle = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.075, 0.08, 0.25, 14)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })),
      );
      bottle.position.set(0, 0.125, 0);
      const neck = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 0.07, 12)), whiteMat);
      neck.position.set(0, 0.28, 0);
      const label = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.078, 0.082, 0.12, 14)), whiteMat);
      label.position.set(0, 0.13, 0);
      g.add(bottle, neck, label);
    } else if (partId === 'part_solder_flux') {
      const spool = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 })),
      );
      spool.position.set(-0.07, 0.06, 0);
      const tinWrap = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.08, 16)),
        silverMat,
      );
      tinWrap.position.set(-0.07, 0.06, 0);
      const fluxJar = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 14)),
        copperMat,
      );
      fluxJar.position.set(0.11, 0.04, 0);
      g.add(spool, tinWrap, fluxJar);
    } else if (partId === 'part_solder_wick') {
      const reel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })),
      );
      reel.position.set(0, 0.025, 0);
      const braid = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.068, 0.015, 8, 18)),
        copperMat,
      );
      braid.rotation.x = Math.PI / 2;
      braid.position.set(0, 0.025, 0);
      g.add(reel, braid);
    } else if (partId === 'part_esd_brush_swab') {
      const handle = new THREE.Mesh(
        this.trackGeo(createPillBarGeo(0.24, 0.024, 0.04, 4)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })),
      );
      handle.position.set(-0.02, 0.02, 0);
      const bristles = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.06, 0.045, 0.036, 0.005)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.7 })),
      );
      bristles.position.set(0.12, 0.025, 0);
      g.add(handle, bristles);
    } else if (partId === 'part_lcd_screen') {
      const frame = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(0.32, 0.02, 0.56, 0.03, 0.004, 4)),
        darkMat,
      );
      frame.position.y = 0.015;
      const glass = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(0.3, 0.008, 0.53, 0.025, 0.002, 4)),
        this.trackMat(new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, clearcoat: 1 })),
      );
      glass.position.y = 0.026;
      const flexTail = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.12, 0.008, 0.1, 0.002)),
        copperMat,
      );
      flexTail.position.set(0.08, 0.014, -0.3);
      g.add(frame, glass, flexTail);
    } else if (partId === 'part_charging_port') {
      const board = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(0.28, 0.02, 0.14, 0.02, 0.003, 4)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 })),
      );
      board.position.y = 0.015;
      const socket = new THREE.Mesh(
        this.trackGeo(createPillBarGeo(0.14, 0.044, 0.12, 4)),
        silverMat,
      );
      socket.position.set(0, 0.034, 0.04);
      g.add(board, socket);
    } else if (partId === 'part_power_flex') {
      const strip = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.07, 0.008, 0.28, 0.002)),
        copperMat,
      );
      strip.position.y = 0.012;
      const dome = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.016, 12)), silverMat);
      dome.position.set(0, 0.02, 0);
      g.add(strip, dome);
    } else if (partId === 'part_pmic_ic') {
      const pkg = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.14, 0.026, 0.14, 0.005)),
        darkMat,
      );
      pkg.position.y = 0.018;
      const dot = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 10)), whiteMat);
      dot.position.set(-0.04, 0.032, -0.04);
      const cap = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.05, 0.02, 0.03, 0.003)),
        copperMat,
      );
      cap.position.set(0.12, 0.016, 0);
      g.add(pkg, dot, cap);
    } else if (partId === 'part_power_mosfet' || partId === 'part_schottky_diode') {
      const count = partId === 'part_power_mosfet' ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const xOff = count === 2 ? (i === 0 ? -0.095 : 0.095) : 0;
        const tab = new THREE.Mesh(
          this.trackGeo(createChamferedBlockGeo(0.11, 0.016, 0.07, 0.003)),
          silverMat,
        );
        tab.position.set(xOff, 0.012, -0.1);
        const body = new THREE.Mesh(
          this.trackGeo(createChamferedBlockGeo(0.11, 0.036, 0.09, 0.005)),
          darkMat,
        );
        body.position.set(xOff, 0.022, -0.03);
        g.add(tab, body);
        // Stock TO-220 THT parts ship with long uncut 14mm legs ready for insertion & trimming
        for (let l = -1; l <= 1; l++) {
          const lead = new THREE.Mesh(
            this.trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.21, 6)),
            silverMat,
          );
          lead.rotation.x = Math.PI / 2;
          lead.position.set(xOff + l * 0.032, 0.014, 0.12);
          g.add(lead);
        }
      }
    } else if (partId === 'part_jumper_wire') {
      // Three calibrated enameled copper micro-jumper spools (0.01mm, 0.02mm, 0.10mm) on holder rack
      const rackBar = new THREE.Mesh(
        this.trackGeo(createPillBarGeo(0.3, 0.02, 0.04, 4)),
        darkMat,
      );
      rackBar.position.set(0, 0.014, 0);
      g.add(rackBar);
      const spoolSpecs: Array<[number, number, number]> = [
        [-0.09, 0.046, 0x38bdf8],
        [0.0, 0.052, 0xf59e0b],
        [0.09, 0.06, 0xef4444],
      ];
      for (const [sx, r, hubCol] of spoolSpecs) {
        const hub = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.056, 14)),
          this.trackMat(new THREE.MeshStandardMaterial({ color: hubCol, roughness: 0.42 })),
        );
        hub.position.set(sx, 0.045, 0);
        const coil = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(r * 0.68, 0.015, 8, 16)),
          copperMat,
        );
        coil.rotation.x = Math.PI / 2;
        coil.position.set(sx, 0.045, 0);
        g.add(hub, coil);
      }
    } else if (partId === 'part_uv_epoxy') {
      // Emerald green UV curable solder-mask resin syringe
      const barrel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.26, 14)),
        this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x10b981,
            roughness: 0.16,
            clearcoat: 1.0,
            transparent: true,
            opacity: 0.78,
          }),
        ),
      );
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0, 0.048, 0);
      const plunger = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.15, 10)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 })),
      );
      plunger.rotation.z = Math.PI / 2;
      plunger.position.set(-0.18, 0.048, 0);
      const tip = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.018, 0.085, 10)), darkMat);
      tip.rotation.z = -Math.PI / 2;
      tip.position.set(0.16, 0.048, 0);
      g.add(barrel, plunger, tip);
    } else {
      const block = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(0.24, 0.08, 0.09, 0.008)),
        whiteMat,
      );
      block.position.y = 0.04;
      g.add(block);
    }

    return g;
  }

  public setLanguage(lang: AppLanguage, maxAnisotropy: number): void {
    if (this.language === lang) return;
    this.language = lang;

    const hdrLabel =
      lang === 'en'
        ? ['PARTS CABINET', 'ESD STOCK STORAGE']
        : lang === 'id'
          ? ['LEMARI KOMPONEN', 'STOK SPARE PART ESD']
          : ['ALMARI KOMPONEN', 'STOK ALAT GANTI ESD'];
    this.cabHeaderMat.map?.dispose();
    this.cabHeaderMat.map = this.createHeaderTexture(hdrLabel[0], hdrLabel[1], maxAnisotropy);
    this.cabHeaderMat.needsUpdate = true;

    const trayTitle =
      lang === 'en' ? 'NEW PARTS TRAY' : lang === 'id' ? 'BAKI PART BARU' : 'TALAM PART BAHARU';
    const traySub = lang === 'en' ? 'PICKED FROM CABINET' : 'AMBIL DARI ALMARI';
    this.trayLabelMat.map?.dispose();
    this.trayLabelMat.map = this.createHeaderTexture(trayTitle, traySub, maxAnisotropy);
    this.trayLabelMat.needsUpdate = true;

    this.drawers.forEach((dr) => {
      dr.labelMat.map?.dispose();
      dr.labelMat.map = this.createDrawerLabelTexture(
        dr.def.code,
        dr.def.labels[lang] ?? dr.def.labels.ms,
        dr.def.accentHex,
        maxAnisotropy,
      );
      dr.labelMat.needsUpdate = true;
    });
  }

  public syncStock(stock: Record<SparePartId, SparePartStockEntry>): void {
    for (const partId of Object.keys(stock) as SparePartId[]) {
      this.stockCache[partId] = stock[partId]?.quantity ?? 0;
    }

    this.drawers.forEach((dr) => {
      let anyInStock = false;
      dr.stockGroups.forEach((meshGroup, partId) => {
        const qty = this.stockCache[partId] ?? 0;
        meshGroup.visible = qty > 0;
        if (qty > 0) anyInStock = true;
      });
      if (!anyInStock) {
        dr.ledMat.color.setHex(0xef4444);
        dr.ledMat.emissive.setHex(0xef4444);
      } else {
        dr.ledMat.color.setHex(0x22c55e);
        dr.ledMat.emissive.setHex(0x22c55e);
      }
    });
  }

  public setTargetRequirement(partId: SparePartId | null, alreadyStaged: boolean): void {
    this.requiredPartId = partId;
    this.requiredAlreadyStaged = alreadyStaged;

    const targetDrawerId = partId ? getDrawerForSparePart(partId) : null;
    this.drawers.forEach((dr, dId) => {
      if (targetDrawerId && dId === targetDrawerId && !alreadyStaged) {
        dr.targetOpen = 0.62;
        dr.manualOpen = true;
      } else if (targetDrawerId && dId === targetDrawerId && alreadyStaged) {
        dr.targetOpen = dr.manualOpen ? 0.24 : 0;
      } else {
        dr.manualOpen = false;
        dr.targetOpen = 0;
      }
    });
  }

  public setHoveredDrawer(drawerId: CabinetDrawerId | null): void {
    this.hoveredDrawerId = drawerId;
  }

  public toggleDrawer(drawerId: CabinetDrawerId): boolean {
    const dr = this.drawers.get(drawerId);
    if (!dr) return false;
    const isCurrentlyOpen = dr.targetOpen > 0.25 || dr.currentOpen > 0.25;
    if (isCurrentlyOpen) {
      dr.manualOpen = false;
      dr.targetOpen = 0;
      dr.pulseBoost = 0;
      return false;
    }
    dr.manualOpen = true;
    dr.targetOpen = 0.82;
    dr.pulseBoost = 0.85;
    this.promptFlashTimer = 1.2;
    return true;
  }

  public toggleAllDrawers(): boolean {
    let anyOpen = false;
    this.drawers.forEach((dr) => {
      if (dr.targetOpen > 0.2 || dr.currentOpen > 0.2) anyOpen = true;
    });
    const nextOpen = !anyOpen;
    this.drawers.forEach((dr) => {
      dr.manualOpen = nextOpen;
      dr.targetOpen = nextOpen ? 0.78 : 0;
      dr.pulseBoost = nextOpen ? 0.65 : 0;
    });
    return nextOpen;
  }

  public isAnyDrawerOpen(): boolean {
    let open = false;
    this.drawers.forEach((dr) => {
      if (dr.targetOpen > 0.2 || dr.currentOpen > 0.2) open = true;
    });
    return open;
  }

  public flashDrawerPrompt(drawerId: CabinetDrawerId): void {
    this.promptFlashTimer = 1.4;
    const dr = this.drawers.get(drawerId);
    if (dr) {
      dr.manualOpen = true;
      dr.targetOpen = Math.max(dr.targetOpen, 0.76);
      dr.pulseBoost = 1.0;
    }
  }

  public startPickupAnimation(partId: SparePartId): void {
    this.clearStaged();

    const drawerId = getDrawerForSparePart(partId);
    const dr = this.drawers.get(drawerId);
    if (dr) {
      dr.manualOpen = true;
      dr.targetOpen = 0.85;
    }

    const mesh = this.buildPartMesh(partId, 0.92);
    const fromPos = new THREE.Vector3();
    if (dr) {
      dr.group.getWorldPosition(fromPos);
      fromPos.y += 0.08;
      fromPos.x += 0.14;
      fromPos.z += 0.18;
    } else {
      fromPos.set(-3.0, 0.7, -1.3);
    }

    mesh.position.copy(fromPos);
    this.root.add(mesh);
    this.stagedObject = mesh;
    this.stagedPartId = partId;
    this.stagedFlight = {
      kind: 'to_tray',
      elapsed: 0,
      duration: 0.52,
      from: fromPos,
      to: this.stagingAnchorWorld.clone(),
    };
  }

  public startInstallFlight(
    targetWorldPos: THREE.Vector3,
    durationSec: number,
    onArrive: () => void,
  ): void {
    if (!this.stagedObject) {
      onArrive();
      return;
    }
    const fromPos = this.stagedObject.position.clone();
    this.stagedFlight = {
      kind: 'to_pcb',
      elapsed: 0,
      duration: Math.max(0.25, durationSec),
      from: fromPos,
      to: targetWorldPos.clone(),
      onArrive,
    };
  }

  public consumeStaged(): void {
    this.clearStaged();
  }

  public clearStaged(): void {
    if (this.stagedObject) {
      this.root.remove(this.stagedObject);
      this.stagedObject = null;
    }
    this.stagedPartId = null;
    this.stagedFlight = { kind: 'idle' };
  }

  public getStagedPartId(): SparePartId | null {
    return this.stagedPartId;
  }

  public update(delta: number, elapsed: number): void {
    if (this.promptFlashTimer > 0) {
      this.promptFlashTimer = Math.max(0, this.promptFlashTimer - delta);
    }

    const reqDrawerId =
      this.requiredPartId && !this.requiredAlreadyStaged
        ? getDrawerForSparePart(this.requiredPartId)
        : null;

    this.drawers.forEach((dr, dId) => {
      dr.currentOpen = THREE.MathUtils.damp(dr.currentOpen, dr.targetOpen, 7.5, delta);
      dr.group.position.z = dr.baseZ + dr.currentOpen * 0.34;
      dr.pulseBoost = Math.max(0, dr.pulseBoost - delta * 1.4);

      const isHovered = this.hoveredDrawerId === dId;
      const isNeeded = reqDrawerId === dId;

      if (isHovered) {
        dr.frontGlowMat.emissive.setHex(0xf59e0b);
        dr.frontGlowMat.emissiveIntensity = 0.55;
      } else if (isNeeded) {
        const pulse = 0.35 + Math.sin(elapsed * 5.2) * 0.25 + dr.pulseBoost * 0.4;
        dr.frontGlowMat.emissive.setHex(0x22d3ee);
        dr.frontGlowMat.emissiveIntensity = pulse;
        dr.ledMat.emissive.setHex(0x22d3ee);
        dr.ledMat.emissiveIntensity = 1.4 + Math.sin(elapsed * 7.0) * 0.6;
      } else {
        dr.frontGlowMat.emissive.setHex(0x000000);
        dr.frontGlowMat.emissiveIntensity = 0;
        dr.ledMat.emissiveIntensity = 0.7;
      }
    });

    // Update staged part flight (drawer -> tray, or tray -> PCB)
    if (this.stagedObject) {
      if (this.stagedFlight.kind === 'to_tray') {
        this.stagedFlight.elapsed += delta;
        const t = Math.min(1, this.stagedFlight.elapsed / this.stagedFlight.duration);
        const smooth = 1 - Math.pow(1 - t, 3);
        _vFrom.copy(this.stagedFlight.from);
        _vTo.copy(this.stagedFlight.to);
        _vCur.lerpVectors(_vFrom, _vTo, smooth);
        _vCur.y += Math.sin(t * Math.PI) * 0.42;
        this.stagedObject.position.copy(_vCur);
        this.stagedObject.rotation.y = (1 - smooth) * 0.4 + 0.16;
        if (t >= 1) {
          this.stagedFlight = { kind: 'idle' };
        }
      } else if (this.stagedFlight.kind === 'to_pcb') {
        this.stagedFlight.elapsed += delta;
        const t = Math.min(1, this.stagedFlight.elapsed / this.stagedFlight.duration);
        const smooth = t * t * (3 - 2 * t);
        _vFrom.copy(this.stagedFlight.from);
        _vTo.copy(this.stagedFlight.to);
        _vCur.lerpVectors(_vFrom, _vTo, smooth);
        _vCur.y += Math.sin(t * Math.PI) * 0.45;
        this.stagedObject.position.copy(_vCur);
        this.stagedObject.rotation.y = THREE.MathUtils.lerp(0.16, 0, smooth);
        if (t >= 1) {
          const cb = this.stagedFlight.onArrive;
          this.clearStaged();
          cb();
        }
      } else {
        // Gentle ready hover on the staging tray
        this.stagedObject.position.set(
          this.stagingAnchorWorld.x,
          this.stagingAnchorWorld.y + 0.015 + Math.sin(elapsed * 3.1) * 0.01,
          this.stagingAnchorWorld.z,
        );
        this.stagedObject.rotation.y = 0.16 + Math.sin(elapsed * 1.4) * 0.08;
      }
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
