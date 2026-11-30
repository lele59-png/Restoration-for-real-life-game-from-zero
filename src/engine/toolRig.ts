import * as THREE from 'three';
import { ToolId } from '../types/repair';
import { createCeramicResistorTexture, createThermalCamScreenTexture } from './textures';

export class WorkbenchToolRig {
  public root: THREE.Group;
  private toolGroups: Record<ToolId, THREE.Group>;
  private thermalBrushSubGroup: THREE.Group;
  private thermalSyringeSubGroup: THREE.Group;
  private thermalSubMode: 'clean' | 'paste' = 'clean';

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
  private textures: THREE.Texture[] = [];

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
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      this.textures.push(t);
      return t;
    };

    const matChrome = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 }),
    );
    const matDarkSteel = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.88, roughness: 0.28 }),
    );
    const matDarkGrip = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.1, roughness: 0.76 }),
    );
    const matNylon = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.04, roughness: 0.84 }),
    );
    const matRedAccent = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.22, roughness: 0.46 }),
    );
    const matOrangeAccent = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.15, roughness: 0.52 }),
    );
    const matGold = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.96, roughness: 0.18 }),
    );
    const matCopper = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97745, metalness: 0.9, roughness: 0.25 }),
    );
    const matBlueGrip = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.18, roughness: 0.56 }),
    );
    const matSilverPaste = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.42, roughness: 0.36 }),
    );
    this.solderTipMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.92,
        roughness: 0.2,
        emissive: 0xff5500,
        emissiveIntensity: 0.38,
      }),
    );

    // 1. INSPECT: Curved ESD-15 Precision Tweezers + Black Nylon Spudger
    const inspectGroup = new THREE.Group();
    const tweezerCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.006, 0.01, 0),
      new THREE.Vector3(-0.018, 0.16, 0.04),
      new THREE.Vector3(-0.032, 0.48, 0.02),
      new THREE.Vector3(-0.014, 0.86, 0),
    ]);
    const tweezerCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.006, 0.01, 0),
      new THREE.Vector3(0.018, 0.16, 0.04),
      new THREE.Vector3(0.032, 0.48, 0.02),
      new THREE.Vector3(0.014, 0.86, 0),
    ]);
    const tArm1 = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(tweezerCurveL, 18, 0.013, 8, false)), matDarkSteel);
    const tArm2 = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(tweezerCurveR, 18, 0.013, 8, false)), matDarkSteel);
    const tSleeve = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.078, 0.24, 0.042)), matDarkGrip);
    tSleeve.position.set(0, 0.64, 0.01);
    const tCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.024, 0.09, 10)), matChrome);
    tCap.position.set(0, 0.88, 0);

    // Companion ESD Nylon Spudger angled neatly beside tweezers
    const spudgerShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 0.66, 10)), matNylon);
    spudgerShaft.position.set(0.11, 0.44, -0.02);
    spudgerShaft.rotation.z = 0.09;
    const spudgerFlatTip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.12, 0.012)), matNylon);
    spudgerFlatTip.position.set(0.078, 0.08, -0.02);
    spudgerFlatTip.rotation.z = 0.09;

    inspectGroup.rotation.x = 0.26;
    inspectGroup.rotation.z = -0.22;
    inspectGroup.add(tArm1, tArm2, tSleeve, tCap, spudgerShaft, spudgerFlatTip);

    // 2. SCREWDRIVER: Contoured Lathe Precision Aluminum Driver #000
    const screwGroup = new THREE.Group();
    const tip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.024, 0.11, 8)), matDarkSteel);
    tip.rotation.x = Math.PI;
    tip.position.y = 0.055;
    // Phillips cross flutes on driver bit
    for (let i = 0; i < 2; i++) {
      const flute = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.08, 0.008)), matChrome);
      flute.position.y = 0.07;
      flute.rotation.y = (i * Math.PI) / 2;
      screwGroup.add(flute);
    }
    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 14)), matChrome);
    shaft.position.y = 0.33;
    const bitChuck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.032, 0.08, 12)), matDarkSteel);
    bitChuck.position.y = 0.54;

    const driverProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.036, 0.0),
      new THREE.Vector2(0.068, 0.07),
      new THREE.Vector2(0.068, 0.16),
      new THREE.Vector2(0.052, 0.24),
      new THREE.Vector2(0.052, 0.42),
      new THREE.Vector2(0.072, 0.5),
      new THREE.Vector2(0.068, 0.62),
      new THREE.Vector2(0.052, 0.64),
    ];
    const handle = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(driverProfile, 20)), matDarkGrip);
    handle.position.y = 0.56;

    const redRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.071, 0.071, 0.06, 18)), matRedAccent);
    redRing.position.y = 0.66;
    const swivelCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 18)), matRedAccent);
    swivelCap.position.y = 1.24;
    const swivelDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.058, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), matDarkSteel);
    swivelDome.position.y = 1.3;
    screwGroup.add(tip, shaft, bitChuck, handle, redRing, swivelCap, swivelDome);

    // 3. SAFETY K3: Ceramic 5W 2.2kΩ HV Discharge Probe + Ground Lead & Alligator Clip
    const safetyGroup = new THREE.Group();
    const sTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.02, 0.16, 12)), matGold);
    sTip.rotation.x = Math.PI;
    sTip.position.y = 0.08;
    const sCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.028, 0.05, 12)), matRedAccent);
    sCollar.position.y = 0.18;

    const resTex = trackTex(createCeramicResistorTexture(4));
    const ceramicBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.34, 0.085)),
      trackMat(new THREE.MeshStandardMaterial({ map: resTex, roughness: 0.48, metalness: 0.04 })),
    );
    ceramicBody.position.y = 0.38;
    const sHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.046, 0.46, 16)), matRedAccent);
    sHandle.position.y = 0.78;

    // Ground return cable + alligator clamp
    const gndLeadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, 0.54, 0),
      new THREE.Vector3(0.16, 0.46, 0.08),
      new THREE.Vector3(0.24, 0.25, 0.05),
      new THREE.Vector3(0.21, 0.09, 0),
    ]);
    const gndLead = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(gndLeadCurve, 18, 0.013, 8, false)), matDarkGrip);
    const clipBoot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.032, 0.09, 10)), matDarkGrip);
    clipBoot.position.set(0.21, 0.08, 0);
    const clipJaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.08, 0.034)), matChrome);
    clipJaw.position.set(0.21, 0.02, 0);

    safetyGroup.rotation.x = 0.22;
    safetyGroup.rotation.z = -0.16;
    safetyGroup.add(sTip, sCollar, ceramicBody, sHandle, gndLead, clipBoot, clipJaw);

    // 4. MULTIMETER: Dual CAT-III Red (+) & Black (-) Probes with Silicone Test Leads
    const mmGroup = new THREE.Group();
    const createProbe = (offsetX: number, matBody: THREE.Material, tiltZ: number, leadSign: number) => {
      const pg = new THREE.Group();
      const needleBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 10)), matChrome);
      needleBase.position.y = 0.14;
      const needleTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.016, 0.11, 10)), matGold);
      needleTip.rotation.x = Math.PI;
      needleTip.position.y = 0.055;
      const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.022, 0.08, 12)), matBody);
      sleeve.position.y = 0.22;
      const guard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.035, 16)), matBody);
      guard.position.y = 0.275;
      const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.036, 0.62, 16)), matBody);
      body.position.y = 0.6;
      const strainRelief = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.032, 0.1, 12)), matBody);
      strainRelief.position.y = 0.95;

      const leadCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.99, 0),
        new THREE.Vector3(leadSign * 0.06, 1.24, 0.12),
        new THREE.Vector3(leadSign * 0.18, 1.42, 0.34),
      ]);
      const lead = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(leadCurve, 14, 0.015, 8, false)), matBody);

      pg.position.x = offsetX;
      pg.rotation.z = tiltZ;
      pg.rotation.x = 0.26;
      pg.add(needleBase, needleTip, sleeve, guard, body, strainRelief, lead);
      return pg;
    };
    mmGroup.add(createProbe(-0.085, matRedAccent, 0.11, -1), createProbe(0.085, matDarkGrip, -0.11, 1));

    // 5. SOLDERING IRON 350°C (Hakko-Style Iron + Coiled Tin Solder Wire)
    const solderGroup = new THREE.Group();
    const ironTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.024, 0.18, 14)), this.solderTipMat);
    ironTip.rotation.x = Math.PI;
    ironTip.position.y = 0.09;
    const tipSleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.034, 0.028, 0.11, 14)), matChrome);
    tipSleeve.position.y = 0.22;
    const heaterBarrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.36, 14)), matChrome);
    heaterBarrel.position.y = 0.44;
    // Cooling vent rings along heater barrel
    for (let i = 0; i < 3; i++) {
      const ventRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.035, 0.004, 6, 14)), matDarkSteel);
      ventRing.rotation.x = Math.PI / 2;
      ventRing.position.y = 0.36 + i * 0.07;
      solderGroup.add(ventRing);
    }
    const flangeNut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.044, 0.06, 16)), matDarkSteel);
    flangeNut.position.y = 0.64;
    const corkCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.056, 0.11, 16)), matCopper);
    corkCollar.position.y = 0.72;
    const ironGrip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.058, 0.58, 18)), matBlueGrip);
    ironGrip.position.y = 1.05;
    const powerTail = new THREE.Mesh(
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 1.34, 0),
            new THREE.Vector3(0.06, 1.56, 0.16),
            new THREE.Vector3(0.18, 1.72, 0.38),
          ]),
          14,
          0.02,
          8,
          false,
        ),
      ),
      matDarkGrip,
    );

    // Rosin-core 0.8mm solder wire curved smoothly into the tip
    const solderWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.03, 0.03, 0.01),
      new THREE.Vector3(-0.18, 0.15, 0.04),
      new THREE.Vector3(-0.34, 0.34, 0.06),
      new THREE.Vector3(-0.38, 0.56, 0.08),
    ]);
    const solderWire = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(solderWireCurve, 18, 0.011, 8, false)), matChrome);

    solderGroup.rotation.x = 0.34;
    solderGroup.rotation.z = -0.44;
    solderGroup.add(ironTip, tipSleeve, heaterBarrel, flangeNut, corkCollar, ironGrip, powerTail, solderWire);

    // 6. THERMAL / IPA DUAL TOOL (Sub-mode A: ESD IPA Brush | Sub-mode B: Thermal Paste Syringe)
    const thermalGroup = new THREE.Group();

    this.thermalBrushSubGroup = new THREE.Group();
    const bristles = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.15, 0.17, 0.036)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92 })),
    );
    bristles.position.y = 0.085;
    const ferrule = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.11, 0.046)), matChrome);
    ferrule.position.y = 0.22;
    const brushHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.026, 0.64, 14)), matDarkGrip);
    brushHandle.position.y = 0.58;
    const ipaBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.07, 14)), matBlueGrip);
    ipaBand.position.y = 0.36;
    this.thermalBrushSubGroup.add(bristles, ferrule, brushHandle, ipaBand);

    this.thermalSyringeSubGroup = new THREE.Group();
    const nozzleTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.018, 0.12, 12)), matDarkGrip);
    nozzleTip.rotation.x = Math.PI;
    nozzleTip.position.y = 0.06;
    const nozzleCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.022, 0.09, 12)), matDarkGrip);
    nozzleCollar.position.y = 0.16;
    const syringeBarrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.56, 16)),
      trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xe2e8f0,
          roughness: 0.18,
          metalness: 0.05,
          transparent: true,
          opacity: 0.52,
        }),
      ),
    );
    syringeBarrel.position.y = 0.48;
    const pasteCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 14)), matSilverPaste);
    pasteCore.position.y = 0.42;
    const fingerFlange = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.03, 0.12)), matOrangeAccent);
    fingerFlange.position.y = 0.76;
    const plungerRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.38, 12)), matOrangeAccent);
    plungerRod.position.y = 0.96;
    const thumbPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.028, 14)), matOrangeAccent);
    thumbPad.position.y = 1.15;
    this.thermalSyringeSubGroup.add(
      nozzleTip,
      nozzleCollar,
      syringeBarrel,
      pasteCore,
      fingerFlange,
      plungerRod,
      thumbPad,
    );
    this.thermalSyringeSubGroup.visible = false;

    thermalGroup.rotation.x = 0.22;
    thermalGroup.rotation.z = -0.18;
    thermalGroup.add(this.thermalBrushSubGroup, this.thermalSyringeSubGroup);

    // 7. THERMAL CAMERA (FLIR Handheld IR Imager with Germanium Optic & IR Viewfinder)
    const camGroup = new THREE.Group();
    const camHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.25, 0.17, 0.35)), matDarkGrip);
    camHead.position.set(0, 0.56, 0.04);
    const camBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.27, 0.065, 0.365)), matOrangeAccent);
    camBumper.position.set(0, 0.625, 0.04);
    const irBarrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.08, 0.11, 18)), matDarkSteel);
    irBarrel.rotation.x = Math.PI / 2;
    irBarrel.position.set(0, 0.54, -0.16);
    const germaniumLens = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.054, 0.054, 0.02, 18)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          metalness: 0.92,
          roughness: 0.12,
          emissive: 0x7c2d12,
          emissiveIntensity: 0.38,
        }),
      ),
    );
    germaniumLens.rotation.x = Math.PI / 2;
    germaniumLens.position.set(0, 0.54, -0.215);
    const laserDiode = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.04, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.7 })),
    );
    laserDiode.rotation.x = Math.PI / 2;
    laserDiode.position.set(0.075, 0.59, -0.14);

    const screenTex = trackTex(createThermalCamScreenTexture(4));
    const camScreen = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.2, 0.12)),
      trackMat(new THREE.MeshBasicMaterial({ map: screenTex })),
    );
    camScreen.position.set(0, 0.56, 0.218);

    const camGrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.35, 0.12)), matDarkGrip);
    camGrip.position.set(0, 0.34, 0.08);
    camGrip.rotation.x = -0.2;
    const camTrigger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.08, 0.05)), matOrangeAccent);
    camTrigger.position.set(0, 0.42, 0.0);

    camGroup.rotation.x = 0.55;
    camGroup.add(camHead, camBumper, irBarrel, germaniumLens, laserDiode, camScreen, camGrip, camTrigger);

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

  public setThermalSubMode(mode: 'clean' | 'paste'): void {
    if (this.thermalSubMode === mode) return;
    this.thermalSubMode = mode;
    this.thermalBrushSubGroup.visible = mode === 'clean';
    this.thermalSyringeSubGroup.visible = mode === 'paste';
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
        if (this.thermalSubMode === 'paste') {
          activeGroup.position.y = -Math.sin(p * Math.PI) * 0.08;
        } else {
          activeGroup.position.x = Math.sin(p * Math.PI * 5) * 0.14;
          activeGroup.position.y = -0.04;
        }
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
        if (this.activeTool === 'thermal_cam') activeGroup.rotation.x = 0.55;
      }
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
