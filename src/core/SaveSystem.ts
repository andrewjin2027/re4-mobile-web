import { buildInitialCaseFromSave, syncSaveFromCase } from './InventorySystem';
import { SaveData, WEAPONS, WeaponId } from '../types/game';

const STORAGE_KEY = 're4_mobile_web_save_v1';

export function createDefaultSave(): SaveData {
  const save: SaveData = {
    pesetas: 1200,
    herbs: 2,
    maxHealth: 100,
    unlockedStage: 1,
    equippedWeapon: 'handgun',
    caseCols: 8,
    caseRows: 5,
    caseItems: [],
    weapons: {
      handgun: {
        owned: true,
        mag: WEAPONS.handgun.baseCapacity,
        reserve: 30,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      },
      shotgun: {
        owned: false,
        mag: WEAPONS.shotgun.baseCapacity,
        reserve: 0,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      },
      tmp: {
        owned: false,
        mag: WEAPONS.tmp.baseCapacity,
        reserve: 0,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      },
      rifle: {
        owned: false,
        mag: WEAPONS.rifle.baseCapacity,
        reserve: 0,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      },
      magnum: {
        owned: false,
        mag: WEAPONS.magnum.baseCapacity,
        reserve: 0,
        firepowerLv: 1,
        reloadLv: 1,
        capacityLv: 1
      }
    },
    mercenariesBestScore: 0,
    bestRanks: {}
  };
  buildInitialCaseFromSave(save);
  return save;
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
    const loaded: SaveData = {
      ...def,
      ...parsed,
      caseCols: parsed.caseCols ?? 8,
      caseRows: parsed.caseRows ?? 5,
      caseItems: Array.isArray(parsed.caseItems) ? parsed.caseItems : [],
      weapons: mergedWeapons,
      bestRanks: { ...def.bestRanks, ...(parsed.bestRanks || {}) }
    };
    if (!Array.isArray(parsed.caseItems) || loaded.caseItems.length === 0) {
      buildInitialCaseFromSave(loaded);
    } else {
      syncSaveFromCase(loaded);
    }
    return loaded;
  } catch {
    return createDefaultSave();
  }
}

export function saveGameData(data: SaveData): void {
  try {
    syncSaveFromCase(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
