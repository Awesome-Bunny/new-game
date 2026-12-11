import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { VehicleArchetype, WeaponId } from './types';

export interface HeroRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponPivot: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  muzzleFlash: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
}

export interface EnemyRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  rightArm: THREE.Group;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hitFlashMaterials: THREE.MeshLambertMaterial[];
}

export interface VehicleRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  wheelPivotsFront: THREE.Group[];
  wheelsAll: THREE.Group[];
  driverBust: THREE.Group;
  brakeLights: THREE.MeshLambertMaterial;
  exhaustFlame: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  archetype: VehicleArchetype;
  name: string;
  halfWidth: number;
  halfLength: number;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  maxHealth: number;
}

export interface RestaurantNpcRig {
  root: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  role: 'cashier' | 'visitor_seated' | 'visitor_standing';
  phase: number;
}

export interface PedestrianNpcRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  waypoints: Array<{ x: number; z: number }>;
  currentWp: number;
  speed: number;
  walkPhase: number;
}

// Helper: Pure PS2 / RenderWare Lambert material (zero modern PBR gloss, smooth vertex normals)
function rwMat(params: THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({
    flatShading: false,
    ...params,
  });
}

// Sculpted PS2 / RenderWare low-poly head preserving the user's photo face, glasses & grey ushanka
function createUshankaHead(textures: ProceduralTextureSet, scale = 1): THREE.Group {
  const headGroup = new THREE.Group();

  const skinMat = rwMat({ color: 0xd9ae94 });
  const faceMat = rwMat({ map: textures.characterFace });
  const hairMat = rwMat({ color: 0x6b523e });
  const furMat = rwMat({ map: textures.fur, color: 0x808a96 });
  const glassesFrameMat = rwMat({ color: 0x1e2530 });
  const glassLensMat = rwMat({
    color: 0xcbe4ff,
    transparent: true,
    opacity: 0.3,
  });

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 6), skinMat);
  neck.position.y = 0.04;
  headGroup.add(neck);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.42, 0.38), [
    skinMat,
    skinMat,
    hairMat,
    skinMat,
    faceMat,
    hairMat,
  ]);
  headMesh.position.y = 0.27;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.12, 6), skinMat);
  jaw.position.set(0, 0.1, 0.02);
  headGroup.add(jaw);

  const earGeo = new THREE.BoxGeometry(0.05, 0.11, 0.07);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(0.2, 0.26, 0);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(-0.2, 0.26, 0);
  headGroup.add(earL, earR);

  const hairTufts = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.12, 0.34), hairMat);
  hairTufts.position.set(0, 0.35, -0.02);
  headGroup.add(hairTufts);

  // Rectangular glasses
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.3, 0.2);
  const makeLensFrame = (xOff: number) => {
    const g = new THREE.Group();
    g.position.x = xOff;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.014, 0.016), glassesFrameMat);
    topBar.position.y = 0.042;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.012, 0.016), glassesFrameMat);
    botBar.position.y = -0.042;
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.09, 0.016), glassesFrameMat);
    leftBar.position.x = -0.064;
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.09, 0.016), glassesFrameMat);
    rightBar.position.x = 0.064;
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.076), glassLensMat);
    g.add(topBar, botBar, leftBar, rightBar, lens);
    return g;
  };
  glassesGroup.add(makeLensFrame(-0.088), makeLensFrame(0.088));
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.016), glassesFrameMat);
  bridge.position.y = 0.02;
  glassesGroup.add(bridge);
  headGroup.add(glassesGroup);

  // Fluffy low-poly Grey Ushanka
  const ushankaGroup = new THREE.Group();
  ushankaGroup.position.set(0, 0.44, -0.01);

  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.275, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62),
    furMat
  );
  crown.scale.set(1.06, 0.88, 1.05);
  crown.position.y = 0.01;
  crown.castShadow = true;
  ushankaGroup.add(crown);

  const frontCuff = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.21, 0.15), furMat);
  frontCuff.position.set(0, 0.07, 0.185);
  frontCuff.rotation.x = -0.14;
  frontCuff.castShadow = true;
  ushankaGroup.add(frontCuff);

  const earFlapGeo = new THREE.BoxGeometry(0.13, 0.25, 0.31);
  const leftFlap = new THREE.Mesh(earFlapGeo, furMat);
  leftFlap.position.set(-0.26, 0.04, 0.01);
  leftFlap.rotation.z = 0.12;
  leftFlap.castShadow = true;

  const rightFlap = new THREE.Mesh(earFlapGeo, furMat);
  rightFlap.position.set(0.26, 0.04, 0.01);
  rightFlap.rotation.z = -0.12;
  rightFlap.castShadow = true;

  const backFlap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.21, 0.12), furMat);
  backFlap.position.set(0, 0.02, -0.21);
  backFlap.castShadow = true;

  ushankaGroup.add(leftFlap, rightFlap, backFlap);
  headGroup.add(ushankaGroup);

  headGroup.scale.setScalar(scale);
  return headGroup;
}

