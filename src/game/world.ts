import * as THREE from 'three';
import {
  createDumpsterMesh,
  createFoodTrayMesh,
  createPedestrianNpcModel,
  createRestaurantNpcModel,
  PedestrianNpcRig,
  RestaurantNpcRig,
} from './models';
import { ProceduralTextureSet } from './textures';
import { VehicleArchetype } from './types';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface CarSpawnDef {
  x: number;
  z: number;
  yaw: number;
  archetype: VehicleArchetype;
  color: number;
}

export interface AttackEntranceZone {
  x: number;
  z: number;
  radius: number;
  exitX: number;
  exitZ: number;
  buildingX: number;
  buildingZ: number;
}

export interface RestaurantZone {
  buildingX: number;
  buildingZ: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  counterX: number;
  counterZ: number;
  counterRadius: number;
  doorX: number;
  doorZ: number;
}

export interface WorldData {
  worldGroup: THREE.Group;
  colliders: ColliderBox[];
  playableLimit: number;
  carSpawns: CarSpawnDef[];
  enemySpawns: Array<{ x: number; z: number }>;
  barrelSpawns: Array<{ x: number; z: number }>;
  attackEntrance: AttackEntranceZone;
  attackPortalGlow: THREE.MeshBasicMaterial;
  restaurantZone: RestaurantZone;
  restaurantOrderGlow: THREE.MeshBasicMaterial;
  restaurantNpcs: RestaurantNpcRig[];
  pedestrians: PedestrianNpcRig[];
}

// Pure PS2 / RenderWare Lambert helper (zero modern PBR gloss, smooth vertex normals)
function rwMat(params: THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({
    flatShading: false,
    ...params,
  });
}

// Giant white Vinewood-style hillside 3D letters ("ДЫБЕНКО") in RenderWare style
function createHillsideVinewoodSign(): THREE.Group {
  const group = new THREE.Group();
  const letterMat = rwMat({
    color: 0xfefce8,
    emissive: 0xffe4b5,
    emissiveIntensity: 0.16,
  });
  const strutMat = rwMat({ color: 0x475569 });

  const glyphs: Record<string, string[]> = {
    Д: ['.###.', '.#.#.', '.#.#.', '.#.#.', '.#.#.', '#####', '#...#'],
    Ы: ['#...#', '#...#', '###.#', '#.#.#', '#.#.#', '###.#', '.....'],
    Б: ['#####', '#....', '####.', '#...#', '#...#', '####.', '.....'],
    Е: ['#####', '#....', '####.', '#....', '#....', '#####', '.....'],
    Н: ['#...#', '#...#', '#####', '#...#', '#...#', '#...#', '.....'],
    К: ['#...#', '#..#.', '###..', '#..#.', '#...#', '#...#', '.....'],
    О: ['.###.', '#...#', '#...#', '#...#', '#...#', '.###.', '.....'],
  };

  const word = 'ДЫБЕНКО';
  const cell = 1.65;
  const letterW = 5 * cell;
  const letterGap = 2.6;
  const totalW = word.length * letterW + (word.length - 1) * letterGap;
  const startX = -totalW * 0.5;
  const voxelGeo = new THREE.BoxGeometry(cell * 1.04, cell * 1.04, 0.9);
  const strutGeo = new THREE.BoxGeometry(0.45, 9.5, 0.45);

  for (let li = 0; li < word.length; li++) {
    const ch = word[li];
    const grid = glyphs[ch];
    if (!grid) continue;
    const baseX = startX + li * (letterW + letterGap);

    const strutL = new THREE.Mesh(strutGeo, strutMat);
    strutL.position.set(baseX + cell * 1.2, -3.5, -0.7);
    const strutR = new THREE.Mesh(strutGeo, strutMat);
    strutR.position.set(baseX + cell * 3.8, -3.5, -0.7);
    group.add(strutL, strutR);

    for (let r = 0; r < grid.length; r++) {
      const row = grid[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] !== '#') continue;
        const block = new THREE.Mesh(voxelGeo, letterMat);
        block.position.set(baseX + c * cell + cell * 0.5, (6 - r) * cell + cell * 0.5, 0);
        group.add(block);
      }
    }
  }

  return group;
}

