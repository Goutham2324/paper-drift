import * as THREE from 'three';
import { ProceduralTextures } from './ProceduralTextures';
import { AssetLoader } from './AssetLoader';

/**
 * Handcrafted crisp folded origami paper plane (powered by headless Blender sculpted GLB
 * when loaded, with procedural fallback) + real-time wingtip ribbon trails.
 * Oriented facing -Z (nose at z = -1.28, tail at z = +0.84, wingspan = 1.84).
 */
export class PaperPlaneModel {
  readonly group = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  readonly trailGroup = new THREE.Group();

  private leftWingPivot = new THREE.Group();
  private rightWingPivot = new THREE.Group();
  private blenderPlaneRoot: THREE.Group | null = null;
  private leftTipAnchor = new THREE.Object3D();
  private rightTipAnchor = new THREE.Object3D();

  // Dynamic wingtip ribbon trail buffers
  private readonly trailPointsCount = 34;
  private leftHistory: THREE.Vector3[] = [];
  private rightHistory: THREE.Vector3[] = [];
  private leftRibbonGeo: THREE.BufferGeometry;
  private rightRibbonGeo: THREE.BufferGeometry;
  private leftRibbonMat: THREE.MeshBasicMaterial;
  private rightRibbonMat: THREE.MeshBasicMaterial;

  private tempVecA = new THREE.Vector3();
  private tempVecB = new THREE.Vector3();
  private tempUp = new THREE.Vector3();
  private trailInitialized = false;

  constructor(textures: ProceduralTextures, assets?: AssetLoader) {
    const glbPlane = assets?.clone('paper_plane') ?? null;

    if (glbPlane) {
      // Sculpted Blender GLB origami dart (with Solidify paper thickness, Bevel creases, gold nose foil)
      this.blenderPlaneRoot = glbPlane;
      this.bodyGroup.add(glbPlane);
      this.leftTipAnchor.position.set(-0.9, 0.22, 0.78);
      this.rightTipAnchor.position.set(0.9, 0.22, 0.78);
      this.bodyGroup.add(this.leftTipAnchor, this.rightTipAnchor);
    } else {
      const paperTex = textures.paperGrain();

      const paperMat = new THREE.MeshStandardMaterial({
        map: paperTex,
        color: new THREE.Color('#fffcf5'),
        roughness: 0.72,
        metalness: 0.02,
        side: THREE.DoubleSide,
      });

      const innerCreaseMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#efe7d8'),
        roughness: 0.85,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });

