import * as THREE from 'three';
import { LightingMood } from './types';

export interface MoodPalette {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  skyBottom: THREE.Color;
  sunColor: THREE.Color;
  sunDir: THREE.Vector3;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  buildingGlow: number;
}

export const MOOD_PALETTES: Record<LightingMood, MoodPalette> = {
  morning: {
    skyTop: new THREE.Color('#1c6bc7'),
    skyHorizon: new THREE.Color('#ffdfba'),
    skyBottom: new THREE.Color('#d8c4b0'),
    sunColor: new THREE.Color('#fff0cf'),
    sunDir: new THREE.Vector3(-0.68, 0.52, 0.52).normalize(),
    sunIntensity: 3.1,
    hemiSky: new THREE.Color('#9ec9ff'),
    hemiGround: new THREE.Color('#8f7052'),
    hemiIntensity: 0.85,
    fogColor: new THREE.Color('#dce8f2'),
    fogDensity: 0.00072,
    waterDeep: new THREE.Color('#0c4970'),
    waterShallow: new THREE.Color('#30a4bf'),
    buildingGlow: 0.45,
  },
  golden: {
    skyTop: new THREE.Color('#1a4382'),
    skyHorizon: new THREE.Color('#ffad70'),
    skyBottom: new THREE.Color('#8c6d7a'),
    sunColor: new THREE.Color('#ffd08a'),
    sunDir: new THREE.Vector3(-0.72, 0.34, 0.60).normalize(),
    sunIntensity: 3.35,
    hemiSky: new THREE.Color('#8ab8f2'),
    hemiGround: new THREE.Color('#7a5748'),
    hemiIntensity: 0.72,
    fogColor: new THREE.Color('#8d7f96'),
    fogDensity: 0.00072,
    waterDeep: new THREE.Color('#0c3b61'),
    waterShallow: new THREE.Color('#278ea6'),
    buildingGlow: 0.95,
  },
  twilight: {
    skyTop: new THREE.Color('#121d4a'),
    skyHorizon: new THREE.Color('#8a4b94'),
    skyBottom: new THREE.Color('#2c254d'),
    sunColor: new THREE.Color('#ff9f85'),
    sunDir: new THREE.Vector3(-0.72, 0.24, -0.65).normalize(),
    sunIntensity: 2.25,
    hemiSky: new THREE.Color('#6a82d1'),
    hemiGround: new THREE.Color('#3d2b4f'),
    hemiIntensity: 0.68,
    fogColor: new THREE.Color('#3d3266'),
    fogDensity: 0.0009,
    waterDeep: new THREE.Color('#0c1f45'),
    waterShallow: new THREE.Color('#426ab0'),
    buildingGlow: 2.1,
  },
};

/**
 * Custom GLSL atmospheric sky dome with glowing solar disc and horizon warmth.
 */
export function createSkyDomeMaterial(mood: LightingMood): THREE.ShaderMaterial {
  const p = MOOD_PALETTES[mood];
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: p.skyTop.clone() },
      uHorizonColor: { value: p.skyHorizon.clone() },
      uBottomColor: { value: p.skyBottom.clone() },
      uSunColor: { value: p.sunColor.clone() },
      uSunDir: { value: p.sunDir.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.56))
          : mix(uHorizonColor, uBottomColor, clamp(-h * 3.0, 0.0, 1.0));

        // Soft painterly sunlit cirrus cloud wisps arching overhead
        if (h > 0.02) {
          vec2 cuv = dir.xz / (h + 0.22);
          float w1 = sin(cuv.x * 1.45 + 0.8) * cos(cuv.y * 1.15 - 0.4);
          float w2 = sin(cuv.x * 3.1 - cuv.y * 1.9 + 1.4) * 0.5;
          float w3 = cos(cuv.x * 5.2 + cuv.y * 3.7) * 0.25;
          float cloud = smoothstep(0.32, 0.92, w1 * 0.65 + w2 * 0.48 + w3 * 0.35);
          float horizonFade = smoothstep(0.02, 0.20, h) * smoothstep(0.95, 0.28, h);
          vec3 cloudCol = mix(uHorizonColor * 1.15, vec3(1.0, 0.96, 0.90), 0.55);
          col = mix(col, cloudCol, cloud * horizonFade * 0.30);
        }

        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunGlow = pow(sunDot, 10.0) * 0.46;
        float sunHalo = pow(sunDot, 48.0) * 0.40;
        float sunDisc = smoothstep(0.9965, 0.9992, sunDot) * 1.45;
        col += uSunColor * (sunGlow + sunHalo + sunDisc);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom animated GLSL water shader for the Miniature City harbor & canal.
 */