function createWeaponMeshes(): Record<WeaponId, THREE.Group> {
  const gunMetal = rwMat({ color: 0x2f353f });
  const darkGrip = rwMat({ color: 0x1b1817 });
  const woodMat = rwMat({ color: 0x854d27 });
  const chromeMat = rwMat({ color: 0xa4aebc });

  // 1. 9mm Pistol
  const pistol = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.34), gunMetal);
  pSlide.position.set(0, 0.04, 0.14);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.17, 0.095), darkGrip);
  pGrip.position.set(0, -0.06, 0.02);
  pGrip.rotation.x = 0.22;
  const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.08, 6), chromeMat);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.05, 0.32);
  pistol.add(pSlide, pGrip, pBarrel);

  // 2. AK-47
  const rifle = new THREE.Group();
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.115, 0.42), gunMetal);
  rBody.position.set(0, 0.03, 0.16);
  const rHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.09, 0.26), woodMat);
  rHandguard.position.set(0, 0.03, 0.48);
  const rStock = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.125, 0.3), woodMat);
  rStock.position.set(0, -0.01, -0.17);
  rStock.rotation.x = 0.08;
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.34, 6), gunMetal);
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.04, 0.72);
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.26, 0.09), gunMetal);
  rMag.position.set(0, -0.12, 0.28);
  rMag.rotation.x = 0.28;
  const rGrip = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.15, 0.078), woodMat);
  rGrip.position.set(0, -0.08, 0.05);
  rGrip.rotation.x = 0.25;
  rifle.add(rBody, rHandguard, rStock, rBarrel, rMag, rGrip);

  // 3. Sawed-off Shotgun
  const shotgun = new THREE.Group();
  const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.105, 0.28), woodMat);
  sStock.position.set(0, -0.02, -0.08);
  sStock.rotation.x = 0.25;
  const sFore = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.078, 0.32), woodMat);
  sFore.position.set(0, 0.01, 0.32);
  const sBarrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.56, 6), gunMetal);
  sBarrelL.rotation.x = Math.PI / 2;
  sBarrelL.position.set(-0.023, 0.05, 0.38);
  const sBarrelR = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.56, 6), gunMetal);
  sBarrelR.rotation.x = Math.PI / 2;
  sBarrelR.position.set(0.023, 0.05, 0.38);
  shotgun.add(sStock, sFore, sBarrelL, sBarrelR);

  return { pistol, rifle, shotgun };
}

// Helper for tapered PS2 / RenderWare leg (baggy denim/cargo + high-top sneaker)
function buildSaLeg(
  xOff: number,
  pantsMat: THREE.Material,
  shoeMat: THREE.Material,
  soleMat: THREE.Material
): THREE.Group {
  const leg = new THREE.Group();
  leg.position.set(xOff, 0.84, 0);

  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.42, 6), pantsMat);
  thigh.position.y = -0.21;
  thigh.scale.set(1.05, 1, 1.15);
  thigh.castShadow = true;

  const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.082, 0.32, 6), pantsMat);
  calf.position.y = -0.56;
  calf.castShadow = true;

  const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.29), shoeMat);
  shoe.position.set(0, -0.75, 0.05);
  shoe.castShadow = true;

  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.04, 0.305), soleMat);
  sole.position.set(0, -0.815, 0.05);

  leg.add(thigh, calf, shoe, sole);
  return leg;
}

// Helper for angular PS2 / RenderWare arm (slightly blocky shoulder, tapered forearm, hand)
function buildSaArm(
  xOff: number,
  sleeveMat: THREE.Material,
  forearmMat: THREE.Material,
  skinMat: THREE.Material,
  shoulderY = 1.48
): THREE.Group {
  const arm = new THREE.Group();
  arm.position.set(xOff, shoulderY, 0);

  const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.17, 0.19), sleeveMat);
  const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.28, 6), sleeveMat);
  upperArm.position.y = -0.15;
  upperArm.castShadow = true;

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.25, 6), forearmMat);
  forearm.position.y = -0.4;
  forearm.castShadow = true;

  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.115, 0.115), skinMat);
  hand.position.y = -0.56;

  arm.add(shoulder, upperArm, forearm, hand);
  return arm;
}

