import { CaseItem, CaseItemKind, PickupType, SaveData, WEAPONS, WeaponId } from '../types/game';

export interface CaseItemMeta {
  kind: CaseItemKind;
  cnName: string;
  shortLabel: string;
  description: string;
  baseW: number;
  baseH: number;
  maxStack: number;
  bgColor: string;
  accentColor: string;
  icon: string;
  weaponId?: WeaponId;
}

export const CASE_ITEM_META: Record<CaseItemKind, CaseItemMeta> = {
  weapon_handgun: {
    kind: 'weapon_handgun',
    cnName: '银色幽灵手枪',
    shortLabel: '银色幽灵',
    description: '9mm 制式手枪（占 3×2 格）。均衡精准，爆头硬直率高。',
    baseW: 3,
    baseH: 2,
    maxStack: 1,
    bgColor: '#2a303b',
    accentColor: '#9fb4cc',
    icon: '🔫',
    weaponId: 'handgun'
  },
  weapon_shotgun: {
    kind: 'weapon_shotgun',
    cnName: '防暴霰弹枪',
    shortLabel: '防暴霰弹枪',
    description: '12号泵动霰弹枪（占 6×2 格）。近战群控霸主，可按 R 键旋转竖放。',
    baseW: 6,
    baseH: 2,
    maxStack: 1,
    bgColor: '#362a22',
    accentColor: '#d98a4e',
    icon: '💥',
    weaponId: 'shotgun'
  },
  weapon_tmp: {
    kind: 'weapon_tmp',
    cnName: 'TMP 冲锋枪',
    shortLabel: 'TMP 冲锋枪',
    description: '紧凑型全自动冲锋枪（占 3×2 格）。极高射速压制敌群。',
    baseW: 3,
    baseH: 2,
    maxStack: 1,
    bgColor: '#283330',
    accentColor: '#66c4a8',
    icon: '⚡',
    weaponId: 'tmp'
  },
  weapon_rifle: {
    kind: 'weapon_rifle',
    cnName: '半自动步枪',
    shortLabel: '半自动步枪',
    description: '高精度狙击步枪（占 6×2 格）。弱点贯穿利器。',
    baseW: 6,
    baseH: 2,
    maxStack: 1,
    bgColor: '#2d2922',
    accentColor: '#c8b06b',
    icon: '🎯',
    weaponId: 'rifle'
  },
  weapon_magnum: {
    kind: 'weapon_magnum',
    cnName: '折翼蝴蝶左轮',
    shortLabel: '麦格农左轮',
    description: '.45 麦格农大威力左轮（占 4×2 格）。Boss 终结者。',
    baseW: 4,
    baseH: 2,
    maxStack: 1,
    bgColor: '#382229',
    accentColor: '#e06c88',
    icon: '👑',
    weaponId: 'magnum'
  },
  ammo_handgun: {
    kind: 'ammo_handgun',
    cnName: '手枪弹药盒',
    shortLabel: '手枪弹药',
    description: '9mm 手枪子弹（每盒上限 30 发，占 2×1 格）。',
    baseW: 2,
    baseH: 1,
    maxStack: 30,
    bgColor: '#28362c',
    accentColor: '#76b888',
    icon: '▪'
  },
  ammo_shotgun: {
    kind: 'ammo_shotgun',
    cnName: '霰弹枪弹药盒',
    shortLabel: '霰弹弹药',
    description: '12号鹿弹（每盒上限 15 发，占 2×1 格）。',
    baseW: 2,
    baseH: 1,
    maxStack: 15,
    bgColor: '#3b2422',
    accentColor: '#e06655',
    icon: '▪'
  },
  ammo_tmp: {
    kind: 'ammo_tmp',
    cnName: '冲锋枪弹药盒',
    shortLabel: 'TMP弹药',
    description: '9mm 高速冲锋枪弹（每盒上限 50 发，占 2×1 格）。',
    baseW: 2,
    baseH: 1,
    maxStack: 50,
    bgColor: '#22333b',
    accentColor: '#5cb8e6',
    icon: '▪'
  },
  ammo_rifle: {
    kind: 'ammo_rifle',
    cnName: '步枪弹药盒',
    shortLabel: '步枪弹药',
    description: '.223 步枪弹药（每盒上限 15 发，占 2×1 格）。',
    baseW: 2,
    baseH: 1,
    maxStack: 15,
    bgColor: '#363122',
    accentColor: '#d9bc5b',
    icon: '▪'
  },
  ammo_magnum: {
    kind: 'ammo_magnum',
    cnName: '麦格农弹药盒',
    shortLabel: '麦格农弹',
    description: '大口径麦格农子弹（每盒上限 12 发，占 2×1 格）。',
    baseW: 2,
    baseH: 1,
    maxStack: 12,
    bgColor: '#382433',
    accentColor: '#e075c4',
    icon: '▪'
  },
  herb_green: {
    kind: 'herb_green',
    cnName: '绿草药',
    shortLabel: '绿草药',
    description: '恢复 55 点体力（占 1×2 格）。可与【红草药】拖动组合为混合草药！',
    baseW: 1,
    baseH: 2,
    maxStack: 1,
    bgColor: '#1d3824',
    accentColor: '#48d66c',
    icon: '🌿'
  },
  herb_red: {
    kind: 'herb_red',
    cnName: '红草药',
    shortLabel: '红草药',
    description: '无法单独服用（占 1×2 格）。在手提箱中将其拖到【绿草药】上可合成满血混合草药！',
    baseW: 1,
    baseH: 2,
    maxStack: 1,
    bgColor: '#3b1c20',
    accentColor: '#eb4d58',
    icon: '🌺'
  },
  herb_mixed: {
    kind: 'herb_mixed',
    cnName: '混合草药 (G+R)',
    shortLabel: 'G+R草药',
    description: '绿+红调配药粉（占 1×2 格）。恢复 100% 全部体力，并永久提升 +5 体力上限！',
    baseW: 1,
    baseH: 2,
    maxStack: 1,
    bgColor: '#2d3820',
    accentColor: '#b5eb4d',
    icon: '🧪'
  },
  spray: {
    kind: 'spray',
    cnName: '急救喷雾',
    shortLabel: '急救喷雾',
    description: '完全恢复 100% 体力（占 1×2 格）。',
    baseW: 1,
    baseH: 2,
    maxStack: 1,
    bgColor: '#1e3330',
    accentColor: '#5ce6c8',
    icon: '🧴'
  }
};

