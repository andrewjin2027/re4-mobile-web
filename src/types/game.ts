export type WeaponId = 'handgun' | 'shotgun' | 'rifle' | 'tmp' | 'magnum';

export type EnemyType = 'ganado' | 'zealot' | 'chainsaw' | 'garrador';

export type PickupType = 'pesetas' | 'ammo_handgun' | 'ammo_shotgun' | 'ammo_rifle' | 'ammo_tmp' | 'ammo_magnum' | 'herb' | 'time_bonus';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  cnName: string;
  description: string;
  price: number;
  baseDamage: number;
  damageStep: number;
  baseCapacity: number;
  capacityStep: number;
  baseReloadTime: number; // seconds
  reloadStep: number;     // seconds reduced per level
  fireRate: number;       // seconds between shots
  spread: number;
  pellets: number;
  range: number;
  automatic: boolean;
  laserColor: number;
  ammoDropAmount: number;
}

export interface WeaponState {
  owned: boolean;
  mag: number;
  reserve: number;
  firepowerLv: number; // 1..5
  reloadLv: number;    // 1..5
  capacityLv: number;  // 1..5
}

export interface SaveData {
  pesetas: number;
  herbs: number;
  maxHealth: number;
  unlockedStage: number; // 1..4
  equippedWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponState>;
  mercenariesBestScore: number;
  bestRanks: Record<string, string>;
}

export interface StageWave {
  delay: number;
  enemies: Array<{ type: EnemyType; count: number; spawnIndex?: number }>;
}

export interface StageConfig {
  id: number;
  key: string;
  title: string;
  cnTitle: string;
  subtitle: string;
  isMercenaries?: boolean;
  timeLimit?: number; // seconds for mercenaries
  fogColor: number;
  skyColor: number;
  groundColor: number;
  ambientIntensity: number;
  targetKills: number;
  bossType?: EnemyType;
  bossName?: string;
  waves: StageWave[];
  playerStart: [number, number, number];
  arenaRadius: number;
  propSeed: number;
}

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  handgun: {
    id: 'handgun',
    name: 'Handgun (Silver Ghost)',
    cnName: '银色幽灵手枪',
    description: '均衡可靠的制式手枪，爆头率高。',
    price: 0,
    baseDamage: 28,
    damageStep: 8,
    baseCapacity: 10,
    capacityStep: 3,
    baseReloadTime: 1.45,
    reloadStep: 0.15,
    fireRate: 0.28,
    spread: 0.012,
    pellets: 1,
    range: 45,
    automatic: false,
    laserColor: 0xff1e1e,
    ammoDropAmount: 10
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun (Riot Gun)',
    cnName: '防暴霰弹枪',
    description: '近距离大范围杀伤，能将群敌击退。',
    price: 1800,
    baseDamage: 18,
    damageStep: 5,
    baseCapacity: 6,
    capacityStep: 2,
    baseReloadTime: 1.9,
    reloadStep: 0.18,
    fireRate: 0.85,
    spread: 0.085,
    pellets: 7,
    range: 18,
    automatic: false,
    laserColor: 0xff3b1e,
    ammoDropAmount: 6
  },
  tmp: {
    id: 'tmp',
    name: 'TMP Submachine Gun',
    cnName: 'TMP 冲锋枪',
    description: '高射速全自动火力，压制尸潮与连击利器。',
    price: 2500,
    baseDamage: 16,
    damageStep: 4,
    baseCapacity: 30,
    capacityStep: 10,
    baseReloadTime: 1.65,
    reloadStep: 0.15,
    fireRate: 0.095,
    spread: 0.032,
    pellets: 1,
    range: 36,
    automatic: true,
    laserColor: 0xff1e1e,
    ammoDropAmount: 25
  },
  rifle: {
    id: 'rifle',
    name: 'Semi-Auto Rifle',
    cnName: '半自动步枪',
    description: '超远射程与高额单体穿透伤害，Boss 克星。',
    price: 3500,
    baseDamage: 85,
    damageStep: 22,
    baseCapacity: 8,
    capacityStep: 2,
    baseReloadTime: 2.0,
    reloadStep: 0.18,
    fireRate: 0.65,
    spread: 0.004,
    pellets: 1,
    range: 80,
    automatic: false,
    laserColor: 0xff0033,
    ammoDropAmount: 5
  },
  magnum: {
    id: 'magnum',
    name: 'Broken Butterfly',
    cnName: '折翼蝴蝶左轮',
    description: '传奇麦格农左轮，一枪足以粉碎强敌。',
    price: 6000,
    baseDamage: 170,
    damageStep: 45,
    baseCapacity: 6,
    capacityStep: 2,
    baseReloadTime: 2.2,
    reloadStep: 0.2,
    fireRate: 0.78,
    spread: 0.008,
    pellets: 1,
    range: 55,
    automatic: false,
    laserColor: 0xff2200,
    ammoDropAmount: 4
  }
};