// HERO MODEL: User's Ushanka Character built in pure PS2 / RenderWare Lambert low-poly style
export function createHeroModel(textures: ProceduralTextureSet): HeroRig {
  const root = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  const hoodieMat = rwMat({ color: 0x20252d });
  const groveTrimMat = rwMat({ color: 0x16803c });
  const jeansMat = rwMat({ map: textures.denimJeans });
  const beltMat = rwMat({ color: 0x18181b });
  const sneakerMat = rwMat({ color: 0xf1f5f9 });
  const soleMat = rwMat({ color: 0x1e293b });
  const stringMat = rwMat({ color: 0xf8fafc });
  const skinMat = rwMat({ color: 0xd9ae94 });

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const leftLeg = buildSaLeg(0.14, jeansMat, sneakerMat, soleMat);
  const rightLeg = buildSaLeg(-0.14, jeansMat, sneakerMat, soleMat);
  bodyGroup.add(leftLeg, rightLeg);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.2, 6), jeansMat);
  pelvis.scale.set(1.15, 1, 0.76);
  pelvis.position.y = 0.86;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.06, 6), beltMat);
  belt.scale.set(1.16, 1, 0.78);
  belt.position.y = 0.95;
  bodyGroup.add(pelvis, belt);

  // Angular PS2 V-shaped torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.22, 0.62, 6), hoodieMat);
  torso.scale.set(1.15, 1, 0.72);
  torso.position.y = 1.26;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.17, 0.05), groveTrimMat);
  pocket.position.set(0, 1.07, 0.185);
  const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.075, 6, 10), hoodieMat);
  hoodCollar.rotation.x = Math.PI / 2;
  hoodCollar.position.set(0, 1.56, -0.04);
  hoodCollar.castShadow = true;
  bodyGroup.add(pocket, hoodCollar);

  const stringGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.24, 5);
  const sL = new THREE.Mesh(stringGeo, stringMat);
  sL.position.set(0.065, 1.41, 0.19);
  const sR = new THREE.Mesh(stringGeo, stringMat);
  sR.position.set(-0.065, 1.41, 0.19);
  bodyGroup.add(sL, sR);

  const headGroup = createUshankaHead(textures, 1.0);
  headGroup.position.set(0, 1.56, 0);
  bodyGroup.add(headGroup);

  const leftArm = buildSaArm(0.37, hoodieMat, hoodieMat, skinMat, 1.48);
  const rightArm = buildSaArm(-0.37, hoodieMat, hoodieMat, skinMat, 1.48);
  rightArm.rotation.x = -Math.PI * 0.44;
  leftArm.rotation.x = -Math.PI * 0.18;

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.56, 0.06);
  weaponPivot.rotation.x = Math.PI * 0.44;
  rightArm.add(weaponPivot);

  const weaponMeshes = createWeaponMeshes();
  weaponPivot.add(weaponMeshes.pistol, weaponMeshes.rifle, weaponMeshes.shotgun);
  weaponMeshes.rifle.visible = false;
  weaponMeshes.shotgun.visible = false;

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xfff08a })
  );
  muzzleFlash.position.set(0, 0.05, 0.72);
  muzzleFlash.visible = false;
  weaponPivot.add(muzzleFlash);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.05, 0.85);
  weaponPivot.add(muzzlePoint);

  bodyGroup.add(leftArm, rightArm);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponPivot,
    weaponMeshes,
    muzzleFlash,
    muzzlePoint,
  };
}

// WALKING SIDEWALK PEDESTRIAN NPC (PS2 / RenderWare low-poly civilian strolling Dybenko sidewalks!)
export function createPedestrianNpcModel(
  textures: ProceduralTextureSet,
  variantIdx: number,
  waypoints: Array<{ x: number; z: number }>,
  speed: number
): PedestrianNpcRig {
  const root = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  const skinPalette = [0xd8a682, 0x9a6646, 0xc68c64, 0x7c4e32];
  const hairPalette = [0x1c1917, 0x452c1e, 0x27272a, 0x5c3d24];
  const skinColor = skinPalette[variantIdx % skinPalette.length];
  const hairColor = hairPalette[variantIdx % hairPalette.length];

  const skinMat = rwMat({ color: skinColor });
  const faceTex = textures.npcFaces[variantIdx % textures.npcFaces.length];
  const faceMat = rwMat({ map: faceTex });
  const hairMat = rwMat({ color: hairColor });
  const shirtTex = textures.npcShirts[variantIdx % textures.npcShirts.length];
  const shirtMat = rwMat({ map: shirtTex });
  const pantsMat = rwMat({
    map: textures.denimJeans,
    color: variantIdx % 3 === 0 ? 0xffffff : variantIdx % 3 === 1 ? 0x9ca3af : 0xb8a382,
  });
  const shoeMat = rwMat({ color: variantIdx % 2 === 0 ? 0xf8fafc : 0x262626 });
  const soleMat = rwMat({ color: 0x18181b });

  const leftLeg = buildSaLeg(0.135, pantsMat, shoeMat, soleMat);
  const rightLeg = buildSaLeg(-0.135, pantsMat, shoeMat, soleMat);
  root.add(leftLeg, rightLeg);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.18, 6), pantsMat);
  pelvis.scale.set(1.12, 1, 0.74);
  pelvis.position.y = 0.85;
  root.add(pelvis);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.62, 6), shirtMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.y = 1.25;
  torso.castShadow = true;
  root.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.11, 6), skinMat);
  neck.position.y = 1.58;
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.33), [
    skinMat,
    skinMat,
    hairMat,
    skinMat,
    faceMat,
    hairMat,
  ]);
  skull.position.y = 1.79;
  skull.castShadow = true;
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.11, 0.35), hairMat);
  hairTop.position.set(0, 1.96, -0.01);
  root.add(neck, skull, hairTop);

  // Optional 90s winter beanie on alternating sidewalk pedestrians!
  if (variantIdx % 2 === 0) {
    const beanieMat = rwMat({ color: variantIdx % 4 === 0 ? 0x15803d : 0x334155 });
    const beanie = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.15, 7), beanieMat);
    beanie.position.set(0, 2.02, 0);
    root.add(beanie);
  }

  const isLongSleeve = variantIdx % 2 === 1;
  const leftArm = buildSaArm(0.34, shirtMat, isLongSleeve ? shirtMat : skinMat, skinMat, 1.47);
  const rightArm = buildSaArm(-0.34, shirtMat, isLongSleeve ? shirtMat : skinMat, skinMat, 1.47);
  root.add(leftArm, rightArm);

  return {
    root,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    waypoints,
    currentWp: 1 % waypoints.length,
    speed,
    walkPhase: variantIdx * 1.3,
  };
}

