import * as THREE from 'three';
import { ZoneBuildContext } from './BedroomZone';
import { createSunShaftMaterial } from '../Shaders';
import { WindTunnel } from '../types';

export interface OfficeBuildContext extends ZoneBuildContext {
  windTunnels: WindTunnel[];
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
 * Zone 2: Creative Studio Office ("Architect's Study")
 * X ∈ [-52, +52], Y ∈ [0, 42], Z ∈ [-156, -48]
 * Opens grandly into the Miniature City Diorama at Z = -156, X ∈ [-24, +24], Y ∈ [0, 30].
 */
export function buildOfficeZone(ctx: OfficeBuildContext): void {
  const { scene, textures, assets, colliders, thermals, windTunnels, shaderMaterials, animatedUpdaters } = ctx;
  const group = new THREE.Group();
  group.name = 'OfficeZone';

  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.studioConcrete(),
    bumpMap: textures.concreteBump(8, 8),
    bumpScale: 0.08,
    roughness: 0.52,
    metalness: 0.1,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#cfc7ba',
    roughness: 0.84,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#252c35',
    roughness: 0.38,
    metalness: 0.7,
  });
  const birchMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks('#bd925e', '#8f6537', 2, 2),
    roughness: 0.52,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: '#c46c4e',
    roughness: 0.78,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#3e7a52',
    roughness: 0.62,
  });

  // 1. Studio floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(106, 1, 108), floorMat);
  floor.position.set(0, -0.5, -102);
  floor.receiveShadow = true;
  group.add(floor);

  // Left & Right studio walls
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(2, 42, 108), wallMat);
  leftWall.position.set(-53, 21, -102);
  leftWall.receiveShadow = true;
  group.add(leftWall);
  addBoxCollider(colliders, -53, 21, -102, 2, 42, 108, 'Studio Wall');

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(2, 42, 108), wallMat);
  rightWall.position.set(53, 21, -102);
  rightWall.receiveShadow = true;
  group.add(rightWall);
  addBoxCollider(colliders, 53, 21, -102, 2, 42, 108, 'Studio Wall');

  // Grand panoramic terrace divider into Miniature City at Z = -156
  // Huge open flying terrace: X ∈ [-24, +24], Y ∈ [0, 30]
  const terraceL = new THREE.Mesh(new THREE.BoxGeometry(30, 42, 2.5), wallMat);
  terraceL.position.set(-39, 21, -156);
  group.add(terraceL);
  addBoxCollider(colliders, -39, 21, -156, 30, 42, 2.5, 'Terrace Pillar');

  const terraceR = new THREE.Mesh(new THREE.BoxGeometry(30, 42, 2.5), wallMat);
  terraceR.position.set(39, 21, -156);
  group.add(terraceR);
  addBoxCollider(colliders, 39, 21, -156, 30, 42, 2.5, 'Terrace Pillar');

  const terraceTop = new THREE.Mesh(new THREE.BoxGeometry(48, 12, 2.5), wallMat);
  terraceTop.position.set(0, 36, -156);
  group.add(terraceTop);
  addBoxCollider(colliders, 0, 36, -156, 48, 12, 2.5, 'Terrace Header');

  // Sleek black steel terrace door frame + glowing brass terrace bollards welcoming you out
  const doorPostL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 30, 3.2), darkSteelMat);
  doorPostL.position.set(-24, 15, -156);
  const doorPostR = doorPostL.clone();
  doorPostR.position.x = 24;
  const doorBeam = new THREE.Mesh(new THREE.BoxGeometry(49.5, 1.4, 3.2), darkSteelMat);
  doorBeam.position.set(0, 30, -156);
  group.add(doorPostL, doorPostR, doorBeam);

  // Dark steel baseboard trim wrapping the studio walls
  const bbL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 108), darkSteelMat);
  bbL.position.set(-52.2, 0.8, -102);
  const bbR = bbL.clone();
  bbR.position.x = 52.2;
  group.add(bbL, bbR);

  // Framed architectural & origami posters along studio walls
  const addStudioPoster = (variant: 0 | 1 | 2, pos: [number, number, number], rotY: number) => {
    const pg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(11.4, 14.0, 0.7), darkSteelMat);
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(10.2, 12.8),
      new THREE.MeshStandardMaterial({ map: textures.wallPoster(variant), roughness: 0.72 })
    );
    art.position.z = 0.38;
    pg.add(frame, art);
    pg.position.set(pos[0], pos[1], pos[2]);
    pg.rotation.y = rotY;
    group.add(pg);
  };
  addStudioPoster(2, [-51.8, 22, -104], Math.PI * 0.5);
  addStudioPoster(0, [51.8, 22, -74], -Math.PI * 0.5);

  // Glowing brass terrace threshold bollards
  const bollardBulbMat = new THREE.MeshStandardMaterial({
    color: '#ffe8a8',
    emissive: '#ffbe5c',
    emissiveIntensity: 1.9,
    roughness: 0.25,
  });
  for (const bx of [-21.5, 21.5]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.82, 5.2, 12), darkSteelMat);
    post.position.set(bx, 2.6, -152.5);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.3, 12), bollardBulbMat);
    bulb.position.set(bx, 5.6, -152.5);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 0.45, 12), darkSteelMat);
    cap.position.set(bx, 6.45, -152.5);
    group.add(post, bulb, cap);
  }

  // Studio ceiling with glowing skylights & steel trusses
  const ceilingSideL = new THREE.Mesh(new THREE.BoxGeometry(34, 1.5, 108), wallMat);
  ceilingSideL.position.set(-36, 42.5, -102);
  const ceilingSideR = ceilingSideL.clone();
  ceilingSideR.position.x = 36;
  group.add(ceilingSideL, ceilingSideR);
  addBoxCollider(colliders, 0, 42.8, -102, 106, 1.5, 108, 'Studio Ceiling');

  const skylightMat = new THREE.MeshBasicMaterial({ color: '#e6f5ff' });
  const skylightShaftMat = createSunShaftMaterial();
  skylightShaftMat.uniforms.uColor.value.set('#e5f3ff');
  skylightShaftMat.uniforms.uOpacity.value = 0.08;
  shaderMaterials.push(skylightShaftMat);

  for (let sz = -68; sz >= -138; sz -= 34) {
    const skylight = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), skylightMat);
    skylight.rotation.x = Math.PI * 0.5;
    skylight.position.set(0, 41.9, sz);
    group.add(skylight);

    const truss = new THREE.Mesh(new THREE.BoxGeometry(104, 1.4, 1.4), darkSteelMat);
    truss.position.set(0, 40.5, sz - 17);
    group.add(truss);

    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(24, 36), skylightShaftMat);
    shaft.position.set(4, 24, sz);
    shaft.rotation.z = -0.18;
    group.add(shaft);
  }

  // Industrial hanging pendant lamps
  const pendantPositions: [number, number][] = [
    [-24, -76],
    [24, -92],
    [-22, -128],
    [22, -130],
  ];
  for (const [px, pz] of pendantPositions) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 11, 8), darkSteelMat);
    cord.position.set(px, 36.5, pz);
    const dome = new THREE.Mesh(
      new THREE.ConeGeometry(3.2, 2.4, 18, 1, true),
      new THREE.MeshStandardMaterial({ color: '#2b323b', roughness: 0.4, side: THREE.DoubleSide })
    );
    dome.position.set(px, 30.8, pz);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#fff5d6', emissive: '#ffcf70', emissiveIntensity: 2.2 })
    );
    bulb.position.set(px, 29.8, pz);
    group.add(cord, dome, bulb);
  }

  // 2. Giant Architect's Drafting Table with Blueprints (Left: X = -27, Z = -82)
  const draftGroup = new THREE.Group();
  draftGroup.position.set(-27, 0, -82);

  // Steel A-frame legs
  for (const lz of [-11, 11]) {
    const legA = new THREE.Mesh(new THREE.BoxGeometry(1.2, 13.5, 1.2), darkSteelMat);
    legA.position.set(-6, 6.5, lz);
    legA.rotation.z = -0.15;
    const legB = new THREE.Mesh(new THREE.BoxGeometry(1.2, 13.5, 1.2), darkSteelMat);
    legB.position.set(6, 6.5, lz);
    legB.rotation.z = 0.15;
    draftGroup.add(legA, legB);
  }

  // Tilted drafting surface + architectural blueprint sheet
  const boardPivot = new THREE.Group();
  boardPivot.position.set(0, 12.8, 0);
  boardPivot.rotation.z = -0.16;

  const board = new THREE.Mesh(new THREE.BoxGeometry(18, 1.1, 28), birchMat);
  board.castShadow = true;
  board.receiveShadow = true;
  boardPivot.add(board);

  const blueprint = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 20),
    new THREE.MeshStandardMaterial({ map: textures.blueprint(), roughness: 0.82 })
  );
  blueprint.rotation.x = -Math.PI * 0.5;
  blueprint.position.set(0, 0.62, 1);
  boardPivot.add(blueprint);

  // Rolled blueprint tubes on table edge
  for (let r = 0; r < 2; r++) {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 11, 14),
      new THREE.MeshStandardMaterial({ color: r === 0 ? '#2b6ea6' : '#f4efe6', roughness: 0.7 })
    );
    roll.rotation.z = Math.PI * 0.5;
    roll.position.set(-2 + r * 3, 1.4, -10.5);
    boardPivot.add(roll);
  }
  // Articulated brass architect lamp perched on drafting table
  const draftLamp = assets.clone('brass_desk_lamp');
  if (draftLamp) {
    draftLamp.position.set(-5.2, 0.55, -10.5);
    draftLamp.rotation.y = Math.PI * 0.82;
    draftLamp.scale.setScalar(0.95);
    boardPivot.add(draftLamp);
  }
  draftGroup.add(boardPivot);
  group.add(draftGroup);
  addBoxCollider(colliders, -27, 7, -82, 18.5, 14, 28, 'Drafting Table');

  // 3. Creative Studio Workstation + Glowing Ultrawide Monitor + Steaming Coffee Mug (Right: X = +28, Z = -94)
  const wsGroup = new THREE.Group();
  wsGroup.position.set(28, 0, -94);

  const wsTop = new THREE.Mesh(new THREE.BoxGeometry(18, 1.3, 30), birchMat);
  wsTop.position.set(0, 11.4, 0);
  wsTop.castShadow = true;
  wsTop.receiveShadow = true;
  wsGroup.add(wsTop);

  const drawerUnit = new THREE.Mesh(new THREE.BoxGeometry(15, 10.6, 9), darkSteelMat);
  drawerUnit.position.set(0.5, 5.3, -9.5);
  drawerUnit.castShadow = true;
  wsGroup.add(drawerUnit);

  const legFrame = new THREE.Mesh(new THREE.BoxGeometry(15, 10.8, 1.4), darkSteelMat);
  legFrame.position.set(0, 5.4, 13.5);
  wsGroup.add(legFrame);

  // Ultrawide glowing CAD monitor
  const monStand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.5, 3.6), darkSteelMat);
  monStand.position.set(4.5, 14.2, -1);
  const monFrame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8.2, 17.5), darkSteelMat);
  monFrame.position.set(3.8, 18.4, -1);
  monFrame.castShadow = true;
  const monScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(16.4, 7.2),
    new THREE.MeshStandardMaterial({
      map: textures.monitorScreen(),
      emissiveMap: textures.monitorScreen(),
      emissive: '#ffffff',
      emissiveIntensity: 0.72,
      roughness: 0.25,
    })
  );
  monScreen.rotation.y = -Math.PI * 0.5;
  monScreen.position.set(3.15, 18.4, -1);
  wsGroup.add(monStand, monFrame, monScreen);

  // Mechanical keyboard
  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 9.2), darkSteelMat);
  keyboard.position.set(-2.4, 12.3, -1);
  wsGroup.add(keyboard);

  // Sculpted Glazed Ceramic Coffee Mug on Cork Coaster (Blender GLB) emitting Steam Thermal!
  const glbMug = assets.clone('coffee_mug');
  if (glbMug) {
    glbMug.position.set(-4.5, 12.05, 9.5);
    glbMug.rotation.y = 0.65;
    glbMug.scale.setScalar(1.08);
    wsGroup.add(glbMug);
  }

  group.add(wsGroup);
  addBoxCollider(colliders, 28, 6, -94, 18, 12, 30, 'Studio Workstation');
  addBoxCollider(colliders, 31.8, 18.4, -95, 2.2, 8.8, 17.8, 'Ultrawide Monitor');

  // Steam thermal rising from the giant coffee mug!
  thermals.push({
    id: 'office_coffee_steam',
    position: new THREE.Vector3(23.5, 16, -84.5),
    radius: 6.5,
    height: 24,
    strength: 13.5,
    color: '#ffe6c7',
    label: 'Coffee Steam Updraft',
  });

  // 4. Open Industrial Fly-Through Shelving Divider (Center-left: X = -6, Z = -118)
  // Built with genuine open bays so the player can thread the needle right through!
  const shelfX = -6;
  const shelfZ = -118;
  const postXs = [-16, -6, 4];
  for (const px of postXs) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.0, 26, 5.2), darkSteelMat);
    post.position.set(shelfX + px, 13, shelfZ);
    post.castShadow = true;
    group.add(post);
    addBoxCollider(colliders, shelfX + px, 13, shelfZ, 1.2, 26, 5.2, 'Shelf Upright');
  }
  const shelfYs = [0.6, 12.2, 25.4];
  for (const sy of shelfYs) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(22, 0.9, 5.6), birchMat);
    plank.position.set(shelfX - 6, sy, shelfZ);
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
    addBoxCollider(colliders, shelfX - 6, sy, shelfZ, 22, 1.1, 5.6, 'Studio Shelf');
  }

  // Warm architectural LED strip illuminating the open fly-through shelf bay
  const bayLed = new THREE.Mesh(
    new THREE.BoxGeometry(18.5, 0.28, 0.55),
    new THREE.MeshStandardMaterial({
      color: '#fff4d4',
      emissive: '#ffd27a',
      emissiveIntensity: 1.8,
    })
  );
  bayLed.position.set(shelfX - 6, 24.75, shelfZ + 1.8);
  group.add(bayLed);

  // Colorful architectural binders tucked on lower shelf corner (leaving huge center bay open!)
  const binderColors = ['#4d908e', '#f3722c', '#f9c74f', '#577590'];
  for (let b = 0; b < 4; b++) {
    const binder = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 4.6, 4.2),
      new THREE.MeshStandardMaterial({ color: binderColors[b], roughness: 0.65 })
    );
    binder.position.set(shelfX - 14.2 + b * 1.45, 3.4, shelfZ);
    group.add(binder);
  }

  // 5. Two Giant Spinning Studio Desk Fans creating exhilarating Wind Tunnels!
  const buildDeskFan = (
    pos: THREE.Vector3,
    yaw: number,
    tunnelLen: number,
    id: string
  ) => {
    const fanGroup = new THREE.Group();
    fanGroup.position.copy(pos);
    fanGroup.rotation.y = yaw;

    // Forward direction of fan (+Z in local fan space rotated by yaw)
    // Note: Blender studio_fan.glb faces +Y in Blender -> -Z in Three.js, so rotate child PI around Y
    let rotorObj: THREE.Object3D | null = null;
    const glbFan = assets.clone('studio_fan');
    if (glbFan) {
      glbFan.rotation.y = Math.PI;
      fanGroup.add(glbFan);
      rotorObj = glbFan.getObjectByName('FanRotor') ?? null;
    } else {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 1.2, 18), darkSteelMat);
      base.position.y = 0.6;
      fanGroup.add(base);
    }

    group.add(fanGroup);
    addBoxCollider(colliders, pos.x, pos.y + 7.5, pos.z, 7.5, 15, 4.5, 'Studio Fan');

    const dir = new THREE.Vector3(Math.sin(yaw), 0.08, Math.cos(yaw)).normalize();
    const origin = pos.clone().add(new THREE.Vector3(0, 10.2, 0));

    windTunnels.push({
      id,
      origin,
      direction: dir,
      length: tunnelLen,
      radius: 6.4,
      strength: 18.5,
    });

    const streamRings: THREE.Mesh[] = [];
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#9ef5ee',
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let k = 0; k < 5; k++) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(3.6 + k * 0.35, 0.09, 8, 24), ringMat.clone());
      group.add(hoop);
      streamRings.push(hoop);
    }

    animatedUpdaters.push((time, dt) => {
      if (rotorObj) {
        rotorObj.rotation.z -= dt * 13.5;
      }
      streamRings.forEach((hoop, idx) => {
        const cycle = (time * 0.65 + idx / streamRings.length) % 1;
        const p = origin.clone().addScaledVector(dir, 2 + cycle * tunnelLen);
        hoop.position.copy(p);
        hoop.lookAt(p.clone().add(dir));
        const mat = hoop.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(cycle * Math.PI) * 0.35;
        const s = 0.75 + cycle * 0.65;
        hoop.scale.setScalar(s);
      });
    });
  };

  // Fan 1: shoots player forward down the center-right studio lane
  buildDeskFan(new THREE.Vector3(-38, 0, -64), Math.PI * 0.78, 38, 'office_fan_1');
  // Fan 2: blasts player exhilaratingly out through the panoramic terrace into the Miniature City!
  buildDeskFan(new THREE.Vector3(24, 2, -132), Math.PI * 1.15, 44, 'office_fan_2');

  // 6. Sculpted Botanical Monstera Plants (Blender GLB) in Terracotta Planters
  const plantLocations: [number, number, number, number][] = [
    [-42, 0, -56, 0.4],
    [42, 0, -62, 1.8],
    [-40, 0, -142, 2.5],
    [41, 0, -142, 0.9],
  ];
  for (const [px, py, pz, ry] of plantLocations) {
    const glbPlant = assets.clone('monstera_plant');
    if (glbPlant) {
      glbPlant.position.set(px, py, pz);
      glbPlant.rotation.y = ry;
      glbPlant.scale.setScalar(1.12);
      group.add(glbPlant);
    } else {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.5, 5.4, 14), terracottaMat);
      pot.position.set(px, py + 2.7, pz);
      group.add(pot);
    }
    addBoxCollider(colliders, px, 6.2, pz, 6.2, 12.4, 6.2, 'Studio Plant');
  }

  // 7. Architectural Corkboard Pin-Up Wall on right studio wall
  const cork = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 14, 26),
    new THREE.MeshStandardMaterial({ color: '#c49663', roughness: 0.95 })
  );
  cork.position.set(51.4, 20, -124);
  group.add(cork);

  const noteColors = ['#fff2a6', '#ffd0d0', '#c4f0e8', '#ffffff', '#d7e3fc'];
  for (let n = 0; n < 12; n++) {
    const note = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 3.2),
      new THREE.MeshStandardMaterial({ color: noteColors[n % noteColors.length], roughness: 0.85 })
    );
    note.rotation.y = -Math.PI * 0.5;
    note.position.set(50.9, 16.5 + Math.floor(n / 4) * 3.8, -133 + (n % 4) * 5.8);
    group.add(note);
  }

  // Lightweight baked contact-AO floor shadows under heavy studio furniture (zero-cost grounding!)
  const aoMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow(),
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const addOfficeAO = (x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), aoMat);
    m.rotation.x = -Math.PI * 0.5;
    m.position.set(x, 0.04, z);
    group.add(m);
  };
  addOfficeAO(-27, -82, 26, 36); // Drafting table
  addOfficeAO(28, -94, 26, 38);  // Workstation
  addOfficeAO(-12, -118, 28, 11); // Open bay shelving
  for (const [px, , pz] of plantLocations) {
    addOfficeAO(px, pz, 11, 11);
  }

  scene.add(group);
}