export function createWaterMaterial(mood: LightingMood): THREE.ShaderMaterial {
  const p = MOOD_PALETTES[mood];
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: p.waterDeep.clone() },
      uShallowColor: { value: p.waterShallow.clone() },
      uSunColor: { value: p.sunColor.clone() },
      uSunDir: { value: p.sunDir.clone() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 pos = position;
        float w1 = sin(pos.x * 0.16 + uTime * 1.4) * cos(pos.y * 0.14 + uTime * 1.1) * 0.16;
        float w2 = sin(pos.x * 0.35 - uTime * 2.1 + pos.y * 0.25) * 0.07;
        pos.z += w1 + w2;
        vWave = w1 + w2;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec2 p = vWorldPos.xz;
        float t = uTime;

        // Genuine dual-layer scrolling ocean ripple normals (crisp living flow, ZERO stiff white bars!)
        float gx = 0.0;
        float gz = 0.0;
        vec2 d1 = vec2(0.84, 0.54);
        vec2 d2 = vec2(-0.52, 0.85);
        vec2 d3 = vec2(0.24, -0.97);
        vec2 d4 = vec2(-0.90, -0.44);
        vec2 d5 = vec2(0.68, 0.73);
        vec2 d6 = vec2(-0.18, 0.98);

        // Scroll steadily downstream (+Z) so you literally SEE the river moving underneath the bridge!
        vec2 ps = vec2(p.x, p.y - t * 3.8);
        float w1 = dot(ps, d1) * 0.28 + t * 0.8;  gx += cos(w1) * d1.x * 0.16; gz += cos(w1) * d1.y * 0.16;
        float w2 = dot(ps, d2) * 0.52 - t * 1.1;  gx += cos(w2) * d2.x * 0.12; gz += cos(w2) * d2.y * 0.12;
        float w3 = dot(ps, d3) * 0.95 + t * 1.6;  gx += cos(w3) * d3.x * 0.08; gz += cos(w3) * d3.y * 0.08;
        float w4 = dot(ps, d4) * 1.75 - t * 2.1;  gx += cos(w4) * d4.x * 0.06; gz += cos(w4) * d4.y * 0.06;
        float w5 = dot(ps, d5) * 3.10 + t * 2.8;  gx += cos(w5) * d5.x * 0.04; gz += cos(w5) * d5.y * 0.04;
        float w6 = dot(ps, d6) * 5.20 - t * 3.5;  gx += cos(w6) * d6.x * 0.025; gz += cos(w6) * d6.y * 0.025;

        vec3 normal = normalize(vec3(-gx, 1.0, -gz));
        vec3 reflDir = reflect(-viewDir, normal);
        float fresnel = clamp(0.08 + 0.92 * pow(1.0 - max(dot(viewDir, normal), 0.0), 3.6), 0.0, 1.0);

        // Rich sky zenith -> coral-amber horizon Fresnel reflection
        vec3 skyRefl = mix(uShallowColor * 1.18, vec3(1.0, 0.72, 0.52), pow(max(1.0 - abs(reflDir.y), 0.0), 2.3));
        vec3 waterCol = mix(uDeepColor, skyRefl, fresnel * 0.88);

        // Wet-street-style vibrant amber/coral/cyan city billboard reflection shimmer dancing on ripples!
        float bankMask = smoothstep(55.0, 18.0, abs(abs(p.x) - 32.0));
        float sh1 = pow(max(0.0, sin(w2 * 1.8 + w4)), 4.0);
        float sh2 = pow(max(0.0, cos(w3 * 1.6 - w5)), 5.0);
        waterCol += vec3(1.0, 0.55, 0.36) * sh1 * bankMask * fresnel * 0.38;
        waterCol += vec3(0.32, 0.92, 0.95) * sh2 * bankMask * fresnel * 0.24;

        // Crisp sparkling sunlight glitter path
        vec3 sunD = normalize(uSunDir);
        float sunSpec = pow(max(dot(reflDir, sunD), 0.0), 140.0) * 2.5
                      + pow(max(dot(reflDir, sunD), 0.0), 28.0) * 0.32;
        waterCol += uSunColor * sunSpec;

        // Subtle animated shoreline crest foam right where ripples touch seawalls & bridge piers
        float wallDist = abs(abs(p.x) - 34.0);
        float foamNoise = sin(p.y * 0.45 - t * 2.4) * 0.65 + sin(p.y * 1.1 + t * 3.1) * 0.35;
        float wallFoam = smoothstep(2.6, 0.15, wallDist + foamNoise * 0.75)
                       * smoothstep(-145.0, -172.0, p.y) * smoothstep(-340.0, -280.0, p.y);
        float pierDist = length(vec2((abs(p.x) - 27.0) * 1.15, (p.y + 215.0) * 0.58));
        float pierFoam = smoothstep(6.2, 2.5, pierDist + foamNoise * 0.6);
        float foamBreak = smoothstep(0.15, 0.85, sin(p.y * 0.9 - t * 3.2) * 0.5 + 0.5);
        waterCol = mix(waterCol, vec3(0.92, 0.96, 1.0), max(wallFoam * 0.36, pierFoam * foamBreak * 0.46));

        gl_FragColor = vec4(waterCol, 0.97);
      }
    `,
  });
}

/**
 * Rising shimmering thermal updraft shader (radiators, coffee steam, AC vents).
 */
export function createThermalMaterial(hexColor: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float sway = sin(pos.y * 0.35 - uTime * 2.4) * 0.35 * uv.y;
        pos.x += sway;
        pos.z += cos(pos.y * 0.3 - uTime * 2.1) * 0.35 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float spiral1 = sin((vUv.x * 6.28318 * 3.0) + vUv.y * 10.0 - uTime * 4.5);
        float spiral2 = sin((vUv.x * 6.28318 * 5.0) - vUv.y * 6.0 - uTime * 3.2);
        float ribbon = smoothstep(0.45, 0.95, spiral1 * 0.6 + spiral2 * 0.4);

        float verticalFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float alpha = (0.04 + ribbon * 0.15) * verticalFade;
        gl_FragColor = vec4(uColor * 1.1, alpha);
      }
    `,
  });
}

