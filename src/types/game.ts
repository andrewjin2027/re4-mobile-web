export type WeaponId = 'handgun' | 'shotgun' | 'rifle' | 'tmp' | 'magnum';

export type EnemyType = 'ganado' | 'zealot' | 'chainsaw' | 'garrador';

export type PickupType =
  | 'pesetas'
  | 'ammo_handgun'
  | 'ammo_shotgun'
  | 'ammo_rifle'
  | 'ammo_tmp'
  | 'ammo_magnum'
  | 'herb'
  | 'red_herb'
  | 'time_bonus'
  | 'treasure'
  | 'key_item';

export type CaseItemKind =
  | 'weapon_handgun'
  | 'weapon_shotgun'
  | 'weapon_tmp'
  | 'weapon_rifle'
  | 'weapon_magnum'
  | 'ammo_handgun'
  | 'ammo_shotgun'
  | 'ammo_tmp'
  | 'ammo_rifle'
  | 'ammo_magnum'
  | 'herb_green'
  | 'herb_red'
  | 'herb_mixed'
  | 'spray';

export interface CaseItem {
  uid: string;
  kind: CaseItemKind;
  col: number;
  row: number;
  rotated: boolean; // false = baseW x baseH, true = baseH x baseW
  quantity: number; // stack count for ammo, 1 for weapons/herbs
}

export interface CodecLine {
  speaker: string;
  role: string;
  text: string;
}

export interface LoreNote {
  title: string;
  lines: string[];
}

export interface PuzzleConfig {
  title: string;
  hint: string;
  symbols: string[];
  solution: [number, number, number]; // 3-dial target indices
  rewardText: string;
}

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
  baseReloadTime: number;
  reloadStep: number;
  fireRate: number;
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
  firepowerLv: number;
  reloadLv: number;
  capacityLv: number;
}

export interface SaveData {
  pesetas: number;
  herbs: number;
  maxHealth: number;
  unlockedStage: number;
  equippedWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponState>;
  caseCols: number;
  caseRows: number;
  caseItems: CaseItem[];
  mercenariesBestScore: number;
  bestRanks: Record<string, string>;
  lastSaveTime?: string;
  saveCount?: number;
}

export interface StageWave {
  delay: number;
  enemies: Array<{ type: EnemyType; count: number }>;
}

export interface StageConfig {
  id: number;
  key: string;
  title: string;
  cnTitle: string;
  subtitle: string;
  objectiveSummary: string;
  isMercenaries?: boolean;
  timeLimit?: number;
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
  codecIntro: CodecLine[];
  loreNote?: LoreNote;
  puzzle?: PuzzleConfig;
  keyItemName?: string;
}

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  handgun: {
    id: 'handgun',
    name: 'Handgun (Silver Ghost)',
    cnName: '银色幽灵手枪',
    description: '均衡可靠的制式手枪，爆头率高，适合点射硬直。',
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
    range: 48,
    automatic: false,
    laserColor: 0xff1e1e,
    ammoDropAmount: 10
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun (Riot Gun)',
    cnName: '防暴霰弹枪',
    description: '近距离大范围杀伤，能将群敌轰退。',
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
    range: 20,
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
    range: 38,
    automatic: true,
    laserColor: 0xff1e1e,
    ammoDropAmount: 25
  },
  rifle: {
    id: 'rifle',
    name: 'Semi-Auto Rifle',
    cnName: '半自动步枪',
    description: '超远射程与高额单体穿透伤害，高台狙击与 Boss 克星。',
    price: 3500,
    baseDamage: 88,
    damageStep: 22,
    baseCapacity: 8,
    capacityStep: 2,
    baseReloadTime: 2.0,
    reloadStep: 0.18,
    fireRate: 0.65,
    spread: 0.004,
    pellets: 1,
    range: 85,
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
    baseDamage: 175,
    damageStep: 45,
    baseCapacity: 6,
    capacityStep: 2,
    baseReloadTime: 2.2,
    reloadStep: 0.2,
    fireRate: 0.78,
    spread: 0.008,
    pellets: 1,
    range: 58,
    automatic: false,
    laserColor: 0xff2200,
    ammoDropAmount: 4
  }
};