// ENEMIES: Authentic PS2 / RenderWare GTA: San Andreas Rival Gangsters (Purple Ballas & Gold Vagos)
export function createEnemyModel(textures: ProceduralTextureSet, isHeavy: boolean): EnemyRig {
  const root = new THREE.Group();
  const scale = isHeavy ? 1.16 : 1.0;

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25 * scale, 1.25 * scale),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  const isVagos = !isHeavy && Math.random() < 0.35;
  const gangColor = isHeavy ? 0x581c87 : isVagos ? 0xca8a04 : 0x7e22ce;
  const accentColor = isHeavy ? 0xfacc15 : isVagos ? 0xfef08a : 0xd8b4fe;

  const jerseyMat = rwMat({ color: gangColor });
  const accentMat = rwMat({ color: accentColor });
  const pantsMat = rwMat({
    map: textures.denimJeans,
    color: isVagos ? 0xc8b48c : 0x5c606a,
  });
  const skinMat = rwMat({ color: isVagos ? 0xc8956e : 0x8d5b3e });
  const faceMat = rwMat({ map: textures.npcFaces[isVagos ? 2 : 1] });
  const shoeMat = rwMat({ color: 0xf8fafc });
  const soleMat = rwMat({ color: 0x18181b });
  const goldMat = rwMat({ color: 0xfbbf24 });
  const gunMat = rwMat({ color: 0x22262e });

  const bodyGroup = new THREE.Group();
  bodyGroup.scale.setScalar(scale);
  root.add(bodyGroup);

  const leftLeg = buildSaLeg(0.14, pantsMat, shoeMat, soleMat);
  const rightLeg = buildSaLeg(-0.14, pantsMat, shoeMat, soleMat);
  bodyGroup.add(leftLeg, rightLeg);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.2, 6), pantsMat);
  pelvis.scale.set(1.12, 1, 0.75);
  pelvis.position.y = 0.86;
  bodyGroup.add(pelvis);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.24, 0.64, 6), jerseyMat);
  torso.scale.set(1.14, 1, 0.74);
  torso.position.y = 1.26;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 5, 10), goldMat);
  chain.position.set(0, 1.46, 0.14);
  chain.rotation.x = 0.55;
  bodyGroup.add(chain);

  if (isHeavy) {
    const vest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.27, 0.46, 6),
      rwMat({ color: 0x1c1917 })
    );
    vest.scale.set(1.15, 1, 0.78);
    vest.position.y = 1.28;
    vest.castShadow = true;
    bodyGroup.add(vest);
  } else {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.36), accentMat);
    stripe.position.y = 1.32;
    bodyGroup.add(stripe);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 6), skinMat);
  neck.position.y = 1.59;
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.34), [
    skinMat,
    skinMat,
    skinMat,
    skinMat,
    faceMat,
    skinMat,
  ]);
  skull.position.y = 1.8;
  skull.castShadow = true;

  const bandana = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.37), jerseyMat);
  bandana.position.y = 1.94;
  const bandanaKnot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.12), jerseyMat);
  bandanaKnot.position.set(0, 1.92, -0.22);
  bodyGroup.add(neck, skull, bandana, bandanaKnot);

  const leftArm = buildSaArm(0.36, jerseyMat, skinMat, skinMat, 1.48);
  leftArm.rotation.x = -0.3;

  const rightArm = buildSaArm(-0.36, jerseyMat, skinMat, skinMat, 1.48);
  const enemyGun = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.48), gunMat);
  enemyGun.position.set(0, -0.54, 0.22);
  rightArm.add(enemyGun);
  rightArm.rotation.x = -Math.PI * 0.44;
  bodyGroup.add(leftArm, rightArm);

  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 2.38 * scale, 0);
  const bgBar = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.11),
    new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.DoubleSide })
  );
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.89, 0.07),
    new THREE.MeshBasicMaterial({ color: isHeavy ? 0xf59e0b : 0xef4444, side: THREE.DoubleSide })
  );
  hpBarFill.position.z = 0.008;
  hpBarGroup.add(bgBar, hpBarFill);
  root.add(hpBarGroup);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    rightArm,
    hpBarFill,
    hpBarGroup,
    hitFlashMaterials: [jerseyMat, accentMat],
  };
}

