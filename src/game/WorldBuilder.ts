import * as THREE from 'three';
import { ProceduralTextures } from './ProceduralTextures';
import { AssetLoader } from './AssetLoader';
import { createDustMotes, createThermalMaterial } from './Shaders';
import { WaterSystem } from './WaterSystem';
import { buildBedroomZone } from './zones/BedroomZone';
import { buildOfficeZone } from './zones/OfficeZone';
import { buildMiniCityZone } from './zones/MiniCityZone';
import {
  BoxCollider,
  LightingMood,
  RingTarget,
  StarCollectible,
  ThermalVolume,
  WindTunnel,
  ZoneId,
} from './types';
import { STAGES, StageRingDef } from './Stages';

/**
 * Orchestrates the entire interconnected 3-zone Paper Plane world:
 * Morning Loft (Bedroom) -> Architect's Study (Office) -> Skyline Diorama (Miniature City)
 * Plus shimmering thermal updraft visuals, Golden Flight Rings, and Origami Star collectibles.
 */
export class WorldBuilder {
  readonly root = new THREE.Group();
  readonly colliders: BoxCollider[] = [];
  readonly thermals: ThermalVolume[] = [];
  readonly windTunnels: WindTunnel[] = [];
  readonly rings: RingTarget[] = [];
  readonly stars: StarCollectible[] = [];

  readonly shaderMaterials: THREE.ShaderMaterial[] = [];
  readonly waterMaterials: THREE.ShaderMaterial[] = [];
  readonly waterSystem: WaterSystem;
  readonly buildingEmissiveMats: THREE.MeshStandardMaterial[] = [];

  private animatedUpdaters: Array<(time: number, dt: number) => void> = [];
  private dustMat: THREE.ShaderMaterial;
  private ringsGroup = new THREE.Group();

  constructor(textures: ProceduralTextures, assets: AssetLoader, mood: LightingMood) {
    // Build all 3 connected, seamless zones
    buildBedroomZone({
      scene: this.root,
      textures,
      assets,
      colliders: this.colliders,
      thermals: this.thermals,
      shaderMaterials: this.shaderMaterials,
      animatedUpdaters: this.animatedUpdaters,
    });

    buildOfficeZone({
      scene: this.root,
      textures,
      assets,
      colliders: this.colliders,
      thermals: this.thermals,
      windTunnels: this.windTunnels,
      shaderMaterials: this.shaderMaterials,
      animatedUpdaters: this.animatedUpdaters,
    });

    this.waterSystem = new WaterSystem(mood);

    buildMiniCityZone({
      scene: this.root,
      textures,
      assets,
      colliders: this.colliders,
      thermals: this.thermals,
      shaderMaterials: this.shaderMaterials,
      animatedUpdaters: this.animatedUpdaters,
      mood,
      buildingEmissiveMats: this.buildingEmissiveMats,
      waterMaterials: this.waterMaterials,
      waterSystem: this.waterSystem,
    });

    // Build shimmering rising thermal columns for every thermal volume
    this.buildThermalVisuals();

    // Dynamic stage ring container + Origami Stars
    this.root.add(this.ringsGroup);
    this.loadStageRings(STAGES[3].rings); // Show full scenic rings on title flyover
    this.buildOrigamiStars();

    // Floating sunlit dust motes spanning the entire world
    const dust = createDustMotes(700);
    this.dustMat = dust.material;
    this.root.add(dust.points);
  }

