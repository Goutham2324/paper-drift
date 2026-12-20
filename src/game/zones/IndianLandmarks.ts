import * as THREE from 'three';
import { ProceduralTextures } from '../ProceduralTextures';
import { BoxCollider, LightingMood } from '../types';

export interface IndianLandmarksContext {
  group: THREE.Group;
  textures: ProceduralTextures;
  colliders: BoxCollider[];
  mood: LightingMood;
  buildingEmissiveMats: THREE.MeshStandardMaterial[];
  beaconMeshes: THREE.Mesh[];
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

/**
 * Builds monumental, Unreal-scale architectural landmarks inspired by
 * Mumbai, Hyderabad, and Bengaluru — carefully positioned OUTSIDE the
 * protected Stage 1–5 flight corridors so every ring remains wide open.
 *
 * Uses shared low-cost PBR materials + procedural lit glass facades
 * to maintain rock-solid 60 FPS with zero extra post-processing passes.
 */
export function buildIndianLandmarks(ctx: IndianLandmarksContext): void {
  const { group, textures, colliders, mood, buildingEmissiveMats, beaconMeshes } = ctx;

  const emScale = mood === 'twilight' ? 2.2 : mood === 'golden' ? 1.35 : 0.72;

  // Shared tactile architectural materials
  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: '#d4a674',
    bumpMap: textures.concreteBump(4, 4),
    bumpScale: 0.08,
    roughness: 0.78,
  });
  const sandstoneDarkMat = new THREE.MeshStandardMaterial({
    color: '#9e6d43',
    roughness: 0.82,
  });
  const limePlasterMat = new THREE.MeshStandardMaterial({
    color: '#ede3d1',
    bumpMap: textures.concreteBump(3, 3),
    bumpScale: 0.06,
    roughness: 0.76,
  });
  const graniteMat = new THREE.MeshStandardMaterial({
    color: '#c9c2b8',
    roughness: 0.72,
  });
  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: '#3a322c',
    roughness: 0.42,
    metalness: 0.55,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#e5b85c',
    emissive: '#d49a38',
    emissiveIntensity: emScale * 0.25,
    roughness: 0.28,
    metalness: 0.78,
  });
  const gardenGreenMat = new THREE.MeshStandardMaterial({
    color: '#2e7540',
    roughness: 0.82,
  });
  const gulmoharMat = new THREE.MeshStandardMaterial({
    color: '#e85d38',
    roughness: 0.78,
  });
  const tabebuiaPinkMat = new THREE.MeshStandardMaterial({
    color: '#f28eb2',
    roughness: 0.8,
  });
  const cyanBandMat = new THREE.MeshStandardMaterial({
    color: '#9bf6ff',
    emissive: '#38bdf8',
    emissiveIntensity: mood === 'twilight' ? 2.6 : 1.45,
    roughness: 0.2,
  });
  const amberBandMat = new THREE.MeshStandardMaterial({
    color: '#ffe4a3',
    emissive: '#ffaa40',
    emissiveIntensity: mood === 'twilight' ? 2.4 : 1.5,
    roughness: 0.2,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff5245' });
  const baseShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow(),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });

  const makeGlassMat = (wall: string, glow: string, cols: number, rows: number, seed: number) => {
    const f = textures.buildingFacade(wall, glow, cols, rows, seed);
    const m = new THREE.MeshStandardMaterial({
      map: f.map,
      emissiveMap: f.emissiveMap,
      emissive: new THREE.Color(glow),
      emissiveIntensity: emScale,
      roughnessMap: f.roughnessMap,
      roughness: 1.0,
      normalMap: f.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      metalness: 0.62,
    });
    buildingEmissiveMats.push(m);
    return m;
  };

  const glassBlue = makeGlassMat('#264463', '#ffd485', 8, 18, 101);
  const glassTeal = makeGlassMat('#1f4b57', '#ffe29e', 7, 16, 102);
  const glassWarm = makeGlassMat('#523f35', '#ffc670', 6, 14, 103);
  const glassSlate = makeGlassMat('#2c3547', '#b8ecff', 8, 20, 104);

  const addPlinthIsland = (x: number, z: number, w: number, d: number, label: string) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w + 3, 2.4, d + 3), sandstoneDarkMat);
    wall.position.set(x, 0.3, z);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), graniteMat);
    top.position.set(x, 1.5, z);
    top.receiveShadow = true;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.15, d * 1.15), baseShadowMat);
    shadow.rotation.x = -Math.PI * 0.5;
    shadow.position.set(x, 2.66, z);
    group.add(wall, top, shadow);
    addCollider(colliders, x, 1.3, z, w, 2.6, d, label);
  };

  const addAviationBeacon = (x: number, y: number, z: number) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 11, 6), darkBronzeMat);
    mast.position.set(x, y + 5.5, z);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), beaconMat);
    b.position.set(x, y + 11.4, z);
    beaconMeshes.push(b);
    group.add(mast, b);
  };

  // =========================================================================
  // 1. HYDERABAD — CHARMINAR (Left Waterfront Frame: X = -54, Z = -182)
  // Visible IMMEDIATELY as you burst through the Studio Office terrace!
  addPlinthIsland(-54, -182, 28, 28, 'Charminar Plaza');
  // =========================================================================
  {
    const cx = -54;
    const cz = -182;
    const g = new THREE.Group();
    g.position.set(cx, 2.6, cz);

    // Grand sandstone base platform
    const plat = new THREE.Mesh(new THREE.BoxGeometry(24, 1.6, 24), sandstoneDarkMat);
    plat.position.y = 0.8;
    plat.receiveShadow = true;
    g.add(plat);

    // Four monumental arched piers forming the iconic open central vault
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(6.8, 17, 6.8), limePlasterMat);
        pier.position.set(sx * 5.8, 10.1, sz * 5.8);
        pier.castShadow = true;
        pier.receiveShadow = true;
        g.add(pier);
      }
    }
    // Upper arched gallery storey connecting all 4 piers
    const upper = new THREE.Mesh(new THREE.BoxGeometry(19.2, 6.2, 19.2), limePlasterMat);
    upper.position.y = 18.6;
    upper.castShadow = true;
    g.add(upper);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(21.2, 1.4, 21.2), sandstoneMat);
    cornice.position.y = 22.0;
    const upperRail = new THREE.Mesh(new THREE.BoxGeometry(20.6, 1.8, 20.6), limePlasterMat);
    upperRail.position.y = 23.6;
    g.add(cornice, upperRail);

    // Warm golden inner vault glow (looks magical in Golden Hour & Twilight!)
    const vaultGlow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 10, 7.2), amberBandMat);
    vaultGlow.position.y = 9.0;
    g.add(vaultGlow);

    // Tiny iconic Charminar clock medallion on upper face
    for (const faceZ of [-9.75, 9.75]) {
      const clk = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.35, 12), goldTrimMat);
      clk.rotation.x = Math.PI * 0.5;
      clk.position.set(0, 19.0, faceZ);
      g.add(clk);
    }

    // 4 soaring corner fluted minarets with triple balcony rings + lotus domes!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const mx = sx * 9.0;
        const mz = sz * 9.0;
        const min = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 2.35, 34, 10), limePlasterMat);
        min.position.set(mx, 19.0, mz);
        min.castShadow = true;
        g.add(min);
        for (const by of [15, 23, 31]) {
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.5, 1.1, 10), sandstoneMat);
          ring.position.set(mx, by, mz);
          g.add(ring);
        }
        const dome = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 10), limePlasterMat);
        dome.scale.set(1, 1.25, 1);
        dome.position.set(mx, 36.6, mz);
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.0, 6), goldTrimMat);
        finial.position.set(mx, 39.8, mz);
        g.add(dome, finial);
      }
    }

    // Add small warm central dome accent
    const midDome = new THREE.Mesh(new THREE.SphereGeometry(4.6, 12, 10), limePlasterMat);
    midDome.scale.set(1, 0.72, 1);
    midDome.position.y = 25.0;
    g.add(midDome);

    group.add(g);
    addCollider(colliders, cx, 22, cz, 21, 40, 21, 'Charminar (Hyderabad)');
  }

  // =========================================================================
  // 2. MUMBAI — GATEWAY OF INDIA (Right Waterfront Frame: X = +54, Z = -182)
  // Balances Charminar majestically across the harbor entrance!
  addPlinthIsland(54, -182, 34, 24, 'Gateway of India Plaza');
  // =========================================================================
  {
    const gx = 54;
    const gz = -182;
    const g = new THREE.Group();
    g.position.set(gx, 2.6, gz);
    g.rotation.y = -0.35; // Angled slightly toward incoming player sightline

    const base = new THREE.Mesh(new THREE.BoxGeometry(28, 1.8, 16), sandstoneDarkMat);
    base.position.y = 0.9;
    g.add(base);

    // Side wing piers flanking central triumphal arch
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(8.5, 22, 12.2), sandstoneMat);
      wing.position.set(sx * 9.0, 12.8, 0);
      wing.castShadow = true;
      g.add(wing);

      // Corner octagonal turrets capped by stone cupolas
      for (const sz of [-5.8, 5.8]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 27, 8), sandstoneMat);
        turret.position.set(sx * 12.8, 15.3, sz);
        turret.castShadow = true;
        const cup = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 8), sandstoneDarkMat);
        cup.scale.set(1, 1.1, 1);
        cup.position.set(sx * 12.8, 29.5, sz);
        g.add(turret, cup);
      }
    }
    // Sweeping upper arch entablature bridging central gap
    const bridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(10.5, 8.8, 12.4), sandstoneMat);
    bridgeBeam.position.set(0, 20.6, 0);
    bridgeBeam.castShadow = true;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(29.2, 2.2, 14.0), sandstoneDarkMat);
    crown.position.set(0, 25.8, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.6, 14, 10), sandstoneDarkMat);
    dome.scale.set(1.05, 0.9, 1.0);
    dome.position.set(0, 28.8, 0);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3.8, 6), goldTrimMat);
    finial.position.set(0, 34.8, 0);

    // Warm golden glow inside arch opening
    const archGlow = new THREE.Mesh(new THREE.BoxGeometry(8.0, 14.0, 4.0), amberBandMat);
    archGlow.position.set(0, 9.0, 0);

    g.add(bridgeBeam, crown, dome, finial, archGlow);
    group.add(g);
    addCollider(colliders, gx, 18, gz, 27, 34, 15, 'Gateway of India (Mumbai)');
  }

  // =========================================================================
  // 3. MUMBAI — COLOSSAL EAST SKYLINE (Antilia Cantilever + Sea Link Supertalls)
  // Towering up to Y = 126m right through the drifting clouds!
  // =========================================================================
  addPlinthIsland(108, -264, 48, 128, 'Mumbai Skyline Plinth');

  // 3a. Antilia-inspired stacked cantilever mega-tower (X = 104, Z = -226, H = 98m)
  {
    const ax = 104;
    const az = -226;
    const core = new THREE.Mesh(new THREE.BoxGeometry(11, 96, 11), glassSlate);
    core.position.set(ax, 50.6, az);
    core.castShadow = true;
    group.add(core);

    const tiers: Array<[number, number, number, number, number, number]> = [
      // [yCenter, w, h, d, offsetX, offsetZ]
      [11, 28, 14, 24, 0, 0],
      [26, 25, 11, 22, -2.6, 1.8],
      [40, 26, 12, 20, 2.2, -1.6],
      [53, 22, 10, 24, -1.8, -1.2],
      [66, 24, 11, 20, 2.4, 2.0],
      [79, 20, 10, 22, -1.4, 0.8],
      [91, 22, 8, 18, 0.8, -0.6],
    ];
    tiers.forEach(([ty, tw, th, td, ox, oz], i) => {
      const mat = i % 2 === 0 ? glassWarm : glassBlue;
      const box = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), mat);
      box.position.set(ax + ox, ty, az + oz);
      box.castShadow = true;
      box.receiveShadow = true;
      // Glowing sky-garden terrace deck wrapping each cantilever
      const garden = new THREE.Mesh(new THREE.BoxGeometry(tw + 1.8, 0.9, td + 1.8), gardenGreenMat);
      garden.position.set(ax + ox, ty - th * 0.5 + 0.4, az + oz);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(tw + 2.0, 0.45, td + 2.0), amberBandMat);
      trim.position.set(ax + ox, ty + th * 0.5, az + oz);
      group.add(box, garden, trim);
    });
    // Rooftop helipad crown
    const heli = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 1.0, 14), darkBronzeMat);
    heli.position.set(ax + 0.8, 95.8, az - 0.6);
    const heliRing = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.35, 6, 18), cyanBandMat);
    heliRing.rotation.x = Math.PI * 0.5;
    heliRing.position.set(ax + 0.8, 96.4, az - 0.6);
    group.add(heli, heliRing);
    addAviationBeacon(ax + 0.8, 96.4, az - 0.6);
    addCollider(colliders, ax, 49, az, 26, 94, 24, 'Mumbai Sky Mansion');
  }

  // 3b. World One inspired supertall spire (X = 110, Z = -296, H = 118m!)
  {
    const wx = 110;
    const wz = -296;
    const segs: Array<[number, number, number]> = [
      [20, 26, 36],
      [54, 22, 34],
      [84, 17, 28],
      [108, 12, 22],
    ];
    segs.forEach(([sy, w, h], idx) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.44, w * 0.52, h, 8), glassBlue);
      m.position.set(wx, sy + 2.6, wz);
      m.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.47, 0.45, 6, 16), idx % 2 === 0 ? cyanBandMat : amberBandMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(wx, sy + h * 0.5 + 2.6, wz);
      group.add(m, ring);
    });
    const spireCrown = new THREE.Mesh(new THREE.ConeGeometry(5.2, 18, 8), glassSlate);
    spireCrown.position.set(wx, 128, wz);
    group.add(spireCrown);
    addAviationBeacon(wx, 136.5, wz);
    addCollider(colliders, wx, 60, wz, 22, 118, 22, 'Mumbai Supertall');
  }

  // 3c. Mumbai Marine Drive curved warm amber "Queen's Necklace" lights along East seawall
  for (let i = 0; i < 14; i++) {
    const mz = -182 - i * 11;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), amberBandMat);
    lamp.position.set(86 - Math.sin((i / 13) * Math.PI) * 5.0, 5.8, mz);
    group.add(lamp);
  }

  // =========================================================================
  // 4. BENGALURU — VIDHANA SOUDHA + UB CITY GLASS TWIN TOWERS (West Skyline!)
  // =========================================================================
  addPlinthIsland(-108, -264, 48, 128, 'Bengaluru Skyline Plinth');

  // 4a. Vidhana Soudha Neo-Dravidian Heritage Palace (X = -104, Z = -236)
  {
    const vx = -104;
    const vz = -236;
    const g = new THREE.Group();
    g.position.set(vx, 2.6, vz);
    g.rotation.y = Math.PI * 0.5; // Facing right toward the player's harbor flight!

    const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(42, 16, 20), graniteMat);
    mainBlock.position.y = 8;
    mainBlock.castShadow = true;
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(43.2, 1.4, 21.2), limePlasterMat);
    frieze.position.y = 16.5;
    g.add(mainBlock, frieze);

    // Grand colonnade portico pillars
    for (let px = -14; px <= 14; px += 4) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 13, 8), limePlasterMat);
      col.position.set(px, 6.5, 11.2);
      g.add(col);
    }
    const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(32, 1.5, 4.5), sandstoneMat);
    porticoRoof.position.set(0, 13.6, 11.2);
    g.add(porticoRoof);

    // Monumental Central Dome + Drum + Gilded Finial
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.2, 6.5, 12), limePlasterMat);
    drum.position.y = 20.2;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(7.4, 14, 10), graniteMat);
    dome.scale.set(1, 0.95, 1);
    dome.position.y = 24.4;
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.75, 5.2, 6), goldTrimMat);
    fin.position.y = 33.4;
    g.add(drum, dome, fin);

    // Four smaller corner domes flanking the palace
    for (const sx of [-16, 16]) {
      for (const sz of [-6.5, 6.5]) {
        const cd = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), limePlasterMat);
        cd.position.set(sx, 19.0, sz);
        const cf = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.6, 6), goldTrimMat);
        cf.position.set(sx, 23.0, sz);
        g.add(cd, cf);
      }
    }

    // Subtle warm heritage uplight bands
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(38, 1.0, 20.4), amberBandMat);
    glowStrip.position.y = 14.8;
    g.add(glowStrip);

    group.add(g);
    addCollider(colliders, vx, 18, vz, 22, 34, 42, 'Vidhana Soudha (Bengaluru)');
  }

  // 4b. UB City / Skyview Twin Tech Towers + Elevated Sky-Bridge (X = -108, Z = -298)
  {
    const bx = -108;
    const bz = -298;
    const tA = new THREE.Mesh(new THREE.BoxGeometry(20, 96, 20), glassTeal);
    tA.position.set(bx, 50.6, bz - 14);
    tA.castShadow = true;
    const tB = new THREE.Mesh(new THREE.BoxGeometry(20, 78, 20), glassSlate);
    tB.position.set(bx + 4, 41.6, bz + 14);
    tB.castShadow = true;

    // Dramatic glowing sky-bridge linking the twin glass towers mid-air!
    const skyBridge = new THREE.Mesh(new THREE.BoxGeometry(10, 4.4, 24), cyanBandMat);
    skyBridge.position.set(bx + 2, 62, bz);
    const roofCapA = new THREE.Mesh(new THREE.BoxGeometry(22, 2.0, 22), darkBronzeMat);
    roofCapA.position.set(bx, 99.6, bz - 14);
    const crownGlowA = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.8, 22.4), cyanBandMat);
    crownGlowA.position.set(bx, 97.6, bz - 14);
    const roofCapB = new THREE.Mesh(new THREE.BoxGeometry(22, 2.0, 22), darkBronzeMat);
    roofCapB.position.set(bx + 4, 81.6, bz + 14);
    group.add(tA, tB, skyBridge, roofCapA, crownGlowA, roofCapB);

    addAviationBeacon(bx, 100.6, bz - 14);
    addCollider(colliders, bx, 50, bz - 14, 20, 96, 20, 'Bengaluru Tech Tower');
    addCollider(colliders, bx + 4, 41, bz + 14, 20, 78, 20, 'Bengaluru Skyview Tower');
  }

  // 4c. Bengaluru Garden-City Pink Tabebuia & Fiery Gulmohar Avenue Trees!
  const blrTrunk = new THREE.MeshStandardMaterial({ color: '#4c3222', roughness: 0.88 });
  for (let i = 0; i < 10; i++) {
    const tz = -196 - i * 11;
    const tx = -88 + (i % 2) * 3;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 4.2, 6), blrTrunk);
    trunk.position.set(tx, 4.6, tz);
    const canopyMat = i % 2 === 0 ? tabebuiaPinkMat : gulmoharMat;
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8 + (i % 2) * 0.8, 0), canopyMat);
    canopy.scale.set(1.2, 0.78, 1.1);
    canopy.position.set(tx, 8.2, tz);
    group.add(trunk, canopy);
  }

  // =========================================================================
  // 5. HYDERABAD HITEC CITY — GRAND FINALE FRAMING SPIRES (Z = -356)
  // Towering twin cylindrical Cyber-Towers flanking the Grand Finale Arch!
  // =========================================================================
  for (const side of [-1, 1]) {
    const hx = side * 72;
    const hz = -358;
    const h = side === -1 ? 94 : 112;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5, 14.2, h, 14),
      side === -1 ? glassTeal : glassBlue
    );
    body.position.set(hx, h * 0.5 + 1, hz);
    body.castShadow = true;
    group.add(body);

    // Sweeping illuminated architectural rings soaring up the cylindrical facade
    for (let ry = 22; ry < h - 4; ry += 18) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(13.8 - (ry / h) * 2.5, 0.45, 6, 18),
        side === -1 ? amberBandMat : cyanBandMat
      );
      band.rotation.x = Math.PI * 0.5;
      band.position.set(hx, ry, hz);
      group.add(band);
    }
    const crownTilt = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.2, 3.2, 14), darkBronzeMat);
    crownTilt.position.set(hx, h + 2.0, hz);
    crownTilt.rotation.z = side * 0.22;
    group.add(crownTilt);
    addAviationBeacon(hx, h + 3.6, hz);
    addCollider(colliders, hx, h * 0.5, hz, 24, h, 24, 'HITEC City Spire');
  }

  // Golkonda-inspired sandstone citadel ramparts moved far behind Taj Mahal (Z = -700)
  for (let i = 0; i < 5; i++) {
    const rw = 52 + (i % 2) * 16;
    const rh = 18 + (i === 2 ? 12 : (i % 2) * 6);
    const rx = -148 + i * 74;
    const rz = -705 + (i % 2) * 10;
    const rampart = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 18), sandstoneDarkMat);
    rampart.position.set(rx, rh * 0.5 - 2, rz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(rw + 1.5, 2.0, 19.5), sandstoneMat);
    cap.position.set(rx, rh - 1.5, rz);
    group.add(rampart, cap);
  }
}
