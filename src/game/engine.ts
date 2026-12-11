import * as THREE from 'three';
import { SoundManager } from './audio';
import {
  createBarrelMesh,
  createCarModel,
  createEnemyModel,
  createHeroModel,
  createPickupMesh,
  EnemyRig,
  HeroRig,
  VehicleRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  FOOD_MENU_ITEMS,
  FoodItemId,
  GameMode,
  GamePhase,
  HudSnapshot,
  KillFeedItem,
  MAX_PLAYER_HEALTH_CAP,
  MinimapEntity,
  WEAPON_SPECS,
  WeaponId,
  WeaponState,
} from './types';
import { buildCityWorld, ColliderBox, WorldData } from './world';

interface VehicleEntity {
  id: number;
  rig: VehicleRig;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  health: number;
  maxHealth: number;
  occupied: boolean;
  smokeTimer: number;
}

interface EnemyEntity {
  id: number;
  rig: EnemyRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  isHeavy: boolean;
  fireCooldown: number;
  strafeDir: number;
  strafeTimer: number;
  walkCycle: number;
  hitFlashTimer: number;
  dying: boolean;
  deathTimer: number;
  deathSpin: number;
}

interface ProjectileEntity {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fromPlayer: boolean;
  damage: number;
  life: number;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  grow: number;
}

interface BarrelEntity {
  mesh: THREE.Group;
  x: number;
  z: number;
  hp: number;
  exploded: boolean;
}

interface PickupEntity {
  mesh: THREE.Group;
  x: number;
  z: number;
  kind: 'health' | 'ammo' | 'money';
  amount?: number;
  bobPhase: number;
}

// Pre-allocated math helpers (zero per-frame GC)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();

