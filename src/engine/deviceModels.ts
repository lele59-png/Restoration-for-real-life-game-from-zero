import * as THREE from 'three';
import { DeviceId, JumperGaugeId, PhoneFaultType, PhoneModelId } from '../types/repair';
import { DEVICE_CASES } from '../data/devices';
import { getDefaultPhoneModelForDevice, PHONE_MODELS } from '../data/phoneModels';
import { createChamferedBlockGeo, createPillBarGeo, createRoundedSlabGeo } from './geoUtils';
import {
  createAmpFaceplateTexture,
  createBatteryTexture,
  createBrushedMetalTexture,
  createBrushedRoughnessMap,
  createCapacitorTopTexture,
  createMonitorDiffuserTexture,
  createMonitorOffScreenTexture,
  createMonitorPoweredScreenTexture,
  createPcbRoughnessMap,
  createPcbTexture,
  createPcbUndersideTexture,
  createPhoneBackCoverTexture,
  createPhonePoweredScreenTexture,
  createPhoneScreenTexture,
  createPsuSpecLabelTexture,
  createThermalPasteTexture,
  createWarningLabelTexture,
} from './textures';

export interface InteractivePartNode {
  partId: string;
  group: THREE.Group;
  basePos: THREE.Vector3;
  explodedOffset: THREE.Vector3;
  removedPos: THREE.Vector3;
  targetRemoved: number; // 0 = installed, 1 = removed/aside
  currentRemoved: number;
  materials: THREE.MeshStandardMaterial[];
  screwMeshes?: THREE.Object3D[];
  onVisualRepair?: (stage: 'clean' | 'repaired' | 'powered') => void;
}

export interface PcbAssemblyRig {
  pivot: THREE.Group;
  content: THREE.Group;
  jointContainer: THREE.Group;
  restingPos: THREE.Vector3;
  openedPos: THREE.Vector3;
  flipAxis: 'x' | 'z';
  flipSign: 1 | -1;
  boardTopY: number;
  boardBottomY: number;
  hasThtParts: boolean;
  coverPartId: string | null;
  mountedPartIds: Set<string>;
}

export interface BuiltDeviceAssembly {
  root: THREE.Group;
  parts: Map<string, InteractivePartNode>;
  interactiveMeshes: THREE.Object3D[];
  animatedFans: THREE.Object3D[];
  powerLedMaterials: THREE.MeshStandardMaterial[];
  poweredDisplayMaterials: THREE.MeshStandardMaterial[];
  pcbAssembly?: PcbAssemblyRig;
  isBackDisplayPhone?: boolean;
  onPowerDisplay?: () => void;
  onPowerButtonPress?: () => void;
  setGlueProgress?: (progress01: number, opacity?: number) => void;
  setTestCableState?: (connected: boolean, progress01: number) => void;
  setBrokenTraceState?: (opts: {
    stage: number;
    scrapeProgress?: number;
    gauge?: JumperGaugeId;
    epoxyProgress?: number;
  }) => void;
  dispose: () => void;
}

