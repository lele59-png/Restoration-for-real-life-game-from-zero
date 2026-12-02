import * as THREE from 'three';
import { PartMountKind, ToolId } from '../types/repair';
import { createChamferedBlockGeo, createPillBarGeo, createRoundedSlabGeo } from './geoUtils';
import { createCeramicResistorTexture, createThermalCamScreenTexture } from './textures';

const _vProbeTail = new THREE.Vector3();
const _vAnchor = new THREE.Vector3();
const _vCtrl = new THREE.Vector3();
const _vSegStart = new THREE.Vector3();
const _vSegEnd = new THREE.Vector3();
const _vSegMid = new THREE.Vector3();
const _vSegDir = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

function evalQuadBezier(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  t: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const inv = 1 - t;
  const a = inv * inv;
  const b = 2 * inv * t;
  const c = t * t;
  out.set(
    a * p0.x + b * p1.x + c * p2.x,
    a * p0.y + b * p1.y + c * p2.y,
    a * p0.z + b * p1.z + c * p2.z,
  );
  return out;
}

export interface ScriptedToolOptions {
  spinAngle?: number;
  tiltX?: number;
  tiltZ?: number;
  plunger?: number; // 0..1 for paste syringe
  arcGlow?: number; // 0..1 for HV discharge
  brushSweep?: number; // -1..1 lateral sweep
}

export class WorkbenchToolRig {
  public root: THREE.Group;
  private worldFxGroup: THREE.Group;
  private toolGroups: Record<ToolId, THREE.Group>;

  // Dual multimeter articulated probes + silicone leads
  private blackProbePivot!: THREE.Group;
  private redProbePivot!: THREE.Group;
  private blackContactRing!: THREE.Mesh;
  private redContactRing!: THREE.Mesh;
  private blackLeadSegs: THREE.Mesh[] = [];
  private redLeadSegs: THREE.Mesh[] = [];
  private blackJackAnchor = new THREE.Vector3(2.48, 0.14, 1.56);
  private redJackAnchor = new THREE.Vector3(2.74, 0.14, 1.56);
  private dmmBenchUnit!: THREE.Group;
  private blackProbeTargetWorld = new THREE.Vector3();
  private redProbeTargetWorld = new THREE.Vector3();
  private dualProbeScriptActive = false;
  private blackContactGlow = false;
  private redContactGlow = false;

  // Soldering iron sub-parts & molten solder fillet beads + visible component pins
  private solderWirePivot!: THREE.Group;
  private solderTipMat: THREE.MeshStandardMaterial;
  private wireBeadGeo!: THREE.BufferGeometry;
  private thtVolcanoGeo!: THREE.BufferGeometry;
  private smdBridgeGeo!: THREE.BufferGeometry;
  private batteryTabPadGeo!: THREE.BufferGeometry;
  private batteryFlatFilletGeo!: THREE.BufferGeometry;
  private padGeo!: THREE.BufferGeometry;
  private smdPadGeo!: THREE.BufferGeometry;
  private legGeo!: THREE.BufferGeometry;
  private haloGeo!: THREE.BufferGeometry;
  private solderBeadsGroup = new THREE.Group();
  private solderPinMarkersGroup = new THREE.Group();
  private solderBeads: Array<{ mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial }> = [];
  private solderPinMarkers: Array<{
    group: THREE.Group;
    padMesh: THREE.Mesh;
    padMat: THREE.MeshStandardMaterial;
    smdPadMesh: THREE.Mesh;
    smdPadMat: THREE.MeshStandardMaterial;
    legMesh: THREE.Mesh;
    legMat: THREE.MeshStandardMaterial;
    haloMesh: THREE.Mesh;
    haloMat: THREE.MeshBasicMaterial;
  }> = [];

  // Persistent soldered joints left on PCB (volcano + uncut THT leads, flat battery lap fillets, & SMD bridges)
  private completedJointsGroup = new THREE.Group();
  private completedJointEntries = new Map<
    string,
    Array<{
      group: THREE.Group;
      legMesh: THREE.Mesh;
      haloMesh: THREE.Mesh;
      haloMat: THREE.MeshBasicMaterial;
      trimmed: boolean;
    }>
  >();
  private completedJointMaterials: THREE.Material[] = [];

  // Initial THT volcano solder mounds present on PCB pins from start of repair (shrink when sucked by Sucker)
  private initialThtJoints = new Map<
    string,
    Array<{
      group: THREE.Group;
      volcanoMesh: THREE.Mesh;
      volcanoMat: THREE.MeshPhysicalMaterial;
      padMesh: THREE.Mesh;
      padMat: THREE.MeshStandardMaterial;
      legMesh: THREE.Mesh;
    }>
  >();
  private initialThtMaterials: THREE.Material[] = [];

  // Desoldering pump (sucker) piston plunger
  private suckerPlungerGroup!: THREE.Group;

  // Flush wire cutter articulated jaws
  private cutterJawLPivot!: THREE.Group;
  private cutterJawRPivot!: THREE.Group;

  // Thermal IPA brush, paste syringe, B-7000 frame glue tube, and UV epoxy sub-parts
  private thermalBrushSubGroup: THREE.Group;
  private thermalSyringeSubGroup: THREE.Group;
  private thermalGlueSubGroup: THREE.Group;
  private thermalEpoxySubGroup: THREE.Group;
  private syringePlungerRod!: THREE.Mesh;
  private syringeThumbPad!: THREE.Mesh;
  private syringePasteCore!: THREE.Mesh;
  private thermalSubMode: 'clean' | 'paste' | 'glue' | 'epoxy' = 'clean';

  // Hot Air Blower sub-parts
  private hotAirCoilMat!: THREE.MeshStandardMaterial;
  private hotAirConeMesh!: THREE.Mesh;
  private hotAirConeMat!: THREE.MeshBasicMaterial;
  private hotAirTempC = 350;
  private hotAirAirflow = 60;
  private hotAirBlowing = false;

  private reticleGroup: THREE.Group;
  private reticleMat: THREE.MeshBasicMaterial;
  private actionLight: THREE.PointLight;

  private activeTool: ToolId = 'inspect';
  private isOverDevice = false;
  private toolsVisible = true;

  private targetPos = new THREE.Vector3(0, 1.5, 0);
  private currentPos = new THREE.Vector3(0, 1.5, 0);

  // Quick hover-click feedback timer
  private actionTimer = 0;
  private actionDuration = 0.42;
  private actionKind: 'none' | 'spin' | 'probe' | 'solder' | 'brush' | 'pry' | 'discharge' | 'scan' | 'snip' | 'suck' = 'none';
  private flashIntensity = 0;

