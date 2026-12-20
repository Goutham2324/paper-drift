import * as THREE from 'three';
import { ProceduralTextures } from '../ProceduralTextures';
import { AssetLoader } from '../AssetLoader';
import { createSunShaftMaterial } from '../Shaders';
import { BoxCollider, ThermalVolume } from '../types';

export interface ZoneBuildContext {
  scene: THREE.Group;
  textures: ProceduralTextures;
  assets: AssetLoader;
  colliders: BoxCollider[];
  thermals: ThermalVolume[];
  shaderMaterials: THREE.ShaderMaterial[];
  animatedUpdaters: Array<(time: number, dt: number) => void>;
}

function addBoxCollider(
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
 * Zone 1: Sunlit Bedroom ("Morning Loft")
 * X ∈ [-46, +46], Y ∈ [0, 38], Z ∈ [-48, +52]
 * Opens cleanly into the Office at Z = -48, X ∈ [-14, +14], Y ∈ [0, 24].
 */
export function buildBedroomZone(ctx: ZoneBuildContext): void {
  const { scene, textures, assets, colliders, thermals, shaderMaterials, animatedUpdaters } = ctx;
  const group = new THREE.Group();
  group.name = 'BedroomZone';

  const woodFloorMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks('#945e30', '#5e3617', 10, 10),
    roughnessMap: textures.woodRoughness(10, 10),
    roughness: 1.0,
    metalness: 0.06,
  });
  const warmWallMat = new THREE.MeshStandardMaterial({
    color: '#e3cca9',
    roughness: 0.88,
  });
  const sageWallMat = new THREE.MeshStandardMaterial({
    color: '#8faa91',
    roughness: 0.86,
  });
  const oakMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks('#824e26', '#542f14', 2, 2),
    roughness: 0.54,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: '#422816',
    roughness: 0.58,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d4a657',
    roughness: 0.3,
    metalness: 0.72,
  });

  // 1. Hardwood floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(94, 1, 102), woodFloorMat);
  floor.position.set(0, -0.5, 2);
  floor.receiveShadow = true;
  group.add(floor);

  // Woven patterned area rug
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.18, 44),
    new THREE.MeshStandardMaterial({ map: textures.wovenRug(), roughness: 0.95 })
  );
  rug.position.set(-2, 0.09, 2);
  rug.receiveShadow = true;
  group.add(rug);

  // 2. Room walls + sunlit window wall + ceiling beams
  // Back wall (Z = +52)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(94, 38, 2), warmWallMat);
  backWall.position.set(0, 19, 53);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Right wall (X = +46)
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(2, 38, 102), sageWallMat);
  rightWall.position.set(47, 19, 2);
  rightWall.receiveShadow = true;
  group.add(rightWall);
  addBoxCollider(colliders, 47, 19, 2, 2, 38, 102, 'Bedroom Wall');

  // Left sunlit window wall (X = -46) with 3 generous sunlit window openings!
  const leftBase = new THREE.Mesh(new THREE.BoxGeometry(2, 8, 102), warmWallMat);
  leftBase.position.set(-47, 4, 2);
  group.add(leftBase);
  const leftTop = new THREE.Mesh(new THREE.BoxGeometry(2, 6, 102), warmWallMat);
  leftTop.position.set(-47, 35, 2);
  group.add(leftTop);
  addBoxCollider(colliders, -47, 19, 2, 2, 38, 102, 'Bedroom Window Wall');

  // Window pillars + glowing sunlit window panes + slanted volumetric sun shafts
  const pillarZs = [44, 18, -10, -38];
  for (const pz of pillarZs) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 24, 9), warmWallMat);
    pillar.position.set(-47, 20, pz);
    pillar.castShadow = true;
    group.add(pillar);
  }

  const windowZs = [31, 4, -24];
  const sunShaftMat = createSunShaftMaterial();
  shaderMaterials.push(sunShaftMat);
  const curtainMat = new THREE.MeshStandardMaterial({
    color: '#faf1df',
    emissive: '#ffdca8',
    emissiveIntensity: 0.22,
    roughness: 0.92,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const curtainPanels: THREE.Mesh[] = [];

  for (const wz of windowZs) {
    // Glowing sunlit pane
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 22),
      new THREE.MeshBasicMaterial({ color: '#fff3d4', side: THREE.DoubleSide })
    );
    pane.rotation.y = Math.PI * 0.5;
    pane.position.set(-46.2, 20, wz);
    group.add(pane);

    // Crisp vertical & horizontal window mullions + sill + oak header valance
    const sill = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 19.6), oakMat);
    sill.position.set(-45.2, 8.2, wz);
    sill.castShadow = true;
    const header = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.1, 19.6), oakMat);
    header.position.set(-45.3, 31.2, wz);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.6, 22.4, 0.65), oakMat);
    mullionV.position.set(-45.8, 19.8, wz);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 18.2), oakMat);
    mullionH.position.set(-45.8, 18.6, wz);
    group.add(sill, header, mullionV, mullionH);

    // Brass curtain rod + gently swaying translucent linen side drapes
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 22.4, 10), brassMat);
    rod.rotation.x = Math.PI * 0.5;
    rod.position.set(-44.1, 32.2, wz);
    group.add(rod);
    for (const side of [-1, 1]) {
      const drape = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 25.0, 6, 10), curtainMat);
      drape.rotation.y = Math.PI * 0.5;
      drape.position.set(-44.0, 19.6, wz + side * 8.4);
      drape.userData = { baseX: -44.0, phase: wz * 0.2 + side };
      group.add(drape);
      curtainPanels.push(drape);
    }

    for (let s = 0; s < 5; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 18.2), oakMat);
      slat.position.set(-45.7, 26 + s * 1.1, wz);
      slat.rotation.z = 0.25;
      group.add(slat);
    }

    // Diagonal volumetric golden sun shaft streaming into the bedroom
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(16, 48), sunShaftMat);
    shaft.position.set(-24, 15, wz);
    shaft.rotation.z = -Math.PI * 0.29;
    shaft.rotation.y = 0.08;
    group.add(shaft);
  }

  // Oak baseboard molding wrapping the bedroom walls
  const bbRight = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.8, 102), darkWoodMat);
  bbRight.position.set(45.7, 0.9, 2);
  const bbBack = new THREE.Mesh(new THREE.BoxGeometry(94, 1.8, 0.8), darkWoodMat);
  bbBack.position.set(0, 0.9, 51.7);
  const bbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.8, 102), darkWoodMat);
  bbLeft.position.set(-45.7, 0.9, 2);
  group.add(bbRight, bbBack, bbLeft);

  // Framed origami & architectural posters on the sage right wall (hero view!)
  const addFramedPoster = (
    variant: 0 | 1 | 2,
    pos: [number, number, number],
    rotY: number,
    scale = 1
  ) => {
    const pg = new THREE.Group();
    const w = 9.2 * scale;
    const h = 11.5 * scale;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, h + 1.1, 0.65), darkWoodMat);
    frame.castShadow = true;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: textures.wallPoster(variant), roughness: 0.72 })
    );
    art.position.z = 0.36;
    pg.add(frame, art);
    pg.position.set(pos[0], pos[1], pos[2]);
    pg.rotation.y = rotY;
    group.add(pg);
  };
  addFramedPoster(0, [45.6, 22.8, -22], -Math.PI * 0.5, 1.05);
  addFramedPoster(1, [45.6, 23.0, -9], -Math.PI * 0.5, 0.86);
  addFramedPoster(2, [-14, 21.5, 51.6], Math.PI, 1.0);

  // Radiators beneath two windows + warm rising thermal updrafts!
  const radiatorZs = [4, -24];
  for (const rz of radiatorZs) {
    const radGroup = new THREE.Group();
    for (let fin = -6; fin <= 6; fin++) {
      const finMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 5.2, 0.65),
        new THREE.MeshStandardMaterial({ color: '#e6e1d8', roughness: 0.4, metalness: 0.35 })
      );
      finMesh.position.set(-43.6, 3.0, rz + fin * 1.1);
      finMesh.castShadow = true;
      radGroup.add(finMesh);
    }
    group.add(radGroup);
    addBoxCollider(colliders, -43.6, 3.0, rz, 2.2, 5.6, 14.5, 'Radiator');

    thermals.push({
      id: `bedroom_radiator_${rz}`,
      position: new THREE.Vector3(-36.5, 2, rz),
      radius: 6.2,
      height: 29,
      strength: 12.5,
      color: '#ffbe76',
      label: 'Radiator Thermal',
    });
  }

  // Divider wall to Zone 2 (Office) at Z = -48 with wide open archway X ∈ [-14, +14], Y ∈ [0, 24]
  const divLeft = new THREE.Mesh(new THREE.BoxGeometry(33, 38, 2.4), warmWallMat);
  divLeft.position.set(-30.5, 19, -48);
  divLeft.receiveShadow = true;
  group.add(divLeft);
  addBoxCollider(colliders, -30.5, 19, -48, 33, 38, 2.4, 'Archway Wall');

  const divRight = new THREE.Mesh(new THREE.BoxGeometry(33, 38, 2.4), warmWallMat);
  divRight.position.set(30.5, 19, -48);
  divRight.receiveShadow = true;
  group.add(divRight);
  addBoxCollider(colliders, 30.5, 19, -48, 33, 38, 2.4, 'Archway Wall');

  const divTop = new THREE.Mesh(new THREE.BoxGeometry(28, 14, 2.4), warmWallMat);
  divTop.position.set(0, 31, -48);
  divTop.receiveShadow = true;
  group.add(divTop);
  addBoxCollider(colliders, 0, 31, -48, 28, 14, 2.4, 'Archway Lintel');

  // Warm oak doorway trim around archway
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24.5, 3.4), oakMat);
  frameL.position.set(-14.2, 12.25, -48);
  const frameR = frameL.clone();
  frameR.position.x = 14.2;
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(30, 1.4, 3.4), oakMat);
  frameTop.position.set(0, 24.2, -48);
  group.add(frameL, frameR, frameTop);

  // Ceiling with exposed timber beams
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(94, 1.5, 102), warmWallMat);
  ceiling.position.set(0, 38.75, 2);
  group.add(ceiling);
  addBoxCollider(colliders, 0, 38.75, 2, 94, 1.5, 102, 'Bedroom Ceiling');

  for (let bz = 42; bz >= -40; bz -= 16) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(92, 1.8, 1.8), darkWoodMat);
    beam.position.set(0, 37.1, bz);
    group.add(beam);
  }

  // 3. Giant Cozy Bed (Sculpted Headless Blender GLB at X = -27, Z = +17)
  const glbBed = assets.clone('cozy_bed');
  if (glbBed) {
    glbBed.position.set(-27, 0, 17);
    group.add(glbBed);
  } else {
    const bedGroup = new THREE.Group();
    bedGroup.position.set(-27, 0, 17);
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(26, 4.2, 34), oakMat);
    bedFrame.position.set(0, 2.1, 0);
    bedGroup.add(bedFrame);
    group.add(bedGroup);
  }
  addBoxCollider(colliders, -27, 4.3, 17, 25.5, 8.6, 33.5, 'Cozy Bed');
  addBoxCollider(colliders, -27, 11.2, 33.5, 26.8, 7.2, 2.4, 'Bed Headboard');

  // 4. Bedside Nightstand + Sculpted Retro Twin-Bell Alarm Clock (X = -7, Z = 36)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(9, 8.2, 8.5), oakMat);
  stand.position.set(-7, 4.1, 36);
  stand.castShadow = true;
  stand.receiveShadow = true;
  group.add(stand);
  addBoxCollider(colliders, -7, 4.1, 36, 9, 8.2, 8.5, 'Nightstand');

  const glbClock = assets.clone('alarm_clock');
  if (glbClock) {
    glbClock.position.set(-7, 8.2, 35.8);
    glbClock.scale.setScalar(1.35);
    group.add(glbClock);
  }

  // Lush sculpted Monstera plant in bedroom sunlit corner
  const bedroomPlant = assets.clone('monstera_plant');
  if (bedroomPlant) {
    bedroomPlant.position.set(-37, 0, -39);
    bedroomPlant.scale.setScalar(1.1);
    group.add(bedroomPlant);
    addBoxCollider(colliders, -37, 6.2, -39, 6.5, 12.4, 6.5, 'Bedroom Monstera');
  }

  // 5. Towering Oak Bookshelf along right wall (X = +38, Z = +14) with colorful books
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(39, 0, 14);
  const shelfHeight = 29;
  const shelfWidth = 10;
  const shelfDepth = 30;

  const sideL = new THREE.Mesh(new THREE.BoxGeometry(shelfWidth, shelfHeight, 1.4), oakMat);
  sideL.position.set(0, shelfHeight * 0.5, -shelfDepth * 0.5);
  const sideR = sideL.clone();
  sideR.position.z = shelfDepth * 0.5;
  const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(1.2, shelfHeight, shelfDepth), darkWoodMat);
  shelfBack.position.set(shelfWidth * 0.45, shelfHeight * 0.5, 0);
  shelfGroup.add(sideL, sideR, shelfBack);

  const bookColors = ['#b83b2a', '#1e6970', '#d69024', '#384c82', '#4c7d42', '#9c3e58', '#e3c89e'];
  for (let level = 0; level <= 4; level++) {
    const y = 0.8 + level * 7;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(shelfWidth, 1.0, shelfDepth), oakMat);
    plank.position.set(0, y, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    shelfGroup.add(plank);

    // Colorful row of giant books on levels 0..3
    if (level < 4) {
      let curZ = -shelfDepth * 0.44;
      let idx = level * 7;
      while (curZ < shelfDepth * 0.42) {
        const bw = 1.2 + ((idx * 37) % 10) * 0.14;
        const bh = 3.8 + ((idx * 53) % 10) * 0.24;
        const bd = 5.4 + ((idx * 19) % 5) * 0.35;
        if (idx % 6 === 3) {
          curZ += 2.2; // airy gaps between book clusters
          idx++;
          continue;
        }
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(bd, bh, bw),
          new THREE.MeshStandardMaterial({
            color: bookColors[idx % bookColors.length],
            roughness: 0.72,
          })
        );
        book.position.set(-0.6, y + 0.5 + bh * 0.5, curZ + bw * 0.5);
        book.castShadow = true;
        shelfGroup.add(book);
        curZ += bw + 0.16;
        idx++;
      }
    }
  }
  group.add(shelfGroup);
  addBoxCollider(colliders, 39, shelfHeight * 0.5, 14, shelfWidth, shelfHeight, shelfDepth, 'Oak Bookshelf');

  // 6. Bedroom Study Desk & Warm Brass Desk Lamp (X = +31, Z = -24)
  const deskGroup = new THREE.Group();
  deskGroup.position.set(31, 0, -24);

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 24), oakMat);
  deskTop.position.set(0, 11.2, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  const legOffsets = [
    [-6.8, -10.5],
    [6.8, -10.5],
    [-6.8, 10.5],
    [6.8, 10.5],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11, 1.4), darkWoodMat);
    leg.position.set(lx, 5.5, lz);
    leg.castShadow = true;
    deskGroup.add(leg);
  }

  // Giant open notebook on desk
  const notebook = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.35, 9.6),
    new THREE.MeshStandardMaterial({ map: textures.paperGrain(), roughness: 0.85 })
  );
  notebook.position.set(-1.5, 12.1, 1.5);
  notebook.rotation.y = 0.16;
  deskGroup.add(notebook);

  // Sculpted Articulated Brass Banker Lamp (Blender GLB)
  const glbLamp = assets.clone('brass_desk_lamp');
  if (glbLamp) {
    glbLamp.position.set(3.4, 11.9, -7.2);
    glbLamp.rotation.y = 0.35;
    deskGroup.add(glbLamp);
  }

  // Small stacked art books & brass pencil cup on study desk
  const stackCols = ['#2a5c63', '#b84a32', '#e0b35c'];
  for (let i = 0; i < 3; i++) {
    const ab = new THREE.Mesh(
      new THREE.BoxGeometry(5.0 - i * 0.4, 0.9, 6.2 - i * 0.5),
      new THREE.MeshStandardMaterial({ color: stackCols[i], roughness: 0.72 })
    );
    ab.position.set(-4.2, 12.35 + i * 0.9, -6.5);
    ab.rotation.y = -0.18 + i * 0.11;
    ab.castShadow = true;
    deskGroup.add(ab);
  }
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.68, 1.9, 12), brassMat);
  cup.position.set(4.5, 12.85, 6.2);
  deskGroup.add(cup);

  const deskLight = new THREE.PointLight('#ffcf7c', 45, 36, 1.6);
  deskLight.position.set(31, 17, -29);
  group.add(deskLight);
  group.add(deskGroup);
  addBoxCollider(colliders, 31, 6, -24, 16, 12, 24, 'Study Desk');

  // 7. Majestic Slow-Spinning Ceiling Fan (Center of Bedroom: X = 0, Y = 33.5, Z = -6)
  const fanPivot = new THREE.Group();
  fanPivot.position.set(0, 33.8, -6);

  const downrod = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 4.5, 12), brassMat);
  downrod.position.y = 2.25;
  const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 1.5, 18), brassMat);
  const fanGlobe = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 16, 12),
    new THREE.MeshStandardMaterial({
      color: '#fff4d8',
      emissive: '#ffd584',
      emissiveIntensity: 1.8,
    })
  );
  fanGlobe.position.y = -1.2;
  fanPivot.add(downrod, fanHub, fanGlobe);

  const bladesGroup = new THREE.Group();
  for (let b = 0; b < 5; b++) {
    const angle = (b / 5) * Math.PI * 2;
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.y = angle;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.28, 2.6), oakMat);
    blade.position.x = 7.8;
    blade.rotation.x = 0.14;
    blade.castShadow = true;
    bladeHolder.add(blade);
    bladesGroup.add(bladeHolder);
  }
  fanPivot.add(bladesGroup);
  group.add(fanPivot);

  // Subtle hub collider so flying around/under the blades feels spacious and joyful
  addBoxCollider(colliders, 0, 34.5, -6, 4.8, 4.5, 4.8, 'Ceiling Fan Hub');

  // 8. Hanging warm paper lantern garland near the archway
  const lanternXs = [-26, -16, 16, 26];
  lanternXs.forEach((lx, i) => {
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 16, 14),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? '#ffe7ba' : '#ffd0a8',
        emissive: '#ffb866',
        emissiveIntensity: 1.35,
        roughness: 0.85,
      })
    );
    lantern.position.set(lx, 29.5 + (i % 2) * 1.6, -34);
    group.add(lantern);
  });

  // Lightweight baked contact-AO floor shadows under heavy furniture (zero-cost replacement for GTAO!)
  const aoMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow(),
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const addFloorAO = (x: number, z: number, w: number, d: number, y = 0.04) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), aoMat);
    m.rotation.x = -Math.PI * 0.5;
    m.position.set(x, y, z);
    group.add(m);
  };
  addFloorAO(-27, 17, 36, 46, 0.21); // Under Cozy Bed
  addFloorAO(31, -24, 24, 34);       // Under Study Desk
  addFloorAO(39, 14, 18, 40);        // Under Bookshelf
  addFloorAO(-7, 36, 15, 14);        // Under Nightstand
  addFloorAO(-37, -39, 12, 12);      // Under Monstera Plant

  // Animate ceiling fan & softly billowing linen curtains
  animatedUpdaters.push((time, dt) => {
    bladesGroup.rotation.y += dt * 0.72;
    for (const c of curtainPanels) {
      const ph = (c.userData.phase as number) || 0;
      c.rotation.z = Math.sin(time * 0.85 + ph) * 0.035;
      c.position.x = (c.userData.baseX as number) + Math.sin(time * 0.85 + ph) * 0.35;
    }
  });

  scene.add(group);
}