export const STAGES: StageConfig[] = [
  {
    id: 1,
    key: 'stage_1',
    title: 'CHAPTER 1-1: MOUNTAIN TRAIL & VILLAGE',
    cnTitle: '第一章：林间山径与迷雾村口',
    subtitle: '沿蜿蜒山径深入村庄：林间哨卡 → 峡谷木桥 → 村道挂锁铁门 → 山顶祭坛撤离门',
    objectiveSummary: '沿山路向北推进，击碎铁门挂锁、搜查木屋线索并开启山顶圣殿门',
    fogColor: 0x2a2722,
    skyColor: 0x1b1916,
    groundColor: 0x453b2e,
    ambientIntensity: 0.68,
    targetKills: 12,
    playerStart: [-2, 0, 41],
    arenaRadius: 60,
    propSeed: 101,
    keyItemName: '生锈的村庄钥匙',
    codecIntro: [
      {
        speaker: '英格丽·哈妮根',
        role: '白宫通讯官 (CODEC)',
        text: '里昂，顺着这条林间峡谷山路一直向北推进，穿过木桥就能进入村庄核心区。'
      },
      {
        speaker: '里昂·S·肯尼迪',
        role: '特工',
        text: '明白。路边有猎人安全屋可以存档，如果遇到上锁的铁栅门，直接开枪或用刀击碎黄色挂锁就能继续前进。'
      }
    ],
    loreNote: {
      title: '【泛黄的村长日志】',
      lines: [
        '“村道北头的铁栅门被挂上了铜锁，以防外乡人闯入中央广场。”',
        '“而广场尽头通往山顶圣殿的石门，必须按顺序旋转三重纹章：先见【乌鸦】，次拜【圆月】，终献【圣杯】。”'
      ]
    },
    puzzle: {
      title: '山顶石门纹章机关',
      hint: '查阅村道木屋内的《村长日志》，按正确顺序旋转三枚纹章开启石门。',
      symbols: ['🦅 乌鸦', '🌙 圆月', '🏆 圣杯', '🔥 烈火'],
      solution: [0, 1, 2],
      rewardText: '轰隆——山顶圣殿大门缓缓敞开！消灭前方守卫并踏入撤离拱门！'
    },
    waves: [
      { delay: 0, enemies: [{ type: 'ganado', count: 2 }] },
      { delay: 1, enemies: [{ type: 'ganado', count: 3 }] },
      { delay: 2, enemies: [{ type: 'ganado', count: 4 }] },
      { delay: 3, enemies: [{ type: 'ganado', count: 3 }] }
    ]
  },
  {
    id: 2,
    key: 'stage_2',
    title: 'CHAPTER 1-2: CANYON & VILLAGE SQUARE',
    cnTitle: '第二章：峡谷村道与电锯危机',
    subtitle: '突破峡谷封锁线深入中央广场，迎战山顶守卫电锯男 Dr. Salvador！',
    objectiveSummary: '突破村道挂锁铁门 → 搜寻钟楼密码 → 击败山顶电锯男并撤离',
    fogColor: 0x33241b,
    skyColor: 0x20150f,
    groundColor: 0x47382b,
    ambientIntensity: 0.65,
    targetKills: 14,
    bossType: 'chainsaw',
    bossName: 'DR. SALVADOR (电锯男)',
    playerStart: [-2, 0, 41],
    arenaRadius: 60,
    propSeed: 202,
    keyItemName: '教堂徽章',
    codecIntro: [
      {
        speaker: '里昂·S·肯尼迪',
        role: '特工',
        text: '峡谷深处传来电锯的轰鸣……必须一路杀穿村道和广场，从北侧山顶拱门突围！'
      },
      {
        speaker: '英格丽·哈妮根',
        role: '白宫通讯官 (CODEC)',
        text: '善用广场东侧的悬崖高台和沿途红油桶，千万别在狭窄路段被电锯逼入死角！'
      }
    ],
    loreNote: {
      title: '【教堂敲钟人的便条】',
      lines: [
        '“戴麻袋的电锯疯子守在北面的圣殿高台上！”',
        '“开启高台石门的铜环密码是：烈火焚村（🔥），圣钟长鸣（🔔），双月降临（🌙）。”'
      ]
    },
    puzzle: {
      title: '钟楼高台石门锁',
      hint: '根据村道木屋内的《敲钟人便条》调整三枚铜环。',
      symbols: ['🔥 烈火', '🔔 圣钟', '🌙 圆月', '⚔️ 铁剑'],
      solution: [0, 1, 2],
      rewardText: '石门洞开！小心迎面冲来的电锯狂魔！'
    },
    waves: [
      { delay: 0, enemies: [{ type: 'ganado', count: 3 }] },
      { delay: 1, enemies: [{ type: 'ganado', count: 4 }] },
      { delay: 2, enemies: [{ type: 'ganado', count: 4 }] },
      { delay: 3, enemies: [{ type: 'chainsaw', count: 1 }, { type: 'ganado', count: 3 }] }
    ]
  },
  {
    id: 3,
    key: 'stage_3',
    title: 'CHAPTER 2-1: NIGHTMARE RAVINE',
    cnTitle: '第三章：夜幕峡谷与异教农场',
    subtitle: '在夜色中穿越吊桥与农舍街道，破译教团石门，杀向古堡外围！',
    objectiveSummary: '沿夜幕山道向北推进 → 破译教团祭坛 → 突入撤离拱门',
    fogColor: 0x121724,
    skyColor: 0x090c14,
    groundColor: 0x2e2c27,
    ambientIntensity: 0.56,
    targetKills: 16,
    playerStart: [-2, 0, 41],
    arenaRadius: 60,
    propSeed: 303,
    keyItemName: '光明教团圣印',
    codecIntro: [
      {
        speaker: '路易斯·塞拉',
        role: '神秘研究员',
        text: '穿过前面那座峡谷木桥就是光明教团控制的夜幕农场了，小心手持钉头锤的黑袍教徒！'
      },
      {
        speaker: '里昂·S·肯尼迪',
        role: '特工',
        text: '收到，一路向北杀过去。'
      }
    ],
    loreNote: {
      title: '【光明教团密文】',
      lines: [
        '“献给伟大的萨德勒教主：唯有遵循寄生虫的演化之序，方能打开北境石门。”',
        '“顺序：虫卵（👁️）→ 血祭（🩸）→ 王冠（👑）。”'
      ]
    },
    puzzle: {
      title: '光明教团石门密码',
      hint: '查阅村道木屋内的《教团密文》，按演化顺序排列石盘。',
      symbols: ['👁️ 虫卵', '🩸 血祭', '👑 王冠', '💀 骷髅'],
      solution: [0, 1, 2],
      rewardText: '祭坛发出幽紫光芒，通往古堡的高台大门已开启！'
    },
    waves: [
      { delay: 0, enemies: [{ type: 'ganado', count: 2 }, { type: 'zealot', count: 1 }] },
      { delay: 1, enemies: [{ type: 'zealot', count: 4 }] },
      { delay: 2, enemies: [{ type: 'zealot', count: 5 }] },
      { delay: 3, enemies: [{ type: 'chainsaw', count: 1 }, { type: 'zealot', count: 4 }] }
    ]
  },
  {
    id: 4,
    key: 'stage_4',
    title: 'CHAPTER 3-1: CASTLE APPROACH & GARRADOR',
    cnTitle: '第四章：古堡长廊与铁爪瞎子',
    subtitle: '沿古堡外围石桥与回廊层层推进，在内廷高台决战铁爪瞎子 Garrador！',
    objectiveSummary: '突破外庭挂锁铁门 → 开启内廷机关门 → 击败铁爪瞎子并踏入终点门',
    fogColor: 0x1c1321,
    skyColor: 0x0f0a12,
    groundColor: 0x35313b,
    ambientIntensity: 0.62,
    targetKills: 16,
    bossType: 'garrador',
    bossName: 'GARRADOR (铁爪瞎子)',
    playerStart: [-2, 0, 41],
    arenaRadius: 60,
    propSeed: 404,
    keyItemName: '白金圣杯',
    codecIntro: [
      {
        speaker: '雷蒙·萨拉扎',
        role: '古堡城主',
        text: '欢迎踏上古堡的朝圣长廊，肯尼迪先生！看看你能不能活着走到尽头的内廷大门！'
      },
      {
        speaker: '里昂·S·肯尼迪',
        role: '特工',
        text: 'Garrador 背部暴露着发光寄生虫弱点，决战时绕到它身后开火！'
      }
    ],
    loreNote: {
      title: '【古堡狱卒的手记】',
      lines: [
        '“Garrador 正面覆盖重甲，唯有它背部突出的红色寄生虫是致命弱点。”',
        '“内廷大门的开启纹章为：白金圣杯（🏆）→ 铁爪印（⚔️）→ 城主王冠（👑）。”'
      ]
    },
    puzzle: {
      title: '古堡内廷铁闸机关',
      hint: '按照《狱卒手记》中的顺序旋转纹章以开启内廷大门。',
      symbols: ['🏆 圣杯', '⚔️ 铁爪', '👑 王冠', '🔥 烈火'],
      solution: [0, 1, 2],
      rewardText: '轰隆隆——古堡内廷大门已敞开，铁爪瞎子冲出来了！'
    },
    waves: [
      { delay: 0, enemies: [{ type: 'zealot', count: 3 }] },
      { delay: 1, enemies: [{ type: 'zealot', count: 4 }] },
      { delay: 2, enemies: [{ type: 'zealot', count: 5 }] },
      { delay: 3, enemies: [{ type: 'garrador', count: 1 }, { type: 'zealot', count: 3 }] }
    ]
  },
  {
    id: 5,
    key: 'mercenaries',
    title: 'THE MERCENARIES',
    cnTitle: '佣兵模式：全图极限生存',
    subtitle: '全区域大门敞开！穿梭于峡谷吊桥、村道、悬崖高台与山顶圣殿，拾取沙漏冲击高分！',
    objectiveSummary: '在倒计时结束前穿梭全图连续击杀敌人，冲击 S 评价！',
    isMercenaries: true,
    timeLimit: 120,
    fogColor: 0x291515,
    skyColor: 0x160a0a,
    groundColor: 0x3b2f2c,
    ambientIntensity: 0.68,
    targetKills: 999,
    playerStart: [0, 1.6, -28],
    arenaRadius: 60,
    propSeed: 505,
    codecIntro: [
      {
        speaker: '佣兵模式简报',
        role: 'THE MERCENARIES',
        text: '全图四大区域已全部贯通！利用峡谷桥、广场油桶和悬崖高台维持连击（Combo），拾取沙漏 +30 秒！'
      }
    ],
    waves: [{ delay: 0.5, enemies: [{ type: 'ganado', count: 6 }] }]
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
