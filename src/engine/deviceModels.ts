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

function createRoundedSlabGeo(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevelSize = 0.01,
  curveSegments = 6,
): THREE.BufferGeometry {
  const hw = Math.max(0.05, width / 2 - bevelSize);
  const hd = Math.max(0.05, depth / 2 - bevelSize);
  const r = Math.min(radius, hw * 0.45, hd * 0.45);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const extrudeDepth = Math.max(0.005, height - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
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

  const seg = isSoftwareGl ? 10 : 20;
  const curveSeg = isSoftwareGl ? 4 : 8;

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
  const matCeramicWhite = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.04, roughness: 0.65 }),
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
  const screwGeoShaft = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10));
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
    // 1. Rounded CNC Aluminum Unibody Frame + Graphite Sheet + Side Buttons + Coax Cable
    const frameGroup = new THREE.Group();
    const frameBase = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.74, 0.11, 3.28, 0.18, 0.016, curveSeg)),
      trackMat(matAluminum.clone()),
    );
    frameBase.position.y = 0.055;
    frameGroup.add(frameBase);

    // Inner midframe recess & black graphite thermal pad under battery bay
    const graphitePad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.96, 0.012, 2.02)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.55, metalness: 0.25 })),
    );
    graphitePad.position.set(-0.34, 0.106, 0.08);
    frameGroup.add(graphitePad);

    // Side Volume & Power buttons + SIM tray slot
    for (const [bz, blen] of [
      [-0.62, 0.28],
      [-0.24, 0.16],
    ]) {
      const btn = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.035, 0.038, blen)),
        trackMat(matDarkMetal.clone()),
      );
      btn.position.set(0.87, 0.06, bz);
      frameGroup.add(btn);
    }
    const simTray = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.025, 0.036, 0.34)),
      trackMat(matDarkMetal.clone()),
    );
    simTray.position.set(-0.87, 0.06, 0.55);
    frameGroup.add(simTray);

    // Rear Camera Module housing + 3 optical lens sensors
    const camBump = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.64, 0.045, 0.72, 0.1, 0.008, curveSeg)),
      trackMat(matDarkMetal.clone()),
    );
    camBump.position.set(-0.46, 0.12, -1.16);
    frameGroup.add(camBump);

    const lensGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.2,
        roughness: 0.08,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.18,
      }),
    );
    for (const [cx, cz] of [
      [-0.56, -1.32],
      [-0.56, -1.04],
      [-0.3, -1.18],
    ]) {
      const camHousing = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 16)),
        trackMat(matChipPackage.clone()),
      );
      camHousing.position.set(cx, 0.145, cz);
      const camGlass = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.045, 16)),
        lensGlassMat,
      );
      camGlass.position.set(cx, 0.148, cz);
      frameGroup.add(camHousing, camGlass);
    }

    // Coaxial RF antenna cable routing from mainboard to sub-board
    const coaxCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.7, 0.125, -0.35),
      new THREE.Vector3(0.76, 0.12, 0.35),
      new THREE.Vector3(0.72, 0.12, 0.95),
      new THREE.Vector3(0.5, 0.13, 1.24),
    ]);
    const coaxCable = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(coaxCurve, 18, 0.012, 6, false)),
      trackMat(matDarkPlastic.clone()),
    );
    frameGroup.add(coaxCable);

    root.add(frameGroup);

    // 2. Main Logic Board (Dark matte PCB + EMI Shield + PMIC + Chokes + B2B Connectors)
    const pcbGroup = new THREE.Group();
    const smPcbTex = trackTex(createPcbTexture('dark', '5G-MAINBOARD REV3.2', maxAnisotropy));
    const pcbMat = trackMat(
      new THREE.MeshStandardMaterial({ map: smPcbTex, roughness: 0.65, metalness: 0.12 }),
    );
    const pcb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.03, 1.56)), pcbMat);
    pcb.position.set(0.36, 0.125, -0.58);
    pcbGroup.add(pcb);

    const socShield = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.44, 0.045, 0.56)),
      trackMat(matAluminum.clone()),
    );
    socShield.position.set(0.36, 0.155, -0.45);
    pcbGroup.add(socShield);

    const nandShield = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.34, 0.036, 0.3)),
      trackMat(matDarkMetal.clone()),
    );
    nandShield.position.set(0.36, 0.15, 0.02);
    pcbGroup.add(nandShield);

    // PMIC + Surrounding Buck Inductors
    const pmicChip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.026, 0.22)),
      trackMat(matChipPackage.clone()),
    );
    pmicChip.position.set(0.36, 0.15, -0.92);
    pcbGroup.add(pmicChip);

    for (const [lx, lz] of [
      [0.2, -0.84],
      [0.2, -1.0],
      [0.54, -0.92],
    ]) {
      const inductor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.09, 0.03, 0.09)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.35 })),
      );
      inductor.position.set(lx, 0.15, lz);
      pcbGroup.add(inductor);
    }

    // Gold B2B Socket on Mainboard for Battery FPC
    const b2bSocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.022, 0.16)),
      trackMat(matGold.clone()),
    );
    b2bSocket.position.set(0.18, 0.148, -0.68);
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
    powerLed.position.set(0.12, 0.155, -1.2);
    powerLedMaterials.push(powerLed.material as THREE.MeshStandardMaterial);
    pcbGroup.add(powerLed);

    registerPart('sm_mainboard', pcbGroup, [0, 0, 0]);

    // 3. Li-Po Battery Pack + BMS Kapton Strip + Pull Tab + Articulated FPC Flex
    const batGroup = new THREE.Group();
    const batLabel = trackTex(
      createWarningLabelTexture(
        'LI-POLYMER BATTERY',
        '3.85V · 4500mAh · 17.3Wh',
        'Lepas soket FPC lebih dulu sebelum servis',
        '#1e293b',
        '#f59e0b',
        maxAnisotropy,
      ),
    );
    const batMat = trackMat(
      new THREE.MeshStandardMaterial({ map: batLabel, roughness: 0.52, metalness: 0.18 }),
    );
    const batBody = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(0.86, 0.085, 1.82, 0.06, 0.01, curveSeg)),
      batMat,
    );
    batBody.position.set(-0.34, 0.15, 0.12);
    batGroup.add(batBody);

    // Pull-tab adhesive strip peeking at bottom of battery
    const pullTab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.008, 0.14)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })),
    );
    pullTab.position.set(-0.34, 0.125, 1.06);
    batGroup.add(pullTab);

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

    const fpcFlex = new THREE.Group();
    fpcFlex.position.set(0.08, 0.17, -0.68);
    const flexRibbon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.01, 0.11)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4, metalness: 0.3 })),
    );
    const flexPlug = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.018, 0.14)),
      trackMat(matGold.clone()),
    );
    flexPlug.position.set(0.11, -0.006, 0);
    fpcFlex.add(flexRibbon, flexPlug);
    batGroup.add(fpcFlex);

    registerPart('sm_battery', batGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        fpcFlex.position.y = 0.245;
        fpcFlex.rotation.z = 0.22;
      } else if (stage === 'repaired') {
        fpcFlex.position.y = 0.17;
        fpcFlex.rotation.z = 0;
        batMat.color.setHex(0xffffff);
        kaptonStrip.material.color.setHex(0xf59e0b);
      }
    });

    // 4. USB-C Daughterboard + Metal Receptacle Shell + Loudspeaker Box + Corrosion Crust
    const usbGroup = new THREE.Group();
    const usbPcbTex = trackTex(createPcbTexture('green', 'USB-C VBUS + MIC', maxAnisotropy));
    const usbMat = trackMat(
      new THREE.MeshStandardMaterial({ map: usbPcbTex, roughness: 0.65, metalness: 0.15 }),
    );
    const usbBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.032, 0.42)), usbMat);
    usbBoard.position.set(0.02, 0.128, 1.32);
    usbGroup.add(usbBoard);

    const usbPortShell = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.068, 0.22)),
      trackMat(matChrome.clone()),
    );
    usbPortShell.position.set(0, 0.148, 1.52);
    usbGroup.add(usbPortShell);

    const usbTongue = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.018, 0.14)),
      trackMat(matDarkPlastic.clone()),
    );
    usbTongue.position.set(0, 0.148, 1.59);
    usbGroup.add(usbTongue);

    // Loudspeaker module beside USB-C port
    const speakerBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.34)),
      trackMat(matDarkPlastic.clone()),
    );
    speakerBox.position.set(-0.46, 0.15, 1.32);
    usbGroup.add(speakerBox);

    // Corrosion crust indicator on USB-C pins (fades when cleaned)
    const corrosionMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x84cc16,
        roughness: 0.92,
        metalness: 0.05,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const corrosionSpot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.022, 0.18)),
      corrosionMat,
    );
    corrosionSpot.position.set(0, 0.17, 1.36);
    usbGroup.add(corrosionSpot);

    registerPart('sm_usbc_board', usbGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean' || stage === 'repaired') {
        corrosionSpot.visible = false;
      }
    });

    // 5. Midframe Screws (6 micro screws)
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

    // 6. Rear Tempered Glass Back Panel + Wireless Charging Coil + Triple Camera Bezels
    const coverGroup = new THREE.Group();
    const backGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        metalness: 0.14,
        roughness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const backGlass = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(1.68, 0.04, 3.2, 0.16, 0.008, curveSeg)),
      backGlassMat,
    );
    backGlass.position.y = 0.23;
    coverGroup.add(backGlass);

    // Copper Wireless Charging Qi Coil embedded inside back glass
    const qiCoil = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.42, 0.025, 8, seg + 6)),
      trackMat(matCopper.clone()),
    );
    qiCoil.rotation.x = Math.PI / 2;
    qiCoil.position.set(0, 0.212, 0.12);
    coverGroup.add(qiCoil);

    for (const [cx, cz] of [
      [-0.56, -1.32],
      [-0.56, -1.04],
      [-0.3, -1.18],
    ]) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.095, 0.018, 8, 18)),
        trackMat(matDarkMetal.clone()),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx, 0.256, cz);
      coverGroup.add(ring);
    }
    registerPart('sm_backcover', coverGroup, [2.35, -0.18, 0]);
  } else if (deviceId === 'laptop') {
    // 1. Rounded Anodized Aluminum Bottom Chassis Base + Side I/O Ports + Hinge Barrels
    const chassisGroup = new THREE.Group();
    const chassisBase = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.84, 0.12, 2.58, 0.14, 0.016, curveSeg)),
      trackMat(matDarkMetal.clone()),
    );
    chassisBase.position.y = 0.06;
    chassisGroup.add(chassisBase);

    // Left/Right USB-C / HDMI / USB-A I/O port shells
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
    // Rear display hinge barrels
    for (const hx of [-1.25, 1.25]) {
      const hinge = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 12)),
        trackMat(matDarkSteel()),
      );
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(hx, 0.13, -1.24);
      chassisGroup.add(hinge);
    }
    root.add(chassisGroup);

    // 2. Motherboard PCB + Dual SO-DIMM DDR5 RAM + NVMe SSD + VRM Inductors + Wi-Fi Card + CMOS
    const lpPcbTex = trackTex(createPcbTexture('green', 'ULTRABOOK-MB REV2.1', maxAnisotropy));
    const mbMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.34, 0.035, 1.52)),
      trackMat(new THREE.MeshStandardMaterial({ map: lpPcbTex, roughness: 0.65, metalness: 0.15 })),
    );
    mbMesh.position.set(0, 0.138, -0.36);
    root.add(mbMesh);

    // Dual SO-DIMM RAM modules with metal side retention latches
    for (const rz of [-0.36, 0.02]) {
      const ramStick = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.96, 0.028, 0.3)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.55, metalness: 0.18 })),
      );
      ramStick.position.set(-1.02, 0.168, rz);
      root.add(ramStick);
      for (let c = -1; c <= 1; c++) {
        const dram = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.18, 0.015, 0.16)),
          trackMat(matChipPackage.clone()),
        );
        dram.position.set(-1.02 + c * 0.25, 0.188, rz);
        root.add(dram);
      }
      for (const lz of [-0.16, 0.16]) {
        const clip = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.12, 0.04, 0.022)),
          trackMat(matChrome.clone()),
        );
        clip.position.set(-1.02, 0.172, rz + lz);
        root.add(clip);
      }
    }

    // M.2 2280 NVMe SSD with gold connector, NAND & screw
    const nvmeSsd = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.92, 0.024, 0.26)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.22 })),
    );
    nvmeSsd.position.set(1.02, 0.168, 0.06);
    const nvmeCtrl = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.02, 0.18)),
      trackMat(matChrome.clone()),
    );
    nvmeCtrl.position.set(0.75, 0.184, 0.06);
    const nvmeScrew = createScrew(1.46, 0.18, 0.06);
    root.add(nvmeSsd, nvmeCtrl, nvmeScrew);

    // VRM Power Chokes around CPU socket
    for (let i = 0; i < 4; i++) {
      const choke = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.11, 0.045, 0.11)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.35 })),
      );
      choke.position.set(-0.56, 0.178, -0.68 + i * 0.16);
      root.add(choke);
    }

    // CR2032 CMOS Coin Battery + Wi-Fi Card antenna coax wires
    const cmosCell = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.032, 16)),
      trackMat(matChrome.clone()),
    );
    cmosCell.position.set(0.38, 0.172, 0.12);
    root.add(cmosCell);

    // 3. CPU/GPU Silicon Die + Thermal Paste Layer + Fresh 3D Paste Bead
    const cpuGroup = new THREE.Group();
    const cpuSub = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.68, 0.03, 0.58)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.58, metalness: 0.12 })),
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
    const cpuDie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.025, 0.3)), dieMat);
    cpuDie.position.set(-0.15, 0.19, -0.42);
    cpuGroup.add(cpuDie);

    // Subtle 3D thermal paste bead visible right when applied
    const pasteBead = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.065, 12, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.3 })),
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
        dieMat.roughness = 0.14;
        dieMat.metalness = 0.88;
        dieMat.needsUpdate = true;
        pasteBead.visible = false;
      } else if (stage === 'repaired') {
        dieMat.map = freshPasteTex;
        dieMat.roughness = 0.35;
        dieMat.metalness = 0.45;
        dieMat.needsUpdate = true;
        pasteBead.visible = true;
      }
    });

    // 4. Blower Fan (High-density impeller blades + PWM lead + dust clump!)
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

    // 4-wire PWM fan cable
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

    // Fibrous dust buildup clogging blower blades & exhaust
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

    // 5. Dual Copper Heatpipes + 4 Spring Captive Screws + Individual Exhaust Fin Array
    const hsGroup = new THREE.Group();
    const coldPlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.58, 0.04, 0.5)),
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
    hsGroup.add(pipe1);

    const pipe2 = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(pipeCurve, 18, 0.04, 10, false)),
      trackMat(matCopper.clone()),
    );
    pipe2.position.z = 0.1;
    hsGroup.add(pipe2);

    // Individual ribbed aluminum radiator fins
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

    // 6. Internal 3-Cell Battery Pack + Articulated Multi-Wire JST Plug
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
      trackGeo(createRoundedSlabGeo(3.22, 0.1, 0.72, 0.06, 0.01, curveSeg)),
      trackMat(new THREE.MeshStandardMaterial({ map: lpBatTex, roughness: 0.55, metalness: 0.1 })),
    );
    lpBat.position.set(0, 0.17, 0.78);
    lpBatGroup.add(lpBat);

    const lpBatHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.045, 0.1)),
      trackMat(matCeramicWhite.clone()),
    );
    lpBatHeader.position.set(-0.35, 0.185, 0.3);
    lpBatGroup.add(lpBatHeader);

    const lpBatPlug = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.12)),
      trackMat(matDarkPlastic.clone()),
    );
    lpBatPlug.position.set(-0.35, 0.19, 0.37);
    lpBatGroup.add(lpBatPlug);

    registerPart('lp_battery', lpBatGroup, [0, 0, 0], undefined, (stage) => {
      if (stage === 'clean') {
        lpBatPlug.position.z = 0.5;
      } else if (stage === 'repaired') {
        lpBatPlug.position.z = 0.37;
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

    // 8. Rounded Aluminum Bottom Cover Panel + Intake Louvers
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
  } else if (deviceId === 'psu') {
    // 1. PSU Steel Base + Rear IEC C14 Socket + Red Rocker Switch + 24-Pin ATX Wire Harness
    const psuBaseGroup = new THREE.Group();
    const psuBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.8, 0.08, 2.55)),
      trackMat(matDarkMetal.clone()),
    );
    psuBase.position.y = 0.04;
    psuBaseGroup.add(psuBase);

    // Rear lower wall with IEC C14 3-prong AC socket & red I/O switch
    const psuBackWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.78, 0.94, 0.05)),
      trackMat(matDarkMetal.clone()),
    );
    psuBackWall.position.set(0, 0.51, -1.25);
    psuBaseGroup.add(psuBackWall);

    const iecInlet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.32, 0.08)),
      trackMat(matChipPackage.clone()),
    );
    iecInlet.position.set(-0.92, 0.36, -1.27);
    psuBaseGroup.add(iecInlet);

    const rockerSwitch = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.32, 0.09)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.1 })),
    );
    rockerSwitch.position.set(-0.42, 0.36, -1.27);
    psuBaseGroup.add(rockerSwitch);

    // 24-Pin ATX color-coded wire bundle exiting front right grommet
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

    // 2. Main Power PCB + EMI Filter + Toroidal Choke + Switching Transformer + Finned Heatsinks
    const pcbGroup = new THREE.Group();
    const psuPcbTex = trackTex(createPcbTexture('amber', 'ATX-500W SMPS PRIMARY/SEC', maxAnisotropy));
    const psuPcb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.55, 0.04, 2.26)),
      trackMat(new THREE.MeshStandardMaterial({ map: psuPcbTex, roughness: 0.68, metalness: 0.1 })),
    );
    psuPcb.position.set(0, 0.12, 0);
    pcbGroup.add(psuPcb);

    // Yellow EMI X2 Safety Capacitor & Bridge Rectifier
    const x2Cap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.26, 0.24, 0.16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })),
    );
    x2Cap.position.set(-1.02, 0.26, -0.92);
    pcbGroup.add(x2Cap);

    // Toroidal Output Inductor Coil (Yellow core + Copper windings)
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

    // Yellow Kapton Switching Transformer + Standby EE-16 Transformer
    const trafoCore = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.62, 0.66, 0.56)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.1 })),
    );
    trafoCore.position.set(0.05, 0.47, -0.1);
    const ferriteTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.68, 0.14, 0.62)),
      trackMat(matChipPackage.clone()),
    );
    ferriteTop.position.set(0.05, 0.84, -0.1);
    const standbyTrafo = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.3)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 })),
    );
    standbyTrafo.position.set(0.05, 0.32, 0.55);
    pcbGroup.add(trafoCore, ferriteTop, standbyTrafo);

    // Finned Aluminum Heatsinks (extruded top slots)
    for (const side of [-0.42, 0.52]) {
      const hs = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.7, 1.32)),
        trackMat(matAluminum.clone()),
      );
      hs.position.set(side, 0.49, -0.15);
      pcbGroup.add(hs);
      for (let f = -3; f <= 3; f++) {
        const topTooth = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.125, 0.12, 0.11)),
          trackMat(matAluminum.clone()),
        );
        topTooth.position.set(side, 0.89, -0.15 + f * 0.19);
        pcbGroup.add(topTooth);
      }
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
      trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.78, seg)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.42, metalness: 0.22 })),
    );
    hvBody.position.set(-0.82, 0.53, -0.45);
    hvGroup.add(hvBody);

    const hvTop = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.02, seg)),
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

    const hvStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.04)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })),
    );
    hvStripe.position.set(-0.82, 0.53, -0.22);
    hvGroup.add(hvStripe);
    registerPart('psu_hv_cap', hvGroup, [0, 0, 0]);

    // 4. Glass Fuse F1 (250V 5A) with Brass Clips + Snapped Blown Filament -> Intact Wire on Repair!
    const fuseGroup = new THREE.Group();
    const fuseGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x334155,
        roughness: 0.2,
        metalness: 0.1,
        transparent: true,
        opacity: 0.76,
      }),
    );
    const fuseTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 16)),
      fuseGlassMat,
    );
    fuseTube.rotation.z = Math.PI / 2;
    fuseTube.position.set(-0.82, 0.24, 0.62);
    fuseGroup.add(fuseTube);

    // Internal snapped filament halves (visible inside blown fuse) vs intact filament wire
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
        fuseGlassMat.opacity = 0.38;
        fuseGlassMat.needsUpdate = true;
        blownFilamentL.visible = false;
        blownFilamentR.visible = false;
        intactFilament.visible = true;
      }
    });

    // 5. Secondary Output Electrolytic Capacitors (2x bulging blown caps with negative polarity stripe!)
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
        trackMat(new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.45, metalness: 0.2 })),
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
          m.roughness = 0.24;
          m.metalness = 0.88;
          m.needsUpdate = true;
        });
        outCapDomes.forEach((d) => {
          d.scale.y = 0.04;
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

    // 7. Perforated PSU Steel Top Cover + 120mm Fan + Concentric Wire Guard + Warning Label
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
  } else if (deviceId === 'monitor') {
    // 1. Rounded Face-Down IPS Bezel Frame + Galvanized LCD Backplate + eDP Ribbon Cable
    const monFrameGroup = new THREE.Group();
    const monFrame = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.84, 0.12, 2.38, 0.08, 0.014, curveSeg)),
      trackMat(matDarkPlastic.clone()),
    );
    monFrame.position.y = 0.06;
    monFrameGroup.add(monFrame);

    const reflectorPan = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.52, 0.03, 2.1)),
      trackMat(matAluminum.clone()),
    );
    reflectorPan.position.y = 0.135;
    monFrameGroup.add(reflectorPan);

    // eDP / LVDS Flat Ribbon Flex routing from panel edge to T-Con board
    const lvdsFlex = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.44, 0.008, 0.42)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.1 })),
    );
    lvdsFlex.position.set(0.95, 0.165, 0.72);
    monFrameGroup.add(lvdsFlex);
    root.add(monFrameGroup);

    // 2. LED Backlight Strips (2 bars x 6 LEDs = 12 LEDs, with charred crater on LED #4)
    const ledGroup = new THREE.Group();
    const ledDomeMats: THREE.MeshStandardMaterial[] = [];
    let faultyLedMat: THREE.MeshStandardMaterial | null = null;
    let faultyBurnRing: THREE.Mesh | null = null;

    for (const stripZ of [-0.48, 0.48]) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.15, 0.025, 0.14)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.2 })),
      );
      bar.position.set(0, 0.16, stripZ);
      ledGroup.add(bar);

      for (let i = 0; i < 6; i++) {
        const lx = -1.28 + i * 0.512;
        const isFaultyOne = stripZ > 0 && i === 3;
        const lMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: isFaultyOne ? 0x1c1917 : 0xfef08a,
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

    // 3. LIPS Power & LED Driver Board (Primary 400V cap + Transformer + Boost Inductor + IC)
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

    const boostInductor = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.11, 0.042, 8, 16)),
      trackMat(matCopper.clone()),
    );
    boostInductor.rotation.x = Math.PI / 2;
    boostInductor.position.set(-0.62, 0.28, -0.34);
    const driverIc = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.024, 0.12)),
      trackMat(matChipPackage.clone()),
    );
    driverIc.position.set(-0.56, 0.24, 0.42);
    driverGroup.add(boostInductor, driverIc);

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
      trackGeo(new THREE.BoxGeometry(0.32, 0.035, 0.32)),
      trackMat(matChipPackage.clone()),
    );
    scalerIc.position.set(0.95, 0.24, 0.12);
    tconGroup.add(scalerIc);

    // HDMI & DisplayPort metal connector housings on bottom edge of mainboard
    for (const px of [0.68, 1.05]) {
      const port = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.065, 0.18)),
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

    // 6. Contoured Rear Monitor Housing + VESA 100x100 Mount + Brass Inserts
    const monCoverGroup = new THREE.Group();
    const monBack = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.8, 0.06, 2.34, 0.08, 0.01, curveSeg)),
      trackMat(matDarkPlastic.clone()),
    );
    monBack.position.y = 0.4;
    monCoverGroup.add(monBack);

    const vesaHub = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.86, 0.14, 0.86)),
      trackMat(matDarkMetal.clone()),
    );
    vesaHub.position.y = 0.48;
    monCoverGroup.add(vesaHub);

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
  } else {
    // AMPLIFIER AUDIO HI-FI
    const ampBase = new THREE.Mesh(
      trackGeo(createRoundedSlabGeo(3.24, 0.1, 2.34, 0.06, 0.012, curveSeg)),
      trackMat(matDarkMetal.clone()),
    );
    ampBase.position.y = 0.05;
    root.add(ampBase);

    // EI Power Transformer (Steel laminations + Copper bobbin + Secondary Wire Harness)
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

    // Main Amplifier PCB + Rectifier Bridge Diodes (1N5408) + 5W Ceramic Cement Resistors
    const ampPcbTex = trackTex(createPcbTexture('green', 'HI-FI STEREO TDA2030', maxAnisotropy));
    const ampPcb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.02, 0.04, 1.86)),
      trackMat(new THREE.MeshStandardMaterial({ map: ampPcbTex, roughness: 0.65, metalness: 0.12 })),
    );
    ampPcb.position.set(0.42, 0.14, 0.05);
    root.add(ampPcb);

    for (let d = 0; d < 4; d++) {
      const diode = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10)),
        trackMat(matChipPackage.clone()),
      );
      diode.rotation.z = Math.PI / 2;
      diode.position.set(-0.36, 0.19, -0.78 + d * 0.085);
      root.add(diode);
    }

    for (const rz of [-0.15, 0.05]) {
      const cementRes = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.09)),
        trackMat(matCeramicWhite.clone()),
      );
      cementRes.position.set(0.35, 0.2, rz);
      root.add(cementRes);
    }

    // Dual Filter Capacitors 35V 4700uF with polarity stripe
    const capGroup = new THREE.Group();
    for (const cz of [-0.42, 0.12]) {
      const cBody = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.64, seg)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.25 })),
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

    // IC Power Amp TDA2030 + Ribbed Finned Heatsink + Cracked Solder Joint Rings -> Glossy Fillets!
    const icGroup = new THREE.Group();
    const heatsinkSpine = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.16, 0.68, 0.08)),
      trackMat(matDarkMetal.clone()),
    );
    heatsinkSpine.position.set(0.68, 0.5, -0.62);
    icGroup.add(heatsinkSpine);
    const hsFinCount = isSoftwareGl ? 6 : 10;
    for (let f = 0; f < hsFinCount; f++) {
      const fin = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.03, 0.68, 0.16)),
        trackMat(matDarkMetal.clone()),
      );
      fin.position.set(0.14 + (f / (hsFinCount - 1)) * 1.08, 0.5, -0.74);
      icGroup.add(fin);
    }

    const icBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.12)),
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
        new THREE.MeshStandardMaterial({
          color: 0x78716c,
          roughness: 0.88,
          metalness: 0.2,
        }),
      );
      solderJointMats.push(padMat);
      const pad = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.048, 12)), padMat);
      pad.position.set(0.68 + i * 0.055, 0.175, -0.52);
      icGroup.add(pad);

      // Visible dark cracked annular ring around cold joint (disappears on reflow!)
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
          m.roughness = 0.1;
          m.metalness = 0.96;
          m.needsUpdate = true;
        });
        crackRings.forEach((c) => {
          c.visible = false;
        });
      }
    });

    // Potentiometers (Volume/Bass/Treble) + Hex Nuts + Knurled Knobs + Red/White RCA Jacks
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
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.15 })),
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

  function matDarkSteel() {
    return trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.86, roughness: 0.3 }));
  }
}