// VEHICLES: Pure PS2 / RenderWare Low-Poly GTA:SA Classics (Lambert lighting, zero modern clearcoat)
export function createCarModel(
  archetype: VehicleArchetype,
  textures: ProceduralTextureSet,
  paintColorHex: number
): VehicleRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const specs = {
    sedan: {
      name: 'Гринвуд Лоурайдер',
      w: 2.08,
      l: 4.55,
      h: 0.68,
      cabinW: 1.78,
      cabinL: 2.15,
      cabinH: 0.58,
      cabinZ: -0.18,
      wheelR: 0.36,
      wheelZ: 1.44,
      maxSpeed: 29,
      accel: 24,
      turnSpeed: 2.5,
      maxHealth: 220,
    },
    suv: {
      name: 'Ранчер 4x4',
      w: 2.22,
      l: 4.48,
      h: 0.88,
      cabinW: 1.92,
      cabinL: 2.45,
      cabinH: 0.72,
      cabinZ: -0.25,
      wheelR: 0.45,
      wheelZ: 1.38,
      maxSpeed: 25,
      accel: 21,
      turnSpeed: 2.25,
      maxHealth: 340,
    },
    coupe: {
      name: 'Инфернус 99',
      w: 2.2,
      l: 4.6,
      h: 0.6,
      cabinW: 1.76,
      cabinL: 1.9,
      cabinH: 0.48,
      cabinZ: -0.22,
      wheelR: 0.36,
      wheelZ: 1.48,
      maxSpeed: 37,
      accel: 32,
      turnSpeed: 2.8,
      maxHealth: 190,
    },
  }[archetype];

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(specs.w * 1.45, specs.l * 1.25),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const paintMat = rwMat({ color: paintColorHex });
  const twoToneRoofMat = rwMat({ color: archetype === 'sedan' ? 0xf5ebd6 : paintColorHex });
  const trimMat = rwMat({ color: 0x1e232b });
  const chromeMat = rwMat({ color: 0xd5dee8 });
  const whitewallMat = rwMat({ color: 0xf1f5f9 });
  const glassMat = rwMat({
    color: 0x203142,
    transparent: true,
    opacity: 0.58,
  });
  const tireMat = rwMat({ color: 0x1a1d22 });
  const headlightMat = rwMat({ color: 0xfff8dc, emissive: 0xffe49e, emissiveIntensity: 0.9 });
  const brakeLights = rwMat({ color: 0x991b1b, emissive: 0xdc2626, emissiveIntensity: 0.45 });
  const plateMat = rwMat({ map: textures.licensePlate });

  const bodyBaseY = specs.wheelR + specs.h * 0.44;

  const hull = new THREE.Mesh(new THREE.BoxGeometry(specs.w, specs.h, specs.l), paintMat);
  hull.position.y = bodyBaseY;
  hull.castShadow = true;
  hull.receiveShadow = true;
  chassisGroup.add(hull);

  const sideChrome = new THREE.Mesh(new THREE.BoxGeometry(specs.w + 0.04, 0.07, specs.l - 0.2), chromeMat);
  sideChrome.position.set(0, bodyBaseY - 0.02, 0);
  chassisGroup.add(sideChrome);

  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(specs.w * 0.66, specs.h * 0.44, 0.08),
    archetype === 'sedan' ? chromeMat : trimMat
  );
  grille.position.set(0, bodyBaseY + 0.02, specs.l * 0.5 + 0.02);
  chassisGroup.add(grille);

  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(specs.w + 0.1, 0.22, 0.18),
    archetype === 'coupe' ? paintMat : chromeMat
  );
  frontBumper.position.set(0, bodyBaseY - specs.h * 0.34, specs.l * 0.5 + 0.07);
  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(specs.w + 0.1, 0.22, 0.18),
    archetype === 'coupe' ? paintMat : chromeMat
  );
  rearBumper.position.set(0, bodyBaseY - specs.h * 0.34, -specs.l * 0.5 - 0.07);
  chassisGroup.add(frontBumper, rearBumper);

  const plateGeo = new THREE.PlaneGeometry(0.56, 0.14);
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, bodyBaseY - 0.15, specs.l * 0.5 + 0.165);
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.rotation.y = Math.PI;
  rearPlate.position.set(0, bodyBaseY - 0.15, -specs.l * 0.5 - 0.165);
  chassisGroup.add(frontPlate, rearPlate);

  const cabinBottomY = bodyBaseY + specs.h * 0.5;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(specs.cabinW, 0.1, specs.cabinL), twoToneRoofMat);
  roof.position.set(0, cabinBottomY + specs.cabinH, specs.cabinZ);
  roof.castShadow = true;
  chassisGroup.add(roof);

  const pillarGeo = new THREE.BoxGeometry(0.11, specs.cabinH, 0.11);
  const px = specs.cabinW * 0.5 - 0.06;
  const pzF = specs.cabinZ + specs.cabinL * 0.5 - 0.06;
  const pzR = specs.cabinZ - specs.cabinL * 0.5 + 0.06;
  [
    [px, pzF],
    [-px, pzF],
    [px, pzR],
    [-px, pzR],
  ].forEach(([x, z]) => {
    const pillar = new THREE.Mesh(pillarGeo, paintMat);
    pillar.position.set(x, cabinBottomY + specs.cabinH * 0.5, z);
    pillar.castShadow = true;
    chassisGroup.add(pillar);
  });

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(specs.cabinW - 0.14, specs.cabinH - 0.08, 0.04),
    glassMat
  );
  windshield.position.set(0, cabinBottomY + specs.cabinH * 0.5, pzF + 0.03);
  const rearGlass = new THREE.Mesh(
    new THREE.BoxGeometry(specs.cabinW - 0.14, specs.cabinH - 0.08, 0.04),
    glassMat
  );
  rearGlass.position.set(0, cabinBottomY + specs.cabinH * 0.5, pzR - 0.03);
  chassisGroup.add(windshield, rearGlass);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(specs.cabinW - 0.18, 0.22, 0.4), trimMat);
  dash.position.set(0, cabinBottomY + 0.06, pzF - 0.2);
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 5, 10), trimMat);
  steeringWheel.position.set(0.38, cabinBottomY + 0.2, pzF - 0.42);
  steeringWheel.rotation.x = 0.45;
  chassisGroup.add(dash, steeringWheel);

  const driverBust = new THREE.Group();
  const driverTorso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.3), rwMat({ color: 0x20252d }));
  driverTorso.position.y = 0.12;
  const driverHead = createUshankaHead(textures, 0.88);
  driverHead.position.y = 0.22;
  driverBust.add(driverTorso, driverHead);
  driverBust.position.set(0.38, cabinBottomY - 0.06, specs.cabinZ - 0.02);
  driverBust.visible = false;
  chassisGroup.add(driverBust);

  const hlGeo = new THREE.BoxGeometry(0.38, 0.18, 0.07);
  const hlL = new THREE.Mesh(hlGeo, headlightMat);
  hlL.position.set(specs.w * 0.34, bodyBaseY + 0.05, specs.l * 0.5 + 0.02);
  const hlR = new THREE.Mesh(hlGeo, headlightMat);
  hlR.position.set(-specs.w * 0.34, bodyBaseY + 0.05, specs.l * 0.5 + 0.02);

  const tlL = new THREE.Mesh(hlGeo, brakeLights);
  tlL.position.set(specs.w * 0.34, bodyBaseY + 0.05, -specs.l * 0.5 - 0.02);
  const tlR = new THREE.Mesh(hlGeo, brakeLights);
  tlR.position.set(-specs.w * 0.34, bodyBaseY + 0.05, -specs.l * 0.5 - 0.02);
  chassisGroup.add(hlL, hlR, tlL, tlR);

  if (archetype === 'suv') {
    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(specs.w * 0.72, 0.42, 0.1), chromeMat);
    bullbar.position.set(0, bodyBaseY + 0.04, specs.l * 0.5 + 0.18);
    const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 10), tireMat);
    spareTire.rotation.x = Math.PI / 2;
    spareTire.position.set(0, bodyBaseY + 0.16, -specs.l * 0.5 - 0.16);
    chassisGroup.add(bullbar, spareTire);
  } else if (archetype === 'coupe') {
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(specs.w + 0.06, 0.07, 0.32), trimMat);
    wingBlade.position.set(0, bodyBaseY + specs.h * 0.5 + 0.36, -specs.l * 0.5 + 0.25);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.16), trimMat);
    strutL.position.set(0.62, bodyBaseY + specs.h * 0.5 + 0.18, -specs.l * 0.5 + 0.25);
    const strutR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.16), trimMat);
    strutR.position.set(-0.62, bodyBaseY + specs.h * 0.5 + 0.18, -specs.l * 0.5 + 0.25);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, specs.l - 0.06), rwMat({ color: 0xf8fafc }));
    stripe.position.set(0, bodyBaseY + specs.h * 0.5 + 0.012, 0);
    chassisGroup.add(wingBlade, strutL, strutR, stripe);
  }

  [-specs.w * 0.3, specs.w * 0.3].forEach((exX) => {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.26, 6), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(exX, bodyBaseY - specs.h * 0.36, -specs.l * 0.5 - 0.1);
    chassisGroup.add(exhaust);
  });

  const exhaustFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.85, 6),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
  );
  exhaustFlame.rotation.x = -Math.PI / 2;
  exhaustFlame.position.set(-specs.w * 0.3, bodyBaseY - specs.h * 0.36, -specs.l * 0.5 - 0.62);
  exhaustFlame.visible = false;
  chassisGroup.add(exhaustFlame);

  const wheelPivotsFront: THREE.Group[] = [];
  const wheelsAll: THREE.Group[] = [];
  const wx = specs.w * 0.5 - 0.04;

  const wheelPositions: Array<[number, number, boolean]> = [
    [wx, specs.wheelZ, true],
    [-wx, specs.wheelZ, true],
    [wx, -specs.wheelZ, false],
    [-wx, -specs.wheelZ, false],
  ];

  wheelPositions.forEach(([x, z, isFront]) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(x, specs.wheelR, z);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(specs.wheelR, specs.wheelR, 0.3, 10), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;

    if (archetype === 'sedan') {
      const whitewall = new THREE.Mesh(
        new THREE.CylinderGeometry(specs.wheelR * 0.78, specs.wheelR * 0.78, 0.31, 10),
        whitewallMat
      );
      whitewall.rotation.z = Math.PI / 2;
      spinGroup.add(whitewall);
    }

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(specs.wheelR * 0.56, specs.wheelR * 0.56, 0.32, 8),
      chromeMat
    );
    rim.rotation.z = Math.PI / 2;

    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, specs.wheelR * 0.92, 0.075), trimMat);

    spinGroup.add(tire, rim, spoke);
    steerPivot.add(spinGroup);
    root.add(steerPivot);

    if (isFront) wheelPivotsFront.push(steerPivot);
    wheelsAll.push(spinGroup);
  });

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0.6, cabinBottomY + 0.32, 0.35);
  chassisGroup.add(muzzlePoint);

  return {
    root,
    chassisGroup,
    wheelPivotsFront,
    wheelsAll,
    driverBust,
    brakeLights,
    exhaustFlame,
    muzzlePoint,
    archetype,
    name: specs.name,
    halfWidth: specs.w * 0.52,
    halfLength: specs.l * 0.52,
    maxSpeed: specs.maxSpeed,
    accel: specs.accel,
    turnSpeed: specs.turnSpeed,
    maxHealth: specs.maxHealth,
  };
}