  private buildThermalVisuals(): void {
    for (const thermal of this.thermals) {
      const mat = createThermalMaterial(thermal.color);
      this.shaderMaterials.push(mat);

      const outerCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(thermal.radius * 0.78, thermal.radius * 0.45, thermal.height, 24, 14, true),
        mat
      );
      outerCyl.position.set(
        thermal.position.x,
        thermal.position.y + thermal.height * 0.5,
        thermal.position.z
      );
      this.root.add(outerCyl);

      // Soft warm glow ring at base of thermal
      const baseRing = new THREE.Mesh(
        new THREE.RingGeometry(thermal.radius * 0.25, thermal.radius * 0.6, 24),
        new THREE.MeshBasicMaterial({
          color: thermal.color,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      baseRing.rotation.x = -Math.PI * 0.5;
      baseRing.position.set(thermal.position.x, thermal.position.y + 0.25, thermal.position.z);
      this.root.add(baseRing);
    }
  }

  loadStageRings(specs: StageRingDef[]): void {
    // Dispose & clear previous stage rings cleanly
    while (this.ringsGroup.children.length > 0) {
      const child = this.ringsGroup.children[0];
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      this.ringsGroup.remove(child);
    }
    this.rings.length = 0;

    specs.forEach((s, idx) => {
      this.appendRing(s, idx);
    });
  }

  appendRing(s: StageRingDef, id: number): RingTarget {
    const r = s.radius ?? 4.6;
    const ringGroup = new THREE.Group();
    ringGroup.position.set(s.pos[0], s.pos[1], s.pos[2]);
    ringGroup.rotation.y = s.rotY ?? 0;

    const color = s.isGate ? '#ff9f43' : '#ffd166';
    const torusMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: s.isGate ? 1.05 : 0.72,
      roughness: 0.28,
      metalness: 0.65,
    });

    const outerTorus = new THREE.Mesh(
      new THREE.TorusGeometry(r, s.isGate ? 0.32 : 0.21, 12, 42),
      torusMat
    );
    ringGroup.add(outerTorus);

    const innerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(r - 0.25, 32), innerMat);
    ringGroup.add(innerDisc);

    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), torusMat);
      pip.position.set(Math.cos(ang) * (r + 0.65), Math.sin(ang) * (r + 0.65), 0);
      ringGroup.add(pip);
    }

    this.ringsGroup.add(ringGroup);

    const cp = new THREE.Vector3(s.pos[0], Math.max(s.pos[1] + 1.0, 9), s.pos[2] + 9);
    const ring: RingTarget = {
      id,
      position: new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]),
      rotationY: s.rotY ?? 0,
      radius: r + 1.35,
      zone: s.zone,
      collected: false,
      isGate: s.isGate,
      mesh: ringGroup,
      checkpointPos: cp,
      checkpointYaw: s.rotY ?? 0,
    };
    this.rings.push(ring);
    return ring;
  }

  removeRing(ring: RingTarget): void {
    const idx = this.rings.indexOf(ring);
    if (idx !== -1) this.rings.splice(idx, 1);
    ring.mesh.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.ringsGroup.remove(ring.mesh);
  }

  private buildOrigamiStars(): void {
    const starCoords: Array<[number, number, number, ZoneId]> = [
      // Bedroom stars (reward exploring bed, lamp, window thermals, ceiling fan)
      [-26, 14, 16, 'bedroom'],
      [-36, 24, 4, 'bedroom'],
      [25, 21, -22, 'bedroom'],
      [24, 22, 12, 'bedroom'],
      [-35, 22, -24, 'bedroom'],
      [0, 26, -6, 'bedroom'],

      // Office stars (reward diving over blueprints, steam updraft, wind tunnels, plants)
      [-26, 20, -82, 'office'],
      [23, 28, -84, 'office'],
      [-18, 17, -96, 'office'],
      [-12, 18, -118, 'office'],
      [24, 22, -124, 'office'],
      [-24, 16, -138, 'office'],

      // Miniature City stars (bridge underpass, clock towers, park fountain, rooftops, spires)
      [0, 6.5, -215, 'city'], // daring fly-UNDER the Suspension Bridge!
      [-64, 51, -202, 'city'],
      [42, 48, -198, 'city'],
      [74, 86, -204, 'city'],
      [-40, 24, -272, 'city'], // Park Fountain thermal!
      [48, 73, -272, 'city'],
      [0, 22, -254, 'city'],  // Above monorail viaduct!
      [66, 74, -268, 'city'], // Art Deco spire crown!
      [-44, 46, -306, 'city'],
      [0, 38, -346, 'city'],  // Finale updraft spire!
    ];

    const starMat = new THREE.MeshStandardMaterial({
      color: '#ffe066',
      emissive: '#ffb703',
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.55,
    });

    starCoords.forEach(([x, y, z, zone], idx) => {
      const g = new THREE.Group();
      // Stylized 2-tetrahedron origami paper star
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), starMat);
      const cross = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), starMat);
      cross.rotation.set(Math.PI * 0.25, Math.PI * 0.25, 0);
      g.add(core, cross);
      g.position.set(x, y, z);
      this.root.add(g);

      this.stars.push({
        id: idx,
        position: new THREE.Vector3(x, y, z),
        zone,
        collected: false,
        mesh: g,
        baseY: y,
        phase: idx * 0.7,
      });
    });
  }

  resetCollectibles(): void {
    for (const r of this.rings) {
      r.collected = false;
      r.mesh.visible = true;
      r.mesh.scale.setScalar(1);
    }
    for (const s of this.stars) {
      s.collected = false;
      s.mesh.visible = true;
      s.mesh.scale.setScalar(1);
    }
  }

  update(time: number, dt: number): void {
    this.dustMat.uniforms.uTime.value = time;

    for (const mat of this.shaderMaterials) {
      if (mat.uniforms.uTime) {
        mat.uniforms.uTime.value = time;
      }
    }
    for (const wm of this.waterMaterials) {
      wm.uniforms.uTime.value = time;
    }
    this.waterSystem.update(time);
    for (const fn of this.animatedUpdaters) {
      fn(time, dt);
    }

    // Gentle pulse & spin on uncollected rings and origami stars
    for (const ring of this.rings) {
      if (!ring.collected) {
        const pulse = 1 + Math.sin(time * 2.4 + ring.id * 0.5) * 0.035;
        ring.mesh.scale.setScalar(pulse);
      }
    }

    for (const star of this.stars) {
      if (!star.collected) {
        star.mesh.rotation.y = time * 1.8 + star.phase;
        star.mesh.rotation.x = Math.sin(time * 1.4 + star.phase) * 0.25;
        star.mesh.position.y = star.baseY + Math.sin(time * 2.2 + star.phase) * 0.65;
      }
    }
  }
}
