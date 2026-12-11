export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'normal' | 'attack';

export type WeaponId = 'pistol' | 'rifle' | 'shotgun';

export type VehicleArchetype = 'sedan' | 'suv' | 'coupe';

export interface WeaponSpec {
  id: WeaponId;
  slot: 1 | 2 | 3;
  name: string;
  shortName: string;
  damage: number;
  fireRate: number; // shots per second
  magSize: number;
  reloadTime: number; // seconds
  spread: number;
  pellets: number;
  projectileSpeed: number;
  range: number;
  automatic: boolean;
  infiniteReserve: boolean;
  tracerColor: number;
}

export interface WeaponState {
  mag: number;
  reserve: number;
}

export type FoodItemId = 'hamburger' | 'big_hit' | 'cola_nuggets';

export interface FoodMenuItem {
  id: FoodItemId;
  name: string;
  description: string;
  price: number;
  maxHpBonus: number;
  healAmount: number;
}

export const FOOD_MENU_ITEMS: FoodMenuItem[] = [
  {
    id: 'hamburger',
    name: 'Гамбургер',
    description: 'Сочная говяжья котлета с огурчиком и сыром на мягкой булочке.',
    price: 150,
    maxHpBonus: 15,
    healAmount: 45,
  },
  {
    id: 'cola_nuggets',
    name: 'Кола и Наггетсы',
    description: 'Хрустящие куриные наггетсы 9 шт. с ледяной колой.',
    price: 240,
    maxHpBonus: 25,
    healAmount: 75,
  },
  {
    id: 'big_hit',
    name: 'Биг Хит',
    description: 'Две котлеты, фирменный соус и двойная порция энергии Дыбенко.',
    price: 320,
    maxHpBonus: 40,
    healAmount: 999,
  },
];

export const MAX_PLAYER_HEALTH_CAP = 500;

export interface MinimapEntity {
  x: number;
  z: number;
  type: 'enemy' | 'car' | 'pickup' | 'barrel' | 'attack_building' | 'restaurant';
  label?: string;
}

export interface KillFeedItem {
  id: number;
  text: string;
  accent: 'kill' | 'ram' | 'boom' | 'pickup' | 'wave';
}

export interface HudSnapshot {
  phase: GamePhase;
  gameMode: GameMode;
  locationName: string;
  confirmAttackModal: boolean;
  restaurantMenuOpen: boolean;
  nearRestaurantCounter: boolean;
  insideRestaurant: boolean;
  health: number;
  maxHealth: number;
  score: number;
  bestScore: number;
  money: number;
  runMoney: number;
  kills: number;
  wave: number;
  enemiesRemaining: number;
  weaponId: WeaponId;
  weaponEquipped: boolean;
  weaponMenuOpen: boolean;
  weapons: Record<WeaponId, WeaponState>;
  reloading: boolean;
  reloadProgress: number; // 0..1
  inVehicle: boolean;
  vehicleName: string;
  vehicleHealth: number;
  vehicleMaxHealth: number;
  speedKmh: number;
  nitro: number; // 0..100
  nearbyVehicleName: string | null;
  distanceToAttackBuilding: number;
  pointerLocked: boolean;
  cameraMode: 'chase' | 'close';
  hitMarker: number; // 0..1 intensity
  damageFlash: number; // 0..1 intensity
  playerX: number;
  playerZ: number;
  playerYaw: number;
  minimapEntities: MinimapEntity[];
  killFeed: KillFeedItem[];
  muted: boolean;
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  pistol: {
    id: 'pistol',
    slot: 1,
    name: 'Пистолет «Макаров»',
    shortName: 'Макаров',
    damage: 30,
    fireRate: 4.5,
    magSize: 12,
    reloadTime: 1.1,
    spread: 0.014,
    pellets: 1,
    projectileSpeed: 125,
    range: 110,
    automatic: false,
    infiniteReserve: true,
    tracerColor: 0xffd166,
  },
  rifle: {
    id: 'rifle',
    slot: 2,
    name: 'Автомат «Калаш»',
    shortName: 'Калаш',
    damage: 24,
    fireRate: 9.5,
    magSize: 30,
    reloadTime: 1.7,
    spread: 0.026,
    pellets: 1,
    projectileSpeed: 145,
    range: 135,
    automatic: true,
    infiniteReserve: false,
    tracerColor: 0xff9f1c,
  },
  shotgun: {
    id: 'shotgun',
    slot: 3,
    name: 'Дробовик «Обрез»',
    shortName: 'Обрез',
    damage: 21,
    fireRate: 1.4,
    magSize: 6,
    reloadTime: 1.85,
    spread: 0.075,
    pellets: 6,
    projectileSpeed: 110,
    range: 55,
    automatic: false,
    infiniteReserve: false,
    tracerColor: 0xff6b35,
  },
};

export const CHARACTER_PORTRAIT_URL = `${import.meta.env.BASE_URL}assets/aistudio/image_d3ca74a6.png`;
