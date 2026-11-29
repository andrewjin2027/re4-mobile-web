import { SaveData, WEAPONS, WeaponId } from '../types/game';

const STORAGE_KEY = 're4_mobile_web_save_v1';

export function createDefaultSave(): SaveData {
  return {
    pesetas: 1200,
    herbs: 2,
    maxHealth: 100,
    unlockedStage: 1,
    equippedWeapon: 'handgun',
    weapons: {
      handgun: {
        owned: true,
        mag: WEAPONS.handgun.baseCapacity,
        reserve: 35,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      },
      shotgun: {
        owned: false,
        mag: WEAPONS.shotgun.baseCapacity,
        reserve: 12,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      },
      tmp: {
        owned: false,
        mag: WEAPONS.tmp.baseCapacity,
        reserve: 60,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      },
      rifle: {
        owned: false,
        mag: WEAPONS.rifle.baseCapacity,
        reserve: 10,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      },
      magnum: {
        owned: false,
        mag: WEAPONS.magnum.baseCapacity,
        reserve: 6,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      }
    },
    mercenariesBestScore: 0,
    bestRanks: {}
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const def = createDefaultSave();
    const mergedWeapons = { ...def.weapons };
    if (parsed.weapons) {
      (Object.keys(def.weapons) as WeaponId[]).forEach((id) => {
        if (parsed.weapons?.[id]) {
          mergedWeapons[id] = { ...def.weapons[id], ...parsed.weapons[id] };
        }
      });
    }
    return {
      ...def,
      ...parsed,
      weapons: mergedWeapons,
      bestRanks: { ...def.bestRanks, ...(parsed.bestRanks || {}) }
    };
  } catch {
    return createDefaultSave();
  }
}

export function saveGameData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
