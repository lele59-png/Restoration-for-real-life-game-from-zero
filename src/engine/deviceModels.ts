import * as THREE from 'three';
import { DeviceId } from '../types/repair';
import { DEVICE_CASES } from '../data/devices';
import {
  createBrushedMetalTexture,
  createCapacitorTopTexture,
  createPcbTexture,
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

export interface BuiltDeviceAssembly {
  root: THREE.Group;
  parts: Map<string, InteractivePartNode>;
  interactiveMeshes: THREE.Object3D[];
  animatedFans: THREE.Object3D[];
  powerLedMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export function buildDeviceModel(
  deviceId: DeviceId,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): BuiltDeviceAssembly {
  const root = new THREE.Group();
  const parts = new Map<string, InteractivePartNode>();
  const interactiveMeshes: THREE.Object3D[] = [];
  const animatedFans: THREE.Object3D[] = [];
  const powerLedMaterials: THREE.MeshStandardMaterial[] = [];

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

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

  // Shared realistic metals & plastics
  const brushedSilverTex = trackTex(createBrushedMetalTexture('#94a3b8', maxAnisotropy));
  const brushedDarkTex = trackTex(createBrushedMetalTexture('#334155', maxAnisotropy));

  const matChrome = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.18 }),
  );
  const matCopper = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd97745, metalness: 0.92, roughness: 0.24 }),
  );
  const matGold = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.95, roughness: 0.2 }),
  );
  const matDarkPlastic = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.06, roughness: 0.78 }),
  );
  const matChipPackage = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.12, roughness: 0.68 }),
  );
  const matAluminum = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb8c4d4,
      map: brushedSilverTex,
      metalness: 0.86,
      roughness: 0.34,
    }),
  );
  const matDarkMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      map: brushedDarkTex,
      metalness: 0.82,
      roughness: 0.38,
    }),
  );

  // Helper to create a realistic Phillips screw head + shaft
  const screwGeoShaft = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10));
  const screwGeoHead = trackGeo(new THREE.CylinderGeometry(0.062, 0.055, 0.028, 12));
  const screwCrossGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.008, 0.016));
  const createScrew = (x: number, y: number, z: number): THREE.Group => {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    const shaft = new THREE.Mesh(screwGeoShaft, matChrome.clone());
    trackMat(shaft.material as THREE.Material);
    shaft.position.y = -0.04;
    const head = new THREE.Mesh(screwGeoHead, matChrome.clone());
    trackMat(head.material as THREE.Material);
    const c1 = new THREE.Mesh(screwCrossGeo, matChipPackage);
    c1.position.y = 0.014;
    const c2 = new THREE.Mesh(screwCrossGeo, matChipPackage);
    c2.position.y = 0.014;
    c2.rotation.y = Math.PI / 2;
    sg.add(shaft, head, c1, c2);
    return sg;
  };

  if (deviceId === 'smartphone') {
    // 1. Aluminum unibody chassis frame (grounded at y=0)
    const frameGroup = new THREE.Group();
    const frameBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.72, 0.11, 3.25)),
      trackMat(matAluminum.clone()),
    );
    frameBase.position.y = 0.055;
    frameGroup.add(frameBase);

    // Camera bump housing on frame
    const camBump = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.62, 0.04, 0.68)),
      trackMat(matDarkMetal.clone()),
    );
    camBump.position.set(-0.46, 0.12, -1.16);
    frameGroup.add(camBump);
    root.add(frameGroup);

    // 2. Main Logic Board (Dark matte PCB)
    const pcbGroup = new THREE.Group();
    const smPcbTex = trackTex(createPcbTexture('dark', '5G-MAINBOARD REV3.2', maxAnisotropy));
    const pcbMat = trackMat(
      new THREE.MeshStandardMaterial({ map: smPcbTex, roughness: 0.65, metalness: 0.12 }),
    );
    const pcb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.03, 1.55)), pcbMat);
    pcb.position.set(0.36, 0.125, -0.58);
    pcbGroup.add(pcb);

    const socShield = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.045, 0.56)),
      trackMat(matAluminum.clone()),
    );
    socShield.position.set(0.36, 0.155, -0.45);
    pcbGroup.add(socShield);

    const pmicChip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.025, 0.22)),
      trackMat(matChipPackage.clone()),
    );
    pmicChip.position.set(0.36, 0.15, -0.92);
    pcbGroup.add(pmicChip);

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
    powerLed.position.set(0.12, 0.155, -1.2);
    powerLedMaterials.push(powerLed.material as THREE.MeshStandardMaterial);
    pcbGroup.add(powerLed);

    registerPart('sm_mainboard', pcbGroup, [0, 0, 0]);

    // 3. Li-Po Battery Pack + FPC Flex
    const batGroup = new THREE.Group();
    const batLabel = trackTex(
      createWarningLabelTexture(
        'LI-POLYMER BATTERY',
        '3.85V · 4500mAh · 17.3Wh',
        'PERINGATAN: Jangan tertusuk / ditekuk',
        '#1e293b',
        '#f59e0b',
        maxAnisotropy,
      ),
    );
    const batMat = trackMat(
      new THREE.MeshStandardMaterial({ map: batLabel, roughness: 0.52, metalness: 0.18 }),
    );
    const batBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.085, 1.82)), batMat);
    batBody.position.set(-0.34, 0.15, 0.12);
    batGroup.add(batBody);

    const kaptonStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.88, 0.015, 0.16)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.25,
          metalness: 0.1,
          transparent: true,
          opacity: 0.85,
        }),
      ),
    );
    kaptonStrip.position.set(-0.34, 0.195, -0.7);
    batGroup.add(kaptonStrip);

    const fpcFlex = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.012, 0.12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4, metalness: 0.3 })),
    );
    fpcFlex.position.set(0.08, 0.17, -0.68);
    batGroup.add(fpcFlex);

    registerPart('sm_battery', batGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        fpcFlex.position.y = 0.24;
        fpcFlex.rotation.z = 0.18;
      } else if (stage === 'repaired') {
        fpcFlex.position.y = 0.17;
        fpcFlex.rotation.z = 0;
        batMat.color.setHex(0xffffff);
        kaptonStrip.material.color.setHex(0xf59e0b);
      }
    });

    // 4. USB-C Daughterboard & Flex
    const usbGroup = new THREE.Group();
    const usbPcbTex = trackTex(createPcbTexture('green', 'USB-C VBUS', maxAnisotropy));
    const usbMat = trackMat(
      new THREE.MeshStandardMaterial({ map: usbPcbTex, roughness: 0.65, metalness: 0.15 }),
    );
    const usbBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.032, 0.42)), usbMat);
    usbBoard.position.set(0.02, 0.128, 1.32);
    usbGroup.add(usbBoard);

    const usbPort = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.065, 0.22)),
      trackMat(matChrome.clone()),
    );
    usbPort.position.set(0, 0.145, 1.52);
    usbGroup.add(usbPort);

    // Corrosion crust indicator on USB-C pins (fades when cleaned)
    const corrosionMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x84cc16,
        roughness: 0.92,
        metalness: 0.05,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const corrosionSpot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.02, 0.16)),
      corrosionMat,
    );
    corrosionSpot.position.set(0, 0.165, 1.35);
    usbGroup.add(corrosionSpot);

    registerPart('sm_usbc_board', usbGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        corrosionSpot.visible = false;
      }
    });

    // 5. Screws (6 micro screws)
    const screwGroup = new THREE.Group();
    const screwCoords: Array<[number, number, number]> = [
      [-0.72, 0.21, -1.42],
      [0.72, 0.21, -1.42],
      [-0.72, 0.21, 0.0],
      [0.72, 0.21, 0.0],
      [-0.72, 0.21, 1.42],
      [0.72, 0.21, 1.42],
    ];
    const screws = screwCoords.map(([x, y, z]) => {
      const s = createScrew(x, y, z);
      screwGroup.add(s);
      return s;
    });
    registerPart('sm_screws', screwGroup, [-1.95, 0, -1.1], screws);

    // 6. Rear Glass Back Panel + Triple Camera Rings
    const coverGroup = new THREE.Group();
    const backGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        metalness: 0.15,
        roughness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const backGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.04, 3.18)), backGlassMat);
    backGlass.position.y = 0.23;
    coverGroup.add(backGlass);

    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.045, 20)),
        trackMat(matDarkMetal.clone()),
      );
      ring.position.set(-0.46 + (i === 2 ? 0.24 : 0), 0.255, -1.28 + (i === 1 ? 0.26 : i === 2 ? 0.13 : 0));
      coverGroup.add(ring);
    }
    registerPart('sm_backcover', coverGroup, [2.35, -0.18, 0]);
  } else if (deviceId === 'laptop') {
    // 1. Brushed Aluminum Bottom Chassis Base
    const chassisGroup = new THREE.Group();
    const chassisBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.8, 0.12, 2.55)),
      trackMat(matDarkMetal.clone()),
    );
    chassisBase.position.y = 0.06;
    chassisGroup.add(chassisBase);
    root.add(chassisGroup);

    // 2. Motherboard PCB (always visible inside)
    const lpPcbTex = trackTex(createPcbTexture('green', 'ULTRABOOK-MB REV2.1', maxAnisotropy));
    const mbMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.3, 0.035, 1.5)),
      trackMat(new THREE.MeshStandardMaterial({ map: lpPcbTex, roughness: 0.65, metalness: 0.15 })),
    );
    mbMesh.position.set(0, 0.138, -0.36);
    root.add(mbMesh);

    // RAM & NVMe SSD accent details
    const ramStick = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.95, 0.03, 0.34)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.2 })),
    );
    ramStick.position.set(-0.95, 0.17, -0.15);
    root.add(ramStick);

    const nvmeSsd = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.88, 0.025, 0.26)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.2 })),
    );
    nvmeSsd.position.set(1.02, 0.17, 0.05);
    root.add(nvmeSsd);

    // 3. CPU/GPU Silicon Die + Thermal Paste Layer
    const cpuGroup = new THREE.Group();
    const cpuSub = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.66, 0.03, 0.56)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.6, metalness: 0.1 })),
    );
    cpuSub.position.set(-0.15, 0.165, -0.42);
    cpuGroup.add(cpuSub);

    const dryPasteTex = trackTex(createThermalPasteTexture('dry', maxAnisotropy));
    const cleanPasteTex = trackTex(createThermalPasteTexture('clean', maxAnisotropy));
    const freshPasteTex = trackTex(createThermalPasteTexture('fresh', maxAnisotropy));

    const dieMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: dryPasteTex,
        roughness: 0.85,
        metalness: 0.15,
      }),
    );
    const cpuDie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.025, 0.28)), dieMat);
    cpuDie.position.set(-0.15, 0.19, -0.42);
    cpuGroup.add(cpuDie);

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
        dieMat.roughness = 0.15;
        dieMat.metalness = 0.85;
        dieMat.needsUpdate = true;
      } else if (stage === 'repaired') {
        dieMat.map = freshPasteTex;
        dieMat.roughness = 0.35;
        dieMat.metalness = 0.45;
        dieMat.needsUpdate = true;
      }
    });

    // 4. Blower Fan (with animated impeller & removable dust clump!)
    const fanGroup = new THREE.Group();
    const fanHousing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.11, 24)),
      trackMat(matDarkPlastic.clone()),
    );
    fanHousing.position.set(0.95, 0.19, -0.62);
    fanGroup.add(fanHousing);

    const impeller = new THREE.Group();
    impeller.position.set(0.95, 0.25, -0.62);
    const hub = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16)),
      trackMat(matDarkMetal.clone()),
    );
    impeller.add(hub);
    const bladeGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.015, 0.06));
    for (let i = 0; i < 11; i++) {
      const blade = new THREE.Mesh(bladeGeo, matDarkPlastic);
      const ang = (i / 11) * Math.PI * 2;
      blade.position.set(Math.cos(ang) * 0.25, 0, Math.sin(ang) * 0.25);
      blade.rotation.y = -ang + 0.45;
      impeller.add(blade);
    }
    fanGroup.add(impeller);
    animatedFans.push(impeller);

    // Dust buildup inside blower fan
    const dustClump = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.28, 0.075, 8, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.96, metalness: 0 })),
    );
    dustClump.rotation.x = Math.PI / 2;
    dustClump.position.set(0.95, 0.26, -0.62);
    fanGroup.add(dustClump);

    registerPart('lp_fan', fanGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        dustClump.visible = false;
      }
    });

    // 5. Dual Copper Heatpipes & Fin Array
    const hsGroup = new THREE.Group();
    const coldPlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.48)),
      trackMat(matCopper.clone()),
    );
    coldPlate.position.set(-0.15, 0.23, -0.42);
    hsGroup.add(coldPlate);

    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.25, -0.42),
      new THREE.Vector3(0.28, 0.25, -0.58),
      new THREE.Vector3(0.86, 0.24, -0.92),
    ]);
    const pipe1 = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(pipeCurve, 18, 0.045, 10, false)),
      trackMat(matCopper.clone()),
    );
    hsGroup.add(pipe1);

    const pipe2 = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(pipeCurve, 18, 0.04, 10, false)),
      trackMat(matCopper.clone()),
    );
    pipe2.position.z = 0.1;
    hsGroup.add(pipe2);

    const finBlock = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.9, 0.09, 0.24)),
      trackMat(matAluminum.clone()),
    );
    finBlock.position.set(0.85, 0.23, -1.0);
    hsGroup.add(finBlock);

    registerPart('lp_heatsink', hsGroup, [-1.9, 0.2, -1.35]);

    // 6. Internal Battery Pack
    const lpBatGroup = new THREE.Group();
    const lpBatTex = trackTex(
      createWarningLabelTexture(
        '3-CELL LI-ION BATTERY',
        '11.4V · 54Wh · 4730mAh',
        'Lepas soket baterai sebelum servis!',
        '#0f172a',
        '#38bdf8',
        maxAnisotropy,
      ),
    );
    const lpBat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 0.1, 0.72)),
      trackMat(new THREE.MeshStandardMaterial({ map: lpBatTex, roughness: 0.55, metalness: 0.1 })),
    );
    lpBat.position.set(0, 0.17, 0.78);
    lpBatGroup.add(lpBat);

    const lpBatPlug = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.12)),
      trackMat(matDarkPlastic.clone()),
    );
    lpBatPlug.position.set(-0.35, 0.19, 0.36);
    lpBatGroup.add(lpBatPlug);

    registerPart('lp_battery', lpBatGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        lpBatPlug.position.z = 0.48;
      } else if (stage === 'repaired') {
        lpBatPlug.position.z = 0.36;
      }
    });

    // 7. Bottom Screws (8 screws)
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

    // 8. Bottom Cover Panel
    const lpCoverGroup = new THREE.Group();
    const lpCover = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.76, 0.045, 2.5)),
      trackMat(matAluminum.clone()),
    );
    lpCover.position.y = 0.295;
    lpCoverGroup.add(lpCover);

    // Intake vent grille strips
    for (let i = -3; i <= 3; i++) {
      const slot = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.8, 0.05, 0.04)),
        trackMat(matChipPackage.clone()),
      );
      slot.position.set(0.9, 0.298, -0.62 + i * 0.08);
      lpCoverGroup.add(slot);
    }
    registerPart('lp_cover', lpCoverGroup, [0, -0.22, -2.4]);
  } else if (deviceId === 'psu') {
    // 1. Lower PSU Steel Tray
    const psuBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.8, 0.08, 2.55)),
      trackMat(matDarkMetal.clone()),
    );
    psuBase.position.y = 0.04;
    root.add(psuBase);

    // 2. Main Power PCB + Switching Transformer + Secondary Heatsinks
    const pcbGroup = new THREE.Group();
    const psuPcbTex = trackTex(createPcbTexture('amber', 'ATX-500W SMPS PRIMARY/SEC', maxAnisotropy));
    const psuPcb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.55, 0.04, 2.3)),
      trackMat(new THREE.MeshStandardMaterial({ map: psuPcbTex, roughness: 0.68, metalness: 0.1 })),
    );
    psuPcb.position.set(0, 0.12, 0);
    pcbGroup.add(psuPcb);

    // Yellow Kapton Switching Transformer
    const trafoCore = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.62, 0.68, 0.56)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.1 })),
    );
    trafoCore.position.set(0.05, 0.48, -0.1);
    pcbGroup.add(trafoCore);

    const ferriteTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.68, 0.14, 0.62)),
      trackMat(matChipPackage.clone()),
    );
    ferriteTop.position.set(0.05, 0.85, -0.1);
    pcbGroup.add(ferriteTop);

    // Finned Aluminum Heatsinks
    for (let side of [-0.42, 0.52]) {
      const hs = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.72, 1.35)),
        trackMat(matAluminum.clone()),
      );
      hs.position.set(side, 0.5, -0.15);
      pcbGroup.add(hs);
    }

    // Green Status LED on secondary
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

    registerPart('psu_pcb', pcbGroup, [0, 0, 0]);

    // 3. Primary 400V 470uF High-Voltage Capacitor
    const hvGroup = new THREE.Group();
    const hvBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.78, 22)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.42, metalness: 0.22 })),
    );
    hvBody.position.set(-0.82, 0.53, -0.45);
    hvGroup.add(hvBody);

    const hvTop = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 22)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: trackTex(createCapacitorTopTexture(false, maxAnisotropy)),
          roughness: 0.28,
          metalness: 0.85,
        }),
      ),
    );
    hvTop.position.set(-0.82, 0.925, -0.45);
    hvGroup.add(hvTop);

    // Warning stripe
    const hvStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.04)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })),
    );
    hvStripe.position.set(-0.82, 0.53, -0.22);
    hvGroup.add(hvStripe);
    registerPart('psu_hv_cap', hvGroup, [0, 0, 0]);

    // 4. Glass Fuse F1 (250V 5A)
    const fuseGroup = new THREE.Group();
    const fuseGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x334155, // charred smoky glass when blown!
        roughness: 0.2,
        metalness: 0.1,
        transparent: true,
        opacity: 0.75,
      }),
    );
    const fuseTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 16)),
      fuseGlassMat,
    );
    fuseTube.rotation.z = Math.PI / 2;
    fuseTube.position.set(-0.82, 0.24, 0.62);
    fuseGroup.add(fuseTube);

    for (const dx of [-0.21, 0.21]) {
      const capEnd = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.08, 16)),
        trackMat(matChrome.clone()),
      );
      capEnd.rotation.z = Math.PI / 2;
      capEnd.position.set(-0.82 + dx, 0.24, 0.62);
      fuseGroup.add(capEnd);
    }

    registerPart('psu_fuse', fuseGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        fuseGlassMat.color.setHex(0xe2e8f0);
        fuseGlassMat.opacity = 0.42;
        fuseGlassMat.needsUpdate = true;
      }
    });

    // 5. Secondary Output Electrolytic Capacitors (2x bulging blown caps!)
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
        trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.56, 20)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.45, metalness: 0.2 })),
      );
      body.position.set(cx, 0.42, cz);
      outCapGroup.add(body);

      // Bulging dome top (flattens when replaced!)
      const topMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: blownCapTopTex,
          roughness: 0.5,
          metalness: 0.6,
        }),
      );
      outCapTopMats.push(topMat);
      const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), topMat);
      dome.position.set(cx, 0.69, cz);
      dome.scale.y = 0.45;
      outCapDomes.push(dome);
      outCapGroup.add(dome);
    }

    registerPart('psu_out_caps', outCapGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired') {
        outCapTopMats.forEach((m) => {
          m.map = healthyCapTopTex;
          m.roughness = 0.24;
          m.metalness = 0.88;
          m.needsUpdate = true;
        });
        outCapDomes.forEach((d) => {
          d.scale.y = 0.04; // flat healthy aluminum vent top!
        });
      }
    });

    // 6. Screws (4 steel cover screws)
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

    // 7. Perforated PSU Steel Top Cover + 120mm Fan + Warning Label
    const psuCoverGroup = new THREE.Group();
    const coverTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.82, 0.05, 2.58)),
      trackMat(matDarkMetal.clone()),
    );
    coverTop.position.y = 1.02;
    psuCoverGroup.add(coverTop);

    const coverSideL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.96, 2.58)),
      trackMat(matDarkMetal.clone()),
    );
    coverSideL.position.set(-1.385, 0.54, 0);
    const coverSideR = coverSideL.clone();
    coverSideR.position.x = 1.385;
    psuCoverGroup.add(coverSideL, coverSideR);

    const warnLabel = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.1, 0.55)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: trackTex(
            createWarningLabelTexture(
              'PERHATIAN 400V DC',
              'AC INPUT: 220-240V ~ 5A',
              'Discharge elco primer sebelum servis!',
              '#1e293b',
              '#ef4444',
              maxAnisotropy,
            ),
          ),
          roughness: 0.45,
        }),
      ),
    );
    warnLabel.rotation.x = -Math.PI / 2;
    warnLabel.position.set(-0.72, 1.048, 0.65);
    psuCoverGroup.add(warnLabel);

    // 120mm Fan mounted under PSU top cover
    const psuFanHub = new THREE.Group();
    psuFanHub.position.set(0.35, 0.98, -0.15);
    const ringGuard = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.55, 0.03, 10, 28)),
      trackMat(matChrome.clone()),
    );
    ringGuard.rotation.x = Math.PI / 2;
    ringGuard.position.set(0.35, 1.05, -0.15);
    psuCoverGroup.add(ringGuard);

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
  } else if (deviceId === 'monitor') {
    // 1. Monitor Front Panel Frame & Aluminum Backplate (face-down on mat)
    const monFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.8, 0.12, 2.35)),
      trackMat(matDarkPlastic.clone()),
    );
    monFrame.position.y = 0.06;
    root.add(monFrame);

    const reflectorPan = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.5, 0.03, 2.08)),
      trackMat(matAluminum.clone()),
    );
    reflectorPan.position.y = 0.135;
    root.add(reflectorPan);

    // 2. LED Backlight Strips (2 bars x 6 LEDs = 12 LEDs)
    const ledGroup = new THREE.Group();
    const ledDomeMats: THREE.MeshStandardMaterial[] = [];
    let faultyLedMat: THREE.MeshStandardMaterial | null = null;

    for (const stripZ of [-0.48, 0.48]) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.15, 0.025, 0.14)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.2 })),
      );
      bar.position.set(0, 0.16, stripZ);
      ledGroup.add(bar);

      for (let i = 0; i < 6; i++) {
        const lx = -1.28 + i * 0.512;
        const isFaultyOne = stripZ > 0 && i === 3; // LED #4 on bottom strip is blown!
        const lMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: isFaultyOne ? 0x292524 : 0xfef08a,
            emissive: 0xf8fafc,
            emissiveIntensity: 0,
            roughness: 0.2,
            metalness: 0.1,
          }),
        );
        ledDomeMats.push(lMat);
        if (isFaultyOne) faultyLedMat = lMat;

        const dome = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.055, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
          lMat,
        );
        dome.position.set(lx, 0.172, stripZ);
        ledGroup.add(dome);
      }
    }

    registerPart('mon_led_strip', ledGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'repaired' && faultyLedMat) {
        faultyLedMat.color.setHex(0xfef08a);
        faultyLedMat.needsUpdate = true;
      } else if (stage === 'powered') {
        ledDomeMats.forEach((m) => {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 1.6;
        });
      }
    });

    // 3. LIPS Power & LED Driver Board
    const driverGroup = new THREE.Group();
    const lipsTex = trackTex(createPcbTexture('amber', 'LIPS POWER & LED DRIVER', maxAnisotropy));
    const lipsBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.18, 0.035, 1.25)),
      trackMat(new THREE.MeshStandardMaterial({ map: lipsTex, roughness: 0.65, metalness: 0.12 })),
    );
    lipsBoard.position.set(-0.95, 0.21, 0);
    driverGroup.add(lipsBoard);

    const lipsCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4, metalness: 0.2 })),
    );
    lipsCap.rotation.z = Math.PI / 2;
    lipsCap.position.set(-1.12, 0.34, -0.25);
    driverGroup.add(lipsCap);

    const lipsTrafo = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.36, 0.18, 0.34)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 })),
    );
    lipsTrafo.position.set(-0.85, 0.31, 0.18);
    driverGroup.add(lipsTrafo);

    registerPart('mon_driver_board', driverGroup, [0, 0, 0]);

    // 4. Mainboard HDMI & T-Con Logic Board
    const tconGroup = new THREE.Group();
    const tconTex = trackTex(createPcbTexture('green', 'HDMI MAIN + T-CON', maxAnisotropy));
    const tconBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.15, 0.035, 0.95)),
      trackMat(new THREE.MeshStandardMaterial({ map: tconTex, roughness: 0.65, metalness: 0.14 })),
    );
    tconBoard.position.set(0.95, 0.21, 0.12);
    tconGroup.add(tconBoard);

    const scalerIc = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.03, 0.32)),
      trackMat(matChipPackage.clone()),
    );
    scalerIc.position.set(0.95, 0.24, 0.12);
    tconGroup.add(scalerIc);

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

    // 5. Screws (6 screws)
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

    // 6. Rear Monitor Housing + VESA Mount
    const monCoverGroup = new THREE.Group();
    const monBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.78, 0.06, 2.32)),
      trackMat(matDarkPlastic.clone()),
    );
    monBack.position.y = 0.4;
    monCoverGroup.add(monBack);

    const vesaHub = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.85, 0.14, 0.85)),
      trackMat(matDarkMetal.clone()),
    );
    vesaHub.position.y = 0.48;
    monCoverGroup.add(vesaHub);
    registerPart('mon_cover', monCoverGroup, [0, -0.34, -2.35]);
  } else {
    // AMPLIFIER AUDIO HI-FI
    const ampBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 0.1, 2.3)),
      trackMat(matDarkMetal.clone()),
    );
    ampBase.position.y = 0.05;
    root.add(ampBase);

    // EI Power Transformer (Copper coil + Steel laminations)
    const eiStack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.88, 0.65, 0.78)),
      trackMat(matDarkMetal.clone()),
    );
    eiStack.position.set(-1.02, 0.42, -0.45);
    const eiCoil = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.54, 0.72, 0.84)),
      trackMat(matCopper.clone()),
    );
    eiCoil.position.set(-1.02, 0.42, -0.45);
    root.add(eiStack, eiCoil);

    // Main Amplifier PCB
    const ampPcbTex = trackTex(createPcbTexture('green', 'HI-FI STEREO TDA2030', maxAnisotropy));
    const ampPcb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.0, 0.04, 1.85)),
      trackMat(new THREE.MeshStandardMaterial({ map: ampPcbTex, roughness: 0.65, metalness: 0.12 })),
    );
    ampPcb.position.set(0.42, 0.14, 0.05);
    root.add(ampPcb);

    // Dual Filter Capacitors 35V 4700uF
    const capGroup = new THREE.Group();
    for (const cz of [-0.42, 0.12]) {
      const cBody = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.64, 20)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.25 })),
      );
      cBody.position.set(-0.22, 0.48, cz);
      const cTop = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20)),
        trackMat(
          new THREE.MeshStandardMaterial({
            map: trackTex(createCapacitorTopTexture(false, maxAnisotropy)),
            roughness: 0.25,
            metalness: 0.88,
          }),
        ),
      );
      cTop.position.set(-0.22, 0.805, cz);
      capGroup.add(cBody, cTop);
    }
    registerPart('amp_filter_caps', capGroup, [0, 0, 0]);

    // IC Power Amp TDA2030 + Heatsink + Cracked Solder Joint Pads
    const icGroup = new THREE.Group();
    const ampHeatsink = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.15, 0.68, 0.22)),
      trackMat(matDarkMetal.clone()),
    );
    ampHeatsink.position.set(0.68, 0.5, -0.68);
    icGroup.add(ampHeatsink);

    const icBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.12)),
      trackMat(matChipPackage.clone()),
    );
    icBody.position.set(0.68, 0.36, -0.52);
    icGroup.add(icBody);

    // 5 visible pins & solder pads (dull cracked initially -> bright shiny solder after reflow!)
    const solderJointMats: THREE.MeshStandardMaterial[] = [];
    for (let i = -2; i <= 2; i++) {
      const pin = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8)),
        trackMat(matChrome.clone()),
      );
      pin.position.set(0.68 + i * 0.055, 0.2, -0.52);
      icGroup.add(pin);

      const padMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x78716c, // dull oxidized cold joint
          roughness: 0.88,
          metalness: 0.2,
        }),
      );
      solderJointMats.push(padMat);
      const pad = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.045, 12)), padMat);
      pad.position.set(0.68 + i * 0.055, 0.175, -0.52);
      icGroup.add(pad);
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
          m.roughness = 0.12;
          m.metalness = 0.96;
          m.needsUpdate = true;
        });
      }
    });

    // Potentiometers (Volume/Bass/Treble) + RCA Jacks
    const potGroup = new THREE.Group();
    const potOxideMats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < 3; i++) {
      const px = -0.15 + i * 0.45;
      const housing = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 16)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x848b79, // slightly oxidized casing
            roughness: 0.72,
            metalness: 0.55,
          }),
        ),
      );
      housing.position.set(px, 0.24, 0.78);
      potOxideMats.push(housing.material as THREE.MeshStandardMaterial);

      const knob = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 18)),
        trackMat(matAluminum.clone()),
      );
      knob.rotation.x = Math.PI / 2;
      knob.position.set(px, 0.26, 0.98);
      potGroup.add(housing, knob);
    }

    // Red & White RCA Jacks
    for (const [rx, col] of [
      [1.05, 0xef4444],
      [1.24, 0xf8fafc],
    ]) {
      const rca = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.2, 14)),
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.2 })),
      );
      rca.rotation.x = Math.PI / 2;
      rca.position.set(rx, 0.24, 0.92);
      potGroup.add(rca);
    }

    registerPart('amp_pot', potGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        potOxideMats.forEach((m) => {
          m.color.setHex(0xcbd5e1);
          m.roughness = 0.25;
          m.metalness = 0.9;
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
      trackGeo(new THREE.BoxGeometry(3.22, 0.05, 2.32)),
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
  }

  return {
    root,
    parts,
    interactiveMeshes,
    animatedFans,
    powerLedMaterials,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