const BEST_SCORE_STORAGE_KEY = 'ushanka_drive_dybenko_best_score';
const MONEY_STORAGE_KEY = 'ushanka_drive_dybenko_money';
const MAX_HEALTH_STORAGE_KEY = 'ushanka_drive_dybenko_max_health';

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private muzzleLight: THREE.PointLight;

  private textures: ProceduralTextureSet;
  private world: WorldData;
  private sound: SoundManager;
  private hero: HeroRig;
  private snowPoints: THREE.Points;
  private snowPositions: Float32Array;

  // Dynamic entities
  private vehicles: VehicleEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private particles: ParticleEntity[] = [];
  private barrels: BarrelEntity[] = [];
  private pickups: PickupEntity[] = [];

  // Shared particle/projectile geometries & materials
  private bulletGeo = new THREE.BoxGeometry(0.11, 0.11, 1.35);
  private particleGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  private playerBulletMats: Record<WeaponId, THREE.MeshBasicMaterial> = {
    pistol: new THREE.MeshBasicMaterial({ color: WEAPON_SPECS.pistol.tracerColor }),
    rifle: new THREE.MeshBasicMaterial({ color: WEAPON_SPECS.rifle.tracerColor }),
    shotgun: new THREE.MeshBasicMaterial({ color: WEAPON_SPECS.shotgun.tracerColor }),
  };
  private enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });

  // Core game state
  private phase: GamePhase = 'menu';
  private gameMode: GameMode = 'normal';
  private confirmAttackModal = false;
  private attackPromptCooldown = 0;
  private restaurantMenuOpen = false;
  private nearRestaurantCounter = false;
  private insideRestaurant = false;
  private restaurantPromptCooldown = 0;

  private playerX = -3;
  private playerY = 0;
  private playerZ = 15;
  private playerVy = 0;
  private playerYaw = Math.PI;
  private camYaw = Math.PI;
  private camPitch = 0.22;
  private cameraMode: 'chase' | 'close' = 'chase';
  private walkCycle = 0;
  private recoilKick = 0;
  private muzzleFlashTimer = 0;

  private health = 100;
  private maxHealth = 100;
  private score = 0;
  private bestScore = 0;
  private money = 0;
  private runMoney = 0;
  private kills = 0;
  private wave = 1;
  private waveDelayTimer = 0;
  private waveClearAwarded = false;

  private currentWeapon: WeaponId = 'rifle';
  private weaponEquipped = false;
  private weaponMenuOpen = false;
  private weapons: Record<WeaponId, WeaponState> = {
    pistol: { mag: 12, reserve: 999 },
    rifle: { mag: 30, reserve: 150 },
    shotgun: { mag: 6, reserve: 30 },
  };
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;

  private activeVehicle: VehicleEntity | null = null;
  private nitro = 100;

  private hitMarker = 0;
  private damageFlash = 0;
  private screenShake = 0;
  private killFeed: KillFeedItem[] = [];
  private nextEntityId = 1;
  private nextFeedId = 1;

  // Keyboard & Mouse Input state
  private keys = new Set<string>();
  private mouseDown = false;
  private rightMouseDown = false;
  private pointerLocked = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Virtual Mobile Touch Input state
  private virtualMoveX = 0; // -1 left .. +1 right
  private virtualMoveY = 0; // -1 back .. +1 forward
  private virtualFire = false;
  private virtualJump = false;
  private virtualBoost = false;
  private virtualDrift = false;
  private virtualSteer = 0; // -1 right .. +1 left
  private virtualThrottle = 0; // -1 brake/rev .. +1 gas

  // Loop & timing
  private running = true;
  private frameId = 0;
  private lastTime = 0;
  private hudSyncTimer = 0;
  private menuOrbitAngle = 0;
  private currentCamPos = new THREE.Vector3(-8, 4.5, 22);
  private currentCamLook = new THREE.Vector3(-3, 1.8, 15);

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();
    this.sound = new SoundManager();

    try {
      const saved = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      if (saved) this.bestScore = parseInt(saved, 10) || 0;
      const savedMoney = localStorage.getItem(MONEY_STORAGE_KEY);
      if (savedMoney) this.money = parseInt(savedMoney, 10) || 0;
      const savedMaxHp = localStorage.getItem(MAX_HEALTH_STORAGE_KEY);
      if (savedMaxHp) {
        const parsed = parseInt(savedMaxHp, 10);
        if (parsed >= 100) {
          this.maxHealth = Math.min(MAX_PLAYER_HEALTH_CAP, parsed);
          this.health = this.maxHealth;
        }
      }
    } catch {
      // ignore storage issues
    }

    // 1. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & PS2 / RenderWare Warm Winter Sunset Linear Fog (no PBR environment reflections)
    this.scene = new THREE.Scene();
    const sunsetWinterFog = new THREE.Color(0xd8c2ae);
    this.scene.background = sunsetWinterFog;
    this.scene.fog = new THREE.Fog(0xd8c2ae, 42, 195);

    // 3. Camera (far plane 420 so the 275m winter sky dome never clips)
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.15, 420);

    // 4. Warm Los Santos Sunset Sunlight Rig over Winter Dybenko
    const hemi = new THREE.HemisphereLight(0xd2e4f6, 0x6f5a4a, 0.92);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffc785, 1.95);
    this.sunLight.position.set(50, 44, 34);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 44;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x88a4d0, 0.52);
    rimLight.position.set(-45, 28, -40);
    this.scene.add(rimLight);

    this.muzzleLight = new THREE.PointLight(0xffb74d, 0, 12, 2);
    this.scene.add(this.muzzleLight);

    // Lightweight 1-draw-call winter snowfall around the player
    const snowCount = 210;
    this.snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 58;
      this.snowPositions[i * 3 + 1] = Math.random() * 24;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 58;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xf8fbff,
      size: 0.24,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);

    // 5. Textures, World, Hero, Vehicles, Barrels
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.world = buildCityWorld(this.textures);
    this.scene.add(this.world.worldGroup);

    this.hero = createHeroModel(this.textures);
    this.hero.root.position.set(this.playerX, 0, this.playerZ);
    this.hero.root.rotation.y = this.playerYaw;
    this.selectWeapon('rifle', true);
    this.scene.add(this.hero.root);

    this.spawnInitialVehicles();
    this.spawnBarrels();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();

    this.lastTime = performance.now();
    this.tick();
  }

  // --- Mobile Touch Virtual Controls API ---
  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addVirtualLook(dx: number, dy: number): void {
    if (this.phase !== 'playing' || this.confirmAttackModal || this.restaurantMenuOpen) return;
    const sens = 0.0052;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.35, 0.72);
  }

  public setVirtualFire(active: boolean): void {
    this.sound.unlock();
    this.virtualFire = active;
    if (active && this.phase === 'playing' && !this.confirmAttackModal && !this.restaurantMenuOpen) {
      this.tryShoot();
    }
  }

  public setVirtualJump(active: boolean): void {
    this.virtualJump = active;
  }

  public setVirtualDrive(throttle: number, steer: number): void {
    this.virtualThrottle = THREE.MathUtils.clamp(throttle, -1, 1);
    this.virtualSteer = THREE.MathUtils.clamp(steer, -1, 1);
  }

  public setVirtualBoost(active: boolean): void {
    this.virtualBoost = active;
  }

  public setVirtualDrift(active: boolean): void {
    this.virtualDrift = active;
  }

  public triggerHorn(): void {
    this.sound.unlock();
    if (this.activeVehicle) {
      this.sound.playHorn();
    }
  }

  // --- Attack Mode Building Entry Confirmation API ---
  public confirmEnterAttackMode(): void {
    if (!this.confirmAttackModal) return;
    this.sound.unlock();
    this.confirmAttackModal = false;
    this.weaponMenuOpen = false;
    this.gameMode = 'attack';
    this.wave = 1;
    this.waveDelayTimer = 0;
    this.waveClearAwarded = false;
    this.runMoney = 0;
    this.health = this.maxHealth;
    this.weapons.rifle.reserve = Math.max(this.weapons.rifle.reserve, 150);
    this.weapons.shotgun.reserve = Math.max(this.weapons.shotgun.reserve, 30);
    this.equipWeapon('rifle', true);

    // Clear any stale enemies and launch Wave 1!
    this.enemies.forEach((e) => this.scene.remove(e.rig.root));
    this.enemies = [];
    this.spawnBarrels();

    // Place player cleanly right outside doorway ready to fight
    const ent = this.world.attackEntrance;
    if (this.activeVehicle) {
      this.activeVehicle.x = ent.exitX;
      this.activeVehicle.z = ent.exitZ;
      this.activeVehicle.speed = 0;
      this.activeVehicle.rig.root.position.set(ent.exitX, 0, ent.exitZ);
    } else {
      this.playerX = ent.exitX;
      this.playerZ = ent.exitZ;
      this.hero.root.position.set(this.playerX, 0, this.playerZ);
    }
    this.camYaw = 0; // Face south toward the open street & approaching enemies
    this.playerYaw = 0;

    this.sound.playPickup();
    this.spawnWave(1);
    this.emitHud();
  }

  public declineEnterAttackMode(): void {
    if (!this.confirmAttackModal) return;
    this.confirmAttackModal = false;
    this.attackPromptCooldown = 2.6;

    // Gently step player outside the doorway trigger pad so it doesn't re-trigger
    const ent = this.world.attackEntrance;
    if (this.activeVehicle) {
      this.activeVehicle.x = ent.exitX;
      this.activeVehicle.z = ent.exitZ;
      this.activeVehicle.speed = 0;
      this.activeVehicle.rig.root.position.set(ent.exitX, 0, ent.exitZ);
    } else {
      this.playerX = ent.exitX;
      this.playerZ = ent.exitZ;
      this.hero.root.position.set(this.playerX, 0, this.playerZ);
    }
    this.emitHud();
  }

  public extractWithMoney(): void {
    if (this.phase !== 'playing' || this.gameMode !== 'attack' || this.confirmAttackModal) return;
    const earned = this.runMoney;
    if (earned > 0) {
      this.money += earned;
      try {
        localStorage.setItem(MONEY_STORAGE_KEY, String(this.money));
      } catch {
        // ignore
      }
      this.sound.playCashPickup();
    } else {
      this.sound.playPickup();
    }
    this.runMoney = 0;
    this.returnToNormalMode(earned);
  }

  public openRestaurantMenu(): void {
    if (this.phase !== 'playing' || this.confirmAttackModal || this.activeVehicle) return;
    this.sound.unlock();
    this.restaurantMenuOpen = true;
    this.weaponMenuOpen = false;
    this.mouseDown = false;
    this.virtualFire = false;
    this.keys.clear();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public closeRestaurantMenu(): void {
    if (!this.restaurantMenuOpen) return;
    this.restaurantMenuOpen = false;
    this.restaurantPromptCooldown = 3.2;
    this.emitHud();
  }

  public buyFoodItem(id: FoodItemId): { ok: boolean; message: string } {
    this.sound.unlock();
    const item = FOOD_MENU_ITEMS.find((f) => f.id === id);
    if (!item) return { ok: false, message: 'Блюдо не найдено' };

    if (this.money < item.price) {
      return { ok: false, message: `Не хватает денег (нужно ${item.price} ₽)` };
    }

    const atCap = this.maxHealth >= MAX_PLAYER_HEALTH_CAP;
    if (atCap && this.health >= this.maxHealth) {
      return {
        ok: false,
        message: `Здоровье уже на максимуме (${MAX_PLAYER_HEALTH_CAP} HP)!`,
      };
    }

    this.money -= item.price;
    const prevMax = this.maxHealth;
    this.maxHealth = Math.min(MAX_PLAYER_HEALTH_CAP, this.maxHealth + item.maxHpBonus);
    const gainedMax = this.maxHealth - prevMax;
    this.health = Math.min(this.maxHealth, this.health + item.healAmount + gainedMax);

    try {
      localStorage.setItem(MONEY_STORAGE_KEY, String(this.money));
      localStorage.setItem(MAX_HEALTH_STORAGE_KEY, String(this.maxHealth));
    } catch {
      // ignore storage issues
    }

    this.sound.playOrderPurchase();
    this.spawnParticles(this.playerX, 1.5, this.playerZ, 0x4ade80, 10, 6, 0.55, 6, 0.5);
    this.spawnParticles(this.playerX, 1.6, this.playerZ, 0xfbbf24, 8, 5, 0.5, 5, 0.4);

    const msg =
      gainedMax > 0
        ? `Купил «${item.name}»! Лимит HP: ${this.maxHealth} (+${gainedMax})`
        : `Перекусил «${item.name}»! HP восстановлено`;
    this.pushKillFeed(msg, 'pickup');
    this.emitHud();
    return { ok: true, message: msg };
  }

  public returnToNormalMode(extractedMoney = 0): void {
    this.gameMode = 'normal';
    this.confirmAttackModal = false;
    this.restaurantMenuOpen = false;
    this.weaponMenuOpen = false;
    this.runMoney = 0;
    this.equipWeapon(null, true);
    this.enemies.forEach((e) => this.scene.remove(e.rig.root));
    this.enemies = [];
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];
    this.health = this.maxHealth;
    this.phase = 'playing';
    this.pushKillFeed(
      extractedMoney > 0 ? `Выход с деньгами: +${extractedMoney} ₽` : 'Выход в Дыбенко',
      'pickup'
    );
    this.emitHud();
  }

  private spawnInitialVehicles(): void {
    this.vehicles.forEach((v) => this.scene.remove(v.rig.root));
    this.vehicles = [];
    this.activeVehicle = null;

    this.world.carSpawns.forEach((def) => {
      const rig = createCarModel(def.archetype, this.textures, def.color);
      rig.root.position.set(def.x, 0, def.z);
      rig.root.rotation.y = def.yaw;
      this.scene.add(rig.root);

      this.vehicles.push({
        id: this.nextEntityId++,
        rig,
        x: def.x,
        z: def.z,
        yaw: def.yaw,
        speed: 0,
        steerAngle: 0,
        health: rig.maxHealth,
        maxHealth: rig.maxHealth,
        occupied: false,
        smokeTimer: 0,
      });
    });
  }

  private spawnBarrels(): void {
    this.barrels.forEach((b) => this.scene.remove(b.mesh));
    this.barrels = [];
    this.world.barrelSpawns.forEach((sp) => {
      const mesh = createBarrelMesh();
      mesh.position.set(sp.x, 0, sp.z);
      this.scene.add(mesh);
      this.barrels.push({
        mesh,
        x: sp.x,
        z: sp.z,
        hp: 30,
        exploded: false,
      });
    });
  }

  private spawnWave(waveNum: number): void {
    const count = 4 + waveNum * 2;
    const spawns = this.world.enemySpawns;

    for (let i = 0; i < count; i++) {
      let chosen = spawns[i % spawns.length];
      for (let tries = 0; tries < 8; tries++) {
        const cand = spawns[(i + tries * 3) % spawns.length];
        const dx = cand.x - this.playerX;
        const dz = cand.z - this.playerZ;
        if (dx * dx + dz * dz > 26 * 26) {
          chosen = cand;
          break;
        }
      }

      const jitterX = (Math.random() - 0.5) * 6;
      const jitterZ = (Math.random() - 0.5) * 6;
      const isHeavy = waveNum >= 2 && i % 4 === 3;
      const rig = createEnemyModel(this.textures, isHeavy);
      const ex = chosen.x + jitterX;
      const ez = chosen.z + jitterZ;
      rig.root.position.set(ex, 0, ez);
      this.scene.add(rig.root);

      const maxHp = isHeavy ? 150 + waveNum * 15 : 75 + waveNum * 8;
      this.enemies.push({
        id: this.nextEntityId++,
        rig,
        x: ex,
        y: 0,
        z: ez,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        hp: maxHp,
        maxHp,
        isHeavy,
        fireCooldown: 0.9 + Math.random() * 1.4,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1.5 + Math.random() * 2,
        walkCycle: Math.random() * Math.PI * 2,
        hitFlashTimer: 0,
        dying: false,
        deathTimer: 0,
        deathSpin: 0,
      });
    }

    this.pushKillFeed(`Дыбенко · Волна ${waveNum} (${count} врагов)`, 'wave');
  }

  private spawnPickup(x: number, z: number, kind: 'health' | 'ammo' | 'money', amount?: number): void {
    if (this.pickups.length > 28) return;
    const mesh = createPickupMesh(kind);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    this.pickups.push({
      mesh,
      x,
      z,
      kind,
      amount,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private pushKillFeed(text: string, accent: KillFeedItem['accent']): void {
    this.killFeed.unshift({ id: this.nextFeedId++, text, accent });
    if (this.killFeed.length > 4) {
      this.killFeed.pop();
    }
  }

  public startGame(initialMode: GameMode = 'normal'): void {
    this.sound.unlock();
    this.resetWorldState(initialMode);
    this.phase = 'playing';
    if (initialMode === 'attack') {
      this.equipWeapon('rifle', true);
      this.spawnWave(1);
    } else {
      this.equipWeapon(null, true);
    }
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.sound.unlock();
    this.phase = 'playing';
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.mouseDown = false;
    this.virtualFire = false;
    this.keys.clear();
    this.sound.updateEngine(false, 0, false);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.emitHud();
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'chase' ? 'close' : 'chase';
    this.emitHud();
  }

  public setWeaponMenuOpen(open: boolean): void {
    if (this.phase !== 'playing' || this.confirmAttackModal || this.restaurantMenuOpen) {
      this.weaponMenuOpen = false;
      return;
    }
    this.weaponMenuOpen = open;
    if (open) {
      this.mouseDown = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    this.emitHud();
  }

  public equipWeapon(id: WeaponId | null, silent = false): void {
    this.weaponMenuOpen = false;
    this.reloading = false;
    this.reloadTimer = 0;

    if (id === null) {
      this.weaponEquipped = false;
      (Object.keys(this.hero.weaponMeshes) as WeaponId[]).forEach((k) => {
        this.hero.weaponMeshes[k].visible = false;
      });
    } else {
      this.weaponEquipped = true;
      this.currentWeapon = id;
      (Object.keys(this.hero.weaponMeshes) as WeaponId[]).forEach((k) => {
        this.hero.weaponMeshes[k].visible = k === id;
      });
    }

    if (!silent) {
      this.sound.playReload();
      this.emitHud();
    }
  }

  public selectWeapon(id: WeaponId, silent = false): void {
    this.equipWeapon(id, silent);
  }

  public triggerVehicleToggle(): void {
    if (this.phase !== 'playing' || this.confirmAttackModal) return;
    this.toggleEnterExitVehicle();
  }

  public triggerReload(): void {
    if (this.phase !== 'playing' || this.confirmAttackModal) return;
    this.startReload();
  }

  private requestPointerLockSafe(): void {
    // Avoid requesting pointer lock on touch-primary devices
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    try {
      const el = this.renderer.domElement;
      if (el.requestPointerLock) {
        const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch {
      // Fallback aiming works seamlessly
    }
  }

  private resetWorldState(initialMode: GameMode): void {
    this.enemies.forEach((e) => this.scene.remove(e.rig.root));
    this.enemies = [];
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];
    this.particles.forEach((p) => this.scene.remove(p.mesh));
    this.particles = [];
    this.pickups.forEach((p) => this.scene.remove(p.mesh));
    this.pickups = [];

    this.spawnInitialVehicles();
    this.spawnBarrels();

    this.gameMode = initialMode;
    this.confirmAttackModal = false;
    this.attackPromptCooldown = 0;
    this.restaurantMenuOpen = false;
    this.nearRestaurantCounter = false;
    this.insideRestaurant = false;
    this.restaurantPromptCooldown = 0;

    this.playerX = -3;
    this.playerY = 0;
    this.playerZ = 15;
    this.playerVy = 0;
    this.playerYaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.22;

    this.hero.root.visible = true;
    this.hero.root.position.set(this.playerX, 0, this.playerZ);
    this.hero.root.rotation.y = this.playerYaw;

    this.health = this.maxHealth;
    this.score = 0;
    this.runMoney = 0;
    this.kills = 0;
    this.wave = 1;
    this.waveDelayTimer = 0;
    this.waveClearAwarded = false;
    this.nitro = 100;
    this.hitMarker = 0;
    this.damageFlash = 0;
    this.killFeed = [];

    this.weapons = {
      pistol: { mag: WEAPON_SPECS.pistol.magSize, reserve: 999 },
      rifle: { mag: WEAPON_SPECS.rifle.magSize, reserve: 150 },
      shotgun: { mag: WEAPON_SPECS.shotgun.magSize, reserve: 30 },
    };
    this.weaponMenuOpen = false;
    this.equipWeapon(initialMode === 'attack' ? 'rifle' : null, true);
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;

    this.spawnPickup(9, 10, 'ammo');
    this.spawnPickup(-16, -8, 'health');
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.running = false;
  };

  private handleContextRestored = (): void => {
    this.running = true;
    this.lastTime = performance.now();
    this.tick();
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && this.phase === 'playing') {
      e.preventDefault();
    }
    this.keys.add(e.code);

    if (this.confirmAttackModal) {
      if (e.code === 'Escape') this.declineEnterAttackMode();
      if (e.code === 'Enter') this.confirmEnterAttackMode();
      return;
    }

    if (this.restaurantMenuOpen) {
      if (e.code === 'Escape' || e.code === 'KeyE') {
        this.closeRestaurantMenu();
      }
      return;
    }

    if (e.code === 'Tab' && this.phase === 'playing' && !this.confirmAttackModal) {
      e.preventDefault();
      this.setWeaponMenuOpen(!this.weaponMenuOpen);
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.weaponMenuOpen) {
        this.setWeaponMenuOpen(false);
        return;
      }
      if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (e.code === 'Digit1') this.equipWeapon('pistol');
    if (e.code === 'Digit2') this.equipWeapon('rifle');
    if (e.code === 'Digit3') this.equipWeapon('shotgun');
    if (e.code === 'Digit0') this.equipWeapon(null);
    if (e.code === 'KeyR' && this.weaponEquipped) this.startReload();
    if (e.code === 'KeyE' && this.nearRestaurantCounter && !this.activeVehicle) {
      this.openRestaurantMenu();
      return;
    }
    if (e.code === 'KeyF' || e.code === 'KeyE') this.toggleEnterExitVehicle();
    if (
      (e.code === 'KeyT' || e.key.toLowerCase() === 't' || e.key.toLowerCase() === 'т') &&
      this.gameMode === 'attack'
    ) {
      this.extractWithMoney();
      return;
    }
    if (e.code === 'KeyV') this.toggleCameraMode();
    if (e.code === 'KeyM') this.toggleMute();
    if (e.code === 'KeyH' && this.activeVehicle) {
      this.sound.playHorn();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.confirmAttackModal || this.restaurantMenuOpen || this.weaponMenuOpen) return;
    this.sound.unlock();
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    if (!this.pointerLocked) {
      this.requestPointerLockSafe();
    }

    if (e.button === 0) {
      this.mouseDown = true;
      this.tryShoot();
    } else if (e.button === 2) {
      this.rightMouseDown = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDown = false;
    if (e.button === 2) this.rightMouseDown = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.confirmAttackModal || this.restaurantMenuOpen || this.weaponMenuOpen) return;

    const sens = 0.0026;
    if (this.pointerLocked) {
      this.camYaw -= e.movementX * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * sens, -0.35, 0.72);
    } else if (this.rightMouseDown || this.mouseDown) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.camYaw -= dx * sens * 1.4;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * 1.4, -0.35, 0.72);
    }
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing' || this.confirmAttackModal || this.restaurantMenuOpen || !this.weaponEquipped) return;
    const order: WeaponId[] = ['pistol', 'rifle', 'shotgun'];
    const idx = order.indexOf(this.currentWeapon);
    const next = order[(idx + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length];
    this.equipWeapon(next);
  };

  private findNearestVehicle(maxDist = 4.9): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestSq = maxDist * maxDist;
    for (const v of this.vehicles) {
      if (v.health <= 0) continue;
      const dx = v.x - this.playerX;
      const dz = v.z - this.playerZ;
      const sq = dx * dx + dz * dz;
      if (sq < bestSq) {
        bestSq = sq;
        best = v;
      }
    }
    return best;
  }

  private toggleEnterExitVehicle(): void {
    if (this.activeVehicle) {
      const v = this.activeVehicle;
      v.occupied = false;
      v.rig.driverBust.visible = false;
      v.rig.exhaustFlame.visible = false;

      const sideOffsets = [
        [v.rig.halfWidth + 1.15, 0],
        [-(v.rig.halfWidth + 1.15), 0],
        [0, -(v.rig.halfLength + 1.2)],
      ];
      let exitX = v.x;
      let exitZ = v.z;
      const cos = Math.cos(v.yaw);
      const sin = Math.sin(v.yaw);
      for (const [lx, lz] of sideOffsets) {
        const cx = v.x + lx * cos + lz * sin;
        const cz = v.z - lx * sin + lz * cos;
        if (!this.collidesStatic(cx, cz, 0.5)) {
          exitX = cx;
          exitZ = cz;
          break;
        }
      }

      this.playerX = exitX;
      this.playerZ = exitZ;
      this.playerY = 0;
      this.playerVy = 0;
      this.playerYaw = v.yaw;
      this.hero.root.position.set(this.playerX, 0, this.playerZ);
      this.hero.root.rotation.y = this.playerYaw;
      this.hero.root.visible = true;
      this.activeVehicle = null;
      this.sound.playCarDoor();
      this.sound.updateEngine(false, 0, false);
      this.emitHud();
    } else {
      const nearest = this.findNearestVehicle(5.2);
      if (!nearest) return;
      this.activeVehicle = nearest;
      nearest.occupied = true;
      nearest.rig.driverBust.visible = true;
      this.hero.root.visible = false;
      this.camYaw = nearest.yaw;
      this.sound.playCarDoor();
      this.pushKillFeed(`За рулём: ${nearest.rig.name}`, 'pickup');
      this.emitHud();
    }
  }

  private startReload(): void {
    const spec = WEAPON_SPECS[this.currentWeapon];
    const st = this.weapons[this.currentWeapon];
    if (this.reloading) return;
    if (st.mag >= spec.magSize) return;
    if (!spec.infiniteReserve && st.reserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = spec.reloadTime;
    this.sound.playReload();
    this.emitHud();
  }

  private finishReload(): void {
    const spec = WEAPON_SPECS[this.currentWeapon];
    const st = this.weapons[this.currentWeapon];
    if (spec.infiniteReserve) {
      st.mag = spec.magSize;
    } else {
      const needed = spec.magSize - st.mag;
      const take = Math.min(needed, st.reserve);
      st.mag += take;
      st.reserve -= take;
    }
    this.reloading = false;
    this.reloadTimer = 0;
    this.emitHud();
  }

  private tryShoot(): void {
    if (
      this.phase !== 'playing' ||
      this.confirmAttackModal ||
      this.restaurantMenuOpen ||
      this.weaponMenuOpen ||
      !this.weaponEquipped
    ) {
      return;
    }
    if (this.fireCooldown > 0 || this.reloading) return;

    const spec = WEAPON_SPECS[this.currentWeapon];
    const st = this.weapons[this.currentWeapon];

    if (st.mag <= 0) {
      this.startReload();
      return;
    }

    st.mag -= 1;
    this.fireCooldown = 1 / spec.fireRate;
    this.recoilKick = this.currentWeapon === 'shotgun' ? 0.32 : 0.14;
    this.screenShake = Math.max(this.screenShake, this.currentWeapon === 'shotgun' ? 0.24 : 0.08);
    this.muzzleFlashTimer = 0.055;
    this.sound.playShoot(this.currentWeapon);

    this.camera.getWorldPosition(_rayOrigin);
    this.camera.getWorldDirection(_rayDir);
    const targetDist = this.findAimDistance(_rayOrigin, _rayDir, spec.range);
    _vec3A.copy(_rayOrigin).addScaledVector(_rayDir, targetDist);

    if (this.activeVehicle) {
      this.activeVehicle.rig.muzzlePoint.getWorldPosition(_muzzlePos);
    } else {
      this.playerYaw = this.camYaw;
      this.hero.root.rotation.y = this.playerYaw;
      this.hero.root.updateMatrixWorld(true);
      this.hero.muzzlePoint.getWorldPosition(_muzzlePos);
      this.hero.muzzleFlash.visible = true;
      this.hero.muzzleFlash.rotation.z = Math.random() * Math.PI;
    }

    this.muzzleLight.position.copy(_muzzlePos);
    this.muzzleLight.intensity = 4.2;

    for (let i = 0; i < spec.pellets; i++) {
      _vec3B.copy(_vec3A).sub(_muzzlePos).normalize();
      _vec3B.x += (Math.random() - 0.5) * spec.spread;
      _vec3B.y += (Math.random() - 0.5) * spec.spread * 0.7;
      _vec3B.z += (Math.random() - 0.5) * spec.spread;
      _vec3B.normalize();

      this.spawnProjectile(
        _muzzlePos.x,
        _muzzlePos.y,
        _muzzlePos.z,
        _vec3B.x * spec.projectileSpeed,
        _vec3B.y * spec.projectileSpeed,
        _vec3B.z * spec.projectileSpeed,
        true,
        spec.damage,
        spec.range / spec.projectileSpeed,
        this.playerBulletMats[this.currentWeapon]
      );
    }

    if (st.mag === 0) {
      this.startReload();
    }
  }

  private findAimDistance(origin: THREE.Vector3, dir: THREE.Vector3, maxRange: number): number {
    let bestDist = maxRange;

    for (const e of this.enemies) {
      if (e.dying) continue;
      const cx = e.x - origin.x;
      const cy = e.y + 1.15 - origin.y;
      const cz = e.z - origin.z;
      const proj = cx * dir.x + cy * dir.y + cz * dir.z;
      if (proj < 2 || proj > bestDist) continue;
      const perpSq = cx * cx + cy * cy + cz * cz - proj * proj;
      if (perpSq < 0.95 * 0.95) {
        bestDist = proj;
      }
    }

    for (const b of this.barrels) {
      if (b.exploded) continue;
      const cx = b.x - origin.x;
      const cy = 0.65 - origin.y;
      const cz = b.z - origin.z;
      const proj = cx * dir.x + cy * dir.y + cz * dir.z;
      if (proj < 2 || proj > bestDist) continue;
      const perpSq = cx * cx + cy * cy + cz * cz - proj * proj;
      if (perpSq < 0.65 * 0.65) {
        bestDist = proj;
      }
    }

    if (dir.y < -0.02) {
      const groundT = (0.5 - origin.y) / dir.y;
      if (groundT > 2 && groundT < bestDist) {
        bestDist = groundT;
      }
    }

    return Math.max(8, bestDist);
  }

  private spawnProjectile(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    fromPlayer: boolean,
    damage: number,
    life: number,
    mat: THREE.MeshBasicMaterial
  ): void {
    const mesh = new THREE.Mesh(this.bulletGeo, mat);
    mesh.position.set(x, y, z);
    _vec3C.set(x + vx, y + vy, z + vz);
    mesh.lookAt(_vec3C);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      fromPlayer,
      damage,
      life,
    });
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
    life = 0.45,
    gravity = 14,
    grow = 0
  ): void {
    if (this.particles.length > 140) return;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      const scale = 0.5 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * speed,
        vy: Math.random() * speed * 0.7 + 1.5,
        vz: (Math.random() - 0.5) * speed,
        life: life * (0.7 + Math.random() * 0.6),
        maxLife: life,
        gravity,
        grow,
      });
    }
  }

  private explodeAt(x: number, y: number, z: number, radius: number, damage: number): void {
    this.sound.playExplosion();
    this.screenShake = Math.max(this.screenShake, 0.55);
    this.spawnParticles(x, y + 0.8, z, 0xff6b00, 18, 16, 0.7, 9, 1.5);
    this.spawnParticles(x, y + 1.0, z, 0xfef08a, 10, 11, 0.45, 5, 1.2);
    this.spawnParticles(x, y + 1.2, z, 0x334155, 10, 7, 1.1, -2.5, 2.2);

    for (const e of this.enemies) {
      if (e.dying) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist < radius) {
        const falloff = 1 - dist / radius;
        this.damageEnemy(e, damage * (0.45 + 0.55 * falloff), dx, dz, 'boom');
      }
    }

    for (const b of this.barrels) {
      if (b.exploded) continue;
      const dist = Math.hypot(b.x - x, b.z - z);
      if (dist < radius * 0.85) {
        b.exploded = true;
        b.mesh.visible = false;
        this.explodeAt(b.x, 0.5, b.z, 9.5, 130);
      }
    }

    if (this.gameMode === 'attack') {
      const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
      const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
      const pDist = Math.hypot(px - x, pz - z);
      if (pDist < radius * 0.7) {
        const dmg = Math.round(28 * (1 - pDist / (radius * 0.7)));
        this.damagePlayer(dmg);
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    amount: number,
    knockX: number,
    knockZ: number,
    source: 'shot' | 'ram' | 'boom'
  ): void {
    if (e.dying) return;
    e.hp -= amount;
    e.hitFlashTimer = 0.11;
    this.hitMarker = 1;

    const ratio = Math.max(0, e.hp / e.maxHp);
    e.rig.hpBarFill.scale.x = Math.max(0.001, ratio);
    e.rig.hpBarFill.position.x = -(1 - ratio) * 0.445;

    if (e.hp <= 0) {
      e.dying = true;
      e.deathTimer = 1.1;
      e.rig.hpBarGroup.visible = false;
      const len = Math.max(0.01, Math.hypot(knockX, knockZ));
      const launch = source === 'ram' ? 18 : source === 'boom' ? 14 : 6;
      e.vx = (knockX / len) * launch;
      e.vz = (knockZ / len) * launch;
      e.vy = source === 'ram' ? 8.5 : source === 'boom' ? 7 : 3.2;
      e.deathSpin = (Math.random() > 0.5 ? 1 : -1) * (source === 'ram' ? 9 : 4.5);

      const pts = (e.isHeavy ? 180 : 100) + (source === 'ram' ? 60 : source === 'boom' ? 40 : 0);
      this.score += pts;
      this.kills += 1;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        try {
          localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(this.bestScore));
        } catch {
          // ignore
        }
      }

      this.sound.playHitMarker(true);
      if (source === 'ram') {
        this.pushKillFeed(`Сбит машиной! +${pts}`, 'ram');
      } else if (source === 'boom') {
        this.pushKillFeed(`Подрыв бочкой! +${pts}`, 'boom');
      } else {
        this.pushKillFeed(e.isHeavy ? `Боевик повержен +${pts}` : `Враг устранён +${pts}`, 'kill');
      }

      // Enemies always drop a cash bundle on the ground!
      const cashDrop = e.isHeavy
        ? 120 + Math.floor(Math.random() * 61)
        : 50 + Math.floor(Math.random() * 41);
      this.spawnPickup(e.x, e.z, 'money', cashDrop);

      if (Math.random() < 0.36) {
        const dropKind = this.health < 65 && Math.random() < 0.65 ? 'health' : 'ammo';
        this.spawnPickup(e.x + 1.1, e.z + 0.6, dropKind);
      }
    } else {
      this.sound.playHitMarker(false);
    }
  }

  private damagePlayer(amount: number): void {
    if (this.phase !== 'playing' || amount <= 0) return;

    if (this.activeVehicle) {
      const carDmg = amount * 0.75;
      const playerDmg = Math.ceil(amount * 0.25);
      this.activeVehicle.health = Math.max(0, this.activeVehicle.health - carDmg);
      this.health = Math.max(0, this.health - playerDmg);
      if (this.activeVehicle.health <= 0) {
        const vx = this.activeVehicle.x;
        const vz = this.activeVehicle.z;
        this.toggleEnterExitVehicle();
        this.explodeAt(vx, 0.8, vz, 8, 90);
      }
    } else {
      this.health = Math.max(0, this.health - amount);
    }

    this.damageFlash = 0.85;
    this.screenShake = Math.max(this.screenShake, 0.16);
    this.sound.playPlayerHurt();

    if (this.health <= 0) {
      this.phase = 'gameover';
      this.mouseDown = false;
      this.virtualFire = false;
      this.sound.updateEngine(false, 0, false);
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.emitHud();
    }
  }

  private collidesStatic(x: number, z: number, radius: number, checkHeight = 2): boolean {
    const lim = this.world.playableLimit - radius - 0.5;
    if (x < -lim || x > lim || z < -lim || z > lim) return true;

    for (let i = 0; i < this.world.colliders.length; i++) {
      const c: ColliderBox = this.world.colliders[i];
      if (checkHeight > c.height) continue;
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private resolveStaticPush(x: number, z: number, radius: number): { x: number; z: number; hit: boolean } {
    let outX = x;
    let outZ = z;
    let hit = false;

    const lim = this.world.playableLimit - radius - 0.6;
    if (outX < -lim) {
      outX = -lim;
      hit = true;
    } else if (outX > lim) {
      outX = lim;
      hit = true;
    }
    if (outZ < -lim) {
      outZ = -lim;
      hit = true;
    } else if (outZ > lim) {
      outZ = lim;
      hit = true;
    }

    for (let i = 0; i < this.world.colliders.length; i++) {
      const c = this.world.colliders[i];
      const closestX = Math.max(c.minX, Math.min(outX, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(outZ, c.maxZ));
      const dx = outX - closestX;
      const dz = outZ - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          outX += (dx / dist) * push;
          outZ += (dz / dist) * push;
        } else {
          const dLeft = Math.abs(outX - c.minX);
          const dRight = Math.abs(c.maxX - outX);
          const dTop = Math.abs(outZ - c.minZ);
          const dBot = Math.abs(c.maxZ - outZ);
          const minD = Math.min(dLeft, dRight, dTop, dBot);
          if (minD === dLeft) outX = c.minX - radius;
          else if (minD === dRight) outX = c.maxX + radius;
          else if (minD === dTop) outZ = c.minZ - radius;
          else outZ = c.maxZ + radius;
        }
      }
    }

    return { x: outX, z: outZ, hit };
  }

  private checkAttackBuildingTrigger(dt: number): void {
    if (this.attackPromptCooldown > 0) {
      this.attackPromptCooldown = Math.max(0, this.attackPromptCooldown - dt);
      return;
    }
    if (this.gameMode !== 'normal' || this.confirmAttackModal) return;

    const ent = this.world.attackEntrance;
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const dist = Math.hypot(px - ent.x, pz - ent.z);

    if (dist <= ent.radius) {
      this.confirmAttackModal = true;
      this.mouseDown = false;
      this.virtualFire = false;
      this.keys.clear();
      this.sound.updateEngine(false, 0, false);
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.emitHud();
    }
  }

  private updateRestaurantInteraction(dt: number, nowMs: number): void {
    const t = nowMs * 0.0026;
    // Animate cashiers & seated/standing visitors inside «Вкусно — и точка»
    for (const npc of this.world.restaurantNpcs) {
      const p = t + npc.phase;
      if (npc.role === 'cashier') {
        npc.head.rotation.y = Math.sin(p * 0.8) * 0.22;
        npc.head.rotation.x = Math.sin(p * 1.5) * 0.06;
        npc.leftArm.rotation.x = -0.45 + Math.sin(p * 2.4) * 0.16;
        npc.rightArm.rotation.x = -0.55 + Math.cos(p * 2.1) * 0.18;
      } else if (npc.role === 'visitor_seated') {
        npc.head.rotation.x = 0.08 + Math.sin(p * 1.9) * 0.08;
        npc.head.rotation.y = Math.sin(p * 0.7) * 0.14;
        npc.rightArm.rotation.x = -0.82 - Math.max(0, Math.sin(p * 1.8)) * 0.35;
        npc.leftArm.rotation.x = -0.68 + Math.sin(p * 1.1) * 0.08;
      } else {
        npc.head.rotation.y = Math.sin(p * 0.65) * 0.28;
        npc.leftArm.rotation.x = -0.15 + Math.sin(p * 1.2) * 0.06;
        npc.rightArm.rotation.x = -0.22 + Math.cos(p * 1.4) * 0.08;
      }
    }

    this.world.restaurantOrderGlow.opacity = 0.24 + Math.sin(nowMs * 0.004) * 0.12;

    if (this.restaurantPromptCooldown > 0) {
      this.restaurantPromptCooldown = Math.max(0, this.restaurantPromptCooldown - dt);
    }

    const rz = this.world.restaurantZone;
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    this.insideRestaurant =
      px > rz.minX && px < rz.maxX && pz > rz.minZ && pz < rz.maxZ;

    if (this.activeVehicle) {
      this.nearRestaurantCounter = false;
      return;
    }

    const distCounter = Math.hypot(px - rz.counterX, pz - rz.counterZ);
    const wasNear = this.nearRestaurantCounter;
    this.nearRestaurantCounter = distCounter <= rz.counterRadius;

    // Auto-open the ordering counter menu once when walking onto the green counter pad
    if (
      this.nearRestaurantCounter &&
      !this.restaurantMenuOpen &&
      !this.confirmAttackModal &&
      this.restaurantPromptCooldown <= 0
    ) {
      this.openRestaurantMenu();
    } else if (wasNear !== this.nearRestaurantCounter) {
      this.emitHud();
    }
  }

  private updateOnFoot(dt: number): void {
    const keyTurnSpeed = 2.2;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyQ')) this.camYaw += keyTurnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.camYaw -= keyTurnSpeed * dt;

    let moveF =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
      this.virtualMoveY;
    let moveR =
      (this.keys.has('KeyD') ? 1 : 0) -
      (this.keys.has('KeyA') ? 1 : 0) +
      this.virtualMoveX;

    const mag = Math.hypot(moveF, moveR);
    const moving = mag > 0.08;
    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || mag > 0.92;
    const speed = sprinting ? 11.4 : 7.6;

    if (moving) {
      if (mag > 1) {
        moveF /= mag;
        moveR /= mag;
      }

      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      const rightX = -Math.cos(this.camYaw);
      const rightZ = Math.sin(this.camYaw);

      const dx = (fwdX * moveF + rightX * moveR) * speed * dt;
      const dz = (fwdZ * moveF + rightZ * moveR) * speed * dt;

      const resolved = this.resolveStaticPush(this.playerX + dx, this.playerZ + dz, 0.55);
      this.playerX = resolved.x;
      this.playerZ = resolved.z;

      for (const v of this.vehicles) {
        const vx = this.playerX - v.x;
        const vz = this.playerZ - v.z;
        const dist = Math.hypot(vx, vz);
        const minDist = 2.05;
        if (dist < minDist && dist > 0.01) {
          this.playerX += (vx / dist) * (minDist - dist);
          this.playerZ += (vz / dist) * (minDist - dist);
        }
      }

      this.walkCycle += dt * (sprinting ? 14 : 10);
    }

    if ((this.keys.has('Space') || this.virtualJump) && this.playerY <= 0.01) {
      this.playerVy = 7.4;
    }
    this.playerVy -= 20 * dt;
    this.playerY += this.playerVy * dt;
    if (this.playerY < 0) {
      this.playerY = 0;
      this.playerVy = 0;
    }

    let diff = this.camYaw - this.playerYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.playerYaw += diff * (1 - Math.exp(-14 * dt));

    this.hero.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.hero.root.rotation.y = this.playerYaw;

    const swing = moving && this.playerY <= 0.05 ? Math.sin(this.walkCycle) * 0.65 : 0;
    this.hero.leftLeg.rotation.x = swing;
    this.hero.rightLeg.rotation.x = -swing;
    this.hero.leftArm.rotation.x = -0.25 - swing * 0.5;
    this.hero.bodyGroup.position.y = moving && this.playerY <= 0.05 ? Math.abs(Math.cos(this.walkCycle)) * 0.06 : 0;

    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 16, dt);
    if (this.weaponEquipped) {
      this.hero.rightArm.rotation.x = -Math.PI * 0.44 - this.recoilKick - this.camPitch * 0.45;
    } else {
      this.hero.rightArm.rotation.x = -0.1 + swing * 0.5;
    }

    if ((this.mouseDown || this.virtualFire) && WEAPON_SPECS[this.currentWeapon].automatic) {
      this.tryShoot();
    } else if (this.virtualFire && !WEAPON_SPECS[this.currentWeapon].automatic) {
      this.tryShoot();
    }
  }

  private updateDriving(dt: number): void {
    const v = this.activeVehicle!;
    const kbThrottle =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const kbSteer =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);

    const throttle = THREE.MathUtils.clamp(kbThrottle + this.virtualThrottle, -1, 1);
    const steerInput = THREE.MathUtils.clamp(kbSteer + this.virtualSteer, -1, 1);
    const handbrake = this.keys.has('Space') || this.virtualDrift;
    const boosting =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualBoost) &&
      throttle > 0 &&
      this.nitro > 4;

    if (boosting) {
      this.nitro = Math.max(0, this.nitro - 28 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 12 * dt);
    }

    const topSpeed = boosting ? v.rig.maxSpeed * 1.38 : v.rig.maxSpeed;
    const accel = boosting ? v.rig.accel * 1.55 : v.rig.accel;

    if (throttle > 0.05) {
      v.speed += accel * throttle * dt;
    } else if (throttle < -0.05) {
      v.speed += (v.speed > 0 ? accel * 1.7 : accel * 0.65) * throttle * dt;
    } else {
      v.speed *= Math.exp(-2.2 * dt);
      if (Math.abs(v.speed) < 0.15) v.speed = 0;
    }

    if (handbrake) {
      v.speed *= Math.exp(-3.4 * dt);
    }

    v.speed = THREE.MathUtils.clamp(v.speed, -12, topSpeed);

    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerInput * 0.48, 12, dt);
    const speedFactor = Math.min(1, Math.abs(v.speed) / 6.5);
    const dirSign = v.speed >= 0 ? 1 : -1;
    const driftBoost = handbrake ? 1.48 : 1.0;
    v.yaw += steerInput * v.rig.turnSpeed * speedFactor * driftBoost * dirSign * dt;

    const dx = Math.sin(v.yaw) * v.speed * dt;
    const dz = Math.cos(v.yaw) * v.speed * dt;
    const resolved = this.resolveStaticPush(v.x + dx, v.z + dz, 1.75);
    const rz = this.world.restaurantZone;
    const enteringRestaurantDoor =
      resolved.x > rz.minX - 1.5 &&
      resolved.x < rz.maxX + 1.5 &&
      resolved.z > rz.minZ - 1.5 &&
      resolved.z < rz.doorZ - 0.1;

    if (resolved.hit || enteringRestaurantDoor) {
      if (Math.abs(v.speed) > 9) {
        this.screenShake = Math.max(this.screenShake, 0.25);
        this.spawnParticles(v.x + Math.sin(v.yaw) * 1.8, 0.7, v.z + Math.cos(v.yaw) * 1.8, 0xfbbf24, 6, 8, 0.35);
      }
      v.speed *= -0.25;
      if (!enteringRestaurantDoor) {
        v.x = resolved.x;
        v.z = resolved.z;
      }
    } else {
      v.x = resolved.x;
      v.z = resolved.z;
    }

    for (const other of this.vehicles) {
      if (other.id === v.id) continue;
      const ox = v.x - other.x;
      const oz = v.z - other.z;
      const dist = Math.hypot(ox, oz);
      const minD = 3.1;
      if (dist < minD && dist > 0.01) {
        const push = (minD - dist) * 0.55;
        const nx = ox / dist;
        const nz = oz / dist;
        v.x += nx * push;
        v.z += nz * push;
        other.x -= nx * push * 0.6;
        other.z -= nz * push * 0.6;
        other.rig.root.position.set(other.x, 0, other.z);
        v.speed *= 0.65;
      }
    }

    this.playerX = v.x;
    this.playerZ = v.z;
    this.playerYaw = v.yaw;

    if (!this.rightMouseDown && !this.mouseDown && Math.abs(v.speed) > 1.5) {
      let yawDiff = v.yaw - this.camYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      this.camYaw += yawDiff * (1 - Math.exp(-3.6 * dt));
    }

    v.rig.root.position.set(v.x, 0, v.z);
    v.rig.root.rotation.y = v.yaw;
    v.rig.wheelPivotsFront.forEach((p) => {
      p.rotation.y = v.steerAngle;
    });
    const wheelSpin = v.speed * dt * 2.7;
    v.rig.wheelsAll.forEach((w) => {
      w.rotation.x += wheelSpin;
    });

    const targetRoll = -steerInput * Math.min(1, Math.abs(v.speed) / 20) * 0.085;
    const targetPitch = (throttle < 0 ? 0.04 : throttle > 0 ? -0.025 : 0) * Math.min(1, Math.abs(v.speed) / 14);
    v.rig.chassisGroup.rotation.z = THREE.MathUtils.damp(v.rig.chassisGroup.rotation.z, targetRoll, 10, dt);
    v.rig.chassisGroup.rotation.x = THREE.MathUtils.damp(v.rig.chassisGroup.rotation.x, targetPitch, 10, dt);
    v.rig.brakeLights.emissiveIntensity = throttle < 0 || handbrake ? 2.4 : 0.45;
    v.rig.exhaustFlame.visible = boosting;
    if (boosting) {
      v.rig.exhaustFlame.scale.set(1, 0.8 + Math.random() * 0.6, 1);
    }

    if (handbrake && Math.abs(v.speed) > 7) {
      v.smokeTimer -= dt;
      if (v.smokeTimer <= 0) {
        v.smokeTimer = 0.05;
        const rx = v.x - Math.sin(v.yaw) * 1.5;
        const rz = v.z - Math.cos(v.yaw) * 1.5;
        this.spawnParticles(rx, 0.2, rz, 0xdce4ee, 2, 2.5, 0.55, -1.5, 1.5);
      }
    }

    if (Math.abs(v.speed) > 7.5) {
      for (const e of this.enemies) {
        if (e.dying) continue;
        const ex = e.x - v.x;
        const ez = e.z - v.z;
        if (ex * ex + ez * ez < 2.35 * 2.35) {
          const ramDmg = Math.abs(v.speed) * (v.rig.archetype === 'suv' ? 9.5 : 6.5);
          this.damageEnemy(e, ramDmg, ex + Math.sin(v.yaw) * 4, ez + Math.cos(v.yaw) * 4, 'ram');
          this.screenShake = Math.max(this.screenShake, 0.22);
          this.spawnParticles(e.x, 1.0, e.z, 0xfef08a, 7, 9, 0.4);
        }
      }

      for (const b of this.barrels) {
        if (b.exploded) continue;
        const bx = b.x - v.x;
        const bz = b.z - v.z;
        if (bx * bx + bz * bz < 2.2 * 2.2) {
          b.exploded = true;
          b.mesh.visible = false;
          this.explodeAt(b.x, 0.6, b.z, 10, 140);
        }
      }
    }

    if ((this.mouseDown || this.virtualFire) && WEAPON_SPECS[this.currentWeapon].automatic) {
      this.tryShoot();
    } else if (this.virtualFire) {
      this.tryShoot();
    }

    this.sound.updateEngine(true, Math.abs(v.speed) / v.rig.maxSpeed, boosting);
  }

  private updateEnemies(dt: number): void {
    const targetX = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const targetZ = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    let aliveCount = 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) {
        e.deathTimer -= dt;
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.vy -= 22 * dt;
        e.y = Math.max(0, e.y + e.vy * dt);
        e.rig.root.position.set(e.x, e.y, e.z);
        e.rig.root.rotation.y += e.deathSpin * dt;
        e.rig.bodyGroup.rotation.x = Math.min(Math.PI * 0.5, e.rig.bodyGroup.rotation.x + dt * 5.2);

        if (e.deathTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      aliveCount++;

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        const flash = e.hitFlashTimer > 0;
        e.rig.hitFlashMaterials.forEach((m) => m.emissive.setHex(flash ? 0xaa2222 : 0x000000));
      }

      const dx = targetX - e.x;
      const dz = targetZ - e.z;
      const dist = Math.hypot(dx, dz);
      const desiredYaw = Math.atan2(dx, dz);
      e.yaw = desiredYaw;
      e.rig.root.rotation.y = e.yaw;
      e.rig.hpBarGroup.lookAt(this.camera.position);

      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeTimer = 1.6 + Math.random() * 2.2;
        e.strafeDir *= -1;
      }

      const moveSpeed = e.isHeavy ? 3.5 : 4.8;
      let mx = 0;
      let mz = 0;
      if (dist > 17) {
        mx = (dx / Math.max(0.01, dist)) * moveSpeed;
        mz = (dz / Math.max(0.01, dist)) * moveSpeed;
      } else if (dist < 8) {
        mx = -(dx / Math.max(0.01, dist)) * moveSpeed * 0.5;
        mz = -(dz / Math.max(0.01, dist)) * moveSpeed * 0.5;
      } else {
        mx = (-dz / Math.max(0.01, dist)) * moveSpeed * 0.65 * e.strafeDir;
        mz = (dx / Math.max(0.01, dist)) * moveSpeed * 0.65 * e.strafeDir;
      }

      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j || this.enemies[j].dying) continue;
        const sx = e.x - this.enemies[j].x;
        const sz = e.z - this.enemies[j].z;
        const sSq = sx * sx + sz * sz;
        if (sSq < 2.25 && sSq > 0.001) {
          const sDist = Math.sqrt(sSq);
          mx += (sx / sDist) * 2.8;
          mz += (sz / sDist) * 2.8;
        }
      }

      const res = this.resolveStaticPush(e.x + mx * dt, e.z + mz * dt, 0.55);
      e.x = res.x;
      e.z = res.z;
      e.rig.root.position.set(e.x, 0, e.z);

      e.walkCycle += dt * 8.5;
      const swing = Math.sin(e.walkCycle) * 0.55;
      e.rig.leftLeg.rotation.x = swing;
      e.rig.rightLeg.rotation.x = -swing;

      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0 && dist < 44) {
        e.fireCooldown = e.isHeavy ? 1.15 : 1.55 + Math.random() * 0.85;
        const spread = 0.095;
        const len = Math.max(0.01, dist);
        const dirX = dx / len + (Math.random() - 0.5) * spread;
        const dirZ = dz / len + (Math.random() - 0.5) * spread;
        const dirY = ((this.activeVehicle ? 1.0 : 1.15) - 1.35) / len;
        const pSpeed = 48;

        this.spawnProjectile(
          e.x + Math.sin(e.yaw) * 0.6,
          1.35,
          e.z + Math.cos(e.yaw) * 0.6,
          dirX * pSpeed,
          dirY * pSpeed,
          dirZ * pSpeed,
          false,
          e.isHeavy ? 11 : 7,
          1.2,
          this.enemyBulletMat
        );
        this.sound.playEnemyShoot();
      }
    }

    // Only advance waves in Attack Mode!
    if (this.phase === 'playing' && this.gameMode === 'attack' && aliveCount === 0) {
      if (!this.waveClearAwarded) {
        this.waveClearAwarded = true;
        const waveBonus = this.wave * 250;
        this.runMoney += waveBonus;
        this.sound.playCashPickup();
        this.pushKillFeed(`Волна ${this.wave} зачищена! +${waveBonus} ₽`, 'pickup');
      }
      this.waveDelayTimer += dt;
      if (this.waveDelayTimer > 2.4) {
        this.waveDelayTimer = 0;
        this.waveClearAwarded = false;
        this.wave += 1;
        this.health = Math.min(this.maxHealth, this.health + 25);
        this.spawnWave(this.wave);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const playerHitR = this.activeVehicle ? 1.85 : 0.72;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      let remove = p.life <= 0 || p.y <= 0.05;

      if (!remove && this.collidesStatic(p.x, p.z, 0.15, p.y)) {
        this.spawnParticles(p.x, p.y, p.z, 0xe2e8f0, 4, 6, 0.28);
        remove = true;
      }

      if (!remove && p.fromPlayer) {
        for (const e of this.enemies) {
          if (e.dying) continue;
          const dx = p.x - e.x;
          const dz = p.z - e.z;
          if (dx * dx + dz * dz < 0.85 * 0.85 && p.y > 0 && p.y < 2.35) {
            this.damageEnemy(e, p.damage, p.vx, p.vz, 'shot');
            this.spawnParticles(p.x, p.y, p.z, 0xfef08a, 5, 7, 0.3);
            remove = true;
            break;
          }
        }

        if (!remove) {
          for (const b of this.barrels) {
            if (b.exploded) continue;
            const dx = p.x - b.x;
            const dz = p.z - b.z;
            if (dx * dx + dz * dz < 0.75 * 0.75 && p.y < 1.45) {
              b.hp -= p.damage;
              this.spawnParticles(p.x, p.y, p.z, 0xff9f1c, 5, 7, 0.3);
              if (b.hp <= 0) {
                b.exploded = true;
                b.mesh.visible = false;
                this.explodeAt(b.x, 0.6, b.z, 10, 140);
              }
              remove = true;
              break;
            }
          }
        }
      } else if (!remove && !p.fromPlayer) {
        const dx = p.x - px;
        const dz = p.z - pz;
        if (dx * dx + dz * dz < playerHitR * playerHitR && p.y > 0 && p.y < 2.2) {
          this.damagePlayer(p.damage);
          this.spawnParticles(p.x, p.y, p.z, 0xff5252, 4, 5, 0.25);
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number): void {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const grabR = this.activeVehicle ? 2.6 : 1.65;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.bobPhase += dt * 3;
      pk.mesh.rotation.y += dt * 1.6;
      pk.mesh.position.y = Math.sin(pk.bobPhase) * 0.14;

      const dx = pk.x - px;
      const dz = pk.z - pz;
      if (dx * dx + dz * dz < grabR * grabR) {
        if (pk.kind === 'money') {
          const amt = pk.amount ?? 75;
          if (this.gameMode === 'attack') {
            this.runMoney += amt;
          } else {
            this.money += amt;
            try {
              localStorage.setItem(MONEY_STORAGE_KEY, String(this.money));
            } catch {
              // ignore
            }
          }
          this.pushKillFeed(`+${amt} ₽`, 'pickup');
          this.sound.playCashPickup();
        } else if (pk.kind === 'health') {
          this.health = Math.min(this.maxHealth, this.health + 35);
          if (this.activeVehicle) {
            this.activeVehicle.health = Math.min(this.activeVehicle.maxHealth, this.activeVehicle.health + 60);
          }
          this.pushKillFeed('Аптечка +35 HP', 'pickup');
          this.sound.playPickup();
        } else {
          this.weapons.rifle.reserve += 60;
          this.weapons.shotgun.reserve += 12;
          this.pushKillFeed('Патроны +60', 'pickup');
          this.sound.playPickup();
        }
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.06, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 5;
      p.mesh.rotation.y += dt * 4;
      const frac = Math.max(0.01, p.life / p.maxLife);
      const s = p.grow > 0 ? 0.4 + (1 - frac) * p.grow : frac;
      p.mesh.scale.setScalar(s);
    }
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'menu') {
      this.menuOrbitAngle += dt * 0.28;
      const focusX = this.playerX - 1.4;
      const focusZ = this.playerZ - 0.5;
      const angle = Math.PI + Math.sin(this.menuOrbitAngle) * 0.42;
      const camX = this.playerX + Math.sin(angle) * 4.4;
      const camZ = this.playerZ + Math.cos(angle) * 4.4;
      this.camera.position.set(camX, 2.35, camZ);
      this.camera.lookAt(focusX, 1.55, focusZ);
      return;
    }

    const dist = this.activeVehicle
      ? this.cameraMode === 'chase'
        ? 8.4
        : 5.2
      : this.insideRestaurant
      ? 2.85
      : this.cameraMode === 'chase'
      ? 5.2
      : 3.1;
    const height = this.activeVehicle
      ? this.cameraMode === 'chase'
        ? 3.5
        : 2.3
      : this.insideRestaurant
      ? 1.65
      : 2.25;
    const shoulder = this.activeVehicle ? 0 : this.insideRestaurant ? 0.42 : 0.72;

    const targetX = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const targetY = this.activeVehicle ? 1.25 : this.playerY + 1.55;
    const targetZ = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const rightX = -cosY;
    const rightZ = sinY;

    const desiredX = targetX - sinY * dist * Math.cos(this.camPitch) + rightX * shoulder;
    const desiredY = Math.max(0.85, targetY + height * 0.5 + Math.sin(this.camPitch) * dist);
    const desiredZ = targetZ - cosY * dist * Math.cos(this.camPitch) + rightZ * shoulder;

    const dampK = this.activeVehicle ? 9.5 : 15;
    this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, desiredX, dampK, dt);
    this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, desiredY, dampK, dt);
    this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, desiredZ, dampK, dt);

    const lookDist = 18;
    const lookX = targetX + sinY * lookDist + rightX * (shoulder * 0.45);
    const lookY = targetY - Math.sin(this.camPitch) * 6.5;
    const lookZ = targetZ + cosY * lookDist + rightZ * (shoulder * 0.45);

    this.currentCamLook.x = THREE.MathUtils.damp(this.currentCamLook.x, lookX, 18, dt);
    this.currentCamLook.y = THREE.MathUtils.damp(this.currentCamLook.y, lookY, 18, dt);
    this.currentCamLook.z = THREE.MathUtils.damp(this.currentCamLook.z, lookZ, 18, dt);

    const shakeX = this.screenShake > 0.01 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0.01 ? (Math.random() - 0.5) * this.screenShake : 0;
    this.screenShake = THREE.MathUtils.damp(this.screenShake, 0, 12, dt);

    this.camera.position.set(
      this.currentCamPos.x + shakeX,
      this.currentCamPos.y + shakeY,
      this.currentCamPos.z
    );
    this.camera.lookAt(this.currentCamLook);

    const speedRatio = this.activeVehicle
      ? Math.min(1.3, Math.abs(this.activeVehicle.speed) / this.activeVehicle.rig.maxSpeed)
      : 0;
    const desiredFov = 62 + speedRatio * 14;
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    this.sunLight.position.set(targetX + 38, 60, targetZ + 28);
    this.sunLight.target.position.set(targetX, 0, targetZ);
  }

  private emitHud(): void {
    const nearCar = !this.activeVehicle ? this.findNearestVehicle(5.2) : null;
    const minimapEntities: MinimapEntity[] = [];

    // Always mark the "РЕЖИМ АТАКИ" and "Вкусно — и точка" buildings prominently on radar
    minimapEntities.push(
      {
        x: this.world.attackEntrance.x,
        z: this.world.attackEntrance.z,
        type: 'attack_building',
        label: 'Режим атаки',
      },
      {
        x: this.world.restaurantZone.doorX,
        z: this.world.restaurantZone.doorZ,
        type: 'restaurant',
        label: 'Вкусно — и точка',
      }
    );

    for (const v of this.vehicles) {
      if (v === this.activeVehicle || v.health <= 0) continue;
      minimapEntities.push({ x: v.x, z: v.z, type: 'car', label: v.rig.name });
    }
    for (const e of this.enemies) {
      if (e.dying) continue;
      minimapEntities.push({ x: e.x, z: e.z, type: 'enemy' });
    }
    for (const pk of this.pickups) {
      minimapEntities.push({ x: pk.x, z: pk.z, type: 'pickup' });
    }

    const aliveEnemies = this.enemies.reduce((acc, e) => acc + (e.dying ? 0 : 1), 0);
    const spec = WEAPON_SPECS[this.currentWeapon];
    const distAttack = Math.round(
      Math.hypot(this.playerX - this.world.attackEntrance.x, this.playerZ - this.world.attackEntrance.z)
    );

    this.onHudUpdate({
      phase: this.phase,
      gameMode: this.gameMode,
      locationName: this.insideRestaurant ? 'Вкусно — и точка' : 'Дыбенко',
      confirmAttackModal: this.confirmAttackModal,
      restaurantMenuOpen: this.restaurantMenuOpen,
      nearRestaurantCounter: this.nearRestaurantCounter,
      insideRestaurant: this.insideRestaurant,
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      score: this.score,
      bestScore: this.bestScore,
      money: this.money,
      runMoney: this.runMoney,
      kills: this.kills,
      wave: this.wave,
      enemiesRemaining: aliveEnemies,
      weaponId: this.currentWeapon,
      weaponEquipped: this.weaponEquipped,
      weaponMenuOpen: this.weaponMenuOpen,
      weapons: {
        pistol: { ...this.weapons.pistol },
        rifle: { ...this.weapons.rifle },
        shotgun: { ...this.weapons.shotgun },
      },
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - this.reloadTimer / spec.reloadTime : 0,
      inVehicle: Boolean(this.activeVehicle),
      vehicleName: this.activeVehicle ? this.activeVehicle.rig.name : '',
      vehicleHealth: this.activeVehicle ? Math.ceil(this.activeVehicle.health) : 0,
      vehicleMaxHealth: this.activeVehicle ? this.activeVehicle.maxHealth : 100,
      speedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 4.2) : 0,
      nitro: Math.round(this.nitro),
      nearbyVehicleName: nearCar ? nearCar.rig.name : null,
      distanceToAttackBuilding: distAttack,
      pointerLocked: this.pointerLocked,
      cameraMode: this.cameraMode,
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.camYaw,
      minimapEntities,
      killFeed: [...this.killFeed],
      muted: this.sound.isMuted(),
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!this.running) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (!this.running) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // Gentle opacity shimmer on the Attack Mode building portal
    this.world.attackPortalGlow.opacity =
      this.gameMode === 'normal' ? 0.34 + Math.sin(now * 0.004) * 0.14 : 0.12;

    if (this.phase === 'playing' && !this.confirmAttackModal && !this.restaurantMenuOpen) {
      if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      if (this.reloading) {
        this.reloadTimer -= dt;
        if (this.reloadTimer <= 0) this.finishReload();
      }
      if (this.muzzleFlashTimer > 0) {
        this.muzzleFlashTimer -= dt;
        if (this.muzzleFlashTimer <= 0) {
          this.hero.muzzleFlash.visible = false;
          this.muzzleLight.intensity = 0;
        }
      }
      if (this.hitMarker > 0) this.hitMarker = Math.max(0, this.hitMarker - dt * 5.2);
      if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.6);

      if (this.activeVehicle) {
        this.updateDriving(dt);
      } else {
        this.updateOnFoot(dt);
      }
      this.checkAttackBuildingTrigger(dt);
      this.updateRestaurantInteraction(dt, now);
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
      this.updatePickups(dt);
      this.updateParticles(dt);
    } else if (this.phase === 'playing' && this.restaurantMenuOpen) {
      this.updateRestaurantInteraction(dt, now);
    } else if (this.phase === 'menu') {
      const t = now * 0.002;
      this.hero.bodyGroup.position.y = Math.sin(t) * 0.025;
      this.hero.headGroup.rotation.y = Math.sin(t * 0.7) * 0.14;
      this.hero.root.rotation.y = Math.PI;
    }

    this.updatePedestrians(dt);
    this.updateSnowfall(dt, now);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updatePedestrians(dt: number): void {
    const peds = this.world.pedestrians;
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      if (!p.waypoints.length) continue;

      const target = p.waypoints[p.currentWp];
      const dx = target.x - p.root.position.x;
      const dz = target.z - p.root.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.45) {
        p.currentWp = (p.currentWp + 1) % p.waypoints.length;
      } else {
        const step = Math.min(dist, p.speed * dt);
        const nx = dx / dist;
        const nz = dz / dist;
        p.root.position.x += nx * step;
        p.root.position.z += nz * step;

        const targetYaw = Math.atan2(nx, nz);
        let diff = targetYaw - p.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.root.rotation.y += diff * Math.min(1, dt * 8);
      }

      // Classic PS2 alternating arm & leg swing walk cycle
      p.walkPhase += dt * p.speed * 3.4;
      const swing = Math.sin(p.walkPhase) * 0.52;
      p.leftLeg.rotation.x = swing;
      p.rightLeg.rotation.x = -swing;
      p.leftArm.rotation.x = -swing * 0.8;
      p.rightArm.rotation.x = swing * 0.8;
    }
  }

  private updateSnowfall(dt: number, now: number): void {
    const cx = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const cz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    this.snowPoints.position.set(cx, 0, cz);
    this.snowPoints.visible = !this.insideRestaurant;
    if (this.insideRestaurant) return;

    const pos = this.snowPositions;
    const windX = Math.sin(now * 0.0005) * 1.1;
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] += windX * dt;
      pos[i + 1] -= 3.2 * dt;
      if (pos[i + 1] < 0.2) {
        pos[i + 1] = 24;
        pos[i] = (Math.random() - 0.5) * 58;
        pos[i + 2] = (Math.random() - 0.5) * 58;
      } else {
        if (pos[i] > 29) pos[i] -= 58;
        if (pos[i] < -29) pos[i] += 58;
      }
    }
    this.snowPoints.geometry.attributes.position.needsUpdate = true;
  }

  public dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('wheel', this.handleWheel);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.sound.dispose();
    this.textures.dispose();
    this.snowPoints.geometry.dispose();
    (this.snowPoints.material as THREE.Material).dispose();
    this.bulletGeo.dispose();
    this.particleGeo.dispose();
    Object.values(this.playerBulletMats).forEach((m) => m.dispose());
    this.enemyBulletMat.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
