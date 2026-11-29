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
  | 'time_bonus'
  | 'treasure'
  | 'key_item';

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
    title: 'CHAPTER 1-1: VILLAGE OUTSKIRTS',
    cnTitle: '第一章：迷雾村口',
    subtitle: '探索木屋寻找线索与【教堂纹章】，解开石碑机关开启北侧铁门',
    objectiveSummary: '探索木屋获取线索 → 解开石碑机关 → 击败残余感染者',
    fogColor: 0x2a2722,
    skyColor: 0x1b1916,
    groundColor: 0x453b2e,
    ambientIntensity: 0.68,
    targetKills: 10,
    playerStart: [0, 0, 20],
    arenaRadius: 34,
    propSeed: 101,
    keyItemName: '生锈的村庄钥匙',
    codecIntro: [
      {
        speaker: '英格丽·哈妮根',
        role: '白宫通讯官 (CODEC)',
        text: '里昂，收到吗？目击情报显示总统女儿阿什莉就在前方的偏远村庄。'
      },
      {
        speaker: '里昂·S·肯尼迪',
        role: '特工',
        text: '收到。这里的村民不太对劲……而且通往广场的大门被古老的石碑机关锁住了。我先搜查周围的木屋。'
      }
    ],
    loreNote: {
      title: '【泛黄的村长日志】',
      lines: [
        '“外乡人越来越多，村长下令封锁通往教堂的北门。”',
        '“只有虔诚的教徒才知道石碑的三重纹章顺序：先见【乌鸦】，次拜【圆月】，终献【圣杯】。”',
        '“另外，安全屋里的打字机还有色带，可以在那里记录行程……”'
      ]
    },
    puzzle: {
      title: '村口石碑纹章机关',
      hint: '提示：查阅木屋内的《村长日志》，按正确顺序旋转三枚纹章。',
      symbols: ['🦅 乌鸦', '🌙 圆月', '🏆 圣杯', '🔥 烈火'],
      solution: [0, 1, 2],
      rewardText: '咔哒一声！石碑机关解开，北侧大门的封印已解除，并获得 600 PTAS！'
    },
    waves: [
      { delay: 1.5, enemies: [{ type: 'ganado', count: 4 }] },
      { delay: 14, enemies: [{ type: 'ganado', count: 3 }] },
      { delay: 26, enemies: [{ type: 'ganado', count: 3 }] }
    ]
  },
  {
    id: 2,
    key: 'stage_2',
    title: 'CHAPTER 1-2: VILLAGE SQUARE',
    cnTitle: '第二章：村庄广场（电锯危机）',
    subtitle: '登上木屋高台周旋，解开钟楼密码并击败电锯男 Dr. Salvador',
    objectiveSummary: '解开钟楼祭坛机关 + 击杀电锯男 Dr. Salvador',
    fogColor: 0x33241b,
    skyColor: 0x20150f,
    groundColor: 0x47382b,
    ambientIntensity: 0.65,
    targetKills: 12,
    bossType: 'chainsaw',
    bossName: 'DR. SALVADOR (电锯男)',
    playerStart: [0, 0, 21],
    arenaRadius: 35,
    propSeed: 202,
    keyItemName: '教堂徽章',
    codecIntro: [
      {
        speaker: '里昂·S·肯尼迪',
        role: '特工',
        text: '听见电锯的声音了……广场上全是狂暴的村民！如果能抢占高台或者引爆红油桶，胜算会大得多。'
      },
      {
        speaker: '英格丽·哈妮根',
        role: '白宫通讯官 (CODEC)',
        text: '小心那个戴麻袋的家伙，别让他近身！试着解开广场的钟楼机关敲响警钟！'
      }
    ],
    loreNote: {
      title: '【教堂敲钟人的便条】',
      lines: [
        '“电锯疯子把广场堵死了！只要敲响教堂大钟，村民就会像着魔一样停止攻击。”',
        '“钟楼锁的密码是：烈火焚村（🔥），圣钟长鸣（🔔），双月降临（🌙）。”'
      ]
    },
    puzzle: {
      title: '钟楼警钟启动锁',
      hint: '根据《敲钟人的便条》调整三枚铜环，启动广场警钟。',
      symbols: ['🔥 烈火', '🔔 圣钟', '🌙 圆月', '⚔️ 铁剑'],
      solution: [0, 1, 2],
      rewardText: '铛——！教堂大钟轰然鸣响！获得 800 PTAS 与补给！'
    },
    waves: [
      { delay: 1.0, enemies: [{ type: 'ganado', count: 4 }] },
      { delay: 12, enemies: [{ type: 'ganado', count: 4 }] },
      { delay: 22, enemies: [{ type: 'chainsaw', count: 1 }, { type: 'ganado', count: 3 }] }
    ]
  },
  {
    id: 3,
    key: 'stage_3',
    title: 'CHAPTER 2-1: NIGHTMARE FARM',
    cnTitle: '第三章：夜幕农场',
    subtitle: '深入迷雾夜幕下的农场与木屋，破译光明教团祭坛并击退邪教徒',
    objectiveSummary: '探索高台与木屋 → 破译教团祭坛 → 清除邪教徒',
    fogColor: 0x121724,
    skyColor: 0x090c14,
    groundColor: 0x2e2c27,
    ambientIntensity: 0.52,
    targetKills: 14,
    playerStart: [0, 0, 21],
    arenaRadius: 35,
    propSeed: 303,
    keyItemName: '光明教团圣印',
    codecIntro: [
      {
        speaker: '路易斯·塞拉',
        role: '神秘研究员',
        text: '嘿，美国警察，天黑之后这些家伙更危险了——光明教团的邪教徒已经渗透了农场。'
      },
      {
        speaker: '里昂·S·肯尼迪',
        role: '特工',
        text: '看来想前往古堡，必须先破译这里的教团石碑。'
      }
    ],
    loreNote: {
      title: '【光明教团密文】',
      lines: [
        '“献给伟大的萨德勒教主：唯有遵循寄生虫的演化之序，方能踏入古堡。”',
        '“顺序：虫卵（👁️）→ 血祭（🩸）→ 王冠（👑）。”'
      ]
    },
    puzzle: {
      title: '光明教团祭坛密码',
      hint: '查阅农场木屋内的《教团密文》，按演化顺序排列石盘。',
      symbols: ['👁️ 虫卵', '🩸 血祭', '👑 王冠', '💀 骷髅'],
      solution: [0, 1, 2],
      rewardText: '祭坛发出幽紫光芒，通往古堡的暗门开启！获得 1000 PTAS！'
    },
    waves: [
      { delay: 1.0, enemies: [{ type: 'ganado', count: 3 }, { type: 'zealot', count: 2 }] },
      { delay: 12, enemies: [{ type: 'zealot', count: 4 }] },
      { delay: 24, enemies: [{ type: 'chainsaw', count: 1 }, { type: 'zealot', count: 4 }] }
    ]
  },
  {
    id: 4,
    key: 'stage_4',
    title: 'CHAPTER 3-1: CASTLE COURTYARD',
    cnTitle: '第四章：古堡中庭（铁爪瞎子）',
    subtitle: '瞄准铁爪瞎子 Garrador 背部寄生虫弱点，解开中庭铁闸机关！',
    objectiveSummary: '解开中庭铁闸机关 + 击败铁爪瞎子 Garrador',
    fogColor: 0x1c1321,
    skyColor: 0x0f0a12,
    groundColor: 0x35313b,
    ambientIntensity: 0.6,
    targetKills: 14,
    bossType: 'garrador',
    bossName: 'GARRADOR (铁爪瞎子)',
    playerStart: [0, 0, 22],
    arenaRadius: 36,
    propSeed: 404,
    keyItemName: '白金圣杯',
    codecIntro: [
      {
        speaker: '雷蒙·萨拉扎',
        role: '古堡城主',
        text: '欢迎来到我的古堡，肯尼迪先生！我为你准备了最忠实的铁爪宠物——它虽然双目失明，但听觉极其敏锐。'
      },
      {
        speaker: '里昂·S·肯尼迪',
        role: '特工',
        text: '它背后暴露着发光的寄生虫！绕到它身后或者登上高台攻击它的弱点！'
      }
    ],
    loreNote: {
      title: '【古堡狱卒的手记】',
      lines: [
        '“Garrador 正面覆盖重甲，唯有它背部突出的红色寄生虫是致命弱点。”',
        '“中庭铁闸的紧急开启纹章为：白金圣杯（🏆）→ 铁爪印（⚔️）→ 城主王冠（👑）。”'
      ]
    },
    puzzle: {
      title: '古堡中庭铁闸机关',
      hint: '按照《狱卒手记》中的顺序旋转纹章以升起铁闸。',
      symbols: ['🏆 圣杯', '⚔️ 铁爪', '👑 王冠', '🔥 烈火'],
      solution: [0, 1, 2],
      rewardText: '轰隆隆——中庭铁闸已升起！获得 1500 PTAS！'
    },
    waves: [
      { delay: 1.0, enemies: [{ type: 'zealot', count: 4 }] },
      { delay: 12, enemies: [{ type: 'zealot', count: 5 }] },
      { delay: 22, enemies: [{ type: 'garrador', count: 1 }, { type: 'zealot', count: 4 }] }
    ]
  },
  {
    id: 5,
    key: 'mercenaries',
    title: 'THE MERCENARIES',
    cnTitle: '佣兵模式：极限生存',
    subtitle: '2分钟内利用高台、油桶与连击获取高分，拾取时间沙漏延长时间！',
    objectiveSummary: '在倒计时结束前尽可能连续击杀敌人，冲击 S 评价！',
    isMercenaries: true,
    timeLimit: 120,
    fogColor: 0x291515,
    skyColor: 0x160a0a,
    groundColor: 0x3b2f2c,
    ambientIntensity: 0.68,
    targetKills: 999,
    playerStart: [0, 0, 18],
    arenaRadius: 35,
    propSeed: 505,
    codecIntro: [
      {
        speaker: '佣兵模式简报',
        role: 'THE MERCENARIES',
        text: '在 120 秒内连续击杀敌人维持连击倍率（Combo），拾取发光沙漏可增加 +30 秒！'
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
