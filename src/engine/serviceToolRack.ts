import * as THREE from 'three';
import { AppLanguage, ToolId } from '../types/repair';
import { createChamferedBlockGeo, createPillBarGeo, createRoundedSlabGeo } from './geoUtils';
import { createCeramicResistorTexture, createThermalCamScreenTexture } from './textures';

interface RackSlotDef {
  toolId: ToolId;
  code: string;
  accentHex: number;
  labels: Record<AppLanguage, string>;
  localPos: [number, number, number];
}

const RACK_SLOTS: RackSlotDef[] = [
  {
    toolId: 'inspect',
    code: '1',
    accentHex: 0x38bdf8,
    labels: { ms: 'SPUDGER', id: 'SPUDGER', en: 'SPUDGER' },
    localPos: [-0.46, 0.08, -0.78],
  },
  {
    toolId: 'screwdriver',
    code: '2',
    accentHex: 0xf59e0b,
    labels: { ms: 'SKRU', id: 'OBENG', en: 'DRIVER' },
    localPos: [0.0, 0.08, -0.78],
  },
  {
    toolId: 'safety',
    code: '3',
    accentHex: 0x10b981,
    labels: { ms: 'SAFETY K3', id: 'SAFETY K3', en: 'SAFETY' },
    localPos: [0.46, 0.08, -0.78],
  },
  {
    toolId: 'thermal',
    code: '6',
    accentHex: 0x22d3ee,
    labels: { ms: 'IPA & PES', id: 'IPA & PASTA', en: 'IPA / PASTE' },
    localPos: [-0.46, 0.08, -0.14],
  },
  {
    toolId: 'multimeter',
    code: '4',
    accentHex: 0xfacc15,
    labels: { ms: 'PROBE DMM', id: 'PROBE DMM', en: 'DMM PROBE' },
    localPos: [0.0, 0.08, -0.14],
  },
  {
    toolId: 'thermal_cam',
    code: '7',
    accentHex: 0xf97316,
    labels: { ms: 'KAMERA IR', id: 'KAMERA IR', en: 'IR CAM' },
    localPos: [0.46, 0.08, -0.14],
  },
  {
    toolId: 'solder',
    code: '5',
    accentHex: 0xef4444,
    labels: { ms: 'SOLDER 350°', id: 'SOLDER 350°', en: 'SOLDER 350°' },
    localPos: [-0.62, 0.08, 0.54],
  },
  {
    toolId: 'hot_air',
    code: '8',
    accentHex: 0xfb923c,
    labels: { ms: 'HOT AIR', id: 'HOT AIR', en: 'HOT AIR' },
    localPos: [-0.14, 0.08, 0.54],
  },
  {
    toolId: 'cutter',
    code: '9',
    accentHex: 0x14b8a6,
    labels: { ms: 'CUTTER', id: 'CUTTER', en: 'CUTTER' },
    localPos: [0.3, 0.08, 0.54],
  },
  {
    toolId: 'sucker',
    code: '0',
    accentHex: 0xa855f7,
    labels: { ms: 'SUCKER', id: 'SUCKER', en: 'SUCKER' },
    localPos: [0.68, 0.08, 0.54],
  },
];

interface RackSlotRuntime {
  def: RackSlotDef;
  toolPropGroup: THREE.Group;
  baseY: number;
  ledMat: THREE.MeshStandardMaterial;
  padMat: THREE.MeshStandardMaterial;
  labelMat: THREE.MeshStandardMaterial;
  currentLift: number;
}