export function createBarrelMesh(): THREE.Group {
  const g = new THREE.Group();
  const barrelMat = rwMat({ color: 0xc81e1e });
  const bandMat = rwMat({ color: 0xfacc15 });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.24, 10), barrelMat);
  cyl.position.y = 0.62;
  cyl.castShadow = true;
  cyl.receiveShadow = true;
  const band1 = new THREE.Mesh(new THREE.CylinderGeometry(0.435, 0.435, 0.14, 10), bandMat);
  band1.position.y = 0.86;
  const band2 = new THREE.Mesh(new THREE.CylinderGeometry(0.435, 0.435, 0.14, 10), bandMat);
  band2.position.y = 0.38;
  g.add(cyl, band1, band2);
  return g;
}

// Low-Poly RenderWare Street Dumpster prop
export function createDumpsterMesh(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = rwMat({ map: textures.dumpsterMetal });
  const lidMat = rwMat({ color: 0x1e242b });
  const snowMat = rwMat({ color: 0xeaf2fa });

  const bin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.12, 1.05), bodyMat);
  bin.position.y = 0.56;
  bin.castShadow = true;
  bin.receiveShadow = true;

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.1, 1.12), lidMat);
  lid.position.y = 1.16;
  lid.rotation.x = 0.06;

  const snow = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 1.04), snowMat);
  snow.position.y = 1.24;
  snow.rotation.x = 0.06;

  g.add(bin, lid, snow);
  return g;
}

