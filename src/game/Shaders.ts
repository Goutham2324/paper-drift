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
    skyTop: new THREE.Color('#1d63b8'),
    skyHorizon: new THREE.Color('#f7c68c'),
    skyBottom: new THREE.Color('#d9b896'),
    sunColor: new THREE.Color('#ffe5b4'),
    sunDir: new THREE.Vector3(-0.65, 0.56, 0.50).normalize(),
    sunIntensity: 2.55,
    hemiSky: new THREE.Color('#9dc8ff'),
    hemiGround: new THREE.Color('#8a5c3a'),
    hemiIntensity: 0.62,
    fogColor: new THREE.Color('#d8c0a4'),
    fogDensity: 0.00175,
    waterDeep: new THREE.Color('#0c4566'),
    waterShallow: new THREE.Color('#2894a8'),
    buildingGlow: 0.55,
  },
  golden: {
    skyTop: new THREE.Color('#1b336b'),
    skyHorizon: new THREE.Color('#f57436'),
    skyBottom: new THREE.Color('#e39759'),
    sunColor: new THREE.Color('#ffaa4d'),
    sunDir: new THREE.Vector3(-0.78, 0.32, 0.54).normalize(),
    sunIntensity: 2.85,
    hemiSky: new THREE.Color('#ffad70'),
    hemiGround: new THREE.Color('#4f2e24'),
    hemiIntensity: 0.56,
    fogColor: new THREE.Color('#c97e54'),
    fogDensity: 0.00195,
    waterDeep: new THREE.Color('#0f304f'),
    waterShallow: new THREE.Color('#c76b3b'),
    buildingGlow: 1.25,
  },
  twilight: {
    skyTop: new THREE.Color('#090f29'),
    skyHorizon: new THREE.Color('#5a2d6b'),
    skyBottom: new THREE.Color('#1c1936'),
    sunColor: new THREE.Color('#ff8e72'),
    sunDir: new THREE.Vector3(-0.7, 0.22, -0.68).normalize(),
    sunIntensity: 1.55,
    hemiSky: new THREE.Color('#5568b0'),
    hemiGround: new THREE.Color('#22182d'),
    hemiIntensity: 0.52,
    fogColor: new THREE.Color('#221a3c'),
    fogDensity: 0.0021,
    waterDeep: new THREE.Color('#09152e'),
    waterShallow: new THREE.Color('#2a4575'),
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
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.58))
          : mix(uHorizonColor, uBottomColor, clamp(-h * 3.0, 0.0, 1.0));

        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunGlow = pow(sunDot, 12.0) * 0.42;
        float sunDisc = smoothstep(0.9965, 0.9992, sunDot) * 1.4;
        col += uSunColor * (sunGlow + sunDisc);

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
        float ripple = sin(vWorldPos.x * 0.45 + uTime * 1.9) * cos(vWorldPos.z * 0.42 - uTime * 1.5);
        vec3 normal = normalize(vec3(ripple * 0.14, 1.0, vWave * 0.65));

        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.8);
        vec3 base = mix(uDeepColor, uShallowColor, clamp(fresnel * 0.85 + vWave * 1.2 + 0.3, 0.0, 1.0));

        // Stylized foam lines near wave crests
        float crest = smoothstep(0.14, 0.21, vWave + ripple * 0.05);
        base = mix(base, vec3(0.96, 0.98, 1.0), crest * 0.28);

        // Specular sunlit sparkle
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 48.0);
        base += uSunColor * spec * 0.9;

        gl_FragColor = vec4(base, 0.92);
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
        float alpha = (0.08 + ribbon * 0.26) * verticalFade;
        gl_FragColor = vec4(uColor * 1.25, alpha);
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
    scales[i] = 1.6 + Math.random() * 3.4;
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
        gl_PointSize = aScale * (180.0 / max(-mvPosition.z, 6.0));
        vAlpha = 0.25 + 0.35 * sin(uTime * 1.2 + aPhase);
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
    uSaturation: { value: 1.24 },
    uContrast: { value: 1.09 },
    uBrightness: { value: -0.02 },
    uVignette: { value: 0.24 },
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
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uBrightness;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Grounded contrast around mid-gray + slight shadow richness
      col = (col - 0.5) * uContrast + 0.5 + uBrightness;

      // Vibrance-aware saturation boost (enhances muted tones without clipping bright highlights)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      float boost = mix(uSaturation, 1.0 + (uSaturation - 1.0) * 0.45, sat);
      col = mix(vec3(luma), col, boost);

      // Soft cinematic edge vignette
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered);
      col *= 1.0 - dist * uVignette * 2.2;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};
