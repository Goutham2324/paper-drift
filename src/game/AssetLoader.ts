import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type HeroAssetName =
  | 'paper_plane'
  | 'plane_swallowtail'
  | 'plane_jet'
  | 'plane_phoenix'
  | 'cozy_bed'
  | 'brass_desk_lamp'
  | 'alarm_clock'
  | 'coffee_mug'
  | 'studio_fan'
  | 'monstera_plant'
  | 'art_deco_tower'
  | 'clock_tower'
  | 'monorail_car';

const ALL_ASSETS: HeroAssetName[] = [
  'paper_plane',
  'plane_swallowtail',
  'plane_jet',
  'plane_phoenix',
  'cozy_bed',
  'brass_desk_lamp',
  'alarm_clock',
  'coffee_mug',
  'studio_fan',
  'monstera_plant',
  'art_deco_tower',
  'clock_tower',
  'monorail_car',
];

/**
 * Loads all sculpted Headless Blender PBR .glb models from ./models/*.glb
 * and enables soft shadows & balanced PBR IBL environment reflections.
 */
export class AssetLoader {
  private loader = new GLTFLoader();
  private cache = new Map<HeroAssetName, THREE.Group>();

  async preloadAll(onProgress?: (percent: number) => void): Promise<void> {
    let done = 0;
    const total = ALL_ASSETS.length;
    onProgress?.(0);
    await Promise.all(
      ALL_ASSETS.map(async (name) => {
        try {
          const base = import.meta.env.BASE_URL || './';
          const gltf = await this.loader.loadAsync(`${base}models/${name}.glb`);
          const root = gltf.scene;
          root.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              const mat = child.material;
              if (mat instanceof THREE.MeshStandardMaterial) {
                mat.envMapIntensity = 0.52;
              }
            }
          });
          this.cache.set(name, root);
        } catch (err) {
          console.warn(`[AssetLoader] Could not load models/${name}.glb, using fallback.`, err);
        } finally {
          done += 1;
          onProgress?.(Math.round((done / total) * 100));
        }
      })
    );
  }

  has(name: HeroAssetName): boolean {
    return this.cache.has(name);
  }

  clone(name: HeroAssetName): THREE.Group | null {
    const src = this.cache.get(name);
    if (!src) return null;
    return src.clone(true);
  }
}
