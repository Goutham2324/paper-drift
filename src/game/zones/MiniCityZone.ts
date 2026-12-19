import * as THREE from 'three';
import { ZoneBuildContext } from './BedroomZone';
import { createWaterMaterial } from '../Shaders';
import { LightingMood } from '../types';

export interface CityBuildContext extends ZoneBuildContext {
  mood: LightingMood;
  buildingEmissiveMats: THREE.MeshStandardMaterial[];
  waterMaterials: THREE.ShaderMaterial[];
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
    animatedUpdaters,
    mood,
    buildingEmissiveMats,
    waterMaterials,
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

  // 2. Animated GLSL Water Harbor & Central Canal
  const waterMat = createWaterMaterial(mood);
  waterMaterials.push(waterMat);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 260, 72, 72), waterMat);
  waterMesh.rotation.x = -Math.PI * 0.5;
  waterMesh.position.set(0, 0.1, -285);
  group.add(waterMesh);

  // 3. Elevated Diorama City Islands / Plinths flanking the canal & harbor
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#b8aea0', roughness: 0.85 });
  const roadMat = new THREE.MeshStandardMaterial({ color: '#333942', roughness: 0.9 });
  const parkGrassMat = new THREE.MeshStandardMaterial({ color: '#3d7d44', roughness: 0.85 });

  const islands: Array<[number, number, number, number]> = [
    // [cx, cz, width, depth]
    [-58, -214, 64, 58], // West Harbor District
    [58, -214, 64, 58],  // East Harbor District
    [-56, -286, 72, 68], // West Park & Mid-rise District
    [56, -286, 72, 68],  // East Downtown Skyline
    [0, -334, 64, 48],   // Grand Observatory Finale Island
  ];

  for (const [ix, iz, iw, id] of islands) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(iw, 2.6, id), concreteMat);
    plinth.position.set(ix, 1.1, iz);
    plinth.receiveShadow = true;
    group.add(plinth);
    addBoxCollider(colliders, ix, 1.1, iz, iw, 2.6, id, 'City Avenue');

    // Crisp miniature cross-streets
    const roadA = new THREE.Mesh(new THREE.BoxGeometry(iw - 2, 0.14, 8), roadMat);
    roadA.position.set(ix, 2.45, iz);
    const roadB = new THREE.Mesh(new THREE.BoxGeometry(8, 0.14, id - 2), roadMat);
    roadB.position.set(ix, 2.45, iz);
    group.add(roadA, roadB);
  }

  // 4. Iconic Golden Suspension Bridge spanning the canal at Z = -215!
  // Fly OVER the cables or thread UNDER the roadway deck!
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 0, -215);
  const bridgeRedMat = new THREE.MeshStandardMaterial({
    color: '#c23623',
    roughness: 0.42,
    metalness: 0.28,
  });

  // Bridge deck at Y = 11.5 (ample clearance underneath & overhead)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(72, 1.4, 9.5), roadMat);
  deck.position.set(0, 11.5, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);
  addBoxCollider(colliders, 0, 11.5, -215, 72, 1.8, 9.5, 'Suspension Bridge Deck');

  // Twin Suspension Towers at X = -24 and X = +24
  for (const tx of [-24, 24]) {
    for (const tz of [-4.4, 4.4]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.1, 37, 2.1), bridgeRedMat);
      col.position.set(tx, 18.5, tz);
      col.castShadow = true;
      bridgeGroup.add(col);
    }
    const crossMid = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 10.6), bridgeRedMat);
    crossMid.position.set(tx, 25, 0);
    const crossTop = crossMid.clone();
    crossTop.position.y = 35.5;
    bridgeGroup.add(crossMid, crossTop);

    addBoxCollider(colliders, tx, 18.5, -215, 2.6, 37, 10.8, 'Bridge Tower');
  }

  // Sweeping catenary suspension cables
  for (const tz of [-4.2, 4.2]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-44, 12.5, tz),
      new THREE.Vector3(-24, 36.2, tz),
      new THREE.Vector3(0, 17.8, tz),
      new THREE.Vector3(24, 36.2, tz),
      new THREE.Vector3(44, 12.5, tz),
    ]);
    const cableGeo = new THREE.TubeGeometry(curve, 36, 0.34, 8, false);
    const cable = new THREE.Mesh(cableGeo, bridgeRedMat);
    bridgeGroup.add(cable);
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

  // Remaining surrounding skyline blocks with procedural lit facades & rooftop thermals
  const towers: TowerSpec[] = [
    // West Harbor District
    { x: -42, z: -198, w: 15, h: 32, d: 15, wall: '#cf9e76', roof: '#2d4b5e', thermal: true, seed: 1 },
    { x: -45, z: -230, w: 16, h: 26, d: 16, wall: '#9eb6b8', roof: '#274657', seed: 3 },
    { x: -74, z: -228, w: 17, h: 38, d: 17, wall: '#c9a67d', roof: '#3c5766', seed: 4 },

    // East Harbor District
    { x: 68, z: -200, w: 18, h: 50, d: 18, wall: '#8fa9bd', roof: '#223a4a', thermal: true, seed: 6 },
    { x: 46, z: -230, w: 17, h: 28, d: 15, wall: '#cc8f68', roof: '#a34530', seed: 7 },
    { x: 74, z: -230, w: 16, h: 42, d: 16, wall: '#b8a894', roof: '#2d4557', seed: 8 },

    // West Midtown
    { x: -74, z: -304, w: 16, h: 38, d: 16, wall: '#8daeb5', roof: '#2d5261', thermal: true, seed: 10 },

    // East Downtown Skyline
    { x: 38, z: -270, w: 16, h: 44, d: 16, wall: '#9bb3c2', roof: '#244052', thermal: true, seed: 12 },
    { x: 42, z: -304, w: 16, h: 35, d: 16, wall: '#c7a98d', roof: '#2c4d5e', seed: 14 },
    { x: 74, z: -302, w: 18, h: 48, d: 18, wall: '#8ea3b3', roof: '#1d3240', seed: 15 },
  ];

  const beaconMeshes: THREE.Mesh[] = [];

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
      roughness: 0.65,
      metalness: 0.12,
    });
    buildingEmissiveMats.push(mat);

    const roofMat = new THREE.MeshStandardMaterial({ color: t.roof, roughness: 0.72 });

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

    const topY = 2.4 + t.h;

    // Stepped crown / Art Deco spire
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

  // Park Fountain + Updraft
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
      emissiveIntensity: 0.5,
      roughness: 0.2,
    })
  );
  fountainPool.rotation.x = -Math.PI * 0.5;
  fountainPool.position.set(-40, 3.05, -272);
  group.add(fountainRim, fountainPool);

  thermals.push({
    id: 'city_park_fountain',
    position: new THREE.Vector3(-40, 3, -272),
    radius: 8.5,
    height: 36,
    strength: 14,
    color: '#9bf6ff',
    label: 'Fountain Mist Thermal',
  });

  // Stylized geometric miniature park trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4f321e', roughness: 0.85 });
  const pineMatA = new THREE.MeshStandardMaterial({ color: '#27663a', roughness: 0.74 });
  const pineMatB = new THREE.MeshStandardMaterial({ color: '#398042', roughness: 0.74 });
  const treeCoords: [number, number][] = [
    [-51, -260],
    [-29, -260],
    [-52, -282],
    [-28, -283],
    [-40, -258],
    [-40, -285],
    [-16, -326],
    [16, -326],
  ];
  treeCoords.forEach(([tx, tz], idx) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 3.2, 8), trunkMat);
    trunk.position.set(tx, 4.1, tz);
    const foliage = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 6.4, 8),
      idx % 2 === 0 ? pineMatA : pineMatB
    );
    foliage.position.set(tx, 8.2, tz);
    foliage.castShadow = true;
    group.add(trunk, foliage);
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
    [-25, 76, -295, 1.6],
    [68, 68, -325, 1.4],
    [-78, 70, -340, 1.2],
    [8, 80, -365, 1.8],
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

  // Animate monorail train, spire beacons, and drifting clouds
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
  });

  scene.add(group);
}
