import * as THREE from 'three';
import { DeviceId, PhoneFaultType } from '../types/repair';

export interface PartProcessCoordinates {
  blackPin: THREE.Vector3;
  redPin: THREE.Vector3;
  solderPins: THREE.Vector3[];
  cleanPoints: THREE.Vector3[];
  installTarget: THREE.Vector3;
}

type CoordTuple = [number, number, number];

interface PartCoordDef {
  blackPin: CoordTuple;
  redPin: CoordTuple;
  solderPins?: CoordTuple[];
  cleanPoints?: CoordTuple[];
  installTarget?: CoordTuple;
}

const PART_COORD_MAP: Partial<Record<DeviceId, Record<string, PartCoordDef>>> = {
  smartphone_android: {
    sm_battery: {
      blackPin: [0.06, 0.18, -0.64],
      redPin: [0.18, 0.18, -0.71],
      solderPins: [
        [0.11, 0.18, -0.64],
        [0.16, 0.18, -0.72],
      ],
      installTarget: [-0.34, 0.18, 0.12],
    },
    sm_usbc_board: {
      blackPin: [-0.08, 0.18, 1.5],
      redPin: [0.08, 0.18, 1.48],
      solderPins: [
        [-0.08, 0.19, 1.52],
        [0.0, 0.19, 1.54],
        [0.08, 0.19, 1.52],
      ],
      cleanPoints: [
        [-0.14, 0.19, 1.38],
        [0.14, 0.19, 1.44],
        [0.0, 0.18, 1.54],
      ],
      installTarget: [0.0, 0.19, 1.38],
    },
    sm_mainboard: {
      blackPin: [0.18, 0.17, -0.66],
      redPin: [0.36, 0.17, -0.92],
      solderPins: [
        [0.16, 0.19, -0.95],
        [0.24, 0.19, -0.89],
        [0.28, 0.19, -0.98],
      ],
      cleanPoints: [
        [0.14, 0.19, -0.94],
        [0.26, 0.19, -0.94],
        [0.2, 0.19, -0.84],
      ],
      installTarget: [0.22, 0.19, -0.94],
    },
    sm_lcd: {
      blackPin: [-0.72, 0.16, 0.45],
      redPin: [-0.6, 0.16, 0.56],
      solderPins: [
        [-0.68, 0.17, 0.48],
        [-0.68, 0.17, 0.62],
      ],
      cleanPoints: [
        [-0.86, 0.14, -0.6],
        [-0.86, 0.14, 0.0],
        [-0.86, 0.14, 0.65],
      ],
      installTarget: [0.0, 0.08, 0.0],
    },
    sm_power_btn: {
      blackPin: [0.91, 0.15, -0.34],
      redPin: [0.83, 0.16, -0.34],
      solderPins: [
        [0.86, 0.16, -0.38],
        [0.86, 0.16, -0.28],
      ],
      cleanPoints: [
        [0.92, 0.15, -0.38],
        [0.92, 0.15, -0.26],
      ],
      installTarget: [0.92, 0.15, -0.34],
    },
  },
  smartphone_4g: {
    s4g_battery: {
      blackPin: [0.04, 0.19, -0.64],
      redPin: [0.14, 0.19, -0.71],
      solderPins: [
        [0.09, 0.19, -0.65],
        [0.14, 0.19, -0.72],
      ],
      installTarget: [-0.32, 0.19, 0.12],
    },
    s4g_usb_board: {
      blackPin: [-0.07, 0.19, 1.52],
      redPin: [0.07, 0.19, 1.5],
      solderPins: [
        [-0.08, 0.19, 1.54],
        [0.0, 0.19, 1.56],
        [0.08, 0.19, 1.54],
      ],
      cleanPoints: [
        [-0.14, 0.19, 1.4],
        [0.14, 0.19, 1.46],
        [0.0, 0.19, 1.55],
      ],
      installTarget: [0.0, 0.19, 1.38],
    },
    s4g_mainboard: {
      blackPin: [0.14, 0.18, -0.66],
      redPin: [0.34, 0.18, -0.92],
      solderPins: [
        [0.14, 0.19, -0.95],
        [0.24, 0.19, -0.88],
        [0.28, 0.19, -0.98],
      ],
      cleanPoints: [
        [0.14, 0.19, -0.94],
        [0.26, 0.19, -0.94],
        [0.2, 0.19, -0.84],
      ],
      installTarget: [0.22, 0.19, -0.94],
    },
    s4g_lcd: {
      blackPin: [-0.72, 0.16, 0.45],
      redPin: [-0.6, 0.16, 0.56],
      solderPins: [
        [-0.68, 0.17, 0.48],
        [-0.68, 0.17, 0.62],
      ],
      cleanPoints: [
        [-0.86, 0.14, -0.6],
        [-0.86, 0.14, 0.0],
        [-0.86, 0.14, 0.65],
      ],
      installTarget: [0.0, 0.08, 0.0],
    },
    s4g_power_btn: {
      blackPin: [0.91, 0.15, -0.34],
      redPin: [0.83, 0.16, -0.34],
      solderPins: [
        [0.86, 0.16, -0.38],
        [0.86, 0.16, -0.28],
      ],
      cleanPoints: [
        [0.92, 0.15, -0.38],
        [0.92, 0.15, -0.26],
      ],
      installTarget: [0.92, 0.15, -0.34],
    },
  },
  smartphone_ios: {
    ios_display: {
      blackPin: [-0.08, 0.28, 0.25],
      redPin: [0.08, 0.28, 0.25],
      solderPins: [
        [-0.12, 0.26, 0.12],
        [0.12, 0.26, 0.12],
      ],
      cleanPoints: [
        [-0.35, 0.24, -0.5],
        [0.0, 0.24, 0.0],
        [0.35, 0.24, 0.5],
      ],
      installTarget: [0.0, 0.24, 0.0],
    },
    ios_battery: {
      blackPin: [0.04, 0.2, -0.15],
      redPin: [0.13, 0.2, -0.21],
      solderPins: [
        [0.08, 0.2, -0.15],
        [0.13, 0.2, -0.21],
      ],
      installTarget: [-0.25, 0.18, 0.24],
    },
    ios_charge_flex: {
      blackPin: [-0.07, 0.19, 1.48],
      redPin: [0.07, 0.19, 1.48],
      solderPins: [
        [-0.08, 0.2, 1.5],
        [0.0, 0.2, 1.52],
        [0.08, 0.2, 1.5],
      ],
      cleanPoints: [
        [-0.12, 0.19, 1.42],
        [0.12, 0.19, 1.44],
        [0.0, 0.19, 1.52],
      ],
      installTarget: [0.0, 0.19, 1.4],
    },
    ios_mainboard: {
      blackPin: [0.12, 0.19, -0.18],
      redPin: [0.38, 0.19, -0.96],
      solderPins: [
        [0.24, 0.2, -0.68],
        [0.34, 0.2, -0.68],
        [0.29, 0.2, -0.78],
      ],
      cleanPoints: [
        [0.24, 0.2, -0.68],
        [0.36, 0.2, -0.72],
        [0.28, 0.2, -0.82],
      ],
      installTarget: [0.3, 0.2, -0.72],
    },
    ios_power_btn: {
      blackPin: [0.89, 0.16, -0.34],
      redPin: [0.8, 0.17, -0.34],
      solderPins: [
        [0.83, 0.17, -0.38],
        [0.83, 0.17, -0.28],
      ],
      cleanPoints: [
        [0.9, 0.16, -0.38],
        [0.9, 0.16, -0.26],
      ],
      installTarget: [0.9, 0.16, -0.34],
    },
  },
  laptop: {
    lp_battery: {
      blackPin: [-0.38, 0.2, 0.37],
      redPin: [-0.32, 0.2, 0.37],
    },
    lp_fan: {
      blackPin: [0.88, 0.22, -0.45],
      redPin: [1.02, 0.22, -0.45],
      cleanPoints: [
        [0.75, 0.29, -0.62],
        [1.15, 0.29, -0.62],
        [0.95, 0.29, -0.82],
      ],
    },
    lp_cpu_die: {
      blackPin: [-0.24, 0.19, -0.35],
      redPin: [-0.06, 0.19, -0.49],
      cleanPoints: [
        [-0.22, 0.22, -0.42],
        [-0.08, 0.22, -0.42],
      ],
      installTarget: [-0.15, 0.21, -0.42],
    },
  },
  psu: {
    psu_hv_cap: {
      blackPin: [-0.92, 0.93, -0.45],
      redPin: [-0.72, 0.93, -0.45],
    },
    psu_fuse: {
      blackPin: [-0.95, 0.26, 0.62],
      redPin: [-0.69, 0.26, 0.62],
      solderPins: [
        [-0.95, 0.24, 0.62],
        [-0.69, 0.24, 0.62],
      ],
      installTarget: [-0.82, 0.26, 0.62],
    },
    psu_out_caps: {
      blackPin: [0.97, 0.18, 0.25],
      redPin: [0.73, 0.18, 0.25],
      solderPins: [
        [0.75, 0.17, 0.25],
        [0.95, 0.17, 0.25],
        [0.75, 0.17, -0.18],
        [0.95, 0.17, -0.18],
      ],
      installTarget: [0.85, 0.42, 0.04],
    },
    psu_pcb: {
      blackPin: [-0.12, 0.18, 0.65],
      redPin: [0.12, 0.18, 0.65],
    },
  },
  monitor: {
    mon_driver_board: {
      blackPin: [-1.2, 0.36, -0.25],
      redPin: [-1.04, 0.36, -0.25],
    },
    mon_led_strip: {
      blackPin: [-1.48, 0.18, 0.48],
      redPin: [1.48, 0.18, 0.48],
      solderPins: [
        [0.18, 0.18, 0.48],
        [0.34, 0.18, 0.48],
        [1.46, 0.18, 0.48],
      ],
      installTarget: [0.0, 0.18, 0.48],
    },
    mon_tcon: {
      blackPin: [0.78, 0.24, 0.12],
      redPin: [1.12, 0.24, 0.12],
    },
  },
  amplifier: {
    amp_filter_caps: {
      blackPin: [-0.04, 0.81, -0.42],
      redPin: [-0.22, 0.81, -0.42],
    },
    amp_ic_solder: {
      blackPin: [0.57, 0.19, -0.52],
      redPin: [0.79, 0.19, -0.52],
      solderPins: [
        [0.57, 0.19, -0.52],
        [0.625, 0.19, -0.52],
        [0.68, 0.19, -0.52],
        [0.735, 0.19, -0.52],
        [0.79, 0.19, -0.52],
      ],
    },
    amp_pot: {
      blackPin: [-0.15, 0.34, 0.78],
      redPin: [0.3, 0.34, 0.78],
      cleanPoints: [
        [-0.15, 0.32, 0.78],
        [0.3, 0.32, 0.78],
        [0.75, 0.32, 0.78],
      ],
    },
  },
  powerbank: {
    pb_battery: {
      blackPin: [-0.36, 0.34, -0.44],
      redPin: [0.02, 0.34, -0.44],
      solderPins: [
        [-0.36, 0.34, -0.44],
        [0.02, 0.34, -0.44],
      ],
      installTarget: [-0.14, 0.28, 0.16],
    },
    pb_usbc_port: {
      blackPin: [0.08, 0.28, -0.82],
      redPin: [0.36, 0.28, -0.82],
      cleanPoints: [
        [0.14, 0.28, -0.88],
        [0.26, 0.28, -0.88],
        [0.36, 0.28, -0.88],
      ],
    },
    pb_bms_pcb: {
      blackPin: [-0.28, 0.28, -0.68],
      redPin: [0.22, 0.28, -0.68],
    },
  },
  inverter: {
    inv_hv_cap: {
      blackPin: [-0.72, 0.68, -0.32],
      redPin: [-0.46, 0.68, -0.32],
    },
    inv_fuse: {
      blackPin: [-0.88, 0.28, 0.44],
      redPin: [-0.62, 0.28, 0.44],
      solderPins: [
        [-0.88, 0.26, 0.44],
        [-0.62, 0.26, 0.44],
      ],
      installTarget: [-0.75, 0.28, 0.44],
    },
    inv_mosfet: {
      blackPin: [0.42, 0.22, -0.48],
      redPin: [0.84, 0.22, -0.48],
      solderPins: [
        [0.44, 0.2, -0.48],
        [0.54, 0.2, -0.48],
        [0.72, 0.2, -0.48],
        [0.82, 0.2, -0.48],
      ],
      installTarget: [0.63, 0.32, -0.52],
    },
    inv_trafo: {
      blackPin: [-0.1, 0.26, 0.18],
      redPin: [0.22, 0.26, 0.18],
    },
  },
  adapter: {
    adp_hv_cap: {
      blackPin: [-0.74, 0.46, -0.18],
      redPin: [-0.52, 0.46, -0.18],
    },
    adp_out_caps: {
      blackPin: [0.5, 0.22, 0.28],
      redPin: [0.76, 0.22, 0.28],
      solderPins: [
        [0.52, 0.2, 0.28],
        [0.74, 0.2, 0.28],
        [0.52, 0.2, -0.18],
        [0.74, 0.2, -0.18],
      ],
      installTarget: [0.63, 0.44, 0.05],
    },
    adp_rectifier: {
      blackPin: [0.16, 0.22, -0.34],
      redPin: [0.32, 0.22, -0.34],
      solderPins: [
        [0.16, 0.2, -0.34],
        [0.24, 0.2, -0.34],
        [0.32, 0.2, -0.34],
      ],
      installTarget: [0.24, 0.34, -0.36],
    },
    adp_pcb: {
      blackPin: [-0.12, 0.22, 0.36],
      redPin: [0.24, 0.22, 0.36],
    },
  },
};

