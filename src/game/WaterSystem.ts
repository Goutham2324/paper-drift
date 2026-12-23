import * as THREE from 'three';
import { LightingMood } from './types';
import { MOOD_PALETTES } from './Shaders';

export const WATER_SURFACE_Y = -0.22;

interface WaterMoodLook {
  shallow: THREE.Color;
  mid: THREE.Color;
  deep: THREE.Color;
  sssColor: THREE.Color;
  causticColor: THREE.Color;
  fogTint: THREE.Color;
  reflectionStrength: number;
  causticStrength: number;
  specIntensity: number;
}

const WATER_LOOKS: Record<LightingMood, WaterMoodLook> = {
  morning: {
    shallow: new THREE.Color('#3ad8ca'),
    mid: new THREE.Color('#0a7882'),
    deep: new THREE.Color('#04374f'),
    sssColor: new THREE.Color('#28ebd0'),
    causticColor: new THREE.Color('#e2fff9'),
    fogTint: new THREE.Color('#dce8f2'),
    reflectionStrength: 0.90,
    causticStrength: 0.78,
    specIntensity: 2.05,
  },
  golden: {
    shallow: new THREE.Color('#29c9b8'),
    mid: new THREE.Color('#07646d'),
    deep: new THREE.Color('#042c40'),
    sssColor: new THREE.Color('#20d9b8'),
    causticColor: new THREE.Color('#cffff2'),
    fogTint: new THREE.Color('#8d7f96'),
    reflectionStrength: 0.96,
    causticStrength: 0.76,
    specIntensity: 2.45,
  },
  twilight: {
    shallow: new THREE.Color('#1d7d96'),
    mid: new THREE.Color('#093c59'),
    deep: new THREE.Color('#04152e'),
    sssColor: new THREE.Color('#2a9fb8'),
    causticColor: new THREE.Color('#7de0f5'),
    fogTint: new THREE.Color('#3d3266'),
    reflectionStrength: 0.98,
    causticStrength: 0.48,
    specIntensity: 1.85,
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Tileable periodic multi-octave heightfield -> tangent-space RGB normal map.
 * Uses Canvas 2D so it loads instantaneously with zero network requests.
 */
function createSeamlessNormalMap(size = 256): THREE.CanvasTexture {
  const height = new Float32Array(size * size);
  const rand = mulberry32(1337);

  // Sum of periodic wavelets in integer Fourier frequencies so tile edges match EXACTLY
  const waveCount = 26;
  const waves: Array<{ kx: number; ky: number; phase: number; amp: number }> = [];
  for (let i = 0; i < waveCount; i++) {
    const freqTier = i < 6 ? 2 + Math.floor(rand() * 3) : i < 15 ? 5 + Math.floor(rand() * 5) : 10 + Math.floor(rand() * 10);
    const angle = rand() * Math.PI * 2;
    let kx = Math.round(Math.cos(angle) * freqTier);
    let ky = Math.round(Math.sin(angle) * freqTier);
    if (kx === 0 && ky === 0) kx = 1;
    const amp = 1.0 / (0.8 + freqTier * 0.65);
    waves.push({ kx, ky, phase: rand() * Math.PI * 2, amp });
  }

  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0;
      for (let i = 0; i < waveCount; i++) {
        const w = waves[i];
        const s = Math.sin(twoPi * (w.kx * u + w.ky * v) + w.phase);
        // Slightly sharper crests (trochoid-like bias) for crisp liquid normals
        h += (s + 0.24 * s * Math.abs(s)) * w.amp;
      }
      height[y * size + x] = h;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const strength = 2.65;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + 1.0);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Tileable Voronoi cellular caustic web (inspired by @itsfazley's crystal-clear water!).
 * Computes exact toroidal F2 - F1 distance so filament edges glow bright & razor-clean.
 */
function createSeamlessCausticMap(size = 256): THREE.CanvasTexture {
  const rand = mulberry32(4242);
  const numPts = 28;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < numPts; i++) {
    pts.push([rand(), rand()]);
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let d1 = 99;
      let d2 = 99;
      for (let i = 0; i < numPts; i++) {
        let dx = Math.abs(u - pts[i][0]);
        let dy = Math.abs(v - pts[i][1]);
        if (dx > 0.5) dx = 1.0 - dx;
        if (dy > 0.5) dy = 1.0 - dy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) {
          d2 = d;
        }
      }
      const edge = Math.max(0, d2 - d1);
      // Sharp bright interlocking sunlight web with soft halo
      const sharp = Math.pow(Math.max(0, 1.0 - edge / 0.055), 3.4);
      const glow = Math.pow(Math.max(0, 1.0 - edge / 0.12), 2.2) * 0.25;
      const val = Math.min(1, sharp + glow);
      const byte = Math.round(val * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = byte;
      img.data[idx + 1] = byte;
      img.data[idx + 2] = byte;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Tileable organic foam & breakup noise map.
 */
function createSeamlessFoamNoiseMap(size = 256): THREE.CanvasTexture {
  const rand = mulberry32(9001);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const numPts = 34;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < numPts; i++) {
    pts.push([rand(), rand()]);
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let d1 = 99;
      for (let i = 0; i < numPts; i++) {
        let dx = Math.abs(u - pts[i][0]);
        let dy = Math.abs(v - pts[i][1]);
        if (dx > 0.5) dx = 1.0 - dx;
        if (dy > 0.5) dy = 1.0 - dy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) d1 = d;
      }
      // Webby sea-foam lace pattern mixed with smooth sine cloud
      const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 6 + Math.cos(v * Math.PI * 4));
      const lace = Math.min(1, Math.pow(d1 * 7.8, 1.55));
      const val = Math.min(1, Math.max(0, lace * 0.72 + wave * 0.28));
      const byte = Math.round(val * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = byte;
      img.data[idx + 1] = byte;
      img.data[idx + 2] = byte;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Rich painterly sunlit sandy seabed with smooth limestone cobbles, pebbles,
 * mossy jade shelves & rippled sand bars (Canvas 2D).
 */
function createSeabedTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(2026);

  // Warm turquoise-tinted limestone sand base
  ctx.fillStyle = '#92b6aa';
  ctx.fillRect(0, 0, size, size);

  // Tileable sand ripples
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * size;
    const grad = ctx.createLinearGradient(0, y - 6, 0, y + 6);
    grad.addColorStop(0, 'rgba(195, 224, 210, 0)');
    grad.addColorStop(0.45, 'rgba(218, 236, 220, 0.28)');
    grad.addColorStop(0.75, 'rgba(72, 118, 112, 0.16)');
    grad.addColorStop(1, 'rgba(72, 118, 112, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      const wave = Math.sin((x / size) * Math.PI * 4 + i * 0.65) * 4.5;
      ctx.lineTo(x, y + wave);
    }
    ctx.lineTo(size, y + 14);
    ctx.lineTo(0, y + 14);
    ctx.closePath();
    ctx.fill();
  }

  // Mossy olive-emerald rocky reef patches (wrapped across tile borders!)
  for (let i = 0; i < 38; i++) {
    const rx = rand() * size;
    const ry = rand() * size;
    const rad = 18 + rand() * 52;
    const isMoss = rand() > 0.36;
    const col = isMoss ? 'rgba(34, 88, 74, 0.38)' : 'rgba(66, 98, 92, 0.30)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const g = ctx.createRadialGradient(rx + ox, ry + oy, rad * 0.1, rx + ox, ry + oy, rad);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(34, 88, 74, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(rx + ox, ry + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Smooth river cobbles & limestone pebbles
  for (let i = 0; i < 260; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 2.5 + rand() * 9.5;
    const rot = rand() * Math.PI;
    const shade = Math.floor(82 + rand() * 95);
    const fill = rand() > 0.5
      ? `rgba(${shade}, ${shade + 22}, ${shade + 14}, 0.52)`
      : `rgba(${Math.max(25, shade - 35)}, ${Math.max(55, shade)}, ${Math.max(52, shade - 5)}, 0.45)`;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.3, pr * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

interface MarineSwimmer {
  group: THREE.Group;
  shadow: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  depthY: number;
  dir: number;
  bodyParts: THREE.Mesh[];
  isRay?: boolean;
}

/**
 * High-craft real-time harbor water system combining:
 * - @0xMovez / Jade Passage techniques: real planar reflections (oblique near-plane camera),
 *   jade-emerald Beer-Lambert depth absorption, layered organic ripples, boat Kelvin V-wakes
 * - @itsfazley techniques: Canvas 2D + GLSL crystal-clear water revealing a sculpted sandy seabed,
 *   dual-layer Voronoi caustics, and graceful gliding submerged fish & manta rays!
 */
export class WaterSystem {
  readonly group = new THREE.Group();
  readonly waterMesh: THREE.Mesh;
  readonly waterMaterial: THREE.ShaderMaterial;
  private seabedMesh: THREE.Mesh;
  private marineGroup = new THREE.Group();
  private swimmers: MarineSwimmer[] = [];
  private seabedMat: THREE.MeshStandardMaterial;

  // Planar reflection state (mirror camera + half-res linear WebGLRenderTarget)
  private reflectionRT: THREE.WebGLRenderTarget;
  private reflectionsEnabled = true;
  private virtualCamera = new THREE.PerspectiveCamera();
  private textureMatrix = new THREE.Matrix4();
  private reflectorPlane = new THREE.Plane();
  private normal = new THREE.Vector3();
  private reflectorWorldPos = new THREE.Vector3();
  private cameraWorldPos = new THREE.Vector3();
  private rotationMatrix = new THREE.Matrix4();
  private lookAtPos = new THREE.Vector3();
  private clipPlane = new THREE.Vector4();
  private viewVec = new THREE.Vector3();
  private targetVec = new THREE.Vector3();
  private qVec = new THREE.Vector4();

  private boatUniforms = [
    new THREE.Vector4(-9.5, -240, 0, -1),
    new THREE.Vector4(9.5, -220, 0, 1),
  ];

  private normalMap: THREE.CanvasTexture;
  private causticMap: THREE.CanvasTexture;
  private foamNoiseMap: THREE.CanvasTexture;
  private seabedMap: THREE.CanvasTexture;

  constructor(mood: LightingMood) {
    this.group.name = 'JadeHarborWaterSystem';

    this.normalMap = createSeamlessNormalMap(128);
    this.causticMap = createSeamlessCausticMap(128);
    this.foamNoiseMap = createSeamlessFoamNoiseMap(128);
    this.seabedMap = createSeabedTexture(256);

    this.reflectionRT = new THREE.WebGLRenderTarget(512, 288, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
      generateMipmaps: false,
    });

    // 1. Sculpted Sandy/Rocky Harbor Seabed sitting under the crystal-clear jade water
    const bedGeo = new THREE.PlaneGeometry(420, 420, 72, 72);
    bedGeo.rotateX(-Math.PI * 0.5);
    const pos = bedGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i) - 310;
      const d = WaterSystem.sampleDepthAt(wx, wz);
      // Slight gentle sandy shoal undulations on the riverbed floor
      const ripple = Math.sin(wx * 0.08) * Math.cos(wz * 0.07) * 0.22;
      pos.setY(i, WATER_SURFACE_Y - Math.max(0.45, d) + ripple);
    }
    bedGeo.computeVertexNormals();

    this.seabedMat = new THREE.MeshStandardMaterial({
      map: this.seabedMap,
      roughness: 0.94,
      metalness: 0.0,
      color: new THREE.Color('#c9e5dc'),
    });
    this.seabedMesh = new THREE.Mesh(bedGeo, this.seabedMat);
    this.seabedMesh.position.set(0, 0, -310);
    this.seabedMesh.receiveShadow = true;
    this.group.add(this.seabedMesh);

    // 2. Submerged gliding fish school & graceful manta rays (visible right through the crystal jade water!)
    this.buildMarineLife();
    this.group.add(this.marineGroup);

    // 3. Single Seamless Warped-Density Water Surface Mesh (dense quads in hero harbor, smooth out to horizon!)
    // Spans Z ∈ [-1300, -155.8] so ZERO water ever bleeds underneath the wooden terrace or Office floor!
    const segX = 112;
    const segZ = 112;
    const waterGeo = new THREE.PlaneGeometry(1, 1, segX, segZ);
    const wPos = waterGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wPos.count; i++) {
      // Raw u, v in [-0.5, 0.5]
      const u = wPos.getX(i) * 2.0; // [-1, 1]
      const v = wPos.getY(i) + 0.5; // [0, 1] (0 = south/near terrace edge, 1 = far north horizon)

      // Cubic warp keeps dense ~1.8m quads across the hero canal X ∈ [-140, 140], stretching smoothly to ±960m
      const wx = Math.sign(u) * (Math.abs(u) * 185.0 + Math.pow(Math.abs(u), 3.0) * 780.0);
      // Dense ~1.6m quads from terrace edge (-155.8) across bridge (-215) & islands (-360), out to -1340m!
      // NOTE: After rotation.x = -PI/2, worldZ = -localY, so localY = -worldZ (+155.8 .. +1340.8).
      const wz = -155.8 - (v * 235.0 + Math.pow(v, 3.2) * 950.0);
      wPos.setXYZ(i, wx, -wz, 0);
    }
    waterGeo.computeVertexNormals();

    const p = MOOD_PALETTES[mood];
    const look = WATER_LOOKS[mood];

    this.waterMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms: {
        uTime: { value: 0 },
        uNormalMap: { value: this.normalMap },
        uCausticMap: { value: this.causticMap },
        uFoamMap: { value: this.foamNoiseMap },
        uSeabedMap: { value: this.seabedMap },
        uReflectionMap: { value: this.reflectionRT.texture },
        uTextureMatrix: { value: this.textureMatrix },
        uShallowColor: { value: look.shallow.clone() },
        uMidColor: { value: look.mid.clone() },
        uDeepColor: { value: look.deep.clone() },
        uSSSColor: { value: look.sssColor.clone() },
        uCausticColor: { value: look.causticColor.clone() },
        uSunColor: { value: p.sunColor.clone() },
        uSunDir: { value: p.sunDir.clone() },
        uFogColor: { value: p.fogColor.clone() },
        uFogDensity: { value: p.fogDensity },
        uSkyHorizon: { value: p.skyHorizon.clone() },
        uSkyTop: { value: p.skyTop.clone() },
        uReflStrength: { value: look.reflectionStrength },
        uUsePlanarRefl: { value: 1.0 },
        uCausticStrength: { value: look.causticStrength },
        uSpecIntensity: { value: look.specIntensity },
        uBoat0: { value: this.boatUniforms[0] },
        uBoat1: { value: this.boatUniforms[1] },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform mat4 uTextureMatrix;
        varying vec3 vWorldPos;
        varying vec4 vReflUv;
        varying float vWaveH;
        varying float vFogDepth;

        // Sharp-crested trochoidal Gerstner wave helper
        vec3 gerstner(vec2 pos, vec2 dir, float freq, float amp, float steep, float speed, float t) {
          vec2 d = normalize(dir);
          float ph = dot(pos, d) * freq + t * speed;
          float c = cos(ph);
          float s = sin(ph);
          return vec3(d.x * steep * amp * c, d.y * steep * amp * c, s * amp);
        }

        void main() {
          vec3 p = position;
          // Attenuate vertical displacement right near the harbor canal so seawall contact stays razor-clean
          // NOTE: local p.y = -worldZ (155.8 = terrace edge, 390 = deep ocean)
          float farFactor = smoothstep(175.0, 390.0, p.y);
          float ampScale = mix(0.45, 1.55, farFactor);

          vec3 disp = vec3(0.0);
          disp += gerstner(p.xy, vec2(0.84, 0.54),  0.075, 0.14 * ampScale, 0.52, 1.15, uTime);
          disp += gerstner(p.xy, vec2(-0.48, 0.88), 0.135, 0.09 * ampScale, 0.48, 1.55, uTime);
          disp += gerstner(p.xy, vec2(0.28, -0.96), 0.240, 0.055 * ampScale, 0.42, 2.05, uTime);
          disp += gerstner(p.xy, vec2(-0.91, -0.41),0.390, 0.032 * ampScale, 0.36, 2.45, uTime);

          // Keep mesh flush with water plane edge near worldZ = -156 (local p.y = 156) so zero seam shows at the apron
          float southLock = smoothstep(156.2, 172.0, p.y);
          p += disp * southLock;
          vWaveH = disp.z * southLock;

          vec4 worldPos = modelMatrix * vec4(p, 1.0);
          vWorldPos = worldPos.xyz;
          vReflUv = uTextureMatrix * vec4(p, 1.0);

          vec4 mvPos = viewMatrix * worldPos;
          vFogDepth = -mvPos.z;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform sampler2D uNormalMap;
        uniform sampler2D uCausticMap;
        uniform sampler2D uFoamMap;
        uniform sampler2D uSeabedMap;
        uniform sampler2D uReflectionMap;

        uniform vec3 uShallowColor;
        uniform vec3 uMidColor;
        uniform vec3 uDeepColor;
        uniform vec3 uSSSColor;
        uniform vec3 uCausticColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSkyTop;
        uniform float uReflStrength;
        uniform float uUsePlanarRefl;
        uniform float uCausticStrength;
        uniform float uSpecIntensity;
        uniform vec4 uBoat0;
        uniform vec4 uBoat1;

        varying vec3 vWorldPos;
        varying vec4 vReflUv;
        varying float vWaveH;
        varying float vFogDepth;

        float boxDist(vec2 p, vec2 c, vec2 halfSize) {
          vec2 d = abs(p - c) - halfSize;
          return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
        }

        // Analytical harbor bathymetry matching the exact city islands, terrace apron & bridge piers!
        float sampleHarborDist(vec2 p) {
          float d = boxDist(p, vec2(-68.0, -214.0), vec2(35.0, 30.0));
          d = min(d, boxDist(p, vec2( 68.0, -214.0), vec2(35.0, 30.0)));
          d = min(d, boxDist(p, vec2(-62.0, -286.0), vec2(37.0, 35.0)));
          d = min(d, boxDist(p, vec2( 62.0, -286.0), vec2(37.0, 35.0)));
          d = min(d, boxDist(p, vec2(  0.0, -334.0), vec2(33.0, 25.0)));
          d = min(d, boxDist(p, vec2(  0.0, -168.0), vec2(59.0, 12.2)));
          // Golden Suspension Bridge caisson piers
          d = min(d, length(vec2(abs(p.x) - 27.0, (p.y + 215.0) * 0.62)) - 4.4);
          return d;
        }

        // Kelvin V-wake arms + hull froth ribbon trailing behind moving harbor boats
        float computeBoatWake(vec2 p, vec4 boat, float t) {
          vec2 dir = normalize(boat.zw);
          vec2 right = vec2(-dir.y, dir.x);
          vec2 rel = p - boat.xy;
          float along = -dot(rel, dir); // positive behind boat
          float side = abs(dot(rel, right));

          if (along < -3.6 || along > 42.0) return 0.0;

          // Tight hull contact ripple oval around the boat itself
          float hullRing = smoothstep(2.6, 0.25, abs(length(vec2(side * 1.35, (along + 0.1) * 0.56)) - 2.35));
          hullRing *= 0.88 * (0.72 + 0.28 * sin(t * 5.2 - along * 2.0));

          // Classic Kelvin 19.47° V-wake arms (crisp bright foam V trailing cleanly behind boat)
          float spread = 1.25 + max(0.0, along) * 0.36;
          float armWidth = 0.95 + max(0.0, along) * 0.085;
          float arm = smoothstep(armWidth, 0.06, abs(side - spread));
          float armOsc = 0.68 + 0.32 * sin(along * 2.1 - t * 6.5 + side * 0.9);
          float fade = smoothstep(-0.6, 1.8, along) * smoothstep(48.0, 7.0, along);

          // Turbulent bubbly centerline trail right behind stern
          float centerFroth = smoothstep(2.1, 0.1, side) * smoothstep(-1.2, 1.4, along) * smoothstep(26.0, 3.0, along) * 0.78;

          return clamp(hullRing + (arm * armOsc * 1.12 + centerFroth) * fade, 0.0, 1.0);
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float distCam = length(cameraPosition - vWorldPos);
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 sunDir = normalize(uSunDir);
          float t = uTime;

          // 1. Multi-scale flowing organic tangent-space normals (ZERO plastic sine stripes!)
          vec2 flow = vec2(0.0, -t * 0.032);
          vec2 uv1 = p * 0.028 + flow * 1.1 + vec2(t * 0.011, 0.0);
          vec2 uv2 = vec2(p.x * 0.056 - p.y * 0.028, p.x * 0.028 + p.y * 0.056) - vec2(t * 0.019, t * 0.026);
          vec2 uv3 = p * 0.115 + vec2(-t * 0.028, -t * 0.044);
          vec2 uv4 = p * 0.0085 + vec2(t * 0.004, -t * 0.007); // Broad horizon swell

          vec3 n1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0;
          vec3 n3 = texture2D(uNormalMap, uv3).rgb * 2.0 - 1.0;
          vec3 n4 = texture2D(uNormalMap, uv4).rgb * 2.0 - 1.0;

          // Gently fade micro-ripples with distance to prevent aliasing/shimmer noise
          float detailFade = smoothstep(460.0, 55.0, distCam);
          vec2 nXY = (n1.xy * 0.38 + n2.xy * 0.34 + n3.xy * 0.28 * detailFade + n4.xy * 0.42);
          float shoreDist = sampleHarborDist(p);
          // Soften normal steepness slightly in very shallow water next to walls
          float rippleScale = mix(0.24, 0.42, smoothstep(0.0, 12.0, shoreDist));
          vec3 normal = normalize(vec3(nXY.x * rippleScale, 1.0, nXY.y * rippleScale));

          // 2. Analytical harbor depth (shallow turquoise shelves -> rich deep jade-emerald gorge!)
          float depth = clamp(0.42 + smoothstep(0.0, 22.0, shoreDist) * 4.8 + smoothstep(22.0, 140.0, shoreDist) * 4.2, 0.32, 9.8);
          // Gentle shoaling right near islands & piers for crisp Jade Passage emerald-vs-turquoise contrast
          float vistaShallow = smoothstep(160.0, 36.0, length(p - vec2(0.0, -245.0)));
          depth *= mix(1.0, 0.82, vistaShallow * smoothstep(24.0, 4.0, shoreDist));

          // 3. Refracted sandy/rocky seabed tint + dual-layer Voronoi caustics!
          vec2 refrUv = p * 0.022 + normal.xz * (0.042 * clamp(depth, 0.4, 3.0));
          vec3 seabedTex = texture2D(uSeabedMap, refrUv).rgb;

          vec2 cUv1 = p * 0.040 + vec2(t * 0.022, -t * 0.017) + normal.xz * 0.07;
          vec2 cUv2 = p * 0.066 + vec2(-t * 0.018, t * 0.026) - normal.xz * 0.05;
          float c1 = texture2D(uCausticMap, cUv1).r;
          float c2 = texture2D(uCausticMap, cUv2).r;
          float caustics = pow(min(1.0, (c1 + c2) * 0.70), 1.55);
          float causticFade = exp(-depth * 0.30) * smoothstep(260.0, 24.0, distCam);
          vec3 bedLit = seabedTex * 0.78 + uCausticColor * caustics * uCausticStrength * causticFade * 1.38;

          // Beer-Lambert jade-turquoise color absorption through depth!
          vec3 absorbCol = mix(uShallowColor, uMidColor, smoothstep(0.55, 2.8, depth));
          absorbCol = mix(absorbCol, uDeepColor, smoothstep(2.5, 6.2, depth));
          float clarity = exp(-depth * 0.40);
          vec3 underWaterCol = mix(absorbCol, mix(absorbCol * bedLit * 1.28, bedLit, 0.36), clarity * 0.68);
          // Crisp lacy sunlight caustic shimmer glowing beneath the ripples
          underWaterCol += uCausticColor * caustics * uCausticStrength * causticFade * 0.24;

          // Ambient occlusion wet darkening band right against stone seawalls & bridge caisson piers
          float wallAO = mix(0.62, 1.0, smoothstep(-0.2, 3.8, shoreDist));
          underWaterCol *= wallAO;

          // 4. REAL Planar Mirror Reflection (oblique clip-plane camera!) distorted smoothly by ripples
          vec2 baseReflUv = vReflUv.xy / max(vReflUv.w, 0.0001);
          float reflDistort = mix(0.012, 0.026, smoothstep(10.0, 120.0, distCam));
          vec2 reflUv = clamp(baseReflUv + normal.xz * reflDistort, vec2(0.002), vec2(0.998));
          vec3 planarRefl = texture2D(uReflectionMap, reflUv).rgb;

          // Smooth fallback sky reflection for extreme grazing/clipped pixels near screen edge
          vec3 reflDir = reflect(-viewDir, normal);
          vec3 skyFallback = mix(uSkyHorizon, uSkyTop, pow(clamp(max(reflDir.y, 0.0), 0.0, 1.0), 0.55));
          float edgeMask = smoothstep(0.0, 0.04, reflUv.x) * smoothstep(1.0, 0.96, reflUv.x)
                         * smoothstep(0.0, 0.04, reflUv.y) * smoothstep(1.0, 0.96, reflUv.y);
          vec3 reflCol = mix(skyFallback, planarRefl, edgeMask * 0.97 * uUsePlanarRefl);

          // 5. Schlick Fresnel (steep = crystal seabed + swimming koi; grazing = crisp jade mirror!)
          float ndotv = clamp(dot(normal, viewDir), 0.0, 1.0);
          float fresnel = clamp(0.11 + 0.89 * pow(1.0 - ndotv, 3.3), 0.0, 1.0);

          vec3 col = mix(underWaterCol, reflCol, fresnel * uReflStrength);

          // 6. Emerald-cyan Subsurface Scattering (SSS) glowing inside sunlit wave crests!
          float sssView = pow(clamp(dot(viewDir, -sunDir + normal * 0.55), 0.0, 1.0), 3.2);
          float crestMask = smoothstep(-0.04, 0.22, vWaveH) * (0.4 + 0.6 * smoothstep(0.0, 18.0, shoreDist));
          col += uSSSColor * (sssView * 0.42 + 0.12) * crestMask * (1.0 - fresnel * 0.45);

          // 7. Dual-lobe liquid sunlight specular (razor-sharp sun glitter + silky warm broad sheen)
          vec3 halfVec = normalize(sunDir + viewDir);
          float ndoth = max(dot(normal, halfVec), 0.0);
          float sunTight = pow(ndoth, 420.0) * 3.8 * uSpecIntensity;
          float sunMid   = pow(ndoth, 56.0) * 0.36 * uSpecIntensity;
          float sunGlint = pow(max(dot(reflDir, sunDir), 0.0), 180.0) * 1.4;
          col += uSunColor * (sunTight + sunMid + sunGlint);

          // 8. Organic lace shoreline contact foam & moving boat Kelvin V-wakes!
          float foamNoise1 = texture2D(uFoamMap, p * 0.085 + vec2(t * 0.015, -t * 0.022)).r;
          float foamNoise2 = texture2D(uFoamMap, p * 0.19 - vec2(t * 0.024, t * 0.018)).r;
          float foamTex = foamNoise1 * 0.6 + foamNoise2 * 0.4;

          float lap = sin(shoreDist * 2.1 - t * 2.3 + foamNoise1 * 3.5) * 0.5 + 0.5;
          float shoreEdge = smoothstep(1.35, 0.05, shoreDist) * 0.85;
          float shoreLace = smoothstep(3.6, 0.25, shoreDist + foamNoise1 * 1.2) * (0.42 + 0.58 * lap) * smoothstep(0.14, 0.68, foamTex);
          float shoreFoam = max(shoreEdge * (0.65 + 0.35 * foamTex), shoreLace);
          // Restrict shoreline ring to the harbor zone where walls/piers actually exist
          shoreFoam *= smoothstep(-410.0, -340.0, p.y);

          float wake0 = computeBoatWake(p, uBoat0, t);
          float wake1 = computeBoatWake(p, uBoat1, t);
          float boatWake = clamp(max(wake0, wake1) * (0.72 + 0.42 * foamTex), 0.0, 1.0);

          float totalFoam = clamp(max(shoreFoam * 0.90, boatWake * 0.96), 0.0, 1.0);
          vec3 foamCol = mix(vec3(0.86, 0.97, 0.99), vec3(1.0, 0.99, 0.96), 0.60) * (0.82 + 0.28 * uSunColor);
          col = mix(col, foamCol, totalFoam * 0.92);

          // 9. Atmospheric exponential fog matching Three.js scene.fog seamlessly to the horizon!
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          // True Beer-Lambert alpha: steep shallow views reveal real 3D seabed & swimming fish below!
          // Grazing & distant views become silky opaque jade mirror.
          float alpha = clamp(mix(0.36, 0.94, smoothstep(0.4, 5.0, depth)) + fresnel * 0.56 + totalFoam * 0.62 + fogFactor * 0.6, 0.32, 1.0);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMaterial);
    this.waterMesh.rotation.x = -Math.PI * 0.5;
    this.waterMesh.position.y = WATER_SURFACE_Y;
    this.group.add(this.waterMesh);
  }

  /**
   * Matches the GLSL analytical harbor SDF so the sculpted 3D seabed rises gracefully
   * next to every seawall, wooden apron, and bridge caisson pier!
   */
  private static sampleDepthAt(x: number, z: number): number {
    const boxDist = (cx: number, cz: number, hw: number, hd: number) => {
      const dx = Math.abs(x - cx) - hw;
      const dz = Math.abs(z - cz) - hd;
      return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0);
    };
    let d = boxDist(-68, -214, 35, 30);
    d = Math.min(d, boxDist(68, -214, 35, 30));
    d = Math.min(d, boxDist(-62, -286, 37, 35));
    d = Math.min(d, boxDist(62, -286, 37, 35));
    d = Math.min(d, boxDist(0, -334, 33, 25));
    d = Math.min(d, boxDist(0, -168, 59, 12.2));
    d = Math.min(d, Math.hypot(Math.abs(x) - 27, (z + 215) * 0.62) - 4.4);
    const t = Math.max(0, Math.min(1, d / 26));
    return 0.55 + t * t * (3 - 2 * t) * 3.85;
  }

  /**
   * Graceful gliding submerged fish school & manta rays (seen straight through
   * the crystal-clear jade water, with soft dark shadows projected onto the sand below!).
   */
  private buildMarineLife(): void {
    const rand = mulberry32(777);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#072a30',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const shadowGeo = new THREE.CircleGeometry(1, 14);
    shadowGeo.rotateX(-Math.PI * 0.5);

    const koiColors = ['#f08c4a', '#e85d3f', '#f4d3a1', '#d9eef5', '#52b2bf'];

    // 1. Two sleek dark-teal manta/reef rays gliding majestically through the wide central channel
    const rayMat = new THREE.MeshStandardMaterial({
      color: '#2c5b6e',
      roughness: 0.65,
      metalness: 0.12,
    });
    const raySpecs = [
      { cx: -6, cz: -238, rx: 14, rz: 36, spd: 0.22, ph: 0.4, dir: 1, y: -1.65 },
      { cx: 8, cz: -252, rx: 12, rz: 32, spd: 0.19, ph: 3.1, dir: -1, y: -1.9 },
    ];
    for (const rs of raySpecs) {
      const g = new THREE.Group();
      const bodyGeo = new THREE.ConeGeometry(2.6, 5.2, 4);
      bodyGeo.rotateX(Math.PI * 0.5);
      bodyGeo.scale(1.6, 0.16, 1.0);
      const body = new THREE.Mesh(bodyGeo, rayMat);

      const wingLGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, -1.6),
        new THREE.Vector3(-4.4, 0, 0.2),
        new THREE.Vector3(0, 0, 1.8),
      ]);
      wingLGeo.computeVertexNormals();
      const wingL = new THREE.Mesh(wingLGeo, new THREE.MeshStandardMaterial({ color: '#336b7f', roughness: 0.65, side: THREE.DoubleSide }));
      const wingR = wingL.clone();
      wingR.scale.x = -1;

      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.22, 4.6, 5), rayMat);
      tail.rotation.x = Math.PI * 0.5;
      tail.position.z = -3.8;
      g.add(body, wingL, wingR, tail);
      this.marineGroup.add(g);

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.scale.set(3.2, 1, 4.2);
      this.marineGroup.add(sh);

      this.swimmers.push({
        group: g,
        shadow: sh,
        centerX: rs.cx,
        centerZ: rs.cz,
        radiusX: rs.rx,
        radiusZ: rs.rz,
        speed: rs.spd,
        phase: rs.ph,
        depthY: rs.y,
        dir: rs.dir,
        bodyParts: [wingL, wingR],
        isRay: true,
      });
    }

    // 2. Shimmering school of koi & silver harbor fish darting under the suspension bridge & clear shallows
    const fishBodyGeo = new THREE.SphereGeometry(0.45, 7, 5);
    fishBodyGeo.scale(0.62, 0.45, 2.3);
    const fishTailGeo = new THREE.ConeGeometry(0.36, 0.9, 4);
    fishTailGeo.rotateX(Math.PI * 0.5);
    fishTailGeo.scale(0.18, 0.85, 1.0);

    for (let i = 0; i < 20; i++) {
      const col = koiColors[i % koiColors.length];
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.15 });
      const fg = new THREE.Group();
      const body = new THREE.Mesh(fishBodyGeo, mat);
      const tail = new THREE.Mesh(fishTailGeo, mat);
      tail.position.z = -1.15;
      fg.add(body, tail);
      const sc = 0.78 + rand() * 0.95;
      fg.scale.setScalar(sc);
      this.marineGroup.add(fg);

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.scale.set(0.55 * sc, 1, 1.25 * sc);
      this.marineGroup.add(sh);

      this.swimmers.push({
        group: fg,
        shadow: sh,
        centerX: (rand() - 0.5) * 32,
        centerZ: -195 - rand() * 98,
        radiusX: 4.5 + rand() * 11,
        radiusZ: 9 + rand() * 20,
        speed: 0.28 + rand() * 0.28,
        phase: rand() * Math.PI * 2,
        depthY: -1.1 - rand() * 1.15,
        dir: rand() > 0.5 ? 1 : -1,
        bodyParts: [tail],
      });
    }
  }

  /**
   * Updates shader time, boat wakes, and gracefully swimming marine life each frame.
   */
  update(time: number): void {
    this.waterMaterial.uniforms.uTime.value = time;

    for (const s of this.swimmers) {
      const a = time * s.speed * s.dir + s.phase;
      const x = s.centerX + Math.sin(a) * s.radiusX;
      const z = s.centerZ + Math.cos(a) * s.radiusZ;
      const dx = Math.cos(a) * s.radiusX * s.speed * s.dir;
      const dz = -Math.sin(a) * s.radiusZ * s.speed * s.dir;

      s.group.position.set(x, s.depthY + Math.sin(time * 1.5 + s.phase) * 0.14, z);
      s.group.rotation.y = Math.atan2(dx, dz);

      if (s.isRay) {
        const flap = Math.sin(time * 2.4 + s.phase) * 0.22;
        s.bodyParts[0].rotation.z = flap;
        s.bodyParts[1].rotation.z = -flap;
      } else {
        s.bodyParts[0].rotation.y = Math.sin(time * 9.0 + s.phase) * 0.42;
      }

      const bedY = WATER_SURFACE_Y - WaterSystem.sampleDepthAt(x, z) + 0.08;
      s.shadow.position.set(x + 0.85, bedY, z - 0.55);
      s.shadow.rotation.y = s.group.rotation.y;
    }
  }

  setBoatState(index: 0 | 1, x: number, z: number, dirX: number, dirZ: number): void {
    this.boatUniforms[index].set(x, z, dirX, dirZ);
  }

  setMood(mood: LightingMood): void {
    const p = MOOD_PALETTES[mood];
    const look = WATER_LOOKS[mood];
    const u = this.waterMaterial.uniforms;
    u.uShallowColor.value.copy(look.shallow);
    u.uMidColor.value.copy(look.mid);
    u.uDeepColor.value.copy(look.deep);
    u.uSSSColor.value.copy(look.sssColor);
    u.uCausticColor.value.copy(look.causticColor);
    u.uSunColor.value.copy(p.sunColor);
    u.uSunDir.value.copy(p.sunDir);
    u.uFogColor.value.copy(p.fogColor);
    u.uFogDensity.value = p.fogDensity;
    u.uSkyHorizon.value.copy(p.skyHorizon);
    u.uSkyTop.value.copy(p.skyTop);
    u.uReflStrength.value = look.reflectionStrength;
    u.uCausticStrength.value = look.causticStrength;
    u.uSpecIntensity.value = look.specIntensity;
  }

  /**
   * Renders the real-time planar mirror reflection into the half-res WebGLRenderTarget
   * using exact oblique near-plane clipping (Reflector.js algorithm).
   * Skips rendering when camera is deep inside the bedroom/facing away from the harbor.
   */
  setReflectionsEnabled(enabled: boolean): void {
    this.reflectionsEnabled = enabled;
    this.waterMaterial.uniforms.uUsePlanarRefl.value = enabled ? 1.0 : 0.0;
  }

  renderReflection(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera
  ): void {
    if (!this.reflectionsEnabled) return;
    // Only render planar reflection when camera is above the water & looking toward the city harbor
    if (camera.position.y <= WATER_SURFACE_Y + 0.05) return;
    const camDir = this.lookAtPos.set(0, 0, -1).applyQuaternion(camera.quaternion);
    if (camera.position.z > 55 && camDir.z > -0.1) return;

    this.reflectorWorldPos.setFromMatrixPosition(this.waterMesh.matrixWorld);
    this.cameraWorldPos.setFromMatrixPosition(camera.matrixWorld);

    this.rotationMatrix.extractRotation(this.waterMesh.matrixWorld);
    this.normal.set(0, 0, 1).applyMatrix4(this.rotationMatrix);

    this.viewVec.subVectors(this.reflectorWorldPos, this.cameraWorldPos);
    if (this.viewVec.dot(this.normal) > 0) return;

    this.viewVec.reflect(this.normal).negate().add(this.reflectorWorldPos);

    this.rotationMatrix.extractRotation(camera.matrixWorld);
    this.lookAtPos.set(0, 0, -1).applyMatrix4(this.rotationMatrix).add(this.cameraWorldPos);

    this.targetVec.subVectors(this.reflectorWorldPos, this.lookAtPos);
    this.targetVec.reflect(this.normal).negate().add(this.reflectorWorldPos);

    this.virtualCamera.position.copy(this.viewVec);
    this.virtualCamera.up.set(0, 1, 0).applyMatrix4(this.rotationMatrix).reflect(this.normal);
    this.virtualCamera.lookAt(this.targetVec);
    this.virtualCamera.far = camera.far;
    this.virtualCamera.near = camera.near;
    this.virtualCamera.fov = camera.fov;
    this.virtualCamera.aspect = camera.aspect;
    this.virtualCamera.updateMatrixWorld();
    this.virtualCamera.projectionMatrix.copy(camera.projectionMatrix);

    // Update texture projection matrix
    this.textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    this.textureMatrix.multiply(this.virtualCamera.projectionMatrix);
    this.textureMatrix.multiply(this.virtualCamera.matrixWorldInverse);
    this.textureMatrix.multiply(this.waterMesh.matrixWorld);

    // Oblique near-plane clipping (clips seabed, fish, and submerged piers cleanly!)
    this.reflectorPlane.setFromNormalAndCoplanarPoint(this.normal, this.reflectorWorldPos);
    this.reflectorPlane.applyMatrix4(this.virtualCamera.matrixWorldInverse);
    this.clipPlane.set(
      this.reflectorPlane.normal.x,
      this.reflectorPlane.normal.y,
      this.reflectorPlane.normal.z,
      this.reflectorPlane.constant
    );

    const proj = this.virtualCamera.projectionMatrix;
    this.qVec.x = (Math.sign(this.clipPlane.x) + proj.elements[8]) / proj.elements[0];
    this.qVec.y = (Math.sign(this.clipPlane.y) + proj.elements[9]) / proj.elements[5];
    this.qVec.z = -1.0;
    this.qVec.w = (1.0 + proj.elements[10]) / proj.elements[14];
    this.clipPlane.multiplyScalar(2.0 / this.clipPlane.dot(this.qVec));
    proj.elements[2] = this.clipPlane.x;
    proj.elements[6] = this.clipPlane.y;
    proj.elements[10] = this.clipPlane.z + 1.0 - 0.003;
    proj.elements[14] = this.clipPlane.w;

    // Render reflected world cleanly without re-running shadows or rendering the water/seabed itself
    const prevTarget = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevWaterVis = this.waterMesh.visible;
    const prevBedVis = this.seabedMesh.visible;
    const prevMarineVis = this.marineGroup.visible;

    this.waterMesh.visible = false;
    this.seabedMesh.visible = false;
    this.marineGroup.visible = false;
    renderer.shadowMap.autoUpdate = false;

    renderer.setRenderTarget(this.reflectionRT);
    renderer.clear();
    renderer.render(scene, this.virtualCamera);

    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    this.waterMesh.visible = prevWaterVis;
    this.seabedMesh.visible = prevBedVis;
    this.marineGroup.visible = prevMarineVis;
  }

  resize(width: number, height: number): void {
    const rw = Math.max(320, Math.min(768, Math.round(width * 0.5)));
    const rh = Math.max(180, Math.min(432, Math.round(height * 0.5)));
    this.reflectionRT.setSize(rw, rh);
  }

  dispose(): void {
    this.reflectionRT.dispose();
    this.normalMap.dispose();
    this.causticMap.dispose();
    this.foamNoiseMap.dispose();
    this.seabedMap.dispose();
    this.waterMaterial.dispose();
    this.seabedMat.dispose();
  }
}
