import * as THREE from 'three';
import { ProceduralTextures } from '../ProceduralTextures';
import { WATER_SURFACE_Y } from '../WaterSystem';
import { BoxCollider, LightingMood } from '../types';
import { createWindFlowMaterial } from '../Shaders';

export interface MetropolisContext {
  group: THREE.Group;
  textures: ProceduralTextures;
  colliders: BoxCollider[];
  mood: LightingMood;
  buildingEmissiveMats: THREE.MeshStandardMaterial[];
  shaderMaterials: THREE.ShaderMaterial[];
  animatedUpdaters: Array<(time: number, dt: number) => void>;
}

function addCollider(
  colliders: BoxCollider[],
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  label: string
): void {
  colliders.push({
    min: new THREE.Vector3(cx - w * 0.5, cy - h * 0.5, cz - d * 0.5),
    max: new THREE.Vector3(cx + w * 0.5, cy + h * 0.5, cz + d * 0.5),
    label,
  });
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a bright, sunlit, lush Indian Heritage & Modern Metropolis Bay
 * blending iconic landmarks directly along the player's open forward sightline:
 * - Charminar (Hyderabad) & Gateway of India (Mumbai) framing the plaza past the Arch
 * - Taj Mahal Ivory Marble Sanctuary (Agra) crowning the central reflecting bay
 * - Lotus Temple (white curving marble petals) & India Gate (Delhi) flanking the gardens
 * - Sunlit emerald coastal peninsulas & bright champagne/limestone/teal skyscrapers (InstancedMesh)
 * - 84 live traffic cars & 36 soaring birds — locked silky 60 FPS!
 */
export function buildSprawlingMetropolis(ctx: MetropolisContext): void {
  const { group, textures, colliders, mood, buildingEmissiveMats, shaderMaterials, animatedUpdaters } = ctx;
  const rng = mulberry32(20261220);

  const emScale = mood === 'twilight' ? 1.95 : mood === 'golden' ? 0.85 : 0.42;

  // True tangent-space Sobel normal-mapped monument materials (deep 3D stone & marble relief!)
  const masonryNorm = textures.masonryNormal(2, 2);
  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#faf4ea',
    normalMap: masonryNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.30,
    metalness: 0.08,
  });
  const tajFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.tajMarbleFacade(),
    normalMap: textures.tajNormal(),
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughness: 0.32,
    metalness: 0.08,
  });
  const creamPlasterMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneArchFacade('#efe3ce', '#b59f82'),
    normalMap: masonryNorm,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.66,
  });
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneArchFacade('#dca06e', '#995e36'),
    normalMap: masonryNorm,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughness: 0.72,
  });
  const sandstoneSolidMat = new THREE.MeshStandardMaterial({
    color: '#d49664',
    normalMap: masonryNorm,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.76,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneArchFacade('#c96b45', '#874026'),
    normalMap: masonryNorm,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.74,
  });
  const lotusShellMat = new THREE.MeshStandardMaterial({
    map: textures.lotusPetalTex(),
    normalMap: textures.masonryNormal(1, 2),
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.24,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: '#2e2b29',
    roughness: 0.34,
    metalness: 0.72,
  });
  const slateTrimMat = new THREE.MeshStandardMaterial({
    color: '#34363c',
    roughness: 0.52,
    metalness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#edc25e',
    emissive: '#d49a35',
    emissiveIntensity: mood === 'twilight' ? 0.85 : 0.28,
    roughness: 0.24,
    metalness: 0.86,
  });

  // Reusable TRUE LatheGeometry Mughal Bulbous Onion Dome (zero crude spheres!)
  const makeOnionDomeGeo = (radius: number, height: number, segs = 24) => {
    const pts: THREE.Vector2[] = [];
    const profile: Array<[number, number]> = [
      [0.86, 0.0],
      [0.88, 0.08],
      [0.98, 0.20],
      [1.06, 0.36],
      [1.03, 0.52],
      [0.88, 0.68],
      [0.62, 0.82],
      [0.32, 0.92],
      [0.10, 0.97],
      [0.01, 1.0],
    ];
    for (const [r, y] of profile) pts.push(new THREE.Vector2(r * radius, y * height));
    return new THREE.LatheGeometry(pts, segs);
  };

  // Reusable TRUE ExtrudeGeometry Arch Block (real curved cutout archway!)
  const makeArchWallGeo = (
    totalW: number,
    totalH: number,
    depth: number,
    archW: number,
    archH: number,
    pointed = true
  ) => {
    const shape = new THREE.Shape();
    const hw = totalW * 0.5;
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, totalH);
    shape.lineTo(-hw, totalH);
    shape.closePath();

    const hole = new THREE.Path();
    const aw = archW * 0.5;
    const springY = archH * (pointed ? 0.56 : 0.62);
    hole.moveTo(-aw, 0);
    hole.lineTo(aw, 0);
    hole.lineTo(aw, springY);
    if (pointed) {
      hole.quadraticCurveTo(aw, archH * 0.88, 0, archH);
      hole.quadraticCurveTo(-aw, archH * 0.88, -aw, springY);
    } else {
      hole.absarc(0, springY, aw, 0, Math.PI, false);
    }
    hole.closePath();
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.45,
      bevelSize: 0.35,
      bevelSegments: 2,
      curveSegments: 18,
    });
    geo.translate(0, 0, -depth * 0.5);
    // Normalize UVs cleanly to [0..1] so carved ashlar & dentil relief maps fit seamlessly!
    const uvAttr = geo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, (uvAttr.getX(i) + hw) / totalW, uvAttr.getY(i) / totalH);
    }
    uvAttr.needsUpdate = true;
    return geo;
  };

  const tajDomeGeo = makeOnionDomeGeo(12.8, 22.5, 28);
  const chhatriDomeGeo = makeOnionDomeGeo(4.1, 7.6, 16);
  const minaretDomeGeo = makeOnionDomeGeo(2.3, 4.4, 14);
  const poolMat = new THREE.MeshStandardMaterial({
    color: '#2ea8bd',
    emissive: '#146d85',
    emissiveIntensity: 0.35,
    roughness: 0.14,
    metalness: 0.35,
  });
  const gardenMat = new THREE.MeshStandardMaterial({
    color: mood === 'twilight' ? '#244d38' : '#4a854e',
    roughness: 0.88,
  });
  const cypressMat = new THREE.MeshStandardMaterial({
    color: mood === 'twilight' ? '#1c402e' : '#2f6e3a',
    roughness: 0.82,
  });
  const shoreMat = new THREE.MeshStandardMaterial({
    color: mood === 'twilight' ? '#4a4354' : '#d6c2a5',
    roughness: 0.86,
  });
  const blossomPinkMat = new THREE.MeshStandardMaterial({ color: '#f29bb8', roughness: 0.82 });
  const gulmoharMat = new THREE.MeshStandardMaterial({ color: '#eb6c44', roughness: 0.82 });
  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe8b0',
    emissive: '#ffbb66',
    emissiveIntensity: mood === 'twilight' ? 2.2 : 1.05,
    roughness: 0.25,
  });

  // 1. ORGANIC SCULPTED ROLLING COASTAL HILLS (textured + vertex-displaced + vertex-colored!)
  const terrainTex = textures.coastalTerrainMap(10, 12);
  const landSpecs: Array<{
    cx: number; cz: number; w: number; d: number; peak: number; edge: 'east' | 'west' | 'south'; seed: number;
  }> = [
    { cx: -420, cz: -490, w: 480, d: 780, peak: 78, edge: 'east', seed: 1.2 },
    { cx: 420, cz: -490, w: 480, d: 780, peak: 86, edge: 'west', seed: 3.7 },
    { cx: 0, cz: -860, w: 1080, d: 380, peak: 118, edge: 'south', seed: 6.4 },
  ];

  const evalLandHeight = (
    lx: number,
    lz: number,
    w: number,
    d: number,
    peakHeight: number,
    edgeSide: 'east' | 'west' | 'south',
    seedOff: number
  ) => {
    let t = 0.5;
    if (edgeSide === 'east') t = THREE.MathUtils.clamp((w * 0.5 - lx) / w, 0, 1);
    else if (edgeSide === 'west') t = THREE.MathUtils.clamp((lx + w * 0.5) / w, 0, 1);
    else t = THREE.MathUtils.clamp((d * 0.5 - lz) / d, 0, 1);

    const n1 = Math.sin(lx * 0.015 + seedOff) * Math.cos(lz * 0.014 - seedOff * 0.7);
    const n2 = Math.sin(lx * 0.036 - lz * 0.028 + seedOff * 1.4) * 0.45;
    const n3 = Math.cos(lx * 0.07 + lz * 0.06) * 0.18;
    const roll = n1 * 0.55 + n2 + n3;
    const coastCurve = Math.sin((lz / d) * Math.PI * 3.0 + seedOff) * 0.12;
    const inland = Math.max(0, t + coastCurve);
    let y = -1.6 + Math.pow(inland, 1.45) * peakHeight * (0.72 + roll * 0.42);
    if (inland < 0.08) y = -2.2;
    return y;
  };

  const sampleTerrainY = (wx: number, wz: number): number => {
    let bestY = -2.2;
    for (const s of landSpecs) {
      const lx = wx - s.cx;
      const lz = wz - s.cz;
      if (Math.abs(lx) <= s.w * 0.5 && Math.abs(lz) <= s.d * 0.5) {
        bestY = Math.max(bestY, evalLandHeight(lx, lz, s.w, s.d, s.peak, s.edge, s.seed));
      }
    }
    return bestY;
  };

  const makeRollingLand = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    peakHeight: number,
    edgeSide: 'east' | 'west' | 'south',
    seedOff: number
  ) => {
    const segX = 32;
    const segZ = 36;
    const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);

    const cBeach = new THREE.Color(mood === 'twilight' ? '#4f465c' : '#dec49c');
    const cMeadow = new THREE.Color(mood === 'twilight' ? '#254a42' : '#4a8a4f');
    const cHill = new THREE.Color(mood === 'twilight' ? '#2e3859' : '#5e7a48');
    const cRidge = new THREE.Color(mood === 'twilight' ? '#3d3363' : '#967985');
    const tmpC = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const y = evalLandHeight(lx, lz, w, d, peakHeight, edgeSide, seedOff);
      pos.setY(i, y);

      if (y < 2.2) tmpC.copy(cBeach);
      else if (y < 18) tmpC.copy(cMeadow).lerp(cHill, (y - 2.2) / 15.8);
      else tmpC.copy(cHill).lerp(cRidge, THREE.MathUtils.clamp((y - 18) / 55, 0, 1));
      cols[i * 3] = tmpC.r;
      cols[i * 3 + 1] = tmpC.g;
      cols[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: terrainTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, 0, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  for (const s of landSpecs) {
    makeRollingLand(s.cx, s.cz, s.w, s.d, s.peak, s.edge, s.seed);
  }

  // Subtle flat collider floor beneath peninsulas so low dives crash naturally
  addCollider(colliders, -420, 0.2, -490, 420, 2.2, 720, 'Coastal Hills');
  addCollider(colliders, 420, 0.2, -490, 420, 2.2, 720, 'Coastal Hills');
  addCollider(colliders, 0, 0.2, -860, 960, 2.2, 340, 'Northern Valley');

  // Clean elevated coastal viaduct road hugging the open bay with support piers + strict clearance!
  const bayCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-220, 4.2, -195),
    new THREE.Vector3(-165, 4.2, -330),
    new THREE.Vector3(-135, 4.2, -520),
    new THREE.Vector3(0, 4.2, -610),
    new THREE.Vector3(135, 4.2, -520),
    new THREE.Vector3(165, 4.2, -330),
    new THREE.Vector3(220, 4.2, -195),
  ]);
  const roadPts = bayCurve.getSpacedPoints(120);
  const roadTube = new THREE.Mesh(
    new THREE.TubeGeometry(bayCurve, 96, 3.6, 6, false),
    new THREE.MeshStandardMaterial({ color: '#39404d', roughness: 0.85 })
  );
  roadTube.scale.y = 0.22;
  roadTube.position.y = 3.2;
  group.add(roadTube);
  // Concrete viaduct piers grounding the curved coastal highway cleanly into the water
  const pierGeo = new THREE.CylinderGeometry(0.95, 1.35, 5.2, 8);
  const pierMat = new THREE.MeshStandardMaterial({ color: '#a89f94', roughness: 0.86 });
  for (let i = 4; i < roadPts.length - 4; i += 8) {
    const pt = roadPts[i];
    const pMesh = new THREE.Mesh(pierGeo, pierMat);
    pMesh.position.set(pt.x, 1.5, pt.z);
    group.add(pMesh);
  }
  const distToRoad = (x: number, z: number) => {
    let best = Infinity;
    for (let i = 0; i < roadPts.length; i += 3) {
      const d = Math.hypot(x - roadPts[i].x, z - roadPts[i].z);
      if (d < best) best = d;
    }
    return best;
  };

  // Helper: Organic rounded terraced island ringed by soft animated shoreline foam collar!
  const foamRingMat = new THREE.MeshBasicMaterial({
    color: '#eef8ff',
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shoreFoamRings: THREE.Mesh[] = [];
  const addPlazaIsland = (x: number, z: number, w: number, d: number, isCircle = false) => {
    const r = Math.max(w, d) * 0.56;
    const segs = isCircle ? 28 : 16;
    const curb = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.98, r * 1.08, 2.6, segs),
      shoreMat
    );
    curb.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    curb.position.set(x, 0.2, z);
    const lawn = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.91, r * 0.95, 1.9, segs),
      gardenMat
    );
    lawn.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    lawn.position.set(x, 0.95, z);
    lawn.receiveShadow = true;

    const foam = new THREE.Mesh(new THREE.RingGeometry(r * 1.02, r * 1.18, segs), foamRingMat);
    foam.rotation.x = -Math.PI * 0.5;
    foam.scale.set(w / Math.max(w, d), d / Math.max(w, d), 1);
    foam.position.set(x, 0.22, z);
    foam.userData = { baseScaleX: foam.scale.x, baseScaleY: foam.scale.y, ph: (x + z) * 0.03 };
    shoreFoamRings.push(foam);

    group.add(curb, lawn, foam);
    addCollider(colliders, x, 0.9, z, w * 0.88, 2.0, d * 0.88, 'Monument Plaza');
  };

  // Clear, wide-spread regional India coordinates (zero crowding — real explorable open world!)
  // Taj Mahal (North):       (   0, -690)
  // Charminar (West):        (-260, -475)
  // Gateway of India (East): (+265, -465)
  // India Gate (North-West): (-235, -690)
  // Lotus Temple (North-East):(+235, -690)

  // =========================================================================
  // HERO SHOWCASE A: TAJ MAHAL SANCTUARY (Far North Horizon Jewel: X = 0, Z = -690)
  // Gleaming sunlit white marble framed straight ahead across the wide sapphire bay!
  // =========================================================================
  {
    const tx = 0;
    const tz = -690;
    addPlazaIsland(tx, tz, 118, 128);
    const g = new THREE.Group();
    g.position.set(tx, 1.9, tz);

    // Symmetrical Charbagh turquoise reflecting pool stretching toward the player!
    const pool = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 62), poolMat);
    pool.position.set(0, 0.22, 30);
    g.add(pool);
    const walkL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 64), marbleMat);
    walkL.position.set(-9, 0.18, 30);
    const walkR = walkL.clone();
    walkR.position.x = 9;
    g.add(walkL, walkR);

    // Layered organic cypress trees flanking the reflecting pool (trunk + sculpted multi-tier crowns!)
    const cypTrunkMat = new THREE.MeshStandardMaterial({ color: '#4f3320', roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      for (const sx of [-13.5, 13.5]) {
        const cg = new THREE.Group();
        cg.position.set(sx, 0, 8 + i * 9.5);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.2, 6), cypTrunkMat);
        tr.position.y = 1.1;
        const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), cypressMat);
        c1.scale.set(0.82, 1.55, 0.82);
        c1.position.y = 4.2;
        const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.65, 1), cypressMat);
        c2.scale.set(0.75, 1.65, 0.75);
        c2.position.y = 7.2;
        const c3 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 1), gardenMat);
        c3.scale.set(0.72, 1.45, 0.72);
        c3.position.y = 9.5;
        cg.add(tr, c1, c2, c3);
        g.add(cg);
      }
    }

    // Elevated carved white marble plinth with chamfered base, balustrade parapet & grand stairs
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(62, 5.2, 58), marbleMat);
    plinth.position.set(0, 2.6, -16);
    plinth.receiveShadow = true;
    const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(64.2, 0.9, 60.2), slateTrimMat);
    plinthTrim.position.set(0, 5.1, -16);
    const frontStairs = new THREE.Mesh(new THREE.BoxGeometry(16, 4.4, 7.5), marbleMat);
    frontStairs.position.set(0, 2.2, 16);
    g.add(plinth, plinthTrim, frontStairs);

    // Main chamfered octagonal mausoleum pavilion textured with carved pietra-dura marble & iwans!
    const core = new THREE.Mesh(new THREE.BoxGeometry(36, 28, 36), tajFacadeMat);
    core.position.set(0, 19.2, -16);
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);
    // Projecting carved pishtaq portal frames on all 4 cardinal faces (true 3D relief!)
    for (let r = 0; r < 4; r++) {
      const pHolder = new THREE.Group();
      pHolder.position.set(0, 19.2, -16);
      pHolder.rotation.y = (r * Math.PI) / 2;
      const pishtaq = new THREE.Mesh(
        makeArchWallGeo(22, 31.5, 4.2, 13.5, 22.5, true),
        marbleMat
      );
      pishtaq.position.set(0, -14.0, 19.4);
      pishtaq.castShadow = true;
      // Black inlaid calligraphy border frame around pishtaq
      const borderTop = new THREE.Mesh(new THREE.BoxGeometry(22.6, 0.75, 4.6), slateTrimMat);
      borderTop.position.set(0, 17.6, 19.4);
      // Warm glowing recessed sanctuary inner niche
      const innerGlow = new THREE.Mesh(new THREE.BoxGeometry(12.2, 19.0, 0.8), amberGlowMat);
      innerGlow.position.set(0, -4.5, 17.3);
      // Corner pinnacle spirelets (guldasta) flanking every pishtaq
      for (const sx of [-10.8, 10.8]) {
        const guld = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 36, 8), marbleMat);
        guld.position.set(sx, 4.0, 21.3);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), goldMat);
        cap.position.set(sx, 22.4, 21.3);
        pHolder.add(guld, cap);
      }
      pHolder.add(pishtaq, borderTop, innerGlow);
      g.add(pHolder);
    }

    // Carved roof parapet balustrade ring
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(37.6, 1.4, 37.6), slateTrimMat);
    roofCap.position.set(0, 33.4, -16);
    g.add(roofCap);

    // TRUE LatheGeometry Bulbous Makrana Marble Onion Dome + Fluted Drum + Kalash Finial!
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 12.6, 9.6, 24), tajFacadeMat);
    drum.position.set(0, 38.2, -16);
    const drumRing = new THREE.Mesh(new THREE.TorusGeometry(11.7, 0.55, 8, 28), slateTrimMat);
    drumRing.rotation.x = Math.PI * 0.5;
    drumRing.position.set(0, 42.6, -16);
    const dome = new THREE.Mesh(tajDomeGeo, marbleMat);
    dome.position.set(0, 41.8, -16);
    dome.castShadow = true;
    // Multi-tiered brass kalash lotus finial with crescent tip
    const finialBase = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), goldMat);
    finialBase.position.set(0, 65.2, -16);
    const finialMid = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), goldMat);
    finialMid.position.set(0, 67.6, -16);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.55, 6.2, 8), goldMat);
    finial.position.set(0, 71.2, -16);
    g.add(drum, drumRing, dome, finialBase, finialMid, finial);

    // Four REAL 8-pillar chhatri rooftop kiosks framing the central dome!
    for (const sx of [-12.5, 12.5]) {
      for (const sz of [-12.5, 12.5]) {
        const kiosk = new THREE.Group();
        kiosk.position.set(sx, 34.0, -16 + sz);
        const kBase = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, 1.0, 8), marbleMat);
        kiosk.add(kBase);
        for (let colI = 0; colI < 8; colI++) {
          const ca = (colI / 8) * Math.PI * 2;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 6.0, 6), marbleMat);
          col.position.set(Math.cos(ca) * 3.8, 3.4, Math.sin(ca) * 3.8);
          kiosk.add(col);
        }
        const eave = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 4.4, 1.1, 8), slateTrimMat);
        eave.position.y = 6.6;
        const cd = new THREE.Mesh(chhatriDomeGeo, marbleMat);
        cd.position.y = 7.0;
        const cf = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.8, 6), goldMat);
        cf.position.y = 15.8;
        kiosk.add(eave, cd, cf);
        g.add(kiosk);
      }
    }

    // Four graceful tapered fluted minarets with triple corbelled balconies & open chhatri crowns!
    for (const sx of [-26, 26]) {
      for (const sz of [-24, 24]) {
        const min = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.65, 42, 14), marbleMat);
        min.position.set(sx, 26.2, -16 + sz);
        min.castShadow = true;
        g.add(min);
        for (const by of [18, 29, 40]) {
          const corbel = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.2, 1.2, 12), slateTrimMat);
          corbel.position.set(sx, by, -16 + sz);
          const rail = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.25, 6, 12), marbleMat);
          rail.rotation.x = Math.PI * 0.5;
          rail.position.set(sx, by + 0.9, -16 + sz);
          g.add(corbel, rail);
        }
        const topDome = new THREE.Mesh(minaretDomeGeo, marbleMat);
        topDome.position.set(sx, 48.2, -16 + sz);
        const mf = new THREE.Mesh(new THREE.ConeGeometry(0.4, 3.6, 6), goldMat);
        mf.position.set(sx, 54.0, -16 + sz);
        g.add(topDome, mf);
      }
    }

    // Flanking carved red-sandstone garden mosques (Jawab & Mosque) with marble domes
    for (const sx of [-48, 48]) {
      const msq = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 30), terracottaMat);
      msq.position.set(sx, 8.0, -16);
      const md = new THREE.Mesh(chhatriDomeGeo, marbleMat);
      md.scale.setScalar(1.35);
      md.position.set(sx, 16.0, -16);
      g.add(msq, md);
    }

    group.add(g);
    // Solid colliders for Taj Mahal Sanctuary (plinth, mausoleum, dome, minarets & flanking mosques)
    addCollider(colliders, tx, 2.6 + 1.9, tz - 16, 62, 5.2, 58, 'Taj Mahal Plinth');
    addCollider(colliders, tx, 19.2 + 1.9, tz - 16, 36, 28, 36, 'Taj Mahal Sanctuary');
    addCollider(colliders, tx, 49.0 + 1.9, tz - 16, 23, 24, 23, 'Taj Mahal Dome');
    for (const sx of [-26, 26]) {
      for (const sz of [-24, 24]) {
        addCollider(colliders, tx + sx, 26.2 + 1.9, tz - 16 + sz, 4.8, 44, 4.8, 'Taj Mahal Minaret');
      }
    }
    for (const sx of [-48, 48]) {
      addCollider(colliders, tx + sx, 8.0 + 1.9, tz - 16, 16, 16, 30, 'Taj Mahal Courtyard Pavilion');
    }
  }

  // =========================================================================
  // HERO SHOWCASE B: DELHI — LOTUS TEMPLE (Serene North-East Island: X = +235, Z = -690)
  // Layered gleaming white curving marble petals — ZERO boxes!
  // =========================================================================
  {
    const lx = 235;
    const lz = -690;
    addPlazaIsland(lx, lz, 74, 74, true);
    const g = new THREE.Group();
    g.position.set(lx, 1.9, lz);

    const poolRing = new THREE.Mesh(new THREE.CylinderGeometry(28.5, 29.5, 0.5, 32), poolMat);
    poolRing.position.y = 0.25;
    const poolRim = new THREE.Mesh(new THREE.TorusGeometry(29, 0.85, 8, 36), marbleMat);
    poolRim.rotation.x = Math.PI * 0.5;
    poolRim.position.y = 0.55;
    g.add(poolRing, poolRim);

    // TRUE sculpted curving Lotus petal shells (ExtrudeGeometry smooth pointed arch — NOT cones!)
    const petalPts = new THREE.Shape();
    petalPts.moveTo(-6.8, 0);
    petalPts.quadraticCurveTo(-8.4, 11.5, 0, 23.5);
    petalPts.quadraticCurveTo(8.4, 11.5, 6.8, 0);
    petalPts.closePath();
    const petalGeo = new THREE.ExtrudeGeometry(petalPts, {
      depth: 1.15,
      bevelEnabled: true,
      bevelThickness: 0.4,
      bevelSize: 0.35,
      bevelSegments: 2,
      curveSegments: 14,
    });
    petalGeo.translate(0, 0, -0.57);
    const puv = petalGeo.attributes.uv;
    for (let i = 0; i < puv.count; i++) {
      puv.setXY(i, (puv.getX(i) + 8.4) / 16.8, puv.getY(i) / 23.5);
    }
    puv.needsUpdate = true;

    const rings: Array<[number, number, number, number]> = [
      [9, 13.8, 0.72, 0.88],  // Outer cradling petals
      [9, 10.2, 0.40, 1.06],  // Middle soaring petals
      [9, 6.2, 0.14, 1.24],   // Inner crowning lotus shells
    ];
    rings.forEach(([count, rad, tilt, sc], ri) => {
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + ri * 0.35;
        const holder = new THREE.Group();
        holder.rotation.y = ang;
        const petal = new THREE.Mesh(petalGeo, lotusShellMat);
        petal.scale.setScalar(sc);
        petal.position.set(0, 0.8, rad);
        petal.rotation.x = tilt;
        petal.castShadow = true;
        // Dark bronze structural glazing rib tracing inner petal edge
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.45, 16 * sc, 1.4), darkBronzeMat);
        rib.position.set(0, 8.2 * sc, rad - 0.5);
        rib.rotation.x = tilt;
        holder.add(petal, rib);
        g.add(holder);
      }
    });

    // Warm golden glass sanctuary core glowing cleanly between white petals
    const heart = new THREE.Mesh(new THREE.SphereGeometry(6.8, 16, 12), amberGlowMat);
    heart.scale.set(1.0, 1.35, 1.0);
    heart.position.y = 10.0;
    g.add(heart);

    group.add(g);
    addCollider(colliders, lx, 1.9 + 11.5, lz, 28, 22, 28, 'Lotus Temple');
  }

  // =========================================================================
  // HERO SHOWCASE C: DELHI — INDIA GATE & BLOOMING BOULEVARD (North-West: X = -235, Z = -690)
  // Real open sandstone arch + Kartavya Path pink/gulmohar gardens!
  // =========================================================================
  {
    const ix = -235;
    const iz = -690;
    addPlazaIsland(ix, iz, 78, 84);
    const g = new THREE.Group();
    g.position.set(ix, 1.9, iz);
    g.rotation.y = 0.28;

    // TRUE ExtrudeGeometry triumphal arch block with semicircular curved vault & carved ashlar relief!
    const gateBody = new THREE.Mesh(
      makeArchWallGeo(35.6, 38.5, 13.8, 13.6, 28.5, false),
      sandstoneMat
    );
    gateBody.castShadow = true;
    gateBody.receiveShadow = true;
    const chhajja = new THREE.Mesh(new THREE.BoxGeometry(38.2, 1.8, 16.4), terracottaMat);
    chhajja.position.set(0, 31.8, 0);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(39.4, 2.6, 17.2), sandstoneSolidMat);
    cornice.position.set(0, 39.6, 0);
    const attic = new THREE.Mesh(new THREE.BoxGeometry(28.0, 4.4, 12.6), sandstoneMat);
    attic.position.set(0, 42.6, 0);
    const domeCap = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 10.6, 4.2, 18), sandstoneSolidMat);
    domeCap.position.set(0, 46.8, 0);
    // Warm golden eternal Amar Jawan Jyoti bowl right beneath the arch
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.3, 1.4, 12), darkBronzeMat);
    bowl.position.set(0, 0.7, 0);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.8, 8), amberGlowMat);
    flame.position.set(0, 2.4, 0);
    g.add(gateBody, chhajja, cornice, attic, domeCap, bowl, flame);

    // Flowering pink & gulmohar boulevard trees framing the arch
    for (let i = 0; i < 6; i++) {
      for (const sx of [-24, 24]) {
        const tz = -26 + i * 10.5;
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 4.5, 6), terracottaMat);
        t.position.set(sx, 2.25, tz);
        const c = new THREE.Mesh(
          new THREE.DodecahedronGeometry(3.8, 0),
          i % 2 === 0 ? blossomPinkMat : gulmoharMat
        );
        c.position.set(sx, 6.2, tz);
        g.add(t, c);
      }
    }

    group.add(g);
    // Split pier + lintel colliders so you can FLY RIGHT THROUGH the open India Gate arch!
    const cosR = Math.cos(0.28);
    const sinR = Math.sin(0.28);
    addCollider(colliders, ix - 12.5 * cosR, 1.9 + 14.5, iz + 12.5 * sinR, 10.5, 29, 14, 'India Gate Pillar');
    addCollider(colliders, ix + 12.5 * cosR, 1.9 + 14.5, iz - 12.5 * sinR, 10.5, 29, 14, 'India Gate Pillar');
    addCollider(colliders, ix, 1.9 + 36.5, iz, 34, 15, 16, 'India Gate Arch');
  }

  // =========================================================================
  // HERO SHOWCASE D: CHARMINAR (West Lake: -260, -475) & GATEWAY (East Bay: +265, -465)
  // True regional destinations far apart on dedicated landscaped islands!
  // =========================================================================
  {
    // Hyderabad Charminar (West Island: X = -260, Z = -475)
    const chX = -260;
    const chZ = -475;
    addPlazaIsland(chX, chZ, 52, 52);
    const cg = new THREE.Group();
    cg.position.set(chX, 1.9, chZ);
    // Four soaring arched facade walls forming the open vaulted crossroads
    for (let r = 0; r < 4; r++) {
      const sideHolder = new THREE.Group();
      sideHolder.rotation.y = (r * Math.PI) / 2;
      const wall = new THREE.Mesh(
        makeArchWallGeo(17.4, 21.0, 2.8, 9.2, 15.6, true),
        creamPlasterMat
      );
      wall.position.set(0, 0, 7.2);
      wall.castShadow = true;
      sideHolder.add(wall);
      // Warm carved stucco cornice & clock medallion
      const clk = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.35, 12), goldMat);
      clk.rotation.x = Math.PI * 0.5;
      clk.position.set(0, 17.8, 8.75);
      sideHolder.add(clk);
      cg.add(sideHolder);
    }
    const cCornice = new THREE.Mesh(new THREE.BoxGeometry(19.6, 1.5, 19.6), sandstoneSolidMat);
    cCornice.position.y = 21.2;
    const cGallery = new THREE.Mesh(new THREE.BoxGeometry(18.6, 2.4, 18.6), creamPlasterMat);
    cGallery.position.y = 23.0;
    const cFloorGlow = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.35, 7.0), amberGlowMat);
    cFloorGlow.position.y = 0.25;
    cg.add(cCornice, cGallery, cFloorGlow);
    // 4 tapered fluted corner minarets with triple cantilevered balconies + LatheGeometry onion domes!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const mx = sx * 8.4;
        const mz = sz * 8.4;
        const min = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 2.15, 32, 12), creamPlasterMat);
        min.position.set(mx, 16.0, mz);
        min.castShadow = true;
        cg.add(min);
        for (const by of [13, 21, 29]) {
          const bal = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.1, 1.0, 10), sandstoneSolidMat);
          bal.position.set(mx, by, mz);
          const rail = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.22, 6, 10), creamPlasterMat);
          rail.rotation.x = Math.PI * 0.5;
          rail.position.set(mx, by + 0.75, mz);
          cg.add(bal, rail);
        }
        const md = new THREE.Mesh(minaretDomeGeo, marbleMat);
        md.scale.setScalar(0.92);
        md.position.set(mx, 31.8, mz);
        const mf = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.8, 6), goldMat);
        mf.position.set(mx, 37.2, mz);
        cg.add(md, mf);
      }
    }
    group.add(cg);
    // Solid Charminar corner piers/minarets + upper gallery (open arch vault underneath!)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCollider(colliders, chX + sx * 8.2, 1.9 + 16.5, chZ + sz * 8.2, 4.2, 33, 4.2, 'Charminar Minaret');
        addCollider(colliders, chX + sx * 5.2, 1.9 + 7.5, chZ + sz * 5.2, 5.6, 15, 5.6, 'Charminar Pier');
      }
    }
    addCollider(colliders, chX, 1.9 + 18.0, chZ, 18, 6.2, 18, 'Charminar Gallery');

    // Mumbai Gateway of India (East Headland Island: X = +265, Z = -465)
    const gwX = 265;
    const gwZ = -465;
    addPlazaIsland(gwX, gwZ, 54, 46);
    const gg = new THREE.Group();
    gg.position.set(gwX, 1.9, gwZ);
    gg.rotation.y = -0.35;
    const gwArch = new THREE.Mesh(
      makeArchWallGeo(25.2, 25.0, 10.6, 10.6, 19.2, true),
      sandstoneMat
    );
    gwArch.castShadow = true;
    gwArch.receiveShadow = true;
    const gwCornice = new THREE.Mesh(new THREE.BoxGeometry(27.0, 1.8, 12.6), terracottaMat);
    gwCornice.position.y = 25.4;
    const gwParapet = new THREE.Mesh(new THREE.BoxGeometry(25.8, 2.0, 11.4), sandstoneSolidMat);
    gwParapet.position.y = 27.2;
    gg.add(gwArch, gwCornice, gwParapet);
    // 4 octagonal corner turrets with LatheGeometry cupolas
    for (const sx of [-1, 1]) {
      for (const sz of [-5.2, 5.2]) {
        const tur = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.05, 26, 8), sandstoneMat);
        tur.position.set(sx * 11.6, 13.0, sz);
        tur.castShadow = true;
        const cap = new THREE.Mesh(minaretDomeGeo, terracottaMat);
        cap.scale.setScalar(0.86);
        cap.position.set(sx * 11.6, 25.8, sz);
        gg.add(tur, cap);
      }
    }
    const gdome = new THREE.Mesh(chhatriDomeGeo, terracottaMat);
    gdome.scale.setScalar(1.22);
    gdome.position.y = 27.8;
    const gfin = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.6, 6), goldMat);
    gfin.position.y = 38.4;
    const gGlow = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 8.2), amberGlowMat);
    gGlow.position.y = 0.25;
    gg.add(gdome, gfin, gGlow);
    group.add(gg);
    // Split Gateway of India wings + arch entablature so you can fly right through the arch!
    addCollider(colliders, gwX - 8.2, 1.9 + 11.5, gwZ, 8.2, 24, 12, 'Gateway of India');
    addCollider(colliders, gwX + 8.2, 1.9 + 11.5, gwZ, 8.2, 24, 12, 'Gateway of India');
    addCollider(colliders, gwX, 1.9 + 25.0, gwZ, 25, 11, 12, 'Gateway of India Arch');
  }

  // DELETE frozen static tubes -> replace with 64 LIVING Ghost-of-Tsushima moving breeze wisps!
  // Short feather-soft streaks that continuously fly, swirl, and drift across the open sky!
  const wispGeo = new THREE.PlaneGeometry(5.5, 0.22);
  const wispMat = new THREE.MeshBasicMaterial({
    color: mood === 'twilight' ? '#b8f2ff' : '#fff8e3',
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const wispCount = 64;
  const wispInst = new THREE.InstancedMesh(wispGeo, wispMat, wispCount);
  const breezeWisps = Array.from({ length: wispCount }, () => ({
    x: (rng() - 0.5) * 280,
    y: 12 + rng() * 58,
    z: -165 - rng() * 480,
    spd: 24 + rng() * 28,
    len: 0.7 + rng() * 1.4,
    ph: rng() * Math.PI * 2,
  }));
  group.add(wispInst);
  void createWindFlowMaterial;
  void shaderMaterials;

  // 120 Swirling Drifting Blossom Petals & Wind Wisps riding the breeze across the bay!
  const petalFloatGeo = new THREE.PlaneGeometry(0.95, 0.55);
  const petalFloatMat = new THREE.MeshBasicMaterial({
    color: mood === 'twilight' ? '#ffd0e0' : '#ffe3ed',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const pCount = 120;
  const petalInst = new THREE.InstancedMesh(petalFloatGeo, petalFloatMat, pCount);
  const windPetals = Array.from({ length: pCount }, () => ({
    x: (rng() - 0.5) * 320,
    y: 8 + rng() * 58,
    z: -165 - rng() * 440,
    spd: 6 + rng() * 11,
    ph: rng() * Math.PI * 2,
  }));
  group.add(petalInst);

  // 2. BRIGHT, AIRY SUNLIT NON-BOX SKYLINE (InstancedMesh — champagne, ivory, sky-teal, sandstone!)
  const makeGlass = (wall: string, glow: string, cols: number, rows: number, seed: number) => {
    const f = textures.buildingFacade(wall, glow, cols, rows, seed);
    const m = new THREE.MeshStandardMaterial({
      map: f.map,
      emissiveMap: f.emissiveMap,
      emissive: new THREE.Color(glow),
      emissiveIntensity: emScale,
      roughnessMap: f.roughnessMap,
      roughness: 1.0, // Glass panes mirror sky dome (~0.12); stone frames stay matte (~0.85)!
      normalMap: f.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      metalness: 0.58,
    });
    buildingEmissiveMats.push(m);
    return m;
  };

  const matChampagne = makeGlass('#7a5b66', '#ffc278', 7, 10, 201); // Dusty plum-bronze Art-Deco masonry!
  const matSkyTeal = makeGlass('#476b78', '#ffd894', 7, 10, 202);   // Oxidized copper-teal masonry!
  const matIvory = makeGlass('#a68b76', '#ffb86e', 7, 10, 203);     // Weathered limestone ochre!
  const matSand = makeGlass('#8c5345', '#ffd085', 6, 10, 204);      // Rich painted terracotta!

  const glowRingMat = new THREE.MeshBasicMaterial({
    color: mood === 'twilight' ? '#7ce8ff' : '#ffe399',
  });

  interface TowerPlacement {
    x: number;
    z: number;
    w: number;
    h: number;
    rot: number;
    archetype: 0 | 1 | 2 | 3;
    hasCrownGlow: boolean;
  }

  const placements: TowerPlacement[] = [];
  const tryAdd = (x: number, z: number, minH: number, maxH: number) => {
    // Keep the ENTIRE wide-spread India monument bay, ALL 5 island plazas, & coastal road clear!
    if (z > -760 && Math.abs(x) < 168) return;
    if (z > -165) return;
    if (distToRoad(x, z) < 28) return;
    if (Math.hypot(x + 260, z + 475) < 62) return;
    if (Math.hypot(x - 265, z + 465) < 62) return;
    if (Math.hypot(x + 235, z + 690) < 76) return;
    if (Math.hypot(x - 235, z + 690) < 76) return;
    const dist = Math.hypot(x, z + 360);
    const farBoost = Math.min(1.45, 0.72 + dist / 520);
    const h = (minH + rng() * (maxH - minH)) * farBoost;
    const w = 13 + rng() * 14;
    const archetype = Math.floor(rng() * 4) as 0 | 1 | 2 | 3;
    placements.push({
      x,
      z,
      w,
      h,
      rot: rng() * Math.PI * 2,
      archetype,
      hasCrownGlow: h > 72 && rng() > 0.45,
    });
  };

  for (let i = 0; i < 95; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (185 + rng() * 320);
    const z = -195 - rng() * 580;
    tryAdd(x, z, 28, 86);
  }
  for (let i = 0; i < 120; i++) {
    const x = (rng() - 0.5) * 760;
    const z = -700 - rng() * 240;
    tryAdd(x, z, 36, 118);
  }

  const octGeo = new THREE.CylinderGeometry(0.36, 0.56, 1, 8);
  const hexGeo = new THREE.CylinderGeometry(0.28, 0.54, 1, 6);
  const cylGeo = new THREE.CylinderGeometry(0.42, 0.50, 1, 12);
  const domeTopGeo = new THREE.CylinderGeometry(0.45, 0.55, 1, 4);
  const crownGeo = new THREE.TorusGeometry(0.42, 0.055, 6, 12);
  crownGeo.rotateX(Math.PI * 0.5);

  const buckets: TowerPlacement[][] = [[], [], [], []];
  placements.forEach((p) => buckets[p.archetype].push(p));

  const geos = [octGeo, hexGeo, cylGeo, domeTopGeo];
  const mats = [matChampagne, matSkyTeal, matIvory, matSand];
  const dummy = new THREE.Object3D();
  const crownSpots: TowerPlacement[] = [];

  buckets.forEach((list, idx) => {
    if (list.length === 0) return;
    const inst = new THREE.InstancedMesh(geos[idx], mats[idx], list.length);
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.h * 0.5 + 0.8, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.w, p.h, p.w);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      if (p.hasCrownGlow) crownSpots.push(p);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
    // Tight inner AABBs matching tapered glass silhouettes so collisions feel crisp & fair
    list.forEach((p) => {
      addCollider(colliders, p.x, p.h * 0.5 + 0.8, p.z, p.w * 0.78, p.h * 0.96, p.w * 0.78, 'Skyscraper');
    });
  });

  if (crownSpots.length > 0) {
    const crownInst = new THREE.InstancedMesh(crownGeo, glowRingMat, crownSpots.length);
    crownSpots.forEach((p, i) => {
      dummy.position.set(p.x, p.h + 1.0, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(p.w * 0.88, 1, p.w * 0.88);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);
    });
    crownInst.instanceMatrix.needsUpdate = true;
    group.add(crownInst);
  }

  // Dense varied low-to-mid-rise harbor neighborhood clusters (4 wall palettes + tiled hipped roofs + stone base plinths!)
  const nbGeo = new THREE.BoxGeometry(1, 1, 1);
  const hipRoofGeo = new THREE.ConeGeometry(0.76, 1, 4);
  hipRoofGeo.rotateY(Math.PI * 0.25);
  const nbRoofTileMat = new THREE.MeshStandardMaterial({
    map: textures.roofTileMap('#9a4d36', 2, 2),
    roughness: 0.78,
  });
  const nbSlateRoofMat = new THREE.MeshStandardMaterial({
    map: textures.roofTileMap('#4c5c69', 2, 2),
    roughness: 0.74,
  });
  const nbWallMats = [matSand, matIvory, matSkyTeal, matChampagne];
  const nbSpots: Array<{ x: number; z: number; w: number; h: number; d: number; r: number; style: number }> = [];
  for (let i = 0; i < 140; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (98 + rng() * 140);
    const z = -190 - rng() * 440;
    // Keep all landmark islands & central water sightline wide open!
    if (Math.hypot(x + 260, z + 475) < 58) continue;
    if (Math.hypot(x - 265, z + 465) < 58) continue;
    if (Math.hypot(x + 235, z + 690) < 68) continue;
    if (Math.hypot(x - 235, z + 690) < 68) continue;
    if (Math.hypot(x, z + 690) < 96) continue;
    if (z > -340 && Math.abs(x) < 120) continue;
    if (distToRoad(x, z) < 26) continue;
    nbSpots.push({
      x,
      z,
      w: 13 + rng() * 15,
      h: 11 + rng() * 26,
      d: 13 + rng() * 15,
      r: (Math.floor(rng() * 4) * Math.PI) / 2,
      style: i % 4,
    });
  }
  if (nbSpots.length > 0) {
    // Grounded stone foundation plinths keeping every neighborhood cluster seated cleanly in the harbor
    const baseInst = new THREE.InstancedMesh(nbGeo, shoreMat, nbSpots.length);
    const capInst = new THREE.InstancedMesh(nbGeo, shoreMat, nbSpots.length);
    const bucketsNb: typeof nbSpots[] = [[], [], [], []];
    const hipSpots: typeof nbSpots = [];
    const slateSpots: typeof nbSpots = [];
    nbSpots.forEach((p, i) => {
      bucketsNb[p.style].push(p);
      if (p.style % 2 === 0) hipSpots.push(p);
      else slateSpots.push(p);

      dummy.position.set(p.x, 0.85, p.z);
      dummy.rotation.set(0, p.r, 0);
      dummy.scale.set(p.w + 1.8, 2.2, p.d + 1.8);
      dummy.updateMatrix();
      baseInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, p.h + 0.7, p.z);
      dummy.scale.set(p.w + 1.3, 0.9, p.d + 1.3);
      dummy.updateMatrix();
      capInst.setMatrixAt(i, dummy.matrix);

      addCollider(colliders, p.x, p.h * 0.5 + 0.5, p.z, p.w * 0.9, p.h, p.d * 0.9, 'Harbor District Building');
    });
    baseInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    group.add(baseInst, capInst);

    bucketsNb.forEach((list, sIdx) => {
      if (list.length === 0) return;
      const nbInst = new THREE.InstancedMesh(nbGeo, nbWallMats[sIdx], list.length);
      list.forEach((p, i) => {
        dummy.position.set(p.x, p.h * 0.5 + 0.5, p.z);
        dummy.rotation.set(0, p.r, 0);
        dummy.scale.set(p.w, p.h, p.d);
        dummy.updateMatrix();
        nbInst.setMatrixAt(i, dummy.matrix);
      });
      nbInst.instanceMatrix.needsUpdate = true;
      group.add(nbInst);
    });

    if (hipSpots.length > 0) {
      const rInst = new THREE.InstancedMesh(hipRoofGeo, nbRoofTileMat, hipSpots.length);
      hipSpots.forEach((p, i) => {
        const rh = 3.2 + (p.w * 0.16);
        dummy.position.set(p.x, p.h + 1.15 + rh * 0.5, p.z);
        dummy.rotation.set(0, p.r, 0);
        dummy.scale.set(p.w + 1.6, rh, p.d + 1.6);
        dummy.updateMatrix();
        rInst.setMatrixAt(i, dummy.matrix);
      });
      rInst.instanceMatrix.needsUpdate = true;
      group.add(rInst);
    }
    if (slateSpots.length > 0) {
      const pInst = new THREE.InstancedMesh(nbGeo, nbSlateRoofMat, slateSpots.length);
      slateSpots.forEach((p, i) => {
        dummy.position.set(p.x - p.w * 0.12, p.h + 2.4, p.z + p.d * 0.1);
        dummy.rotation.set(0, p.r, 0);
        dummy.scale.set(p.w * 0.52, 2.8, p.d * 0.52);
        dummy.updateMatrix();
        pInst.setMatrixAt(i, dummy.matrix);
      });
      pInst.instanceMatrix.needsUpdate = true;
      group.add(pInst);
    }
  }

  // Graceful glowing floating lantern boats seated cleanly AT the water surface!
  const boatGeo = new THREE.BoxGeometry(2.6, 1.0, 6.2);
  const boatMat = new THREE.MeshStandardMaterial({ color: '#5c3424', roughness: 0.78 });
  const lBoatPositions: Array<[number, number, number]> = [
    [-78, -350, 0.4], [76, -345, -0.5], [-135, -395, 0.8], [138, -388, -0.7],
    [-162, -525, 0.2], [164, -518, -0.3], [-92, -585, 0.6], [96, -578, -0.6],
    [-188, -445, 0.1], [192, -438, -0.2],
  ];
  for (const [bx, bz, ry] of lBoatPositions) {
    const bg = new THREE.Group();
    bg.position.set(bx, WATER_SURFACE_Y + 0.08, bz);
    bg.rotation.y = ry;
    const h = new THREE.Mesh(boatGeo, boatMat);
    const lnt = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), amberGlowMat);
    lnt.position.set(0, 1.75, 0.5);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.8, 5), darkBronzeMat);
    pole.position.set(0, 1.1, 0.5);
    bg.add(h, pole, lnt);
    group.add(bg);
  }

  // 3. Organic continuous coastal mountain ridge ribbon (NO sharp ConeGeometry circus tents!)
  const mtnColor = mood === 'twilight' ? '#2c2f59' : mood === 'golden' ? '#94788c' : '#7b9cb8';
  const mtnGeo = new THREE.CylinderGeometry(780, 920, 260, 48, 8, true, Math.PI * 0.12, Math.PI * 0.76);
  const mPos = mtnGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < mPos.count; i++) {
    const x = mPos.getX(i);
    const y = mPos.getY(i);
    const z = mPos.getZ(i);
    if (y > -120) {
      const ang = Math.atan2(z, x);
      const ridge =
        Math.sin(ang * 9.0) * 58 +
        Math.cos(ang * 17.0 + 1.2) * 32 +
        Math.sin(ang * 29.0) * 18;
      const topMask = THREE.MathUtils.clamp((y + 120) / 240, 0, 1);
      mPos.setY(i, y + ridge * topMask);
    }
  }
  mtnGeo.computeVertexNormals();
  const mtnMesh = new THREE.Mesh(
    mtnGeo,
    new THREE.MeshBasicMaterial({ color: mtnColor, side: THREE.BackSide, fog: true })
  );
  mtnMesh.position.set(0, 72, -310);
  mtnMesh.rotation.y = Math.PI;
  group.add(mtnMesh);

  // Scatter 168 multi-toned coastal trees (trunks + deep emerald, sunlit olive & gulmohar blossom crowns!)
  // Grounded EXACTLY onto the rolling coastal hills using sampleTerrainY(tx, tz)!
  const hillTrunkGeo = new THREE.CylinderGeometry(0.45, 0.78, 6.4, 6);
  const hillTrunkMat = new THREE.MeshStandardMaterial({ color: '#543824', roughness: 0.92 });
  const hillLeafDeep = new THREE.MeshStandardMaterial({ color: mood === 'twilight' ? '#1c3e32' : '#26613a', roughness: 0.84 });
  const hillLeafSun = new THREE.MeshStandardMaterial({ color: mood === 'twilight' ? '#295747' : '#4a8f49', roughness: 0.80 });
  const hillLeafBlossom = new THREE.MeshStandardMaterial({ color: mood === 'twilight' ? '#7a4558' : '#e0755a', roughness: 0.80 });
  const treeCanopyGeo = new THREE.IcosahedronGeometry(4.4, 1);

  const hillTreeSpots: Array<{ x: number; y: number; z: number; sc: number; kind: number; r: number }> = [];
  for (let i = 0; i < 240; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * (195 + rng() * 300);
    const tz = -180 - rng() * 620;
    const ty = sampleTerrainY(tx, tz);
    if (ty < 2.2) continue; // Only grow on actual dry hills above shoreline!
    if (distToRoad(tx, tz) < 16) continue;
    hillTreeSpots.push({ x: tx, y: ty, z: tz, sc: 0.85 + rng() * 0.95, kind: i % 5 === 0 ? 2 : i % 2, r: rng() * Math.PI * 2 });
    if (hillTreeSpots.length >= 168) break;
  }

  if (hillTreeSpots.length > 0) {
    const trunkInst = new THREE.InstancedMesh(hillTrunkGeo, hillTrunkMat, hillTreeSpots.length);
    const crownDeep = hillTreeSpots.filter((t) => t.kind === 0);
    const crownSun = hillTreeSpots.filter((t) => t.kind === 1);
    const crownBlossom = hillTreeSpots.filter((t) => t.kind === 2);

    hillTreeSpots.forEach((t, i) => {
      dummy.position.set(t.x, t.y + 2.4 * t.sc, t.z);
      dummy.rotation.set(0, t.r, 0);
      dummy.scale.set(t.sc, t.sc, t.sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    group.add(trunkInst);

    const emitCrowns = (list: typeof hillTreeSpots, mat: THREE.Material) => {
      if (list.length === 0) return;
      const inst = new THREE.InstancedMesh(treeCanopyGeo, mat, list.length * 2);
      list.forEach((t, i) => {
        dummy.position.set(t.x, t.y + 6.4 * t.sc, t.z);
        dummy.rotation.set(0.2, t.r, 0.1);
        dummy.scale.set(t.sc * 1.15, t.sc * 0.78, t.sc * 1.1);
        dummy.updateMatrix();
        inst.setMatrixAt(i * 2, dummy.matrix);

        dummy.position.set(t.x + 1.8 * t.sc, t.y + 8.0 * t.sc, t.z - 1.2 * t.sc);
        dummy.rotation.set(-0.15, t.r + 1.1, 0.2);
        dummy.scale.set(t.sc * 0.78, t.sc * 0.62, t.sc * 0.76);
        dummy.updateMatrix();
        inst.setMatrixAt(i * 2 + 1, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    };
    emitCrowns(crownDeep, hillLeafDeep);
    emitCrowns(crownSun, hillLeafSun);
    emitCrowns(crownBlossom, hillLeafBlossom);
  }

  // 4. Live moving traffic light streams + 36 soaring birds
  const carCount = 84;
  const carGeo = new THREE.BoxGeometry(0.95, 0.48, 2.3);
  const headMat = new THREE.MeshBasicMaterial({ color: '#fff8de' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#ff4238' });
  const bridgeCars = 24;
  const headInst = new THREE.InstancedMesh(carGeo, headMat, carCount / 2);
  const tailInst = new THREE.InstancedMesh(carGeo, tailMat, carCount / 2);
  group.add(headInst, tailInst);

  const cars = Array.from({ length: carCount }, (_, i) => ({
    lane: i < bridgeCars ? 0 : 1,
    dir: i % 2 === 0 ? 1 : -1,
    offset: rng(),
    speed: i < bridgeCars ? 0.11 + rng() * 0.05 : 0.032 + rng() * 0.018,
    isHead: i % 2 === 0,
    slot: Math.floor(i / 2),
  }));

  const birdGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-1.1, 0.18, 0),
    new THREE.Vector3(0, 0, 0.45),
    new THREE.Vector3(0, 0, -0.35),
    new THREE.Vector3(1.1, 0.18, 0),
    new THREE.Vector3(0, 0, -0.35),
    new THREE.Vector3(0, 0, 0.45),
  ]);
  birdGeo.computeVertexNormals();
  const birdMat = new THREE.MeshBasicMaterial({ color: '#3b3740', side: THREE.DoubleSide });
  const birdCount = 36;
  const birdInst = new THREE.InstancedMesh(birdGeo, birdMat, birdCount);
  const birds = Array.from({ length: birdCount }, (_, i) => ({
    cx: (i % 3 === 0 ? -46 : i % 3 === 1 ? 46 : 0) + (rng() - 0.5) * 45,
    cz: -215 - rng() * 340,
    cy: 46 + rng() * 42,
    r: 18 + rng() * 36,
    spd: 0.25 + rng() * 0.22,
    ph: rng() * Math.PI * 2,
  }));
  group.add(birdInst);

  const tmpPt = new THREE.Vector3();
  const tmpAhead = new THREE.Vector3();
  const dummyCar = new THREE.Object3D();
  const dummyBird = new THREE.Object3D();

  animatedUpdaters.push((time) => {
    for (const c of cars) {
      const u = (((c.offset + time * c.speed * c.dir) % 1) + 1) % 1;
      if (c.lane === 0) {
        const bx = -44 + u * 88;
        const bz = -215 + (c.dir > 0 ? 2.2 : -2.2);
        dummyCar.position.set(bx, 12.6, bz);
        dummyCar.rotation.set(0, c.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0);
      } else {
        bayCurve.getPointAt(u, tmpPt);
        bayCurve.getPointAt((u + 0.01 * c.dir + 1) % 1, tmpAhead);
        dummyCar.position.set(tmpPt.x, 4.45, tmpPt.z + (c.dir > 0 ? 1.5 : -1.5));
        dummyCar.lookAt(tmpAhead.x, 4.45, tmpAhead.z + (c.dir > 0 ? 1.5 : -1.5));
      }
      dummyCar.scale.setScalar(c.lane === 0 ? 0.9 : 1.15);
      dummyCar.updateMatrix();
      if (c.isHead) headInst.setMatrixAt(c.slot, dummyCar.matrix);
      else tailInst.setMatrixAt(c.slot, dummyCar.matrix);
    }
    headInst.instanceMatrix.needsUpdate = true;
    tailInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < birdCount; i++) {
      const b = birds[i];
      const a = time * b.spd + b.ph;
      dummyBird.position.set(b.cx + Math.cos(a) * b.r, b.cy + Math.sin(time * 1.4 + b.ph) * 2.2, b.cz + Math.sin(a) * b.r);
      dummyBird.rotation.set(0, -a, Math.sin(time * 2 + b.ph) * 0.14);
      dummyBird.scale.set(1.0, 0.72 + Math.sin(time * 6.5 + b.ph * 3) * 0.35, 1.0);
      dummyBird.updateMatrix();
      birdInst.setMatrixAt(i, dummyBird.matrix);
    }
    birdInst.instanceMatrix.needsUpdate = true;

    // Drifting blossom petals riding the harbor breeze!
    for (let i = 0; i < pCount; i++) {
      const wp = windPetals[i];
      const px = ((wp.x + time * wp.spd * 0.55 + 160) % 320) - 160;
      const py = wp.y + Math.sin(time * 1.8 + wp.ph) * 2.6;
      const pz = wp.z + Math.cos(time * 0.9 + wp.ph) * 3.5;
      dummyBird.position.set(px, py, pz);
      dummyBird.rotation.set(time * 1.6 + wp.ph, time * 1.2 + wp.ph, Math.sin(time * 2.4 + wp.ph));
      dummyBird.scale.setScalar(1.0);
      dummyBird.updateMatrix();
      petalInst.setMatrixAt(i, dummyBird.matrix);
    }
    petalInst.instanceMatrix.needsUpdate = true;

    // Living dynamic Ghost-of-Tsushima breeze wisps racing smoothly across the open sky!
    for (let i = 0; i < wispCount; i++) {
      const ww = breezeWisps[i];
      const prog = ((time * ww.spd + ww.ph * 20) % 340);
      const wx = -170 + prog;
      const wy = ww.y + Math.sin(time * 1.1 + ww.ph) * 2.4;
      const edgeFade = Math.sin((prog / 340) * Math.PI);
      dummyBird.position.set(wx, wy, ww.z);
      dummyBird.rotation.set(0, 0, Math.sin(time * 0.9 + ww.ph) * 0.08);
      dummyBird.scale.set(ww.len * Math.max(0.01, edgeFade), Math.max(0.01, edgeFade), 1.0);
      dummyBird.updateMatrix();
      wispInst.setMatrixAt(i, dummyBird.matrix);
    }
    wispInst.instanceMatrix.needsUpdate = true;

    // Soft pulsing shoreline foam collars breathing around every monument island!
    for (const f of shoreFoamRings) {
      const ph = f.userData.ph as number;
      const pulse = 1.0 + Math.sin(time * 1.7 + ph) * 0.032;
      f.scale.set((f.userData.baseScaleX as number) * pulse, (f.userData.baseScaleY as number) * pulse, 1);
    }
  });
}