export function createPickupMesh(kind: 'health' | 'ammo' | 'money'): THREE.Group {
  const g = new THREE.Group();

  const haloColor = kind === 'money' ? 0x22c55e : kind === 'health' ? 0xef4444 : 0xf59e0b;
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.68, 12),
    new THREE.MeshBasicMaterial({
      color: haloColor,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  g.add(halo);

  if (kind === 'money') {
    const billMat = rwMat({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.45 });
    const bandMat = rwMat({ color: 0xfde047, emissive: 0xd97706, emissiveIntensity: 0.45 });
    const stackLower = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.38), billMat);
    stackLower.position.y = 0.65;
    stackLower.castShadow = true;

    const stackUpper = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.16, 0.36), billMat);
    stackUpper.position.set(0.04, 0.82, 0.02);
    stackUpper.rotation.y = 0.24;
    stackUpper.castShadow = true;

    const bandLower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.4), bandMat);
    bandLower.position.y = 0.65;

    const bandUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.38), bandMat);
    bandUpper.position.set(0.04, 0.82, 0.02);
    bandUpper.rotation.y = 0.24;

    g.add(stackLower, stackUpper, bandLower, bandUpper);
    return g;
  }

  const baseColor = kind === 'health' ? 0xef4444 : 0xf59e0b;
  const crateMat = rwMat({ color: kind === 'health' ? 0xf8fafc : 0x2c3424 });
  const accentMat = rwMat({ color: baseColor, emissive: baseColor, emissiveIntensity: 0.45 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.52, 0.75), crateMat);
  box.position.y = 0.72;
  box.castShadow = true;
  g.add(box);

  if (kind === 'health') {
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.79), accentMat);
    crossH.position.y = 0.72;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.79), accentMat);
    crossV.position.y = 0.72;
    g.add(crossH, crossV);
  } else {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.78), accentMat);
    band.position.y = 0.72;
    g.add(band);
  }
  return g;
}

