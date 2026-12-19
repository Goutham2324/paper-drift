import * as THREE from 'three';
import { ProceduralTextures } from './ProceduralTextures';
import { AssetLoader } from './AssetLoader';
import { PLANE_CATALOG, PlaneSpec, TRAIL_CATALOG, TrailSpec } from './types';

/**
 * Supports live switching between all 4 Headless Blender sculpted origami planes
 * + 5 unlockable wingtip ribbon trail styles (including animated Aurora Prism!).
 */
export class PaperPlaneModel {
  readonly group = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  readonly trailGroup = new THREE.Group();

  private textures: ProceduralTextures;
  private assets?: AssetLoader;
  private activeMeshRoot: THREE.Object3D | null = null;
  private leftTipAnchor = new THREE.Object3D();
  private rightTipAnchor = new THREE.Object3D();

  private trailSpec: TrailSpec = TRAIL_CATALOG[0];

  // Dynamic wingtip ribbon trail buffers
  private readonly trailPointsCount = 36;
  private leftHistory: THREE.Vector3[] = [];
  private rightHistory: THREE.Vector3[] = [];
  private leftRibbonGeo: THREE.BufferGeometry;
  private rightRibbonGeo: THREE.BufferGeometry;
  private leftRibbonMat: THREE.MeshBasicMaterial;
  private rightRibbonMat: THREE.MeshBasicMaterial;

  private tempVecA = new THREE.Vector3();
  private tempVecB = new THREE.Vector3();
  private tempUp = new THREE.Vector3();
  private tempColor = new THREE.Color();
  private trailInitialized = false;

  constructor(
    textures: ProceduralTextures,
    assets?: AssetLoader,
    initialPlane: PlaneSpec = PLANE_CATALOG[0],
    initialTrail: TrailSpec = TRAIL_CATALOG[0]
  ) {
    this.textures = textures;
    this.assets = assets;
    this.trailSpec = initialTrail;

    this.bodyGroup.add(this.leftTipAnchor, this.rightTipAnchor);
    this.group.add(this.bodyGroup);

    this.leftRibbonGeo = this.createRibbonGeometry();
    this.rightRibbonGeo = this.createRibbonGeometry();

    this.leftRibbonMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(initialTrail.color),
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rightRibbonMat = this.leftRibbonMat.clone();

    const leftRibbon = new THREE.Mesh(this.leftRibbonGeo, this.leftRibbonMat);
    const rightRibbon = new THREE.Mesh(this.rightRibbonGeo, this.rightRibbonMat);
    leftRibbon.frustumCulled = false;
    rightRibbon.frustumCulled = false;
    this.trailGroup.add(leftRibbon, rightRibbon);

    for (let i = 0; i < this.trailPointsCount; i++) {
      this.leftHistory.push(new THREE.Vector3());
      this.rightHistory.push(new THREE.Vector3());
    }

    this.setPlane(initialPlane);
  }

  setPlane(spec: PlaneSpec): void {
    if (this.activeMeshRoot) {
      this.bodyGroup.remove(this.activeMeshRoot);
      this.activeMeshRoot = null;
    }

    const glb = this.assets?.clone(spec.assetName) ?? null;
    if (glb) {
      this.activeMeshRoot = glb;
    } else {
      this.activeMeshRoot = this.buildFallbackMesh(spec.accent);
    }

    this.bodyGroup.add(this.activeMeshRoot);
    const [wx, wy, wz] = spec.wingtipOffset;
    this.leftTipAnchor.position.set(-wx, wy, wz);
    this.rightTipAnchor.position.set(wx, wy, wz);
    this.resetTrails();
  }

  setTrail(spec: TrailSpec): void {
    this.trailSpec = spec;
  }

