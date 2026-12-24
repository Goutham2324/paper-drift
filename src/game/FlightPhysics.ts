import * as THREE from 'three';
import { BoxCollider, ThermalVolume, WindTunnel } from './types';

export interface FlightInput {
  pitch: number; // -1 (nose down) .. +1 (nose up)
  turn: number;  // -1 (left) .. +1 (right)
  boost: boolean;
}

export interface FlightStepEvents {
  crashed: boolean;
  crashReason: string;
  hitSurface: boolean;
  nearMiss: boolean;
  inThermal: boolean;
  inWindTunnel: boolean;
  boostStarted: boolean;
}

export interface FlightTuning {
  speedMult: number;
  liftMult: number;
  agilityMult: number;
  draftMult: number;
}

/**
 * Tactile, energy-conserving glider aerodynamics with Hangar plane & upgrade tuning.
 */
export class FlightPhysics {
  readonly position = new THREE.Vector3(0, 18.5, 38);
  readonly velocity = new THREE.Vector3(0, 0, -18);

  yaw = 0;   // radians, 0 faces -Z
  pitch = -0.05; // radians, negative = nose down, positive = nose up
  roll = 0;  // radians, banking angle

  speed = 18.5;
  boostEnergy = 100;
  isBoosting = false;

  private tuning: FlightTuning = {
    speedMult: 1,
    liftMult: 1,
    agilityMult: 1,
    draftMult: 1,
  };

  setTuning(tuning: FlightTuning): void {
    this.tuning = { ...tuning };
  }

  private nearMissCooldown = 0;
  private graceTimer = 1.8;
  private wasBoosting = false;
  private readonly forward = new THREE.Vector3();
  private readonly planeRadius = 0.72;
  private readonly nearMissRadius = 2.35;

  // World flight envelope: tight indoors, WIDE OPEN soaring megacity outdoors!
  private readonly worldBounds = {
    minX: -520,
    maxX: 520,
    minY: 0.75,
    maxY: 230,
    minZ: -900,
    maxZ: 50,
  };

  reset(pos: [number, number, number], yaw = 0): void {
    this.position.set(pos[0], pos[1], pos[2]);
    this.yaw = yaw;
    this.pitch = -0.04;
    this.roll = 0;
    this.speed = 19.5;
    this.boostEnergy = 100;
    this.isBoosting = false;
    this.wasBoosting = false;
    this.nearMissCooldown = 0;
    this.graceTimer = 1.8;
    this.computeForward();
    this.velocity.copy(this.forward).multiplyScalar(this.speed);
  }

  isInGrace(): boolean {
    return this.graceTimer > 0;
  }

  /**
   * Forgiving Paper-Shield rebound when absorbing a hit with remaining Hearts:
   * smoothly lifts & cushions the plane back into safe air with 1.85s shimmer grace.
   */
  triggerShieldBounce(isSurface: boolean): void {
    this.graceTimer = 1.85;
    this.nearMissCooldown = 1.2;
    this.roll *= 0.35;
    if (isSurface) {
      this.position.y = Math.max(this.position.y + 4.2, 8.0);
      this.pitch = Math.max(this.pitch, 0.22);
    } else {
      this.computeForward();
      // Gently pull back & upward away from the obstacle
      this.position.addScaledVector(this.forward, -3.2);
      this.position.y = Math.max(this.position.y + 2.6, 7.5);
      this.pitch = THREE.MathUtils.clamp(Math.max(this.pitch, 0.14), -0.1, 0.35);
    }
    this.speed = Math.max(17.5, this.speed * 0.9);
    this.boostEnergy = Math.min(100, this.boostEnergy + 30);
    this.computeForward();
    this.velocity.copy(this.forward).multiplyScalar(this.speed);
  }

  private computeForward(): void {
    const cp = Math.cos(this.pitch);
    this.forward.set(
      -Math.sin(this.yaw) * cp,
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * cp
    ).normalize();
  }

  getForward(target = new THREE.Vector3()): THREE.Vector3 {
    this.computeForward();
    return target.copy(this.forward);
  }

  applyToObject(obj: THREE.Object3D): void {
    obj.position.copy(this.position);
    obj.rotation.order = 'YXZ';
    obj.rotation.set(this.pitch, this.yaw, this.roll);
  }