let uidCounter = 1;
export function nextCaseUid(): string {
  uidCounter += 1;
  return `ci_${Date.now().toString(36)}_${uidCounter}`;
}

export function getItemDimensions(item: Pick<CaseItem, 'kind' | 'rotated'>): { w: number; h: number } {
  const meta = CASE_ITEM_META[item.kind];
  return item.rotated ? { w: meta.baseH, h: meta.baseW } : { w: meta.baseW, h: meta.baseH };
}

export function pickupTypeToCaseKind(type: PickupType): CaseItemKind | null {
  switch (type) {
    case 'herb':
      return 'herb_green';
    case 'red_herb':
      return 'herb_red';
    case 'ammo_handgun':
      return 'ammo_handgun';
    case 'ammo_shotgun':
      return 'ammo_shotgun';
    case 'ammo_tmp':
      return 'ammo_tmp';
    case 'ammo_rifle':
      return 'ammo_rifle';
    case 'ammo_magnum':
      return 'ammo_magnum';
    default:
      return null;
  }
}

export function weaponIdToCaseKind(id: WeaponId): CaseItemKind {
  return `weapon_${id}` as CaseItemKind;
}

export function isAreaInBounds(cols: number, rows: number, col: number, row: number, w: number, h: number): boolean {
  return col >= 0 && row >= 0 && col + w <= cols && row + h <= rows;
}

export function getOverlappingItems(
  items: CaseItem[],
  col: number,
  row: number,
  w: number,
  h: number,
  ignoreUid?: string
): CaseItem[] {
  const hits: CaseItem[] = [];
  for (const it of items) {
    if (it.uid === ignoreUid) continue;
    const dim = getItemDimensions(it);
    const overlap =
      col < it.col + dim.w &&
      col + w > it.col &&
      row < it.row + dim.h &&
      row + h > it.row;
    if (overlap) hits.push(it);
  }
  return hits;
}

export function canCombineCaseItems(a: CaseItem, b: CaseItem): boolean {
  if (a.uid === b.uid) return false;
  if (
    (a.kind === 'herb_green' && b.kind === 'herb_red') ||
    (a.kind === 'herb_red' && b.kind === 'herb_green')
  ) {
    return true;
  }
  const meta = CASE_ITEM_META[a.kind];
  if (a.kind === b.kind && meta.maxStack > 1 && b.quantity < meta.maxStack) {
    return true;
  }
  return false;
}