const BROKEN_TRACE_COORD_MAP: Partial<Record<DeviceId, Record<string, PartCoordDef>>> = {
  smartphone_android: {
    sm_mainboard: {
      blackPin: [0.17, 0.15, -0.94],
      redPin: [0.26, 0.15, -0.84],
      solderPins: [
        [0.17, 0.15, -0.94],
        [0.26, 0.15, -0.84],
      ],
      cleanPoints: [
        [0.17, 0.15, -0.94],
        [0.215, 0.15, -0.89],
        [0.26, 0.15, -0.84],
      ],
      installTarget: [0.215, 0.15, -0.89],
    },
  },
  smartphone_4g: {
    s4g_mainboard: {
      blackPin: [0.16, 0.166, -0.94],
      redPin: [0.26, 0.166, -0.84],
      solderPins: [
        [0.16, 0.166, -0.94],
        [0.26, 0.166, -0.84],
      ],
      cleanPoints: [
        [0.16, 0.166, -0.94],
        [0.21, 0.166, -0.89],
        [0.26, 0.166, -0.84],
      ],
      installTarget: [0.21, 0.166, -0.89],
    },
  },
  smartphone_ios: {
    ios_mainboard: {
      blackPin: [0.25, 0.182, -0.78],
      redPin: [0.34, 0.182, -0.68],
      solderPins: [
        [0.25, 0.182, -0.78],
        [0.34, 0.182, -0.68],
      ],
      cleanPoints: [
        [0.25, 0.182, -0.78],
        [0.295, 0.182, -0.73],
        [0.34, 0.182, -0.68],
      ],
      installTarget: [0.295, 0.182, -0.73],
    },
  },
};