export function createFoodTrayMesh(): THREE.Group {
  const g = new THREE.Group();

  const trayMat = rwMat({ color: 0x164e33 });
  const bunMat = rwMat({ color: 0xd99142 });
  const pattyMat = rwMat({ color: 0x542c19 });
  const lettuceMat = rwMat({ color: 0x4ade80 });
  const cupMat = rwMat({ color: 0xdc2626 });
  const lidMat = rwMat({ color: 0xf8fafc });
  const nuggetsBoxMat = rwMat({ color: 0xf59e0b });
  const nuggetMat = rwMat({ color: 0xd97706 });

  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.03, 0.4), trayMat);
  tray.position.y = 0.015;
  g.add(tray);

  const bunBot = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.09, 0.035, 8), bunMat);
  bunBot.position.set(-0.14, 0.048, 0.03);
  const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.03, 8), pattyMat);
  patty.position.set(-0.14, 0.078, 0.03);
  const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.014, 8), lettuceMat);
  lettuce.position.set(-0.14, 0.098, 0.03);
  const bunTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.096, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
    bunMat
  );
  bunTop.position.set(-0.14, 0.102, 0.03);
  g.add(bunBot, patty, lettuce, bunTop);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.038, 0.17, 8), cupMat);
  cup.position.set(0.16, 0.115, -0.04);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.015, 8), lidMat);
  lid.position.set(0.16, 0.205, -0.04);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 5), lidMat);
  straw.position.set(0.16, 0.25, -0.04);
  straw.rotation.z = 0.18;
  g.add(cup, lid, straw);

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.1), nuggetsBoxMat);
  box.position.set(0.04, 0.07, 0.08);
  const nug1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.04), nuggetMat);
  nug1.position.set(0.01, 0.12, 0.08);
  const nug2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.04), nuggetMat);
  nug2.position.set(0.065, 0.125, 0.08);
  g.add(box, nug1, nug2);

  return g;
}

// RenderWare Low-Poly Cashiers & Visitors inside «Вкусно — и точка»
export function createRestaurantNpcModel(
  role: 'cashier' | 'visitor_seated' | 'visitor_standing',
  shirtColor: number,
  hairColor: number,
  phase: number
): RestaurantNpcRig {
  const root = new THREE.Group();

  const skinMat = rwMat({ color: 0xdca987 });
  const shirtMat = rwMat({ color: shirtColor });
  const pantsMat = rwMat({ color: 0x2f4362 });
  const shoeMat = rwMat({ color: 0xf1f5f9 });
  const soleMat = rwMat({ color: 0x18181b });
  const hairMat = rwMat({ color: hairColor });
  const eyeMat = rwMat({ color: 0x0f172a });
  const accentMat = rwMat({ color: 0xf97316 });
  const apronMat = rwMat({ color: 0x0c291b });

  const isSeated = role === 'visitor_seated';
  const hipY = isSeated ? 0.54 : 0.82;

  if (isSeated) {
    [-0.13, 0.13].forEach((xOff) => {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.09, 0.4, 6), pantsMat);
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(xOff, 0.5, 0.18);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.44, 6), pantsMat);
      shin.position.set(xOff, 0.24, 0.34);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.24), shoeMat);
      shoe.position.set(xOff, 0.06, 0.4);
      root.add(thigh, shin, shoe);
    });
  } else {
    root.add(buildSaLeg(0.13, pantsMat, shoeMat, soleMat), buildSaLeg(-0.13, pantsMat, shoeMat, soleMat));
  }

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.62, 6), shirtMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.y = hipY + 0.32;
  torso.castShadow = true;
  root.add(torso);

  if (role === 'cashier') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.04), apronMat);
    apron.position.set(0, hipY + 0.22, 0.16);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.03), accentMat);
    badge.position.set(-0.11, hipY + 0.46, 0.17);
    root.add(apron, badge);
  }

  const head = new THREE.Group();
  head.position.set(0, hipY + 0.64, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.1, 6), skinMat);
  neck.position.y = 0.04;
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.33), skinMat);
  skull.position.y = 0.24;
  skull.castShadow = true;
  head.add(neck, skull);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.03), eyeMat);
  eyeL.position.set(0.07, 0.27, 0.17);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.03), eyeMat);
  eyeR.position.set(-0.07, 0.27, 0.17);
  head.add(eyeL, eyeR);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.35), hairMat);
  hair.position.set(0, 0.4, -0.01);
  head.add(hair);

  if (role === 'cashier') {
    const capCrown = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.36), shirtMat);
    capCrown.position.set(0, 0.44, 0);
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.2), accentMat);
    capBrim.position.set(0, 0.4, 0.21);
    head.add(capCrown, capBrim);
  }
  root.add(head);

  const leftArm = buildSaArm(0.32, shirtMat, skinMat, skinMat, hipY + 0.56);
  const rightArm = buildSaArm(-0.32, shirtMat, skinMat, skinMat, hipY + 0.56);

  if (isSeated) {
    leftArm.rotation.x = -0.68;
    rightArm.rotation.x = -0.78;
  } else if (role === 'cashier') {
    leftArm.rotation.x = -0.45;
    rightArm.rotation.x = -0.55;
  } else {
    leftArm.rotation.x = -0.15;
    rightArm.rotation.x = -0.2;
  }
  root.add(leftArm, rightArm);

  return {
    root,
    head,
    leftArm,
    rightArm,
    role,
    phase,
  };
}