function makeRackHeaderTexture(lang: AppLanguage, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1320';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 90);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(18, 22, 10, 52);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  const title =
    lang === 'en'
      ? 'SERVICE TOOLS RACK'
      : lang === 'id'
        ? 'RAK ALAT SERVIS 3D'
        : 'RAK ALATAN SERVIS 3D';
  ctx.fillText(title, 42, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeSlotBadgeTexture(def: RackSlotDef, lang: AppLanguage, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0a101b';
  ctx.fillRect(0, 0, 256, 72);
  ctx.strokeStyle = '#' + def.accentHex.toString(16).padStart(6, '0');
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 68);

  ctx.fillStyle = '#' + def.accentHex.toString(16).padStart(6, '0');
  ctx.fillRect(8, 12, 40, 48);
  ctx.fillStyle = '#090d14';
  ctx.font = '800 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.code, 28, 37);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(def.labels[lang] ?? def.labels.ms, 58, 37);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeSolderDisplayTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#0b1912';
  ctx.fillRect(22, 18, 212, 62);
  ctx.fillStyle = '#ef4444';
  ctx.font = '700 42px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('350°C', 128, 50);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('HAKKO 936 STATION', 128, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeHotAirDisplayTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#18110c';
  ctx.fillRect(18, 16, 220, 62);
  ctx.fillStyle = '#fb923c';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('350°C 60%', 128, 48);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('858D HOT AIR', 128, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export class ServiceToolRackRig {
  public readonly root = new THREE.Group();
  public readonly interactiveMeshes: THREE.Mesh[] = [];

  private slots = new Map<ToolId, RackSlotRuntime>();
  private activeTool: ToolId = 'inspect';
  private hoveredTool: ToolId | null = null;
  private isOverDevice = false;
  private language: AppLanguage = 'ms';

  private headerLabelMat!: THREE.MeshStandardMaterial;
  private solderTipGlowMat!: THREE.MeshStandardMaterial;

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  constructor(maxAnisotropy: number, language: AppLanguage = 'ms') {
    this.language = language;
    // Right-hand side of ESD workbench mat, between magnetic screw pad and benchtop DMM
    this.root.position.set(2.9, 0.012, -0.2);
    this.root.rotation.y = -0.34;
    this.buildRack(maxAnisotropy);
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

  private buildRack(maxAniso: number): void {
    const matRackBase = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.56, metalness: 0.35 }),
    );
    const matTrim = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.34, metalness: 0.72 }),
    );
    const matRubber = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88, metalness: 0.05 }),
    );
    const matChrome = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 }),
    );
    const matDarkSteel = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.86 }),
    );
    const matRed = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.2 }),
    );
    const matOrange = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5, metalness: 0.15 }),
    );
    const matBlue = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.52, metalness: 0.18 }),
    );
    const matGold = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.95 }),
    );
    const matBrass = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.82 }),
    );
    this.solderTipGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.92,
        roughness: 0.2,
        emissive: 0xff5500,
        emissiveIntensity: 0.45,
      }),
    );

    const matTeal = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.45, metalness: 0.18 }),
    );

    const matPurple = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.36, metalness: 0.48 }),
    );
    const matPtfe = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34, metalness: 0.04 }),
    );

    // Primary beveled aluminum tool organizer deck
    const baseDeck = new THREE.Mesh(
      this.trackGeo(createRoundedSlabGeo(1.88, 0.08, 2.02, 0.08, 0.01, 4)),
      matRackBase,
    );
    baseDeck.position.set(0.02, 0.04, -0.05);
    baseDeck.castShadow = true;
    baseDeck.receiveShadow = true;
    this.root.add(baseDeck);

    // Metallic rail frame & magnetic bar strip
    const backRail = new THREE.Mesh(
      this.trackGeo(createPillBarGeo(1.88, 0.12, 0.08, 4)),
      matTrim,
    );
    backRail.position.set(0.02, 0.1, -1.02);
    backRail.castShadow = true;
    this.root.add(backRail);

    const headerTex = this.trackTex(makeRackHeaderTexture(this.language, maxAniso));
    this.headerLabelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: headerTex, roughness: 0.4, metalness: 0.1 }),
    );
    const headerPlate = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.62, 0.16)),
      this.headerLabelMat,
    );
    headerPlate.position.set(0.02, 0.145, -0.975);
    headerPlate.rotation.x = -0.35;
    this.root.add(headerPlate);

    // Build all 10 tool cradles & resting tool props
    for (const def of RACK_SLOTS) {
      const [sx, sy, sz] = def.localPos;
      const isStation = def.toolId === 'solder' || def.toolId === 'hot_air';
      const padW = isStation ? 0.44 : def.toolId === 'cutter' || def.toolId === 'sucker' ? 0.34 : 0.36;
      const padD = isStation ? 0.56 : 0.54;

      const padMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0e1624,
          roughness: 0.65,
          metalness: 0.2,
          emissive: def.accentHex,
          emissiveIntensity: 0.04,
        }),
      );
      const padMesh = new THREE.Mesh(
        this.trackGeo(createRoundedSlabGeo(padW, 0.016, padD, 0.035, 0.004, 4)),
        padMat,
      );
      padMesh.position.set(sx, sy + 0.008, sz);
      padMesh.receiveShadow = true;
      padMesh.userData.rackToolId = def.toolId;
      this.interactiveMeshes.push(padMesh);
      this.root.add(padMesh);

      // Slot LED bar
      const ledMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: def.accentHex,
          emissive: def.accentHex,
          emissiveIntensity: 0.25,
          roughness: 0.3,
        }),
      );
      const ledMesh = new THREE.Mesh(
        this.trackGeo(createChamferedBlockGeo(padW - 0.06, 0.012, 0.02, 0.003)),
        ledMat,
      );
      ledMesh.position.set(sx, sy + 0.018, sz - padD * 0.44);
      this.root.add(ledMesh);

      // Crisp number + name badge at front of slot
      const badgeTex = this.trackTex(makeSlotBadgeTexture(def, this.language, maxAniso));
      const labelMat = this.trackMat(
        new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.35, metalness: 0.08 }),
      );
      const badgeMesh = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(padW - 0.04, 0.1)),
        labelMat,
      );
      badgeMesh.position.set(sx, sy + 0.02, sz + padD * 0.39);
      badgeMesh.rotation.x = -Math.PI * 0.42;
      this.root.add(badgeMesh);

      // Invisible generous raycast box so clicking the tool or cradle is effortless
      const hitBox = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(padW, 0.28, padD)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
      );
      hitBox.position.set(sx, sy + 0.14, sz);
      hitBox.userData.rackToolId = def.toolId;
      this.interactiveMeshes.push(hitBox);
      this.root.add(hitBox);

      // Build the composite 3D tool resting in this slot
      const propGroup = new THREE.Group();
      const baseY = sy + 0.022;
      propGroup.position.set(sx, baseY, sz - 0.02);

      if (def.toolId === 'inspect') {
        // Curved ESD Tweezers + Black Nylon Spudger
        const armL = new THREE.Mesh(this.trackGeo(createChamferedBlockGeo(0.018, 0.016, 0.36, 0.003)), matDarkSteel);
        armL.position.set(-0.075, 0.015, 0);
        armL.rotation.y = 0.06;
        const armR = new THREE.Mesh(this.trackGeo(createChamferedBlockGeo(0.018, 0.016, 0.36, 0.003)), matDarkSteel);
        armR.position.set(-0.045, 0.015, 0);
        armR.rotation.y = -0.06;
        const grip = new THREE.Mesh(this.trackGeo(createChamferedBlockGeo(0.058, 0.028, 0.12, 0.006)), matRubber);
        grip.position.set(-0.06, 0.018, -0.09);

        const spudgerShaft = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.015, 0.018, 0.34, 10)), matRubber);
        spudgerShaft.rotation.x = Math.PI / 2;
        spudgerShaft.position.set(0.065, 0.02, 0);
        const spudgerTip = new THREE.Mesh(this.trackGeo(createChamferedBlockGeo(0.042, 0.008, 0.08, 0.002)), matRubber);
        spudgerTip.position.set(0.065, 0.014, 0.17);
        propGroup.add(armL, armR, grip, spudgerShaft, spudgerTip);
      } else if (def.toolId === 'screwdriver') {
        // Precision #000 Driver resting on slanted cradle
        const holderBlock = new THREE.Mesh(this.trackGeo(createRoundedSlabGeo(0.18, 0.04, 0.08, 0.015, 0.006, 4)), matTrim);
        holderBlock.position.set(0, 0.02, -0.1);
        const driverHandle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.042, 0.036, 0.24, 14)), matRubber);
        driverHandle.rotation.x = Math.PI / 2 - 0.14;
        driverHandle.position.set(0, 0.065, -0.06);
        const cap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.038, 0.042, 0.06, 14)), matRed);
        cap.rotation.x = Math.PI / 2 - 0.14;
        cap.position.set(0, 0.085, -0.19);
        const shaft = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.18, 10)), matChrome);
        shaft.rotation.x = Math.PI / 2 - 0.14;
        shaft.position.set(0, 0.038, 0.12);
        propGroup.add(holderBlock, driverHandle, cap, shaft);
      } else if (def.toolId === 'safety') {
        // 2.2kΩ HV Ceramic Discharge Probe + Ground Clip + ESD Wrist Band Loop
        const cerBody = new THREE.Mesh(
          this.trackGeo(createChamferedBlockGeo(0.075, 0.055, 0.2, 0.008)),
          this.trackMat(
            new THREE.MeshStandardMaterial({
              map: this.trackTex(createCeramicResistorTexture(maxAniso)),
              roughness: 0.45,
            }),
          ),
        );
        cerBody.position.set(-0.04, 0.03, -0.02);
        const probeTip = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.014, 0.11, 10)), matGold);
        probeTip.rotation.x = Math.PI / 2;
        probeTip.position.set(-0.04, 0.03, 0.13);
        const hnd = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.028, 0.024, 0.14, 12)), matRed);
        hnd.rotation.x = Math.PI / 2;
        hnd.position.set(-0.04, 0.03, -0.15);
        const esdLoop = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(0.065, 0.018, 10, 22)),
          matBlue,
        );
        esdLoop.rotation.x = Math.PI / 2;
        esdLoop.position.set(0.085, 0.022, 0.05);
        propGroup.add(cerBody, probeTip, hnd, esdLoop);
      } else if (def.toolId === 'thermal') {
        // IPA Anti-Static Brush + Thermal Paste Syringe
        const brushHnd = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.02, 0.015, 0.26, 12)), matRubber);
        brushHnd.rotation.x = Math.PI / 2;
        brushHnd.position.set(-0.07, 0.022, -0.05);
        const ferrule = new THREE.Mesh(this.trackGeo(createChamferedBlockGeo(0.065, 0.022, 0.06, 0.004)), matChrome);
        ferrule.position.set(-0.07, 0.022, 0.1);
        const bristles = new THREE.Mesh(
          this.trackGeo(createChamferedBlockGeo(0.06, 0.018, 0.07, 0.004)),
          this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })),
        );
        bristles.position.set(-0.07, 0.02, 0.16);

        const barrel = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.22, 14)),
          this.trackMat(
            new THREE.MeshStandardMaterial({
              color: 0xe2e8f0,
              roughness: 0.2,
              transparent: true,
              opacity: 0.7,
            }),
          ),
        );
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0.07, 0.032, 0.02);
        const plunger = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.15, 10)), matOrange);
        plunger.rotation.x = Math.PI / 2;
        plunger.position.set(0.07, 0.032, -0.13);
        const syringeTip = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.012, 0.06, 10)), matRubber);
        syringeTip.rotation.x = Math.PI / 2;
        syringeTip.position.set(0.07, 0.032, 0.16);
        propGroup.add(brushHnd, ferrule, bristles, barrel, plunger, syringeTip);
      } else if (def.toolId === 'multimeter') {
        // Twin Black (- COM) & Red (+ VΩmA) Resting Probes in twin cradle
        const buildMiniProbe = (mat: THREE.Material, xOff: number) => {
          const g = new THREE.Group();
          const body = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.022, 0.018, 0.24, 12)), mat);
          body.rotation.x = Math.PI / 2;
          body.position.set(xOff, 0.03, -0.04);
          const guard = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 12)), mat);
          guard.rotation.x = Math.PI / 2;
          guard.position.set(xOff, 0.03, 0.08);
          const tip = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.009, 0.09, 10)), matGold);
          tip.rotation.x = Math.PI / 2;
          tip.position.set(xOff, 0.03, 0.14);
          g.add(body, guard, tip);
          return g;
        };
        propGroup.add(buildMiniProbe(matRubber, -0.065), buildMiniProbe(matRed, 0.065));
      } else if (def.toolId === 'thermal_cam') {
        // Upright Docked FLIR Thermal Camera
        const body = new THREE.Mesh(
          this.trackGeo(createRoundedSlabGeo(0.16, 0.12, 0.22, 0.025, 0.008, 4)),
          matRubber,
        );
        body.position.set(0, 0.14, 0);
        const bumper = new THREE.Mesh(
          this.trackGeo(createRoundedSlabGeo(0.175, 0.045, 0.23, 0.025, 0.006, 4)),
          matOrange,
        );
        bumper.position.set(0, 0.185, 0);
        const grip = new THREE.Mesh(
          this.trackGeo(createChamferedBlockGeo(0.075, 0.12, 0.08, 0.01)),
          matRubber,
        );
        grip.position.set(0, 0.06, 0.04);
        const lens = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.04, 0.045, 0.05, 14)), matDarkSteel);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, 0.135, -0.12);
        const irGlass = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.015, 14)),
          matOrange,
        );
        irGlass.rotation.x = Math.PI / 2;
        irGlass.position.set(0, 0.135, -0.145);
        const scr = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(0.12, 0.075)),
          this.trackMat(
            new THREE.MeshBasicMaterial({
              map: this.trackTex(createThermalCamScreenTexture(maxAniso)),
            }),
          ),
        );
        scr.position.set(0, 0.14, 0.112);
        propGroup.add(body, bumper, grip, lens, irGlass, scr);
      } else if (def.toolId === 'solder') {
        // Compact Hakko Soldering Station Box + Brass Sponge Cup + Resting Iron (fitted in 0.48 wide slot)
        const station = new THREE.Mesh(
          this.trackGeo(createRoundedSlabGeo(0.2, 0.15, 0.25, 0.024, 0.008, 4)),
          matBlue,
        );
        station.position.set(sx - 0.11, baseY + 0.075, sz - 0.04);
        const stationFace = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(0.18, 0.11)),
          this.trackMat(
            new THREE.MeshStandardMaterial({
              map: this.trackTex(makeSolderDisplayTexture(maxAniso)),
              roughness: 0.28,
            }),
          ),
        );
        stationFace.position.set(sx - 0.11, baseY + 0.08, sz + 0.087);

        const spongeCup = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.068, 0.06, 0.06, 16)), matDarkSteel);
        spongeCup.position.set(sx + 0.115, baseY + 0.03, sz + 0.05);
        const brassWool = new THREE.Mesh(
          this.trackGeo(new THREE.SphereGeometry(0.052, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65)),
          matBrass,
        );
        brassWool.position.set(sx + 0.115, baseY + 0.038, sz + 0.05);

        const springStand = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 0.15, 12)), matChrome);
        springStand.rotation.x = 0.55;
        springStand.position.set(sx + 0.115, baseY + 0.095, sz - 0.08);

        const ironGrip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.024, 0.022, 0.2, 12)), matBlue);
        ironGrip.rotation.x = 0.55;
        ironGrip.position.set(0.115, 0.175, -0.14);
        const barrel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.13, 10)), matChrome);
        barrel.rotation.x = 0.55;
        barrel.position.set(0.115, 0.082, -0.06);
        const ironTip = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.009, 0.054, 10)), this.solderTipGlowMat);
        ironTip.rotation.x = 0.55 + Math.PI;
        ironTip.position.set(0.115, 0.03, -0.01);

        this.root.add(station, stationFace, spongeCup, brassWool, springStand);
        propGroup.add(ironGrip, barrel, ironTip);
      } else if (def.toolId === 'hot_air') {
        // 858D Hot Air Blower Station + Digital Readout + Side Cradle Gun (fitted in 0.48 wide slot)
        const stationBox = new THREE.Mesh(
          this.trackGeo(createRoundedSlabGeo(0.21, 0.15, 0.25, 0.024, 0.008, 4)),
          matDarkSteel,
        );
        stationBox.position.set(sx - 0.105, baseY + 0.075, sz - 0.04);
        const stationFace = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(0.185, 0.11)),
          this.trackMat(
            new THREE.MeshStandardMaterial({
              map: this.trackTex(makeHotAirDisplayTexture(maxAniso)),
              roughness: 0.28,
            }),
          ),
        );
        stationFace.position.set(sx - 0.105, baseY + 0.08, sz + 0.087);

        const airKnob = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.022, 12)), matOrange);
        airKnob.rotation.x = Math.PI / 2;
        airKnob.position.set(sx - 0.03, baseY + 0.05, sz + 0.098);

        const cradle = new THREE.Mesh(
          this.trackGeo(createChamferedBlockGeo(0.105, 0.028, 0.16, 0.005)),
          matChrome,
        );
        cradle.position.set(sx + 0.115, baseY + 0.02, sz - 0.04);
        this.root.add(stationBox, stationFace, airKnob, cradle);

        // Resting hot air gun prop inside propGroup (lifts when selected!)
        const gunHandle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.032, 0.028, 0.22, 14)), matRubber);
        gunHandle.rotation.x = Math.PI / 2 - 0.18;
        gunHandle.position.set(0.115, 0.078, -0.04);
        const gunCollar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.036, 14)), matOrange);
        gunCollar.rotation.x = Math.PI / 2 - 0.18;
        gunCollar.position.set(0.115, 0.058, 0.07);
        const gunNozzle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.016, 0.025, 0.095, 12)), matChrome);
        gunNozzle.rotation.x = Math.PI / 2 - 0.18;
        gunNozzle.position.set(0.115, 0.042, 0.13);
        propGroup.add(gunHandle, gunCollar, gunNozzle);
      } else if (def.toolId === 'cutter') {
        // Diagonal Flush Wire Cutter resting on cradle
        const handleL = new THREE.Mesh(this.trackGeo(createChamferedBlockGeo(0.036, 0.024, 0.22, 0.006)), matTeal);
        handleL.position.set(-0.042, 0.02, -0.06);
        handleL.rotation.y = -0.18;
        const handleR = new THREE.Mesh(this.trackGeo(createChamferedBlockGeo(0.036, 0.024, 0.22, 0.006)), matTeal);
        handleR.position.set(0.042, 0.02, -0.06);
        handleR.rotation.y = 0.18;
        const pivot = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.028, 12)), matDarkSteel);
        pivot.position.set(0, 0.022, 0.06);
        const jawL = new THREE.Mesh(this.trackGeo(createChamferedBlockGeo(0.026, 0.018, 0.11, 0.004)), matChrome);
        jawL.position.set(-0.014, 0.022, 0.13);
        jawL.rotation.y = 0.14;
        const jawR = new THREE.Mesh(this.trackGeo(createChamferedBlockGeo(0.026, 0.018, 0.11, 0.004)), matChrome);
        jawR.position.set(0.014, 0.022, 0.13);
        jawR.rotation.y = -0.14;
        propGroup.add(handleL, handleR, pivot, jawL, jawR);
      } else if (def.toolId === 'sucker') {
        // Spring-loaded aluminum Desoldering Pump (Penyedut Timah) resting in cradle
        const barrel = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 14)),
          matPurple,
        );
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.038, -0.01);
        const gripBand = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.075, 14)),
          matGold,
        );
        gripBand.rotation.x = Math.PI / 2;
        gripBand.position.set(0, 0.038, 0.04);
        const nozzle = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(0.022, 0.085, 12)),
          matPtfe,
        );
        nozzle.rotation.x = Math.PI / 2;
        nozzle.position.set(0, 0.038, 0.145);
        const triggerBtn = new THREE.Mesh(
          this.trackGeo(createChamferedBlockGeo(0.024, 0.02, 0.032, 0.004)),
          matChrome,
        );
        triggerBtn.position.set(0, 0.074, 0.02);
        const plungerShaft = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 10)),
          matChrome,
        );
        plungerShaft.rotation.x = Math.PI / 2;
        plungerShaft.position.set(0, 0.038, -0.15);
        const plungerKnob = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.024, 12)),
          matRubber,
        );
        plungerKnob.rotation.x = Math.PI / 2;
        plungerKnob.position.set(0, 0.038, -0.195);
        propGroup.add(barrel, gripBand, nozzle, triggerBtn, plungerShaft, plungerKnob);
      }

      this.root.add(propGroup);
      this.slots.set(def.toolId, {
        def,
        toolPropGroup: propGroup,
        baseY,
        ledMat,
        padMat,
        labelMat,
        currentLift: 0,
      });
    }
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public setActiveTool(toolId: ToolId): void {
    this.activeTool = toolId;
  }

  public setHoveredTool(toolId: ToolId | null): void {
    this.hoveredTool = toolId;
  }

  public setOverDevice(over: boolean): void {
    this.isOverDevice = over;
  }

  public setLanguage(lang: AppLanguage, maxAniso: number): void {
    if (this.language === lang) return;
    this.language = lang;

    const oldHeader = this.headerLabelMat.map;
    this.headerLabelMat.map = this.trackTex(makeRackHeaderTexture(lang, maxAniso));
    this.headerLabelMat.needsUpdate = true;
    oldHeader?.dispose();

    this.slots.forEach((slot) => {
      const oldBadge = slot.labelMat.map;
      slot.labelMat.map = this.trackTex(makeSlotBadgeTexture(slot.def, lang, maxAniso));
      slot.labelMat.needsUpdate = true;
      oldBadge?.dispose();
    });
  }

  public update(delta: number, elapsed: number): void {
    if (!this.root.visible) return;

    this.solderTipGlowMat.emissiveIntensity = 0.4 + Math.sin(elapsed * 4.5) * 0.12;

    this.slots.forEach((slot, id) => {
      const isActive = id === this.activeTool;
      const isHover = id === this.hoveredTool;

      // Active tool sits gently lifted in "selected/in-use" stance (or tucked down when actively held over PCB)
      const targetLift = isActive ? (this.isOverDevice ? -0.005 : 0.065) : isHover ? 0.032 : 0;
      slot.currentLift = THREE.MathUtils.damp(slot.currentLift, targetLift, 14, delta);
      slot.toolPropGroup.position.y = slot.baseY + slot.currentLift;

      // Dim prop slightly if currently picked up in hand over the device
      const hidePropInHand = isActive && this.isOverDevice;
      slot.toolPropGroup.visible = !hidePropInHand;

      const targetLed = isActive ? 1.55 + Math.sin(elapsed * 5) * 0.25 : isHover ? 0.9 : 0.2;
      slot.ledMat.emissiveIntensity = THREE.MathUtils.damp(slot.ledMat.emissiveIntensity, targetLed, 12, delta);

      const targetPad = isActive ? 0.22 : isHover ? 0.14 : 0.03;
      slot.padMat.emissiveIntensity = THREE.MathUtils.damp(slot.padMat.emissiveIntensity, targetPad, 12, delta);
    });
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