/**
 * Combine source item `a` onto target item `b` in-place.
 * Returns true if `a` was completely consumed/merged into `b`.
 */
export function combineCaseItems(a: CaseItem, b: CaseItem): boolean {
  if (
    (a.kind === 'herb_green' && b.kind === 'herb_red') ||
    (a.kind === 'herb_red' && b.kind === 'herb_green')
  ) {
    b.kind = 'herb_mixed';
    b.quantity = 1;
    return true;
  }
  const meta = CASE_ITEM_META[a.kind];
  if (a.kind === b.kind && meta.maxStack > 1 && b.quantity < meta.maxStack) {
    const space = meta.maxStack - b.quantity;
    const move = Math.min(space, a.quantity);
    b.quantity += move;
    a.quantity -= move;
    return a.quantity <= 0;
  }
  return false;
}

export function findFreeSlot(
  cols: number,
  rows: number,
  items: CaseItem[],
  kind: CaseItemKind
): { col: number; row: number; rotated: boolean } | null {
  const meta = CASE_ITEM_META[kind];
  for (const rotated of [false, true]) {
    const w = rotated ? meta.baseH : meta.baseW;
    const h = rotated ? meta.baseW : meta.baseH;
    if (rotated && meta.baseW === meta.baseH) continue;
    for (let r = 0; r <= rows - h; r++) {
      for (let c = 0; c <= cols - w; c++) {
        if (getOverlappingItems(items, c, r, w, h).length === 0) {
          return { col: c, row: r, rotated };
        }
      }
    }
  }
  return null;
}

/**
 * Attempts to store `quantity` of `kind` into the player's Attache Case.
 * Stacks partial ammo boxes first, then allocates new grid slots.
 * If the case runs out of space, returns `leftoverItem` for manual Tetris placement!
 */
export function tryAddItemToCase(
  save: SaveData,
  kind: CaseItemKind,
  quantity: number
): { added: number; leftoverItem: CaseItem | null } {
  const meta = CASE_ITEM_META[kind];
  let rem = quantity;
  let added = 0;

  // 1. Stack into existing partial ammo boxes first
  if (meta.maxStack > 1) {
    for (const it of save.caseItems) {
      if (rem <= 0) break;
      if (it.kind === kind && it.quantity < meta.maxStack) {
        const take = Math.min(rem, meta.maxStack - it.quantity);
        it.quantity += take;
        rem -= take;
        added += take;
      }
    }
  }

  // 2. Place remaining into free grid slots
  while (rem > 0) {
    const chunk = meta.maxStack > 1 ? Math.min(rem, meta.maxStack) : 1;
    const slot = findFreeSlot(save.caseCols, save.caseRows, save.caseItems, kind);
    if (!slot) {
      syncSaveFromCase(save);
      return {
        added,
        leftoverItem: {
          uid: nextCaseUid(),
          kind,
          col: 0,
          row: 0,
          rotated: false,
          quantity: chunk
        }
      };
    }
    save.caseItems.push({
      uid: nextCaseUid(),
      kind,
      col: slot.col,
      row: slot.row,
      rotated: slot.rotated,
      quantity: chunk
    });
    rem -= chunk;
    added += chunk;
  }

  syncSaveFromCase(save);
  return { added, leftoverItem: null };
}

/**
 * Deducts ammo directly from ammo boxes inside the Attache Case when reloading!
 */
export function consumeAmmoFromCase(save: SaveData, weaponId: WeaponId, needed: number): number {
  const ammoKind = `ammo_${weaponId}` as CaseItemKind;
  // Consume from smallest partial stack first to free up grid slots faster!
  const boxes = save.caseItems
    .filter((i) => i.kind === ammoKind)
    .sort((a, b) => a.quantity - b.quantity);

  let taken = 0;
  for (const box of boxes) {
    if (taken >= needed) break;
    const use = Math.min(box.quantity, needed - taken);
    box.quantity -= use;
    taken += use;
  }
  save.caseItems = save.caseItems.filter((i) => i.quantity > 0);
  syncSaveFromCase(save);
  return taken;
}

/**
 * Consumes a healing item from the Attache Case (used by H shortcut or HUD button)
 */