  step(
    dt: number,
    input: FlightInput,
    colliders: BoxCollider[],
    thermals: ThermalVolume[],
    windTunnels: WindTunnel[]
  ): FlightStepEvents {
    const events: FlightStepEvents = {
      crashed: false,
      crashReason: '',
      hitSurface: false,
      nearMiss: false,
      inThermal: false,
      inWindTunnel: false,
      boostStarted: false,
    };

    const clampedDt = Math.min(dt, 0.05);
    this.nearMissCooldown = Math.max(0, this.nearMissCooldown - clampedDt);
    this.graceTimer = Math.max(0, this.graceTimer - clampedDt);

    // 1. Turning & graceful banking roll
    const turnRate = 1.58 * this.tuning.agilityMult;
    const targetRoll = -input.turn * 0.78;
    this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, Math.min(1, clampedDt * 6.8));
    this.yaw += (-input.turn * turnRate + this.roll * 0.42) * clampedDt;

    // 2. Pitch control with gentle trim back toward level glide
    const pitchRate = 1.38 * (0.9 + 0.1 * this.tuning.agilityMult);
    if (Math.abs(input.pitch) > 0.02) {
      this.pitch += input.pitch * pitchRate * clampedDt;
    } else {
      this.pitch = THREE.MathUtils.lerp(this.pitch, -0.045, Math.min(1, clampedDt * 1.1));
    }
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.82, 0.72);

    // 3. Boost / wing tuck energy management
    const canBoost = input.boost && this.boostEnergy > 4;
    this.isBoosting = canBoost;
    if (canBoost && !this.wasBoosting) {
      events.boostStarted = true;
    }
    this.wasBoosting = canBoost;

    if (canBoost) {
      const drain = 32 / this.tuning.draftMult;
      this.boostEnergy = Math.max(0, this.boostEnergy - drain * clampedDt);
      this.speed += 18.5 * this.tuning.speedMult * clampedDt;
    } else {
      const diveBonus = this.pitch < -0.15 ? 12 : 0;
      this.boostEnergy = Math.min(
        100,
        this.boostEnergy + (14 + diveBonus) * this.tuning.draftMult * clampedDt
      );
    }

    // 4. Energy-conserving glider aerodynamics
    const gravityAccel = -Math.sin(this.pitch) * 19.5;
    const targetCruise = (canBoost ? 31 : 19.5) * this.tuning.speedMult;
    const drag = (this.speed - targetCruise) * 0.52;
    this.speed += (gravityAccel - drag) * clampedDt;

    if (this.speed < 12.2 && this.pitch > 0.05) {
      this.pitch = THREE.MathUtils.lerp(this.pitch, -0.15, Math.min(1, clampedDt * 2.8));
    }
    this.speed = THREE.MathUtils.clamp(this.speed, 10.5, 44 * this.tuning.speedMult);

    this.computeForward();
    this.velocity.copy(this.forward).multiplyScalar(this.speed);

    // Subtle paper glide sink rate reduced by Wing Lift rating & upgrades
    const liftRatio = THREE.MathUtils.clamp((this.speed - 10) / 14, 0, 1);
    const naturalSink = THREE.MathUtils.lerp(2.15, 0.48, liftRatio) / this.tuning.liftMult;
    this.velocity.y -= naturalSink;

    // 5. Thermal updraft columns (radiators, coffee steam, fountain, AC vents)
    for (const thermal of thermals) {
      const dx = this.position.x - thermal.position.x;
      const dz = this.position.z - thermal.position.z;
      const distSq = dx * dx + dz * dz;
      const inHeight =
        this.position.y >= thermal.position.y - 1 &&
        this.position.y <= thermal.position.y + thermal.height;

      if (inHeight && distSq < thermal.radius * thermal.radius) {
        const radialFalloff = 1 - Math.sqrt(distSq) / thermal.radius;
        const lift = thermal.strength * this.tuning.liftMult * (0.45 + 0.55 * radialFalloff);
        this.velocity.y += lift;
        this.speed = Math.min(35 * this.tuning.speedMult, this.speed + 4.5 * clampedDt);
        this.boostEnergy = Math.min(100, this.boostEnergy + 24 * clampedDt);
        events.inThermal = true;
      }
    }

    // 6. Desk fan wind tunnels (directional propulsion boosts!)
    for (const tunnel of windTunnels) {
      const rel = new THREE.Vector3().subVectors(this.position, tunnel.origin);
      const proj = rel.dot(tunnel.direction);
      if (proj >= -1.5 && proj <= tunnel.length) {
        const closest = tunnel.origin.clone().addScaledVector(tunnel.direction, proj);
        const perpDist = this.position.distanceTo(closest);
        if (perpDist < tunnel.radius) {
          const factor = 1 - perpDist / tunnel.radius;
          this.velocity.addScaledVector(tunnel.direction, tunnel.strength * (0.5 + 0.5 * factor));
          this.speed = Math.min(39, this.speed + 16 * clampedDt);
          this.boostEnergy = Math.min(100, this.boostEnergy + 35 * clampedDt);
          events.inWindTunnel = true;
        }
      }
    }

    // 7. Integrate position
    this.position.addScaledVector(this.velocity, clampedDt);

    // 8. Soft outer boundary nudges (tight indoors, huge free-roam megacity sky outdoors!)
    const outdoors = this.position.z <= -156;
    const xBound = outdoors ? this.worldBounds.maxX : 54;
    const zMin = outdoors ? this.worldBounds.minZ : -158;
    const yMax = outdoors ? this.worldBounds.maxY : 44;

    if (this.position.x < -xBound) {
      this.position.x = -xBound;
      this.yaw = THREE.MathUtils.lerp(this.yaw, -Math.PI * 0.45, clampedDt * 2.5);
    } else if (this.position.x > xBound) {
      this.position.x = xBound;
      this.yaw = THREE.MathUtils.lerp(this.yaw, Math.PI * 0.45, clampedDt * 2.5);
    }
    if (this.position.z < zMin) {
      this.position.z = zMin;
      this.yaw = THREE.MathUtils.lerp(this.yaw, Math.PI, clampedDt * 2.2);
    } else if (this.position.z > this.worldBounds.maxZ) {
      this.position.z = this.worldBounds.maxZ;
      this.yaw = THREE.MathUtils.lerp(this.yaw, 0, clampedDt * 3);
    }
    if (this.position.y > yMax) {
      this.position.y = yMax;
      this.pitch = Math.min(this.pitch, -0.08);
    }

    // Floor / Harbor water touch (soft skip bounce during 1.8s grace window after spawn/revive!)
    if (this.position.y <= this.worldBounds.minY) {
      if (this.graceTimer > 0) {
        this.position.y = this.worldBounds.minY + 1.4;
        this.pitch = Math.max(this.pitch, 0.14);
      } else {
        events.crashed = true;
        events.hitSurface = true;
        events.crashReason = this.position.z < -156 ? 'Skimmed the harbor surface' : 'Touched down on the floor';
        return events;
      }
    }

    // 9. AABB collision + forgiving side-graze wing-skim bounce + near-miss swoosh detection
    let minSurfaceDist = Infinity;
    for (const box of colliders) {
      const cx = THREE.MathUtils.clamp(this.position.x, box.min.x, box.max.x);
      const cy = THREE.MathUtils.clamp(this.position.y, box.min.y, box.max.y);
      const cz = THREE.MathUtils.clamp(this.position.z, box.min.z, box.max.z);
      const dx = this.position.x - cx;
      const dy = this.position.y - cy;
      const dz = this.position.z - cz;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq < this.planeRadius * this.planeRadius) {
        const horiz = Math.hypot(dx, dz);
        // Gentle wing-skim deflection during spawn grace OR glancing side grazes (boosts flow & retention!)
        if (this.graceTimer > 0 || (horiz > Math.abs(dy) * 1.1 && this.speed < 27)) {
          const inv = 1 / Math.max(Math.sqrt(distSq), 0.01);
          this.position.x += dx * inv * 1.45;
          this.position.y += Math.max(0.25, dy * inv * 0.9);
          this.position.z += dz * inv * 1.45;
          this.speed = Math.max(12, this.speed * 0.88);
          if (this.nearMissCooldown <= 0) {
            events.nearMiss = true;
            this.nearMissCooldown = 1.4;
          }
          continue;
        }
        events.crashed = true;
        events.crashReason = box.label ? `Clipped ${box.label}` : 'Clipped an obstacle';
        return events;
      }

      if (distSq < minSurfaceDist) {
        minSurfaceDist = distSq;
      }
    }

    // Trigger joyful "Near Miss!" bonus when skimming close to furniture or skyscrapers at speed
    if (
      this.nearMissCooldown <= 0 &&
      this.speed > 17 &&
      minSurfaceDist < this.nearMissRadius * this.nearMissRadius
    ) {
      events.nearMiss = true;
      this.nearMissCooldown = 1.6;
      this.boostEnergy = Math.min(100, this.boostEnergy + 18);
    }

    return events;
  }
}