export function getPartProcessCoordinates(
  deviceId: DeviceId,
  partId: string,
  fallbackHit: THREE.Vector3,
  phoneFault?: PhoneFaultType,
): PartProcessCoordinates {
  const brokenDef =
    phoneFault === 'broken_trace' ? BROKEN_TRACE_COORD_MAP[deviceId]?.[partId] : undefined;
  const def = brokenDef ?? PART_COORD_MAP[deviceId]?.[partId];
  if (def) {
    return {
      blackPin: new THREE.Vector3(...def.blackPin),
      redPin: new THREE.Vector3(...def.redPin),
      solderPins: (def.solderPins ?? [def.blackPin, def.redPin]).map((p) => new THREE.Vector3(...p)),
      cleanPoints: (def.cleanPoints ?? [def.blackPin, def.redPin]).map((p) => new THREE.Vector3(...p)),
      installTarget: def.installTarget
        ? new THREE.Vector3(...def.installTarget)
        : fallbackHit.clone(),
    };
  }

  return {
    blackPin: fallbackHit.clone().add(new THREE.Vector3(-0.11, 0.02, 0.04)),
    redPin: fallbackHit.clone().add(new THREE.Vector3(0.11, 0.02, -0.04)),
    solderPins: [
      fallbackHit.clone().add(new THREE.Vector3(-0.08, 0.02, 0)),
      fallbackHit.clone().add(new THREE.Vector3(0.08, 0.02, 0)),
    ],
    cleanPoints: [
      fallbackHit.clone().add(new THREE.Vector3(-0.12, 0.02, 0)),
      fallbackHit.clone().add(new THREE.Vector3(0.12, 0.02, 0)),
    ],
    installTarget: fallbackHit.clone(),
  };
}
