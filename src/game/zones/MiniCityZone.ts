import * as THREE from 'three';
import { ZoneBuildContext } from './BedroomZone';
import { createSoftMistMaterial, createSunShaftMaterial } from '../Shaders';
import { WATER_SURFACE_Y, WaterSystem } from '../WaterSystem';
import { buildIndianLandmarks } from './IndianLandmarks';
import { buildSprawlingMetropolis } from './SprawlingMetropolis';
import { LightingMood } from '../types';

export interface CityBuildContext extends ZoneBuildContext {
  mood: LightingMood;
  buildingEmissiveMats: THREE.MeshStandardMaterial[];
  waterMaterials: THREE.ShaderMaterial[];
  waterSystem: WaterSystem;
}

function addBoxCollider(
  colliders: ZoneBuildContext['colliders'],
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

/**
 * Zone 3: Miniature Skyline Diorama ("Tabletop Metropolis")
 * X ∈ [-120, +120], Y ∈ [0, 95], Z ∈ [-390, -156]
 * Features animated GLSL harbor water, iconic golden suspension bridge,
 * handcrafted skyscraper districts with lit facades, rooftop AC thermals,
 * animated elevated monorail train, miniature central park, and grand finale arch!
 */
export function buildMiniCityZone(ctx: CityBuildContext): void {
    const {
    scene,
    textures,
    assets,
    colliders,
    thermals,
    shaderMaterials,
    animatedUpdaters,
    mood,
    buildingEmissiveMats,
    waterSystem,
  } = ctx;

  const group = new THREE.Group();
  group.name = 'MiniCityZone';

  // 1. Sunlit wooden terrace apron bridging Office -> City Harbor
  const apronMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks('#9e6b3b', '#6b421f', 8, 2),
    roughness: 0.6,
  });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(118, 1.4, 24), apronMat);
  apron.position.set(0, -0.7, -168);
  apron.receiveShadow = true;
  group.add(apron);

  // Decorative wooden railing posts at terrace edges (center wide open)
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(30, 2.2, 0.8),
      new THREE.MeshStandardMaterial({ color: '#404854', roughness: 0.45, metalness: 0.6 })
    );
    rail.position.set(side * 42, 1.1, -179.5);
    group.add(rail);
  }

  // 2. Real-time Jade Harbor Water System: planar reflections, sculpted sandy seabed,
  // dual-layer Voronoi caustics, gliding fish/manta rays, Gerstner swells & Kelvin boat V-wakes!
  group.add(waterSystem.group);

  // 3. Elevated Diorama City Islands / Plinths with stone seawalls, curbs, crosswalk roads & promenade lamps
  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#b8aea0',
    bumpMap: textures.concreteBump(6, 6),
    bumpScale: 0.08,
    roughness: 0.84,
  });
  const seawallTex = textures.ashlarSeawall(6, 1);
  const seawallMat = new THREE.MeshStandardMaterial({
    map: seawallTex.map,
    bumpMap: seawallTex.bumpMap,
    bumpScale: 0.18,
    roughness: 0.88,
  });
  const pierAshlarTex = textures.ashlarSeawall(2, 1);
  const pierAshlarMat = new THREE.MeshStandardMaterial({
    map: pierAshlarTex.map,
    bumpMap: pierAshlarTex.bumpMap,
    bumpScale: 0.18,
    roughness: 0.86,
  });
  const woodDeckMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks('#8a5d38', '#59371e', 3, 2),
    roughness: 0.74,
  });
  const leafCardTex = textures.leafClusterMap();
  const canopyLeafMat = new THREE.MeshStandardMaterial({
    map: leafCardTex,
    color: '#4ea358',
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  const blossomLeafMat = new THREE.MeshStandardMaterial({
    map: leafCardTex,
    color: '#f2957a',
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.76,
  });
  const swayTrees: Array<{ g: THREE.Group; ph: number; amp: number }> = [];
  const curbMat = new THREE.MeshStandardMaterial({ color: '#d8cfc2', roughness: 0.78 });
  const roadMatH = new THREE.MeshStandardMaterial({ map: textures.cityRoad(true), roughness: 0.84 });
  const roadMatV = new THREE.MeshStandardMaterial({ map: textures.cityRoad(false), roughness: 0.84 });
  const roadMat = new THREE.MeshStandardMaterial({ color: '#333942', roughness: 0.88 });
  const parkGrassMat = new THREE.MeshStandardMaterial({ color: '#3d7d44', roughness: 0.85 });
  const lampPostMat = new THREE.MeshStandardMaterial({ color: '#27303b', roughness: 0.42, metalness: 0.65 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#fff1c2',
    emissive: '#ffbf5e',
    emissiveIntensity: mood === 'twilight' ? 2.4 : mood === 'golden' ? 1.8 : 1.0,
    roughness: 0.2,
  });

  // 3. Elevated Diorama City Islands / Plinths with stone seawalls, curbs, crosswalk roads & promenade lamps
  const islands: Array<[number, number, number, number]> = [
    // [cx, cz, width, depth]
    [-68, -214, 68, 58], // West Harbor District (shifted outward for epic wide harbor vista!)
    [68, -214, 68, 58],  // East Harbor District
    [-62, -286, 72, 68], // West Park & Mid-rise District
    [62, -286, 72, 68],  // East Downtown Skyline
    [0, -334, 64, 48],   // Grand Observatory Finale Island
  ];

  for (const [ix, iz, iw, id] of islands) {
    // Stepped stone harbor seawall base sitting right into the animated canal water
    const seawall = new THREE.Mesh(new THREE.BoxGeometry(iw + 2.2, 1.9, id + 2.2), seawallMat);
    seawall.position.set(ix, 0.25, iz);
    seawall.receiveShadow = true;
    group.add(seawall);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(iw, 2.2, id), concreteMat);
    plinth.position.set(ix, 1.3, iz);
    plinth.receiveShadow = true;
    group.add(plinth);
    addBoxCollider(colliders, ix, 1.1, iz, iw, 2.6, id, 'City Avenue');

    // Chamfered cream stone promenade coping ledge around each island
    const curbN = new THREE.Mesh(new THREE.BoxGeometry(iw + 0.8, 0.42, 1.1), curbMat);
    curbN.position.set(ix, 2.45, iz - id * 0.5);
    const curbS = curbN.clone();
    curbS.position.z = iz + id * 0.5;
    const curbW = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, id + 0.8), curbMat);
    curbW.position.set(ix - iw * 0.5, 2.45, iz);
    const curbE = curbW.clone();
    curbE.position.x = ix + iw * 0.5;
    group.add(curbN, curbS, curbW, curbE);

    // Clean waterfront quay road hugging the open canal edge ONLY (ZERO roads cutting into buildings!)
    const quaySide = ix < 0 ? 1 : ix > 0 ? -1 : 0;
    if (quaySide !== 0) {
      const quayRoad = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.14, id - 3), roadMatV);
      quayRoad.position.set(ix + quaySide * (iw * 0.5 - 5.6), 2.48, iz);
      group.add(quayRoad);

      // Clean cross-link straight onto the Suspension Bridge deck ONLY on harbor islands!
      if (Math.abs(iz + 214) < 5) {
        const linkRoad = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.14, 8.2), roadMatH);
        linkRoad.position.set(ix + quaySide * (iw * 0.5 - 5.6), 2.46, -215);
        group.add(linkRoad);
      }

      // Warm glowing boulevard lampposts lining the clean waterfront promenade
      for (const lz of [-id * 0.34, 0, id * 0.34]) {
        const lx = ix + quaySide * (iw * 0.5 - 1.8);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 5.4, 6), lampPostMat);
        pole.position.set(lx, 5.1, iz + lz);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), lampGlowMat);
        globe.position.set(lx, 7.9, iz + lz);
        group.add(pole, globe);
      }
    } else {
      // Finale Observatory perimeter ring road clear of the Arch
      const frontRoad = new THREE.Mesh(new THREE.BoxGeometry(iw - 6, 0.14, 7.2), roadMatH);
      frontRoad.position.set(ix, 2.48, iz + id * 0.5 - 5.4);
      group.add(frontRoad);
    }

    // Iron mooring bollards on canal-facing edges
    const bollardSide = ix < 0 ? 1 : ix > 0 ? -1 : 0;
    if (bollardSide !== 0) {
      for (let bz = -id * 0.34; bz <= id * 0.34; bz += id * 0.22) {
        const bx = ix + bollardSide * (iw * 0.5 - 0.6);
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.9, 6), lampPostMat);
        bol.position.set(bx, 2.95, iz + bz);
        group.add(bol);
      }

      // Cozy wooden harbor jetty extending slightly over the crystal-clear jade water + café umbrella!
      if (Math.abs(iz + 214) < 5) {
        const jettyZ = iz + 16;
        const jx = ix + bollardSide * (iw * 0.5 + 3.8);
        const jDeck = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.42, 5.4), woodDeckMat);
        jDeck.position.set(jx, 0.62, jettyZ);
        jDeck.castShadow = true;
        jDeck.receiveShadow = true;
        group.add(jDeck);
        for (const pz of [-2.1, 2.1]) {
          for (const px of [-2.8, 2.8]) {
            const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.8, 6), woodDeckMat);
            pile.position.set(jx + px, -0.5, jettyZ + pz);
            group.add(pile);
          }
        }
        // Waterfront café striped umbrella & glowing lantern post on promenade edge
        const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.2, 6), lampPostMat);
        umbPole.position.set(ix + bollardSide * (iw * 0.5 - 2.4), 4.0, jettyZ - 8.5);
        const umbTop = new THREE.Mesh(
          new THREE.ConeGeometry(2.6, 1.05, 8),
          new THREE.MeshStandardMaterial({ color: bollardSide > 0 ? '#c94c38' : '#26848a', roughness: 0.72 })
        );
        umbTop.position.set(ix + bollardSide * (iw * 0.5 - 2.4), 5.65, jettyZ - 8.5);
        umbTop.castShadow = true;
        group.add(umbPole, umbTop);
      }

      // Lush waterfront stone planter boxes with feathery botanical foliage along the quay!
      for (const pz of [-id * 0.24, id * 0.24]) {
        const px = ix + bollardSide * (iw * 0.5 - 2.1);
        const box = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 4.2), curbMat);
        box.position.set(px, 2.9, iz + pz);
        const bush = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), canopyLeafMat);
        bush.position.set(px, 3.85, iz + pz);
        bush.rotation.y = Math.PI * 0.25;
        const bush2 = bush.clone();
        bush2.rotation.y = -Math.PI * 0.25;
        group.add(box, bush, bush2);
      }
    }
  }

  // 4. Iconic Art Deco Steel-Truss Suspension Bridge spanning the canal at Z = -215!
  // Fly OVER the cables or thread UNDER the roadway deck!
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 0, -215);
  const steelTex = textures.rivetedSteel('#a62c20', 2, 3);
  const bridgeRedMat = new THREE.MeshStandardMaterial({
    map: steelTex.map,
    bumpMap: steelTex.bumpMap,
    bumpScale: 0.14,
    roughness: 0.38,
    metalness: 0.52,
  });
  const caissonMat = pierAshlarMat;

  // Bridge deck at Y = 11.5 (wider monumental harbor crossing!)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(82, 1.45, 9.8), roadMat);
  deck.position.set(0, 11.5, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);
  addBoxCollider(colliders, 0, 11.5, -215, 82, 1.8, 9.8, 'Suspension Bridge Deck');

  // Sculpted Stepped Art Deco Twin Suspension Towers at X = -27 and X = +27
  for (const tx of [-27, 27]) {
    // Tapered concrete wave-breaker caisson pier seated cleanly into feathered water foam (shader-driven!)
    const caisson = new THREE.Mesh(new THREE.BoxGeometry(5.8, 4.2, 13.6), caissonMat);
    caisson.position.set(tx, 1.5, 0);
    caisson.receiveShadow = true;
    bridgeGroup.add(caisson);

    for (const tz of [-4.5, 4.5]) {
      // Lower stout leg + stepped mid tier + tapered upper Art Deco spire leg
      const legLow = new THREE.Mesh(new THREE.BoxGeometry(2.5, 18, 2.5), bridgeRedMat);
      legLow.position.set(tx, 11.5, tz);
      legLow.castShadow = true;
      const legMid = new THREE.Mesh(new THREE.BoxGeometry(2.0, 12, 2.0), bridgeRedMat);
      legMid.position.set(tx, 25.5, tz);
      legMid.castShadow = true;
      const legTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 8.5, 1.55), bridgeRedMat);
      legTop.position.set(tx, 34.8, tz);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.4, 4), bridgeRedMat);
      cap.rotation.y = Math.PI * 0.25;
      cap.position.set(tx, 40.0, tz);
      bridgeGroup.add(legLow, legMid, legTop, cap);
    }
    // Horizontal cross-portals + diagonal steel X-bracing struts
    for (const py of [19.5, 28.0, 36.2]) {
      const portal = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 11.0), bridgeRedMat);
      portal.position.set(tx, py, 0);
      bridgeGroup.add(portal);
    }
    for (const [ya, yb] of [[12.5, 19.5], [20.5, 28.0], [29.0, 36.2]] as const) {
      const midY = (ya + yb) * 0.5;
      const diagLen = Math.hypot(8.6, yb - ya);
      const ang = Math.atan2(yb - ya, 8.6);
      for (const s of [-1, 1]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, diagLen), bridgeRedMat);
        strut.position.set(tx, midY, 0);
        strut.rotation.x = s * ang;
        bridgeGroup.add(strut);
      }
    }

    addBoxCollider(colliders, tx, 19.5, -215, 2.8, 38, 11.2, 'Bridge Tower');
  }

  // Sweeping catenary suspension cables + vertical steel hanger cables + warm roadway string lights
  const hangerMat = new THREE.MeshStandardMaterial({ color: '#8b291d', roughness: 0.48, metalness: 0.38 });
  const deckLightMat = new THREE.MeshBasicMaterial({ color: '#ffdf9a' });
  for (const tz of [-4.2, 4.2]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-48, 12.6, tz),
      new THREE.Vector3(-27, 38.2, tz),
      new THREE.Vector3(0, 18.2, tz),
      new THREE.Vector3(27, 38.2, tz),
      new THREE.Vector3(48, 12.6, tz),
    ]);
    const cableGeo = new THREE.TubeGeometry(curve, 44, 0.36, 8, false);
    const cable = new THREE.Mesh(cableGeo, bridgeRedMat);
    bridgeGroup.add(cable);

    // Vertical suspender cables dropping straight down to deck
    for (let s = 1; s < 26; s++) {
      const pt = curve.getPointAt(s / 26);
      if (Math.abs(Math.abs(pt.x) - 27) < 1.8) continue;
      const dropH = Math.max(0.5, pt.y - 11.8);
      const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, dropH, 5), hangerMat);
      hanger.position.set(pt.x, 11.8 + dropH * 0.5, tz);
      bridgeGroup.add(hanger);

      // Tiny warm amber jewel lamp tracing the catenary arc
      if (s % 2 === 0) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), deckLightMat);
        bulb.position.set(pt.x, pt.y + 0.38, tz);
        bridgeGroup.add(bulb);
      }
    }
  }
  // Stone harbor abutments anchoring both bridge ends
  for (const ax of [-44, 44]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(8.5, 13.5, 12.2), seawallMat);
    abut.position.set(ax, 5.4, 0);
    abut.castShadow = true;
    abut.receiveShadow = true;
    bridgeGroup.add(abut);
    addBoxCollider(colliders, ax, 5.4, -215, 8.5, 13.5, 12.2, 'Bridge Abutment');
  }
  // Warm side guard rails on bridge deck
  for (const tz of [-4.7, 4.7]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(82, 0.75, 0.35), bridgeRedMat);
    rail.position.set(0, 12.6, tz);
    bridgeGroup.add(rail);
  }
  group.add(bridgeGroup);

  // 5. Handcrafted Architectural Skyscrapers with Lit Facades & Rooftop AC Thermals
  interface TowerSpec {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    wall: string;
    roof: string;
    spire?: boolean;
    thermal?: boolean;
    seed: number;
  }

  // 5b. Sculpted Headless Blender Landmark Towers (Art Deco Hero Spires & City Hall Clock Towers!)
  const decoTowerSpots: Array<[number, number, number]> = [
    [66, -268, 1.05],
    [-66, -202, 0.82],
    [-76, -272, 0.94],
  ];
  for (const [dx, dz, sc] of decoTowerSpots) {
    const deco = assets.clone('art_deco_tower');
    if (deco) {
      deco.position.set(dx, 2.4, dz);
      deco.scale.setScalar(sc);
      group.add(deco);
      addBoxCollider(colliders, dx, 2.4 + 28 * sc, dz, 18.5 * sc, 56 * sc, 18.5 * sc, 'Art Deco Skyscraper');
    }
  }

  const clockTowerSpots: Array<[number, number, number]> = [
    [42, -198, 0.92],
    [-44, -306, 0.85],
  ];
  for (const [cx, cz, sc] of clockTowerSpots) {
    const ct = assets.clone('clock_tower');
    if (ct) {
      ct.position.set(cx, 2.4, cz);
      ct.scale.setScalar(sc);
      group.add(ct);
      addBoxCollider(colliders, cx, 2.4 + 24 * sc, cz, 12.5 * sc, 48 * sc, 12.5 * sc, 'Clock Tower');
    }
  }

  // Remaining surrounding skyline blocks — rich painted Art-Deco plum/bronze/terracotta/teal palette!
  const towers: TowerSpec[] = [
    // West Harbor District
    { x: -64, z: -202, w: 16, h: 42, d: 16, wall: '#80575e', roof: '#2d233a', thermal: true, seed: 1 },
    { x: -58, z: -234, w: 17, h: 36, d: 17, wall: '#4d6f7d', roof: '#243547', seed: 3 },
    { x: -80, z: -232, w: 18, h: 62, d: 18, wall: '#9a7158', roof: '#2e2438', seed: 4 },

    // East Harbor District
    { x: 74, z: -204, w: 19, h: 76, d: 19, wall: '#56647a', roof: '#222138', thermal: true, seed: 6 },
    { x: 58, z: -234, w: 17, h: 42, d: 15, wall: '#9c5646', roof: '#4d2428', seed: 7 },
    { x: 82, z: -234, w: 18, h: 66, d: 18, wall: '#78625d', roof: '#2d2236', seed: 8 },

    // West Midtown
    { x: -78, z: -306, w: 18, h: 62, d: 18, wall: '#4d7380', roof: '#213042', thermal: true, seed: 10 },

    // East Downtown Skyline
    { x: 48, z: -272, w: 18, h: 64, d: 18, wall: '#6e5c70', roof: '#24223b', thermal: true, seed: 12 },
    { x: 50, z: -306, w: 18, h: 56, d: 18, wall: '#9c7862', roof: '#332436', seed: 14 },
    { x: 78, z: -304, w: 19, h: 78, d: 19, wall: '#4d5d73', roof: '#1d1e36', seed: 15 },
  ];

  const beaconMeshes: THREE.Mesh[] = [];
  const shadowDecalMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow(),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  for (const t of towers) {
    const facade = textures.buildingFacade(
      t.wall,
      '#ffd98a',
      Math.max(4, Math.round(t.w / 3)),
      Math.max(6, Math.round(t.h / 4)),
      t.seed
    );
    const mat = new THREE.MeshStandardMaterial({
      map: facade.map,
      emissiveMap: facade.emissiveMap,
      emissive: new THREE.Color('#ffcf75'),
      emissiveIntensity: mood === 'twilight' ? 1.65 : mood === 'golden' ? 0.95 : 0.45,
      roughnessMap: facade.roughnessMap,
      roughness: 1.0,
      normalMap: facade.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      metalness: 0.55,
    });
    buildingEmissiveMats.push(mat);

    const roofMat = new THREE.MeshStandardMaterial({
      map: textures.roofTileMap(t.roof, 2, 2),
      roughness: 0.76,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: t.roof, roughness: 0.64, metalness: 0.18 });
    const lobbyGlowMat = new THREE.MeshStandardMaterial({
      color: '#cfa376',
      emissive: '#e09b52',
      emissiveIntensity: mood === 'twilight' ? 0.72 : mood === 'golden' ? 0.52 : 0.28,
      roughness: 0.42,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), [
      mat,
      mat,
      roofMat,
      roofMat,
      mat,
      mat,
    ]);
    body.position.set(t.x, 2.4 + t.h * 0.5, t.z);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    addBoxCollider(colliders, t.x, 2.4 + t.h * 0.5, t.z, t.w, t.h, t.d, 'Skyscraper');

    // Vertical corner architectural pilasters + mid-tower horizontal belt cornices (kills flat box feel!)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(1.15, t.h + 1.2, 1.15), trimMat);
        pil.position.set(t.x + sx * (t.w * 0.5 + 0.05), 2.4 + t.h * 0.5, t.z + sz * (t.d * 0.5 + 0.05));
        group.add(pil);
      }
    }
    const beltCount = t.h > 44 ? 2 : 1;
    for (let bi = 1; bi <= beltCount; bi++) {
      const by = 2.4 + (t.h * bi) / (beltCount + 1);
      const belt = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.9, 0.72, t.d + 0.9), trimMat);
      belt.position.set(t.x, by, t.z);
      group.add(belt);
    }

    // Grounded soft contact-AO decal hugging skyscraper podium base
    const baseAO = new THREE.Mesh(
      new THREE.PlaneGeometry(t.w * 1.65, t.d * 1.65),
      shadowDecalMat
    );
    baseAO.rotation.x = -Math.PI * 0.5;
    baseAO.position.set(t.x, 2.47, t.z);
    group.add(baseAO);

    const topY = 2.4 + t.h;

    // Ground-floor stone lobby podium, warm glowing café storefront band & wrap-around awning!
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(t.w + 1.2, 3.2, t.d + 1.2),
      new THREE.MeshStandardMaterial({ color: '#3b424c', roughness: 0.65, metalness: 0.18 })
    );
    podium.position.set(t.x, 2.4 + 1.6, t.z);
    podium.receiveShadow = true;
    const storefront = new THREE.Mesh(
      new THREE.BoxGeometry(t.w + 1.32, 1.9, t.d + 1.32),
      lobbyGlowMat
    );
    storefront.position.set(t.x, 2.4 + 1.35, t.z);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(t.w + 2.4, 0.48, t.d + 2.4),
      new THREE.MeshStandardMaterial({ color: t.seed % 2 === 0 ? '#a84434' : '#286e75', roughness: 0.66 })
    );
    awning.position.set(t.x, 2.4 + 3.25, t.z);
    group.add(podium, storefront, awning);

    // Wrap-around roof parapet cornice & stepped penthouse setback on EVERY tower
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(t.w + 1.1, 0.9, t.d + 1.1),
      trimMat
    );
    cornice.position.set(t.x, topY + 0.3, t.z);
    cornice.castShadow = true;
    group.add(cornice);

    // Aerial rooftop solar panel bank + lush rooftop garden planter on mid/tall towers!
    if (t.w >= 12) {
      const solar = new THREE.Mesh(
        new THREE.BoxGeometry(t.w * 0.34, 0.25, t.d * 0.26),
        new THREE.MeshStandardMaterial({ color: '#1b3554', roughness: 0.22, metalness: 0.68 })
      );
      solar.position.set(t.x - t.w * 0.22, topY + 0.92, t.z + t.d * 0.22);
      solar.rotation.x = 0.24;
      group.add(solar);
    }

    // Stepped crown / Art Deco spire or architectural penthouse + rooftop details
    if (t.spire) {
      const crown = new THREE.Mesh(new THREE.BoxGeometry(t.w * 0.62, 5.5, t.d * 0.62), roofMat);
      crown.position.set(t.x, topY + 2.75, t.z);
      crown.castShadow = true;
      const needle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.75, 11, 8),
        new THREE.MeshStandardMaterial({ color: '#e6be75', metalness: 0.7, roughness: 0.3 })
      );
      needle.position.set(t.x, topY + 10.5, t.z);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#ff6b57' })
      );
      beacon.position.set(t.x, topY + 16.2, t.z);
      beaconMeshes.push(beacon);
      group.add(crown, needle, beacon);
    } else if (t.seed % 2 === 0) {
      // Stepped penthouse volume + warm skylight + aviation beacon
      const ph = new THREE.Mesh(
        new THREE.BoxGeometry(t.w * 0.56, 3.2, t.d * 0.56),
        new THREE.MeshStandardMaterial({ color: t.wall, roughness: 0.72 })
      );
      ph.position.set(t.x - t.w * 0.08, topY + 2.1, t.z - t.d * 0.08);
      ph.castShadow = true;
      const phRoof = new THREE.Mesh(
        new THREE.BoxGeometry(t.w * 0.62, 0.5, t.d * 0.62),
        roofMat
      );
      phRoof.position.set(t.x - t.w * 0.08, topY + 3.85, t.z - t.d * 0.08);
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.24, 6.2, 6),
        new THREE.MeshStandardMaterial({ color: '#9aa4ad', metalness: 0.6, roughness: 0.35 })
      );
      mast.position.set(t.x + t.w * 0.26, topY + 3.6, t.z + t.d * 0.26);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ff6b57' })
      );
      beacon.position.set(t.x + t.w * 0.26, topY + 6.9, t.z + t.d * 0.26);
      beaconMeshes.push(beacon);
      group.add(ph, phRoof, mast, beacon);
    } else {
      // Cedar water tower on side of roof for charming Tokyo/NYC rooftop diorama detail
      const wtLegs = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.35, 1.8, 6),
        new THREE.MeshStandardMaterial({ color: '#454a50', roughness: 0.6 })
      );
      wtLegs.position.set(t.x + t.w * 0.24, topY + 1.5, t.z - t.d * 0.24);
      const wtTank = new THREE.Mesh(
        new THREE.CylinderGeometry(1.35, 1.35, 2.2, 10),
        new THREE.MeshStandardMaterial({ color: '#8a5d3b', roughness: 0.78 })
      );
      wtTank.position.set(t.x + t.w * 0.24, topY + 3.4, t.z - t.d * 0.24);
      const wtCap = new THREE.Mesh(
        new THREE.ConeGeometry(1.55, 1.1, 10),
        roofMat
      );
      wtCap.position.set(t.x + t.w * 0.24, topY + 5.05, t.z - t.d * 0.24);
      group.add(wtLegs, wtTank, wtCap);
    }

    // Rooftop AC unit + Thermal Updraft!
    if (t.thermal) {
      const acBox = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 2.2, 4.4),
        new THREE.MeshStandardMaterial({ color: '#7d8a94', roughness: 0.5 })
      );
      acBox.position.set(t.x, topY + 1.1, t.z);
      group.add(acBox);

      thermals.push({
        id: `city_ac_${t.seed}`,
        position: new THREE.Vector3(t.x, topY + 1.5, t.z),
        radius: 8.5,
        height: 36,
        strength: 14.5,
        color: '#88f3e8',
        label: 'Rooftop Updraft',
      });
    }
  }

  // 6. Miniature Central Park & Fountain Thermal (West-Center Island: X = -40, Z = -272)
  const parkLawn = new THREE.Mesh(new THREE.BoxGeometry(34, 0.35, 32), parkGrassMat);
  parkLawn.position.set(-40, 2.55, -272);
  parkLawn.receiveShadow = true;
  group.add(parkLawn);

  // Park Fountain + sculpted centerpiece pedestal + animated water spray jet
  const gravelPathMat = new THREE.MeshStandardMaterial({ color: '#d8cbb8', roughness: 0.92 });
  const pathX = new THREE.Mesh(new THREE.BoxGeometry(33.6, 0.14, 3.8), gravelPathMat);
  pathX.position.set(-40, 2.74, -272);
  const pathZ = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 31.6), gravelPathMat);
  pathZ.position.set(-40, 2.74, -272);
  group.add(pathX, pathZ);

  // Tiny wooden park benches flanking the fountain
  const benchMat = new THREE.MeshStandardMaterial({ color: '#6b4222', roughness: 0.72 });
  for (const bx of [-48, -32]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 3.6), benchMat);
    bench.position.set(bx, 3.1, -272);
    group.add(bench);
  }

  const fountainRim = new THREE.Mesh(
    new THREE.TorusGeometry(4.6, 0.7, 10, 24),
    new THREE.MeshStandardMaterial({ color: '#e6dfd4', roughness: 0.7 })
  );
  fountainRim.rotation.x = Math.PI * 0.5;
  fountainRim.position.set(-40, 3.1, -272);
  const fountainPool = new THREE.Mesh(
    new THREE.CircleGeometry(4.3, 20),
    new THREE.MeshStandardMaterial({
      color: '#63d2d9',
      emissive: '#38a3b8',
      emissiveIntensity: 0.55,
      roughness: 0.18,
    })
  );
  fountainPool.rotation.x = -Math.PI * 0.5;
  fountainPool.position.set(-40, 3.05, -272);
  const fountainSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.9, 3.2, 10),
    new THREE.MeshStandardMaterial({ color: '#e6dfd4', roughness: 0.65 })
  );
  fountainSpire.position.set(-40, 4.4, -272);
  const fountainJet = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 3.4, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: '#dffbff', transparent: true, opacity: 0.62, side: THREE.DoubleSide })
  );
  fountainJet.position.set(-40, 7.2, -272);
  group.add(fountainRim, fountainPool, fountainSpire, fountainJet);

  thermals.push({
    id: 'city_park_fountain',
    position: new THREE.Vector3(-40, 3, -272),
    radius: 8.5,
    height: 36,
    strength: 14,
    color: '#9bf6ff',
    label: 'Fountain Mist Thermal',
  });

  // Lush multi-part botanical park & promenade trees (branched bark trunks + layered canopies + leaf cards!)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#593822', roughness: 0.90 });
  const canopyDeepMat = new THREE.MeshStandardMaterial({ color: '#215936', roughness: 0.84 });
  const canopyMidMat = new THREE.MeshStandardMaterial({ color: '#347d42', roughness: 0.80 });
  const canopySunMat = new THREE.MeshStandardMaterial({ color: '#5ca149', roughness: 0.78 });
  const blossomCrownMat = new THREE.MeshStandardMaterial({ color: '#ea7f66', roughness: 0.80 });
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const leafCardGeo = new THREE.PlaneGeometry(3.4, 3.4);

  const buildLushTree = (tx: number, tz: number, baseY: number, scale: number, idx: number, isBlossom: boolean) => {
    const tg = new THREE.Group();
    tg.position.set(tx, baseY, tz);
    tg.scale.setScalar(scale);

    // Gently tapered bark trunk + two diverging upper limbs
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.56, 3.8, 7), trunkMat);
    trunk.position.y = 1.9;
    trunk.castShadow = true;
    tg.add(trunk);

    for (const s of [-1, 1]) {
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 2.2, 5), trunkMat);
      limb.position.set(s * 0.65, 3.9, s * 0.28);
      limb.rotation.z = -s * 0.52;
      limb.rotation.x = s * 0.22;
      tg.add(limb);
    }

    // Layered multi-puff canopy (shaded base -> mid lush -> sunlit apex crown!)
    const midMat = isBlossom ? blossomCrownMat : idx % 2 === 0 ? canopyMidMat : canopySunMat;
    const puffs: Array<[number, number, number, number, THREE.Material]> = [
      [0, 5.2, 0, 2.15, isBlossom ? blossomCrownMat : canopyDeepMat],
      [-1.35, 5.05, 0.55, 1.55, midMat],
      [1.3, 5.15, -0.45, 1.65, midMat],
      [0.2, 5.3, 1.15, 1.45, midMat],
      [-0.35, 6.45, -0.25, 1.55, isBlossom ? blossomCrownMat : canopySunMat],
    ];
    for (const [px, py, pz, pr, pMat] of puffs) {
      const puff = new THREE.Mesh(crownGeo, pMat);
      puff.position.set(px, py, pz);
      puff.scale.set(pr * 1.1, pr * 0.85, pr * 1.05);
      puff.castShadow = true;
      tg.add(puff);
    }

    // Crossed painterly botanical leaf cards for feathery organic silhouette edges!
    const lcMat = isBlossom ? blossomLeafMat : canopyLeafMat;
    const cardOffsets: Array<[number, number, number, number]> = [
      [0, 5.7, 0.6, 0.2],
      [-1.5, 5.4, -0.3, 1.3],
      [1.4, 5.6, 0.4, 2.1],
      [0, 6.6, -0.3, 0.85],
    ];
    for (const [cx, cy, cz, ry] of cardOffsets) {
      const c1 = new THREE.Mesh(leafCardGeo, lcMat);
      c1.position.set(cx, cy, cz);
      c1.rotation.set(-0.22, ry, 0.15);
      tg.add(c1);
    }

    group.add(tg);
    swayTrees.push({ g: tg, ph: idx * 0.9 + tx * 0.05, amp: 0.025 + (idx % 3) * 0.008 });
  };

  const treeCoords: Array<[number, number, number, boolean]> = [
    [-51, -260, 1.12, false],
    [-29, -260, 1.05, true],
    [-52, -282, 1.22, false],
    [-28, -283, 0.98, false],
    [-40, -258, 1.08, true],
    [-40, -285, 1.15, false],
    [-16, -326, 1.25, true],
    [16, -326, 1.25, false],
    [-52, -272, 1.02, false],
    [-28, -272, 1.02, true],
    // Waterfront quay boulevard accent trees right beside the new jade canal!
    [-38, -196, 0.96, true],
    [38, -196, 0.96, false],
    [-38, -234, 1.04, false],
    [38, -234, 1.04, true],
  ];
  treeCoords.forEach(([tx, tz, sc, isBlossom], idx) => {
    buildLushTree(tx, tz, 2.5, sc, idx, isBlossom);
  });

  // 7. Live Animated Elevated Monorail Viaduct & Gliding Train!
  const railPath = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-26, 15.5, -248),
      new THREE.Vector3(0, 15.5, -254),
      new THREE.Vector3(26, 15.5, -248),
      new THREE.Vector3(28, 15.5, -288),
      new THREE.Vector3(0, 15.5, -304),
      new THREE.Vector3(-28, 15.5, -288),
    ],
    true
  );

  const trackGeo = new THREE.TubeGeometry(railPath, 80, 0.85, 8, true);
  const trackMesh = new THREE.Mesh(
    trackGeo,
    new THREE.MeshStandardMaterial({ color: '#e5dfd6', roughness: 0.65 })
  );
  trackMesh.castShadow = true;
  group.add(trackMesh);

  // Support piers under the monorail
  for (let p = 0; p < 8; p++) {
    const pt = railPath.getPointAt(p / 8);
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, pt.y, 10), concreteMat);
    pier.position.set(pt.x, pt.y * 0.5, pt.z);
    group.add(pier);
  }

  // 3-car sculpted aerodynamic Blender monorail train with warm glowing cabin windows
  const trainCars: THREE.Group[] = [];
  for (let c = 0; c < 3; c++) {
    const car = new THREE.Group();
    const glbCar = assets.clone('monorail_car');
    if (glbCar) {
      car.add(glbCar);
    } else {
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.3, 6.2),
        new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.35 })
      );
      hull.position.y = 1.2;
      car.add(hull);
    }
    group.add(car);
    trainCars.push(car);
  }

  // 8. Grand Observatory Finale Arch & Golden Updraft Column (X = 0, Z = -334)
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 2.4, -334);
  const archMat = new THREE.MeshStandardMaterial({
    color: '#f2eadc',
    roughness: 0.42,
    metalness: 0.15,
  });
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(18, 2.1, 14, 42, Math.PI), archMat);
  archRing.position.y = 2;
  archRing.castShadow = true;
  const archGoldTrim = new THREE.Mesh(
    new THREE.TorusGeometry(15.6, 0.45, 10, 42, Math.PI),
    new THREE.MeshStandardMaterial({
      color: '#ffd166',
      emissive: '#ffb703',
      emissiveIntensity: 1.2,
      roughness: 0.3,
    })
  );
  archGoldTrim.position.y = 2;
  archGroup.add(archRing, archGoldTrim);
  group.add(archGroup);

  // Thermal column right behind the Finale Arch so you can soar up and loop back!
  thermals.push({
    id: 'city_finale_thermal',
    position: new THREE.Vector3(0, 3, -346),
    radius: 12,
    height: 55,
    strength: 17,
    color: '#ffd166',
    label: 'Skyline Spire Thermal',
  });

  // 9. Stylized Floating Soft Clouds above the Miniature Metropolis
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#fffaf2',
    roughness: 0.95,
    transparent: true,
    opacity: 0.88,
  });
  const clouds: Array<{ mesh: THREE.Group; baseX: number; speed: number; phase: number }> = [];
  const cloudSpots: [number, number, number, number][] = [
    [-68, 66, -210, 1.3],
    [54, 72, -235, 1.5],
    [-25, 86, -295, 1.7],
    [68, 78, -325, 1.5],
    [-96, 84, -305, 1.55],
    [108, 92, -285, 1.65],
    [8, 98, -365, 1.9],
  ];

  cloudSpots.forEach(([cx, cy, cz, scale], i) => {
    const cg = new THREE.Group();
    const puffs: [number, number, number, number][] = [
      [0, 0, 0, 6.2],
      [-5.5, -0.8, 0.5, 4.6],
      [5.8, -0.6, -0.4, 4.8],
      [1.8, 1.8, -1.2, 4.2],
      [-2.4, 1.4, 1.4, 3.8],
    ];
    for (const [px, py, pz, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.set(1.25, 0.68, 1.0);
      cg.add(puff);
    }
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(scale);
    group.add(cg);
    clouds.push({ mesh: cg, baseX: cx, speed: 0.14 + i * 0.03, phase: i * 1.4 });
  });

  // Vibrant glowing illustrated rooftop & flank billboards (DM_Arts_ / Times Square living soul!)
  const billboardSpots: Array<{ pos: [number, number, number]; rotY: number; w: number; h: number; v: 0 | 1 | 2 | 3 }> = [
    { pos: [-55.6, 26, -202], rotY: Math.PI * 0.5, w: 12.5, h: 6.25, v: 1 },   // Charminar Night Bazaar on West Harbor
    { pos: [64.0, 34, -204], rotY: -Math.PI * 0.5, w: 13.5, h: 6.75, v: 0 },   // Mumbai Marine Bay on East Harbor
    { pos: [-49.0, 22, -234], rotY: Math.PI * 0.5, w: 12.0, h: 6.0, v: 2 },    // Bengaluru Garden Skyline
    { pos: [49.0, 28, -234], rotY: -Math.PI * 0.5, w: 12.0, h: 6.0, v: 3 },    // Paper Drift neon ad
    { pos: [38.5, 42, -272], rotY: -Math.PI * 0.5, w: 13.0, h: 6.5, v: 0 },    // Mumbai high flank
    { pos: [-68.5, 38, -306], rotY: Math.PI * 0.5, w: 13.5, h: 6.75, v: 3 },   // Paper Drift high flank
  ];
  for (const bs of billboardSpots) {
    const tex = textures.cityBillboard(bs.v);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(bs.w + 0.8, bs.h + 0.8, 0.55),
      lampPostMat
    );
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(bs.w, bs.h),
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: '#ffffff',
        emissiveIntensity: mood === 'twilight' ? 1.6 : mood === 'golden' ? 0.95 : 0.45,
        roughness: 0.35,
      })
    );
    face.position.z = 0.30;
    const bg = new THREE.Group();
    bg.add(frame, face);
    bg.position.set(bs.pos[0], bs.pos[1], bs.pos[2]);
    bg.rotation.y = bs.rotY;
    group.add(bg);
  }

  // Charming slowly spinning Ghibli-style Harbor Windmill overlooking the West Promenade!
  const wmGroup = new THREE.Group();
  wmGroup.position.set(-48.5, 2.5, -192);
  wmGroup.rotation.y = 0.42;
  const wmTower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.6, 12.5, 10),
    new THREE.MeshStandardMaterial({ color: '#f0e6d2', roughness: 0.82 })
  );
  wmTower.position.y = 6.25;
  wmTower.castShadow = true;
  const wmRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.4, 4.2, 10),
    new THREE.MeshStandardMaterial({ color: '#5c4b8a', roughness: 0.65 }) // Nod to SolutionB2u purple shingle cap!
  );
  wmRoof.position.y = 14.2;
  const wmRotor = new THREE.Group();
  wmRotor.position.set(0, 10.6, 3.2);
  const sailClothMat = new THREE.MeshStandardMaterial({ color: '#fff3d6', roughness: 0.88, side: THREE.DoubleSide });
  const sailWoodMat = new THREE.MeshStandardMaterial({ color: '#7a4b2a', roughness: 0.78 });
  for (let s = 0; s < 4; s++) {
    const holder = new THREE.Group();
    holder.rotation.z = (s * Math.PI) / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.35), sailWoodMat);
    arm.position.y = 3.8;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 5.4), sailClothMat);
    cloth.position.set(1.05, 4.4, 0.12);
    holder.add(arm, cloth);
    wmRotor.add(holder);
  }
  const wmHub = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.9, 10), sailWoodMat);
  wmHub.rotation.x = Math.PI * 0.5;
  wmRotor.add(wmHub);
  wmGroup.add(wmTower, wmRoof, wmRotor);
  group.add(wmGroup);
  addBoxCollider(colliders, -48.5, 9.0, -192, 6.8, 13.5, 6.8, 'Harbor Windmill');

  // 10. Animated wooden harbor boats gliding down the canal (real Kelvin V-wake rendered by WaterSystem!)
  const boatHullMat = new THREE.MeshStandardMaterial({ color: '#7a3e24', roughness: 0.72 });
  const boatSailMat = new THREE.MeshStandardMaterial({ color: '#faf3e4', roughness: 0.88, side: THREE.DoubleSide });
  const harborBoats: Array<{ g: THREE.Group; phase: number; laneX: number; speed: number }> = [];
  for (let b = 0; b < 2; b++) {
    const bg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 6.0), boatHullMat);
    hull.position.y = 0.42;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.35, 2.2), new THREE.MeshStandardMaterial({ color: '#ebe3d5', roughness: 0.65 }));
    cabin.position.set(0, 1.4, -0.5);
    const cabinGlow = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.48, 1.2), lampGlowMat);
    cabinGlow.position.set(0, 1.56, -0.5);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 6), trunkMat);
    mast.position.set(0, 3.15, 1.1);
    const sailGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.55, 1.15),
      new THREE.Vector3(0, 5.55, 1.15),
      new THREE.Vector3(0, 1.85, -1.6),
    ]);
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, boatSailMat);
    bg.add(hull, cabin, cabinGlow, mast, sail);
    group.add(bg);
    harborBoats.push({ g: bg, phase: b * Math.PI, laneX: b === 0 ? -9.5 : 9.5, speed: b === 0 ? 0.08 : -0.07 });
  }

  // (Dark cardboard silhouette ring removed so the sunlit Taj Mahal, Lotus Temple,
  // India Gate, Charminar, and Gateway of India gleam wide-open straight ahead!)

  // 11b. Monumental Indian Metropolis Landmarks (Antilia, World One, Vidhana Soudha,
  // UB City twin towers, HITEC City Cyber Spires & Golkonda citadel ramparts!)
  buildIndianLandmarks({
    group,
    textures,
    colliders,
    mood,
    buildingEmissiveMats,
    beaconMeshes,
  });

  // 11c. Massive 1.4km Sprawling Instanced Megacity (280+ non-box sculpted skyscrapers,
  // twin 185m curved sail-towers, 84 moving traffic cars, 36 soaring birds & far mountains!)
  buildSprawlingMetropolis({
    group,
    textures,
    colliders,
    mood,
    buildingEmissiveMats,
    shaderMaterials,
    animatedUpdaters,
  });

  // (Sharp ConeGeometry mountain cones removed — replaced by the smooth undulating
  // vertex-displaced coastal mountain ridge & rolling hills in SprawlingMetropolis.ts!)

  // 12. Soft Feathered Radial Volumetric Harbor Mist (ZERO hard rectangle edges!)
  const mistMat = createSoftMistMaterial(
    mood === 'twilight' ? '#4a3d80' : mood === 'golden' ? '#ffbc82' : '#d8ebf8',
    mood === 'twilight' ? 0.16 : 0.14
  );
  shaderMaterials.push(mistMat);
  const mistSheets: Array<{ m: THREE.Mesh; baseX: number; ph: number }> = [];
  for (let m = 0; m < 7; m++) {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(78 + (m % 3) * 18, 18 + (m % 2) * 6), mistMat);
    sheet.position.set((m % 2 === 0 ? -1 : 1) * (14 + (m % 3) * 16), 3.6 + (m % 3) * 2.0, -238 - m * 22);
    sheet.rotation.y = (m % 2 === 0 ? 0.14 : -0.14);
    group.add(sheet);
    mistSheets.push({ m: sheet, baseX: sheet.position.x, ph: m * 1.1 });
  }

  const cityRayMat = createSunShaftMaterial();
  cityRayMat.uniforms.uColor.value.set(mood === 'twilight' ? '#a078e8' : '#ffd285');
  cityRayMat.uniforms.uOpacity.value = mood === 'twilight' ? 0.08 : 0.13;
  shaderMaterials.push(cityRayMat);
  const raySpots: Array<[number, number, number]> = [
    [-12, 34, -206],
    [22, 38, -242],
    [-26, 40, -284],
    [8, 42, -326],
  ];
  for (const [rx, ry, rz] of raySpots) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(24, 96), cityRayMat);
    ray.position.set(rx, ry, rz);
    ray.rotation.z = -Math.PI * 0.30;
    ray.rotation.y = 0.12;
    group.add(ray);
  }

  // Animate monorail train, spire beacons, clouds, fountain spray, and harbor boats
  animatedUpdaters.push((time) => {
    const baseT = (time * 0.055) % 1;
    trainCars.forEach((car, idx) => {
      const t = (baseT - idx * 0.038 + 1) % 1;
      const pos = railPath.getPointAt(t);
      const ahead = railPath.getPointAt((t + 0.01) % 1);
      car.position.copy(pos).add(new THREE.Vector3(0, 1.55, 0));
      car.lookAt(ahead.x, ahead.y + 1.55, ahead.z);
    });

    const pulse = 0.55 + 0.45 * Math.sin(time * 3.5);
    beaconMeshes.forEach((b) => {
      b.scale.setScalar(0.85 + pulse * 0.35);
    });

    clouds.forEach((c) => {
      c.mesh.position.x = c.baseX + Math.sin(time * c.speed + c.phase) * 9;
    });

    fountainJet.scale.set(
      0.92 + Math.sin(time * 6.0) * 0.08,
      0.86 + Math.sin(time * 7.5 + 0.7) * 0.16,
      0.92 + Math.sin(time * 6.0) * 0.08
    );

    harborBoats.forEach((b, idx) => {
      const u = ((time * b.speed + b.phase * 0.15) % 1 + 1) % 1;
      const bz = -188 - u * 116;
      const dirZ = b.speed > 0 ? -1 : 1;
      b.g.position.set(b.laneX, WATER_SURFACE_Y + 0.04 + Math.sin(time * 2.2 + b.phase) * 0.1, bz);
      b.g.rotation.y = b.speed > 0 ? Math.PI : 0;
      b.g.rotation.z = Math.sin(time * 1.9 + b.phase) * 0.035;
      waterSystem.setBoatState(idx as 0 | 1, b.laneX, bz, 0, dirZ);
    });

    // Gentle living spin on the harbor windmill sails
    wmRotor.rotation.z -= 0.0085;

    // Gentle living breeze swaying the botanical trees across the park & waterfront!
    swayTrees.forEach((st) => {
      st.g.rotation.z = Math.sin(time * 1.15 + st.ph) * st.amp;
      st.g.rotation.x = Math.cos(time * 0.85 + st.ph * 1.3) * st.amp * 0.65;
    });

    mistSheets.forEach((ms) => {
      ms.m.position.x = ms.baseX + Math.sin(time * 0.28 + ms.ph) * 6;
    });
  });

  scene.add(group);
}