export function consumeQuickHealFromCase(
  save: SaveData,
  missingHp: number
): { heal: number; maxHpBonus: number; name: string } | null {
  // Prefer Green Herb for moderate damage, Mixed/Spray for critical damage
  const order: CaseItemKind[] =
    missingHp >= 75
      ? ['herb_mixed', 'spray', 'herb_green']
      : ['herb_green', 'herb_mixed', 'spray'];

  for (const k of order) {
    const idx = save.caseItems.findIndex((i) => i.kind === k);
    if (idx !== -1) {
      save.caseItems.splice(idx, 1);
      syncSaveFromCase(save);
      if (k === 'herb_green') return { heal: 55, maxHpBonus: 0, name: '绿草药' };
      if (k === 'herb_mixed') return { heal: 999, maxHpBonus: 5, name: '混合草药 (G+R)' };
      return { heal: 999, maxHpBonus: 0, name: '急救喷雾' };
    }
  }
  return null;
}

/**
 * Auto-organizes all items in the Attache Case neatly (Weapons -> Ammo -> Healing)
 */
export function autoSortCase(save: SaveData): void {
  // Merge partial ammo stacks of the same type first
  const merged: CaseItem[] = [];
  for (const item of save.caseItems) {
    const meta = CASE_ITEM_META[item.kind];
    if (meta.maxStack > 1) {
      const existing = merged.find((m) => m.kind === item.kind && m.quantity < meta.maxStack);
      if (existing) {
        const move = Math.min(meta.maxStack - existing.quantity, item.quantity);
        existing.quantity += move;
        const leftover = item.quantity - move;
        if (leftover > 0) {
          merged.push({ ...item, quantity: leftover });
        }
        continue;
      }
    }
    merged.push({ ...item });
  }

  // Sort by area descending (largest weapons first!)
  merged.sort((a, b) => {
    const ma = CASE_ITEM_META[a.kind];
    const mb = CASE_ITEM_META[b.kind];
    const areaDiff = mb.baseW * mb.baseH - ma.baseW * ma.baseH;
    if (areaDiff !== 0) return areaDiff;
    return a.kind.localeCompare(b.kind);
  });

  const placed: CaseItem[] = [];
  for (const item of merged) {
    const slot = findFreeSlot(save.caseCols, save.caseRows, placed, item.kind);
    if (slot) {
      placed.push({ ...item, col: slot.col, row: slot.row, rotated: slot.rotated });
    } else {
      placed.push(item);
    }
  }
  save.caseItems = placed;
  syncSaveFromCase(save);
}

/**
 * Synchronizes SaveData's summary weapon ownership, reserve ammo & usable heal count from Attache Case
 */
export function syncSaveFromCase(save: SaveData): void {
  const weaponIds = Object.keys(WEAPONS) as WeaponId[];
  for (const wId of weaponIds) {
    const wKind = weaponIdToCaseKind(wId);
    const ammoKind = `ammo_${wId}` as CaseItemKind;
    save.weapons[wId].owned = save.caseItems.some((i) => i.kind === wKind);
    save.weapons[wId].reserve = save.caseItems
      .filter((i) => i.kind === ammoKind)
      .reduce((sum, i) => sum + i.quantity, 0);
  }

  // Ensure equippedWeapon is actually in the case; fallback to first owned weapon
  if (!save.weapons[save.equippedWeapon].owned) {
    const firstOwned = weaponIds.find((id) => save.weapons[id].owned);
    if (firstOwned) save.equippedWeapon = firstOwned;
  }

  // Usable heal items count (Green Herb, Mixed Herb, First Aid Spray)
  save.herbs = save.caseItems.filter(
    (i) => i.kind === 'herb_green' || i.kind === 'herb_mixed' || i.kind === 'spray'
  ).length;
}

/**
 * Builds initial Attache Case layout from legacy/default SaveData
 */
export function buildInitialCaseFromSave(save: SaveData): void {
  save.caseItems = [];
  const weaponIds = Object.keys(WEAPONS) as WeaponId[];
  for (const wId of weaponIds) {
    if (save.weapons[wId].owned) {
      tryAddItemToCase(save, weaponIdToCaseKind(wId), 1);
      if (save.weapons[wId].reserve > 0) {
        tryAddItemToCase(save, `ammo_${wId}` as CaseItemKind, save.weapons[wId].reserve);
      }
    }
  }
  const herbCount = Math.max(1, save.herbs);
  for (let i = 0; i < herbCount; i++) {
    tryAddItemToCase(save, 'herb_green', 1);
  }
  // Also start with 1 Red Herb in the case so players can immediately try combining G+R!
  tryAddItemToCase(save, 'herb_red', 1);
  syncSaveFromCase(save);
}
