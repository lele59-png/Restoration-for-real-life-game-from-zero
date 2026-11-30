import * as THREE from 'three';
import { ToolId } from '../types/repair';

export class WorkbenchToolRig {
  public root: THREE.Group;
  private toolGroups: Record<ToolId, THREE.Group>;
  private reticleGroup: THREE.Group;
  private reticleMat: THREE.MeshBasicMaterial;
  private actionLight: THREE.PointLight;
  private solderTipMat: THREE.MeshStandardMaterial;

  private activeTool: ToolId = 'inspect';
  private isOverDevice = false;

  private targetPos = new THREE.Vector3(0, 1.5, 0);
  private currentPos = new THREE.Vector3(0, 1.5, 0);

  // Action animation state (plunge, spin, sweep, solder hold)
  private actionTimer = 0;
  private actionDuration = 0.42;
  private actionKind: 'none' | 'spin' | 'probe' | 'solder' | 'brush' | 'pry' | 'discharge' | 'scan' = 'none';
  private flashIntensity = 0;

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor() {
    this.root = new THREE.Group();

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const matChrome = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 }),
    );
    const matDarkGrip = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.12, roughness: 0.72 }),
    );
    const matRedAccent = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.25, roughness: 0.45 }),
    );
    const matGold = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.96, roughness: 0.18 }),
    );
    const matCopper = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97745, metalness: 0.9, roughness: 0.25 }),
    );
    const matBlueGrip = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.2, roughness: 0.55 }),
    );
    this.solderTipMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb8c4d4,
        metalness: 0.92,
        roughness: 0.22,
        emissive: 0xff5500,
        emissiveIntensity: 0.35,
      }),
    );

    // 1. INSPECT: ESD Precision Tweezers + Spudger
    const inspectGroup = new THREE.Group();
    const tArm1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.85, 0.04)), matChrome);
    tArm1.position.set(-0.025, 0.48, 0);
    tArm1.rotation.z = -0.05;
    const tArm2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.85, 0.04)), matChrome);
    tArm2.position.set(0.025, 0.48, 0);
    tArm2.rotation.z = 0.05;
    const tSleeve = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.35, 0.06)), matDarkGrip);
    tSleeve.position.y = 0.74;
    inspectGroup.rotation.x = 0.28;
    inspectGroup.rotation.z = -0.22;
    inspectGroup.add(tArm1, tArm2, tSleeve);

    // 2. SCREWDRIVER: Precision Anodized Phillips #000
    const screwGroup = new THREE.Group();
    const tip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.026, 0.12, 8)), matChrome);
    tip.rotation.x = Math.PI;
    tip.position.y = 0.06;
    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.46, 12)), matChrome);
    shaft.position.y = 0.34;
    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.055, 0.58, 16)), matDarkGrip);
    handle.position.y = 0.84;
    const redRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 16)), matRedAccent);
    redRing.position.y = 0.62;
    const swivelCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 16)), matRedAccent);
    swivelCap.position.y = 1.18;
    screwGroup.add(tip, shaft, handle, redRing, swivelCap);

    // 3. SAFETY K3: HV Discharge Resistor Probe & Ground Clip
    const safetyGroup = new THREE.Group();
    const sTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.024, 0.18, 10)), matGold);
    sTip.rotation.x = Math.PI;
    sTip.position.y = 0.09;
    const ceramicBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.34, 0.09)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.05 })),
    );
    ceramicBody.position.y = 0.36;
    const sHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.05, 0.52, 14)), matRedAccent);
    sHandle.position.y = 0.78;
    safetyGroup.rotation.x = 0.25;
    safetyGroup.rotation.z = -0.18;
    safetyGroup.add(sTip, ceramicBody, sHandle);

    // 4. MULTIMETER: Dual Red (+) and Black (-) Sharp Test Probes
    const mmGroup = new THREE.Group();
    const createProbe = (offsetX: number, matBody: THREE.Material, tiltZ: number) => {
      const pg = new THREE.Group();
      const needle = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.018, 0.22, 10)), matGold);
      needle.rotation.x = Math.PI;
      needle.position.y = 0.11;
      const guard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12)), matBody);
      guard.position.y = 0.24;
      const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.036, 0.68, 14)), matBody);
      body.position.y = 0.58;
      pg.position.x = offsetX;
      pg.rotation.z = tiltZ;
      pg.rotation.x = 0.26;
      pg.add(needle, guard, body);
      return pg;
    };
    mmGroup.add(createProbe(-0.09, matRedAccent, 0.12), createProbe(0.09, matDarkGrip, -0.12));

    // 5. SOLDERING IRON 350°C + Solder Wire
    const solderGroup = new THREE.Group();
    const ironTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.025, 0.18, 12)), this.solderTipMat);
    ironTip.rotation.x = Math.PI;
    ironTip.position.y = 0.09;
    const heaterBarrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.034, 0.032, 0.42, 14)), matChrome);
    heaterBarrel.position.y = 0.38;
    const corkCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.052, 0.12, 14)), matCopper);
    corkCollar.position.y = 0.62;
    const ironGrip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.058, 0.62, 16)), matBlueGrip);
    ironGrip.position.y = 0.96;
    // Solder tin wire approaching from left
    const solderWire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8)), matChrome);
    solderWire.position.set(-0.22, 0.22, 0.05);
    solderWire.rotation.z = -0.82;
    solderGroup.rotation.x = 0.35;
    solderGroup.rotation.z = -0.45;
    solderGroup.add(ironTip, heaterBarrel, corkCollar, ironGrip, solderWire);

    // 6. THERMAL / IPA BRUSH
    const thermalGroup = new THREE.Group();
    const bristles = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.18, 0.04)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92 })),
    );
    bristles.position.y = 0.09;
    const ferrule = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.12, 0.05)), matChrome);
    ferrule.position.y = 0.24;
    const brushHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.028, 0.64, 12)), matDarkGrip);
    brushHandle.position.y = 0.6;
    thermalGroup.rotation.x = 0.22;
    thermalGroup.rotation.z = -0.18;
    thermalGroup.add(bristles, ferrule, brushHandle);

    // 7. THERMAL CAMERA (FLIR Handheld IR Imager with Germanium Lens & Screen)
    const camGroup = new THREE.Group();
    const camHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.34)), matDarkGrip);
    camHead.position.set(0, 0.56, 0.04);
    const camBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.06, 0.35)), matRedAccent);
    camBumper.position.set(0, 0.62, 0.04);
    const irBarrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.075, 0.1, 16)), matChrome);
    irBarrel.rotation.x = Math.PI / 2;
    irBarrel.position.set(0, 0.54, -0.16);
    const germaniumLens = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.9, roughness: 0.15, emissive: 0x7c2d12, emissiveIntensity: 0.4 })),
    );
    germaniumLens.rotation.x = Math.PI / 2;
    germaniumLens.position.set(0, 0.54, -0.21);
    const camScreen = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.11, 0.015)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xfb923c })),
    );
    camScreen.position.set(0, 0.56, 0.215);
    const camGrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.34, 0.12)), matDarkGrip);
    camGrip.position.set(0, 0.34, 0.08);
    camGrip.rotation.x = -0.2;
    camGroup.rotation.x = 0.55;
    camGroup.add(camHead, camBumper, irBarrel, germaniumLens, camScreen, camGrip);

    this.toolGroups = {
      inspect: inspectGroup,
      screwdriver: screwGroup,
      safety: safetyGroup,
      multimeter: mmGroup,
      solder: solderGroup,
      thermal: thermalGroup,
      thermal_cam: camGroup,
    };

    Object.values(this.toolGroups).forEach((g) => {
      g.visible = false;
      this.root.add(g);
    });
    this.toolGroups.inspect.visible = true;

    // Surface Aim Reticle Ring
    this.reticleGroup = new THREE.Group();
    this.reticleMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.11, 0.145, 28)), this.reticleMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    this.reticleGroup.add(ring);
    this.reticleGroup.visible = false;

    // Contact Action Flash Light (solder glow / electric spark flash)
    this.actionLight = new THREE.PointLight(0xff7b00, 0, 2.4, 2);
    this.actionLight.position.set(0, 0.15, 0);
    this.root.add(this.actionLight);

    this.root.position.copy(this.currentPos);
  }

  public getReticleObject(): THREE.Group {
    return this.reticleGroup;
  }

  public setTool(tool: ToolId): void {
    this.activeTool = tool;
    (Object.keys(this.toolGroups) as ToolId[]).forEach((k) => {
      this.toolGroups[k].visible = k === tool;
    });
    const colors: Record<ToolId, number> = {
      inspect: 0x38bdf8,
      screwdriver: 0xf59e0b,
      safety: 0x10b981,
      multimeter: 0xfacc15,
      solder: 0xef4444,
      thermal: 0x22d3ee,
      thermal_cam: 0xf97316,
    };
    this.reticleMat.color.setHex(colors[tool]);
  }

  public setHoverPoint(point: THREE.Vector3 | null): void {
    if (point) {
      this.isOverDevice = true;
      this.targetPos.copy(point);
      this.reticleGroup.position.copy(point);
      this.reticleGroup.visible = true;
    } else {
      this.isOverDevice = false;
      this.reticleGroup.visible = false;
    }
  }

  public triggerAction(
    kind: 'spin' | 'probe' | 'solder' | 'brush' | 'pry' | 'discharge' | 'spark_fail' | 'scan',
    point: THREE.Vector3,
  ): void {
    this.targetPos.copy(point);
    this.currentPos.copy(point);
    this.actionTimer = 0.001;
    if (kind === 'spark_fail') {
      this.actionKind = 'discharge';
      this.actionDuration = 0.5;
      this.actionLight.color.setHex(0xff3b30);
      this.flashIntensity = 4.5;
      return;
    }

    this.actionKind = kind;
    this.actionDuration = kind === 'solder' || kind === 'spin' ? 0.48 : 0.36;

    if (kind === 'solder') {
      this.actionLight.color.setHex(0xff6b1a);
      this.flashIntensity = 2.2;
    } else if (kind === 'discharge') {
      this.actionLight.color.setHex(0x60a5fa);
      this.flashIntensity = 3.5;
    } else if (kind === 'probe') {
      this.actionLight.color.setHex(0xfacc15);
      this.flashIntensity = 1.1;
    } else if (kind === 'scan') {
      this.actionLight.color.setHex(0xf97316);
      this.flashIntensity = 1.25;
    } else {
      this.flashIntensity = 0;
    }
  }

  public update(delta: number, elapsed: number): void {
    this.root.visible = this.isOverDevice || this.actionTimer > 0;
    if (!this.root.visible) return;

    // Smoothly track cursor surface position
    const hoverLift = this.actionTimer > 0 ? 0.0 : 0.22 + Math.sin(elapsed * 3.5) * 0.025;
    this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, this.targetPos.x, 18, delta);
    this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, this.targetPos.z, 18, delta);
    this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, this.targetPos.y + hoverLift, 16, delta);
    this.root.position.copy(this.currentPos);

    // Reticle pulse
    if (this.reticleGroup.visible) {
      const s = 1 + Math.sin(elapsed * 6.5) * 0.12;
      this.reticleGroup.scale.set(s, 1, s);
    }

    // Soldering iron tip thermal glow
    if (this.activeTool === 'solder') {
      this.solderTipMat.emissiveIntensity =
        this.actionKind === 'solder' && this.actionTimer > 0
          ? 1.45
          : 0.4 + Math.sin(elapsed * 5) * 0.1;
    }

    // Action light decay
    if (this.flashIntensity > 0) {
      this.flashIntensity = Math.max(0, this.flashIntensity - delta * 8.5);
      this.actionLight.intensity = this.flashIntensity;
    } else {
      this.actionLight.intensity = 0;
    }

    // Active tool contact kinematics
    const activeGroup = this.toolGroups[this.activeTool];
    if (this.actionTimer > 0) {
      this.actionTimer += delta;
      const p = Math.min(1, this.actionTimer / this.actionDuration);

      if (this.actionKind === 'spin') {
        activeGroup.rotation.y = p * Math.PI * 6;
        activeGroup.position.y = -Math.sin(p * Math.PI) * 0.08;
      } else if (this.actionKind === 'brush') {
        activeGroup.position.x = Math.sin(p * Math.PI * 5) * 0.14;
        activeGroup.position.y = -0.04;
      } else if (this.actionKind === 'solder' || this.actionKind === 'probe' || this.actionKind === 'discharge') {
        activeGroup.position.y = -Math.sin(p * Math.PI) * 0.07;
      } else if (this.actionKind === 'pry') {
        activeGroup.rotation.z = -0.22 - Math.sin(p * Math.PI) * 0.35;
      } else if (this.actionKind === 'scan') {
        activeGroup.position.y = Math.sin(p * Math.PI) * 0.05;
        activeGroup.rotation.x = 0.55 + Math.sin(p * Math.PI) * 0.14;
      }

      if (this.actionTimer >= this.actionDuration) {
        this.actionTimer = 0;
        this.actionKind = 'none';
        activeGroup.position.set(0, 0, 0);
        if (this.activeTool === 'screwdriver') activeGroup.rotation.y = 0;
        if (this.activeTool === 'inspect') activeGroup.rotation.z = -0.22;
      }
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