  private buildFallbackMesh(accentHex: string): THREE.Group {
    const g = new THREE.Group();
    const paperMat = new THREE.MeshStandardMaterial({
      map: this.textures.paperGrain(),
      color: '#fffcf5',
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });

    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([
          0, 0.02, -1.25, -0.05, 0.02, 0.82, -0.82, 0.12, 0.72,
          0, 0.02, -1.25, 0.82, 0.12, 0.72, 0.05, 0.02, 0.82,
          0, 0.02, -1.25, 0, -0.26, 0.65, -0.05, 0.02, 0.82,
          0, 0.02, -1.25, 0.05, 0.02, 0.82, 0, -0.26, 0.65,
        ]),
        3
      )
    );
    wingGeo.computeVertexNormals();
    const m = new THREE.Mesh(wingGeo, paperMat);
    m.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 4), accentMat);
    tip.rotation.x = -Math.PI * 0.5;
    tip.position.set(0, 0.03, -1.02);
    g.add(m, tip);
    return g;
  }

  private createRibbonGeometry(): THREE.BufferGeometry {
    const segs = this.trailPointsCount;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(segs * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < segs - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    return geo;
  }

  resetTrails(): void {
    this.trailInitialized = false;
  }

  updateVisuals(
    dt: number,
    time: number,
    speed: number,
    roll: number,
    boosting: boolean,
    inThermal: boolean
  ): void {
    const flutter = Math.sin(time * (14 + speed * 0.4)) * (0.008 + (boosting ? 0.015 : 0));

    if (this.activeMeshRoot) {
      const targetScaleX = boosting ? 0.91 : inThermal ? 1.05 : 1.0;
      const targetScaleZ = boosting ? 1.09 : 1.0;
      this.activeMeshRoot.scale.x = THREE.MathUtils.lerp(
        this.activeMeshRoot.scale.x,
        targetScaleX,
        Math.min(1, dt * 8)
      );
      this.activeMeshRoot.scale.z = THREE.MathUtils.lerp(
        this.activeMeshRoot.scale.z,
        targetScaleZ,
        Math.min(1, dt * 8)
      );
      this.activeMeshRoot.rotation.z = flutter * 1.4 + roll * 0.03;
    }

    this.group.updateMatrixWorld(true);
    this.leftTipAnchor.getWorldPosition(this.tempVecA);
    this.rightTipAnchor.getWorldPosition(this.tempVecB);

    if (!this.trailInitialized) {
      for (let i = 0; i < this.trailPointsCount; i++) {
        this.leftHistory[i].copy(this.tempVecA);
        this.rightHistory[i].copy(this.tempVecB);
      }
      this.trailInitialized = true;
    } else {
      for (let i = this.trailPointsCount - 1; i > 0; i--) {
        this.leftHistory[i].copy(this.leftHistory[i - 1]);
        this.rightHistory[i].copy(this.rightHistory[i - 1]);
      }
      this.leftHistory[0].copy(this.tempVecA);
      this.rightHistory[0].copy(this.tempVecB);
    }

    const baseWidth = boosting ? 0.16 : inThermal ? 0.12 : 0.075;
    const opacity = THREE.MathUtils.clamp((speed - 9) / 22, 0.16, 0.62) * (boosting ? 1.35 : 1);

    this.leftRibbonMat.opacity = Math.min(0.75, opacity);
    this.rightRibbonMat.opacity = Math.min(0.75, opacity);

    if (this.trailSpec.isAurora) {
      const hue = (time * 0.28) % 1;
      this.tempColor.setHSL(hue, 0.92, 0.68);
      this.leftRibbonMat.color.copy(this.tempColor);
      this.tempColor.setHSL((hue + 0.14) % 1, 0.92, 0.68);
      this.rightRibbonMat.color.copy(this.tempColor);
    } else if (boosting) {
      this.leftRibbonMat.color.set('#ffd275').lerp(new THREE.Color(this.trailSpec.color), 0.35);
      this.rightRibbonMat.color.copy(this.leftRibbonMat.color);
    } else if (inThermal) {
      this.leftRibbonMat.color.set('#80f5e6').lerp(new THREE.Color(this.trailSpec.color), 0.4);
      this.rightRibbonMat.color.copy(this.leftRibbonMat.color);
    } else {
      this.leftRibbonMat.color.set(this.trailSpec.color);
      this.rightRibbonMat.color.set(this.trailSpec.color);
    }

    this.tempUp.set(0, 1, 0).applyQuaternion(this.group.quaternion);
    this.writeRibbonBuffer(this.leftRibbonGeo, this.leftHistory, baseWidth);
    this.writeRibbonBuffer(this.rightRibbonGeo, this.rightHistory, baseWidth);
  }

  private writeRibbonBuffer(
    geo: THREE.BufferGeometry,
    history: THREE.Vector3[],
    maxWidth: number
  ): void {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < history.length; i++) {
      const t = 1 - i / (history.length - 1);
      const halfW = maxWidth * t * 0.5;
      const p = history[i];
      const idx = i * 6;
      arr[idx] = p.x + this.tempUp.x * halfW;
      arr[idx + 1] = p.y + this.tempUp.y * halfW;
      arr[idx + 2] = p.z + this.tempUp.z * halfW;

      arr[idx + 3] = p.x - this.tempUp.x * halfW;
      arr[idx + 4] = p.y - this.tempUp.y * halfW;
      arr[idx + 5] = p.z - this.tempUp.z * halfW;
    }
    pos.needsUpdate = true;
  }
}