/**
 * Volumetric-style sunlit light shaft shader for bedroom windows & studio skylights.
 */
export function createSunShaftMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#ffe4b0') },
      uOpacity: { value: 0.14 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        float edgeFade = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
        float lenFade = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float shimmer = 0.88 + 0.12 * sin(vUv.x * 12.0 + uTime * 0.7);
        gl_FragColor = vec4(uColor, uOpacity * edgeFade * lenFade * shimmer);
      }
    `,
  });
}

/**
 * Soft feathered radial atmospheric mist shader — ZERO hard rectangular edges!
 */
export function createSoftMistMaterial(hexColor: string, opacity = 0.22): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float rad = dot(p * vec2(0.92, 1.12), p * vec2(0.92, 1.12));
        float radialFade = exp(-rad * 2.8) * smoothstep(1.0, 0.32, length(p));
        float wisp = 0.65 + 0.35 * sin(vUv.x * 8.0 + uTime * 0.45) * cos(vUv.y * 5.0 - uTime * 0.32);
        gl_FragColor = vec4(uColor, radialFade * wisp * uOpacity);
      }
    `,
  });
}

/**
 * Living animated calligraphic wind-flow stream shader (races gracefully along 3D curves!).
 */
export function createWindFlowMaterial(hexColor = '#fff4d6'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        // Taper gracefully to zero at both ends of the ribbon
        float endFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        // Multiple calligraphic wind streaks racing smoothly forward!
        float s1 = smoothstep(0.62, 0.95, sin(vUv.x * 22.0 - uTime * 3.8 + vUv.y * 6.28318));
        float s2 = smoothstep(0.72, 0.97, sin(vUv.x * 36.0 - uTime * 5.2 - vUv.y * 3.14159));
        float alpha = (0.03 + s1 * 0.30 + s2 * 0.20) * endFade;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Floating golden sunlit dust motes particle system shader.
 */
export function createDustMotes(count = 650): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
} {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 150;
    positions[i * 3 + 1] = 2 + Math.random() * 44;
    positions[i * 3 + 2] = 45 - Math.random() * 380;
    scales[i] = 0.65 + Math.random() * 1.25;
    phases[i] = Math.random() * Math.PI * 2;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#fff1d2') },
    },
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 pos = position;
        pos.y += sin(uTime * 0.55 + aPhase) * 0.85;
        pos.x += cos(uTime * 0.35 + aPhase * 1.3) * 0.6;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = min(7.0, aScale * (110.0 / max(-mvPosition.z, 8.0)));
        vAlpha = 0.16 + 0.22 * sin(uTime * 1.2 + aPhase);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(uColor, soft * vAlpha);
      }
    `,
  });

  const points = new THREE.Points(geo, material);
  return { points, material };
}

/**
 * Filmic Color Grading post-processing shader:
 * Adds rich saturation/vibrance, subtle S-curve contrast, grounded shadows, and soft vignette
 * so the 3D miniature world pops like a handcrafted animated film instead of washed-out pastel.
 */
export const ColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uSaturation: { value: 1.24 },
    uContrast: { value: 1.09 },
    uBrightness: { value: 0.01 },
    uVignette: { value: 0.17 },
    uInkStrength: { value: 0.22 },
    uPaperGrain: { value: 0.020 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uBrightness;
    uniform float uVignette;
    uniform float uInkStrength;
    uniform float uPaperGrain;
    varying vec2 vUv;

    float lumaOf(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    // Subtle procedural cold-press gouache paper tooth (stable in screen space)
    float paperNoise(vec2 uv) {
      vec2 p = uv * uResolution * 0.42;
      float n = fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453);
      float n2 = fract(sin(dot(floor(p * 0.35), vec2(269.5, 183.3))) * 43758.5453);
      return (n * 0.55 + n2 * 0.45) - 0.5;
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // 1. Hand-inked 2D-meets-3D Sobel silhouette edge pass (warm espresso ink, ZERO extra render passes!)
      vec2 px = 1.0 / max(uResolution, vec2(1.0));
      float tl = lumaOf(texture2D(tDiffuse, vUv + vec2(-px.x, -px.y)).rgb);
      float t  = lumaOf(texture2D(tDiffuse, vUv + vec2(0.0,   -px.y)).rgb);
      float tr = lumaOf(texture2D(tDiffuse, vUv + vec2( px.x, -px.y)).rgb);
      float l  = lumaOf(texture2D(tDiffuse, vUv + vec2(-px.x,  0.0)).rgb);
      float r  = lumaOf(texture2D(tDiffuse, vUv + vec2( px.x,  0.0)).rgb);
      float bl = lumaOf(texture2D(tDiffuse, vUv + vec2(-px.x,  px.y)).rgb);
      float b  = lumaOf(texture2D(tDiffuse, vUv + vec2(0.0,    px.y)).rgb);
      float br = lumaOf(texture2D(tDiffuse, vUv + vec2( px.x,  px.y)).rgb);

      float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
      float gy = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);
      float edge = smoothstep(0.14, 0.44, sqrt(gx * gx + gy * gy));
      // Softly fade ink near bright sun glow & sparkling water reflections so ripples stay crystal-clean
      float luma = lumaOf(col);
      edge *= smoothstep(0.88, 0.20, luma);
      vec3 inkCol = vec3(0.11, 0.06, 0.12); // Deep Spider-Verse plum-espresso nib ink
      col = mix(col, inkCol, edge * uInkStrength);

      // 1b. Subtle diagonal hatching tucked strictly inside deep shadow tones (never muddies bright water!)
      vec2 hatchP = vUv * uResolution * 0.24;
      float hatch1 = smoothstep(0.78, 0.95, abs(sin((hatchP.x + hatchP.y) * 1.35)));
      float hatch2 = smoothstep(0.86, 0.97, abs(sin((hatchP.x - hatchP.y) * 1.35)));
      float shadowMask = smoothstep(0.24, 0.05, luma);
      float deepMask = smoothstep(0.12, 0.02, luma);
      col = mix(col, col * vec3(0.80, 0.72, 0.87), (hatch1 * shadowMask * 0.24) + (hatch2 * deepMask * 0.20));

      // 2. Grounded filmic S-curve + rich plum-violet shadow vs warm copper-gold highlight harmony!
      col = (col - 0.5) * uContrast + 0.5 + uBrightness;
      col = clamp(col, 0.0, 1.0);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.28);

      vec3 shadowTint = vec3(0.94, 0.88, 1.09); // Signature rich violet-plum Spider-Verse shade!
      vec3 highTint = vec3(1.06, 0.99, 0.89);   // Warm copper-amber sunlit edge
      col *= mix(shadowTint, highTint, smoothstep(0.18, 0.78, luma));

      // Vibrance-aware gouache saturation
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      float boost = mix(uSaturation, 1.0 + (uSaturation - 1.0) * 0.42, sat);
      col = mix(vec3(lumaOf(col)), col, boost);

      // 3. Tactile cold-press watercolor paper tooth grain
      col += paperNoise(vUv) * uPaperGrain;

      // 4. Soft painterly edge vignette
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered);
      col *= 1.0 - dist * uVignette * 2.1;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};