export const STAGES: StageConfig[] = [
  {
    id: 1,
    key: 'stage_1',
    title: 'STAGE 1: VILLAGE OUTSKIRTS',
    cnTitle: '第一关：村庄外围',
    subtitle: '清理村口感染者，打开通往广场的道路',
    fogColor: 0x262925,
    skyColor: 0x1a1d1a,
    groundColor: 0x3b352a,
    ambientIntensity: 0.75,
    targetKills: 12,
    playerStart: [0, 0, 18],
    arenaRadius: 32,
    propSeed: 101,
    waves: [
      { delay: 0.5, enemies: [{ type: 'ganado', count: 4 }] },
      { delay: 8, enemies: [{ type: 'ganado', count: 4 }] },
      { delay: 16, enemies: [{ type: 'ganado', count: 4 }] }
    ]
  },
  {
    id: 2,
    key: 'stage_2',
    title: 'STAGE 2: VILLAGE SQUARE',
    cnTitle: '第二关：村庄广场（电锯危机）',
    subtitle: '顶住狂暴村民的围攻并击败电锯男 Dr. Salvador',
    fogColor: 0x2b221c,
    skyColor: 0x1e1612,
    groundColor: 0x3f3328,
    ambientIntensity: 0.7,
    targetKills: 15,
    bossType: 'chainsaw',
    bossName: 'DR. SALVADOR (电锯男)',
    playerStart: [0, 0, 20],
    arenaRadius: 34,
    propSeed: 202,
    waves: [
      { delay: 0.5, enemies: [{ type: 'ganado', count: 5 }] },
      { delay: 10, enemies: [{ type: 'ganado', count: 5 }] },
      { delay: 20, enemies: [{ type: 'chainsaw', count: 1 }, { type: 'ganado', count: 4 }] }
    ]
  },
  {
    id: 3,
    key: 'stage_3',
    title: 'STAGE 3: NIGHTMARE FARM',
    cnTitle: '第三关：夜幕农场',
    subtitle: '在迷雾与火光中生存，迎战狂热邪教徒',
    fogColor: 0x151924,
    skyColor: 0x0d1018,
    groundColor: 0x2d2b26,
    ambientIntensity: 0.58,
    targetKills: 18,
    playerStart: [0, 0, 20],
    arenaRadius: 34,
    propSeed: 303,
    waves: [
      { delay: 0.5, enemies: [{ type: 'ganado', count: 4 }, { type: 'zealot', count: 2 }] },
      { delay: 10, enemies: [{ type: 'zealot', count: 5 }] },
      { delay: 22, enemies: [{ type: 'chainsaw', count: 1 }, { type: 'zealot', count: 6 }] }
    ]
  },
  {
    id: 4,
    key: 'stage_4',
    title: 'STAGE 4: CASTLE COURTYARD',
    cnTitle: '第四关：古堡中庭（铁爪瞎子）',
    subtitle: '击败光明教团精锐与 Boss 铁爪瞎子 Garrador',
    fogColor: 0x1c141d,
    skyColor: 0x110c12,
    groundColor: 0x333036,
    ambientIntensity: 0.65,
    targetKills: 16,
    bossType: 'garrador',
    bossName: 'GARRADOR (铁爪瞎子)',
    playerStart: [0, 0, 22],
    arenaRadius: 35,
    propSeed: 404,
    waves: [
      { delay: 0.5, enemies: [{ type: 'zealot', count: 5 }] },
      { delay: 12, enemies: [{ type: 'zealot', count: 6 }] },
      { delay: 22, enemies: [{ type: 'garrador', count: 1 }, { type: 'zealot', count: 4 }] }
    ]
  },
  {
    id: 5,
    key: 'mercenaries',
    title: 'THE MERCENARIES',
    cnTitle: '佣兵模式：极限生存',
    subtitle: '2分钟内尽可能击杀敌人，拾取沙漏延长时间并保持连击！',
    isMercenaries: true,
    timeLimit: 120,
    fogColor: 0x261717,
    skyColor: 0x170d0d,
    groundColor: 0x382e2b,
    ambientIntensity: 0.72,
    targetKills: 999,
    playerStart: [0, 0, 16],
    arenaRadius: 34,
    propSeed: 505,
    waves: [
      { delay: 0.5, enemies: [{ type: 'ganado', count: 6 }] }
    ]
  }
];

export function getWeaponDamage(id: WeaponId, state: WeaponState): number {
  const cfg = WEAPONS[id];
  return cfg.baseDamage + (state.firepowerLv - 1) * cfg.damageStep;
}

export function getWeaponCapacity(id: WeaponId, state: WeaponState): number {
  const cfg = WEAPONS[id];
  return cfg.baseCapacity + (state.capacityLv - 1) * cfg.capacityStep;
}

export function getWeaponReloadTime(id: WeaponId, state: WeaponState): number {
  const cfg = WEAPONS[id];
  return Math.max(0.45, cfg.baseReloadTime - (state.reloadLv - 1) * cfg.reloadStep);
}

export function getUpgradeCost(basePrice: number, currentLv: number): number {
  const base = Math.max(600, Math.round(basePrice * 0.45));
  return Math.round(base * Math.pow(1.45, currentLv - 1));
}
