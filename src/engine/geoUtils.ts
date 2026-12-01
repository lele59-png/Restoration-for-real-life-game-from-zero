import * as THREE from 'three';

/**
 * Creates a centered, smooth rounded-corner rectangular slab oriented along Y (width x height x depth),
 * suitable as a drop-in organic replacement for BoxGeometry(width, height, depth) with bevels.
 */
export function createRoundedSlabGeo(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevelSize?: number,
  curveSegments = 4,
): THREE.BufferGeometry {
  const safeW = Math.max(0.012, width);
  const safeH = Math.max(0.008, height);
  const safeD = Math.max(0.012, depth);
  const bevel = Math.min(
    bevelSize ?? Math.min(safeH * 0.24, Math.min(safeW, safeD) * 0.08),
    safeW * 0.22,
    safeD * 0.22,
    safeH * 0.36,
  );
  const hw = Math.max(0.004, safeW / 2 - bevel);
  const hd = Math.max(0.004, safeD / 2 - bevel);
  const r = Math.min(radius, hw * 0.85, hd * 0.85);

  const shape = new THREE.Shape();
  if (r > 0.001) {
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    shape.lineTo(hw, hd - r);
    shape.quadraticCurveTo(hw, hd, hw - r, hd);
    shape.lineTo(-hw + r, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    shape.lineTo(-hw, -hd + r);
    shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  } else {
    shape.moveTo(-hw, -hd);
    shape.lineTo(hw, -hd);
    shape.lineTo(hw, hd);
    shape.lineTo(-hw, hd);
    shape.closePath();
  }

  const extrudeDepth = Math.max(0.002, safeH - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: bevel > 0.0005,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Crisp 1-bevel chamfered block for ICs, transformers, heatsinks, shields, and metallic housings.
 */
export function createChamferedBlockGeo(
  width: number,
  height: number,
  depth: number,
  bevel?: number,
): THREE.BufferGeometry {
  const safeW = Math.max(0.01, width);
  const safeH = Math.max(0.006, height);
  const safeD = Math.max(0.01, depth);
  const b = Math.min(
    bevel ?? Math.min(safeW, safeH, safeD) * 0.14,
    safeW * 0.25,
    safeD * 0.25,
    safeH * 0.35,
  );
  const hw = Math.max(0.003, safeW / 2 - b);
  const hd = Math.max(0.003, safeD / 2 - b);
  const c = Math.min(b * 1.1, hw * 0.4, hd * 0.4);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hd);
  shape.lineTo(hw - c, -hd);
  shape.lineTo(hw, -hd + c);
  shape.lineTo(hw, hd - c);
  shape.lineTo(hw - c, hd);
  shape.lineTo(-hw + c, hd);
  shape.lineTo(-hw, hd - c);
  shape.lineTo(-hw, -hd + c);
  shape.closePath();

  const extrudeDepth = Math.max(0.002, safeH - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: b > 0.0004,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    curveSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Stadium / pill-shaped bar with semicircular rounded ends along the longer horizontal axis.
 */
export function createPillBarGeo(
  width: number,
  height: number,
  depth: number,
  curveSegments = 4,
): THREE.BufferGeometry {
  const minHoriz = Math.min(width, depth);
  const radius = minHoriz * 0.49;
  const bevel = Math.min(height * 0.28, radius * 0.35);
  return createRoundedSlabGeo(width, height, depth, radius, bevel, curveSegments);
}