      const accentStripeMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#e86a4a'),
        roughness: 0.55,
        metalness: 0.05,
        side: THREE.DoubleSide,
      });

      const keelGeo = new THREE.BufferGeometry();
      const keelVerts = new Float32Array([
        0, 0.02, -1.25,
        -0.05, 0.02, 0.82,
        0, -0.26, 0.65,
        0, 0.02, -1.25,
        0, -0.26, 0.65,
        0.05, 0.02, 0.82,
      ]);
      keelGeo.setAttribute('position', new THREE.BufferAttribute(keelVerts, 3));
      keelGeo.computeVertexNormals();
      const keelMesh = new THREE.Mesh(keelGeo, innerCreaseMat);
      keelMesh.castShadow = true;
      keelMesh.receiveShadow = true;
      this.bodyGroup.add(keelMesh);

      const buildWing = (side: -1 | 1): THREE.Group => {
        const pivot = new THREE.Group();
        const s = side;
        const wingGeo = new THREE.BufferGeometry();
        const verts = new Float32Array([
          0, 0.02, -1.25,
          s * 0.05, 0.02, 0.82,
          s * 0.78, 0.09, 0.68,
          0, 0.02, -1.25,
          s * 0.24, 0.045, 0.78,
          s * 0.05, -0.05, 0.80,
          s * 0.78, 0.09, 0.68,
          s * 0.52, 0.065, -0.05,
          s * 0.88, 0.21, 0.76,
        ]);
        const uvs = new Float32Array([
          0.5, 0.0, 0.5, 1.0, 1.0, 0.9,
          0.5, 0.0, 0.65, 1.0, 0.5, 1.0,
          0.95, 0.9, 0.8, 0.4, 1.0, 1.0,
        ]);
        wingGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        wingGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        wingGeo.computeVertexNormals();

        const wingMesh = new THREE.Mesh(wingGeo, paperMat);
        wingMesh.castShadow = true;
        wingMesh.receiveShadow = true;
        pivot.add(wingMesh);

        const stripeGeo = new THREE.BufferGeometry();
        const stripeVerts = new Float32Array([
          s * 0.46, 0.068, -0.1,
          s * 0.68, 0.088, 0.70,
          s * 0.77, 0.095, 0.68,
        ]);
        stripeGeo.setAttribute('position', new THREE.BufferAttribute(stripeVerts, 3));
        stripeGeo.computeVertexNormals();
        pivot.add(new THREE.Mesh(stripeGeo, accentStripeMat));

        const edges = new THREE.EdgesGeometry(wingGeo, 18);
        pivot.add(
          new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({ color: '#c9bca8', transparent: true, opacity: 0.45 })
          )
        );
        return pivot;
      };

      this.leftWingPivot = buildWing(-1);
      this.rightWingPivot = buildWing(1);
      this.bodyGroup.add(this.leftWingPivot, this.rightWingPivot);
      this.leftTipAnchor.position.set(-0.84, 0.18, 0.74);
      this.rightTipAnchor.position.set(0.84, 0.18, 0.74);
      this.leftWingPivot.add(this.leftTipAnchor);
      this.rightWingPivot.add(this.rightTipAnchor);
    }

    this.group.add(this.bodyGroup);

    this.leftRibbonGeo = this.createRibbonGeometry();
    this.rightRibbonGeo = this.createRibbonGeometry();

    this.leftRibbonMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff9ee'),
      transparent: true,
      opacity: 0.36,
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
    // Subtle aerodynamic wing flex & paper flutter
    const flutter = Math.sin(time * (14 + speed * 0.4)) * (0.008 + (boosting ? 0.015 : 0));
    const tuck = boosting ? 0.14 : 0;
    const thermalLiftFlex = inThermal ? 0.08 : 0;

    if (this.blenderPlaneRoot) {
      // Subtle aerodynamic streamline & buoyancy shimmer on the sculpted GLB plane
      const targetScaleX = boosting ? 0.91 : inThermal ? 1.04 : 1.0;
      const targetScaleZ = boosting ? 1.09 : 1.0;
      this.blenderPlaneRoot.scale.x = THREE.MathUtils.lerp(
        this.blenderPlaneRoot.scale.x,
        targetScaleX,
        Math.min(1, dt * 8)
      );
      this.blenderPlaneRoot.scale.z = THREE.MathUtils.lerp(
        this.blenderPlaneRoot.scale.z,
        targetScaleZ,
        Math.min(1, dt * 8)
      );
      this.blenderPlaneRoot.rotation.z = flutter * 1.4;
    } else {
      this.leftWingPivot.rotation.z = THREE.MathUtils.lerp(
        this.leftWingPivot.rotation.z,
        -tuck + thermalLiftFlex + flutter + roll * 0.05,
        Math.min(1, dt * 10)
      );
      this.rightWingPivot.rotation.z = THREE.MathUtils.lerp(
        this.rightWingPivot.rotation.z,
        tuck - thermalLiftFlex - flutter + roll * 0.05,
        Math.min(1, dt * 10)
      );
    }

    // Update world-space ribbon trails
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

    const baseWidth = boosting ? 0.14 : inThermal ? 0.11 : 0.07;
    const opacity = THREE.MathUtils.clamp((speed - 9) / 24, 0.12, 0.58) * (boosting ? 1.35 : 1);
    const trailColor = boosting ? '#ffd285' : inThermal ? '#8ef5e4' : '#fff8ec';

    this.leftRibbonMat.opacity = Math.min(0.68, opacity);
    this.rightRibbonMat.opacity = Math.min(0.68, opacity);
    this.leftRibbonMat.color.set(trailColor);
    this.rightRibbonMat.color.set(trailColor);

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