export function buildDeviceModel(
  deviceId: DeviceId,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  phoneModelId?: PhoneModelId,
  phoneFault?: PhoneFaultType,
): BuiltDeviceAssembly {
  const resolvedPhoneId = phoneModelId ?? getDefaultPhoneModelForDevice(deviceId);
  const phoneSpec = resolvedPhoneId ? PHONE_MODELS[resolvedPhoneId] : null;
  const root = new THREE.Group();
  const parts = new Map<string, InteractivePartNode>();
  const interactiveMeshes: THREE.Object3D[] = [];
  const animatedFans: THREE.Object3D[] = [];
  const powerLedMaterials: THREE.MeshStandardMaterial[] = [];
  const poweredDisplayMaterials: THREE.MeshStandardMaterial[] = [];
  let pcbAssembly: PcbAssemblyRig | undefined;
  let isBackDisplayPhone = false;
  let onPowerDisplay: (() => void) | undefined;
  let onPowerButtonPress: (() => void) | undefined;
  let setGlueProgress: ((progress01: number, opacity?: number) => void) | undefined;
  let setTestCableState: ((connected: boolean, progress01: number) => void) | undefined;
  let setBrokenTraceState:
    | ((opts: {
        stage: number;
        scrapeProgress?: number;
        gauge?: JumperGaugeId;
        epoxyProgress?: number;
      }) => void)
    | undefined;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const seg = isSoftwareGl ? 12 : 28;
  const curveSeg = isSoftwareGl ? 5 : 14;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const deviceCase = DEVICE_CASES[deviceId];

  const registerPart = (
    partId: string,
    group: THREE.Group,
    removedOffset: [number, number, number],
    screwMeshes?: THREE.Object3D[],
    onVisualRepair?: (stage: 'clean' | 'repaired' | 'powered') => void,
  ) => {
    const spec = deviceCase.parts[partId];
    const ex = spec ? spec.explodedOffset : [0, 0.5, 0];
    const partMats: THREE.MeshStandardMaterial[] = [];

    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.userData.partId = partId;
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = true;
        interactiveMeshes.push(mesh);
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => {
            if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              partMats.push(m as THREE.MeshStandardMaterial);
            }
          });
        } else if ((mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          partMats.push(mesh.material as THREE.MeshStandardMaterial);
        }
      }
    });

    parts.set(partId, {
      partId,
      group,
      basePos: group.position.clone(),
      explodedOffset: new THREE.Vector3(ex[0], ex[1], ex[2]),
      removedPos: new THREE.Vector3(removedOffset[0], removedOffset[1], removedOffset[2]),
      targetRemoved: 0,
      currentRemoved: 0,
      materials: partMats,
      screwMeshes,
      onVisualRepair,
    });
    root.add(group);
  };

  // Shared realistic PBR maps & materials
  const brushedSilverTex = trackTex(createBrushedMetalTexture('#a4b2c4', maxAnisotropy));
  const brushedDarkTex = trackTex(createBrushedMetalTexture('#334155', maxAnisotropy));
  const brushedTitaniumTex = trackTex(createBrushedMetalTexture('#8f8b84', maxAnisotropy));
  const brushedRoughMap = trackTex(createBrushedRoughnessMap(maxAnisotropy));
  const pcbRoughMap = trackTex(createPcbRoughnessMap(maxAnisotropy));

  const matChrome = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.25,
    }),
  );
  const matCopper = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd97745, metalness: 0.94, roughness: 0.22 }),
  );
  const matGold = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf0b92b, metalness: 0.96, roughness: 0.18 }),
  );
  const matDarkPlastic = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1b2433, metalness: 0.06, roughness: 0.74 }),
  );
  const matChipPackage = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0d131f, metalness: 0.1, roughness: 0.64 }),
  );
  const matCeramicWhite = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.03, roughness: 0.58 }),
  );
  const matAluminum = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2ccd9,
      map: brushedSilverTex,
      roughnessMap: brushedRoughMap,
      metalness: 0.88,
      roughness: 0.36,
    }),
  );
  const matDarkMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      map: brushedDarkTex,
      roughnessMap: brushedRoughMap,
      metalness: 0.84,
      roughness: 0.38,
    }),
  );
  const matTitanium = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x8e8a82,
      map: brushedTitaniumTex,
      roughnessMap: brushedRoughMap,
      metalness: 0.9,
      roughness: 0.3,
      clearcoat: 0.2,
      anisotropy: isSoftwareGl ? 0 : 0.45,
    }),
  );
  const makePcbMat = (map: THREE.CanvasTexture) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map,
        roughnessMap: pcbRoughMap,
        bumpMap: pcbRoughMap,
        bumpScale: 0.004,
        roughness: 0.75,
        metalness: 0.16,
      }),
    );

  const setupPcbAssembly = (opts: {
    restingPos: [number, number, number];
    openedPos: [number, number, number];
    flipAxis?: 'x' | 'z';
    flipSign?: 1 | -1;
    boardTopY: number;
    boardBottomY: number;
    hasThtParts: boolean;
    coverPartId: string | null;
    mountedPartIds: string[];
  }): PcbAssemblyRig => {
    const pivot = new THREE.Group();
    const restingPos = new THREE.Vector3(...opts.restingPos);
    const openedPos = new THREE.Vector3(...opts.openedPos);
    pivot.position.copy(restingPos);

    const content = new THREE.Group();
    content.position.set(-restingPos.x, -restingPos.y, -restingPos.z);

    const jointContainer = new THREE.Group();
    content.add(jointContainer);

    pivot.add(content);
    root.add(pivot);

    pcbAssembly = {
      pivot,
      content,
      jointContainer,
      restingPos,
      openedPos,
      flipAxis: opts.flipAxis ?? 'z',
      flipSign: opts.flipSign ?? 1,
      boardTopY: opts.boardTopY,
      boardBottomY: opts.boardBottomY,
      hasThtParts: opts.hasThtParts,
      coverPartId: opts.coverPartId,
      mountedPartIds: new Set(opts.mountedPartIds),
    };
    return pcbAssembly;
  };

  const attachPcbUnderside = (
    targetGroup: THREE.Group,
    center: [number, number, number],
    width: number,
    depth: number,
    bottomY: number,
    variant: 'dark' | 'green' | 'amber' | 'matte_black',
    label: string,
    pins?: Array<{ x: number; z: number; polarity?: '-' | '+' | ''; addStub?: boolean }>,
  ) => {
    const [cx, , cz] = center;
    const markers = pins?.map((p) => ({
      u: THREE.MathUtils.clamp((p.x - (cx - width * 0.5)) / width, 0.04, 0.96),
      v: THREE.MathUtils.clamp((p.z - (cz - depth * 0.5)) / depth, 0.04, 0.96),
      polarity: p.polarity ?? '',
    }));

    const underTex = trackTex(createPcbUndersideTexture(variant, label, maxAnisotropy, markers));
    const underGeo = trackGeo(new THREE.PlaneGeometry(width - 0.04, depth - 0.04));
    underGeo.rotateX(Math.PI / 2);
    const underMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: underTex,
        roughnessMap: pcbRoughMap,
        roughness: 0.62,
        metalness: 0.24,
      }),
    );
    const underPlane = new THREE.Mesh(underGeo, underMat);
    underPlane.position.set(cx, bottomY - 0.0012, cz);
    targetGroup.add(underPlane);

    if (pins) {
      const annularGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.004, 12));
      const legStubGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 8));
      pins.forEach((p) => {
        const padRing = new THREE.Mesh(annularGeo, matCopper);
        padRing.position.set(p.x, bottomY - 0.0022, p.z);
        targetGroup.add(padRing);
        if (p.addStub) {
          const stub = new THREE.Mesh(legStubGeo, matChrome);
          stub.position.set(p.x, bottomY - 0.013, p.z);
          targetGroup.add(stub);
        }
      });
    }
  };

  // Realistic Phillips screw helper
  const screwGeoShaft = trackGeo(new THREE.CylinderGeometry(0.028, 0.026, 0.088, 10));
  const screwGeoHead = trackGeo(new THREE.CylinderGeometry(0.06, 0.052, 0.026, 12));
  const screwCrossGeo = trackGeo(new THREE.BoxGeometry(0.072, 0.008, 0.015));
  const createScrew = (x: number, y: number, z: number): THREE.Group => {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    const shaft = new THREE.Mesh(screwGeoShaft, matChrome.clone());
    trackMat(shaft.material as THREE.Material);
    shaft.position.y = -0.04;
    const head = new THREE.Mesh(screwGeoHead, matChrome.clone());
    trackMat(head.material as THREE.Material);
    const c1 = new THREE.Mesh(screwCrossGeo, matChipPackage);
    c1.position.y = 0.013;
    const c2 = new THREE.Mesh(screwCrossGeo, matChipPackage);
    c2.position.y = 0.013;
    c2.rotation.y = Math.PI / 2;
    sg.add(shaft, head, c1, c2);
    return sg;
  };

  // Realistic 5-lobe Pentalobe 0.8mm bottom security screw for iPhone
  const pentalobeHeadGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.04, 0.022, 12));
  const pentalobeStarGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 5));
  const createPentalobeScrew = (x: number, y: number, z: number): THREE.Group => {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    const shaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.018, 0.085, 8)),
      trackMat(matTitanium.clone()),
    );
    shaft.position.y = -0.04;
    const head = new THREE.Mesh(pentalobeHeadGeo, trackMat(matTitanium.clone()));
    const starRecess = new THREE.Mesh(pentalobeStarGeo, matChipPackage);
    starRecess.position.y = 0.01;
    sg.add(shaft, head, starRecess);
    return sg;
  };

  const createPerimeterGlueBead = (width: number, depth: number, yLevel: number) => {
    const hw = width * 0.5;
    const hd = depth * 0.5;
    const c = 0.14;
    const pts = [
      new THREE.Vector3(-hw + c, yLevel, -hd),
      new THREE.Vector3(0, yLevel, -hd),
      new THREE.Vector3(hw - c, yLevel, -hd),
      new THREE.Vector3(hw, yLevel, -hd + c),
      new THREE.Vector3(hw, yLevel, 0),
      new THREE.Vector3(hw, yLevel, hd - c),
      new THREE.Vector3(hw - c, yLevel, hd),
      new THREE.Vector3(0, yLevel, hd),
      new THREE.Vector3(-hw + c, yLevel, hd),
      new THREE.Vector3(-hw, yLevel, hd - c),
      new THREE.Vector3(-hw, yLevel, 0),
      new THREE.Vector3(-hw, yLevel, -hd + c),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.28);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 112, 0.016, 7, true));
    const totalIndices = tubeGeo.index ? tubeGeo.index.count : tubeGeo.attributes.position.count;
    tubeGeo.setDrawRange(0, 0);
    const beadMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.12,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0,
      }),
    );
    const beadMesh = new THREE.Mesh(tubeGeo, beadMat);
    beadMesh.visible = false;
    root.add(beadMesh);
    setGlueProgress = (progress01: number, opacity = 0.92) => {
      const clamped = THREE.MathUtils.clamp(progress01, 0, 1);
      if (clamped <= 0.005 || opacity <= 0.01) {
        beadMesh.visible = false;
        tubeGeo.setDrawRange(0, 0);
        beadMat.opacity = 0;
        return;
      }
      beadMesh.visible = true;
      const drawCount = Math.floor(totalIndices * clamped);
      tubeGeo.setDrawRange(0, Math.max(0, drawCount - (drawCount % 3)));
      beadMat.opacity = opacity;
    };
  };

  const attachTestPowerCable = (
    portWorldLocal: [number, number, number],
    axis: 'z+' | 'z-' | 'x-' | 'x+',
  ) => {
    const cableGroup = new THREE.Group();
    const plugBody = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.24, 0.09, 0.34, 0.04, 0.008, 6)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.25 })),
    );
    const usbTip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.15, 0.048, 0.14)),
      trackMat(matChrome.clone()),
    );
    usbTip.position.set(0, 0, -0.22);
    const meterScreen = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.016, 0.14)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x020617,
          emissive: 0x10b981,
          emissiveIntensity: 0.9,
          roughness: 0.2,
        }),
      ),
    );
    meterScreen.position.set(0, 0.048, 0.02);
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.17),
      new THREE.Vector3(0.02, -0.04, 0.68),
      new THREE.Vector3(0.16, -0.07, 1.45),
    ]);
    const cordMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(cordCurve, 18, 0.026, 8, false)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })),
    );
    cableGroup.add(plugBody, usbTip, meterScreen, cordMesh);
    if (axis === 'z-') {
      cableGroup.rotation.y = Math.PI;
    } else if (axis === 'x-') {
      cableGroup.rotation.y = -Math.PI / 2;
    } else if (axis === 'x+') {
      cableGroup.rotation.y = Math.PI / 2;
    }
    cableGroup.visible = false;
    root.add(cableGroup);

    setTestCableState = (connected: boolean, progress01: number) => {
      if (!connected && progress01 <= 0.01) {
        cableGroup.visible = false;
        return;
      }
      cableGroup.visible = true;
      const slideOffset = (1 - THREE.MathUtils.clamp(progress01, 0, 1)) * 0.62;
      const [px, py, pz] = portWorldLocal;
      if (axis === 'z+') cableGroup.position.set(px, py, pz + slideOffset);
      else if (axis === 'z-') cableGroup.position.set(px, py, pz - slideOffset);
      else if (axis === 'x-') cableGroup.position.set(px - slideOffset, py, pz);
      else cableGroup.position.set(px + slideOffset, py, pz);
    };
  };

  const buildBrokenTraceOverlay = (
    boardGroup: THREE.Group,
    padA: [number, number, number],
    padB: [number, number, number],
  ) => {
    const overlayGroup = new THREE.Group();
    const padGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.008, 12));
    const copperPadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        metalness: 0.9,
        roughness: 0.24,
      }),
    );

    const padMeshA = new THREE.Mesh(padGeo, copperPadMat);
    padMeshA.position.set(padA[0], padA[1], padA[2]);
    const padMeshB = new THREE.Mesh(padGeo, copperPadMat);
    padMeshB.position.set(padB[0], padB[1], padB[2]);
    overlayGroup.add(padMeshA, padMeshB);

    const maskMatA = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x065f46,
        roughness: 0.42,
        metalness: 0.12,
        transparent: true,
        opacity: 0.96,
      }),
    );
    const maskMatB = trackMat(maskMatA.clone());
    const maskGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.04, 0.006, 12));
    const maskMeshA = new THREE.Mesh(maskGeo, maskMatA);
    maskMeshA.position.set(padA[0], padA[1] + 0.0055, padA[2]);
    const maskMeshB = new THREE.Mesh(maskGeo, maskMatB);
    maskMeshB.position.set(padB[0], padB[1] + 0.0055, padB[2]);
    overlayGroup.add(maskMeshA, maskMeshB);

    // Dangling torn copper trace ribbon protruding off Pad A (stage 0)
    const excessCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(padA[0], padA[1] + 0.006, padA[2]),
      new THREE.Vector3(padA[0] - 0.036, padA[1] + 0.022, padA[2] - 0.026),
      new THREE.Vector3(padA[0] - 0.068, padA[1] + 0.048, padA[2] - 0.012),
      new THREE.Vector3(padA[0] - 0.092, padA[1] + 0.036, padA[2] + 0.018),
    ]);
    const excessTraceMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(excessCurve, 14, 0.007, 6, false)),
      copperPadMat,
    );
    overlayGroup.add(excessTraceMesh);

    // Pre-tinned solder domes on Pad A & Pad B (stage >= 3)
    const tinGeo = trackGeo(new THREE.SphereGeometry(0.024, 10, 8));
    const tinMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.6,
      }),
    );
    const tinMeshA = new THREE.Mesh(tinGeo, tinMat);
    tinMeshA.scale.set(1.15, 0.52, 1.15);
    tinMeshA.position.set(padA[0], padA[1] + 0.007, padA[2]);
    tinMeshA.visible = false;
    const tinMeshB = new THREE.Mesh(tinGeo, tinMat);
    tinMeshB.scale.set(1.15, 0.52, 1.15);
    tinMeshB.position.set(padB[0], padB[1] + 0.007, padB[2]);
    tinMeshB.visible = false;
    overlayGroup.add(tinMeshA, tinMeshB);

    // Three calibrated copper jumper wire arcs connecting Pad A -> Pad B (stage >= 4)
    const midX = (padA[0] + padB[0]) * 0.5;
    const midY = Math.max(padA[1], padB[1]) + 0.026;
    const midZ = (padA[2] + padB[2]) * 0.5;
    const jumperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(padA[0], padA[1] + 0.009, padA[2]),
      new THREE.Vector3((padA[0] + midX) * 0.5, midY - 0.004, (padA[2] + midZ) * 0.5),
      new THREE.Vector3(midX + 0.008, midY, midZ - 0.008),
      new THREE.Vector3((midX + padB[0]) * 0.5, midY - 0.004, (midZ + padB[2]) * 0.5),
      new THREE.Vector3(padB[0], padB[1] + 0.009, padB[2]),
    ]);
    const gaugeRadii: Record<JumperGaugeId, number> = {
      '0.01mm': 0.0034,
      '0.02mm': 0.0062,
      '0.10mm': 0.0115,
    };
    const jumperMeshes = {} as Record<JumperGaugeId, THREE.Mesh>;
    const jumperWireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        metalness: 0.92,
        roughness: 0.2,
      }),
    );
    (Object.keys(gaugeRadii) as JumperGaugeId[]).forEach((g) => {
      const wireMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(jumperCurve, 18, gaugeRadii[g], 6, false)),
        jumperWireMat,
      );
      wireMesh.visible = false;
      jumperMeshes[g] = wireMesh;
      overlayGroup.add(wireMesh);
    });

    // Glossy translucent green UV solder-mask epoxy encapsulation (stage >= 5 or sweeping)
    const dx = padB[0] - padA[0];
    const dz = padB[2] - padA[2];
    const span = Math.hypot(dx, dz) + 0.075;
    const epoxyMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.16,
        roughness: 0.12,
        metalness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    const epoxyDome = new THREE.Mesh(
      trackGeo(createPillBarGeo(0.068, 0.026, span, 4)),
      epoxyMat,
    );
    epoxyDome.position.set(midX, Math.max(padA[1], padB[1]) + 0.014, midZ);
    epoxyDome.rotation.y = Math.atan2(dx, dz);
    epoxyDome.visible = false;
    overlayGroup.add(epoxyDome);

    boardGroup.add(overlayGroup);

    setBrokenTraceState = ({
      stage,
      scrapeProgress = 0,
      gauge = '0.02mm',
      epoxyProgress = 0,
    }) => {
      excessTraceMesh.visible = stage === 0;

      const showMask = stage < 2;
      const scrapeFade = stage <= 1 ? THREE.MathUtils.clamp(1 - scrapeProgress, 0.05, 1) : 0;
      maskMeshA.visible = showMask;
      maskMeshB.visible = showMask;
      maskMatA.opacity = 0.96 * scrapeFade;
      maskMatB.opacity = 0.96 * scrapeFade;
      const maskScale = 0.35 + 0.65 * scrapeFade;
      maskMeshA.scale.set(maskScale, 1, maskScale);
      maskMeshB.scale.set(maskScale, 1, maskScale);

      tinMeshA.visible = stage >= 3;
      tinMeshB.visible = stage >= 3;

      const showJumper = stage >= 4;
      (Object.keys(jumperMeshes) as JumperGaugeId[]).forEach((g) => {
        jumperMeshes[g].visible = showJumper && g === gauge;
      });

      const ep = stage >= 5 ? 1 : THREE.MathUtils.clamp(epoxyProgress, 0, 1);
      if (stage >= 4 && ep > 0.01) {
        epoxyDome.visible = true;
        epoxyDome.scale.set(0.65 + 0.35 * ep, 0.4 + 0.6 * ep, Math.max(0.15, ep));
        epoxyMat.opacity = 0.25 + 0.48 * ep;
      } else {
        epoxyDome.visible = false;
      }
    };

    setBrokenTraceState({ stage: 0 });
  };

  if (deviceId === 'smartphone_android') {
    const modelId: PhoneModelId =
      resolvedPhoneId === 'galaxy_a54' || resolvedPhoneId === 'oppo_a57'
        ? resolvedPhoneId
        : 'redmi_note_11';
    const frameColorHex = phoneSpec?.frameHex ?? 0x3b5c85;

    // 1. Model-Specific Unibody Chassis Frame + Interior Heat Spreader + Camera Array
    const frameGroup = new THREE.Group();
    const frameMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: frameColorHex,
        map: brushedSilverTex,
        roughnessMap: brushedRoughMap,
        metalness: 0.82,
        roughness: 0.34,
        clearcoat: 0.28,
        anisotropy: isSoftwareGl ? 0 : 0.35,
      }),
    );
    const frameBase = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.76, 0.102, 3.3, 0.19, 0.015, curveSeg)),
      frameMat,
    );
    frameBase.position.y = 0.064;
    frameGroup.add(frameBase);

    // Front Display peeking underneath chassis rim (registered as sm_lcd interactive module)
    isBackDisplayPhone = true;
    const isLcdFault = phoneFault === 'lcd_broken';
    const amoledFrontTex = trackTex(createPhoneScreenTexture(modelId, maxAnisotropy, isLcdFault));
    const amoledCleanTex = isLcdFault
      ? trackTex(createPhoneScreenTexture(modelId, maxAnisotropy, false))
      : amoledFrontTex;
    const amoledPoweredTex = trackTex(createPhonePoweredScreenTexture(modelId, maxAnisotropy));
    const lcdMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: amoledFrontTex,
        roughness: isLcdFault ? 0.24 : 0.08,
        clearcoat: 1.0,
      }),
    );
    const lcdScreenGeo = trackGeo(new THREE.PlaneGeometry(1.58, 3.12));
    lcdScreenGeo.rotateX(Math.PI / 2);
    lcdScreenGeo.rotateY(Math.PI);
    const lcdPlaneMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: amoledFrontTex,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: isLcdFault ? 0.24 : 0.08,
        metalness: 0.05,
      }),
    );
    poweredDisplayMaterials.push(lcdPlaneMat);
    const lcdGroup = new THREE.Group();
    const amoledUnder = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.66, 0.012, 3.18, 0.16, 0.002, curveSeg)),
      lcdMat,
    );
    amoledUnder.position.y = 0.007;
    const lcdScreenFace = new THREE.Mesh(lcdScreenGeo, lcdPlaneMat);
    lcdScreenFace.position.y = -0.001;
    // Internal display FPC ribbon curling up onto chassis rim so player can inspect/clean/solder it
    const lcdFlex = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.014, 0.34)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.36, metalness: 0.3 })),
    );
    lcdFlex.position.set(-0.68, 0.142, 0.55);
    const lcdB2bPlug = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, 0.02, 0.16)),
      trackMat(matGold.clone()),
    );
    lcdB2bPlug.position.set(-0.68, 0.152, 0.55);
    const lcdEdgeStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.09, 2.75)),
      trackMat(new THREE.MeshStandardMaterial({ color: isLcdFault ? 0x334155 : 0x0f172a, roughness: 0.4 })),
    );
    lcdEdgeStrip.position.set(-0.84, 0.06, 0);
    lcdGroup.add(amoledUnder, lcdScreenFace, lcdFlex, lcdB2bPlug, lcdEdgeStrip);
    registerPart('sm_lcd', lcdGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        lcdMat.map = amoledCleanTex;
        lcdMat.roughness = 0.08;
        lcdMat.needsUpdate = true;
        lcdPlaneMat.map = amoledCleanTex;
        lcdPlaneMat.roughness = 0.08;
        lcdPlaneMat.needsUpdate = true;
      } else if (stage === 'powered') {
        lcdPlaneMat.map = amoledPoweredTex;
        lcdPlaneMat.emissiveMap = amoledPoweredTex;
        lcdPlaneMat.emissive.setHex(0xffffff);
        lcdPlaneMat.emissiveIntensity = 1.25;
        lcdPlaneMat.needsUpdate = true;
      }
    });

    // Subtle plastic antenna split bands on frame sides
    for (const az of [-1.25, 1.25]) {
      for (const ax of [-0.88, 0.88]) {
        const antBand = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.022, 0.08, 0.045)),
          trackMat(matDarkPlastic.clone()),
        );
        antBand.position.set(ax, 0.058, az);
        frameGroup.add(antBand);
      }
    }

    // Top IR Blaster & Stereo Speaker Port on Redmi Note 11
    if (modelId === 'redmi_note_11') {
      const irDot = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12)),
        trackMat(matChipPackage.clone()),
      );
      irDot.rotation.x = Math.PI / 2;
      irDot.position.set(-0.32, 0.06, -1.65);
      frameGroup.add(irDot);
    }

    // Internal Thermal Cooling: Vapor Chamber (Galaxy A54) vs Graphite & Copper Foil
    const vaporChamber = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.92, 0.01, 1.98)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: modelId === 'galaxy_a54' ? 0x7c4727 : 0x161b24,
          roughness: modelId === 'galaxy_a54' ? 0.34 : 0.45,
          metalness: modelId === 'galaxy_a54' ? 0.85 : 0.4,
        }),
      ),
    );
    vaporChamber.position.set(-0.34, 0.116, 0.08);
    const copperHeatStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.012, 1.55)),
      trackMat(matCopper.clone()),
    );
    copperHeatStrip.position.set(0.08, 0.123, -0.05);
    frameGroup.add(vaporChamber, copperHeatStrip);

    // Side Volume button + interactive Power Button & Tactile Flex (sm_power_btn)
    const volBtn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.038, 0.038, 0.3)),
      trackMat(matDarkMetal.clone()),
    );
    volBtn.position.set(0.89, 0.06, -0.64);
    frameGroup.add(volBtn);

    const pwrBtnGroup = new THREE.Group();
    const isPwrFault = phoneFault === 'power_button';
    const pwrOuterBtnMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isPwrFault ? 0x64748b : 0x475569,
        roughness: isPwrFault ? 0.72 : 0.35,
        metalness: 0.78,
      }),
    );
    const pwrOuterBtn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.044, 0.042, 0.2)),
      pwrOuterBtnMat,
    );
    pwrOuterBtn.position.set(0.89, 0.064, -0.32);
    const pwrTactileFlex = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.022, 0.24)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.36, metalness: 0.3 })),
    );
    pwrTactileFlex.position.set(0.85, 0.144, -0.32);
    const pwrDomeSwitch = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 12)),
      trackMat(matChrome.clone()),
    );
    pwrDomeSwitch.position.set(0.85, 0.16, -0.32);
    const pwrOxide = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.075, 0.016, 0.15)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x65a30d,
          roughness: 0.9,
          transparent: true,
          opacity: 0.9,
        }),
      ),
    );
    pwrOxide.position.set(0.85, 0.165, -0.32);
    pwrOxide.visible = isPwrFault;
    pwrBtnGroup.add(pwrOuterBtn, pwrTactileFlex, pwrDomeSwitch, pwrOxide);
    registerPart('sm_power_btn', pwrBtnGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        pwrOxide.visible = false;
        pwrOuterBtnMat.roughness = 0.32;
      }
    });
    onPowerButtonPress = () => {
      pwrOuterBtn.position.x = 0.865;
      window.setTimeout(() => {
        pwrOuterBtn.position.x = 0.89;
      }, 170);
    };
    const simTray = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.028, 0.036, 0.34)),
      trackMat(matDarkMetal.clone()),
    );
    simTray.position.set(-0.89, 0.06, 0.56);
    frameGroup.add(simTray);

    // Model-Specific Optical Sapphire Camera Layout
    const lensGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x060b16,
        metalness: 0.18,
        roughness: 0.03,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        iridescence: isSoftwareGl ? 0 : 0.65,
        iridescenceIOR: 1.45,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.24,
      }),
    );

    if (modelId === 'redmi_note_11') {
      // Redmi Note 11: Iconic two-tier silver/black vertical Quad 50MP Camera Island
      const camIsland = new THREE.Mesh(
        trackGeo(createRoundedSlabGeo(0.46, 0.048, 0.98, 0.09, 0.008, curveSeg)),
        trackMat(matDarkMetal.clone()),
      );
      camIsland.position.set(-0.52, 0.125, -1.04);
      const silverTopDeck = new THREE.Mesh(
        trackGeo(createRoundedSlabGeo(0.42, 0.016, 0.36, 0.07, 0.004, curveSeg)),
        trackMat(matAluminum.clone()),
      );
      silverTopDeck.position.set(-0.52, 0.152, -1.32);
      frameGroup.add(camIsland, silverTopDeck);

      // Large 50MP main lens on silver top + 3 smaller sub-lenses below
      const lenses: Array<[number, number, number]> = [
        [-0.52, -1.32, 0.122],
        [-0.6, -0.96, 0.068],
        [-0.43, -0.96, 0.068],
        [-0.6, -0.74, 0.068],
      ];
      for (const [cx, cz, rad] of lenses) {
        const housing = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(rad, rad * 1.04, 0.04, 18)),
          trackMat(matChipPackage.clone()),
        );
        housing.position.set(cx, 0.154, cz);
        const glass = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(rad * 0.68, rad * 0.68, 0.044, 18)),
          lensGlassMat,
        );
        glass.position.set(cx, 0.158, cz);
        frameGroup.add(housing, glass);
      }
      const ledFlash = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 14)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.25 })),
      );
      ledFlash.position.set(-0.43, 0.154, -0.74);
      frameGroup.add(ledFlash);
    } else if (modelId === 'galaxy_a54') {
      // Samsung Galaxy A54 5G: 3 Floating Vertical Chrome Rings (no camera island!)
      for (const [cx, cz, rad] of [
        [-0.56, -1.36, 0.105],
        [-0.56, -1.08, 0.105],
        [-0.56, -0.8, 0.095],
      ]) {
        const chromeRing = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(rad, rad * 1.04, 0.052, 20)),
          trackMat(matChrome.clone()),
        );
        chromeRing.position.set(cx, 0.145, cz);
        const glass = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(rad * 0.72, rad * 0.72, 0.056, 20)),
          lensGlassMat,
        );
        glass.position.set(cx, 0.147, cz);
        frameGroup.add(chromeRing, glass);
      }
      const ledFlash = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.024, 14)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.25 })),
      );
      ledFlash.position.set(-0.32, 0.142, -1.22);
      frameGroup.add(ledFlash);
    } else {
      // OPPO A57: Flat Rectangular Island with 2 Large Stacked Halo Camera Rings
      const camBump = new THREE.Mesh(
        trackGeo(createRoundedSlabGeo(0.52, 0.044, 0.84, 0.1, 0.008, curveSeg)),
        trackMat(matDarkMetal.clone()),
      );
      camBump.position.set(-0.52, 0.125, -1.12);
      frameGroup.add(camBump);
      for (const [cx, cz, rad] of [
        [-0.56, -1.32, 0.125],
        [-0.56, -0.96, 0.125],
      ]) {
        const ring = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(rad, rad * 1.03, 0.042, 20)),
          trackMat(matGold.clone()),
        );
        ring.position.set(cx, 0.15, cz);
        const glass = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(rad * 0.72, rad * 0.72, 0.046, 20)),
          lensGlassMat,
        );
        glass.position.set(cx, 0.153, cz);
        frameGroup.add(ring, glass);
      }
      const ledFlash = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 14)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.25 })),
      );
      ledFlash.position.set(-0.34, 0.15, -1.14);
      frameGroup.add(ledFlash);
    }

    // Dual Coaxial RF Antenna Cables (Blue & Black) routed neatly along right channel
    for (const [col, xOff] of [
      [0x1d4ed8, 0.0],
      [0x0f172a, 0.025],
    ]) {
      const coaxCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.69 + xOff, 0.13, -0.35),
        new THREE.Vector3(0.75 + xOff, 0.125, 0.35),
        new THREE.Vector3(0.71 + xOff, 0.125, 0.95),
        new THREE.Vector3(0.5 + xOff, 0.135, 1.24),
      ]);
      const coaxCable = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(coaxCurve, 18, 0.011, 6, false)),
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })),
      );
      frameGroup.add(coaxCable);
    }
    root.add(frameGroup);

    // 2. Android Main Logic Board (Model-Specific Chipsets & PCB Mask)
    const pcbGroup = new THREE.Group();
    const pcbChips =
      modelId === 'galaxy_a54'
        ? ['EXYNOS1380', 'UFS3.1', 'S2MPU14', 'SUB_PMIC', 'VPH_PWR', 'NFC_IC', 'TP_VBAT', 'TP_VBUS']
        : modelId === 'oppo_a57'
          ? ['HELIO-G35', 'EMMC5.1', 'MT6357', 'CHG_IC', 'VSYS', 'AUDIO_PA', 'TP_VBAT', 'TP_VBUS']
          : ['SD680-4G', 'UFS2.2', 'PM6225', 'PMI632', 'L1_VPH', 'IR_DRV', 'TP_VBAT', 'TP_VBUS'];
    const smPcbTex = trackTex(
      createPcbTexture(
        phoneSpec?.pcbVariant ?? 'dark',
        `${phoneSpec?.name?.toUpperCase() ?? 'ANDROID'} MB`,
        maxAnisotropy,
        pcbChips,
      ),
    );
    const pcb = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.76, 0.03, 1.56, 0.04, 0.004, 4)),
      makePcbMat(smPcbTex),
    );
    pcb.position.set(0.36, 0.128, -0.58);
    pcbGroup.add(pcb);

    const socShield = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.45, 0.044, 0.56, 0.007)),
      trackMat(matAluminum.clone()),
    );
    socShield.position.set(0.36, 0.158, -0.45);
    const copperThermalFoil = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.32, 0.008, 0.38, 0.025, 0.001, 3)),
      trackMat(matCopper.clone()),
    );
    copperThermalFoil.position.set(0.36, 0.183, -0.45);
    pcbGroup.add(socShield, copperThermalFoil);

    const nandShield = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.34, 0.036, 0.3, 0.006)),
      trackMat(matDarkMetal.clone()),
    );
    nandShield.position.set(0.36, 0.152, 0.02);
    pcbGroup.add(nandShield);

    const isBrokenTraceSm = phoneFault === 'broken_trace';
    const pmicChip = new THREE.Mesh(
      trackGeo(
        createChamferedBlockGeo(
          isBrokenTraceSm ? 0.16 : 0.22,
          0.026,
          isBrokenTraceSm ? 0.16 : 0.22,
          0.005,
        ),
      ),
      trackMat(matChipPackage.clone()),
    );
    pmicChip.position.set(isBrokenTraceSm ? 0.42 : 0.36, 0.152, isBrokenTraceSm ? -0.94 : -0.92);
    pcbGroup.add(pmicChip);

    const smInductors: Array<[number, number]> = isBrokenTraceSm
      ? [
          [0.1, -0.84],
          [0.14, -1.04],
          [0.54, -0.92],
        ]
      : [
          [0.2, -0.84],
          [0.2, -1.0],
          [0.54, -0.92],
        ];
    for (const [lx, lz] of smInductors) {
      const inductor = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.09, 0.03, 0.09, 0.006)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.48, metalness: 0.4 })),
      );
      inductor.position.set(lx, 0.152, lz);
      pcbGroup.add(inductor);
    }

    const b2bSocket = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.11, 0.022, 0.16, 0.004)),
      trackMat(matGold.clone()),
    );
    b2bSocket.position.set(0.18, 0.15, -0.68);
    pcbGroup.add(b2bSocket);

    const powerLed = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.032, 12, 12)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0,
          roughness: 0.25,
        }),
      ),
    );
    powerLed.position.set(0.12, 0.158, -1.2);
    powerLedMaterials.push(powerLed.material as THREE.MeshStandardMaterial);
    pcbGroup.add(powerLed);

    const pmicScorch = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.01, 14)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1c1917,
          emissive: 0x7c2d12,
          emissiveIntensity: phoneFault === 'mainboard_short' ? 0.35 : 0,
          roughness: 0.95,
          transparent: true,
          opacity: 0.88,
        }),
      ),
    );
    pmicScorch.position.set(0.22, 0.168, -0.94);
    pmicScorch.visible = phoneFault === 'mainboard_short';
    pcbGroup.add(pmicScorch);

    if (isBrokenTraceSm) {
      buildBrokenTraceOverlay(pcbGroup, [0.17, 0.147, -0.94], [0.26, 0.147, -0.84]);
    }

    attachPcbUnderside(pcbGroup, [0.36, 0.128, -0.58], 0.76, 1.56, 0.113, phoneSpec?.pcbVariant ?? 'dark', 'ANDROID MAINBOARD');
    registerPart('sm_mainboard', pcbGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        pmicScorch.visible = false;
      }
    });
    setupPcbAssembly({
      restingPos: [0.36, 0.128, -0.58],
      openedPos: [0.36, 0.62, -0.58],
      flipAxis: 'z',
      flipSign: 1,
      boardTopY: 0.143,
      boardBottomY: 0.113,
      hasThtParts: false,
      coverPartId: 'sm_backcover',
      mountedPartIds: ['sm_mainboard'],
    });

    // 3. Model-Specific Li-Po Pouch Battery (BN5D / EB-BA546 / BLP923)
    const batGroup = new THREE.Group();
    const batLabel = trackTex(createBatteryTexture('android', maxAnisotropy, modelId));
    const batMat = trackMat(
      new THREE.MeshStandardMaterial({ map: batLabel, roughness: 0.48, metalness: 0.18 }),
    );
    const batBody = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.86, 0.088, 1.82, 0.06, 0.01, curveSeg)),
      batMat,
    );
    const isSwollenSm = phoneFault === 'swollen_battery';
    batBody.scale.set(1, isSwollenSm ? 1.95 : 1, 1);
    batBody.position.set(-0.34, isSwollenSm ? 0.196 : 0.154, 0.12);
    batGroup.add(batBody);

    const pullTab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.008, 0.15)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 })),
    );
    pullTab.position.set(-0.34, 0.125, 1.07);
    batGroup.add(pullTab);

    const kaptonStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.88, 0.016, 0.17)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.24,
          metalness: 0.12,
          transparent: true,
          opacity: 0.88,
        }),
      ),
    );
    kaptonStrip.position.set(-0.34, 0.201, -0.7);
    batGroup.add(kaptonStrip);

    const fpcFlex = new THREE.Group();
    fpcFlex.position.set(0.08, 0.172, -0.68);
    const flexRibbon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.01, 0.11)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.38, metalness: 0.3 })),
    );
    const flexPlug = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.018, 0.14)),
      trackMat(matGold.clone()),
    );
    flexPlug.position.set(0.11, -0.006, 0);
    // Crisp B- (silver, +Z) and B+ (copper/gold, -Z) solder/probe tabs
    const smBattNegPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.012, 0.036)),
      trackMat(matChrome.clone()),
    );
    smBattNegPad.position.set(0.08, 0.007, 0.04);
    const smBattPosPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.012, 0.036)),
      trackMat(matCopper.clone()),
    );
    smBattPosPad.position.set(0.08, 0.007, -0.04);
    fpcFlex.add(flexRibbon, flexPlug, smBattNegPad, smBattPosPad);
    batGroup.add(fpcFlex);

    registerPart('sm_battery', batGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        fpcFlex.position.y = 0.245;
        fpcFlex.rotation.z = 0.22;
      } else if (stage === 'repaired') {
        fpcFlex.position.y = 0.172;
        fpcFlex.rotation.z = 0;
        batBody.scale.set(1, 1, 1);
        batBody.position.y = 0.154;
        batMat.color.setHex(0xffffff);
        kaptonStrip.material.color.setHex(0xf59e0b);
      }
    });

    // 4. USB-C Daughterboard + Speaker Chamber + 3.5mm Jack (Redmi Note 11 / OPPO A57) + Corrosion
    const usbGroup = new THREE.Group();
    const usbPcbTex = trackTex(
      createPcbTexture('green', `${phoneSpec?.name?.toUpperCase() ?? 'USB-C'} SUB`, maxAnisotropy, [
        'USB_C1',
        'VBUS_5V',
        'ESD_D1',
        'MEMS_MIC',
        'SPK_CON',
        'RF_ANT',
      ]),
    );
    const usbBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.18, 0.032, 0.42)),
      makePcbMat(usbPcbTex),
    );
    usbBoard.position.set(0.02, 0.13, 1.32);
    usbGroup.add(usbBoard);

    const usbPortShell = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.068, 0.22)),
      trackMat(matChrome.clone()),
    );
    usbPortShell.position.set(0, 0.15, 1.52);
    usbGroup.add(usbPortShell);

    const usbTongue = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.018, 0.14)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })),
    );
    usbTongue.position.set(0, 0.15, 1.59);
    usbGroup.add(usbTongue);

    // Explicit GND (-) and VBUS (+) solder pads on USB-C sub-board
    const smUsbGndPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.01, 0.05)),
      trackMat(matChrome.clone()),
    );
    smUsbGndPad.position.set(-0.075, 0.149, 1.44);
    const smUsbVbusPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.01, 0.05)),
      trackMat(matGold.clone()),
    );
    smUsbVbusPad.position.set(0.075, 0.149, 1.44);
    usbGroup.add(smUsbGndPad, smUsbVbusPad);

    if (modelId === 'oppo_a57') {
      const jackBlock = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.22, 0.075, 0.3)),
        trackMat(matDarkPlastic.clone()),
      );
      jackBlock.position.set(0.38, 0.154, 1.44);
      usbGroup.add(jackBlock);
    }

    const speakerBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.44, 0.064, 0.34)),
      trackMat(matDarkPlastic.clone()),
    );
    speakerBox.position.set(-0.46, 0.154, 1.32);
    const speakerMagnet = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 14)),
      trackMat(matChrome.clone()),
    );
    speakerMagnet.position.set(-0.46, 0.188, 1.32);
    usbGroup.add(speakerBox, speakerMagnet);

    const corrosionSpot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.022, 0.18)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x84cc16,
          roughness: 0.92,
          metalness: 0.05,
          transparent: true,
          opacity: 0.92,
        }),
      ),
    );
    corrosionSpot.position.set(0, 0.172, 1.36);
    usbGroup.add(corrosionSpot);

    registerPart('sm_usbc_board', usbGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        corrosionSpot.visible = false;
      }
    });

    // 5. 6 Midframe Screws
    const screwGroup = new THREE.Group();
    const screwCoords: Array<[number, number, number]> = [
      [-0.72, 0.215, -1.42],
      [0.72, 0.215, -1.42],
      [-0.72, 0.215, 0.0],
      [0.72, 0.215, 0.0],
      [-0.72, 0.215, 1.42],
      [0.72, 0.215, 1.42],
    ];
    const screws = screwCoords.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      screwGroup.add(s);
      return s;
    });
    registerPart('sm_screws', screwGroup, [-1.95, 0, -1.1], screws);

    // 6. Model-Specific Back Panel Texture + Finish + Camera Bezel Rings
    const coverGroup = new THREE.Group();
    const backCoverTex = trackTex(createPhoneBackCoverTexture(modelId, maxAnisotropy));
    const isMatteAg = modelId === 'redmi_note_11' || modelId === 'oppo_a57';
    const backGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: backCoverTex,
        metalness: isMatteAg ? 0.18 : 0.1,
        roughness: isMatteAg ? 0.28 : 0.07,
        clearcoat: isMatteAg ? 0.45 : 1.0,
        clearcoatRoughness: isMatteAg ? 0.18 : 0.03,
        transparent: true,
        opacity: 0.94,
      }),
    );
    const backGlass = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.7, 0.04, 3.22, 0.17, 0.008, curveSeg)),
      backGlassMat,
    );
    backGlass.position.y = isSwollenSm ? 0.278 : 0.235;
    if (isSwollenSm) {
      backGlass.rotation.z = 0.045;
    }
    coverGroup.add(backGlass);

    if (modelId === 'galaxy_a54') {
      const nfcCoil = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.4, 0.022, 8, seg + 6)),
        trackMat(matCopper.clone()),
      );
      nfcCoil.rotation.x = Math.PI / 2;
      nfcCoil.position.set(0, 0.216, 0.1);
      coverGroup.add(nfcCoil);

      for (const [cx, cz, rad] of [
        [-0.56, -1.36, 0.107],
        [-0.56, -1.08, 0.107],
        [-0.56, -0.8, 0.097],
      ]) {
        const ring = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(rad, 0.018, 8, 18)),
          trackMat(matChrome.clone()),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(cx, 0.26, cz);
        coverGroup.add(ring);
      }
    } else if (modelId === 'oppo_a57') {
      for (const [cx, cz, rad] of [
        [-0.56, -1.32, 0.127],
        [-0.56, -0.96, 0.127],
      ]) {
        const ring = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(rad, 0.018, 8, 18)),
          trackMat(matGold.clone()),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(cx, 0.26, cz);
        coverGroup.add(ring);
      }
    } else {
      // Redmi Note 11 silver surround ring on 50MP main lens
      const mainRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.124, 0.018, 8, 20)),
        trackMat(matChrome.clone()),
      );
      mainRing.rotation.x = Math.PI / 2;
      mainRing.position.set(-0.52, 0.26, -1.32);
      coverGroup.add(mainRing);
    }
    registerPart('sm_backcover', coverGroup, [2.35, -0.18, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        backGlass.position.y = 0.235;
        backGlass.rotation.z = 0;
      }
    });
    createPerimeterGlueBead(1.66, 3.18, 0.214);
    attachTestPowerCable([0, 0.145, 1.72], 'z+');
  } else if (deviceId === 'smartphone_4g') {
    const modelId: PhoneModelId = 'realme_c15';
    // 1. Realme C15 Matte Polycarbonate Chassis + Mini-Drop LCD + 3.5mm Audio Jack + 2x2 Matrix Camera
    const frameGroup = new THREE.Group();
    const slatePlasticMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: phoneSpec?.frameHex ?? 0x1e293b,
        metalness: 0.14,
        roughness: 0.62,
      }),
    );
    const frameBase = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.76, 0.118, 3.36, 0.18, 0.014, curveSeg)),
      slatePlasticMat,
    );
    frameBase.position.y = 0.073;
    frameGroup.add(frameBase);

    // Front IPS LCD Display (registered as s4g_lcd interactive module)
    isBackDisplayPhone = true;
    const is4gLcdFault = phoneFault === 'lcd_broken';
    const lcdFrontTex = trackTex(createPhoneScreenTexture(modelId, maxAnisotropy, is4gLcdFault));
    const lcdCleanTex = is4gLcdFault
      ? trackTex(createPhoneScreenTexture(modelId, maxAnisotropy, false))
      : lcdFrontTex;
    const lcd4gPoweredTex = trackTex(createPhonePoweredScreenTexture(modelId, maxAnisotropy));
    const lcd4gMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: lcdFrontTex,
        roughness: is4gLcdFault ? 0.26 : 0.1,
        clearcoat: 0.9,
      }),
    );
    const lcd4gScreenGeo = trackGeo(new THREE.PlaneGeometry(1.58, 3.12));
    lcd4gScreenGeo.rotateX(Math.PI / 2);
    lcd4gScreenGeo.rotateY(Math.PI);
    const lcd4gPlaneMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: lcdFrontTex,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: is4gLcdFault ? 0.26 : 0.1,
        metalness: 0.05,
      }),
    );
    poweredDisplayMaterials.push(lcd4gPlaneMat);
    const lcd4gGroup = new THREE.Group();
    const lcdUnder = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.66, 0.012, 3.22, 0.14, 0.002, curveSeg)),
      lcd4gMat,
    );
    lcdUnder.position.y = 0.008;
    const lcd4gScreenFace = new THREE.Mesh(lcd4gScreenGeo, lcd4gPlaneMat);
    lcd4gScreenFace.position.y = -0.001;
    const lcd4gFlex = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.014, 0.34)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.36, metalness: 0.3 })),
    );
    lcd4gFlex.position.set(-0.68, 0.156, 0.55);
    const lcd4gB2b = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, 0.02, 0.16)),
      trackMat(matGold.clone()),
    );
    lcd4gB2b.position.set(-0.68, 0.166, 0.55);
    const lcd4gEdge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.095, 2.75)),
      trackMat(new THREE.MeshStandardMaterial({ color: is4gLcdFault ? 0x334155 : 0x0f172a, roughness: 0.45 })),
    );
    lcd4gEdge.position.set(-0.84, 0.068, 0);
    lcd4gGroup.add(lcdUnder, lcd4gScreenFace, lcd4gFlex, lcd4gB2b, lcd4gEdge);
    registerPart('s4g_lcd', lcd4gGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        lcd4gMat.map = lcdCleanTex;
        lcd4gMat.roughness = 0.1;
        lcd4gMat.needsUpdate = true;
        lcd4gPlaneMat.map = lcdCleanTex;
        lcd4gPlaneMat.roughness = 0.1;
        lcd4gPlaneMat.needsUpdate = true;
      } else if (stage === 'powered') {
        lcd4gPlaneMat.map = lcd4gPoweredTex;
        lcd4gPlaneMat.emissiveMap = lcd4gPoweredTex;
        lcd4gPlaneMat.emissive.setHex(0xffffff);
        lcd4gPlaneMat.emissiveIntensity = 1.25;
        lcd4gPlaneMat.needsUpdate = true;
      }
    });

    // Copper heat-spreader tape inside midframe battery bay
    const copperSpread = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.92, 0.01, 1.88)),
      trackMat(matCopper.clone()),
    );
    copperSpread.position.set(-0.32, 0.132, 0.1);
    frameGroup.add(copperSpread);

    // Side Volume button + interactive Power Button Flex (s4g_power_btn)
    const volBtn4g = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 0.04, 0.34)),
      trackMat(matDarkPlastic.clone()),
    );
    volBtn4g.position.set(0.89, 0.068, -0.66);
    frameGroup.add(volBtn4g);

    const pwr4gGroup = new THREE.Group();
    const is4gPwrFault = phoneFault === 'power_button';
    const pwr4gOuter = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.044, 0.042, 0.2)),
      trackMat(matDarkPlastic.clone()),
    );
    pwr4gOuter.position.set(0.89, 0.07, -0.32);
    const pwr4gFlex = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.022, 0.24)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.36, metalness: 0.3 })),
    );
    pwr4gFlex.position.set(0.85, 0.156, -0.32);
    const pwr4gDome = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 12)),
      trackMat(matChrome.clone()),
    );
    pwr4gDome.position.set(0.85, 0.172, -0.32);
    const pwr4gOxide = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.075, 0.016, 0.15)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x65a30d,
          roughness: 0.9,
          transparent: true,
          opacity: 0.9,
        }),
      ),
    );
    pwr4gOxide.position.set(0.85, 0.178, -0.32);
    pwr4gOxide.visible = is4gPwrFault;
    pwr4gGroup.add(pwr4gOuter, pwr4gFlex, pwr4gDome, pwr4gOxide);
    registerPart('s4g_power_btn', pwr4gGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        pwr4gOxide.visible = false;
      }
    });
    onPowerButtonPress = () => {
      pwr4gOuter.position.x = 0.865;
      window.setTimeout(() => {
        pwr4gOuter.position.x = 0.89;
      }, 170);
    };
    const hybridSimTray = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.03, 0.038, 0.46)),
      trackMat(matDarkMetal.clone()),
    );
    hybridSimTray.position.set(-0.89, 0.068, 0.52);
    frameGroup.add(hybridSimTray);

    // Realme C15 Square 2x2 Matrix Quad-Camera Island + LED Flash
    const camBump = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.58, 0.044, 0.6, 0.1, 0.008, curveSeg)),
      trackMat(matChipPackage.clone()),
    );
    camBump.position.set(-0.5, 0.142, -1.16);
    frameGroup.add(camBump);

    const lensGlassMat4g = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x060b16,
        metalness: 0.16,
        roughness: 0.04,
        clearcoat: 1.0,
        iridescence: isSoftwareGl ? 0 : 0.55,
        emissive: 0x0284c7,
        emissiveIntensity: 0.18,
      }),
    );
    for (const [cx, cz, rad] of [
      [-0.62, -1.29, 0.088],
      [-0.38, -1.29, 0.082],
      [-0.62, -1.03, 0.082],
      [-0.38, -1.03, 0.082],
    ]) {
      const housing = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rad, rad * 1.04, 0.038, 16)),
        trackMat(matDarkMetal.clone()),
      );
      housing.position.set(cx, 0.164, cz);
      const glass = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rad * 0.66, rad * 0.66, 0.042, 16)),
        lensGlassMat4g,
      );
      glass.position.set(cx, 0.167, cz);
      frameGroup.add(housing, glass);
    }
    const ledFlash4g = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.024, 14)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.25 })),
    );
    ledFlash4g.position.set(-0.5, 0.164, -1.16);
    frameGroup.add(ledFlash4g);

    // White 4G LTE Coaxial RF Cable routed from mainboard down to bottom sub-board
    const coax4gCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.68, 0.145, -0.32),
      new THREE.Vector3(0.75, 0.14, 0.35),
      new THREE.Vector3(0.72, 0.14, 0.98),
      new THREE.Vector3(0.52, 0.145, 1.24),
    ]);
    const coax4gCable = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(coax4gCurve, 18, 0.012, 6, false)),
      trackMat(matCeramicWhite.clone()),
    );
    frameGroup.add(coax4gCable);
    root.add(frameGroup);

    // 2. Classic Green Helio G35 4G LTE Logic Board
    const pcbGroup = new THREE.Group();
    const pcb4gTex = trackTex(
      createPcbTexture('green', 'REALME C15 · RMX2180', maxAnisotropy, [
        'HELIO-G35',
        'eMMC5.1',
        'RF_PA_4G',
        'MT6357',
        'VSYS',
        'ANT_4G',
        'TP_VBAT',
        'TP_VBUS',
      ]),
    );
    const pcb4g = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.76, 0.03, 1.54, 0.04, 0.004, 4)),
      makePcbMat(pcb4gTex),
    );
    pcb4g.position.set(0.34, 0.144, -0.58);
    pcbGroup.add(pcb4g);

    const socShield4g = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.42, 0.042, 0.52, 0.007)),
      trackMat(matAluminum.clone()),
    );
    socShield4g.position.set(0.34, 0.172, -0.46);
    const rfPaShield = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.32, 0.036, 0.32, 0.006)),
      trackMat(matDarkMetal.clone()),
    );
    rfPaShield.position.set(0.36, 0.168, 0.0);
    const isBrokenTrace4g = phoneFault === 'broken_trace';
    const pmic4g = new THREE.Mesh(
      trackGeo(
        createChamferedBlockGeo(
          isBrokenTrace4g ? 0.15 : 0.2,
          0.025,
          isBrokenTrace4g ? 0.15 : 0.2,
          0.005,
        ),
      ),
      trackMat(matChipPackage.clone()),
    );
    pmic4g.position.set(isBrokenTrace4g ? 0.42 : 0.34, 0.167, isBrokenTrace4g ? -0.94 : -0.92);
    const coaxPad = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.024, 12)),
      trackMat(matGold.clone()),
    );
    coaxPad.position.set(0.66, 0.167, -0.32);
    const b2bSocket4g = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.11, 0.022, 0.16, 0.004)),
      trackMat(matGold.clone()),
    );
    b2bSocket4g.position.set(0.14, 0.164, -0.68);

    const powerLed4g = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.032, 12, 12)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 0,
          roughness: 0.25,
        }),
      ),
    );
    powerLed4g.position.set(0.1, 0.17, -1.18);
    powerLedMaterials.push(powerLed4g.material as THREE.MeshStandardMaterial);
    const pmic4gScorch = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.13, 0.15, 0.01, 14)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1c1917,
          emissive: 0x7c2d12,
          emissiveIntensity: phoneFault === 'mainboard_short' ? 0.35 : 0,
          roughness: 0.95,
          transparent: true,
          opacity: 0.88,
        }),
      ),
    );
    pmic4gScorch.position.set(0.22, 0.18, -0.94);
    pmic4gScorch.visible = phoneFault === 'mainboard_short';
    pcbGroup.add(socShield4g, rfPaShield, pmic4g, coaxPad, b2bSocket4g, powerLed4g, pmic4gScorch);
    if (isBrokenTrace4g) {
      buildBrokenTraceOverlay(pcbGroup, [0.16, 0.163, -0.94], [0.26, 0.163, -0.84]);
    }
    attachPcbUnderside(pcbGroup, [0.34, 0.144, -0.58], 0.76, 1.54, 0.129, 'green', 'REALME C15 MAINBOARD');
    registerPart('s4g_mainboard', pcbGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        pmic4gScorch.visible = false;
      }
    });
    setupPcbAssembly({
      restingPos: [0.34, 0.144, -0.58],
      openedPos: [0.34, 0.62, -0.58],
      flipAxis: 'z',
      flipSign: 1,
      boardTopY: 0.159,
      boardBottomY: 0.129,
      hasThtParts: false,
      coverPartId: 's4g_backcover',
      mountedPartIds: ['s4g_mainboard'],
    });

    // 3. Thick 6000mAh BLP793 Mega Battery + Pull Tab + Articulated FPC
    const batGroup = new THREE.Group();
    const bat4gLabel = trackTex(createBatteryTexture('android_4g', maxAnisotropy, modelId));
    const bat4gMat = trackMat(
      new THREE.MeshStandardMaterial({ map: bat4gLabel, roughness: 0.48, metalness: 0.16 }),
    );
    const bat4gBody = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.88, 0.1, 1.82, 0.055, 0.01, curveSeg)),
      bat4gMat,
    );
    const isSwollen4g = phoneFault === 'swollen_battery';
    bat4gBody.scale.set(1, isSwollen4g ? 1.9 : 1, 1);
    bat4gBody.position.set(-0.32, isSwollen4g ? 0.215 : 0.174, 0.12);
    batGroup.add(bat4gBody);

    const pullTab4g = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.008, 0.14)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 })),
    );
    pullTab4g.position.set(-0.32, 0.14, 1.06);
    const kapton4g = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.89, 0.016, 0.16)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.24,
          transparent: true,
          opacity: 0.88,
        }),
      ),
    );
    kapton4g.position.set(-0.32, 0.226, -0.68);
    batGroup.add(pullTab4g, kapton4g);

    const fpc4g = new THREE.Group();
    fpc4g.position.set(0.06, 0.186, -0.68);
    const flexRibbon4g = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.01, 0.1)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.38, metalness: 0.3 })),
    );
    const flexPlug4g = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.018, 0.14)),
      trackMat(matGold.clone()),
    );
    flexPlug4g.position.set(0.09, -0.006, 0);
    const s4gNegPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.012, 0.036)),
      trackMat(matChrome.clone()),
    );
    s4gNegPad.position.set(0.07, 0.007, 0.04);
    const s4gPosPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.012, 0.036)),
      trackMat(matCopper.clone()),
    );
    s4gPosPad.position.set(0.07, 0.007, -0.04);
    fpc4g.add(flexRibbon4g, flexPlug4g, s4gNegPad, s4gPosPad);
    batGroup.add(fpc4g);

    registerPart('s4g_battery', batGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        fpc4g.position.y = 0.258;
        fpc4g.rotation.z = 0.22;
      } else if (stage === 'repaired') {
        fpc4g.position.y = 0.186;
        fpc4g.rotation.z = 0;
        bat4gBody.scale.set(1, 1, 1);
        bat4gBody.position.y = 0.174;
        bat4gMat.color.setHex(0xffffff);
        kapton4g.material.color.setHex(0xf59e0b);
      }
    });

    // 4. Micro-USB Sub-Board + 3.5mm Audio Jack + Speaker Box + Green Corrosion Crust
    const usbGroup = new THREE.Group();
    const usb4gTex = trackTex(
      createPcbTexture('green', 'MICRO-USB C15 SUB-BD', maxAnisotropy, [
        'MICRO_USB',
        'JACK_3.5',
        'VBUS_5V',
        'MIC1',
        'SPK_OUT',
        'ANT_4G',
      ]),
    );
    const usbBoard4g = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.18, 0.032, 0.42, 0.035, 0.004, 4)),
      makePcbMat(usb4gTex),
    );
    usbBoard4g.position.set(0.02, 0.144, 1.32);
    usbGroup.add(usbBoard4g);

    const microUsbShell = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.26, 0.056, 0.22, 0.008)),
      trackMat(matChrome.clone()),
    );
    microUsbShell.position.set(0, 0.162, 1.53);
    const microUsbCore = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.18, 0.022, 0.14, 0.004)),
      trackMat(matDarkPlastic.clone()),
    );
    microUsbCore.position.set(0, 0.162, 1.59);
    const s4gUsbGndPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.01, 0.05)),
      trackMat(matChrome.clone()),
    );
    s4gUsbGndPad.position.set(-0.075, 0.163, 1.44);
    const s4gUsbVbusPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.01, 0.05)),
      trackMat(matGold.clone()),
    );
    s4gUsbVbusPad.position.set(0.075, 0.163, 1.44);
    usbGroup.add(microUsbShell, microUsbCore, s4gUsbGndPad, s4gUsbVbusPad);

    const jackBlock = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.22, 0.082, 0.32, 0.01)),
      trackMat(matDarkPlastic.clone()),
    );
    jackBlock.position.set(0.4, 0.17, 1.45);
    const jackRing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.02, 14)),
      trackMat(matChrome.clone()),
    );
    jackRing.rotation.x = Math.PI / 2;
    jackRing.position.set(0.4, 0.17, 1.61);
    usbGroup.add(jackBlock, jackRing);

    const speakerBox4g = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.42, 0.064, 0.34, 0.05, 0.008, 4)),
      trackMat(matDarkPlastic.clone()),
    );
    speakerBox4g.position.set(-0.46, 0.168, 1.32);
    const speakerMagnet4g = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 14)),
      trackMat(matChrome.clone()),
    );
    speakerMagnet4g.position.set(-0.46, 0.202, 1.32);
    usbGroup.add(speakerBox4g, speakerMagnet4g);

    const corrosion4g = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.022, 0.18)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x84cc16,
          roughness: 0.92,
          metalness: 0.05,
          transparent: true,
          opacity: 0.92,
        }),
      ),
    );
    corrosion4g.position.set(0, 0.184, 1.38);
    usbGroup.add(corrosion4g);

    registerPart('s4g_usb_board', usbGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        corrosion4g.visible = false;
      }
    });

    // 5. 8 Midframe Phillips #000 Screws
    const screwGroup = new THREE.Group();
    const screwCoords4g: Array<[number, number, number]> = [
      [-0.72, 0.234, -1.44],
      [0.72, 0.234, -1.44],
      [-0.72, 0.234, -0.48],
      [0.72, 0.234, -0.48],
      [-0.72, 0.234, 0.48],
      [0.72, 0.234, 0.48],
      [-0.72, 0.234, 1.44],
      [0.72, 0.234, 1.44],
    ];
    const screws4g = screwCoords4g.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      screwGroup.add(s);
      return s;
    });
    registerPart('s4g_screws', screwGroup, [-1.95, 0, -1.1], screws4g);

    // 6. Realme C15 Geometric Marine-Blue Polycarbonate Backcover + Rear Fingerprint Sensor
    const coverGroup = new THREE.Group();
    const c15CoverTex = trackTex(createPhoneBackCoverTexture(modelId, maxAnisotropy));
    const polyShellMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: c15CoverTex,
        metalness: 0.08,
        roughness: 0.46,
      }),
    );
    const backShell = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.74, 0.044, 3.3, 0.17, 0.01, curveSeg)),
      polyShellMat,
    );
    backShell.position.y = isSwollen4g ? 0.296 : 0.256;
    if (isSwollen4g) {
      backShell.rotation.z = 0.045;
    }
    coverGroup.add(backShell);

    const fpRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.145, 0.018, 8, 22)),
      trackMat(matChrome.clone()),
    );
    fpRing.rotation.x = Math.PI / 2;
    fpRing.position.set(0, 0.28, -0.58);
    const fpPad = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.132, 0.132, 0.012, 20)),
      trackMat(matChipPackage.clone()),
    );
    fpPad.position.set(0, 0.276, -0.58);
    coverGroup.add(fpRing, fpPad);

    const camTrim = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.6, 0.018, 0.62, 0.1, 0.004, curveSeg)),
      trackMat(matDarkMetal.clone()),
    );
    camTrim.position.set(-0.5, 0.28, -1.16);
    coverGroup.add(camTrim);
    registerPart('s4g_backcover', coverGroup, [2.35, -0.18, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        backShell.position.y = 0.256;
        backShell.rotation.z = 0;
      }
    });
    createPerimeterGlueBead(1.68, 3.24, 0.234);
    attachTestPowerCable([0, 0.16, 1.74], 'z+');
  } else if (deviceId === 'smartphone_ios') {
    const modelId: PhoneModelId =
      resolvedPhoneId === 'iphone_15_pro' ? 'iphone_15_pro' : 'iphone_xr';
    const isXr = modelId === 'iphone_xr';

    // 1. iPhone XR Coral Aluminum Frame vs iPhone 15 Pro Natural Titanium Chassis
    const frameGroup = new THREE.Group();
    const iosChassisMat = trackMat(
      isXr
        ? new THREE.MeshPhysicalMaterial({
            color: phoneSpec?.frameHex ?? 0xd94e3f,
            map: brushedSilverTex,
            roughnessMap: brushedRoughMap,
            metalness: 0.78,
            roughness: 0.24,
            clearcoat: 0.55,
            anisotropy: isSoftwareGl ? 0 : 0.3,
          })
        : matTitanium.clone(),
    );
    const chassis = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.72, isXr ? 0.128 : 0.12, 3.22, isXr ? 0.28 : 0.24, 0.016, curveSeg)),
      iosChassisMat,
    );
    chassis.position.y = 0.06;
    frameGroup.add(chassis);

    // Underside Rear Glass Color (Coral Glossy Glass on XR vs Frosted Titanium on 15 Pro)
    const iosBackTex = trackTex(createPhoneBackCoverTexture(modelId, maxAnisotropy));
    const rearGlassPlate = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.62, 0.014, 3.1, isXr ? 0.24 : 0.2, 0.003, curveSeg)),
      trackMat(
        new THREE.MeshPhysicalMaterial({
          map: iosBackTex,
          roughness: isXr ? 0.06 : 0.34,
          metalness: 0.08,
          clearcoat: isXr ? 1.0 : 0.35,
        }),
      ),
    );
    rearGlassPlate.position.y = 0.012;
    frameGroup.add(rearGlassPlate);

    if (isXr) {
      // iPhone XR Single 12MP Wide Camera Module + Flash underneath rear glass
      const xrCamRing = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.036, seg)),
        trackMat(iosChassisMat),
      );
      xrCamRing.position.set(-0.56, 0.01, -1.24);
      frameGroup.add(xrCamRing);
    } else {
      const rearBump = new THREE.Mesh(
        trackGeo(createRoundedSlabGeo(0.76, 0.04, 0.78, 0.15, 0.008, curveSeg)),
        trackMat(matTitanium.clone()),
      );
      rearBump.position.set(-0.42, 0.016, -1.14);
      frameGroup.add(rearBump);
    }

    // Antenna lines + Side buttons
    for (const az of [-1.22, 1.22]) {
      for (const ax of [-0.86, 0.86]) {
        const ant = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.02, 0.085, 0.04)),
          trackMat(matDarkPlastic.clone()),
        );
        ant.position.set(ax, 0.06, az);
        frameGroup.add(ant);
      }
    }
    for (const [bz, blen] of [
      [-0.86, isXr ? 0.11 : 0.12],
      [-0.56, 0.21],
      [-0.26, 0.21],
    ]) {
      const btn = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.032, 0.042, blen)),
        trackMat(isXr ? iosChassisMat : matTitanium.clone()),
      );
      btn.position.set(-0.87, 0.06, bz);
      frameGroup.add(btn);
    }
    const iosPwrGroup = new THREE.Group();
    const isIosPwrFault = phoneFault === 'power_button';
    const sideBtn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.044, 0.34)),
      trackMat(isXr ? iosChassisMat : matTitanium.clone()),
    );
    sideBtn.position.set(0.87, 0.06, -0.34);
    const iosPwrFlex = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.085, 0.02, 0.24)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.36, metalness: 0.3 })),
    );
    iosPwrFlex.position.set(0.82, 0.155, -0.34);
    const iosPwrDome = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.018, 12)),
      trackMat(matChrome.clone()),
    );
    iosPwrDome.position.set(0.82, 0.17, -0.34);
    const iosPwrOxide = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.07, 0.016, 0.15)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x65a30d,
          roughness: 0.9,
          transparent: true,
          opacity: 0.9,
        }),
      ),
    );
    iosPwrOxide.position.set(0.82, 0.176, -0.34);
    iosPwrOxide.visible = isIosPwrFault;
    iosPwrGroup.add(sideBtn, iosPwrFlex, iosPwrDome, iosPwrOxide);
    registerPart('ios_power_btn', iosPwrGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        iosPwrOxide.visible = false;
      }
    });
    onPowerButtonPress = () => {
      sideBtn.position.x = 0.845;
      window.setTimeout(() => {
        sideBtn.position.x = 0.87;
      }, 170);
    };

    // Internal recessed cavity floor + Qi/MagSafe Copper Ring
    const innerTray = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.56, 0.016, 3.04, 0.18, 0.002, curveSeg)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.65, metalness: 0.2 })),
    );
    innerTray.position.y = 0.114;
    frameGroup.add(innerTray);

    const magSafeRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(isXr ? 0.38 : 0.46, 0.024, 8, seg + 8)),
      trackMat(matCopper.clone()),
    );
    magSafeRing.rotation.x = Math.PI / 2;
    magSafeRing.position.set(-0.08, 0.122, 0.1);
    frameGroup.add(magSafeRing);

    // Internal Camera Sensor Block (Single Wide on XR vs Triple OIS + LiDAR on 15 Pro)
    if (isXr) {
      const singleSensor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.058, 0.28)),
        trackMat(matDarkMetal.clone()),
      );
      singleSensor.position.set(-0.52, 0.152, -1.16);
      const oisRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.08, 0.014, 8, 18)),
        trackMat(matCopper.clone()),
      );
      oisRing.rotation.x = Math.PI / 2;
      oisRing.position.set(-0.52, 0.184, -1.16);
      frameGroup.add(singleSensor, oisRing);
    } else {
      const internalCamHousing = new THREE.Mesh(
        trackGeo(createRoundedSlabGeo(0.68, 0.055, 0.72, 0.12, 0.006, curveSeg)),
        trackMat(matChipPackage.clone()),
      );
      internalCamHousing.position.set(-0.42, 0.15, -1.1);
      frameGroup.add(internalCamHousing);
      for (const [cx, cz] of [
        [-0.54, -1.24],
        [-0.54, -0.94],
        [-0.26, -1.09],
      ]) {
        const sensorCan = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.22, 0.062, 0.22)),
          trackMat(matDarkMetal.clone()),
        );
        sensorCan.position.set(cx, 0.155, cz);
        const oisRing = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.062, 0.012, 8, 16)),
          trackMat(matCopper.clone()),
        );
        oisRing.rotation.x = Math.PI / 2;
        oisRing.position.set(cx, 0.188, cz);
        frameGroup.add(sensorCan, oisRing);
      }
    }

    for (const sx of [-0.52, -0.44, -0.36, 0.36, 0.44, 0.52]) {
      const hole = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8)),
        trackMat(matChipPackage.clone()),
      );
      hole.rotation.x = Math.PI / 2;
      hole.position.set(sx, 0.06, 1.61);
      frameGroup.add(hole);
    }
    root.add(frameGroup);

    // 2. Apple Silicon Logic Board (A12 Rectangular PCB on XR vs A17 Pro Stacked Sandwich on 15 Pro)
    const boardGroup = new THREE.Group();
    const iosPcbTex = trackTex(
      createPcbTexture(
        isXr ? 'dark' : 'matte_black',
        isXr ? 'A12 BIONIC · XR PCB' : 'A17 PRO · SANDWICH PCB',
        maxAnisotropy,
        isXr
          ? ['A12_BIONIC', 'SN2501', 'PMIC_A12', 'NAND_128', 'PP_VDD', 'PP_BATT', 'LCD_B2B', 'TP_VBUS']
          : ['A17_PRO', 'HYDRA_U2', 'PMIC_L1', 'NAND_256', 'PP_VDD_MAIN', 'PP_BATT', 'OLED_B2B', 'TP_VBUS'],
      ),
    );
    const boardMat = makePcbMat(iosPcbTex);
    const upperBoard = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(isXr ? 0.62 : 0.72, 0.046, isXr ? 1.62 : 1.48, 0.06, 0.004, curveSeg)),
      boardMat,
    );
    upperBoard.position.set(0.38, 0.152, -0.52);
    boardGroup.add(upperBoard);

    const isBrokenTraceIos = phoneFault === 'broken_trace';
    const socShield = new THREE.Mesh(
      trackGeo(
        createChamferedBlockGeo(
          0.42,
          0.026,
          isBrokenTraceIos ? 0.38 : 0.56,
          0.006,
        ),
      ),
      trackMat(isXr ? matDarkMetal.clone() : matChipPackage.clone()),
    );
    socShield.position.set(isBrokenTraceIos ? 0.44 : 0.38, 0.184, isBrokenTraceIos ? -0.41 : -0.52);
    const hydraIc = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.18, 0.022, 0.18, 0.004)),
      trackMat(matChipPackage.clone()),
    );
    hydraIc.position.set(0.38, 0.182, -0.96);
    const b2bBattSocket = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.12, 0.02, 0.15, 0.004)),
      trackMat(matGold.clone()),
    );
    b2bBattSocket.position.set(0.12, 0.182, -0.18);
    const b2bOledSocket = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.11, 0.02, 0.24, 0.004)),
      trackMat(matGold.clone()),
    );
    b2bOledSocket.position.set(0.12, 0.182, -0.56);
    boardGroup.add(socShield, hydraIc, b2bBattSocket, b2bOledSocket);

    const iosPowerLed = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.032, 12, 12)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 0,
          roughness: 0.2,
        }),
      ),
    );
    iosPowerLed.position.set(0.55, 0.19, -1.16);
    powerLedMaterials.push(iosPowerLed.material as THREE.MeshStandardMaterial);
    boardGroup.add(iosPowerLed);

    const iosScorch = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 0.01, 14)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1c1917,
          emissive: 0x7c2d12,
          emissiveIntensity: phoneFault === 'mainboard_short' ? 0.35 : 0,
          roughness: 0.95,
          transparent: true,
          opacity: 0.88,
        }),
      ),
    );
    iosScorch.position.set(0.3, 0.186, -0.72);
    iosScorch.visible = phoneFault === 'mainboard_short';
    boardGroup.add(iosScorch);

    if (isBrokenTraceIos) {
      buildBrokenTraceOverlay(boardGroup, [0.25, 0.179, -0.78], [0.34, 0.179, -0.68]);
    }

    attachPcbUnderside(
      boardGroup,
      [0.38, 0.152, -0.52],
      isXr ? 0.62 : 0.72,
      isXr ? 1.62 : 1.48,
      0.129,
      isXr ? 'dark' : 'matte_black',
      isXr ? 'A12 LOGIC PCB' : 'A17 LOGIC PCB',
    );
    registerPart('ios_mainboard', boardGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        iosScorch.visible = false;
      }
    });
    setupPcbAssembly({
      restingPos: [0.38, 0.152, -0.52],
      openedPos: [0.38, 0.64, -0.52],
      flipAxis: 'z',
      flipSign: 1,
      boardTopY: 0.175,
      boardBottomY: 0.129,
      hasThtParts: false,
      coverPartId: 'ios_display',
      mountedPartIds: ['ios_mainboard'],
    });

    // 3. Rectangular 2942mAh Battery (iPhone XR) vs L-Shaped 4422mAh Dual-Cell Battery (iPhone 15 Pro)
    const iosBatGroup = new THREE.Group();
    const iosBatTex = trackTex(createBatteryTexture('ios', maxAnisotropy, modelId));
    const iosBatMat = trackMat(
      new THREE.MeshStandardMaterial({ map: iosBatTex, roughness: 0.5, metalness: 0.16 }),
    );
    const isSwollenIos = phoneFault === 'swollen_battery';
    const mainCell = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(isXr ? 0.84 : 0.76, 0.088, isXr ? 1.96 : 1.88, 0.05, 0.008, curveSeg)),
      iosBatMat,
    );
    mainCell.scale.set(1, isSwollenIos ? 1.9 : 1, 1);
    mainCell.position.set(-0.34, isSwollenIos ? 0.2 : 0.162, 0.16);
    iosBatGroup.add(mainCell);

    let lowerFootCell: THREE.Mesh | null = null;
    if (!isXr) {
      lowerFootCell = new THREE.Mesh(
        trackGeo(createRoundedSlabGeo(0.68, 0.088, 0.86, 0.05, 0.008, curveSeg)),
        iosBatMat,
      );
      lowerFootCell.scale.set(1, isSwollenIos ? 1.9 : 1, 1);
      lowerFootCell.position.set(0.28, isSwollenIos ? 0.2 : 0.162, 0.68);
      iosBatGroup.add(lowerFootCell);
    }

    for (const tx of [-0.52, -0.2]) {
      const pull = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.008, 0.14)),
        trackMat(matCeramicWhite.clone()),
      );
      pull.position.set(tx, 0.132, 1.14);
      iosBatGroup.add(pull);
    }

    const iosFpcFlex = new THREE.Group();
    iosFpcFlex.position.set(0.05, 0.196, -0.18);
    const iosFlexRibbon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.2, 0.01, 0.11)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.25 })),
    );
    const iosFlexPlug = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.085, 0.016, 0.135)),
      trackMat(matGold.clone()),
    );
    iosFlexPlug.position.set(0.075, -0.006, 0);
    const iosNegPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.048, 0.011, 0.034)),
      trackMat(matChrome.clone()),
    );
    iosNegPad.position.set(0.055, 0.006, 0.035);
    const iosPosPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.048, 0.011, 0.034)),
      trackMat(matCopper.clone()),
    );
    iosPosPad.position.set(0.055, 0.006, -0.035);
    iosFpcFlex.add(iosFlexRibbon, iosFlexPlug, iosNegPad, iosPosPad);
    iosBatGroup.add(iosFpcFlex);

    registerPart('ios_battery', iosBatGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        iosFpcFlex.position.y = 0.255;
        iosFpcFlex.rotation.z = 0.24;
      } else if (stage === 'repaired') {
        iosFpcFlex.position.y = 0.196;
        iosFpcFlex.rotation.z = 0;
        mainCell.scale.set(1, 1, 1);
        mainCell.position.y = 0.162;
        if (lowerFootCell) {
          lowerFootCell.scale.set(1, 1, 1);
          lowerFootCell.position.y = 0.162;
        }
        iosBatMat.color.setHex(0xffffff);
      }
    });

    // 4. Lower Charging Port Flex + Taptic Engine Block + Corrosion Crust
    const chargeGroup = new THREE.Group();
    const tapticBody = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.84, 0.062, 0.28, 0.03, 0.005, curveSeg)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42, metalness: 0.38 })),
    );
    tapticBody.position.set(-0.24, 0.15, 1.28);
    chargeGroup.add(tapticBody);

    const flexTail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.018, 0.34)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.2 })),
    );
    flexTail.position.set(0.04, 0.136, 1.36);
    const portHousing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.064, 0.2)),
      trackMat(matChrome.clone()),
    );
    portHousing.position.set(0, 0.15, 1.5);
    const iosPortGndPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.046, 0.01, 0.046)),
      trackMat(matChrome.clone()),
    );
    iosPortGndPad.position.set(-0.07, 0.149, 1.46);
    const iosPortVbusPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.046, 0.01, 0.046)),
      trackMat(matGold.clone()),
    );
    iosPortVbusPad.position.set(0.07, 0.149, 1.46);
    chargeGroup.add(flexTail, portHousing, iosPortGndPad, iosPortVbusPad);

    const iosCorrosionSpot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.02, 0.16)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x84cc16,
          roughness: 0.9,
          metalness: 0.05,
          transparent: true,
          opacity: 0.92,
        }),
      ),
    );
    iosCorrosionSpot.position.set(0, 0.175, 1.42);
    chargeGroup.add(iosCorrosionSpot);

    registerPart('ios_charge_flex', chargeGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        iosCorrosionSpot.visible = false;
      }
    });

    // 5. Stainless Steel EMI Connector Cowling Shield Plate + 4 Micro Screws
    const shieldGroup = new THREE.Group();
    const shieldPlate = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.28, 0.018, 0.76, 0.03, 0.003, curveSeg)),
      trackMat(matChrome.clone()),
    );
    shieldPlate.position.set(0.14, 0.214, -0.36);
    shieldGroup.add(shieldPlate);
    for (const [sx, sz] of [
      [0.05, -0.68],
      [0.23, -0.68],
      [0.05, -0.04],
      [0.23, -0.04],
    ]) {
      const microPin = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 10)),
        trackMat(matDarkMetal.clone()),
      );
      microPin.position.set(sx, 0.226, sz);
      shieldGroup.add(microPin);
    }
    registerPart('ios_shield', shieldGroup, [1.85, -0.18, -0.55]);

    // 6. Front Display Assembly (Wide Notch Liquid Retina on XR vs Dynamic Island XDR OLED on 15 Pro)
    const displayGroup = new THREE.Group();
    const isIosLcdFault = phoneFault === 'lcd_broken';
    const iosScreenTex = trackTex(createPhoneScreenTexture(modelId, maxAnisotropy, isIosLcdFault));
    const iosCleanScreenTex = isIosLcdFault
      ? trackTex(createPhoneScreenTexture(modelId, maxAnisotropy, false))
      : iosScreenTex;
    const iosPoweredTex = trackTex(createPhonePoweredScreenTexture(modelId, maxAnisotropy));
    const displayMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: iosScreenTex,
        roughness: isIosLcdFault ? 0.24 : 0.06,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.94,
      }),
    );
    const iosScreenGeo = trackGeo(new THREE.PlaneGeometry(1.5, 3.0));
    iosScreenGeo.rotateX(-Math.PI / 2);
    const iosPlaneMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: iosScreenTex,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: isIosLcdFault ? 0.24 : 0.08,
        metalness: 0.05,
      }),
    );
    poweredDisplayMaterials.push(iosPlaneMat);

    const displayCarrier = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.66, 0.036, 3.16, isXr ? 0.25 : 0.22, 0.006, curveSeg)),
      displayMat,
    );
    displayCarrier.position.y = 0.244;
    const iosScreenFace = new THREE.Mesh(iosScreenGeo, iosPlaneMat);
    iosScreenFace.position.y = 0.266;
    displayGroup.add(displayCarrier, iosScreenFace);

    const oledBackPlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.42, 0.006, 2.75)),
      trackMat(isXr ? matAluminum.clone() : matCopper.clone()),
    );
    oledBackPlate.position.y = 0.224;
    displayGroup.add(oledBackPlate);

    registerPart('ios_display', displayGroup, [-2.22, -0.2, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        displayMat.map = iosCleanScreenTex;
        displayMat.roughness = 0.06;
        displayMat.needsUpdate = true;
        iosPlaneMat.map = iosCleanScreenTex;
        iosPlaneMat.roughness = 0.08;
        iosPlaneMat.needsUpdate = true;
      } else if (stage === 'powered') {
        iosPlaneMat.map = iosPoweredTex;
        iosPlaneMat.emissiveMap = iosPoweredTex;
        iosPlaneMat.emissive.setHex(0xffffff);
        iosPlaneMat.emissiveIntensity = 1.25;
        iosPlaneMat.needsUpdate = true;
      }
    });
    createPerimeterGlueBead(1.62, 3.12, 0.224);
    attachTestPowerCable([0, 0.145, 1.7], 'z+');

    // 7. 2 Bottom Pentalobe 0.8mm (P2) Security Screws flanking port
    const iosScrewGroup = new THREE.Group();
    const iosScrews = [-0.22, 0.22].map((sx) => {
      const s = createPentalobeScrew(sx, 0.22, 1.56);
      iosScrewGroup.add(s);
      return s;
    });
    registerPart('ios_screws', iosScrewGroup, [-1.75, 0, 1.35], iosScrews);
  } else if (deviceId === 'laptop') {
    // 1. Rounded Anodized Aluminum Bottom Chassis Base + Side I/O Ports + Hinge Barrels
    const chassisGroup = new THREE.Group();
    const chassisBase = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.84, 0.12, 2.58, 0.14, 0.016, curveSeg)),
      trackMat(matDarkMetal.clone()),
    );
    chassisBase.position.y = 0.06;
    chassisGroup.add(chassisBase);

    for (const [ix, iz, iw] of [
      [-1.85, -0.42, 0.22],
      [-1.85, -0.1, 0.16],
      [1.85, -0.35, 0.22],
      [1.85, 0.05, 0.18],
    ]) {
      const port = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 0.065, iw)),
        trackMat(matChrome.clone()),
      );
      port.position.set(ix, 0.145, iz);
      chassisGroup.add(port);
    }
    for (const hx of [-1.25, 1.25]) {
      const hinge = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 12)),
        trackMat(matDarkSteel()),
      );
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(hx, 0.13, -1.24);
      chassisGroup.add(hinge);
    }
    // Dual front stereo speaker chambers left/right of battery
    for (const sx of [-1.68, 1.68]) {
      const spk = new THREE.Mesh(
        trackGeo(createRoundedSlabGeo(0.24, 0.07, 0.56, 0.05, 0.008, 4)),
        trackMat(matDarkPlastic.clone()),
      );
      spk.position.set(sx, 0.15, 0.78);
      chassisGroup.add(spk);
    }
    root.add(chassisGroup);

    // 2. Motherboard PCB + Dual DDR5 SO-DIMMs + M.2 NVMe SSD + Wi-Fi 6E Card + VRM Chokes
    const lpPcbTex = trackTex(
      createPcbTexture('green', 'ULTRABOOK-MB REV2.4', maxAnisotropy, [
        'CPU_SOC',
        'VRM_1',
        'VRM_2',
        'DDR5_A',
        'DDR5_B',
        'M2_NVME',
        'WIFI_6E',
        'EC_KBC',
      ]),
    );
    const mbMesh = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.34, 0.035, 1.52, 0.06, 0.004, 4)),
      makePcbMat(lpPcbTex),
    );
    mbMesh.position.set(0, 0.138, -0.36);
    root.add(mbMesh);

    for (const rz of [-0.36, 0.02]) {
      const ramStick = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.96, 0.028, 0.3, 0.004)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.5, metalness: 0.2 })),
      );
      ramStick.position.set(-1.02, 0.168, rz);
      root.add(ramStick);
      for (let c = -1; c <= 1; c++) {
        const dram = new THREE.Mesh(
          trackGeo(createChamferedBlockGeo(0.18, 0.015, 0.16, 0.003)),
          trackMat(matChipPackage.clone()),
        );
        dram.position.set(-1.02 + c * 0.25, 0.188, rz);
        root.add(dram);
      }
      for (const lz of [-0.16, 0.16]) {
        const clip = new THREE.Mesh(
          trackGeo(createChamferedBlockGeo(0.12, 0.04, 0.022, 0.004)),
          trackMat(matChrome.clone()),
        );
        clip.position.set(-1.02, 0.172, rz + lz);
        root.add(clip);
      }
    }

    const nvmeSsd = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.92, 0.024, 0.26, 0.004)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.24 })),
    );
    nvmeSsd.position.set(1.02, 0.168, 0.06);
    const nvmeCtrl = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.18, 0.02, 0.18, 0.004)),
      trackMat(matChrome.clone()),
    );
    nvmeCtrl.position.set(0.75, 0.184, 0.06);
    const nvmeScrew = createScrew(1.46, 0.18, 0.06);
    root.add(nvmeSsd, nvmeCtrl, nvmeScrew);

    // M.2 Wi-Fi 6E Card + white/black coax wires
    const wifiCard = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.28, 0.02, 0.24, 0.004)),
      trackMat(matAluminum.clone()),
    );
    wifiCard.position.set(0.68, 0.168, -0.22);
    root.add(wifiCard);

    for (let i = 0; i < 4; i++) {
      const choke = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.11, 0.045, 0.11, 0.008)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.48, metalness: 0.38 })),
      );
      choke.position.set(-0.56, 0.178, -0.68 + i * 0.16);
      root.add(choke);
    }

    const cmosCell = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.032, 16)),
      trackMat(matChrome.clone()),
    );
    cmosCell.position.set(0.38, 0.172, 0.12);
    root.add(cmosCell);

    // 3. CPU/GPU Silicon Die + Thermal Paste Layer
    const cpuGroup = new THREE.Group();
    const cpuSub = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.68, 0.03, 0.58, 0.006)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.55, metalness: 0.14 })),
    );
    cpuSub.position.set(-0.15, 0.165, -0.42);
    cpuGroup.add(cpuSub);

    const dryPasteTex = trackTex(createThermalPasteTexture('dry', maxAnisotropy));
    const cleanPasteTex = trackTex(createThermalPasteTexture('clean', maxAnisotropy));
    const freshPasteTex = trackTex(createThermalPasteTexture('fresh', maxAnisotropy));

    const dieMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: dryPasteTex,
        roughness: 0.85,
        metalness: 0.15,
        clearcoat: 0.1,
      }),
    );
    const cpuDie = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.38, 0.025, 0.3, 0.005)),
      dieMat,
    );
    cpuDie.position.set(-0.15, 0.19, -0.42);
    cpuGroup.add(cpuDie);

    const pasteBead = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.065, 12, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.35 })),
    );
    pasteBead.scale.set(1.25, 0.28, 1.15);
    pasteBead.position.set(-0.15, 0.205, -0.42);
    pasteBead.visible = false;
    cpuGroup.add(pasteBead);

    const lpPowerLed = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.036, 12, 12)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 0,
          roughness: 0.2,
        }),
      ),
    );
    lpPowerLed.position.set(-1.45, 0.17, 0.25);
    powerLedMaterials.push(lpPowerLed.material as THREE.MeshStandardMaterial);
    cpuGroup.add(lpPowerLed);

    registerPart('lp_cpu_die', cpuGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        dieMat.map = cleanPasteTex;
        dieMat.roughness = 0.08;
        dieMat.metalness = 0.92;
        dieMat.clearcoat = 0.85;
        dieMat.needsUpdate = true;
        pasteBead.visible = false;
      } else if (stage === 'repaired') {
        dieMat.map = freshPasteTex;
        dieMat.roughness = 0.32;
        dieMat.metalness = 0.45;
        dieMat.clearcoat = 0.2;
        dieMat.needsUpdate = true;
        pasteBead.visible = true;
      }
    });

    // 4. Blower Fan + Dust Clump
    const fanGroup = new THREE.Group();
    const fanHousing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.47, 0.47, 0.11, seg + 4)),
      trackMat(matDarkPlastic.clone()),
    );
    fanHousing.position.set(0.95, 0.19, -0.62);
    fanGroup.add(fanHousing);

    const fanCavity = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.41, 0.41, 0.02, seg + 4)),
      trackMat(matChipPackage.clone()),
    );
    fanCavity.position.set(0.95, 0.238, -0.62);
    fanGroup.add(fanCavity);

    const impeller = new THREE.Group();
    impeller.position.set(0.95, 0.252, -0.62);
    const hub = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.032, 16)),
      trackMat(matDarkMetal.clone()),
    );
    impeller.add(hub);
    const bladeCount = isSoftwareGl ? 11 : 17;
    const bladeGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.015, 0.042));
    for (let i = 0; i < bladeCount; i++) {
      const blade = new THREE.Mesh(bladeGeo, matDarkPlastic);
      const ang = (i / bladeCount) * Math.PI * 2;
      blade.position.set(Math.cos(ang) * 0.26, 0, Math.sin(ang) * 0.26);
      blade.rotation.y = -ang + 0.52;
      impeller.add(blade);
    }
    fanGroup.add(impeller);
    animatedFans.push(impeller);

    const fanWire = new THREE.Mesh(
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.55, 0.2, -0.42),
            new THREE.Vector3(0.38, 0.18, -0.25),
            new THREE.Vector3(0.22, 0.17, -0.18),
          ]),
          10,
          0.014,
          6,
          false,
        ),
      ),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 })),
    );
    fanGroup.add(fanWire);

    const dustClump = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.29, 0.075, 8, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.96, metalness: 0 })),
    );
    dustClump.rotation.x = Math.PI / 2;
    dustClump.position.set(0.95, 0.264, -0.62);
    fanGroup.add(dustClump);

    registerPart('lp_fan', fanGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        dustClump.visible = false;
      }
    });

    // 5. Dual Copper Heatpipes + 4 Spring Screws + Exhaust Fin Array
    const hsGroup = new THREE.Group();
    const coldPlate = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.58, 0.04, 0.5, 0.008)),
      trackMat(matCopper.clone()),
    );
    coldPlate.position.set(-0.15, 0.23, -0.42);
    hsGroup.add(coldPlate);

    for (const [sx, sz] of [
      [-0.38, -0.61],
      [0.08, -0.61],
      [-0.38, -0.23],
      [0.08, -0.23],
    ]) {
      const hsScrew = createScrew(sx, 0.26, sz);
      hsGroup.add(hsScrew);
    }

    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.25, -0.42),
      new THREE.Vector3(0.28, 0.25, -0.58),
      new THREE.Vector3(0.86, 0.24, -0.94),
    ]);
    const pipe1 = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(pipeCurve, 18, 0.045, 10, false)),
      trackMat(matCopper.clone()),
    );
    const pipe2 = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(pipeCurve, 18, 0.04, 10, false)),
      trackMat(matCopper.clone()),
    );
    pipe2.position.z = 0.1;
    hsGroup.add(pipe1, pipe2);

    const finCount = isSoftwareGl ? 9 : 15;
    const singleFinGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.085, 0.22));
    for (let i = 0; i < finCount; i++) {
      const fx = 0.42 + (i / (finCount - 1)) * 0.86;
      const fin = new THREE.Mesh(singleFinGeo, matAluminum);
      fin.position.set(fx, 0.23, -1.0);
      hsGroup.add(fin);
    }
    const finSpine = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.92, 0.018, 0.23)),
      trackMat(matDarkMetal.clone()),
    );
    finSpine.position.set(0.85, 0.275, -1.0);
    hsGroup.add(finSpine);

    registerPart('lp_heatsink', hsGroup, [-1.9, 0.2, -1.35]);

    // 6. Internal 3-Cell Battery Pack + JST Connector
    const lpBatGroup = new THREE.Group();
    const lpBatTex = trackTex(createBatteryTexture('laptop', maxAnisotropy));
    const lpBat = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.04, 0.1, 0.72, 0.06, 0.01, curveSeg)),
      trackMat(new THREE.MeshStandardMaterial({ map: lpBatTex, roughness: 0.52, metalness: 0.12 })),
    );
    lpBat.position.set(0, 0.17, 0.78);
    lpBatGroup.add(lpBat);

    const lpBatHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.045, 0.1)),
      trackMat(matCeramicWhite.clone()),
    );
    lpBatHeader.position.set(-0.35, 0.185, 0.3);
    const lpBatPlug = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.12)),
      trackMat(matDarkPlastic.clone()),
    );
    lpBatPlug.position.set(-0.35, 0.19, 0.37);
    const lpBatNegPin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.045, 0.014, 0.045)),
      trackMat(matChrome.clone()),
    );
    lpBatNegPin.position.set(-0.41, 0.218, 0.37);
    const lpBatPosPin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.045, 0.014, 0.045)),
      trackMat(matCopper.clone()),
    );
    lpBatPosPin.position.set(-0.29, 0.218, 0.37);
    lpBatGroup.add(lpBatHeader, lpBatPlug, lpBatNegPin, lpBatPosPin);

    registerPart('lp_battery', lpBatGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        lpBatPlug.position.z = 0.5;
      } else if (stage === 'repaired') {
        lpBatPlug.position.z = 0.37;
      }
    });

    // 7. 8 Bottom Case Screws
    const lpScrewGroup = new THREE.Group();
    const lpScrewCoords: Array<[number, number, number]> = [
      [-1.72, 0.31, -1.12],
      [0, 0.31, -1.12],
      [1.72, 0.31, -1.12],
      [-1.72, 0.31, 0],
      [1.72, 0.31, 0],
      [-1.72, 0.31, 1.12],
      [0, 0.31, 1.12],
      [1.72, 0.31, 1.12],
    ];
    const lpScrews = lpScrewCoords.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      lpScrewGroup.add(s);
      return s;
    });
    registerPart('lp_screws', lpScrewGroup, [-2.55, 0, 0.8], lpScrews);

    // 8. Aluminum Bottom Cover + Intake Louvers
    const lpCoverGroup = new THREE.Group();
    const lpCover = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.8, 0.045, 2.54, 0.14, 0.008, curveSeg)),
      trackMat(matAluminum.clone()),
    );
    lpCover.position.y = 0.295;
    lpCoverGroup.add(lpCover);

    for (let i = -3; i <= 3; i++) {
      const slot = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.82, 0.05, 0.04)),
        trackMat(matChipPackage.clone()),
      );
      slot.position.set(0.9, 0.298, -0.62 + i * 0.08);
      lpCoverGroup.add(slot);
    }
    registerPart('lp_cover', lpCoverGroup, [0, -0.22, -2.4]);
    attachTestPowerCable([-2.0, 0.14, -0.25], 'x-');
  } else if (deviceId === 'psu') {
    // 1. PSU Steel Base + Rear IEC C14 Socket + Rocker Switch + ATX 24-Pin Harness
    const psuBaseGroup = new THREE.Group();
    const psuBase = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(2.8, 0.08, 2.55, 0.09, 0.012, curveSeg)),
      trackMat(matDarkMetal.clone()),
    );
    psuBase.position.y = 0.04;
    psuBaseGroup.add(psuBase);

    const psuBackWall = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(2.78, 0.94, 0.05, 0.012)),
      trackMat(matDarkMetal.clone()),
    );
    psuBackWall.position.set(0, 0.51, -1.25);
    psuBaseGroup.add(psuBackWall);

    const iecInlet = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.46, 0.32, 0.08, 0.015)),
      trackMat(matChipPackage.clone()),
    );
    iecInlet.position.set(-0.92, 0.36, -1.27);
    psuBaseGroup.add(iecInlet);

    const rockerSwitch = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.24, 0.32, 0.09, 0.015)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.1 })),
    );
    rockerSwitch.position.set(-0.42, 0.36, -1.27);
    psuBaseGroup.add(rockerSwitch);

    const grommet = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.16, 0.035, 8, 16)),
      trackMat(matChipPackage.clone()),
    );
    grommet.position.set(0.85, 0.28, 1.26);
    psuBaseGroup.add(grommet);

    const atxColors = [0xfacc15, 0xef4444, 0xf97316, 0x1e293b, 0x22c55e, 0xa855f7];
    atxColors.forEach((col, idx) => {
      const spread = (idx - 2.5) * 0.05;
      const wCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.85 + spread * 0.5, 0.24, 1.0),
        new THREE.Vector3(0.85 + spread, 0.28, 1.38),
        new THREE.Vector3(1.05 + spread * 1.4, 0.16, 1.72),
      ]);
      const wire = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(wCurve, 12, 0.018, 6, false)),
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })),
      );
      psuBaseGroup.add(wire);
    });
    root.add(psuBaseGroup);

    // 2. Main Power PCB + EMI Filter + Optocouplers + Toroidal Choke + Switching Transformer + Finned Heatsinks
    const pcbGroup = new THREE.Group();
    const psuPcbTex = trackTex(
      createPcbTexture('amber', 'ATX-500W SMPS PRIMARY/SEC', maxAnisotropy, [
        'BR1_GBU',
        'ERL-35',
        'EE16_5VSB',
        'PC817',
        'C12_16V',
        'C14_16V',
        'F1_5A',
        'TP_+12V',
      ]),
    );
    const psuPcb = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(2.55, 0.04, 2.26, 0.06, 0.005, 4)),
      makePcbMat(psuPcbTex),
    );
    psuPcb.position.set(0, 0.12, 0);
    pcbGroup.add(psuPcb);

    const x2Cap = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.26, 0.24, 0.16, 0.02)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 })),
    );
    x2Cap.position.set(-1.02, 0.26, -0.92);
    // Blue Y2 Safety Disc Caps + Green NTC Thermistor + PC817 Optocoupler
    const ntcDisc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 14)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4 })),
    );
    ntcDisc.rotation.z = Math.PI / 2;
    ntcDisc.position.set(-1.08, 0.22, 0.18);
    const optoIc = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.11, 0.06, 0.08, 0.006)),
      trackMat(matChipPackage.clone()),
    );
    optoIc.position.set(0.06, 0.17, 0.92);
    pcbGroup.add(x2Cap, ntcDisc, optoIc);

    const toroidCore = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.16, 0.065, 10, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.45 })),
    );
    toroidCore.position.set(0.55, 0.34, 0.72);
    const toroidWinding = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.16, 0.072, 8, 12)),
      trackMat(matCopper.clone()),
    );
    toroidWinding.position.set(0.55, 0.34, 0.72);
    toroidWinding.rotation.y = 0.2;
    pcbGroup.add(toroidCore, toroidWinding);

    const trafoCore = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.62, 0.66, 0.56, 0.03)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.32, metalness: 0.12 })),
    );
    trafoCore.position.set(0.05, 0.47, -0.1);
    const ferriteTop = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.68, 0.14, 0.62, 0.02)),
      trackMat(matChipPackage.clone()),
    );
    ferriteTop.position.set(0.05, 0.84, -0.1);
    const standbyTrafo = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.32, 0.36, 0.3, 0.02)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 })),
    );
    standbyTrafo.position.set(0.05, 0.32, 0.55);
    pcbGroup.add(trafoCore, ferriteTop, standbyTrafo);

    for (const side of [-0.42, 0.52]) {
      const hs = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.12, 0.7, 1.32, 0.014)),
        trackMat(matAluminum.clone()),
      );
      hs.position.set(side, 0.49, -0.15);
      pcbGroup.add(hs);
      for (let f = -3; f <= 3; f++) {
        const topTooth = new THREE.Mesh(
          trackGeo(createChamferedBlockGeo(0.125, 0.12, 0.11, 0.01)),
          trackMat(matAluminum.clone()),
        );
        topTooth.position.set(side, 0.89, -0.15 + f * 0.19);
        pcbGroup.add(topTooth);
      }
    }

    const psuLed = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.042, 12, 12)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 0,
          roughness: 0.25,
        }),
      ),
    );
    psuLed.position.set(1.05, 0.18, 0.85);
    powerLedMaterials.push(psuLed.material as THREE.MeshStandardMaterial);
    pcbGroup.add(psuLed);

    attachPcbUnderside(pcbGroup, [0, 0.12, 0], 2.55, 2.26, 0.1, 'amber', 'ATX-500W', [
      { x: -0.95, z: 0.62, addStub: true },
      { x: -0.69, z: 0.62, addStub: true },
      { x: 0.75, z: 0.25, polarity: '+', addStub: true },
      { x: 0.95, z: 0.25, polarity: '-', addStub: true },
      { x: 0.75, z: -0.18, polarity: '+', addStub: true },
      { x: 0.95, z: -0.18, polarity: '-', addStub: true },
      { x: -0.82, z: -0.59, polarity: '+' },
      { x: -0.82, z: -0.31, polarity: '-' },
    ]);
    registerPart('psu_pcb', pcbGroup, [0, 0, 0]);
    setupPcbAssembly({
      restingPos: [0, 0.12, 0],
      openedPos: [0, 1.08, 0],
      flipAxis: 'z',
      flipSign: 1,
      boardTopY: 0.14,
      boardBottomY: 0.1,
      hasThtParts: true,
      coverPartId: 'psu_cover',
      mountedPartIds: ['psu_pcb', 'psu_hv_cap', 'psu_fuse', 'psu_out_caps'],
    });

    // 3. Primary 400V 470uF Bulk Capacitor
    const hvGroup = new THREE.Group();
    const hvBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.78, seg)),
      trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x1e3a8a,
          roughness: 0.34,
          metalness: 0.18,
          clearcoat: 0.35,
        }),
      ),
    );
    hvBody.position.set(-0.82, 0.53, -0.45);
    hvGroup.add(hvBody);

    const hvTop = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.02, seg)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: trackTex(createCapacitorTopTexture(false, maxAnisotropy)),
          roughness: 0.26,
          metalness: 0.86,
        }),
      ),
    );
    hvTop.position.set(-0.82, 0.925, -0.45);
    const hvStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.04)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })),
    );
    hvStripe.position.set(-0.82, 0.53, -0.22);
    hvGroup.add(hvTop, hvStripe);
    registerPart('psu_hv_cap', hvGroup, [0, 0, 0]);

    // 4. Glass Fuse F1
    const fuseGroup = new THREE.Group();
    const fuseGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x334155,
        roughness: 0.16,
        metalness: 0.08,
        clearcoat: 0.8,
        transparent: true,
        opacity: 0.78,
      }),
    );
    const fuseTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 16)),
      fuseGlassMat,
    );
    fuseTube.rotation.z = Math.PI / 2;
    fuseTube.position.set(-0.82, 0.24, 0.62);
    fuseGroup.add(fuseTube);

    const blownFilamentL = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 6)),
      trackMat(matChipPackage.clone()),
    );
    blownFilamentL.rotation.z = Math.PI / 2 + 0.18;
    blownFilamentL.position.set(-0.92, 0.24, 0.62);
    const blownFilamentR = blownFilamentL.clone();
    blownFilamentR.rotation.z = Math.PI / 2 - 0.18;
    blownFilamentR.position.set(-0.72, 0.24, 0.62);
    const intactFilament = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.38, 8)),
      trackMat(matChrome.clone()),
    );
    intactFilament.rotation.z = Math.PI / 2;
    intactFilament.position.set(-0.82, 0.24, 0.62);
    intactFilament.visible = false;
    fuseGroup.add(blownFilamentL, blownFilamentR, intactFilament);

    for (const dx of [-0.21, 0.21]) {
      const capEnd = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.08, 16)),
        trackMat(matChrome.clone()),
      );
      capEnd.rotation.z = Math.PI / 2;
      capEnd.position.set(-0.82 + dx, 0.24, 0.62);
      const clip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, 0.14, 0.18)),
        trackMat(matGold.clone()),
      );
      clip.position.set(-0.82 + dx, 0.2, 0.62);
      fuseGroup.add(capEnd, clip);
    }

    registerPart('psu_fuse', fuseGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        fuseGlassMat.color.setHex(0xe2e8f0);
        fuseGlassMat.opacity = 0.36;
        fuseGlassMat.needsUpdate = true;
        blownFilamentL.visible = false;
        blownFilamentR.visible = false;
        intactFilament.visible = true;
      }
    });

    // 5. Secondary Output Bulged Capacitors
    const outCapGroup = new THREE.Group();
    const blownCapTopTex = trackTex(createCapacitorTopTexture(true, maxAnisotropy));
    const healthyCapTopTex = trackTex(createCapacitorTopTexture(false, maxAnisotropy));
    const outCapTopMats: THREE.MeshStandardMaterial[] = [];
    const outCapDomes: THREE.Mesh[] = [];
    for (const [cx, cz] of [
      [0.85, 0.25],
      [0.85, -0.18],
    ]) {
      const body = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.56, seg)),
        trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x064e3b,
            roughness: 0.38,
            metalness: 0.18,
            clearcoat: 0.3,
          }),
        ),
      );
      body.position.set(cx, 0.42, cz);
      const negStripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, 0.52, 0.03)),
        trackMat(matCeramicWhite.clone()),
      );
      negStripe.position.set(cx + 0.132, 0.42, cz);
      outCapGroup.add(body, negStripe);

      const topMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: blownCapTopTex,
          roughness: 0.5,
          metalness: 0.6,
        }),
      );
      outCapTopMats.push(topMat);
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        topMat,
      );
      dome.position.set(cx, 0.69, cz);
      dome.scale.y = 0.45;
      outCapDomes.push(dome);
      outCapGroup.add(dome);
    }

    registerPart('psu_out_caps', outCapGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        outCapTopMats.forEach((m) => {
          m.map = healthyCapTopTex;
          m.roughness = 0.22;
          m.metalness = 0.9;
          m.needsUpdate = true;
        });
        outCapDomes.forEach((d) => {
          d.scale.y = 0.04;
        });
      }
    });

    // 6. 4 Screws
    const psuScrewGroup = new THREE.Group();
    const psuScrewCoords: Array<[number, number, number]> = [
      [-1.3, 1.04, -1.16],
      [1.3, 1.04, -1.16],
      [-1.3, 1.04, 1.16],
      [1.3, 1.04, 1.16],
    ];
    const psuScrews = psuScrewCoords.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      psuScrewGroup.add(s);
      return s;
    });
    registerPart('psu_screws', psuScrewGroup, [-2.1, 0, 0.8], psuScrews);

    // 7. PSU Steel Top Cover + 120mm Fan + ATX 500W Spec Plate
    const psuCoverGroup = new THREE.Group();
    const coverTop = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(2.82, 0.05, 2.58, 0.09, 0.01, curveSeg)),
      trackMat(matDarkMetal.clone()),
    );
    coverTop.position.y = 1.02;
    psuCoverGroup.add(coverTop);

    const coverSideL = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.05, 0.96, 2.58, 0.01)),
      trackMat(matDarkMetal.clone()),
    );
    coverSideL.position.set(-1.385, 0.54, 0);
    const coverSideR = coverSideL.clone();
    coverSideR.position.x = 1.385;
    psuCoverGroup.add(coverSideL, coverSideR);

    const specLabel = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.16, 0.58)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: trackTex(createPsuSpecLabelTexture(maxAnisotropy)),
          roughness: 0.42,
        }),
      ),
    );
    specLabel.rotation.x = -Math.PI / 2;
    specLabel.position.set(-0.72, 1.048, 0.65);
    psuCoverGroup.add(specLabel);

    const psuFanHub = new THREE.Group();
    psuFanHub.position.set(0.35, 0.98, -0.15);
    for (const r of [0.56, 0.36, 0.16]) {
      const ringGuard = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(r, 0.018, 8, 24)),
        trackMat(matChrome.clone()),
      );
      ringGuard.rotation.x = Math.PI / 2;
      ringGuard.position.set(0.35, 1.05, -0.15);
      psuCoverGroup.add(ringGuard);
    }

    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.02, 0.12)), matDarkPlastic);
      const a = (i / 7) * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28);
      b.rotation.y = -a + 0.35;
      psuFanHub.add(b);
    }
    psuCoverGroup.add(psuFanHub);
    animatedFans.push(psuFanHub);

    registerPart('psu_cover', psuCoverGroup, [2.4, -0.96, 0]);
    attachTestPowerCable([-0.92, 0.36, -1.36], 'z-');
  } else if (deviceId === 'monitor') {
    // 1. Face-Down IPS Bezel Frame + White Optical Diffuser Reflector + eDP Ribbon
    const monFrameGroup = new THREE.Group();
    const monFrame = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.84, 0.12, 2.38, 0.08, 0.014, curveSeg)),
      trackMat(matDarkPlastic.clone()),
    );
    monFrame.position.y = 0.06;
    monFrameGroup.add(monFrame);

    const diffuserTex = trackTex(createMonitorDiffuserTexture(maxAnisotropy));
    const reflectorPan = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.52, 0.03, 2.1)),
      trackMat(new THREE.MeshStandardMaterial({ map: diffuserTex, roughness: 0.48, metalness: 0.05 })),
    );
    reflectorPan.position.y = 0.135;
    monFrameGroup.add(reflectorPan);

    const monPoweredTex = trackTex(createMonitorPoweredScreenTexture(maxAnisotropy));
    const monOffTex = trackTex(createMonitorOffScreenTexture(maxAnisotropy));
    const monFrontScreenMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: monOffTex,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.16,
        metalness: 0.08,
      }),
    );
    const monScreenGeo = trackGeo(new THREE.PlaneGeometry(3.56, 2.12));
    monScreenGeo.rotateX(Math.PI / 2);
    monScreenGeo.rotateY(Math.PI);
    const monFrontScreen = new THREE.Mesh(monScreenGeo, monFrontScreenMat);
    monFrontScreen.position.set(0, -0.004, 0);
    monFrameGroup.add(monFrontScreen);
    poweredDisplayMaterials.push(monFrontScreenMat);
    onPowerDisplay = () => {
      monFrontScreenMat.map = monPoweredTex;
      monFrontScreenMat.emissiveMap = monPoweredTex;
      monFrontScreenMat.emissive.setHex(0xffffff);
      monFrontScreenMat.emissiveIntensity = 1.25;
      monFrontScreenMat.needsUpdate = true;
    };

    const lvdsFlex = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.44, 0.008, 0.42)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.1 })),
    );
    lvdsFlex.position.set(0.95, 0.165, 0.72);
    monFrameGroup.add(lvdsFlex);
    root.add(monFrameGroup);

    // 2. LED Backlight Strips (with aluminum core + optical diffuser lenses + burn ring on #4)
    const ledGroup = new THREE.Group();
    const ledDomeMats: THREE.MeshStandardMaterial[] = [];
    let faultyLedMat: THREE.MeshStandardMaterial | null = null;
    let faultyBurnRing: THREE.Mesh | null = null;

    for (const stripZ of [-0.48, 0.48]) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.15, 0.025, 0.14)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.25 })),
      );
      bar.position.set(0, 0.16, stripZ);
      ledGroup.add(bar);

      for (let i = 0; i < 6; i++) {
        const lx = -1.28 + i * 0.512;
        const isFaultyOne = stripZ > 0 && i === 3;
        const lMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: isFaultyOne ? 0x1c1917 : 0xfef08a,
            emissive: 0xf8fafc,
            emissiveIntensity: 0,
            roughness: 0.14,
            clearcoat: 0.9,
          }),
        );
        ledDomeMats.push(lMat);
        if (isFaultyOne) faultyLedMat = lMat;

        const dome = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.056, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
          lMat,
        );
        dome.position.set(lx, 0.172, stripZ);
        ledGroup.add(dome);

        if (isFaultyOne) {
          const burnRing = new THREE.Mesh(
            trackGeo(new THREE.RingGeometry(0.05, 0.095, 16)),
            trackMat(
              new THREE.MeshBasicMaterial({
                color: 0x451a03,
                side: THREE.DoubleSide,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -1,
              }),
            ),
          );
          burnRing.rotation.x = -Math.PI / 2;
          burnRing.position.set(lx, 0.174, stripZ);
          faultyBurnRing = burnRing;
          ledGroup.add(burnRing);
        }
      }
    }

    registerPart('mon_led_strip', ledGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired' && faultyLedMat) {
        faultyLedMat.color.setHex(0xfef08a);
        faultyLedMat.needsUpdate = true;
        if (faultyBurnRing) faultyBurnRing.visible = false;
      } else if (stage === 'powered') {
        ledDomeMats.forEach((m) => {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 1.6;
        });
      }
    });

    // 3. LIPS Power & LED Driver Board
    const driverGroup = new THREE.Group();
    const lipsTex = trackTex(
      createPcbTexture('amber', 'LIPS POWER & LED DRIVER', maxAnisotropy, [
        '400V_ELCO',
        'BOOST_IC',
        'LED+42V',
        'TRAFO_EE',
        'Y_CAP',
        'PC817',
      ]),
    );
    const lipsBoard = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.18, 0.035, 1.25, 0.05, 0.005, 4)),
      makePcbMat(lipsTex),
    );
    lipsBoard.position.set(-0.95, 0.21, 0);
    driverGroup.add(lipsBoard);

    const lipsCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.36, metalness: 0.2 })),
    );
    lipsCap.rotation.z = Math.PI / 2;
    lipsCap.position.set(-1.12, 0.34, -0.25);
    const lipsTrafo = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.36, 0.18, 0.34, 0.018)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.34 })),
    );
    lipsTrafo.position.set(-0.85, 0.31, 0.18);
    const boostInductor = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.11, 0.042, 8, 16)),
      trackMat(matCopper.clone()),
    );
    boostInductor.rotation.x = Math.PI / 2;
    boostInductor.position.set(-0.62, 0.28, -0.34);
    const driverIc = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.16, 0.024, 0.12, 0.004)),
      trackMat(matChipPackage.clone()),
    );
    driverIc.position.set(-0.56, 0.24, 0.42);
    driverGroup.add(lipsCap, lipsTrafo, boostInductor, driverIc);

    registerPart('mon_driver_board', driverGroup, [0, 0, 0]);

    // 4. HDMI Mainboard & T-Con Timing Controller
    const tconGroup = new THREE.Group();
    const tconTex = trackTex(
      createPcbTexture('green', 'HDMI SCALER + T-CON', maxAnisotropy, [
        'SCALER_IC',
        'SPI_FLASH',
        'LDO_3V3',
        'F1_TCON',
        'HDMI_1',
        'DP_IN',
      ]),
    );
    const tconBoard = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.15, 0.035, 0.95, 0.05, 0.005, 4)),
      makePcbMat(tconTex),
    );
    tconBoard.position.set(0.95, 0.21, 0.12);
    const scalerIc = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.32, 0.035, 0.32, 0.006)),
      trackMat(matChipPackage.clone()),
    );
    scalerIc.position.set(0.95, 0.24, 0.12);
    tconGroup.add(tconBoard, scalerIc);

    for (const px of [0.68, 1.05]) {
      const port = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.24, 0.065, 0.18, 0.008)),
        trackMat(matChrome.clone()),
      );
      port.position.set(px, 0.255, 0.56);
      tconGroup.add(port);
    }

    const monLed = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.04, 12, 12)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 0,
        }),
      ),
    );
    monLed.position.set(1.4, 0.24, 0.48);
    powerLedMaterials.push(monLed.material as THREE.MeshStandardMaterial);
    tconGroup.add(monLed);

    registerPart('mon_tcon', tconGroup, [0, 0, 0]);

    // 5. 6 Rear Screws
    const monScrewGroup = new THREE.Group();
    const monScrewCoords: Array<[number, number, number]> = [
      [-1.72, 0.42, -1.0],
      [0, 0.42, -1.0],
      [1.72, 0.42, -1.0],
      [-1.72, 0.42, 1.0],
      [0, 0.42, 1.0],
      [1.72, 0.42, 1.0],
    ];
    const monScrews = monScrewCoords.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      monScrewGroup.add(s);
      return s;
    });
    registerPart('mon_screws', monScrewGroup, [-2.5, 0, 0.85], monScrews);

    // 6. Contoured Rear Monitor Housing + VESA 100x100 Mount
    const monCoverGroup = new THREE.Group();
    const monBack = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.8, 0.06, 2.34, 0.08, 0.01, curveSeg)),
      trackMat(matDarkPlastic.clone()),
    );
    monBack.position.y = 0.4;
    const vesaHub = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.86, 0.14, 0.86, 0.09, 0.016, 4)),
      trackMat(matDarkMetal.clone()),
    );
    vesaHub.position.y = 0.48;
    monCoverGroup.add(monBack, vesaHub);

    for (const [vx, vz] of [
      [-0.32, -0.32],
      [0.32, -0.32],
      [-0.32, 0.32],
      [0.32, 0.32],
    ]) {
      const brass = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10)),
        trackMat(matGold.clone()),
      );
      brass.position.set(vx, 0.555, vz);
      monCoverGroup.add(brass);
    }
    registerPart('mon_cover', monCoverGroup, [0, -0.34, -2.35]);
    attachTestPowerCable([1.05, 0.255, 0.72], 'z+');
  } else if (deviceId === 'amplifier') {
    // HI-FI STEREO AUDIO AMPLIFIER
    const ampBase = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.24, 0.1, 2.34, 0.06, 0.012, curveSeg)),
      trackMat(matDarkMetal.clone()),
    );
    ampBase.position.y = 0.05;
    root.add(ampBase);

    // Brushed front audio control strip plate
    const faceplateStrip = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(3.16, 0.24, 0.04, 0.008)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: trackTex(createAmpFaceplateTexture(maxAnisotropy)),
          roughness: 0.34,
          metalness: 0.72,
        }),
      ),
    );
    faceplateStrip.position.set(0, 0.22, 1.15);
    root.add(faceplateStrip);

    // EI Power Transformer
    const eiStack = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.88, 0.65, 0.78, 0.03)),
      trackMat(matDarkMetal.clone()),
    );
    eiStack.position.set(-1.02, 0.42, -0.45);
    const eiCoil = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.54, 0.72, 0.84, 0.035)),
      trackMat(matCopper.clone()),
    );
    eiCoil.position.set(-1.02, 0.42, -0.45);
    root.add(eiStack, eiCoil);

    for (const [col, zOff] of [
      [0xef4444, -0.58],
      [0x1e293b, -0.45],
      [0x3b82f6, -0.32],
    ]) {
      const trafoLead = new THREE.Mesh(
        trackGeo(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(-0.62, 0.32, zOff),
              new THREE.Vector3(-0.48, 0.24, zOff),
              new THREE.Vector3(-0.36, 0.17, zOff),
            ]),
            10,
            0.018,
            6,
            false,
          ),
        ),
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })),
      );
      root.add(trafoLead);
    }

    // Main Amplifier PCB + Rectifier Diodes + 5W Ceramic Resistors + Polyester Film Tone Caps
    const ampPcbGroup = new THREE.Group();
    const ampPcbTex = trackTex(
      createPcbTexture('green', 'HI-FI STEREO TDA2030', maxAnisotropy, [
        'TDA2030_L',
        'TDA2030_R',
        'C_4700U',
        '1N5408',
        'R_5W',
        'POT_VOL',
        'RCA_IN',
        'SPK_OUT',
      ]),
    );
    const ampPcb = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(2.02, 0.04, 1.86, 0.05, 0.005, 4)),
      makePcbMat(ampPcbTex),
    );
    ampPcb.position.set(0.42, 0.14, 0.05);
    ampPcbGroup.add(ampPcb);

    for (let d = 0; d < 4; d++) {
      const diode = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10)),
        trackMat(matChipPackage.clone()),
      );
      diode.rotation.z = Math.PI / 2;
      diode.position.set(-0.36, 0.19, -0.78 + d * 0.085);
      ampPcbGroup.add(diode);
    }

    for (const rz of [-0.15, 0.05]) {
      const cementRes = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.24, 0.08, 0.09, 0.008)),
        trackMat(matCeramicWhite.clone()),
      );
      cementRes.position.set(0.35, 0.2, rz);
      ampPcbGroup.add(cementRes);
    }

    for (const fx of [0.22, 0.34, 0.46]) {
      const filmCap = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.07, 0.11, 0.1, 0.012)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.32 })),
      );
      filmCap.position.set(fx, 0.21, 0.38);
      ampPcbGroup.add(filmCap);
    }
    attachPcbUnderside(ampPcbGroup, [0.42, 0.14, 0.05], 2.02, 1.86, 0.12, 'green', 'TDA2030 AMP', [
      { x: 0.57, z: -0.52, addStub: true },
      { x: 0.625, z: -0.52, addStub: true },
      { x: 0.68, z: -0.52, addStub: true },
      { x: 0.735, z: -0.52, addStub: true },
      { x: 0.79, z: -0.52, addStub: true },
      { x: -0.07, z: -0.42, polarity: '-' },
      { x: -0.37, z: -0.42, polarity: '+' },
    ]);
    const ampRig = setupPcbAssembly({
      restingPos: [0.42, 0.14, 0.05],
      openedPos: [0.42, 0.98, 0.05],
      flipAxis: 'z',
      flipSign: 1,
      boardTopY: 0.16,
      boardBottomY: 0.12,
      hasThtParts: true,
      coverPartId: 'amp_cover',
      mountedPartIds: ['amp_filter_caps', 'amp_ic_solder', 'amp_pot'],
    });
    ampRig.content.add(ampPcbGroup);

    // Dual Filter Capacitors 35V 4700uF
    const capGroup = new THREE.Group();
    for (const cz of [-0.42, 0.12]) {
      const cBody = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.64, seg)),
        trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x0f172a,
            roughness: 0.36,
            metalness: 0.25,
            clearcoat: 0.28,
          }),
        ),
      );
      cBody.position.set(-0.22, 0.48, cz);
      const cStripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, 0.6, 0.04)),
        trackMat(matCeramicWhite.clone()),
      );
      cStripe.position.set(-0.01, 0.48, cz);
      const cTop = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.02, seg)),
        trackMat(
          new THREE.MeshStandardMaterial({
            map: trackTex(createCapacitorTopTexture(false, maxAnisotropy)),
            roughness: 0.25,
            metalness: 0.88,
          }),
        ),
      );
      cTop.position.set(-0.22, 0.805, cz);
      capGroup.add(cBody, cStripe, cTop);
    }
    registerPart('amp_filter_caps', capGroup, [0, 0, 0]);

    // IC Power Amp TDA2030 + Finned Heatsink + Cracked Solder Joint Rings
    const icGroup = new THREE.Group();
    const heatsinkSpine = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(1.16, 0.68, 0.08, 0.014)),
      trackMat(matDarkMetal.clone()),
    );
    heatsinkSpine.position.set(0.68, 0.5, -0.62);
    icGroup.add(heatsinkSpine);
    const hsFinCount = isSoftwareGl ? 6 : 10;
    for (let f = 0; f < hsFinCount; f++) {
      const fin = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.03, 0.68, 0.16, 0.006)),
        trackMat(matDarkMetal.clone()),
      );
      fin.position.set(0.14 + (f / (hsFinCount - 1)) * 1.08, 0.5, -0.74);
      icGroup.add(fin);
    }

    const icBody = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.32, 0.34, 0.12, 0.014)),
      trackMat(matChipPackage.clone()),
    );
    icBody.position.set(0.68, 0.36, -0.52);
    const icTab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.16, 0.025)),
      trackMat(matChrome.clone()),
    );
    icTab.position.set(0.68, 0.56, -0.56);
    const icBolt = createScrew(0.68, 0.57, -0.52);
    icBolt.rotation.x = Math.PI / 2;
    icGroup.add(icBody, icTab, icBolt);

    const solderJointMats: THREE.MeshStandardMaterial[] = [];
    const crackRings: THREE.Mesh[] = [];
    for (let i = -2; i <= 2; i++) {
      const pin = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8)),
        trackMat(matChrome.clone()),
      );
      pin.position.set(0.68 + i * 0.055, 0.2, -0.52);
      icGroup.add(pin);

      const padMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x78716c,
          roughness: 0.88,
          metalness: 0.2,
          clearcoat: 0,
        }),
      );
      solderJointMats.push(padMat);
      const pad = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.048, 12)), padMat);
      pad.position.set(0.68 + i * 0.055, 0.175, -0.52);
      icGroup.add(pad);

      const crack = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.028, 0.006, 6, 12)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x1c1917 })),
      );
      crack.rotation.x = Math.PI / 2;
      crack.position.set(0.68 + i * 0.055, 0.184, -0.52);
      crackRings.push(crack);
      icGroup.add(crack);
    }

    const ampLed = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.042, 12, 12)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 0,
        }),
      ),
    );
    ampLed.position.set(1.22, 0.22, 0.82);
    powerLedMaterials.push(ampLed.material as THREE.MeshStandardMaterial);
    icGroup.add(ampLed);

    registerPart('amp_ic_solder', icGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        solderJointMats.forEach((m) => {
          m.color.setHex(0xe2e8f0);
          m.roughness = 0.08;
          m.metalness = 0.96;
          if ((m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
            (m as THREE.MeshPhysicalMaterial).clearcoat = 0.85;
          }
          m.needsUpdate = true;
        });
        crackRings.forEach((c) => {
          c.visible = false;
        });
      }
    });

    // Potentiometers + Knurled Aluminum Knobs + Red/White RCA Jacks
    const potGroup = new THREE.Group();
    const potOxideMats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < 3; i++) {
      const px = -0.15 + i * 0.45;
      const housing = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 16)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x848b79,
            roughness: 0.72,
            metalness: 0.55,
          }),
        ),
      );
      housing.position.set(px, 0.24, 0.78);
      potOxideMats.push(housing.material as THREE.MeshStandardMaterial);

      const hexNut = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 6)),
        trackMat(matGold.clone()),
      );
      hexNut.rotation.x = Math.PI / 2;
      hexNut.position.set(px, 0.26, 0.87);

      const knob = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.1, 0.105, 0.22, 18)),
        trackMat(matAluminum.clone()),
      );
      knob.rotation.x = Math.PI / 2;
      knob.position.set(px, 0.26, 1.0);

      const knobIndicator = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.018, 0.055, 0.025)),
        trackMat(matChipPackage.clone()),
      );
      knobIndicator.position.set(px, 0.34, 1.08);
      potGroup.add(housing, hexNut, knob, knobIndicator);
    }

    for (const [rx, col] of [
      [1.05, 0xef4444],
      [1.24, 0xf8fafc],
    ]) {
      const rcaInsulator = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.18, 14)),
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: 0.15 })),
      );
      rcaInsulator.rotation.x = Math.PI / 2;
      rcaInsulator.position.set(rx, 0.24, 0.92);
      const rcaCollar = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.048, 0.012, 8, 14)),
        trackMat(matGold.clone()),
      );
      rcaCollar.position.set(rx, 0.24, 1.02);
      potGroup.add(rcaInsulator, rcaCollar);
    }

    registerPart('amp_pot', potGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        potOxideMats.forEach((m) => {
          m.color.setHex(0xcbd5e1);
          m.roughness = 0.24;
          m.metalness = 0.92;
          m.needsUpdate = true;
        });
      }
    });

    // Screws
    const ampScrewGroup = new THREE.Group();
    const ampScrewCoords: Array<[number, number, number]> = [
      [-1.48, 0.92, -1.04],
      [0, 0.92, -1.04],
      [1.48, 0.92, -1.04],
      [-1.48, 0.92, 1.04],
      [0, 0.92, 1.04],
      [1.48, 0.92, 1.04],
    ];
    const ampScrews = ampScrewCoords.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      ampScrewGroup.add(s);
      return s;
    });
    registerPart('amp_screws', ampScrewGroup, [-2.3, 0, 0.8], ampScrews);

    // Amplifier Aluminum Top Cover
    const ampCoverGroup = new THREE.Group();
    const ampTop = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.24, 0.05, 2.34, 0.06, 0.008, curveSeg)),
      trackMat(matAluminum.clone()),
    );
    ampTop.position.y = 0.9;
    ampCoverGroup.add(ampTop);
    for (let i = -3; i <= 3; i++) {
      const vent = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 0.055, 0.045)),
        trackMat(matChipPackage.clone()),
      );
      vent.position.set(0.45, 0.903, -0.35 + i * 0.1);
      ampCoverGroup.add(vent);
    }
    registerPart('amp_cover', ampCoverGroup, [2.45, -0.84, 0]);
    attachTestPowerCable([0, 0.18, -1.35], 'z-');
  } else if (deviceId === 'powerbank') {
    // 1. Base Powerbank Lower Shell & Front LED Gauge Window
    const pbBaseGroup = new THREE.Group();
    const pbLowerBody = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.38, 0.24, 2.22, 0.14, 0.014, curveSeg)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.18 })),
    );
    pbLowerBody.position.y = 0.12;
    pbBaseGroup.add(pbLowerBody);

    const sideCheckBtn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.055, 0.16)),
      trackMat(matAluminum.clone()),
    );
    sideCheckBtn.position.set(0.7, 0.22, -0.58);
    pbBaseGroup.add(sideCheckBtn);

    // 4-Bar Capacity LEDs
    for (let i = 0; i < 4; i++) {
      const led = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.055, 0.02, 0.032)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x38bdf8,
            emissiveIntensity: 0,
            roughness: 0.2,
          }),
        ),
      );
      led.position.set(-0.36 + i * 0.095, 0.245, -0.96);
      powerLedMaterials.push(led.material as THREE.MeshStandardMaterial);
      pbBaseGroup.add(led);
    }
    // 4 Internal Frame Screw Bosses inside Lower Shell
    for (const [bx, bz] of [
      [-0.58, -0.96],
      [0.58, -0.96],
      [-0.58, 0.96],
      [0.58, 0.96],
    ]) {
      const boss = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10)),
        trackMat(matDarkPlastic.clone()),
      );
      boss.position.set(bx, 0.20, bz);
      pbBaseGroup.add(boss);
    }
    root.add(pbBaseGroup);

    // 2. BMS & PD Boost Converter PCB + Dual USB-A Outputs
    const pbPcbGroup = new THREE.Group();
    const pbPcbTex = trackTex(
      createPcbTexture('green', 'PB-20K PD22.5W BMS', maxAnisotropy, [
        'IP5328P',
        'DW01A',
        'B+',
        'B-',
        'L1_4R7',
        'USBA1',
        'USBA2',
      ]),
    );
    const pbPcb = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.16, 0.035, 0.44, 0.04, 0.004, 4)),
      makePcbMat(pbPcbTex),
    );
    pbPcb.position.set(0, 0.255, -0.72);
    pbPcbGroup.add(pbPcb);

    const boostInductor = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.2, 0.095, 0.2, 0.016)),
      trackMat(matDarkMetal.clone()),
    );
    boostInductor.position.set(-0.28, 0.315, -0.68);
    const pdChip = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.14, 0.025, 0.14, 0.004)),
      trackMat(matChipPackage.clone()),
    );
    pdChip.position.set(0.02, 0.285, -0.66);
    const dwChip = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.11, 0.022, 0.08, 0.004)),
      trackMat(matChipPackage.clone()),
    );
    dwChip.position.set(-0.46, 0.282, -0.58);
    pbPcbGroup.add(boostInductor, pdChip, dwChip);

    // Dual USB-A Metal Sockets
    for (const ux of [-0.42, -0.1]) {
      const usbShell = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.24, 0.11, 0.22, 0.01)),
        trackMat(matChrome.clone()),
      );
      usbShell.position.set(ux, 0.32, -0.84);
      const usbTongue = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.18, 0.025, 0.18, 0.004)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })),
      );
      usbTongue.position.set(ux, 0.32, -0.86);
      pbPcbGroup.add(usbShell, usbTongue);
    }

    // B- (silver, -0.36) and B+ (copper, +0.02) Flat Solder Pads on BMS PCB
    const pbPadNeg = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.12, 0.012, 0.09, 0.003)),
      trackMat(matChrome.clone()),
    );
    pbPadNeg.position.set(-0.36, 0.275, -0.44);
    const pbPadPos = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.12, 0.012, 0.09, 0.003)),
      trackMat(matCopper.clone()),
    );
    pbPadPos.position.set(0.02, 0.275, -0.44);
    pbPcbGroup.add(pbPadNeg, pbPadPos);
    attachPcbUnderside(pbPcbGroup, [0, 0.255, -0.72], 1.16, 0.44, 0.237, 'green', 'PB-20K BMS', [
      { x: -0.36, z: -0.54, polarity: '-' },
      { x: 0.02, z: -0.54, polarity: '+' },
    ]);
    registerPart('pb_bms_pcb', pbPcbGroup, [0, 0, 0]);
    setupPcbAssembly({
      restingPos: [0, 0.255, -0.72],
      openedPos: [0, 0.72, -0.72],
      flipAxis: 'z',
      flipSign: 1,
      boardTopY: 0.273,
      boardBottomY: 0.237,
      hasThtParts: false,
      coverPartId: 'pb_cover',
      mountedPartIds: ['pb_bms_pcb', 'pb_usbc_port'],
    });

    // 3. USB-C PD Port Board (with cleanable green oxidation crust + GND/VBUS pads)
    const pbPortGroup = new THREE.Group();
    const portSub = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.32, 0.032, 0.22, 0.025, 0.004, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 })),
    );
    portSub.position.set(0.24, 0.26, -0.82);
    const usbcShell = new THREE.Mesh(
      trackGeo(createPillBarGeo(0.2, 0.082, 0.18, 4)),
      trackMat(matChrome.clone()),
    );
    usbcShell.position.set(0.24, 0.31, -0.86);
    const usbcPins = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.018, 0.14)),
      trackMat(matCopper.clone()),
    );
    usbcPins.position.set(0.24, 0.31, -0.88);
    const pbGndPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.012, 0.05)),
      trackMat(matChrome.clone()),
    );
    pbGndPad.position.set(0.16, 0.278, -0.80);
    const pbVbusPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.012, 0.05)),
      trackMat(matGold.clone()),
    );
    pbVbusPad.position.set(0.32, 0.278, -0.80);
    const pbOxideMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.19, 0.036, 0.12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.92, transparent: true, opacity: 0.92 })),
    );
    pbOxideMesh.position.set(0.24, 0.32, -0.88);
    pbPortGroup.add(portSub, usbcShell, usbcPins, pbGndPad, pbVbusPad, pbOxideMesh);
    registerPart('pb_usbc_port', pbPortGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        pbOxideMesh.visible = false;
      }
    });

    // 4. Twin Stacked 20,000mAh Li-Po Pouch Battery Pack (Swollen -> Healthy)
    const pbBattGroup = new THREE.Group();
    const pbBattMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.58,
        metalness: 0.42,
      }),
    );
    const pbPouchBody = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.12, 0.2, 1.32, 0.08, 0.02, curveSeg)),
      pbBattMat,
    );
    pbPouchBody.scale.y = 1.24;
    pbPouchBody.position.set(0, 0.35, 0.32);

    const pbLabelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.48 }),
    );
    const pbLabel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.76, 0.012, 0.84)),
      pbLabelMat,
    );
    pbLabel.position.set(0, 0.475, 0.32);

    const pbNickelNeg = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.012, 0.28)),
      trackMat(matChrome.clone()),
    );
    pbNickelNeg.position.set(-0.36, 0.289, -0.34);
    const pbNickelPos = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.012, 0.28)),
      trackMat(matCopper.clone()),
    );
    pbNickelPos.position.set(0.02, 0.289, -0.34);

    const pbDisconnectBadge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.022, 0.06)),
      trackMat(matChipPackage.clone()),
    );
    pbDisconnectBadge.position.set(-0.17, 0.295, -0.38);

    pbBattGroup.add(pbPouchBody, pbLabel, pbNickelNeg, pbNickelPos, pbDisconnectBadge);
    registerPart('pb_battery', pbBattGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        pbDisconnectBadge.position.z = -0.32;
      } else if (stage === 'repaired') {
        pbPouchBody.scale.y = 1.0;
        pbPouchBody.position.y = 0.32;
        pbLabel.position.y = 0.428;
        pbBattMat.color.setHex(0x94a3b8);
        pbLabelMat.color.setHex(0x0ea5e9);
        pbDisconnectBadge.position.z = -0.38;
      }
    });

    // 5. Internal Frame Screws (underneath cover, y = 0.255) & Top Cover Shell
    const pbScrewGroup = new THREE.Group();
    const pbScrewCoords: Array<[number, number, number]> = [
      [-0.58, 0.255, -0.96],
      [0.58, 0.255, -0.96],
      [-0.58, 0.255, 0.96],
      [0.58, 0.255, 0.96],
    ];
    const pbScrews = pbScrewCoords.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      pbScrewGroup.add(s);
      return s;
    });
    registerPart('pb_screws', pbScrewGroup, [-1.55, 0, 0.55], pbScrews);

    const pbCoverGroup = new THREE.Group();
    const pbTopShell = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.38, 0.14, 2.22, 0.14, 0.015, curveSeg)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.22 })),
    );
    pbTopShell.position.y = 0.49;
    const pbGlossStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.01, 0.12)),
      trackMat(new THREE.MeshPhysicalMaterial({ color: 0x020617, roughness: 0.08, clearcoat: 1 })),
    );
    pbGlossStrip.position.set(-0.22, 0.562, -0.94);
    pbCoverGroup.add(pbTopShell, pbGlossStrip);
    registerPart('pb_cover', pbCoverGroup, [1.85, -0.45, 0]);
    attachTestPowerCable([0.24, 0.31, -1.16], 'z-');
  } else if (deviceId === 'inverter') {
    // 1. Extruded Base Chassis, 12V Battery Terminals, 220V AC Socket & Cooling Fan
    const invBaseGroup = new THREE.Group();
    const invTray = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(2.44, 0.14, 2.02, 0.08, 0.012, curveSeg)),
      trackMat(matDarkMetal.clone()),
    );
    invTray.position.y = 0.07;
    invBaseGroup.add(invTray);

    for (const sx of [-1.2, 1.2]) {
      const sideWall = new THREE.Mesh(
        trackGeo(createChamferedBlockGeo(0.06, 0.72, 2.02, 0.012)),
        trackMat(matAluminum.clone()),
      );
      sideWall.position.set(sx, 0.42, 0);
      invBaseGroup.add(sideWall);
    }

    // 12V Red (+) and Black (-) Battery Binding Posts
    for (const [bx, col] of [
      [-0.78, 0xdc2626],
      [-0.36, 0x0f172a],
    ]) {
      const postBase = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.22, 14)),
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.38 })),
      );
      postBase.rotation.x = Math.PI / 2;
      postBase.position.set(bx, 0.38, 1.06);
      const brassNut = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 6)),
        trackMat(matGold.clone()),
      );
      brassNut.rotation.x = Math.PI / 2;
      brassNut.position.set(bx, 0.38, 1.18);
      invBaseGroup.add(postBase, brassNut);
    }

    // 220V AC Universal Output Socket + Rocker Switch
    const acFace = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.68, 0.48, 0.08, 0.018)),
      trackMat(matDarkPlastic.clone()),
    );
    acFace.position.set(0.62, 0.42, 1.01);
    const acRecess = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.42, 0.36, 0.04, 0.012)),
      trackMat(matChipPackage.clone()),
    );
    acRecess.position.set(0.62, 0.42, 1.045);
    invBaseGroup.add(acFace, acRecess);

    const pwrRocker = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.14, 0.2, 0.06, 0.01)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })),
    );
    pwrRocker.position.set(0.1, 0.42, 1.01);
    invBaseGroup.add(pwrRocker);

    // Rear Cooling Fan Housing + Spinning Blades
    const fanShroud = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.62, 0.56, 0.08, 0.018)),
      trackMat(matDarkPlastic.clone()),
    );
    fanShroud.position.set(0, 0.42, -1.0);
    invBaseGroup.add(fanShroud);

    const invFanHub = new THREE.Group();
    invFanHub.position.set(0, 0.42, -0.92);
    invFanHub.rotation.x = Math.PI / 2;
    const invHubCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 12)),
      trackMat(matChipPackage.clone()),
    );
    invFanHub.add(invHubCore);
    for (let i = 0; i < 7; i++) {
      const blade = new THREE.Mesh(
        trackGeo(createPillBarGeo(0.22, 0.018, 0.075, 3)),
        trackMat(matDarkPlastic.clone()),
      );
      const a = (i / 7) * Math.PI * 2;
      blade.position.set(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
      blade.rotation.y = -a + 0.3;
      invFanHub.add(blade);
    }
    invBaseGroup.add(invFanHub);
    animatedFans.push(invFanHub);
    root.add(invBaseGroup);

    // 2. Main PCB & Step-Up Ferrite Transformer
    const invTrafoGroup = new THREE.Group();
    const invPcbTex = trackTex(
      createPcbTexture('green', 'INV-1000W 12V->220V', maxAnisotropy, [
        'SG3525',
        'IRFZ44N',
        'F30A',
        'EE42',
        'HV400V',
        'AC220V',
      ]),
    );
    const invPcb = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(2.18, 0.04, 1.76, 0.05, 0.005, 4)),
      makePcbMat(invPcbTex),
    );
    invPcb.position.set(0, 0.16, 0);
    invTrafoGroup.add(invPcb);

    const stepUpCore = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.56, 0.44, 0.48, 0.025)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.36 })),
    );
    stepUpCore.position.set(0.06, 0.4, 0.16);
    const stepUpCap = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.62, 0.12, 0.54, 0.018)),
      trackMat(matChipPackage.clone()),
    );
    stepUpCap.position.set(0.06, 0.64, 0.16);
    const pwmIc = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.22, 0.045, 0.12, 0.006)),
      trackMat(matChipPackage.clone()),
    );
    pwmIc.position.set(-0.08, 0.2, 0.66);

    const invLed = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.04, 12, 12)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 0,
        }),
      ),
    );
    invLed.position.set(0.25, 0.52, 0.96);
    powerLedMaterials.push(invLed.material as THREE.MeshStandardMaterial);
    invTrafoGroup.add(stepUpCore, stepUpCap, pwmIc, invLed);
    attachPcbUnderside(invTrafoGroup, [0, 0.16, 0], 2.18, 1.76, 0.14, 'green', 'INV-1000W', [
      { x: -0.88, z: 0.44, addStub: true },
      { x: -0.62, z: 0.44, addStub: true },
      { x: 0.44, z: -0.48, addStub: true },
      { x: 0.54, z: -0.48, addStub: true },
      { x: 0.72, z: -0.48, addStub: true },
      { x: 0.82, z: -0.48, addStub: true },
      { x: -0.46, z: -0.32, polarity: '-' },
      { x: -0.72, z: -0.32, polarity: '+' },
    ]);
    registerPart('inv_trafo', invTrafoGroup, [0, 0, 0]);
    setupPcbAssembly({
      restingPos: [0, 0.16, 0],
      openedPos: [0, 0.96, 0],
      flipAxis: 'z',
      flipSign: 1,
      boardTopY: 0.18,
      boardBottomY: 0.14,
      hasThtParts: true,
      coverPartId: 'inv_cover',
      mountedPartIds: ['inv_trafo', 'inv_hv_cap', 'inv_fuse', 'inv_mosfet'],
    });

    // 3. 400V DC Bus Capacitor
    const invHvGroup = new THREE.Group();
    const invHvBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.54, seg)),
      trackMat(new THREE.MeshPhysicalMaterial({ color: 0x1e3a8a, roughness: 0.32, metalness: 0.2, clearcoat: 0.3 })),
    );
    invHvBody.position.set(-0.59, 0.45, -0.32);
    const invHvTop = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.165, 0.165, 0.015, seg)),
      trackMat(matAluminum.clone()),
    );
    invHvTop.position.set(-0.59, 0.725, -0.32);
    const invHvStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.045, 0.5, 0.03)),
      trackMat(matCeramicWhite.clone()),
    );
    invHvStripe.position.set(-0.42, 0.45, -0.32);
    invHvGroup.add(invHvBody, invHvTop, invHvStripe);
    registerPart('inv_hv_cap', invHvGroup, [0, 0, 0]);

    // 4. 30A Input Glass/Blade Fuse
    const invFuseGroup = new THREE.Group();
    const invFuseGlass = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 12)),
      trackMat(new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.25, transparent: true, opacity: 0.65 })),
    );
    invFuseGlass.rotation.z = Math.PI / 2;
    invFuseGlass.position.set(-0.75, 0.28, 0.44);
    const invFuseWireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 }));
    const invFuseWire = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6)),
      invFuseWireMat,
    );
    invFuseWire.rotation.z = Math.PI / 2;
    invFuseWire.position.set(-0.75, 0.28, 0.44);
    invFuseGroup.add(invFuseGlass, invFuseWire);
    for (const fx of [-0.88, -0.62]) {
      const clip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.14, 0.1)), trackMat(matChrome.clone()));
      clip.position.set(fx, 0.25, 0.44);
      invFuseGroup.add(clip);
    }
    registerPart('inv_fuse', invFuseGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        invFuseWireMat.color.setHex(0xe2e8f0);
        invFuseWireMat.metalness = 0.9;
        invFuseWireMat.roughness = 0.15;
      }
    });

    // 5. Primary IRFZ44N MOSFET Bank + Heatsink Rail
    const invMosfetGroup = new THREE.Group();
    const fetHeatRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.76, 0.44, 0.1)),
      trackMat(matAluminum.clone()),
    );
    fetHeatRail.position.set(0.63, 0.4, -0.58);
    invMosfetGroup.add(fetHeatRail);

    const fetBodyMats: THREE.MeshStandardMaterial[] = [];
    const fetScorchMeshes: THREE.Mesh[] = [];
    for (const fx of [0.49, 0.77]) {
      const fetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.78 }));
      fetBodyMats.push(fetMat);
      const fetBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.22, 0.08)), fetMat);
      fetBody.position.set(fx, 0.32, -0.49);
      const fetTab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.1, 0.02)), trackMat(matChrome.clone()));
      fetTab.position.set(fx, 0.47, -0.51);
      const scorch = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.015, 12)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x090d16, transparent: true, opacity: 0.85 })),
      );
      scorch.rotation.x = Math.PI / 2;
      scorch.position.set(fx, 0.31, -0.445);
      fetScorchMeshes.push(scorch);
      invMosfetGroup.add(fetBody, fetTab, scorch);

      for (let l = -1; l <= 1; l++) {
        const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6)), trackMat(matChrome.clone()));
        leg.position.set(fx + l * 0.045, 0.2, -0.49);
        invMosfetGroup.add(leg);
      }
    }
    registerPart('inv_mosfet', invMosfetGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        fetBodyMats.forEach((m) => {
          m.color.setHex(0x0f172a);
          m.roughness = 0.35;
        });
        fetScorchMeshes.forEach((s) => {
          s.visible = false;
        });
      }
    });

    // 6. Screws & Aluminum Heatsink Top Cover
    const invScrewGroup = new THREE.Group();
    const invScrewCoords: Array<[number, number, number]> = [
      [-1.1, 0.82, -0.88],
      [0, 0.82, -0.88],
      [1.1, 0.82, -0.88],
      [-1.1, 0.82, 0.88],
      [0, 0.82, 0.88],
      [1.1, 0.82, 0.88],
    ];
    const invScrews = invScrewCoords.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      invScrewGroup.add(s);
      return s;
    });
    registerPart('inv_screws', invScrewGroup, [-2.1, 0, 0.7], invScrews);

    const invCoverGroup = new THREE.Group();
    const invTopPlate = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(2.44, 0.06, 2.02, 0.08, 0.008, curveSeg)),
      trackMat(matAluminum.clone()),
    );
    invTopPlate.position.y = 0.8;
    invCoverGroup.add(invTopPlate);
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.1, 0.025, 0.045)),
        trackMat(matDarkMetal.clone()),
      );
      fin.position.set(0, 0.84, i * 0.16);
      invCoverGroup.add(fin);
    }
    registerPart('inv_cover', invCoverGroup, [2.35, -0.76, 0]);
    attachTestPowerCable([-0.56, 0.38, 1.15], 'z+');
  } else {
    // adapter (Dual Output 12V & 5V SMPS Brick)
    const adpBaseGroup = new THREE.Group();
    const adpTray = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(2.08, 0.18, 1.24, 0.12, 0.012, curveSeg)),
      trackMat(matDarkPlastic.clone()),
    );
    adpTray.position.y = 0.09;
    adpBaseGroup.add(adpTray);

    // AC C8 Figure-8 Mains Inlet
    const acInlet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.24, 0.36)),
      trackMat(matChipPackage.clone()),
    );
    acInlet.position.set(-1.02, 0.28, 0);
    adpBaseGroup.add(acInlet);

    // Dual DC Output Leads (12V & 5V grommets)
    for (const [oz, col] of [
      [-0.24, 0xfacc15],
      [0.24, 0xef4444],
    ]) {
      const grommet = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 12)),
        trackMat(matChipPackage.clone()),
      );
      grommet.rotation.z = Math.PI / 2;
      grommet.position.set(1.06, 0.24, oz);
      const cord = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.45, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })),
      );
      cord.rotation.z = Math.PI / 2;
      cord.position.set(1.28, 0.24, oz);
      adpBaseGroup.add(grommet, cord);
    }
    root.add(adpBaseGroup);

    // 2. Main Dual-Rail SMPS PCB
    const adpPcbGroup = new THREE.Group();
    const adpPcbTex = trackTex(
      createPcbTexture('amber', 'DUAL-12V5A-5V3A', maxAnisotropy, [
        'UC3842',
        'EE25',
        'PC817',
        '12V_OUT',
        '5V_OUT',
        '400V_HV',
      ]),
    );
    const adpPcb = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.86, 0.038, 1.02, 0.05, 0.004, 4)),
      makePcbMat(adpPcbTex),
    );
    adpPcb.position.set(0, 0.19, 0);
    adpPcbGroup.add(adpPcb);

    const smpsTrafo = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.42, 0.36, 0.4, 0.024)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.34 })),
    );
    smpsTrafo.position.set(-0.1, 0.38, 0);
    const opto = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.09, 0.06, 0.08, 0.006)),
      trackMat(matChipPackage.clone()),
    );
    opto.position.set(-0.08, 0.24, 0.36);
    const outChoke = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.11, 0.042, 8, 16)),
      trackMat(matCopper.clone()),
    );
    outChoke.position.set(0.44, 0.32, 0.28);

    const adpLed = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.036, 12, 12)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 0,
        }),
      ),
    );
    adpLed.position.set(0.84, 0.42, 0.42);
    powerLedMaterials.push(adpLed.material as THREE.MeshStandardMaterial);
    adpPcbGroup.add(smpsTrafo, opto, outChoke, adpLed);
    attachPcbUnderside(adpPcbGroup, [0, 0.19, 0], 1.86, 1.02, 0.171, 'amber', 'DUAL SMPS', [
      { x: 0.52, z: 0.28, polarity: '+', addStub: true },
      { x: 0.74, z: 0.28, polarity: '-', addStub: true },
      { x: 0.52, z: -0.18, polarity: '+', addStub: true },
      { x: 0.74, z: -0.18, polarity: '-', addStub: true },
      { x: 0.16, z: -0.34, addStub: true },
      { x: 0.24, z: -0.34, addStub: true },
      { x: 0.32, z: -0.34, addStub: true },
      { x: -0.53, z: -0.18, polarity: '-' },
      { x: -0.73, z: -0.18, polarity: '+' },
    ]);
    registerPart('adp_pcb', adpPcbGroup, [0, 0, 0]);
    setupPcbAssembly({
      restingPos: [0, 0.19, 0],
      openedPos: [0, 0.84, 0],
      flipAxis: 'z',
      flipSign: 1,
      boardTopY: 0.209,
      boardBottomY: 0.171,
      hasThtParts: true,
      coverPartId: 'adp_cover',
      mountedPartIds: ['adp_pcb', 'adp_hv_cap', 'adp_out_caps', 'adp_rectifier'],
    });

    // 3. Primary 400V 100uF Bulk Cap (with white - stripe on +X side)
    const adpHvGroup = new THREE.Group();
    const adpHvBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.42, seg)),
      trackMat(new THREE.MeshPhysicalMaterial({ color: 0x1e3a8a, roughness: 0.34 })),
    );
    adpHvBody.position.set(-0.63, 0.41, -0.18);
    const adpHvTop = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.015, seg)),
      trackMat(matAluminum.clone()),
    );
    adpHvTop.position.set(-0.63, 0.625, -0.18);
    const adpHvStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.38, 0.026)),
      trackMat(matCeramicWhite.clone()),
    );
    adpHvStripe.position.set(-0.50, 0.41, -0.18);
    adpHvGroup.add(adpHvBody, adpHvTop, adpHvStripe);
    registerPart('adp_hv_cap', adpHvGroup, [0, 0, 0]);

    // 4. Bulged Secondary 12V & 5V Output Electrolytic Caps (white - stripe on +X side)
    const adpCapGroup = new THREE.Group();
    const adpCapTops: THREE.Mesh[] = [];
    const adpCapBodies: THREE.MeshStandardMaterial[] = [];
    for (const cz of [0.28, -0.18]) {
      const cMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.36 }));
      adpCapBodies.push(cMat);
      const cBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.34, seg)), cMat);
      cBody.position.set(0.63, 0.37, cz);
      const cStripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.032, 0.3, 0.024)),
        trackMat(matCeramicWhite.clone()),
      );
      cStripe.position.set(0.732, 0.37, cz);
      const cTop = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.102, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45)),
        trackMat(matAluminum.clone()),
      );
      cTop.position.set(0.63, 0.51, cz);
      adpCapTops.push(cTop);
      adpCapGroup.add(cBody, cStripe, cTop);
    }
    registerPart('adp_out_caps', adpCapGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        adpCapBodies.forEach((m) => m.color.setHex(0x15803d));
        adpCapTops.forEach((t) => {
          t.scale.y = 0.18;
          t.position.y = 0.54;
        });
      }
    });

    // 5. Dual Schottky Barrier Rectifier on Heatsink Tab
    const adpRectGroup = new THREE.Group();
    const secHs = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.32, 0.34, 0.05, 0.008)),
      trackMat(matAluminum.clone()),
    );
    secHs.position.set(0.24, 0.37, -0.4);
    const rectMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.78 }));
    const rectBody = new THREE.Mesh(
      trackGeo(createChamferedBlockGeo(0.18, 0.2, 0.08, 0.012)),
      rectMat,
    );
    rectBody.position.set(0.24, 0.32, -0.34);
    const rectScorch = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.015, 12)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x090d16, transparent: true, opacity: 0.85 })),
    );
    rectScorch.rotation.x = Math.PI / 2;
    rectScorch.position.set(0.24, 0.32, -0.295);
    adpRectGroup.add(secHs, rectBody, rectScorch);
    for (let l = -1; l <= 1; l++) {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.11, 6)), trackMat(matChrome.clone()));
      leg.position.set(0.24 + l * 0.05, 0.21, -0.34);
      adpRectGroup.add(leg);
    }
    registerPart('adp_rectifier', adpRectGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        rectMat.color.setHex(0x0f172a);
        rectMat.roughness = 0.35;
        rectScorch.visible = false;
      }
    });

    // 6. Screws & Plastic Top Enclosure
    const adpScrewGroup = new THREE.Group();
    const adpScrewCoords: Array<[number, number, number]> = [
      [-0.88, 0.67, -0.48],
      [0.88, 0.67, -0.48],
      [-0.88, 0.67, 0.48],
      [0.88, 0.67, 0.48],
    ];
    const adpScrews = adpScrewCoords.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      adpScrewGroup.add(s);
      return s;
    });
    registerPart('adp_screws', adpScrewGroup, [-1.8, 0, 0.55], adpScrews);

    const adpCoverGroup = new THREE.Group();
    const adpTopShell = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(2.08, 0.48, 1.24, 0.12, 0.014, curveSeg)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.44, metalness: 0.12 })),
    );
    adpTopShell.position.y = 0.41;
    adpCoverGroup.add(adpTopShell);
    registerPart('adp_cover', adpCoverGroup, [2.1, -0.45, 0]);
    attachTestPowerCable([-1.08, 0.28, 0], 'x-');
  }

  // Reparent PCB-mounted interactive part groups into pcbAssembly.content while keeping local (0,0,0) coordinates intact
  if (pcbAssembly) {
    for (const partId of pcbAssembly.mountedPartIds) {
      const node = parts.get(partId);
      if (node) {
        pcbAssembly.content.add(node.group);
      }
    }
  }

  return {
    root,
    parts,
    interactiveMeshes,
    animatedFans,
    powerLedMaterials,
    poweredDisplayMaterials,
    pcbAssembly,
    isBackDisplayPhone,
    onPowerDisplay,
    onPowerButtonPress,
    setGlueProgress,
    setTestCableState,
    setBrokenTraceState,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };

  function matDarkSteel() {
    return trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.86, roughness: 0.3 }));
  }
}