export function buildCityWorld(textures: ProceduralTextureSet): WorldData {
  const worldGroup = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const playableLimit = 116;

  // 0. PS2 / RenderWare Winter Sunset Sky Dome
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(275, 18, 12),
    new THREE.MeshBasicMaterial({
      map: textures.skySunset,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  skyDome.position.set(0, 12, 0);
  worldGroup.add(skyDome);

  // 1. Pixelated PS2 Snow Ground extending cleanly to the horizon fog
  const groundMat = rwMat({ map: textures.groundTurf });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(580, 580), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // 2. Existing Dybenko Intersecting Asphalt Road Grid (double-yellow RenderWare lines + snow edges)
  const roadCoords = [-64, 0, 64];
  const roadWidth = 14;
  const roadLength = 236;

  const roadTexNS = textures.asphalt.clone();
  roadTexNS.wrapS = THREE.RepeatWrapping;
  roadTexNS.wrapT = THREE.RepeatWrapping;
  roadTexNS.repeat.set(1, 18);
  roadTexNS.magFilter = THREE.NearestFilter;
  roadTexNS.minFilter = THREE.NearestFilter;
  roadTexNS.generateMipmaps = false;
  roadTexNS.colorSpace = THREE.SRGBColorSpace;
  roadTexNS.needsUpdate = true;

  const roadTexEW = textures.asphalt.clone();
  roadTexEW.wrapS = THREE.RepeatWrapping;
  roadTexEW.wrapT = THREE.RepeatWrapping;
  roadTexEW.repeat.set(1, 18);
  roadTexEW.magFilter = THREE.NearestFilter;
  roadTexEW.minFilter = THREE.NearestFilter;
  roadTexEW.generateMipmaps = false;
  roadTexEW.colorSpace = THREE.SRGBColorSpace;
  roadTexEW.needsUpdate = true;

  const roadMatNS = rwMat({
    map: roadTexNS,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadMatEW = rwMat({
    map: roadTexEW,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const intersectionMat = rwMat({ color: 0x3b424c });

  roadCoords.forEach((coord) => {
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, roadLength), roadMatNS);
    ns.rotation.x = -Math.PI / 2;
    ns.position.set(coord, 0.025, 0);
    ns.receiveShadow = true;
    worldGroup.add(ns);

    const ew = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, roadLength), roadMatEW);
    ew.rotation.x = -Math.PI / 2;
    ew.rotation.z = Math.PI / 2;
    ew.position.set(0, 0.028, coord);
    ew.receiveShadow = true;
    worldGroup.add(ew);
  });

  roadCoords.forEach((rx) => {
    roadCoords.forEach((rz) => {
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth + 0.4, roadWidth + 0.4), intersectionMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(rx, 0.036, rz);
      pad.receiveShadow = true;
      worldGroup.add(pad);
    });
  });

  // 3. Raised Courtyard Sidewalk Pads with crisp RenderWare curbs (UNCHANGED map layout!)
  const sidewalkMat = rwMat({ map: textures.sidewalk });
  const curbMat = rwMat({ color: 0x8994a2 });

  const blockCenters = [
    [-32, -32],
    [32, -32],
    [-32, 32],
    [32, 32],
    [-92, -32],
    [-92, 32],
    [92, -32],
    [92, 32],
    [-32, -92],
    [32, -92],
    [-32, 92],
    [32, 92],
  ];

  blockCenters.forEach(([bx, bz]) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(46, 0.16, 46), [
      curbMat,
      curbMat,
      sidewalkMat,
      curbMat,
      curbMat,
      curbMat,
    ]);
    pad.position.set(bx, 0.08, bz);
    pad.receiveShadow = true;
    worldGroup.add(pad);
  });

  // Shared RenderWare Winter Architectural Materials (pure MeshLambertMaterial!)
  const roofSnowMat = rwMat({ color: 0xeaf2fa });
  const corniceMat = rwMat({ color: 0x9b644f });
  const concreteMat = rwMat({ color: 0x8893a0 });
  const sandstoneMat = rwMat({ color: 0xbac4cf });
  const doorMat = rwMat({ color: 0x2c333d });
  const steelMat = rwMat({ color: 0x38414d });
  const iceWaterMat = rwMat({
    color: 0xa5d8f3,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.14,
  });
  const woodTankMat = rwMat({ color: 0x7c5333 });

  const dybenkoBannerMats = textures.dybenkoBanners.map((tex) =>
    rwMat({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.14,
    })
  );
  const streetSignMat = rwMat({ map: textures.dybenkoStreetSign });
  const graffitiMats = textures.brickGraffiti.map((tex) => rwMat({ map: tex }));
  const shopSignMats = textures.shopSigns.map((tex) =>
    rwMat({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.14 })
  );

  // 4. EXISTING Dybenko Multi-Story Apartment Buildings restyled in pure PS2 / RenderWare!
  const buildingDefs: Array<{ x: number; z: number; w: number; d: number; h: number; style: number }> = [
    { x: -34, z: -34, w: 20, d: 14, h: 16, style: 0 },
    { x: 36, z: -36, w: 16, d: 18, h: 20, style: 1 },
    { x: -34, z: 34, w: 18, d: 18, h: 14, style: 2 },
    { x: 34, z: 34, w: 22, d: 14, h: 18, style: 3 },
    { x: -92, z: -34, w: 22, d: 18, h: 24, style: 1 },
    { x: -92, z: 34, w: 20, d: 22, h: 17, style: 0 },
    { x: 92, z: -34, w: 22, d: 20, h: 26, style: 2 },
    { x: 92, z: 34, w: 20, d: 20, h: 19, style: 3 },
    { x: -34, z: -92, w: 24, d: 16, h: 21, style: 3 },
    { x: 34, z: -92, w: 20, d: 18, h: 24, style: 0 },
    { x: -34, z: 92, w: 22, d: 16, h: 18, style: 1 },
    { x: 34, z: 92, w: 24, d: 16, h: 22, style: 2 },
  ];

  buildingDefs.forEach((b, idx) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, 0, b.z);

    const facadeTex = textures.buildingFacades[b.style % textures.buildingFacades.length];
    const facadeMat = rwMat({ map: facadeTex });

    const tower = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), facadeMat);
    tower.position.y = b.h * 0.5;
    tower.castShadow = true;
    tower.receiveShadow = true;
    bGroup.add(tower);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.5, 1.5, b.d + 0.5), concreteMat);
    plinth.position.y = 0.75;
    plinth.receiveShadow = true;
    bGroup.add(plinth);

    // RenderWare cornice + crisp snow-capped roof
    const roofCornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.75, 0.55, b.d + 0.75), corniceMat);
    roofCornice.position.y = b.h + 0.22;
    roofCornice.receiveShadow = true;
    bGroup.add(roofCornice);

    const roofSnowDeck = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.65, 0.38, b.d + 0.65), roofSnowMat);
    roofSnowDeck.position.y = b.h + 0.62;
    roofSnowDeck.receiveShadow = true;
    bGroup.add(roofSnowDeck);

    // Rooftop RenderWare AC penthouse + snow-capped wooden water tower
    const roofBox = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.32, 2.1, b.d * 0.3), concreteMat);
    roofBox.position.set(b.w * 0.14, b.h + 1.65, -b.d * 0.1);
    roofBox.castShadow = true;
    const roofBoxSnow = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.33, 0.24, b.d * 0.31), roofSnowMat);
    roofBoxSnow.position.set(b.w * 0.14, b.h + 2.8, -b.d * 0.1);
    bGroup.add(roofBox, roofBoxSnow);

    if (idx % 3 === 0) {
      const tankStand = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 1.8, 6), steelMat);
      tankStand.position.set(-b.w * 0.22, b.h + 1.5, b.d * 0.12);
      const tankBody = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 2.3, 8), woodTankMat);
      tankBody.position.set(-b.w * 0.22, b.h + 3.4, b.d * 0.12);
      const tankCone = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.15, 8), roofSnowMat);
      tankCone.position.set(-b.w * 0.22, b.h + 5.1, b.d * 0.12);
      bGroup.add(tankStand, tankBody, tankCone);
    }

    // Storefront entry canopy with snow cap, door & retro RenderWare shop sign on ground floor
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 1.9), corniceMat);
    canopy.position.set(0, 3.2, b.d * 0.5 + 0.9);
    const canopySnow = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.16, 1.95), roofSnowMat);
    canopySnow.position.set(0, 3.44, b.d * 0.5 + 0.9);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.7, 0.25), doorMat);
    door.position.set(0, 1.45, b.d * 0.5 + 0.12);
    bGroup.add(canopy, canopySnow, door);

    if (idx < 6) {
      const shopSign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 1.35),
        shopSignMats[idx % shopSignMats.length]
      );
      shopSign.position.set(0, 4.15, b.d * 0.5 + 0.15);
      bGroup.add(shopSign);
    }

    // Brick graffiti wall accent panel on lower side of the building (canvas-drawn 90s graffiti!)
    const grafPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 2.7),
      graffitiMats[idx % graffitiMats.length]
    );
    grafPanel.rotation.y = idx % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
    grafPanel.position.set(
      idx % 2 === 0 ? b.w * 0.5 + 0.08 : -b.w * 0.5 - 0.08,
      2.2,
      b.d * 0.1
    );
    bGroup.add(grafPanel);

    // Large DYBENKO facade banners
    const bannerMat = dybenkoBannerMats[idx % dybenkoBannerMats.length];
    const bw = Math.min(b.w - 2.2, 13);
    const bh = bw * 0.36;

    const frontBanner = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), bannerMat);
    frontBanner.position.set(0, b.h - bh * 0.78, b.d * 0.5 + 0.12);
    const backBanner = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), bannerMat);
    backBanner.rotation.y = Math.PI;
    backBanner.position.set(0, b.h - bh * 0.78, -b.d * 0.5 - 0.12);
    bGroup.add(frontBanner, backBanner);

    // Green street plaques ("УЛ. ДЫБЕНКО · GROVE ST 78")
    const sideSignL = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.05), streetSignMat);
    sideSignL.rotation.y = -Math.PI / 2;
    sideSignL.position.set(-b.w * 0.5 - 0.1, 4.3, b.d * 0.25);
    const sideSignR = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.05), streetSignMat);
    sideSignR.rotation.y = Math.PI / 2;
    sideSignR.position.set(b.w * 0.5 + 0.1, 4.3, -b.d * 0.25);
    bGroup.add(sideSignL, sideSignR);

    worldGroup.add(bGroup);

    colliders.push({
      minX: b.x - b.w * 0.5 - 0.3,
      maxX: b.x + b.w * 0.5 + 0.3,
      minZ: b.z - b.d * 0.5 - 0.3,
      maxZ: b.z + b.d * 0.5 + 0.3,
      height: b.h + 2,
    });
  });

  // 5. Overhead Road Arch Banners ("ДЫБЕНКО")
  const addRoadArchBanner = (x: number, z: number, rotY: number, bannerIndex: number) => {
    const arch = new THREE.Group();
    arch.position.set(x, 0, z);
    arch.rotation.y = rotY;

    const span = 15.6;
    const h = 7.4;
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, h, 6), steelMat);
    pL.position.set(-span * 0.5, h * 0.5, 0);
    pL.castShadow = true;
    const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, h, 6), steelMat);
    pR.position.set(span * 0.5, h * 0.5, 0);
    pR.castShadow = true;

    const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.8, 0.45, 0.45), steelMat);
    beam.position.set(0, h, 0);

    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.6, 0.35), steelMat);
    boardFrame.position.set(0, h + 1.2, 0);
    boardFrame.castShadow = true;

    const mat = dybenkoBannerMats[bannerIndex % dybenkoBannerMats.length];
    const faceA = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 3.35), mat);
    faceA.position.set(0, h + 1.2, 0.19);
    const faceB = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 3.35), mat);
    faceB.rotation.y = Math.PI;
    faceB.position.set(0, h + 1.2, -0.19);

    arch.add(pL, pR, beam, boardFrame, faceA, faceB);
    worldGroup.add(arch);
  };

  addRoadArchBanner(0, 26, 0, 0);
  addRoadArchBanner(0, -26, 0, 2);
  addRoadArchBanner(26, 0, Math.PI / 2, 1);
  addRoadArchBanner(-26, 0, Math.PI / 2, 3);
  addRoadArchBanner(0, -64, 0, 0);
  addRoadArchBanner(64, 0, Math.PI / 2, 2);

  // Roadside DYBENKO Billboards
  const addBillboard = (x: number, z: number, rotY: number, bannerIndex: number) => {
    const bb = new THREE.Group();
    bb.position.set(x, 0, z);
    bb.rotation.y = rotY;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 5.2, 6), steelMat);
    pole.position.y = 2.6;
    pole.castShadow = true;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.1, 0.32), steelMat);
    frame.position.y = 6.2;
    frame.castShadow = true;

    const mat = dybenkoBannerMats[bannerIndex % dybenkoBannerMats.length];
    const f1 = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.85), mat);
    f1.position.set(0, 6.2, 0.18);
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.85), mat);
    f2.rotation.y = Math.PI;
    f2.position.set(0, 6.2, -0.18);

    bb.add(pole, frame, f1, f2);
    worldGroup.add(bb);

    colliders.push({
      minX: x - 0.5,
      maxX: x + 0.5,
      minZ: z - 0.5,
      maxZ: z + 0.5,
      height: 8,
    });
  };

  addBillboard(-12, 19, 0.35, 0);
  addBillboard(12, 22, -0.4, 1);
  addBillboard(-12, -48, 2.6, 2);
  addBillboard(52, -14, -0.5, 3);
  addBillboard(-52, 14, 2.5, 0);
  addBillboard(14, -52, -0.35, 1);
  addBillboard(-14, 52, 0.35, 2);

  // 6. Central Roundabout Frozen Fountain Plaza at (0, 0) in RenderWare style
  const plazaGroup = new THREE.Group();
  const baseRim = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.1, 0.72, 12), sandstoneMat);
  baseRim.position.y = 0.36;
  baseRim.receiveShadow = true;

  const rimSnow = new THREE.Mesh(new THREE.CylinderGeometry(5.65, 5.75, 0.14, 12), roofSnowMat);
  rimSnow.position.y = 0.76;

  const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(4.95, 4.95, 0.18, 12), iceWaterMat);
  waterPool.position.y = 0.74;

  const fountainPedestal = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.65, 2.75), sandstoneMat);
  fountainPedestal.position.y = 1.95;
  fountainPedestal.castShadow = true;

  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((rot) => {
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.78), streetSignMat);
    plaque.rotation.y = rot;
    plaque.position.set(Math.sin(rot) * 1.4, 2.1, Math.cos(rot) * 1.4);
    plazaGroup.add(plaque);
  });

  const fountainBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.85, 0.6, 10), corniceMat);
  fountainBowl.position.y = 3.55;
  const bowlSnow = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.9, 0.16, 10), roofSnowMat);
  bowlSnow.position.y = 3.9;
  const fountainSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.62, 3.6, 6), sandstoneMat);
  fountainSpire.position.y = 5.45;
  fountainSpire.castShadow = true;

  const starTop = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    rwMat({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.4 })
  );
  starTop.position.y = 7.8;

  plazaGroup.add(baseRim, rimSnow, waterPool, fountainPedestal, fountainBowl, bowlSnow, fountainSpire, starTop);
  worldGroup.add(plazaGroup);

  colliders.push({
    minX: -5.5,
    maxX: 5.5,
    minZ: -5.5,
    maxZ: 5.5,
    height: 10,
  });

  // 7. LANDMARK BUILDING: "РЕЖИМ АТАКИ" (exact same position x = 18, z = -17, pure RenderWare Lambert)
  const abX = 18;
  const abZ = -17;
  const attackGroup = new THREE.Group();
  attackGroup.position.set(abX, 0, abZ);

  const bunkerWallMat = rwMat({ color: 0x3b2c38 });
  const purpleGangAccentMat = rwMat({ color: 0x7e22ce, emissive: 0x6b21a8, emissiveIntensity: 0.4 });
  const amberAccentMat = rwMat({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.45 });
  const attackSignMat = rwMat({
    map: textures.attackMainSign,
    emissive: 0xffffff,
    emissiveMap: textures.attackMainSign,
    emissiveIntensity: 0.35,
  });
  const attackDoorSignMat = rwMat({
    map: textures.attackDoorSign,
    emissive: 0xffffff,
    emissiveMap: textures.attackDoorSign,
    emissiveIntensity: 0.32,
  });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.2, 7.2, 2.2), bunkerWallMat);
  backWall.position.set(0, 3.6, -3.4);
  backWall.castShadow = true;
  backWall.receiveShadow = true;

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7.2, 9.0), bunkerWallMat);
  leftWall.position.set(-4.0, 3.6, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7.2, 9.0), bunkerWallMat);
  rightWall.position.set(4.0, 3.6, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;

  const upperLintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.4, 1.6), bunkerWallMat);
  upperLintel.position.set(0, 5.5, 3.7);
  upperLintel.castShadow = true;

  const attackRoof = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.7, 9.6), steelMat);
  attackRoof.position.set(0, 7.45, 0);
  attackRoof.castShadow = true;

  const attackRoofSnow = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.28, 9.4), roofSnowMat);
  attackRoofSnow.position.set(0, 7.9, 0);

  const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.36, 9.7), purpleGangAccentMat);
  roofStripe.position.set(0, 7.0, 0);

  const roofSignBack = new THREE.Mesh(new THREE.BoxGeometry(10.6, 3.8, 0.38), steelMat);
  roofSignBack.position.set(0, 9.8, 3.4);
  const roofSignFront = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 3.5), attackSignMat);
  roofSignFront.position.set(0, 9.8, 3.62);
  const roofSignRear = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 3.5), attackSignMat);
  roofSignRear.rotation.y = Math.PI;
  roofSignRear.position.set(0, 9.8, 3.18);

  const sideAttackSign = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.9), attackSignMat);
  sideAttackSign.rotation.y = -Math.PI / 2;
  sideAttackSign.position.set(-5.68, 5.0, 0);

  const doorHeaderSign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.8), attackDoorSignMat);
  doorHeaderSign.position.set(0, 5.3, 4.56);

  const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.9, 0.45), amberAccentMat);
  pLeft.position.set(-2.35, 1.95, 4.5);
  const pRight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.9, 0.45), amberAccentMat);
  pRight.position.set(2.35, 1.95, 4.5);

  const attackPortalGlow = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const portalCurtain = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.8), attackPortalGlow);
  portalCurtain.position.set(0, 1.9, 3.5);

  // Classic GTA:SA glowing red mission cylinder marker
  const triggerPad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.75, 1.4, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  triggerPad.position.set(0, 0.85, 4.2);

  const triggerBorder = new THREE.Mesh(
    new THREE.RingGeometry(1.65, 2.05, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
    })
  );
  triggerBorder.rotation.x = -Math.PI / 2;
  triggerBorder.position.set(0, 0.18, 4.2);

  attackGroup.add(
    backWall,
    leftWall,
    rightWall,
    upperLintel,
    attackRoof,
    attackRoofSnow,
    roofStripe,
    roofSignBack,
    roofSignFront,
    roofSignRear,
    sideAttackSign,
    doorHeaderSign,
    pLeft,
    pRight,
    portalCurtain,
    triggerPad,
    triggerBorder
  );
  worldGroup.add(attackGroup);

  colliders.push(
    { minX: abX - 5.7, maxX: abX + 5.7, minZ: abZ - 4.7, maxZ: abZ - 2.1, height: 10 },
    { minX: abX - 5.7, maxX: abX - 2.4, minZ: abZ - 4.6, maxZ: abZ + 4.6, height: 10 },
    { minX: abX + 2.4, maxX: abX + 5.7, minZ: abZ - 4.6, maxZ: abZ + 4.6, height: 10 }
  );

  const attackEntrance: AttackEntranceZone = {
    x: abX,
    z: abZ + 4.2,
    radius: 2.75,
    exitX: abX,
    exitZ: abZ + 8.6,
    buildingX: abX,
    buildingZ: abZ,
  };

  // 7B. ENTERABLE LANDMARK BUILDING: «ВКУСНО — И ТОЧКА» (exact same position x = -17.5, z = -18.5, RenderWare Lambert!)
  const vrX = -17.5;
  const vrZ = -18.5;
  const vrW = 13.6;
  const vrD = 11.0;
  const vrH = 5.4;
  const vkusnoGroup = new THREE.Group();
  vkusnoGroup.position.set(vrX, 0, vrZ);

  const vGreenWallMat = rwMat({ color: 0x103b26 });
  const vWarmWoodMat = rwMat({ color: 0x9a6437 });
  const vCreamWallMat = rwMat({ color: 0xede5d8 });
  const vOrangeMat = rwMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.22 });
  const vGlassMat = rwMat({
    color: 0xcbe8ff,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const vFloorMat = rwMat({ map: textures.vkusnoFloor });
  const vSignMat = rwMat({
    map: textures.vkusnoSign,
    emissive: 0xffffff,
    emissiveMap: textures.vkusnoSign,
    emissiveIntensity: 0.32,
  });
  const vMenuBoardMat = rwMat({
    map: textures.vkusnoMenuBoard,
    emissive: 0xffffff,
    emissiveMap: textures.vkusnoMenuBoard,
    emissiveIntensity: 0.4,
  });
  const vCounterTopMat = rwMat({ color: 0xf5f5f4 });
  const vPosScreenMat = rwMat({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.45 });
  const vSeatMat = rwMat({ color: 0xc2410c });
  const vLedStripMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });

  const vFloor = new THREE.Mesh(new THREE.BoxGeometry(vrW - 0.3, 0.08, vrD - 0.3), vFloorMat);
  vFloor.position.set(0, 0.18, 0);
  vFloor.receiveShadow = true;
  vkusnoGroup.add(vFloor);

  const vInteriorLight = new THREE.PointLight(0xffe6bd, 2.4, 18, 1.5);
  vInteriorLight.position.set(0, 4.4, 0.2);
  vkusnoGroup.add(vInteriorLight);

  const vBackWall = new THREE.Mesh(new THREE.BoxGeometry(vrW, vrH, 0.55), vGreenWallMat);
  vBackWall.position.set(0, vrH * 0.5, -vrD * 0.5 + 0.275);
  vBackWall.castShadow = true;
  vBackWall.receiveShadow = true;

  const vBackInner = new THREE.Mesh(new THREE.BoxGeometry(vrW - 0.9, vrH - 0.4, 0.08), vCreamWallMat);
  vBackInner.position.set(0, vrH * 0.5, -vrD * 0.5 + 0.58);

  const vLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, vrH, vrD), vGreenWallMat);
  vLeftWall.position.set(-vrW * 0.5 + 0.275, vrH * 0.5, 0);
  vLeftWall.castShadow = true;
  vLeftWall.receiveShadow = true;

  const vRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, vrH, vrD), vGreenWallMat);
  vRightWall.position.set(vrW * 0.5 - 0.275, vrH * 0.5, 0);
  vRightWall.castShadow = true;
  vRightWall.receiveShadow = true;

  const frontWingW = (vrW - 4.2) * 0.5;
  const frontLeftBase = new THREE.Mesh(new THREE.BoxGeometry(frontWingW, 1.05, 0.42), vGreenWallMat);
  frontLeftBase.position.set(-vrW * 0.5 + frontWingW * 0.5, 0.525, vrD * 0.5 - 0.21);
  const frontRightBase = new THREE.Mesh(new THREE.BoxGeometry(frontWingW, 1.05, 0.42), vGreenWallMat);
  frontRightBase.position.set(vrW * 0.5 - frontWingW * 0.5, 0.525, vrD * 0.5 - 0.21);

  const frontLeftGlass = new THREE.Mesh(new THREE.BoxGeometry(frontWingW - 0.3, 2.85, 0.1), vGlassMat);
  frontLeftGlass.position.set(-vrW * 0.5 + frontWingW * 0.5, 2.48, vrD * 0.5 - 0.21);
  const frontRightGlass = new THREE.Mesh(new THREE.BoxGeometry(frontWingW - 0.3, 2.85, 0.1), vGlassMat);
  frontRightGlass.position.set(vrW * 0.5 - frontWingW * 0.5, 2.48, vrD * 0.5 - 0.21);

  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(vrW, 1.5, 0.5), vGreenWallMat);
  frontHeader.position.set(0, vrH - 0.75, vrD * 0.5 - 0.25);
  const entryCanopy = new THREE.Mesh(new THREE.BoxGeometry(vrW + 0.9, 0.28, 1.85), vWarmWoodMat);
  entryCanopy.position.set(0, 4.05, vrD * 0.5 + 0.72);
  entryCanopy.castShadow = true;

  const doorColL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.0, 0.46), vOrangeMat);
  doorColL.position.set(-2.15, 2.0, vrD * 0.5 - 0.21);
  const doorColR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.0, 0.46), vOrangeMat);
  doorColR.position.set(2.15, 2.0, vrD * 0.5 - 0.21);

  const vRoof = new THREE.Mesh(new THREE.BoxGeometry(vrW + 0.6, 0.52, vrD + 0.6), vGreenWallMat);
  vRoof.position.set(0, vrH + 0.24, 0);
  vRoof.castShadow = true;
  const vRoofDeck = new THREE.Mesh(new THREE.BoxGeometry(vrW + 0.35, 0.24, vrD + 0.35), roofSnowMat);
  vRoofDeck.position.set(0, vrH + 0.58, 0);
  const vRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(vrW + 0.72, 0.26, vrD + 0.72), vOrangeMat);
  vRoofTrim.position.set(0, vrH - 0.08, 0);

  [-5.2, 5.2].forEach((px) => {
    const planter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 1.1), sandstoneMat);
    planter.position.set(px, 0.45, vrD * 0.5 + 0.85);
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), rwMat({ color: 0x2a543f }));
    shrub.position.set(px, 1.0, vrD * 0.5 + 0.85);
    const shrubSnow = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.35, 6), roofSnowMat);
    shrubSnow.position.set(px, 1.38, vrD * 0.5 + 0.85);
    vkusnoGroup.add(planter, shrub, shrubSnow);
  });

  [-2.6, 2.6].forEach((lx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, vrD - 2.4), vLedStripMat);
    strip.position.set(lx, vrH - 0.08, 0);
    vkusnoGroup.add(strip);
  });

  const vSignBox = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.7, 0.36), vGreenWallMat);
  vSignBox.position.set(0, vrH + 2.35, vrD * 0.5 - 0.6);
  const vSignFront = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 3.45), vSignMat);
  vSignFront.position.set(0, vrH + 2.35, vrD * 0.5 - 0.4);
  const vSignBack = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 3.45), vSignMat);
  vSignBack.rotation.y = Math.PI;
  vSignBack.position.set(0, vrH + 2.35, vrD * 0.5 - 0.8);

  const vSideSign = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.85), vSignMat);
  vSideSign.rotation.y = Math.PI / 2;
  vSideSign.position.set(vrW * 0.5 + 0.05, 3.25, 0);

  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.05, 1.15), vWarmWoodMat);
  counterBase.position.set(0, 0.72, -2.55);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(7.35, 0.12, 1.3), vCounterTopMat);
  counterTop.position.set(0, 1.28, -2.55);
  const counterStripe = new THREE.Mesh(new THREE.BoxGeometry(7.26, 0.16, 0.06), vOrangeMat);
  counterStripe.position.set(0, 0.72, -1.96);

  [-1.65, 1.65].forEach((cx) => {
    const posStand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.16), steelMat);
    posStand.position.set(cx, 1.44, -2.42);
    const posScreen = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.06), vPosScreenMat);
    posScreen.position.set(cx, 1.62, -2.44);
    posScreen.rotation.x = -0.22;
    vkusnoGroup.add(posStand, posScreen);
  });
  const counterTrayL = createFoodTrayMesh();
  counterTrayL.position.set(-0.45, 1.34, -2.28);
  const counterTrayR = createFoodTrayMesh();
  counterTrayR.position.set(0.6, 1.34, -2.28);
  vkusnoGroup.add(counterTrayL, counterTrayR);

  const menuBoard = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 2.35), vMenuBoardMat);
  menuBoard.position.set(0, 3.55, -vrD * 0.5 + 0.68);

  const restaurantOrderGlow = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const orderPad = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.1), restaurantOrderGlow);
  orderPad.rotation.x = -Math.PI / 2;
  orderPad.position.set(0, 0.23, -0.75);
  const orderPadFrame = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.36, 14),
    new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide })
  );
  orderPadFrame.rotation.x = -Math.PI / 2;
  orderPadFrame.position.set(0, 0.24, -0.75);

  vkusnoGroup.add(
    vBackWall,
    vBackInner,
    vLeftWall,
    vRightWall,
    frontLeftBase,
    frontRightBase,
    frontLeftGlass,
    frontRightGlass,
    frontHeader,
    entryCanopy,
    doorColL,
    doorColR,
    vRoof,
    vRoofDeck,
    vRoofTrim,
    vSignBox,
    vSignFront,
    vSignBack,
    vSideSign,
    counterBase,
    counterTop,
    counterStripe,
    menuBoard,
    orderPad,
    orderPadFrame
  );

  const tablePositions: Array<[number, number]> = [
    [-4.65, 2.2],
    [-4.65, -0.8],
    [4.65, 2.2],
    [4.65, -0.8],
  ];
  tablePositions.forEach(([tx, tz]) => {
    const tableGroup = new THREE.Group();
    tableGroup.position.set(tx, 0.22, tz);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.78, 6), steelMat);
    leg.position.y = 0.39;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 1.05), vWarmWoodMat);
    top.position.y = 0.8;
    top.castShadow = true;
    top.receiveShadow = true;

    [-0.86, 0.86].forEach((cz) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.52), vSeatMat);
      seat.position.set(0, 0.48, cz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.08), vSeatMat);
      back.position.set(0, 0.72, cz + (cz > 0 ? 0.22 : -0.22));
      const cLeg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.44), steelMat);
      cLeg.position.set(0, 0.23, cz);
      tableGroup.add(seat, back, cLeg);
    });

    const tray = createFoodTrayMesh();
    tray.position.set(0, 0.84, 0);
    tableGroup.add(leg, top, tray);
    vkusnoGroup.add(tableGroup);
  });

  // Animated RenderWare Cashiers & Visitors inside «Вкусно — и точка»
  const restaurantNpcs: RestaurantNpcRig[] = [];

  const cashierSpecs: Array<{ x: number; z: number; hair: number; phase: number }> = [
    { x: -1.65, z: -3.75, hair: 0x3b2618, phase: 0.4 },
    { x: 1.65, z: -3.75, hair: 0x1e1b18, phase: 2.1 },
  ];
  cashierSpecs.forEach((c) => {
    const npc = createRestaurantNpcModel('cashier', 0x14532d, c.hair, c.phase);
    npc.root.position.set(c.x, 0.22, c.z);
    npc.root.rotation.y = 0;
    vkusnoGroup.add(npc.root);
    restaurantNpcs.push(npc);
  });

  const seatedVisitorSpecs: Array<{ x: number; z: number; yaw: number; shirt: number; hair: number; phase: number }> = [
    { x: -4.65, z: 3.06, yaw: Math.PI, shirt: 0x15803d, hair: 0x5c3d24, phase: 0.8 },
    { x: -4.65, z: -1.66, yaw: 0, shirt: 0xd97706, hair: 0x1e293b, phase: 1.9 },
    { x: 4.65, z: 3.06, yaw: Math.PI, shirt: 0x2563eb, hair: 0x78350f, phase: 3.2 },
    { x: 4.65, z: -1.66, yaw: 0, shirt: 0x0d9488, hair: 0x27272a, phase: 4.5 },
  ];
  seatedVisitorSpecs.forEach((v) => {
    const npc = createRestaurantNpcModel('visitor_seated', v.shirt, v.hair, v.phase);
    npc.root.position.set(v.x, 0.22, v.z);
    npc.root.rotation.y = v.yaw;
    vkusnoGroup.add(npc.root);
    restaurantNpcs.push(npc);
  });

  const standingVisitorSpecs: Array<{ x: number; z: number; yaw: number; shirt: number; hair: number; phase: number }> = [
    { x: -2.4, z: -0.35, yaw: Math.PI * 0.92, shirt: 0x166534, hair: 0x451a03, phase: 1.2 },
    { x: 2.55, z: 0.55, yaw: -Math.PI * 0.82, shirt: 0xb45309, hair: 0x1c1917, phase: 2.8 },
  ];
  standingVisitorSpecs.forEach((v) => {
    const npc = createRestaurantNpcModel('visitor_standing', v.shirt, v.hair, v.phase);
    npc.root.position.set(v.x, 0.22, v.z);
    npc.root.rotation.y = v.yaw;
    vkusnoGroup.add(npc.root);
    restaurantNpcs.push(npc);
  });

  worldGroup.add(vkusnoGroup);

  colliders.push(
    { minX: vrX - vrW * 0.5 - 0.1, maxX: vrX + vrW * 0.5 + 0.1, minZ: vrZ - vrD * 0.5 - 0.1, maxZ: vrZ - vrD * 0.5 + 0.65, height: vrH + 2 },
    { minX: vrX - vrW * 0.5 - 0.1, maxX: vrX - vrW * 0.5 + 0.65, minZ: vrZ - vrD * 0.5, maxZ: vrZ + vrD * 0.5, height: vrH + 2 },
    { minX: vrX + vrW * 0.5 - 0.65, maxX: vrX + vrW * 0.5 + 0.1, minZ: vrZ - vrD * 0.5, maxZ: vrZ + vrD * 0.5, height: vrH + 2 },
    { minX: vrX - vrW * 0.5, maxX: vrX - 2.1, minZ: vrZ + vrD * 0.5 - 0.55, maxZ: vrZ + vrD * 0.5 + 0.15, height: vrH + 2 },
    { minX: vrX + 2.1, maxX: vrX + vrW * 0.5, minZ: vrZ + vrD * 0.5 - 0.55, maxZ: vrZ + vrD * 0.5 + 0.15, height: vrH + 2 },
    { minX: vrX - 3.7, maxX: vrX + 3.7, minZ: vrZ - vrD * 0.5, maxZ: vrZ - 1.85, height: 2.2 },
    { minX: vrX - 5.6, maxX: vrX - 3.7, minZ: vrZ - 2.2, maxZ: vrZ + 3.5, height: 1.6 },
    { minX: vrX + 3.7, maxX: vrX + 5.6, minZ: vrZ - 2.2, maxZ: vrZ + 3.5, height: 1.6 }
  );

  const restaurantZone: RestaurantZone = {
    buildingX: vrX,
    buildingZ: vrZ,
    minX: vrX - vrW * 0.5 + 0.5,
    maxX: vrX + vrW * 0.5 - 0.5,
    minZ: vrZ - vrD * 0.5 + 0.5,
    maxZ: vrZ + vrD * 0.5 - 0.3,
    counterX: vrX,
    counterZ: vrZ - 0.75,
    counterRadius: 2.4,
    doorX: vrX,
    doorZ: vrZ + vrD * 0.5 + 1.4,
  };

  // 8. Streetlights, Tactical Snow-Capped Barriers & RenderWare Sidewalk Dumpsters
  const poleMat = rwMat({ color: 0x4b5563 });
  const lampGlowMat = rwMat({ color: 0xfff3d6, emissive: 0xf59e0b, emissiveIntensity: 1.4 });

  const lampSpots: Array<[number, number, number]> = [
    [-9.5, -24, 0],
    [9.5, -24, Math.PI],
    [-9.5, 24, 0],
    [9.5, 24, Math.PI],
    [-24, -9.5, Math.PI / 2],
    [24, -9.5, Math.PI / 2],
    [-24, 9.5, -Math.PI / 2],
    [24, 9.5, -Math.PI / 2],
    [-54, -24, 0],
    [54, -24, Math.PI],
    [-54, 24, 0],
    [54, 24, Math.PI],
  ];

  lampSpots.forEach(([lx, lz, rot]) => {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    lamp.rotation.y = rot;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.0, 6), poleMat);
    pole.position.y = 3.5;
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), poleMat);
    arm.position.set(0.85, 6.85, 0);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.28), lampGlowMat);
    bulb.position.set(1.55, 6.72, 0);
    lamp.add(pole, arm, bulb);
    worldGroup.add(lamp);
  });

  // RenderWare Street Dumpsters tucked along alleys & building edges
  const dumpsterSpots: Array<[number, number, number]> = [
    [-22.5, 34, Math.PI / 2],
    [21.5, 34, -Math.PI / 2],
    [-26, -24, 0],
    [26, -24, Math.PI],
    [-44, 20, Math.PI / 2],
    [44, -20, -Math.PI / 2],
  ];
  dumpsterSpots.forEach(([dx, dz, rot]) => {
    const dmp = createDumpsterMesh(textures);
    dmp.position.set(dx, 0.16, dz);
    dmp.rotation.y = rot;
    worldGroup.add(dmp);
    colliders.push({
      minX: dx - 0.95,
      maxX: dx + 0.95,
      minZ: dz - 0.85,
      maxZ: dz + 0.85,
      height: 1.4,
    });
  });

  const coverSpots: Array<[number, number, number, number]> = [
    [18, 16, 4.4, 0.9],
    [-18, 16, 0.9, 4.4],
    [-48, -16, 4.2, 0.9],
    [48, 16, 4.2, 0.9],
  ];
  coverSpots.forEach(([cx, cz, cw, cd]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(cw, 1.12, cd), concreteMat);
    wall.position.set(cx, 0.56, cz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    const yellowStripe = new THREE.Mesh(
      new THREE.BoxGeometry(cw + 0.04, 0.16, cd + 0.04),
      rwMat({ color: 0xeab308 })
    );
    yellowStripe.position.set(cx, 0.9, cz);
    const snowCap = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.08, 0.16, cd + 0.08), roofSnowMat);
    snowCap.position.set(cx, 1.18, cz);
    worldGroup.add(wall, yellowStripe, snowCap);
    colliders.push({
      minX: cx - cw * 0.5,
      maxX: cx + cw * 0.5,
      minZ: cz - cd * 0.5,
      maxZ: cz + cd * 0.5,
      height: 1.3,
    });
  });

  // 9. Instanced Low-Poly Snow-Dusted Winter Pines (pure RenderWare MeshLambertMaterial)
  const treePositions: Array<{ x: number; z: number; s: number }> = [];
  const boulevardTrees: Array<[number, number]> = [
    [-10.4, 10.5],
    [10.4, 10.5],
    [-10.4, 34],
    [10.4, 34],
    [-10.4, -34],
    [10.4, -34],
    [-10.4, -52],
    [10.4, -52],
    [-10.4, 52],
    [10.4, 52],
    [34, -10.4],
    [34, 10.4],
    [-34, -10.4],
    [-34, 10.4],
    [-18, -36],
    [-46, -18],
    [48, -18],
    [-18, 36],
    [-46, 18],
    [18, 36],
    [46, 18],
    [-48, -48],
    [48, -48],
    [-48, 48],
    [48, 48],
  ];
  boulevardTrees.forEach(([x, z], idx) =>
    treePositions.push({ x, z, s: 0.85 + (idx % 4) * 0.1 })
  );

  for (let i = 0; i < 165; i++) {
    const angle = (i / 165) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
    const dist = 123 + Math.random() * 62;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    treePositions.push({ x, z, s: 1.0 + Math.random() * 0.72 });
  }

  const count = treePositions.length;
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6),
    rwMat({ color: 0x4b3626 }),
    count
  );
  const foliageLowInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.0, 3.6, 6),
    rwMat({ color: 0x264b3b }),
    count
  );
  const foliageTopInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.48, 3.0, 6),
    rwMat({ color: 0xe6eff8 }),
    count
  );

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, 1.1 * tp.s, tp.z);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.scale.setScalar(tp.s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, 3.4 * tp.s, tp.z);
    dummy.updateMatrix();
    foliageLowInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, 5.2 * tp.s, tp.z);
    dummy.updateMatrix();
    foliageTopInst.setMatrixAt(idx, dummy.matrix);

    const tint = 0.88 + (idx % 7) * 0.035;
    color.setRGB(0.16 * tint, 0.32 * tint, 0.25 * tint);
    foliageLowInst.setColorAt(idx, color);
  });

  trunkInst.castShadow = true;
  foliageLowInst.castShadow = true;
  foliageTopInst.castShadow = true;
  trunkInst.computeBoundingSphere();
  foliageLowInst.computeBoundingSphere();
  foliageTopInst.computeBoundingSphere();
  worldGroup.add(trunkInst, foliageLowInst, foliageTopInst);

  // 9B. Snow-Covered Low-Poly Distant Hills + Giant Hillside «ДЫБЕНКО» Sign
  const hillMatA = rwMat({ color: 0xdbe7f4 });
  const hillMatB = rwMat({ color: 0xc1d3e6 });
  const hillSpecs: Array<[number, number, number, number, number]> = [
    [-55, -172, 54, 34, 0],
    [0, -178, 68, 40, 1],
    [58, -172, 56, 36, 0],
    [-125, -155, 50, 28, 1],
    [125, -155, 52, 30, 0],
    [-178, -60, 52, 26, 0],
    [-182, 42, 56, 24, 1],
    [178, -48, 54, 28, 1],
    [182, 55, 52, 25, 0],
    [-70, 182, 58, 22, 1],
    [64, 182, 58, 24, 0],
  ];
  hillSpecs.forEach(([hx, hz, radius, height, matIdx]) => {
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 7),
      matIdx === 0 ? hillMatA : hillMatB
    );
    hill.position.set(hx, height * 0.42, hz);
    hill.rotation.y = hx * 0.05;
    worldGroup.add(hill);
  });

  const vinewoodSign = createHillsideVinewoodSign();
  vinewoodSign.position.set(0, 19.5, -146);
  worldGroup.add(vinewoodSign);

  // Perimeter highway guardrails
  const railMat = rwMat({ color: 0x9aa6b4 });
  const railLen = playableLimit * 2;
  [
    [0, -playableLimit, railLen, 0.35],
    [0, playableLimit, railLen, 0.35],
    [-playableLimit, 0, 0.35, railLen],
    [playableLimit, 0, 0.35, railLen],
  ].forEach(([rx, rz, rw, rd]) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.72, rd), railMat);
    rail.position.set(rx, 0.52, rz);
    worldGroup.add(rail);
  });

  // 9C. 8 Walking PS2 / RenderWare Sidewalk Pedestrians patrolling the Dybenko sidewalks!
  const pedestrianRoutes: Array<{ waypoints: Array<{ x: number; z: number }>; speed: number }> = [
    // South-West block sidewalk loop
    {
      waypoints: [
        { x: -11.5, z: 12 },
        { x: -11.5, z: 52 },
        { x: -52, z: 52 },
        { x: -52, z: 12 },
      ],
      speed: 2.0,
    },
    {
      waypoints: [
        { x: -52, z: 12 },
        { x: -52, z: 52 },
        { x: -11.5, z: 52 },
        { x: -11.5, z: 12 },
      ],
      speed: 1.85,
    },
    // South-East block sidewalk loop
    {
      waypoints: [
        { x: 11.5, z: 12 },
        { x: 52, z: 12 },
        { x: 52, z: 52 },
        { x: 11.5, z: 52 },
      ],
      speed: 2.1,
    },
    {
      waypoints: [
        { x: 52, z: 52 },
        { x: 11.5, z: 52 },
        { x: 11.5, z: 12 },
        { x: 52, z: 12 },
      ],
      speed: 1.75,
    },
    // North-West block outer sidewalk (skirting around Vkusno i Tochka)
    {
      waypoints: [
        { x: -11.5, z: -10.5 },
        { x: -52, z: -10.5 },
        { x: -52, z: -52 },
        { x: -11.5, z: -52 },
      ],
      speed: 1.95,
    },
    {
      waypoints: [
        { x: -52, z: -52 },
        { x: -11.5, z: -52 },
        { x: -11.5, z: -10.5 },
        { x: -52, z: -10.5 },
      ],
      speed: 2.05,
    },
    // North-East block outer sidewalk (skirting around Attack building)
    {
      waypoints: [
        { x: 11.5, z: -10.5 },
        { x: 11.5, z: -52 },
        { x: 52, z: -52 },
        { x: 52, z: -10.5 },
      ],
      speed: 1.9,
    },
    {
      waypoints: [
        { x: 52, z: -10.5 },
        { x: 11.5, z: -10.5 },
        { x: 11.5, z: -52 },
        { x: 52, z: -52 },
      ],
      speed: 2.15,
    },
  ];

  const pedestrians: PedestrianNpcRig[] = pedestrianRoutes.map((route, idx) => {
    const npc = createPedestrianNpcModel(textures, idx, route.waypoints, route.speed);
    const start = route.waypoints[0];
    npc.root.position.set(start.x, 0.16, start.z);
    worldGroup.add(npc.root);
    return npc;
  });

  // 10. Drivable GTA:SA Low-Poly Cars parked across Dybenko
  const carSpawns: CarSpawnDef[] = [
    { x: 2.4, z: 16.5, yaw: Math.PI * 0.86, archetype: 'sedan', color: 0x166534 },
    { x: -11.5, z: 11, yaw: Math.PI, archetype: 'coupe', color: 0xea580c },
    { x: -4.2, z: -42, yaw: Math.PI * 0.5, archetype: 'suv', color: 0xb91c1c },
    { x: 64, z: 18, yaw: Math.PI, archetype: 'sedan', color: 0x7e22ce },
    { x: -64, z: -20, yaw: 0, archetype: 'coupe', color: 0xfacc15 },
    { x: 24, z: 64, yaw: -Math.PI * 0.5, archetype: 'suv', color: 0xc29b61 },
  ];

  const enemySpawns = [
    { x: 0, z: -38 },
    { x: 38, z: 0 },
    { x: -38, z: 0 },
    { x: 0, z: 44 },
    { x: 64, z: -32 },
    { x: -64, z: 32 },
    { x: 46, z: -64 },
    { x: -46, z: 64 },
    { x: 64, z: 54 },
    { x: -64, z: -54 },
  ];

  const barrelSpawns = [
    { x: -12, z: 14 },
    { x: 14, z: 14 },
    { x: -24, z: 14 },
    { x: 0, z: -26 },
    { x: 32, z: -6 },
    { x: -32, z: 6 },
    { x: 56, z: -20 },
    { x: -56, z: 20 },
  ];

  return {
    worldGroup,
    colliders,
    playableLimit,
    carSpawns,
    enemySpawns,
    barrelSpawns,
    attackEntrance,
    attackPortalGlow,
    restaurantZone,
    restaurantOrderGlow,
    restaurantNpcs,
    pedestrians,
  };
}