  // Multi-phase scripted choreography mode (controlled by RepairSceneEngine)
  private scriptedMode = false;
  private scriptedWorldPos = new THREE.Vector3();
  private scriptedWireFeed = 0;
  private scriptedMoltenHeat = 0;
  private scriptedSpinAngle = 0;
  private scriptedTiltX = 0;
  private scriptedTiltZ = 0;
  private scriptedPlunger = 0;
  private scriptedBrushSweep = 0;

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  constructor() {
    this.root = new THREE.Group();
    this.worldFxGroup = new THREE.Group();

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
    const tSleeve = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.078, 0.24, 0.042, 0.008)),
      matDarkGrip,
    );
    tSleeve.position.set(0, 0.64, 0.01);
    const tCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.024, 0.09, 10)), matChrome);
    tCap.position.set(0, 0.88, 0);

    const spudgerShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 0.66, 10)), matNylon);
    spudgerShaft.position.set(0.11, 0.44, -0.02);
    spudgerShaft.rotation.z = 0.09;
    const spudgerFlatTip = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.052, 0.12, 0.012, 0.003)),
      matNylon,
    );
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
    const swivelDome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.058, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      matDarkSteel,
    );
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
      trackGeo(createChamferedBlockGeo(0.11, 0.34, 0.085, 0.01)),
      trackMat(new THREE.MeshStandardMaterial({ map: resTex, roughness: 0.48, metalness: 0.04 })),
    );
    ceramicBody.position.y = 0.38;
    const sHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.046, 0.46, 16)), matRedAccent);
    sHandle.position.y = 0.78;

    const gndLeadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, 0.54, 0),
      new THREE.Vector3(0.16, 0.46, 0.08),
      new THREE.Vector3(0.24, 0.25, 0.05),
      new THREE.Vector3(0.21, 0.09, 0),
    ]);
    const gndLead = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(gndLeadCurve, 18, 0.013, 8, false)), matDarkGrip);
    const clipBoot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.032, 0.09, 10)), matDarkGrip);
    clipBoot.position.set(0.21, 0.08, 0);
    const clipJaw = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.022, 0.08, 0.034, 0.004)),
      matChrome,
    );
    clipJaw.position.set(0.21, 0.02, 0);

    safetyGroup.rotation.x = 0.22;
    safetyGroup.rotation.z = -0.16;
    safetyGroup.add(sTip, sCollar, ceramicBody, sHandle, gndLead, clipBoot, clipJaw);

    // 4. MULTIMETER: Independent Articulated Red (+ VΩmA) & Black (- COM) Probes + Bench Leads
    const mmGroup = new THREE.Group();
    const buildProbe = (matBody: THREE.Material, tiltZ: number) => {
      const pg = new THREE.Group();
      const needleBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 10)), matChrome);
      needleBase.position.y = 0.14;
      const needleTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.014, 0.11, 10)), matGold);
      needleTip.rotation.x = Math.PI;
      needleTip.position.y = 0.055;
      const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.02, 0.08, 12)), matBody);
      sleeve.position.y = 0.22;
      const guard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.032, 16)), matBody);
      guard.position.y = 0.275;
      const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.033, 0.58, 16)), matBody);
      body.position.y = 0.58;
      const strainRelief = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.028, 0.1, 12)), matBody);
      strainRelief.position.y = 0.91;
      const tailMarker = new THREE.Object3D();
      tailMarker.position.set(0, 0.96, 0);
      tailMarker.name = 'tailMarker';

      pg.rotation.z = tiltZ;
      pg.rotation.x = 0.22;
      pg.add(needleBase, needleTip, sleeve, guard, body, strainRelief, tailMarker);
      return pg;
    };

    this.redProbePivot = buildProbe(matRedAccent, -0.22);
    this.redProbePivot.position.set(0.11, 0, 0);
    this.blackProbePivot = buildProbe(matDarkGrip, 0.22);
    this.blackProbePivot.position.set(-0.11, 0, 0);
    mmGroup.add(this.blackProbePivot, this.redProbePivot);

    // Benchtop DMM terminal base at front-right corner (2.62, 0.015, 1.72) & segmented flexible leads
    this.dmmBenchUnit = new THREE.Group();
    this.dmmBenchUnit.position.set(2.62, 0.015, 1.72);
    this.dmmBenchUnit.rotation.y = -0.32;
    const dmmHolster = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.58, 0.14, 0.72, 0.05, 0.012, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55, metalness: 0.1 })),
    );
    dmmHolster.position.y = 0.07;
    const dmmFace = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.5, 0.03, 0.64, 0.035, 0.006, 4)),
      matDarkGrip,
    );
    dmmFace.position.y = 0.14;
    const dmmLcd = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.36, 0.02, 0.2, 0.02, 0.004, 4)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e3a2f,
          emissive: 0x064e3b,
          emissiveIntensity: 0.45,
          roughness: 0.22,
        }),
      ),
    );
    dmmLcd.position.set(0, 0.155, -0.16);
    const dialKnob = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.095, 0.04, 18)),
      matDarkSteel,
    );
    dialKnob.position.set(0, 0.165, 0.06);
    const jackBlk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 12)), matDarkGrip);
    jackBlk.position.set(-0.13, 0.155, 0.24);
    const jackRed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 12)), matRedAccent);
    jackRed.position.set(0.13, 0.155, 0.24);
    this.dmmBenchUnit.add(dmmHolster, dmmFace, dmmLcd, dialKnob, jackBlk, jackRed);

    // Update exact world jack anchors matching dmmBenchUnit orientation
    this.dmmBenchUnit.updateMatrixWorld(true);
    jackBlk.getWorldPosition(this.blackJackAnchor);
    jackRed.getWorldPosition(this.redJackAnchor);
    this.worldFxGroup.add(this.dmmBenchUnit);

    const leadSegGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 1.0, 8));
    for (let i = 0; i < 8; i++) {
      const bSeg = new THREE.Mesh(leadSegGeo, matDarkGrip);
      bSeg.visible = false;
      this.blackLeadSegs.push(bSeg);
      this.worldFxGroup.add(bSeg);

      const rSeg = new THREE.Mesh(leadSegGeo, matRedAccent);
      rSeg.visible = false;
      this.redLeadSegs.push(rSeg);
      this.worldFxGroup.add(rSeg);
    }

    // Independent probe contact highlight rings
    this.blackContactRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.025, 0.048, 18)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      ),
    );
    this.blackContactRing.rotation.x = -Math.PI / 2;
    this.blackContactRing.visible = false;

    this.redContactRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.025, 0.048, 18)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      ),
    );
    this.redContactRing.rotation.x = -Math.PI / 2;
    this.redContactRing.visible = false;
    this.worldFxGroup.add(this.blackContactRing, this.redContactRing);

    // 5. SOLDERING IRON 350°C (Hakko-Style Iron + Articulated 0.8mm Tin Solder Wire)
    const solderGroup = new THREE.Group();
    const ironTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.024, 0.18, 14)), this.solderTipMat);
    ironTip.rotation.x = Math.PI;
    ironTip.position.y = 0.09;
    const tipSleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.034, 0.028, 0.11, 14)), matChrome);
    tipSleeve.position.y = 0.22;
    const heaterBarrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.36, 14)), matChrome);
    heaterBarrel.position.y = 0.44;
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

    // Solder wire pivot that slides tin wire into the molten pin
    this.solderWirePivot = new THREE.Group();
    const solderWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.025, 0.02, 0.01),
      new THREE.Vector3(-0.18, 0.16, 0.04),
      new THREE.Vector3(-0.34, 0.35, 0.06),
      new THREE.Vector3(-0.38, 0.58, 0.08),
    ]);
    const solderWire = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(solderWireCurve, 18, 0.012, 8, false)), matChrome);
    this.solderWirePivot.add(solderWire);

    solderGroup.rotation.x = 0.34;
    solderGroup.rotation.z = -0.44;
    solderGroup.add(ironTip, tipSleeve, heaterBarrel, flangeNut, corkCollar, ironGrip, powerTail, this.solderWirePivot);

    // Pre-allocated pool of 8 molten-to-chrome solder fillet geometries (Wire mountain, THT concave volcano mountain, SMD gull-wing mountain fillet)
    this.wireBeadGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.048, 0.006),
          new THREE.Vector2(0.047, 0.011),
          new THREE.Vector2(0.038, 0.02),
          new THREE.Vector2(0.025, 0.034),
          new THREE.Vector2(0.015, 0.047),
          new THREE.Vector2(0.009, 0.057),
          new THREE.Vector2(0.0, 0.059),
        ],
        22,
      ),
    );
    this.thtVolcanoGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.048, 0.006),
          new THREE.Vector2(0.047, 0.0115),
          new THREE.Vector2(0.036, 0.021),
          new THREE.Vector2(0.024, 0.035),
          new THREE.Vector2(0.0165, 0.054),
          new THREE.Vector2(0.011, 0.072),
          new THREE.Vector2(0.0, 0.074),
        ],
        22,
      ),
    );
    const smdFilletShape = new THREE.Shape();
    smdFilletShape.moveTo(-0.026, 0.0055);
    smdFilletShape.lineTo(0.05, 0.0055);
    smdFilletShape.lineTo(0.05, 0.011);
    smdFilletShape.quadraticCurveTo(0.024, 0.015, 0.002, 0.034);
    smdFilletShape.quadraticCurveTo(-0.014, 0.037, -0.026, 0.024);
    smdFilletShape.closePath();
    this.smdBridgeGeo = trackGeo(
      new THREE.ExtrudeGeometry(smdFilletShape, {
        depth: 0.038,
        bevelEnabled: true,
        bevelThickness: 0.0025,
        bevelSize: 0.002,
        bevelSegments: 2,
        curveSegments: 8,
      }),
    );
    this.smdBridgeGeo.translate(0, 0, -0.019);
    this.batteryTabPadGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.006, 0.044));
    this.batteryFlatFilletGeo = trackGeo(createRoundedSlabGeo(0.06, 0.011, 0.04, 0.01, 0.0025, 4));
    this.batteryFlatFilletGeo.translate(0, 0.0055, 0);

    this.worldFxGroup.add(this.completedJointsGroup, this.solderBeadsGroup, this.solderPinMarkersGroup);

    for (let i = 0; i < 8; i++) {
      const mat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xe2e8f0,
          metalness: 0.96,
          roughness: 0.08,
          clearcoat: 0.8,
          emissive: 0xff6a00,
          emissiveIntensity: 0,
        }),
      );
      const mesh = new THREE.Mesh(this.wireBeadGeo, mat);
      mesh.visible = false;
      this.solderBeads.push({ mesh, mat });
      this.solderBeadsGroup.add(mesh);
    }

    // Pre-allocated pool of 8 Visible Component Solder Pins (THT ring + SMD rectangular pad + pin leg + thermal ring)
    this.padGeo = trackGeo(new THREE.RingGeometry(0.018, 0.044, 18));
    this.smdPadGeo = trackGeo(new THREE.BoxGeometry(0.072, 0.006, 0.036));
    this.legGeo = trackGeo(new THREE.CylinderGeometry(0.01, 0.013, 0.056, 10));
    this.haloGeo = trackGeo(new THREE.RingGeometry(0.046, 0.068, 22));
    for (let i = 0; i < 8; i++) {
      const markerGroup = new THREE.Group();
      const padMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97745,
          metalness: 0.88,
          roughness: 0.24,
          emissive: 0x000000,
          emissiveIntensity: 0,
          side: THREE.DoubleSide,
        }),
      );
      const padMesh = new THREE.Mesh(this.padGeo, padMat);
      padMesh.rotation.x = -Math.PI / 2;
      padMesh.position.y = 0.008;

      const smdPadMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97745,
          metalness: 0.88,
          roughness: 0.22,
          emissive: 0x000000,
          emissiveIntensity: 0,
        }),
      );
      const smdPadMesh = new THREE.Mesh(this.smdPadGeo, smdPadMat);
      smdPadMesh.position.set(0.012, 0.006, 0);
      smdPadMesh.visible = false;

      const legMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          metalness: 0.94,
          roughness: 0.14,
          emissive: 0xff5500,
          emissiveIntensity: 0,
        }),
      );
      const legMesh = new THREE.Mesh(this.legGeo, legMat);
      legMesh.position.y = 0.032;

      const haloMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const haloMesh = new THREE.Mesh(this.haloGeo, haloMat);
      haloMesh.rotation.x = -Math.PI / 2;
      haloMesh.position.y = 0.012;

      markerGroup.add(padMesh, smdPadMesh, legMesh, haloMesh);
      markerGroup.visible = false;
      this.solderPinMarkersGroup.add(markerGroup);
      this.solderPinMarkers.push({
        group: markerGroup,
        padMesh,
        padMat,
        smdPadMesh,
        smdPadMat,
        legMesh,
        legMat,
        haloMesh,
        haloMat,
      });
    }

    // 6. THERMAL / IPA DUAL TOOL
    const thermalGroup = new THREE.Group();

    this.thermalBrushSubGroup = new THREE.Group();
    const bristles = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.15, 0.17, 0.036, 0.008)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92 })),
    );
    bristles.position.y = 0.085;
    const ferrule = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.16, 0.11, 0.046, 0.008)),
      matChrome,
    );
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
    this.syringePasteCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 14)), matSilverPaste);
    this.syringePasteCore.position.y = 0.42;
    const fingerFlange = new THREE.Mesh(
      trackGeo(createPillBarGeo(0.24, 0.03, 0.12, 4)),
      matOrangeAccent,
    );
    fingerFlange.position.y = 0.76;
    this.syringePlungerRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.38, 12)), matOrangeAccent);
    this.syringePlungerRod.position.y = 0.96;
    this.syringeThumbPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.028, 14)), matOrangeAccent);
    this.syringeThumbPad.position.y = 1.15;
    this.thermalSyringeSubGroup.add(
      nozzleTip,
      nozzleCollar,
      syringeBarrel,
      this.syringePasteCore,
      fingerFlange,
      this.syringePlungerRod,
      this.syringeThumbPad,
    );
    this.thermalSyringeSubGroup.visible = false;

    this.thermalGlueSubGroup = new THREE.Group();
    const glueNeedleTip = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.009, 0.015, 0.17, 10)),
      matChrome,
    );
    glueNeedleTip.position.y = 0.085;
    const glueCollar = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.05, 0.14, 14)),
      matDarkGrip,
    );
    glueCollar.position.y = 0.22;
    const glueTubeBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.085, 0.068, 0.56, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.45, roughness: 0.34 })),
    );
    glueTubeBody.position.y = 0.56;
    const glueLabelBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.082, 0.073, 0.28, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 })),
    );
    glueLabelBand.position.y = 0.54;
    const glueCrimpTail = new THREE.Mesh(
      trackGeo(createPillBarGeo(0.19, 0.06, 0.025, 4)),
      matChrome,
    );
    glueCrimpTail.position.y = 0.87;
    this.thermalGlueSubGroup.add(glueNeedleTip, glueCollar, glueTubeBody, glueLabelBand, glueCrimpTail);
    this.thermalGlueSubGroup.visible = false;

    this.thermalEpoxySubGroup = new THREE.Group();
    const epoxyTip = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.008, 0.015, 0.16, 10)),
      matDarkGrip,
    );
    epoxyTip.position.y = 0.08;
    const epoxyCollar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.034, 0.02, 0.09, 12)),
      matOrangeAccent,
    );
    epoxyCollar.position.y = 0.17;
    const epoxyBarrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.52, 16)),
      trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x10b981,
          roughness: 0.18,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.72,
        }),
      ),
    );
    epoxyBarrel.position.y = 0.46;
    const epoxyFlange = new THREE.Mesh(
      trackGeo(createPillBarGeo(0.22, 0.028, 0.11, 4)),
      matDarkGrip,
    );
    epoxyFlange.position.y = 0.72;
    const epoxyPlunger = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.34, 12)),
      matOrangeAccent,
    );
    epoxyPlunger.position.y = 0.9;
    this.thermalEpoxySubGroup.add(epoxyTip, epoxyCollar, epoxyBarrel, epoxyFlange, epoxyPlunger);
    this.thermalEpoxySubGroup.visible = false;

    thermalGroup.rotation.x = 0.22;
    thermalGroup.rotation.z = -0.18;
    thermalGroup.add(
      this.thermalBrushSubGroup,
      this.thermalSyringeSubGroup,
      this.thermalGlueSubGroup,
      this.thermalEpoxySubGroup,
    );

    // 7. THERMAL CAMERA
    const camGroup = new THREE.Group();
    const camHead = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.25, 0.17, 0.35, 0.035, 0.012, 4)),
      matDarkGrip,
    );
    camHead.position.set(0, 0.56, 0.04);
    const camBumper = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.27, 0.065, 0.365, 0.04, 0.01, 4)),
      matOrangeAccent,
    );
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

    const camGrip = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.11, 0.35, 0.12, 0.016)),
      matDarkGrip,
    );
    camGrip.position.set(0, 0.34, 0.08);
    camGrip.rotation.x = -0.2;
    const camTrigger = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.045, 0.08, 0.05, 0.008)),
      matOrangeAccent,
    );
    camTrigger.position.set(0, 0.42, 0.0);

    camGroup.rotation.x = 0.55;
    camGroup.add(camHead, camBumper, irBarrel, germaniumLens, laserDiode, camScreen, camGrip, camTrigger);

    // 8. HOT AIR BLOWER (858D REWORK GUN)
    const hotAirGroup = new THREE.Group();
    const hotHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.058, 0.56, 16)), matDarkGrip);
    hotHandle.position.set(0, 0.58, 0.06);
    const hotRearHoseBoot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.048, 0.14, 14)), matDarkGrip);
    hotRearHoseBoot.position.set(0, 0.9, 0.11);
    hotRearHoseBoot.rotation.x = 0.25;
    const hotCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.076, 0.076, 0.08, 16)), matOrangeAccent);
    hotCollar.position.set(0, 0.34, 0.02);
    const hotBarrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.064, 0.22, 16)), matChrome);
    hotBarrel.position.set(0, 0.22, 0.0);
    const hotNozzle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.052, 0.16, 16)), matDarkSteel);
    hotNozzle.position.set(0, 0.08, -0.01);
    const hotTipRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.025, 16)), matChrome);
    hotTipRing.position.set(0, 0.01, -0.01);

    this.hotAirCoilMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff7b22,
        emissive: 0xff4500,
        emissiveIntensity: 0.75,
        metalness: 0.4,
        roughness: 0.3,
      }),
    );
    const hotCoil = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.02, 0.006, 8, 16)), this.hotAirCoilMat);
    hotCoil.rotation.x = Math.PI / 2;
    hotCoil.position.set(0, 0.015, -0.01);

    this.hotAirConeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.hotAirConeMesh = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.095, 0.22, 16, 1, true)),
      this.hotAirConeMat,
    );
    this.hotAirConeMesh.position.set(0, -0.1, -0.01);
    this.hotAirConeMesh.visible = false;

    hotAirGroup.rotation.z = -0.22;
    hotAirGroup.rotation.x = 0.18;
    hotAirGroup.add(
      hotHandle,
      hotRearHoseBoot,
      hotCollar,
      hotBarrel,
      hotNozzle,
      hotTipRing,
      hotCoil,
      this.hotAirConeMesh,
    );

    // 9. FLUSH WIRE CUTTER (Tang Potong Kaki Komponen THT)
    const cutterGroup = new THREE.Group();
    const matTealGrip = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.58, metalness: 0.08 }),
    );
    const pivotHead = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.036, 16)), matDarkSteel);
    pivotHead.rotation.x = Math.PI / 2;
    pivotHead.position.y = 0.2;

    this.cutterJawLPivot = new THREE.Group();
    this.cutterJawLPivot.position.set(0, 0.2, 0);
    const bladeL = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.026, 0.21, 6)), matChrome);
    bladeL.rotation.z = Math.PI - 0.16;
    bladeL.position.set(-0.02, -0.1, 0);
    const handleArmL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.022, 0.44, 12)), matTealGrip);
    handleArmL.rotation.z = 0.22;
    handleArmL.position.set(-0.065, 0.22, 0);
    this.cutterJawLPivot.add(bladeL, handleArmL);
    this.cutterJawLPivot.rotation.z = -0.1;

    this.cutterJawRPivot = new THREE.Group();
    this.cutterJawRPivot.position.set(0, 0.2, 0);
    const bladeR = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.026, 0.21, 6)), matChrome);
    bladeR.rotation.z = Math.PI + 0.16;
    bladeR.position.set(0.02, -0.1, 0);
    const handleArmR = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.022, 0.44, 12)), matTealGrip);
    handleArmR.rotation.z = -0.22;
    handleArmR.position.set(0.065, 0.22, 0);
    this.cutterJawRPivot.add(bladeR, handleArmR);
    this.cutterJawRPivot.rotation.z = 0.1;

    const springStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.012, 0.012)), matChrome);
    springStrip.position.set(0, 0.36, 0);

    cutterGroup.rotation.x = 0.32;
    cutterGroup.rotation.z = -0.16;
    cutterGroup.add(pivotHead, this.cutterJawLPivot, this.cutterJawRPivot, springStrip);

    // 10. DESOLDERING PUMP / SOLDER SUCKER (Penyedut Timah)
    const suckerGroup = new THREE.Group();
    const matSuckerBarrel = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.34, metalness: 0.52 }),
    );
    const matPtfeNozzle = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.05 }),
    );
    const suckerNozzle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.017, 0.036, 0.16, 14)),
      matPtfeNozzle,
    );
    suckerNozzle.position.y = 0.08;
    const suckerCollar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.04, 0.055, 16)),
      matGold,
    );
    suckerCollar.position.y = 0.185;
    const suckerBarrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.44, 16)),
      matSuckerBarrel,
    );
    suckerBarrel.position.y = 0.43;
    const suckerGripSleeve = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.14, 16)),
      matDarkGrip,
    );
    suckerGripSleeve.position.y = 0.36;
    const suckerReleaseBtn = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.026, 0.034, 0.03, 0.004)),
      matChrome,
    );
    suckerReleaseBtn.position.set(0.048, 0.39, 0);
    const suckerEndCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.036, 16)),
      matDarkSteel,
    );
    suckerEndCap.position.y = 0.665;

    this.suckerPlungerGroup = new THREE.Group();
    this.suckerPlungerGroup.position.y = 0.68;
    const plungerRod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 12)),
      matChrome,
    );
    plungerRod.position.y = 0.09;
    const plungerHead = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.036, 0.03, 0.045, 14)),
      matDarkGrip,
    );
    plungerHead.position.y = 0.19;
    this.suckerPlungerGroup.add(plungerRod, plungerHead);

    suckerGroup.rotation.x = 0.2;
    suckerGroup.rotation.z = -0.14;
    suckerGroup.add(
      suckerNozzle,
      suckerCollar,
      suckerBarrel,
      suckerGripSleeve,
      suckerReleaseBtn,
      suckerEndCap,
      this.suckerPlungerGroup,
    );

    this.toolGroups = {
      inspect: inspectGroup,
      screwdriver: screwGroup,
      safety: safetyGroup,
      multimeter: mmGroup,
      solder: solderGroup,
      hot_air: hotAirGroup,
      thermal: thermalGroup,
      thermal_cam: camGroup,
      cutter: cutterGroup,
      sucker: suckerGroup,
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

    // Contact Action Flash Light
    this.actionLight = new THREE.PointLight(0xff7b00, 0, 2.4, 2);
    this.actionLight.position.set(0, 0.15, 0);
    this.root.add(this.actionLight);

    this.root.position.copy(this.currentPos);
  }

  public getReticleObject(): THREE.Group {
    return this.reticleGroup;
  }

  public getWorldFxObject(): THREE.Group {
    return this.worldFxGroup;
  }

  public setToolsVisible(visible: boolean): void {
    this.toolsVisible = visible;
    this.dmmBenchUnit.visible = visible;
    if (!visible) {
      this.root.visible = false;
      this.blackLeadSegs.forEach((s) => {
        s.visible = false;
      });
      this.redLeadSegs.forEach((s) => {
        s.visible = false;
      });
    }
  }

  public setThermalSubMode(mode: 'clean' | 'paste' | 'glue' | 'epoxy'): void {
    if (this.thermalSubMode === mode) return;
    this.thermalSubMode = mode;
    this.thermalBrushSubGroup.visible = mode === 'clean';
    this.thermalSyringeSubGroup.visible = mode === 'paste';
    this.thermalGlueSubGroup.visible = mode === 'glue';
    this.thermalEpoxySubGroup.visible = mode === 'epoxy';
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
      hot_air: 0xfb923c,
      thermal: 0x22d3ee,
      thermal_cam: 0xf97316,
      cutter: 0x14b8a6,
      sucker: 0xa855f7,
    };
    this.reticleMat.color.setHex(colors[tool]);
  }

  public setHotAirSettings(tempC: number, airflow: number): void {
    this.hotAirTempC = Math.max(100, Math.min(480, tempC));
    this.hotAirAirflow = Math.max(10, Math.min(100, airflow));
    const heatNorm = (this.hotAirTempC - 100) / 380;
    this.hotAirCoilMat.emissiveIntensity = 0.25 + heatNorm * 1.65;
  }

  public setHoverPoint(point: THREE.Vector3 | null): void {
    if (point) {
      this.isOverDevice = true;
      this.targetPos.copy(point);
      this.reticleGroup.position.copy(point);
      this.reticleGroup.visible = !this.scriptedMode;
    } else {
      this.isOverDevice = false;
      this.reticleGroup.visible = false;
    }
  }

  // =====================================
  // SCRIPTED MULTI-PHASE POSE CONTROLLERS
  // =====================================

  public beginScriptedMode(): void {
    this.scriptedMode = true;
    this.dualProbeScriptActive = false;
    this.blackContactGlow = false;
    this.redContactGlow = false;
    this.actionTimer = 0;
    this.reticleGroup.visible = false;
  }

  public endScriptedMode(): void {
    this.scriptedMode = false;
    this.dualProbeScriptActive = false;
    this.blackContactGlow = false;
    this.redContactGlow = false;
    this.blackContactRing.visible = false;
    this.redContactRing.visible = false;
    this.scriptedWireFeed = 0;
    this.scriptedMoltenHeat = 0;
    this.scriptedSpinAngle = 0;
    this.scriptedTiltX = 0;
    this.scriptedTiltZ = 0;
    this.scriptedPlunger = 0;
    this.scriptedBrushSweep = 0;

    // Reset probe local offsets inside mmGroup
    this.blackProbePivot.position.set(-0.11, 0, 0);
    this.blackProbePivot.rotation.set(0.22, 0, 0.22);
    this.redProbePivot.position.set(0.11, 0, 0);
    this.redProbePivot.rotation.set(0.22, 0, -0.22);

    this.solderWirePivot.position.set(0, 0, 0);
    this.syringePlungerRod.position.y = 0.96;
    this.syringeThumbPad.position.y = 1.15;
    this.syringePasteCore.scale.y = 1;
    this.syringePasteCore.position.y = 0.42;

    this.toolGroups.screwdriver.rotation.set(0, 0, 0);
    this.toolGroups.inspect.position.set(0, 0, 0);
    this.toolGroups.inspect.rotation.set(0.26, 0, -0.22);
    this.toolGroups.thermal.position.set(0, 0, 0);
    this.toolGroups.safety.rotation.set(0.22, 0, -0.16);
    this.actionLight.intensity = 0;
  }

  public setScriptedDualProbes(
    blackWorldPos: THREE.Vector3,
    redWorldPos: THREE.Vector3,
    blackContact: boolean,
    redContact: boolean,
  ): void {
    this.scriptedMode = true;
    this.dualProbeScriptActive = true;
    this.blackProbeTargetWorld.copy(blackWorldPos);
    this.redProbeTargetWorld.copy(redWorldPos);
    this.blackContactGlow = blackContact;
    this.redContactGlow = redContact;
    this.actionLight.color.setHex(blackContact && redContact ? 0xfacc15 : 0x38bdf8);
    this.flashIntensity = blackContact && redContact ? 1.55 : blackContact || redContact ? 0.85 : 0;
  }

  public setScriptedSolder(
    worldPos: THREE.Vector3,
    wireFeed: number,
    moltenHeat: number,
  ): void {
    this.scriptedMode = true;
    this.dualProbeScriptActive = false;
    this.scriptedWorldPos.copy(worldPos);
    this.scriptedWireFeed = wireFeed;
    this.scriptedMoltenHeat = moltenHeat;
    if (moltenHeat > 0.05) {
      this.actionLight.color.setHex(0xff6b1a);
      this.flashIntensity = 0.8 + moltenHeat * 1.9;
    } else {
      this.flashIntensity = 0;
    }
  }

  public setPcbJointContainer(container: THREE.Group | null): void {
    const target = container ?? this.worldFxGroup;
    if (this.solderBeadsGroup.parent !== target) {
      target.add(this.solderBeadsGroup);
    }
    if (this.solderPinMarkersGroup.parent !== target) {
      target.add(this.solderPinMarkersGroup);
    }
  }

  public placeSolderBead(
    index: number,
    localPos: THREE.Vector3,
    moltenHeat: number,
    scale = 1.0,
    mountKind: PartMountKind = 'wire',
    upsideDown = false,
  ): void {
    const slot = this.solderBeads[index];
    if (!slot) return;
    if (scale <= 0.03) {
      slot.mesh.visible = false;
      slot.mat.emissiveIntensity = 0;
      return;
    }
    slot.mesh.visible = true;
    slot.mesh.position.copy(localPos);
    slot.mesh.rotation.set(0, 0, upsideDown ? Math.PI : 0);
    if (mountKind === 'tht') {
      if (slot.mesh.geometry !== this.thtVolcanoGeo) {
        slot.mesh.geometry = this.thtVolcanoGeo;
      }
      const xz = 0.68 + scale * 0.38;
      const sy = 0.48 + scale * 0.58;
      slot.mesh.scale.set(xz, sy, xz);
    } else if (mountKind === 'smd') {
      if (slot.mesh.geometry !== this.smdBridgeGeo) {
        slot.mesh.geometry = this.smdBridgeGeo;
      }
      const xz = 0.65 + scale * 0.37;
      const sy = 0.55 + scale * 0.47;
      slot.mesh.scale.set(xz, sy, xz);
    } else if (mountKind === 'battery') {
      if (slot.mesh.geometry !== this.batteryFlatFilletGeo) {
        slot.mesh.geometry = this.batteryFlatFilletGeo;
      }
      const xz = 0.72 + scale * 0.34;
      const sy = 0.68 + scale * 0.34;
      slot.mesh.scale.set(xz, sy, xz);
    } else {
      if (slot.mesh.geometry !== this.wireBeadGeo) {
        slot.mesh.geometry = this.wireBeadGeo;
      }
      const xz = 0.68 + scale * 0.38;
      const sy = 0.5 + scale * 0.54;
      slot.mesh.scale.set(xz, sy, xz);
    }
    slot.mat.emissive.setHex(0xff6600);
    slot.mat.emissiveIntensity = Math.max(0, moltenHeat) * 2.2;
    slot.mat.roughness = THREE.MathUtils.lerp(0.08, 0.35, Math.min(1, moltenHeat));
  }

  public clearSolderBeads(): void {
    this.solderBeads.forEach((b) => {
      b.mesh.visible = false;
      b.mesh.rotation.set(0, 0, 0);
      b.mat.emissiveIntensity = 0;
    });
  }

  public saveCompletedJoints(
    key: string,
    pins: THREE.Vector3[],
    mountKind: PartMountKind,
    upsideDown = false,
    targetParent?: THREE.Group | null,
  ): void {
    this.hideInitialThtJointsForPart(key);

    const existing = this.completedJointEntries.get(key);
    if (existing) {
      for (const e of existing) {
        e.group.removeFromParent();
        e.haloMat.dispose();
      }
      this.completedJointEntries.delete(key);
    }

    const solderMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.07,
      clearcoat: 0.85,
    });
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xd97745,
      metalness: 0.88,
      roughness: 0.22,
      side: THREE.DoubleSide,
    });
    const legMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.14,
    });
    this.completedJointMaterials.push(solderMat, padMat, legMat);

    const list: Array<{
      group: THREE.Group;
      legMesh: THREE.Mesh;
      haloMesh: THREE.Mesh;
      haloMat: THREE.MeshBasicMaterial;
      trimmed: boolean;
    }> = [];

    const parentGroup = targetParent ?? this.completedJointsGroup;

    for (const pin of pins) {
      const g = new THREE.Group();
      g.position.copy(pin);
      g.rotation.set(0, 0, upsideDown ? Math.PI : 0);

      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x14b8a6,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(this.haloGeo, haloMat);
      haloMesh.rotation.x = -Math.PI / 2;
      haloMesh.position.y = 0.014;
      haloMesh.visible = false;

      const legMesh = new THREE.Mesh(this.legGeo, legMat);

      if (mountKind === 'tht') {
        const padMesh = new THREE.Mesh(this.padGeo, padMat);
        padMesh.rotation.x = -Math.PI / 2;
        padMesh.position.y = 0.008;

        const volcanoMesh = new THREE.Mesh(this.thtVolcanoGeo, solderMat);
        volcanoMesh.scale.set(1.06, 1.06, 1.06);

        // Tall uncut copper/tinned wire lead protruding cleanly above the volcano cone
        legMesh.scale.set(0.95, 3.25, 0.95);
        legMesh.position.set(0, 0.098, 0);
        g.add(padMesh, volcanoMesh, legMesh, haloMesh);
      } else if (mountKind === 'smd') {
        const smdPadMesh = new THREE.Mesh(this.smdPadGeo, padMat);
        smdPadMesh.position.set(0.012, 0.006, 0);

        // Horizontal gull-wing SMD pin seated cleanly onto copper PCB pad
        legMesh.rotation.z = Math.PI / 2;
        legMesh.scale.set(0.85, 0.85, 0.85);
        legMesh.position.set(-0.016, 0.02, 0);

        const bridgeMesh = new THREE.Mesh(this.smdBridgeGeo, solderMat);
        bridgeMesh.scale.set(1.02, 1.02, 1.02);
        bridgeMesh.position.set(0, 0, 0);
        g.add(smdPadMesh, legMesh, bridgeMesh, haloMesh);
      } else if (mountKind === 'battery') {
        // Flat low-profile battery tab & PCB pad lap solder joint (NO conical mountain!)
        const tabPadMesh = new THREE.Mesh(this.batteryTabPadGeo, padMat);
        tabPadMesh.position.set(0, 0.003, 0);

        const lapFilletMesh = new THREE.Mesh(this.batteryFlatFilletGeo, solderMat);
        lapFilletMesh.scale.set(1.05, 1.0, 1.05);
        lapFilletMesh.position.set(0, 0.002, 0);

        legMesh.visible = false;
        g.add(tabPadMesh, lapFilletMesh, legMesh, haloMesh);
      } else {
        const padMesh = new THREE.Mesh(this.padGeo, padMat);
        padMesh.rotation.x = -Math.PI / 2;
        padMesh.position.y = 0.008;

        const beadMesh = new THREE.Mesh(this.wireBeadGeo, solderMat);
        beadMesh.scale.set(1.06, 1.04, 1.06);

        legMesh.scale.set(0.9, 1.25, 0.9);
        legMesh.position.set(0, 0.042, 0);
        g.add(padMesh, beadMesh, legMesh, haloMesh);
      }

      parentGroup.add(g);
      list.push({
        group: g,
        legMesh,
        haloMesh,
        haloMat,
        trimmed: mountKind !== 'tht',
      });
    }

    this.completedJointEntries.set(key, list);
  }

  public updateTrimPinVisuals(
    key: string | null,
    trimmedPins: boolean[],
    activePinIdx: number,
    elapsed: number,
  ): void {
    this.completedJointEntries.forEach((entries, entryKey) => {
      const isTarget = key !== null && entryKey === key;
      entries.forEach((entry, idx) => {
        if (!isTarget || trimmedPins[idx]) {
          entry.haloMesh.visible = false;
          return;
        }
        entry.haloMesh.visible = true;
        if (idx === activePinIdx) {
          entry.haloMat.color.setHex(0xf59e0b);
          const s = 1.08 + Math.sin(elapsed * 9) * 0.16;
          entry.haloMesh.scale.set(s, s, 1);
          entry.haloMat.opacity = 0.95;
        } else {
          entry.haloMat.color.setHex(0x14b8a6);
          const s = 0.96 + Math.sin(elapsed * 5 + idx) * 0.08;
          entry.haloMesh.scale.set(s, s, 1);
          entry.haloMat.opacity = 0.82;
        }
      });
    });
  }

  public trimCompletedPin(key: string, pinIndex: number): boolean {
    const entries = this.completedJointEntries.get(key);
    const entry = entries?.[pinIndex];
    if (!entry) return false;
    // Cut the tall protruding wire lead down to a neat ~1.5 mm stub right above the volcano cone tip
    entry.legMesh.scale.set(0.95, 0.34, 0.95);
    entry.legMesh.position.set(0, 0.08, 0);
    entry.haloMesh.visible = false;
    entry.trimmed = true;
    return true;
  }

  public initInitialThtJoints(
    items: Array<{
      partId: string;
      pins: THREE.Vector3[];
      parentGroup: THREE.Group;
      upsideDown?: boolean;
    }>,
  ): void {
    this.clearInitialThtJoints();

    const legMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.9,
      roughness: 0.24,
    });
    this.initialThtMaterials.push(legMat);

    for (const item of items) {
      const upsideDown = item.upsideDown !== false;
      const list: Array<{
        group: THREE.Group;
        volcanoMesh: THREE.Mesh;
        volcanoMat: THREE.MeshPhysicalMaterial;
        padMesh: THREE.Mesh;
        padMat: THREE.MeshStandardMaterial;
        legMesh: THREE.Mesh;
      }> = [];

      for (const pin of item.pins) {
        const g = new THREE.Group();
        g.position.copy(pin);
        g.rotation.set(0, 0, upsideDown ? Math.PI : 0);

        const padMat = new THREE.MeshStandardMaterial({
          color: 0xd97745,
          metalness: 0.86,
          roughness: 0.28,
          side: THREE.DoubleSide,
        });
        const volcanoMat = new THREE.MeshPhysicalMaterial({
          color: 0xc7d2de,
          metalness: 0.86,
          roughness: 0.28,
          clearcoat: 0.35,
        });
        this.initialThtMaterials.push(padMat, volcanoMat);

        const padMesh = new THREE.Mesh(this.padGeo, padMat);
        padMesh.rotation.x = -Math.PI / 2;
        padMesh.position.y = 0.008;

        const volcanoMesh = new THREE.Mesh(this.thtVolcanoGeo, volcanoMat);
        volcanoMesh.scale.set(1.06, 1.06, 1.06);

        // Neat factory-trimmed THT pin tip protruding from the initial solder volcano
        const legMesh = new THREE.Mesh(this.legGeo, legMat);
        legMesh.scale.set(0.95, 0.38, 0.95);
        legMesh.position.set(0, 0.08, 0);

        g.add(padMesh, volcanoMesh, legMesh);
        item.parentGroup.add(g);
        list.push({ group: g, volcanoMesh, volcanoMat, padMesh, padMat, legMesh });
      }

      this.initialThtJoints.set(item.partId, list);
    }
  }

  public updateInitialThtJointVisual(
    partId: string,
    pinIndex: number,
    solderRemaining: number,
    tempC = 26,
  ): void {
    const entries = this.initialThtJoints.get(partId);
    const entry = entries?.[pinIndex];
    if (!entry) return;

    const rem = THREE.MathUtils.clamp(solderRemaining, 0, 1);
    const heat01 = THREE.MathUtils.clamp((tempC - 140) / 230, 0, 1);

    entry.padMat.emissive.setHex(tempC > 385 ? 0xff1e00 : 0xff5500);
    entry.padMat.emissiveIntensity = rem > 0.03 ? heat01 * 0.7 : 0;

    if (rem <= 0.03) {
      entry.volcanoMesh.visible = false;
      entry.legMesh.visible = false;
      entry.volcanoMat.emissiveIntensity = 0;
    } else {
      entry.volcanoMesh.visible = true;
      entry.legMesh.visible = true;
      const xz = 0.52 + rem * 0.54;
      const sy = 0.28 + rem * 0.78;
      entry.volcanoMesh.scale.set(xz, sy, xz);
      entry.volcanoMat.emissive.setHex(tempC > 385 ? 0xff1e00 : 0xff6600);
      entry.volcanoMat.emissiveIntensity = heat01 * 1.45;
      entry.volcanoMat.roughness = THREE.MathUtils.lerp(0.28, 0.08, heat01);
    }
  }

  public hideInitialThtJointsForPart(partId: string): void {
    const existing = this.initialThtJoints.get(partId);
    if (!existing) return;
    for (const e of existing) {
      e.group.removeFromParent();
    }
    this.initialThtJoints.delete(partId);
  }

  public clearInitialThtJoints(): void {
    this.initialThtJoints.forEach((entries) => {
      for (const e of entries) {
        e.group.removeFromParent();
      }
    });
    this.initialThtJoints.clear();
    this.initialThtMaterials.forEach((m) => m.dispose());
    this.initialThtMaterials = [];
  }

  public clearCompletedJoints(): void {
    this.completedJointEntries.forEach((entries) => {
      for (const e of entries) {
        e.group.removeFromParent();
        e.haloMat.dispose();
      }
    });
    this.completedJointEntries.clear();
    this.completedJointMaterials.forEach((m) => m.dispose());
    this.completedJointMaterials = [];
  }

  public setScriptedTool(worldPos: THREE.Vector3, opts: ScriptedToolOptions = {}): void {
    this.scriptedMode = true;
    this.dualProbeScriptActive = false;
    this.scriptedWorldPos.copy(worldPos);
    this.scriptedSpinAngle = opts.spinAngle ?? 0;
    this.scriptedTiltX = opts.tiltX ?? 0;
    this.scriptedTiltZ = opts.tiltZ ?? 0;
    this.scriptedPlunger = opts.plunger ?? 0;
    this.scriptedBrushSweep = opts.brushSweep ?? 0;

    if (opts.arcGlow && opts.arcGlow > 0.05) {
      this.actionLight.color.setHex(0x60a5fa);
      this.flashIntensity = opts.arcGlow * 3.2;
    } else {
      this.flashIntensity = 0;
    }
  }

  public updateSolderPins(
    pins: THREE.Vector3[] | null,
    pinTempsC: number[] = [],
    pinDone: boolean[] = [],
    activePinIdx = -1,
    elapsed = 0,
    mountKind: PartMountKind = 'wire',
    upsideDown = false,
  ): void {
    if (!pins || pins.length === 0) {
      for (const m of this.solderPinMarkers) {
        m.group.visible = false;
      }
      return;
    }

    for (let i = 0; i < this.solderPinMarkers.length; i++) {
      const m = this.solderPinMarkers[i];
      if (i >= pins.length) {
        m.group.visible = false;
        continue;
      }
      m.group.visible = true;
      m.group.position.copy(pins[i]);
      m.group.rotation.set(0, 0, upsideDown ? Math.PI : 0);

      if (mountKind === 'tht') {
        m.padMesh.visible = true;
        m.smdPadMesh.visible = false;
        m.legMesh.visible = true;
        m.legMesh.rotation.set(0, 0, 0);
        m.legMesh.scale.set(0.95, 3.25, 0.95);
        m.legMesh.position.set(0, 0.098, 0);
      } else if (mountKind === 'smd') {
        m.padMesh.visible = false;
        m.smdPadMesh.visible = true;
        m.smdPadMesh.position.set(0.012, 0.006, 0);
        m.legMesh.visible = true;
        m.legMesh.rotation.set(0, 0, Math.PI / 2);
        m.legMesh.scale.set(0.85, 0.85, 0.85);
        m.legMesh.position.set(-0.016, 0.02, 0);
      } else if (mountKind === 'battery') {
        m.padMesh.visible = false;
        m.smdPadMesh.visible = true;
        m.smdPadMesh.position.set(0, 0.005, 0);
        m.legMesh.visible = false;
      } else {
        m.padMesh.visible = true;
        m.smdPadMesh.visible = false;
        m.legMesh.visible = true;
        m.legMesh.rotation.set(0, 0, 0);
        m.legMesh.scale.set(0.9, 1.25, 0.9);
        m.legMesh.position.set(0, 0.042, 0);
      }

      const temp = pinTempsC[i] ?? 26;
      const done = Boolean(pinDone[i]);
      const isActive = i === activePinIdx;
      const heat01 = THREE.MathUtils.clamp((temp - 140) / 260, 0, 1);

      m.legMat.emissive.setHex(temp > 385 ? 0xff1e00 : 0xff6a00);
      m.legMat.emissiveIntensity = done ? 0.15 : heat01 * 1.45;
      m.padMat.emissive.setHex(temp > 385 ? 0xff1e00 : 0xff5500);
      m.padMat.emissiveIntensity = done ? 0 : heat01 * 0.75;
      m.smdPadMat.emissive.setHex(temp > 385 ? 0xff1e00 : 0xff5500);
      m.smdPadMat.emissiveIntensity = done ? 0 : heat01 * 0.75;

      if (done) {
        m.haloMat.color.setHex(0x10b981);
        m.haloMat.opacity = 0.72;
        m.haloMesh.scale.set(1, 1, 1);
      } else if (temp > 385) {
        m.haloMat.color.setHex(0xef4444);
        const s = 1.15 + Math.sin(elapsed * 16) * 0.2;
        m.haloMesh.scale.set(s, s, 1);
        m.haloMat.opacity = 0.95;
      } else if (temp >= 285) {
        m.haloMat.color.setHex(0x34d399);
        const s = 1.08 + Math.sin(elapsed * 10) * 0.14;
        m.haloMesh.scale.set(s, s, 1);
        m.haloMat.opacity = 0.95;
      } else if (isActive) {
        m.haloMat.color.setHex(0xf59e0b);
        const s = 1.05 + Math.sin(elapsed * 8) * 0.14;
        m.haloMesh.scale.set(s, s, 1);
        m.haloMat.opacity = 0.95;
      } else {
        m.haloMat.color.setHex(0x38bdf8);
        const s = 0.95 + Math.sin(elapsed * 5 + i) * 0.08;
        m.haloMesh.scale.set(s, s, 1);
        m.haloMat.opacity = 0.8;
      }
    }
  }

  public setInteractiveScrubBrush(
    worldPos: THREE.Vector3 | null,
    sweepOffset = 0,
    toolMode: 'thermal' | 'inspect' = 'thermal',
  ): void {
    if (!worldPos) {
      if (this.scriptedMode) this.endScriptedMode();
      return;
    }
    if (toolMode === 'inspect') {
      this.setTool('inspect');
    } else {
      this.setTool('thermal');
      this.setThermalSubMode('clean');
    }
    this.scriptedMode = true;
    this.dualProbeScriptActive = false;
    this.scriptedWorldPos.set(worldPos.x, worldPos.y + 0.02, worldPos.z);
    this.scriptedBrushSweep = sweepOffset;
    this.flashIntensity = 0;
  }

  public setInteractiveSolderHold(
    worldPos: THREE.Vector3 | null,
    heat01: number,
    isTouching: boolean,
  ): void {
    if (!worldPos) {
      if (this.scriptedMode) this.endScriptedMode();
      return;
    }
    this.setTool('solder');
    this.hotAirBlowing = false;
    this.scriptedMode = true;
    this.dualProbeScriptActive = false;
    const liftY = isTouching ? 0.032 : 0.24;
    this.scriptedWorldPos.set(worldPos.x, worldPos.y + liftY, worldPos.z);
    this.scriptedMoltenHeat = heat01;
    this.scriptedWireFeed = isTouching && heat01 >= 0.45 ? 0.85 : 0;
    if (isTouching && heat01 > 0.1) {
      this.actionLight.color.setHex(heat01 > 0.85 ? 0xff2a00 : 0xff6b1a);
      this.flashIntensity = 0.7 + heat01 * 1.9;
    } else {
      this.flashIntensity = 0;
    }
  }

  public setInteractiveHotAirHold(
    worldPos: THREE.Vector3 | null,
    heat01: number,
    airflow01: number,
    isBlowing: boolean,
  ): void {
    if (!worldPos) {
      this.hotAirBlowing = false;
      this.hotAirConeMesh.visible = false;
      if (this.scriptedMode) this.endScriptedMode();
      return;
    }
    this.setTool('hot_air');
    this.hotAirBlowing = isBlowing;
    this.scriptedMode = true;
    this.dualProbeScriptActive = false;
    const liftY = isBlowing ? 0.14 : 0.28;
    this.scriptedWorldPos.set(worldPos.x, worldPos.y + liftY, worldPos.z);
    this.scriptedMoltenHeat = heat01;
    this.hotAirConeMesh.visible = isBlowing;
    const coneScale = 0.65 + airflow01 * 0.75;
    this.hotAirConeMesh.scale.set(coneScale, 0.7 + airflow01 * 0.65, coneScale);
    this.hotAirConeMat.opacity = isBlowing ? 0.16 + heat01 * 0.24 : 0;
    if (isBlowing) {
      this.actionLight.color.setHex(heat01 > 0.85 ? 0xff2a00 : 0xfb923c);
      this.flashIntensity = 0.65 + heat01 * 1.6;
    } else {
      this.flashIntensity = 0;
    }
  }

  public triggerAction(
    kind: 'spin' | 'probe' | 'solder' | 'brush' | 'pry' | 'discharge' | 'spark_fail' | 'scan' | 'snip' | 'suck',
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
    this.actionDuration =
      kind === 'solder' || kind === 'spin' ? 0.48 : kind === 'snip' || kind === 'suck' ? 0.32 : 0.36;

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
    } else if (kind === 'snip') {
      this.actionLight.color.setHex(0x2dd4bf);
      this.flashIntensity = 1.65;
    } else if (kind === 'suck') {
      this.actionLight.color.setHex(0xa855f7);
      this.flashIntensity = 1.85;
    } else {
      this.flashIntensity = 0;
    }
  }

  private updateCableSegments(
    segments: THREE.Mesh[],
    probeGroup: THREE.Group,
    anchorWorld: THREE.Vector3,
    isVisible: boolean,
  ): void {
    if (!isVisible) {
      segments.forEach((s) => {
        s.visible = false;
      });
      return;
    }

    probeGroup.updateMatrixWorld(true);
    const tail = probeGroup.getObjectByName('tailMarker');
    if (tail) {
      tail.getWorldPosition(_vProbeTail);
    } else {
      probeGroup.getWorldPosition(_vProbeTail);
      _vProbeTail.y += 0.9;
    }

    _vAnchor.copy(anchorWorld);
    _vCtrl.set(
      (_vProbeTail.x + _vAnchor.x) * 0.5 + 0.35,
      Math.max(_vProbeTail.y, _vAnchor.y) + 0.55,
      (_vProbeTail.z + _vAnchor.z) * 0.5 + 0.25,
    );

    const n = segments.length;
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      evalQuadBezier(_vProbeTail, _vCtrl, _vAnchor, t0, _vSegStart);
      evalQuadBezier(_vProbeTail, _vCtrl, _vAnchor, t1, _vSegEnd);

      _vSegMid.addVectors(_vSegStart, _vSegEnd).multiplyScalar(0.5);
      _vSegDir.subVectors(_vSegEnd, _vSegStart);
      const len = _vSegDir.length();
      const seg = segments[i];
      if (len > 0.001) {
        seg.visible = true;
        seg.position.copy(_vSegMid);
        seg.scale.set(1, len + 0.015, 1);
        _vSegDir.divideScalar(len);
        seg.quaternion.setFromUnitVectors(_upAxis, _vSegDir);
      } else {
        seg.visible = false;
      }
    }
  }

  public update(delta: number, elapsed: number): void {
    const showTool = this.toolsVisible && (this.scriptedMode || this.isOverDevice || this.actionTimer > 0);
    this.root.visible = showTool;

    // Always update Bench Multimeter lead routing smoothly when multimeter tool is active
    const showMmCables = showTool && this.activeTool === 'multimeter';

    if (this.scriptedMode) {
      if (this.dualProbeScriptActive && this.activeTool === 'multimeter') {
        // World-space dual probe mode: root at origin, each probe placed at exact pin world coords!
        this.root.position.set(0, 0, 0);
        this.blackProbePivot.position.copy(this.blackProbeTargetWorld);
        this.blackProbePivot.rotation.set(0.2, 0.12, 0.28);
        this.redProbePivot.position.copy(this.redProbeTargetWorld);
        this.redProbePivot.rotation.set(0.22, -0.12, -0.28);

        this.blackContactRing.visible = this.blackContactGlow;
        if (this.blackContactGlow) {
          this.blackContactRing.position.set(
            this.blackProbeTargetWorld.x,
            this.blackProbeTargetWorld.y + 0.012,
            this.blackProbeTargetWorld.z,
          );
          const s = 1 + Math.sin(elapsed * 9) * 0.15;
          this.blackContactRing.scale.set(s, s, 1);
        }

        this.redContactRing.visible = this.redContactGlow;
        if (this.redContactGlow) {
          this.redContactRing.position.set(
            this.redProbeTargetWorld.x,
            this.redProbeTargetWorld.y + 0.012,
            this.redProbeTargetWorld.z,
          );
          const s = 1 + Math.sin(elapsed * 9 + 1.2) * 0.15;
          this.redContactRing.scale.set(s, s, 1);
        }

        this.actionLight.position.set(
          this.redProbeTargetWorld.x,
          this.redProbeTargetWorld.y + 0.14,
          this.redProbeTargetWorld.z,
        );
      } else {
        this.blackContactRing.visible = false;
        this.redContactRing.visible = false;

        this.currentPos.copy(this.scriptedWorldPos);
        this.root.position.copy(this.currentPos);
        this.actionLight.position.set(0, 0.12, 0);

        if (this.activeTool === 'solder') {
          this.solderTipMat.emissiveIntensity = 0.75 + this.scriptedMoltenHeat * 1.4;
          // Feed tin wire smoothly toward the tip as solder wets
          this.solderWirePivot.position.set(
            this.scriptedWireFeed * 0.025,
            -this.scriptedWireFeed * 0.032,
            0,
          );
        } else if (this.activeTool === 'screwdriver') {
          this.toolGroups.screwdriver.rotation.y = this.scriptedSpinAngle;
        } else if (this.activeTool === 'inspect') {
          this.toolGroups.inspect.position.set(this.scriptedBrushSweep * 0.1, 0, 0);
          this.toolGroups.inspect.rotation.set(
            0.26 + this.scriptedTiltX,
            0,
            -0.22 + this.scriptedTiltZ,
          );
        } else if (this.activeTool === 'thermal') {
          if (this.thermalSubMode === 'paste') {
            const p = Math.max(0, Math.min(1, this.scriptedPlunger));
            this.syringePlungerRod.position.y = 0.96 - p * 0.24;
            this.syringeThumbPad.position.y = 1.15 - p * 0.24;
            this.syringePasteCore.scale.y = Math.max(0.28, 1 - p * 0.6);
            this.syringePasteCore.position.y = 0.24 + 0.18 * this.syringePasteCore.scale.y;
          } else if (this.thermalSubMode === 'glue' || this.thermalSubMode === 'epoxy') {
            this.toolGroups.thermal.position.set(0, 0, 0);
          } else {
            this.toolGroups.thermal.position.set(this.scriptedBrushSweep * 0.12, 0, 0);
          }
        } else if (this.activeTool === 'hot_air') {
          const heatNorm = (this.hotAirTempC - 100) / 380;
          this.hotAirCoilMat.emissiveIntensity = 0.55 + heatNorm * 1.65;
          this.hotAirConeMesh.visible = this.hotAirBlowing;
          if (this.hotAirBlowing) {
            const pulse = 1 + Math.sin(elapsed * 26) * 0.08;
            const airScale = (0.65 + (this.hotAirAirflow / 100) * 0.75) * pulse;
            this.hotAirConeMesh.scale.set(airScale, 0.75 + (this.hotAirAirflow / 100) * 0.65, airScale);
            // Gentle circular SMD rework swirl
            this.toolGroups.hot_air.position.set(
              Math.cos(elapsed * 7) * 0.018,
              0,
              Math.sin(elapsed * 7) * 0.018,
            );
          } else {
            this.toolGroups.hot_air.position.set(0, 0, 0);
          }
        }
      }

      this.actionLight.intensity = this.flashIntensity;
      this.updateCableSegments(this.blackLeadSegs, this.blackProbePivot, this.blackJackAnchor, showMmCables);
      this.updateCableSegments(this.redLeadSegs, this.redProbePivot, this.redJackAnchor, showMmCables);
      return;
    }

    if (!showTool) {
      this.hotAirConeMesh.visible = false;
      this.updateCableSegments(this.blackLeadSegs, this.blackProbePivot, this.blackJackAnchor, false);
      this.updateCableSegments(this.redLeadSegs, this.redProbePivot, this.redJackAnchor, false);
      return;
    }

    // Standard hover tracking
    const hoverLift = this.actionTimer > 0 ? 0.0 : 0.22 + Math.sin(elapsed * 3.5) * 0.025;
    this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, this.targetPos.x, 18, delta);
    this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, this.targetPos.z, 18, delta);
    this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, this.targetPos.y + hoverLift, 16, delta);
    this.root.position.copy(this.currentPos);
    this.actionLight.position.set(0, 0.15, 0);

    // Reticle pulse
    if (this.reticleGroup.visible) {
      const s = 1 + Math.sin(elapsed * 6.5) * 0.12;
      this.reticleGroup.scale.set(s, 1, s);
    }

    // Soldering iron & Hot Air thermal glow
    if (this.activeTool === 'solder') {
      this.solderTipMat.emissiveIntensity =
        this.actionKind === 'solder' && this.actionTimer > 0
          ? 1.45
          : 0.4 + Math.sin(elapsed * 5) * 0.1;
    } else if (this.activeTool === 'hot_air') {
      const heatNorm = (this.hotAirTempC - 100) / 380;
      this.hotAirCoilMat.emissiveIntensity = 0.45 + heatNorm * 1.45 + Math.sin(elapsed * 8) * 0.1;
      this.hotAirConeMesh.visible = this.isOverDevice;
      const airScale = 0.55 + (this.hotAirAirflow / 100) * 0.65;
      this.hotAirConeMesh.scale.set(airScale, 0.65 + (this.hotAirAirflow / 100) * 0.55, airScale);
      this.hotAirConeMat.opacity = 0.14 + heatNorm * 0.14;
    } else {
      this.hotAirConeMesh.visible = false;
    }

    // Action light decay
    if (this.flashIntensity > 0) {
      this.flashIntensity = Math.max(0, this.flashIntensity - delta * 8.5);
      this.actionLight.intensity = this.flashIntensity;
    } else {
      this.actionLight.intensity = 0;
    }

    // Quick click feedback kinematics (hover taps / error sparks)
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
      } else if (this.actionKind === 'snip') {
        const snap = Math.sin(p * Math.PI);
        activeGroup.position.y = -snap * 0.045;
        this.cutterJawLPivot.rotation.z = -0.1 + snap * 0.14;
        this.cutterJawRPivot.rotation.z = 0.1 - snap * 0.14;
      } else if (this.actionKind === 'suck') {
        const recoil = Math.sin(p * Math.PI);
        activeGroup.position.y = p < 0.3 ? -p * 0.18 : (p - 0.3) * 0.12;
        this.suckerPlungerGroup.position.y = 0.68 + recoil * 0.16;
      }

      if (this.actionTimer >= this.actionDuration) {
        this.actionTimer = 0;
        this.actionKind = 'none';
        activeGroup.position.set(0, 0, 0);
        if (this.activeTool === 'screwdriver') activeGroup.rotation.y = 0;
        if (this.activeTool === 'inspect') activeGroup.rotation.z = -0.22;
        if (this.activeTool === 'thermal_cam') activeGroup.rotation.x = 0.55;
        if (this.activeTool === 'cutter') {
          this.cutterJawLPivot.rotation.z = -0.1;
          this.cutterJawRPivot.rotation.z = 0.1;
        }
        if (this.activeTool === 'sucker') {
          this.suckerPlungerGroup.position.y = 0.68;
        }
      }
    }

    this.updateCableSegments(this.blackLeadSegs, this.blackProbePivot, this.blackJackAnchor, showMmCables);
    this.updateCableSegments(this.redLeadSegs, this.redProbePivot, this.redJackAnchor, showMmCables);
  }

  public dispose(): void {
    this.clearInitialThtJoints();
    this.clearCompletedJoints();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
