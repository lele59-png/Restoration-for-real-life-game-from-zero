import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  kind: 'smoke' | 'spark' | 'hotair' | 'wire_cut';
}

const MAX_PARTICLES = 64;

export class RepairParticleSystem {
  private positions: Float32Array;
  private colors: Float32Array;
  private geometry: THREE.BufferGeometry;
  private material: THREE.PointsMaterial;
  public points: THREE.Points;
  private slots: ParticleSlot[];
  private enabled = true;

  constructor() {
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.colors = new Float32Array(MAX_PARTICLES * 3);
    this.slots = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      life: 0,
      maxLife: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      kind: 'smoke',
    }));

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.positions[i * 3 + 1] = -999;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.material = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.points.visible = enabled;
  }

  public emit(
    worldPos: THREE.Vector3,
    kind: 'smoke' | 'spark' | 'hotair' | 'wire_cut',
    count = 14,
    airflowScale = 1,
  ): void {
    if (!this.enabled) return;
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const slot = this.slots[i];
      if (slot.active) continue;
      slot.active = true;
      slot.life = 0;
      slot.kind = kind;
      if (kind === 'smoke') {
        slot.maxLife = 1.1 + Math.random() * 0.6;
        slot.vx = (Math.random() - 0.5) * 0.28;
        slot.vy = 0.55 + Math.random() * 0.45;
        slot.vz = (Math.random() - 0.5) * 0.28;
        this.colors[i * 3] = 0.78;
        this.colors[i * 3 + 1] = 0.84;
        this.colors[i * 3 + 2] = 0.9;
      } else if (kind === 'hotair') {
        const angle = Math.random() * Math.PI * 2;
        const spread = (0.35 + Math.random() * 0.75) * airflowScale;
        slot.maxLife = 0.36 + Math.random() * 0.22;
        slot.vx = Math.cos(angle) * spread;
        slot.vy = 0.18 + Math.random() * 0.38;
        slot.vz = Math.sin(angle) * spread;
        this.colors[i * 3] = 1.0;
        this.colors[i * 3 + 1] = 0.62;
        this.colors[i * 3 + 2] = 0.24;
      } else if (kind === 'wire_cut') {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.1 + Math.random() * 1.4;
        slot.maxLife = 0.34 + Math.random() * 0.18;
        slot.vx = Math.cos(angle) * speed;
        slot.vy = 1.1 + Math.random() * 1.25;
        slot.vz = Math.sin(angle) * speed;
        this.colors[i * 3] = 0.88;
        this.colors[i * 3 + 1] = 0.92;
        this.colors[i * 3 + 2] = 0.98;
      } else {
        slot.maxLife = 0.28 + Math.random() * 0.18;
        slot.vx = (Math.random() - 0.5) * 2.4;
        slot.vy = 0.9 + Math.random() * 1.6;
        slot.vz = (Math.random() - 0.5) * 2.4;
        this.colors[i * 3] = 1.0;
        this.colors[i * 3 + 1] = 0.78;
        this.colors[i * 3 + 2] = 0.22;
      }

      this.positions[i * 3] = worldPos.x + (Math.random() - 0.5) * 0.08;
      this.positions[i * 3 + 1] = worldPos.y + 0.05;
      this.positions[i * 3 + 2] = worldPos.z + (Math.random() - 0.5) * 0.08;
      spawned++;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  public update(delta: number): void {
    if (!this.enabled) return;
    let anyChanged = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      anyChanged = true;
      slot.life += delta;
      if (slot.life >= slot.maxLife) {
        slot.active = false;
        this.positions[i * 3 + 1] = -999;
        continue;
      }
      if (slot.kind === 'spark') {
        slot.vy -= 5.2 * delta;
      } else if (slot.kind === 'wire_cut') {
        slot.vy -= 6.8 * delta;
      } else if (slot.kind === 'hotair') {
        slot.vx *= 1 - Math.min(0.6, delta * 1.5);
        slot.vz *= 1 - Math.min(0.6, delta * 1.5);
        slot.vy += 0.6 * delta;
      } else {
        slot.vx += Math.sin(slot.life * 6 + i) * 0.12 * delta;
      }
      this.positions[i * 3] += slot.vx * delta;
      this.positions[i * 3 + 1] += slot.vy * delta;
      this.positions[i * 3 + 2] += slot.vz * delta;

      const fade = 1 - slot.life / slot.maxLife;
      if (slot.kind === 'smoke') {
        this.colors[i * 3] = 0.75 * fade;
        this.colors[i * 3 + 1] = 0.82 * fade;
        this.colors[i * 3 + 2] = 0.88 * fade;
      } else if (slot.kind === 'hotair') {
        this.colors[i * 3] = 1.0 * fade;
        this.colors[i * 3 + 1] = 0.58 * fade;
        this.colors[i * 3 + 2] = 0.22 * fade;
      } else if (slot.kind === 'wire_cut') {
        this.colors[i * 3] = 0.86 * fade;
        this.colors[i * 3 + 1] = 0.91 * fade;
        this.colors[i * 3 + 2] = 0.98 * fade;
      } else {
        this.colors[i * 3] = 1.0 * fade;
        this.colors[i * 3 + 1] = 0.75 * fade;
        this.colors[i * 3 + 2] = 0.2 * fade;
      }
    }
    if (anyChanged) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.color.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
