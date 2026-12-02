import { SoundEngine } from '../audio/SoundEngine';
import { InputManager } from '../core/InputManager';
import {
  CASE_ITEM_META,
  autoSortCase,
  canCombineCaseItems,
  combineCaseItems,
  findFreeSlot,
  getItemDimensions,
  getOverlappingItems,
  isAreaInBounds,
  syncSaveFromCase,
  tryAddItemToCase,
  weaponIdToCaseKind
} from '../core/InventorySystem';
import { saveGameData } from '../core/SaveSystem';
import { GameEngine, HudSnapshot, StageResult } from '../game/GameEngine';
import {
  CaseItem,
  CaseItemKind,
  STAGES,
  SaveData,
  StageConfig,
  WEAPONS,
  WeaponId,
  getUpgradeCost,
  getWeaponCapacity,
  getWeaponDamage,
  getWeaponReloadTime
} from '../types/game';

export class UIManager {
  private root: HTMLElement;
  private save: SaveData;
  private engine: GameEngine;
  private input: InputManager;
  private sound: SoundEngine;

  private screen: 'menu' | 'merchant' | 'playing' | 'paused' | 'modal' | 'result' = 'menu';
  private lastResult: StageResult | null = null;
  private showTouchControls = false;
  private modalCleanup: (() => void) | null = null;

  private hudRefs: {
    hpCircle?: SVGCircleElement;
    ammoMag?: HTMLElement;
    ammoRes?: HTMLElement;
    weaponTag?: HTMLElement;
    killsText?: HTMLElement;
    zoneText?: HTMLElement;
    progressBar?: HTMLElement;
    objectiveText?: HTMLElement;
    pesetasText?: HTMLElement;
    herbsBtn?: HTMLButtonElement;
    kickPrompt?: HTMLElement;
    interactPrompt?: HTMLElement;
    dropTag?: HTMLElement;
    dropLabels?: HTMLElement;
    bossBox?: HTMLElement;
    bossName?: HTMLElement;
    bossFill?: HTMLElement;
    mercBox?: HTMLElement;
    mercTime?: HTMLElement;
    mercScore?: HTMLElement;
    mercCombo?: HTMLElement;
    banner?: HTMLElement;
    feedBox?: HTMLElement;
    vignette?: HTMLElement;
    reloadTag?: HTMLElement;
  } = {};

  constructor(
    root: HTMLElement,
    save: SaveData,
    engine: GameEngine,
    input: InputManager,
    sound: SoundEngine
  ) {
    this.root = root;
    this.save = save;
    this.engine = engine;
    this.input = input;
    this.sound = sound;
    this.showTouchControls = input.isTouchDevice();
    this.renderMenu();
  }

  private clearModalCleanup(): void {
    if (this.modalCleanup) {
      this.modalCleanup();
      this.modalCleanup = null;
    }
  }

  public showMenu(): void {
    this.clearModalCleanup();
    this.screen = 'menu';
    this.engine.stop();
    saveGameData(this.save);
    this.renderMenu();
  }

  public showMerchant(): void {
    this.clearModalCleanup();
    this.screen = 'merchant';
    this.sound.playMerchant();
    this.renderMerchant();
  }

  public showPause(): void {
    if (this.screen !== 'playing') return;
    this.clearModalCleanup();
    this.screen = 'paused';
    this.engine.setPaused(true);
    this.renderPauseOverlay();
  }

  public resumeGame(): void {
    this.clearModalCleanup();
    this.screen = 'playing';
    this.engine.setPaused(false);
    this.renderHud();
    this.input.tryLockPointer();
  }

  /**
   * Iconic Resident Evil 4 Attache Case Grid Inventory (Tetris rotation, swap, combine, equip, heal)
   */
  public showAttacheCase(pendingOverflow?: CaseItem, onPendingPlaced?: () => void): void {
    this.clearModalCleanup();
    const prevScreen = this.screen === 'menu' || this.screen === 'merchant' ? this.screen : 'playing';
    this.screen = 'modal';

    const CELL = 46;
    let pendingItem: CaseItem | null = pendingOverflow ? { ...pendingOverflow } : null;
    let heldItem: CaseItem | null = null;
    let heldOrigin: 'case' | 'pending' | null = null;
    let heldBackup: CaseItem | null = null;
    let selectedUid: string | null = this.save.caseItems[0]?.uid ?? null;
    let statusMsg = pendingItem
      ? '⚠️ 手提箱空间不足！点击右侧【待放入物品】拿起它，按 R 旋转或移动箱内物品腾出位置。'
      : '提示：左键点击物品即可拿起移动/交换；拿起时按 R 键或右键旋转 90°；将【红草药】放到【绿草药】上可合成！';
    let lastHoverCol = 0;
    let lastHoverRow = 0;

    const tryRestoreHeldToCase = (): boolean => {
      if (!heldItem) return true;
      if (heldOrigin === 'pending') {
        pendingItem = heldItem;
        heldItem = null;
        heldOrigin = null;
        heldBackup = null;
        return true;
      }
      if (heldBackup) {
        const bDim = getItemDimensions(heldBackup);
        if (
          isAreaInBounds(this.save.caseCols, this.save.caseRows, heldBackup.col, heldBackup.row, bDim.w, bDim.h) &&
          getOverlappingItems(this.save.caseItems, heldBackup.col, heldBackup.row, bDim.w, bDim.h).length === 0
        ) {
          this.save.caseItems.push(heldBackup);
          selectedUid = heldBackup.uid;
          heldItem = null;
          heldOrigin = null;
          heldBackup = null;
          return true;
        }
      }
      const free = findFreeSlot(this.save.caseCols, this.save.caseRows, this.save.caseItems, heldItem.kind);
      if (free) {
        const placed: CaseItem = { ...heldItem, col: free.col, row: free.row, rotated: free.rotated };
        this.save.caseItems.push(placed);
        selectedUid = placed.uid;
        heldItem = null;
        heldOrigin = null;
        heldBackup = null;
        return true;
      }
      return false;
    };

    const closeCase = () => {
      if (heldItem && !tryRestoreHeldToCase()) {
        if (CASE_ITEM_META[heldItem.kind].weaponId) {
          this.sound.playPuzzleError();
          statusMsg = '⚠️ 手中的武器尚无空位放置！请先整理腾出格子放下武器再关闭手提箱。';
          renderCase();
          return;
        }
        // Excess herb/ammo swapped out of a full case -> drop safely beside Leon on the ground!
        this.engine.dropCaseItemToGround(heldItem);
        heldItem = null;
        heldOrigin = null;
        heldBackup = null;
      }
      syncSaveFromCase(this.save);
      this.engine.syncSave(this.save);
      saveGameData(this.save);
      this.clearModalCleanup();
      if (prevScreen === 'menu') this.showMenu();
      else if (prevScreen === 'merchant') this.showMerchant();
      else this.resumeGame();
    };

    const rotateHeldOrSelected = () => {
      if (heldItem) {
        heldItem.rotated = !heldItem.rotated;
        this.sound.playTypewriter();
        updateGhost(lastHoverCol, lastHoverRow);
        renderCase();
        return;
      }
      if (selectedUid) {
        const idx = this.save.caseItems.findIndex((i) => i.uid === selectedUid);
        if (idx !== -1) {
          const it = this.save.caseItems[idx];
          const flipped = { ...it, rotated: !it.rotated };
          const dim = getItemDimensions(flipped);
          if (
            isAreaInBounds(this.save.caseCols, this.save.caseRows, it.col, it.row, dim.w, dim.h) &&
            getOverlappingItems(this.save.caseItems, it.col, it.row, dim.w, dim.h, it.uid).length === 0
          ) {
            it.rotated = !it.rotated;
            this.sound.playTypewriter();
          } else {
            // Pick it up rotated onto cursor so player can place it anywhere!
            heldBackup = { ...it };
            this.save.caseItems.splice(idx, 1);
            heldItem = flipped;
            heldOrigin = 'case';
            this.sound.playTypewriter();
          }
          renderCase();
        }
      }
    };

    const keyHandler = (e: KeyboardEvent) => {
      if (e.code === 'KeyR') {
        e.preventDefault();
        rotateHeldOrSelected();
      } else if (e.code === 'Escape' || e.code === 'Tab' || e.code === 'KeyI' || e.code === 'KeyB') {
        e.preventDefault();
        closeCase();
      }
    };
    window.addEventListener('keydown', keyHandler);
    this.modalCleanup = () => window.removeEventListener('keydown', keyHandler);

    const updateGhost = (col: number, row: number) => {
      lastHoverCol = col;
      lastHoverRow = row;
      const ghost = this.root.querySelector('#attache-ghost') as HTMLElement | null;
      if (!ghost) return;
      if (!heldItem) {
        ghost.style.display = 'none';
        return;
      }
      const dim = getItemDimensions(heldItem);
      const c = Math.max(0, Math.min(this.save.caseCols - dim.w, col));
      const r = Math.max(0, Math.min(this.save.caseRows - dim.h, row));
      const inBounds = isAreaInBounds(this.save.caseCols, this.save.caseRows, c, r, dim.w, dim.h);
      const overlaps = getOverlappingItems(this.save.caseItems, c, r, dim.w, dim.h);

      let bg = 'rgba(61, 220, 96, 0.34)';
      let border = '#4dff77';
      let label = CASE_ITEM_META[heldItem.kind].shortLabel;

      if (!inBounds || overlaps.length > 1) {
        bg = 'rgba(255, 46, 56, 0.36)';
        border = '#ff4d57';
        label = '无法放置';
      } else if (overlaps.length === 1) {
        if (canCombineCaseItems(heldItem, overlaps[0])) {
          bg = 'rgba(59, 240, 255, 0.4)';
          border = '#3bf0ff';
          label = '✨ 点击合成';
        } else {
          bg = 'rgba(240, 196, 48, 0.36)';
          border = '#ffd74a';
          label = '⇄ 点击交换';
        }
      }

      ghost.style.display = 'flex';
      ghost.style.left = `${c * CELL}px`;
      ghost.style.top = `${r * CELL}px`;
      ghost.style.width = `${dim.w * CELL}px`;
      ghost.style.height = `${dim.h * CELL}px`;
      ghost.style.background = bg;
      ghost.style.borderColor = border;
      ghost.textContent = label;
    };

    const renderCase = () => {
      syncSaveFromCase(this.save);
      const gridW = this.save.caseCols * CELL;
      const gridH = this.save.caseRows * CELL;
      const inspectedItem =
        heldItem ?? this.save.caseItems.find((i) => i.uid === selectedUid) ?? pendingItem ?? null;
      const inspectedMeta = inspectedItem ? CASE_ITEM_META[inspectedItem.kind] : null;
      const inspectedDim = inspectedItem ? getItemDimensions(inspectedItem) : null;

      const curHp = prevScreen === 'playing' ? this.engine.getPlayerHp() : this.save.maxHealth;

      this.root.innerHTML = `
        <div class="screen-overlay" style="background:rgba(6,6,9,0.88);">
          <div class="menu-panel" style="width:min(940px, 96vw);">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <div>
                <h2 class="re-title-font" style="margin:0; color:var(--re-gold);">ATTACHE CASE · 手提箱整理 (${this.save.caseCols}×${this.save.caseRows})</h2>
                <div style="font-size:12px; color:#b8b0a2; margin-top:3px;">${statusMsg}</div>
              </div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span style="font-size:13px; font-weight:700; color:#6bf2a5;">❤️ 体力 ${curHp}/${this.save.maxHealth}</span>
                <span style="font-size:13px; font-weight:700; color:var(--re-gold);">💰 ${this.save.pesetas.toLocaleString()} PTAS</span>
                <button class="re-btn" id="btn-case-sort">✨ 自动整理</button>
                <button class="re-btn re-btn-primary" id="btn-case-close">关闭手提箱 (Tab)</button>
              </div>
            </div>

            <div class="attache-layout">
              <div class="attache-frame">
                <div class="attache-grid" id="attache-grid" style="width:${gridW}px; height:${gridH}px;">
                  ${this.save.caseItems
                    .map((it) => {
                      const m = CASE_ITEM_META[it.kind];
                      const dim = getItemDimensions(it);
                      const isEq = m.weaponId && m.weaponId === this.save.equippedWeapon;
                      const isSel = !heldItem && it.uid === selectedUid;
                      const badge =
                        m.maxStack > 1
                          ? `×${it.quantity}`
                          : isEq
                            ? 'EQUIP'
                            : '';
                      return `
                        <div class="attache-item ${isSel ? 'selected' : ''}" data-cuid="${it.uid}"
                          style="left:${it.col * CELL + 1}px; top:${it.row * CELL + 1}px; width:${dim.w * CELL - 2}px; height:${dim.h * CELL - 2}px; background:${m.bgColor}; border-color:${isEq ? 'var(--re-gold)' : m.accentColor};">
                          <div class="attache-item-title">${m.icon} ${m.shortLabel}</div>
                          ${badge ? `<div class="attache-item-badge" style="${isEq ? 'color:#ffd700;' : ''}">${badge}</div>` : ''}
                        </div>
                      `;
                    })
                    .join('')}
                  <div class="attache-ghost" id="attache-ghost" style="display:none;"></div>
                </div>
              </div>

              <div class="attache-side">
                ${
                  pendingItem
                    ? `
                  <div style="background:rgba(196,30,36,0.18); border:1px dashed #ff6b72; padding:10px; border-radius:4px;">
                    <div style="font-size:12px; font-weight:800; color:#ff9ca1; margin-bottom:6px;">📦 待放入战利品（点击拿起）</div>
                    <button class="re-btn re-btn-gold" id="btn-grab-pending" style="width:100%;">
                      ${CASE_ITEM_META[pendingItem.kind].icon} 拿起 ${CASE_ITEM_META[pendingItem.kind].cnName} ${pendingItem.quantity > 1 ? `×${pendingItem.quantity}` : ''}
                    </button>
                  </div>
                `
                    : ''
                }

                ${
                  heldItem
                    ? `
                  <div style="background:rgba(212,175,55,0.16); border:1px solid var(--re-gold); padding:10px; border-radius:4px;">
                    <div style="font-size:12px; font-weight:800; color:var(--re-gold);">✋ 当前手中拿着：</div>
                    <div style="font-size:14px; font-weight:800; margin-top:4px;">
                      ${CASE_ITEM_META[heldItem.kind].icon} ${CASE_ITEM_META[heldItem.kind].cnName}
                      (${getItemDimensions(heldItem).w}×${getItemDimensions(heldItem).h})
                    </div>
                    <div style="font-size:11px; color:#ccc; margin-top:4px;">移动鼠标到左侧网格点击放置，按 R 键或右键旋转 90°</div>
                  </div>
                `
                    : ''
                }

                ${
                  inspectedMeta && inspectedItem && inspectedDim
                    ? `
                  <div>
                    <div style="font-size:15px; font-weight:800; color:#fff;">${inspectedMeta.icon} ${inspectedMeta.cnName}</div>
                    <div style="font-size:11px; color:var(--re-gold); margin-top:2px;">尺寸：${inspectedDim.w} × ${inspectedDim.h} 格 ${inspectedMeta.maxStack > 1 ? `｜ 数量：${inspectedItem.quantity}/${inspectedMeta.maxStack}` : ''}</div>
                    <p style="font-size:12px; color:#bfb8aa; line-height:1.5; margin:8px 0;">${inspectedMeta.description}</p>
                    <div style="display:flex; flex-direction:column; gap:7px;">
                      <button class="re-btn" id="btn-item-rotate">🔄 旋转 90° (R 键 / 右键)</button>
                      ${
                        heldItem && heldOrigin === 'case'
                          ? `<button class="re-btn" id="btn-item-putback">↩️ 放回原位置</button>`
                          : ''
                      }
                      ${
                        inspectedMeta.weaponId
                          ? `<button class="re-btn re-btn-primary" id="btn-item-equip" ${this.save.equippedWeapon === inspectedMeta.weaponId ? 'disabled' : ''}>
                              ${this.save.equippedWeapon === inspectedMeta.weaponId ? '✓ 当前已装备' : '🔫 装备此武器'}
                            </button>`
                          : ''
                      }
                      ${
                        prevScreen === 'playing' &&
                        (inspectedItem.kind === 'herb_green' || inspectedItem.kind === 'herb_mixed' || inspectedItem.kind === 'spray')
                          ? `<button class="re-btn re-btn-gold" id="btn-item-use">🌿 立即使用治疗</button>`
                          : ''
                      }
                      ${
                        !inspectedMeta.weaponId ||
                        this.save.caseItems.filter((i) => CASE_ITEM_META[i.kind].weaponId).length + (heldItem && CASE_ITEM_META[heldItem.kind].weaponId ? 1 : 0) > 1
                          ? `<button class="re-btn" id="btn-item-discard" style="color:#ff8086;">🗑️ 丢弃此物品</button>`
                          : ''
                      }
                    </div>
                  </div>
                `
                    : '<div style="font-size:12px; color:#999;">点击手提箱中的任意物品查看详情、旋转、组合或使用。</div>'
                }
              </div>
            </div>
          </div>
        </div>
      `;

      const gridEl = this.root.querySelector('#attache-grid') as HTMLElement | null;
      if (gridEl) {
        const coordsFromEvent = (ev: MouseEvent) => {
          const rect = gridEl.getBoundingClientRect();
          const dim = heldItem ? getItemDimensions(heldItem) : { w: 1, h: 1 };
          const col = Math.floor((ev.clientX - rect.left - ((dim.w - 1) * CELL) / 2) / CELL);
          const row = Math.floor((ev.clientY - rect.top - ((dim.h - 1) * CELL) / 2) / CELL);
          return {
            col: Math.max(0, Math.min(this.save.caseCols - dim.w, col)),
            row: Math.max(0, Math.min(this.save.caseRows - dim.h, row))
          };
        };

        gridEl.addEventListener('mousemove', (ev) => {
          if (!heldItem) return;
          const { col, row } = coordsFromEvent(ev);
          updateGhost(col, row);
        });

        gridEl.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          rotateHeldOrSelected();
        });

        gridEl.addEventListener('click', (ev) => {
          if (heldItem) {
            const dim = getItemDimensions(heldItem);
            const { col, row } = coordsFromEvent(ev);
            if (!isAreaInBounds(this.save.caseCols, this.save.caseRows, col, row, dim.w, dim.h)) {
              this.sound.playPuzzleError();
              return;
            }
            const overlaps = getOverlappingItems(this.save.caseItems, col, row, dim.w, dim.h);
            if (overlaps.length === 0) {
              const placed: CaseItem = { ...heldItem, col, row };
              this.save.caseItems.push(placed);
              selectedUid = placed.uid;
              const wasPending = heldOrigin === 'pending';
              heldItem = null;
              heldOrigin = null;
              heldBackup = null;
              this.sound.playPickup(false);
              if (wasPending) {
                statusMsg = '✓ 战利品已成功整理放入手提箱！';
                onPendingPlaced?.();
              }
              renderCase();
            } else if (overlaps.length === 1 && canCombineCaseItems(heldItem, overlaps[0])) {
              const consumedAll = combineCaseItems(heldItem, overlaps[0]);
              selectedUid = overlaps[0].uid;
              this.sound.playPuzzleSolved();
              statusMsg = `✨ 合成成功：${CASE_ITEM_META[overlaps[0].kind].cnName}！`;
              if (consumedAll) {
                const wasPending = heldOrigin === 'pending';
                heldItem = null;
                heldOrigin = null;
                heldBackup = null;
                if (wasPending) onPendingPlaced?.();
              }
              renderCase();
            } else if (overlaps.length === 1) {
              // Smooth 1-click RE4 swap!
              const other = overlaps[0];
              const otherIdx = this.save.caseItems.indexOf(other);
              this.save.caseItems.splice(otherIdx, 1);
              const placed: CaseItem = { ...heldItem, col, row };
              this.save.caseItems.push(placed);
              const wasPending = heldOrigin === 'pending';
              heldItem = other;
              heldOrigin = 'case';
              heldBackup = { ...other };
              selectedUid = placed.uid;
              this.sound.playTypewriter();
              if (wasPending) onPendingPlaced?.();
              renderCase();
            } else {
              this.sound.playPuzzleError();
            }
            return;
          }

          // Not holding anything: check if player clicked an item card
          const card = (ev.target as HTMLElement).closest('[data-cuid]') as HTMLElement | null;
          if (!card) return;
          const uid = card.dataset.cuid!;
          if (selectedUid !== uid) {
            // First click selects & shows details; clicking an already-selected item (or dragging) picks it up!
            // Actually, picking up immediately on click while also selecting it feels way snappier for Tetris!
          }
          const idx = this.save.caseItems.findIndex((i) => i.uid === uid);
          if (idx !== -1) {
            const picked = this.save.caseItems[idx];
            selectedUid = picked.uid;
            heldBackup = { ...picked };
            this.save.caseItems.splice(idx, 1);
            heldItem = { ...picked };
            heldOrigin = 'case';
            this.sound.playTypewriter();
            renderCase();
            updateGhost(picked.col, picked.row);
          }
        });
      }

      if (heldItem) {
        updateGhost(lastHoverCol, lastHoverRow);
      }

      this.root.querySelector('#btn-grab-pending')?.addEventListener('click', () => {
        if (!pendingItem) return;
        if (heldItem && !tryRestoreHeldToCase()) {
          this.sound.playPuzzleError();
          statusMsg = '⚠️ 请先将手中的物品放入手提箱或丢弃！';
          renderCase();
          return;
        }
        heldItem = pendingItem;
        pendingItem = null;
        heldOrigin = 'pending';
        heldBackup = null;
        this.sound.playTypewriter();
        renderCase();
      });

      this.root.querySelector('#btn-case-sort')?.addEventListener('click', () => {
        autoSortCase(this.save);
        if (heldItem && heldOrigin === 'case') {
          tryRestoreHeldToCase();
        }
        this.sound.playPickup(false);
        statusMsg = '✨ 已按武器、弹药、草药自动紧凑排列！';
        renderCase();
      });

      this.root.querySelector('#btn-case-close')?.addEventListener('click', () => closeCase());
      this.root.querySelector('#btn-item-rotate')?.addEventListener('click', () => rotateHeldOrSelected());
      this.root.querySelector('#btn-item-putback')?.addEventListener('click', () => {
        if (heldItem && heldOrigin === 'case') {
          if (tryRestoreHeldToCase()) {
            this.sound.playTypewriter();
          } else {
            this.sound.playPuzzleError();
            statusMsg = '⚠️ 原位置已被其他物品占用且箱内无空位！';
          }
          renderCase();
        }
      });

      this.root.querySelector('#btn-item-equip')?.addEventListener('click', () => {
        if (inspectedMeta?.weaponId) {
          if (heldItem && heldOrigin === 'case' && !tryRestoreHeldToCase()) {
            this.sound.playPuzzleError();
            statusMsg = '⚠️ 请先在网格中放下此武器再装备！';
            renderCase();
            return;
          }
          this.save.equippedWeapon = inspectedMeta.weaponId;
          this.engine.syncSave(this.save);
          this.sound.playPickup(false);
          renderCase();
        }
      });

      this.root.querySelector('#btn-item-use')?.addEventListener('click', () => {
        if (!inspectedItem) return;
        const heal = inspectedItem.kind === 'herb_green' ? 55 : 999;
        const bonus = inspectedItem.kind === 'herb_mixed' ? 5 : 0;
        const applied = this.engine.applyCaseHeal(heal, bonus, CASE_ITEM_META[inspectedItem.kind].cnName);
        if (applied) {
          if (heldItem && heldItem.uid === inspectedItem.uid) {
            const wasPending = heldOrigin === 'pending';
            heldItem = null;
            heldOrigin = null;
            heldBackup = null;
            if (wasPending) onPendingPlaced?.();
          } else {
            const idx = this.save.caseItems.findIndex((i) => i.uid === inspectedItem.uid);
            if (idx !== -1) this.save.caseItems.splice(idx, 1);
          }
          selectedUid = this.save.caseItems[0]?.uid ?? null;
          statusMsg = `✓ 已使用 ${CASE_ITEM_META[inspectedItem.kind].cnName}！`;
          renderCase();
        } else {
          this.sound.playPuzzleError();
          statusMsg = '当前体力已满，无需使用草药。';
          renderCase();
        }
      });

      this.root.querySelector('#btn-item-discard')?.addEventListener('click', () => {
        if (!inspectedItem) return;
        if (heldItem && heldItem.uid === inspectedItem.uid) {
          heldItem = null;
          heldOrigin = null;
          heldBackup = null;
        } else {
          const idx = this.save.caseItems.findIndex((i) => i.uid === inspectedItem.uid);
          if (idx !== -1) this.save.caseItems.splice(idx, 1);
        }
        selectedUid = this.save.caseItems[0]?.uid ?? null;
        this.sound.playTypewriter();
        statusMsg = `🗑️ 已丢弃 ${CASE_ITEM_META[inspectedItem.kind].cnName}。`;
        renderCase();
      });
    };

    renderCase();
  }

  public showResult(result: StageResult): void {
    this.screen = 'result';
    this.lastResult = result;
    saveGameData(this.save);
    this.renderResult();
  }

  public showCodec(stage: StageConfig): void {
    this.screen = 'modal';
    let idx = 0;
    const renderLine = () => {
      const line = stage.codecIntro[idx];
      this.sound.playTypewriter();
      this.root.innerHTML = `
        <div class="screen-overlay" style="background:rgba(4,8,6,0.75);">
          <div class="codec-box">
            <div class="codec-header">
              <span>📡 CODEC · ${line.role}</span>
              <span>${idx + 1} / ${stage.codecIntro.length}</span>
            </div>
            <div style="font-size:14px; font-weight:800; color:#fff; margin-bottom:6px;">${line.speaker}</div>
            <div class="codec-text">${line.text}</div>
            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
              <button class="re-btn" id="btn-codec-skip">跳过</button>
              <button class="re-btn re-btn-primary" id="btn-codec-next">${idx < stage.codecIntro.length - 1 ? '下一句 ▶' : '开始行动 ▶'}</button>
            </div>
          </div>
        </div>
      `;
      this.root.querySelector('#btn-codec-skip')?.addEventListener('click', () => this.resumeGame());
      this.root.querySelector('#btn-codec-next')?.addEventListener('click', () => {
        idx += 1;
        if (idx < stage.codecIntro.length) renderLine();
        else this.resumeGame();
      });
    };
    renderLine();
  }

  public showLore(stage: StageConfig): void {
    if (!stage.loreNote) {
      this.resumeGame();
      return;
    }
    this.screen = 'modal';
    this.root.innerHTML = `
      <div class="screen-overlay" style="background:rgba(5,5,8,0.82);">
        <div class="parchment-box">
          <h2>${stage.loreNote.title}</h2>
          ${stage.loreNote.lines.map((l) => `<p>${l}</p>`).join('')}
          <div style="display:flex; justify-content:flex-end; margin-top:18px;">
            <button class="re-btn re-btn-primary" id="btn-close-lore">收起文献并返回</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-close-lore')?.addEventListener('click', () => this.resumeGame());
  }

  public showTypewriter(): void {
    this.screen = 'modal';
    const stage = this.engine.getCurrentStage();
    const saveCount = this.save.saveCount ?? 0;
    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="menu-panel" style="max-width:480px; text-align:center;">
          <h2 class="re-title-font" style="margin:0; color:#6bf2a5;">TYPEWRITER · 打字机存档点</h2>
          <p style="font-size:13px; color:#c8c2b6; margin:10px 0 16px;">“是否使用色带记录当前的任务与物资进度？”</p>
          <div style="background:rgba(0,0,0,0.45); padding:12px; border-radius:4px; font-size:13px; text-align:left; display:flex; flex-direction:column; gap:6px; margin-bottom:18px;">
            <div>当前章节：<strong>${stage?.cnTitle ?? '未知'}</strong></div>
            <div>当前资金：<strong style="color:var(--re-gold);">${this.save.pesetas.toLocaleString()} PTAS</strong></div>
            <div>绿草药库存：<strong style="color:var(--re-green);">x${this.save.herbs}</strong></div>
            <div>累计存档次数：<strong>${saveCount}</strong> ${this.save.lastSaveTime ? `(${this.save.lastSaveTime})` : ''}</div>
          </div>
          <div id="save-status-msg" style="min-height:20px; font-size:13px; color:#6bf2a5; font-weight:700; margin-bottom:12px;"></div>
          <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
            <button class="re-btn re-btn-primary" id="btn-do-save">💾 写入存档</button>
            <button class="re-btn" id="btn-close-save">返回游戏</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-do-save')?.addEventListener('click', () => {
      this.save.saveCount = (this.save.saveCount ?? 0) + 1;
      this.save.lastSaveTime = new Date().toLocaleTimeString();
      saveGameData(this.save);
      this.sound.playTypewriter();
      this.sound.playPuzzleSolved();
      const msg = this.root.querySelector('#save-status-msg');
      if (msg) msg.textContent = '✓ 存档已安全写入色带！';
      this.engine.pushFeed('💾 打字机存档完成！');
    });
    this.root.querySelector('#btn-close-save')?.addEventListener('click', () => this.resumeGame());
  }

  public showPuzzle(stage: StageConfig): void {
    const pz = stage.puzzle;
    if (!pz) {
      this.resumeGame();
      return;
    }
    this.screen = 'modal';
    const current: [number, number, number] = [0, 0, 0];

    const renderPuzzle = (errorText = '') => {
      this.root.innerHTML = `
        <div class="screen-overlay">
          <div class="menu-panel" style="max-width:560px; text-align:center;">
            <h2 class="re-title-font" style="margin:0; color:var(--re-gold);">${pz.title}</h2>
            <p style="font-size:13px; color:#c8c0b2; margin-top:8px;">${pz.hint}</p>

            <div class="puzzle-dials">
              ${current
                .map(
                  (symIdx, i) => `
                  <button class="puzzle-dial" data-dial="${i}">
                    <span style="font-size:11px; color:var(--re-gold);">第 ${i + 1} 环</span>
                    <span style="font-size:20px;">${pz.symbols[symIdx]}</span>
                    <span style="font-size:10px; color:#aaa;">点击旋转</span>
                  </button>
                `
                )
                .join('')}
            </div>

            <div style="min-height:22px; font-size:13px; font-weight:700; color:#ff646c; margin-bottom:14px;">${errorText}</div>

            <div style="display:flex; justify-content:center; gap:10px;">
              <button class="re-btn re-btn-gold" id="btn-puzzle-check">🔓 激活石碑机关</button>
              <button class="re-btn" id="btn-puzzle-cancel">稍后再来</button>
            </div>
          </div>
        </div>
      `;

      this.root.querySelectorAll('[data-dial]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number((btn as HTMLElement).dataset.dial);
          current[i] = (current[i] + 1) % pz.symbols.length;
          this.sound.playTypewriter();
          renderPuzzle();
        });
      });

      this.root.querySelector('#btn-puzzle-check')?.addEventListener('click', () => {
        if (
          current[0] === pz.solution[0] &&
          current[1] === pz.solution[1] &&
          current[2] === pz.solution[2]
        ) {
          this.engine.markPuzzleSolved();
          this.resumeGame();
        } else {
          this.sound.playPuzzleError();
          renderPuzzle('纹章顺序不对……再仔细查看西侧安全木屋里的文献线索！');
        }
      });

      this.root.querySelector('#btn-puzzle-cancel')?.addEventListener('click', () => this.resumeGame());
    };
    renderPuzzle();
  }

  private startStage(stage: StageConfig): void {
    this.screen = 'playing';
    this.renderHud();
    this.engine.startStage(stage);
  }

  private renderMenu(): void {
    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="menu-panel">
          <div class="logo-banner">
            <h1 class="re-title-font">BIOHAZARD 4</h1>
            <div class="subtitle">PC WEB REMAKE · 探索解谜加强版</div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <div style="display:flex; gap:14px; font-size:14px; font-weight:700; flex-wrap:wrap;">
              <span style="color:var(--re-gold);">💰 ${this.save.pesetas.toLocaleString()} PTAS</span>
              <span style="color:var(--re-green);">🌿 绿草药 x${this.save.herbs}</span>
              <span style="color:#ccc;">🏆 佣兵最高分: ${this.save.mercenariesBestScore.toLocaleString()}</span>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="re-btn" id="btn-menu-case">💼 手提箱 (${this.save.caseCols}×${this.save.caseRows})</button>
              <button class="re-btn re-btn-gold" id="btn-merchant">🛒 武器商人</button>
              <button class="re-btn" id="btn-toggle-touch">${this.showTouchControls ? '📱 触屏按键: 开' : '🖥️ 触屏按键: 关'}</button>
            </div>
          </div>

          <div class="stage-grid">
            ${STAGES.map((st) => {
              const locked = !st.isMercenaries && st.id > this.save.unlockedStage;
              const bestRank = this.save.bestRanks[st.key];
              return `
                <div class="stage-card ${locked ? 'locked' : ''} ${st.isMercenaries ? 'mercenaries' : ''}" data-stage="${st.id}">
                  <div>
                    <div class="stage-meta">
                      <span>${st.isMercenaries ? 'ARCADE MODE' : `CHAPTER 0${st.id}`}</span>
                      <span>${locked ? '🔒 未解锁' : bestRank ? `评价: ${bestRank}` : '可出击'}</span>
                    </div>
                    <h3 style="margin-top:6px;">${st.cnTitle}</h3>
                    <p style="margin-top:6px;">${st.subtitle}</p>
                  </div>
                  <div class="stage-meta" style="margin-top:8px;">
                    <span>${st.isMercenaries ? '限时 120s' : '探索 + 解谜 + 战斗'}</span>
                    <span style="color:#fff;">▶ 出击</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="controls-hint">
            <strong>线性探索路线与操作指南：</strong><br>
            • <strong>纵深推进关卡</strong>：沿蜿蜒峡谷一路向北探索（林间山径 → 峡谷木桥 → 村道木屋 → 射击<strong>黄色铜锁</strong>破开铁门 → 中央广场悬崖高台 → 石阶密码门 → 山顶决战与撤离拱门）！<br>
            • <strong>房屋探索 & 存档</strong>：山径西侧猎人屋可<strong>打字机存档</strong>；过桥后村道西侧木屋藏有<strong>红宝石与解谜日志线索</strong>。<br>
            • <strong>手提箱与拾取</strong>：地面物品改为靠近按 <strong>E 键</strong>手动拾取；按 <strong>Tab / I 键</strong>打开经典《生化4》网格手提箱，支持旋转（R 键）、移动交换与草药调配（红+绿=满血混合草药）！<br>
            • <strong>PC 键鼠操作</strong>：WASD 移动 / Shift 冲刺 / 右键或 F 瞄准 / 左键开火或挥刀 / 滚轮切枪 / R 换弹 / Q 转身180° / <strong>E 键</strong>拾取、交互与体术回旋踢。
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-menu-case')?.addEventListener('click', () => this.showAttacheCase());
    this.root.querySelector('#btn-merchant')?.addEventListener('click', () => this.showMerchant());
    this.root.querySelector('#btn-toggle-touch')?.addEventListener('click', () => {
      this.showTouchControls = !this.showTouchControls;
      this.renderMenu();
    });

    this.root.querySelectorAll('.stage-card:not(.locked)').forEach((el) => {
      el.addEventListener('click', () => {
        const id = Number((el as HTMLElement).dataset.stage);
        const stage = STAGES.find((s) => s.id === id);
        if (stage) this.startStage(stage);
      });
    });
  }

  private renderMerchant(merchantMsg = ''): void {
    syncSaveFromCase(this.save);
    const weaponIds: WeaponId[] = ['handgun', 'shotgun', 'tmp', 'rifle', 'magnum'];
    const caseTier =
      this.save.caseCols < 8 || this.save.caseRows < 6
        ? { label: '升级大号手提箱 (8×6 格)', cols: 8, rows: 6, cost: 1400 }
        : this.save.caseCols < 10
          ? { label: '升级特大手提箱 (10×6 格)', cols: 10, rows: 6, cost: 2800 }
          : null;

    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="menu-panel">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h2 class="re-title-font" style="margin:0; color:var(--re-gold);">THE MERCHANT · 武器商人</h2>
              <div style="font-size:12px; color:#b8b0a2; margin-top:4px;">${merchantMsg || `"Welcome! Got somethin' that might interest ya'!"`}</div>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <span style="font-size:16px; font-weight:800; color:var(--re-gold);">💰 ${this.save.pesetas.toLocaleString()} PTAS</span>
              <button class="re-btn" id="btn-merch-case">💼 整理手提箱 (${this.save.caseCols}×${this.save.caseRows})</button>
              <button class="re-btn" id="btn-back-menu">返回关卡选择</button>
            </div>
          </div>

          <div style="display:flex; gap:10px; margin-top:12px; flex-wrap:wrap;">
            <button class="re-btn" id="btn-buy-herb" ${this.save.pesetas < 400 ? 'disabled' : ''}>🌿 购买绿草药 (400 PTAS)</button>
            <button class="re-btn" id="btn-buy-spray" ${this.save.pesetas < 750 ? 'disabled' : ''}>🧴 购买急救喷雾 (750 PTAS)</button>
            ${
              caseTier
                ? `<button class="re-btn re-btn-gold" id="btn-up-case" ${this.save.pesetas < caseTier.cost ? 'disabled' : ''}>💼 ${caseTier.label} (${caseTier.cost} PTAS)</button>`
                : `<span style="font-size:12px; color:#6bf2a5; align-self:center;">✓ 手提箱已达最大容量 (10×6)</span>`
            }
          </div>

          <div class="merchant-grid">
            ${weaponIds
              .map((id) => {
                const cfg = WEAPONS[id];
                const st = this.save.weapons[id];
                const dmg = getWeaponDamage(id, st);
                const cap = getWeaponCapacity(id, st);
                const rld = getWeaponReloadTime(id, st).toFixed(2);
                const fpCost = getUpgradeCost(cfg.price || 1000, st.firepowerLv);
                const rlCost = getUpgradeCost(cfg.price || 1000, st.reloadLv);
                const cpCost = getUpgradeCost(cfg.price || 1000, st.capacityLv);
                const ammoCost = 300;
                const isEquipped = this.save.equippedWeapon === id;

                return `
                  <div class="merchant-card">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <strong style="color:#fff;">${cfg.cnName}</strong>
                      ${
                        st.owned
                          ? `<button class="re-btn ${isEquipped ? 're-btn-primary' : ''}" data-equip="${id}" style="padding:4px 8px; font-size:11px;">${isEquipped ? '已装备' : '装备'}</button>`
                          : `<button class="re-btn re-btn-gold" data-buy="${id}" ${this.save.pesetas < cfg.price ? 'disabled' : ''} style="padding:4px 10px; font-size:11px;">购买 ${cfg.price} PTAS</button>`
                      }
                    </div>
                    <div style="font-size:11px; color:#aba496;">${cfg.description}</div>
                    ${
                      st.owned
                        ? `
                      <div class="upgrade-row">
                        <span>威力: <strong>${dmg}</strong> (Lv.${st.firepowerLv}/5)</span>
                        <button class="re-btn" data-up="${id}:fp" ${st.firepowerLv >= 5 || this.save.pesetas < fpCost ? 'disabled' : ''} style="padding:3px 8px; font-size:11px;">
                          ${st.firepowerLv >= 5 ? 'MAX' : `${fpCost} P`}
                        </button>
                      </div>
                      <div class="upgrade-row">
                        <span>装弹: <strong>${rld}s</strong> (Lv.${st.reloadLv}/5)</span>
                        <button class="re-btn" data-up="${id}:rl" ${st.reloadLv >= 5 || this.save.pesetas < rlCost ? 'disabled' : ''} style="padding:3px 8px; font-size:11px;">
                          ${st.reloadLv >= 5 ? 'MAX' : `${rlCost} P`}
                        </button>
                      </div>
                      <div class="upgrade-row">
                        <span>弹容: <strong>${cap}</strong> (Lv.${st.capacityLv}/5)</span>
                        <button class="re-btn" data-up="${id}:cp" ${st.capacityLv >= 5 || this.save.pesetas < cpCost ? 'disabled' : ''} style="padding:3px 8px; font-size:11px;">
                          ${st.capacityLv >= 5 ? 'MAX' : `${cpCost} P`}
                        </button>
                      </div>
                      <div class="upgrade-row" style="margin-top:4px; border-top:1px solid rgba(255,255,255,0.08); padding-top:6px;">
                        <span>备弹: ${st.reserve}</span>
                        <button class="re-btn" data-ammo="${id}" ${this.save.pesetas < ammoCost ? 'disabled' : ''} style="padding:3px 8px; font-size:11px;">
                          补充弹药 +${cfg.ammoDropAmount} (${ammoCost} P)
                        </button>
                      </div>
                    `
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-back-menu')?.addEventListener('click', () => this.showMenu());
    this.root.querySelector('#btn-merch-case')?.addEventListener('click', () => this.showAttacheCase());

    const purchaseCaseItem = (kind: CaseItemKind, qty: number, cost: number, onSuccess?: () => void) => {
      if (this.save.pesetas < cost) return;
      let res = tryAddItemToCase(this.save, kind, qty);
      if (res.leftoverItem) {
        // Try auto-sorting scattered items once to make room before giving up!
        autoSortCase(this.save);
        res = tryAddItemToCase(this.save, kind, res.leftoverItem.quantity);
      }
      if (res.leftoverItem) {
        this.sound.playPuzzleError();
        this.renderMerchant('⚠️ 手提箱格子不够装下该物品！请先扩容手提箱或点击右上角【整理手提箱】。');
        return;
      }
      this.save.pesetas -= cost;
      onSuccess?.();
      this.engine.syncSave(this.save);
      this.sound.playMerchant();
      saveGameData(this.save);
      this.renderMerchant(`✓ 已购买并放入手提箱：${CASE_ITEM_META[kind].cnName}！`);
    };

    this.root.querySelector('#btn-buy-herb')?.addEventListener('click', () => {
      purchaseCaseItem('herb_green', 1, 400);
    });

    this.root.querySelector('#btn-buy-spray')?.addEventListener('click', () => {
      purchaseCaseItem('spray', 1, 750);
    });

    this.root.querySelector('#btn-up-case')?.addEventListener('click', () => {
      if (caseTier && this.save.pesetas >= caseTier.cost) {
        this.save.pesetas -= caseTier.cost;
        this.save.caseCols = caseTier.cols;
        this.save.caseRows = caseTier.rows;
        this.sound.playPuzzleSolved();
        saveGameData(this.save);
        this.renderMerchant(`✓ 手提箱已扩容至 ${caseTier.cols}×${caseTier.rows} 格！`);
      }
    });

    this.root.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.buy as WeaponId;
        const cfg = WEAPONS[id];
        if (!this.save.weapons[id].owned) {
          purchaseCaseItem(weaponIdToCaseKind(id), 1, cfg.price, () => {
            this.save.equippedWeapon = id;
          });
        }
      });
    });

    this.root.querySelectorAll('[data-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.equip as WeaponId;
        this.save.equippedWeapon = id;
        this.engine.syncSave(this.save);
        this.sound.playPickup(false);
        saveGameData(this.save);
        this.renderMerchant();
      });
    });

    this.root.querySelectorAll('[data-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [id, kind] = ((btn as HTMLElement).dataset.up ?? '').split(':') as [WeaponId, 'fp' | 'rl' | 'cp'];
        const cfg = WEAPONS[id];
        const st = this.save.weapons[id];
        const lv = kind === 'fp' ? st.firepowerLv : kind === 'rl' ? st.reloadLv : st.capacityLv;
        const cost = getUpgradeCost(cfg.price || 1000, lv);
        if (lv < 5 && this.save.pesetas >= cost) {
          this.save.pesetas -= cost;
          if (kind === 'fp') st.firepowerLv += 1;
          else if (kind === 'rl') st.reloadLv += 1;
          else {
            st.capacityLv += 1;
            st.mag = getWeaponCapacity(id, st);
          }
          this.sound.playMerchant();
          saveGameData(this.save);
          this.renderMerchant();
        }
      });
    });

    this.root.querySelectorAll('[data-ammo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.ammo as WeaponId;
        purchaseCaseItem(`ammo_${id}` as CaseItemKind, WEAPONS[id].ammoDropAmount, 300);
      });
    });
  }

  private renderHud(): void {
    const ownedWeapons = (Object.keys(WEAPONS) as WeaponId[]).filter((id) => this.save.weapons[id].owned);

    this.root.innerHTML = `
      <div class="hud-layer">
        <div class="damage-vignette" id="hud-vignette"></div>
        <div id="hud-drop-labels" style="position:fixed; inset:0; pointer-events:none; overflow:hidden;"></div>
        <div class="crosshair-dot"></div>

        <div class="hud-top-left">
          <div class="hud-pill" style="border-left-color:var(--re-gold); min-width:260px;">
            <div id="hud-zone" style="font-size:12px; color:var(--re-gold); margin-bottom:4px;">📍 林间山径 · 推进 0%</div>
            <div style="width:100%; height:4px; background:rgba(255,255,255,0.14); border-radius:2px; overflow:hidden;">
              <div id="hud-progress-bar" style="width:0%; height:100%; background:linear-gradient(90deg, #d4af37, #6bf2a5); transition:width 0.2s ease;"></div>
            </div>
          </div>
          <div class="hud-pill" id="hud-objective" style="border-left-color:#3bf0ff; max-width:360px;">🎯 沿山径向北推进</div>
          <div style="display:flex; gap:6px;">
            <div class="hud-pill" id="hud-kills">击杀: 0</div>
            <div class="hud-pill" id="hud-pesetas" style="border-left-color:var(--re-gold);">💰 ${this.save.pesetas} PTAS</div>
          </div>
        </div>

        <div class="hud-boss-bar" id="hud-boss-box" style="display:none;">
          <div class="hud-boss-name" id="hud-boss-name">BOSS</div>
          <div class="hud-boss-track"><div class="hud-boss-fill" id="hud-boss-fill" style="width:100%;"></div></div>
        </div>

        <div class="mercenaries-hud" id="hud-merc-box" style="display:none;">
          <span id="hud-merc-time" style="color:#ffae00;">⏱ 120s</span>
          <span id="hud-merc-score">SCORE: 0</span>
          <span id="hud-merc-combo" style="color:#ff4d57;">COMBO x0</span>
        </div>

        <div class="hud-top-right pointer-auto">
          <button class="re-btn" id="btn-hud-case" style="padding:6px 10px; font-size:12px; border-color:var(--re-gold);">💼 手提箱 (Tab)</button>
          <button class="re-btn" id="btn-hud-herb" style="padding:6px 10px; font-size:12px;">🌿 ${this.save.herbs} (H)</button>
          <button class="re-btn" id="btn-hud-mute" style="padding:6px 10px; font-size:12px;">${this.sound.isMuted() ? '🔇' : '🔊'}</button>
          <button class="re-btn" id="btn-hud-pause" style="padding:6px 10px; font-size:12px;">⏸ 暂停</button>
        </div>

        <div class="hud-drop-tag" id="hud-drop-tag" style="display:none;"></div>
        <div class="context-prompt pointer-auto" id="hud-kick" style="display:none; cursor:pointer;">[E] KICK · 体术回旋踢！</div>
        <div class="context-prompt pointer-auto" id="hud-interact" style="display:none; cursor:pointer; background:linear-gradient(90deg, rgba(20,90,65,0.92), rgba(10,45,35,0.92)); border-color:#6bf2a5;"></div>
        <div class="context-prompt" id="hud-banner" style="top:19%; bottom:auto; display:none; background:rgba(12,12,15,0.88); border-color:var(--re-gold);"></div>

        <div class="hud-feed" id="hud-feed"></div>

        <div class="hud-bottom-right">
          <div class="weapon-bar">
            ${ownedWeapons
              .map(
                (id, idx) =>
                  `<button class="weapon-slot ${id === this.save.equippedWeapon ? 'active' : ''}" data-wslot="${id}">${idx + 1}. ${WEAPONS[id].cnName.slice(0, 4)}</button>`
              )
              .join('')}
          </div>
          <div class="re4-gauge">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="54" stroke="rgba(255,255,255,0.12)" stroke-width="6" fill="none"></circle>
              <circle id="hud-hp-circle" cx="60" cy="60" r="54" stroke="#3ddc60" stroke-width="6" fill="none"
                stroke-dasharray="339.29" stroke-dashoffset="0" stroke-linecap="round"></circle>
            </svg>
            <div class="re4-ammo-mag" id="hud-ammo-mag">10</div>
            <div class="re4-ammo-res" id="hud-ammo-res">/ 35</div>
            <div class="re4-weapon-tag" id="hud-weapon-tag">银色幽灵</div>
            <div id="hud-reload-tag" style="font-size:10px; color:#ff4d57; display:none;">RELOAD...</div>
          </div>
        </div>

        ${
          this.showTouchControls
            ? `
          <div class="touch-controls">
            <div class="touch-joystick-zone" id="touch-joy">
              <div class="touch-joystick-knob" id="touch-joy-knob"></div>
            </div>
            <div class="touch-buttons">
              <div class="touch-btn" id="tbtn-aim">瞄准</div>
              <div class="touch-btn" id="tbtn-fire" style="background:rgba(160,20,25,0.85);">开火</div>
              <div class="touch-btn" id="tbtn-kick" style="border-color:#6bf2a5;">交互/踢</div>
              <div class="touch-btn" id="tbtn-reload">换弹</div>
              <div class="touch-btn" id="tbtn-herb">草药</div>
              <div class="touch-btn" id="tbtn-turn">180°</div>
            </div>
          </div>
        `
            : ''
        }
      </div>
    `;

    this.hudRefs = {
      hpCircle: this.root.querySelector('#hud-hp-circle') as SVGCircleElement,
      ammoMag: this.root.querySelector('#hud-ammo-mag') as HTMLElement,
      ammoRes: this.root.querySelector('#hud-ammo-res') as HTMLElement,
      weaponTag: this.root.querySelector('#hud-weapon-tag') as HTMLElement,
      killsText: this.root.querySelector('#hud-kills') as HTMLElement,
      zoneText: this.root.querySelector('#hud-zone') as HTMLElement,
      progressBar: this.root.querySelector('#hud-progress-bar') as HTMLElement,
      objectiveText: this.root.querySelector('#hud-objective') as HTMLElement,
      pesetasText: this.root.querySelector('#hud-pesetas') as HTMLElement,
      herbsBtn: this.root.querySelector('#btn-hud-herb') as HTMLButtonElement,
      kickPrompt: this.root.querySelector('#hud-kick') as HTMLElement,
      interactPrompt: this.root.querySelector('#hud-interact') as HTMLElement,
      dropTag: this.root.querySelector('#hud-drop-tag') as HTMLElement,
      dropLabels: this.root.querySelector('#hud-drop-labels') as HTMLElement,
      bossBox: this.root.querySelector('#hud-boss-box') as HTMLElement,
      bossName: this.root.querySelector('#hud-boss-name') as HTMLElement,
      bossFill: this.root.querySelector('#hud-boss-fill') as HTMLElement,
      mercBox: this.root.querySelector('#hud-merc-box') as HTMLElement,
      mercTime: this.root.querySelector('#hud-merc-time') as HTMLElement,
      mercScore: this.root.querySelector('#hud-merc-score') as HTMLElement,
      mercCombo: this.root.querySelector('#hud-merc-combo') as HTMLElement,
      banner: this.root.querySelector('#hud-banner') as HTMLElement,
      feedBox: this.root.querySelector('#hud-feed') as HTMLElement,
      vignette: this.root.querySelector('#hud-vignette') as HTMLElement,
      reloadTag: this.root.querySelector('#hud-reload-tag') as HTMLElement
    };

    // Allow clicking/tapping the prompt banners directly on mobile!
    this.hudRefs.kickPrompt?.addEventListener('click', () => this.input.triggerTouchAction('action'));
    this.hudRefs.interactPrompt?.addEventListener('click', () => this.input.triggerTouchAction('action'));

    this.root.querySelector('#btn-hud-case')?.addEventListener('click', () => {
      this.engine.setPaused(true);
      this.showAttacheCase();
    });
    this.root.querySelector('#btn-hud-herb')?.addEventListener('click', () => this.engine.useHerb());
    this.root.querySelector('#btn-hud-mute')?.addEventListener('click', () => {
      this.sound.setMuted(!this.sound.isMuted());
      const btn = this.root.querySelector('#btn-hud-mute');
      if (btn) btn.textContent = this.sound.isMuted() ? '🔇' : '🔊';
    });
    this.root.querySelector('#btn-hud-pause')?.addEventListener('click', () => this.showPause());

    this.root.querySelectorAll('[data-wslot]').forEach((el) => {
      el.addEventListener('click', () => {
        const wId = (el as HTMLElement).dataset.wslot as WeaponId;
        this.engine.equipWeapon(wId);
        this.root.querySelectorAll('[data-wslot]').forEach((b) => b.classList.remove('active'));
        el.classList.add('active');
      });
    });

    if (this.showTouchControls) {
      this.bindTouchControls();
    }
  }

  private bindTouchControls(): void {
    const joy = this.root.querySelector('#touch-joy') as HTMLElement | null;
    const knob = this.root.querySelector('#touch-joy-knob') as HTMLElement | null;
    if (joy && knob) {
      let joyId: number | null = null;
      const updateJoy = (cx: number, cy: number) => {
        const rect = joy.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const maxR = rect.width * 0.36;
        let dx = cx - centerX;
        let dy = cy - centerY;
        const d = Math.hypot(dx, dy);
        if (d > maxR) {
          dx = (dx / d) * maxR;
          dy = (dy / d) * maxR;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.input.touchMoveX = dx / maxR;
        this.input.touchMoveY = -dy / maxR;
      };
      joy.addEventListener('touchstart', (e) => {
        const t = e.changedTouches[0];
        joyId = t.identifier;
        updateJoy(t.clientX, t.clientY);
      }, { passive: true });
      joy.addEventListener('touchmove', (e) => {
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === joyId) updateJoy(t.clientX, t.clientY);
        }
      }, { passive: true });
      joy.addEventListener('touchend', () => {
        joyId = null;
        knob.style.transform = 'translate(0,0)';
        this.input.touchMoveX = 0;
        this.input.touchMoveY = 0;
      });
    }

    const aimBtn = this.root.querySelector('#tbtn-aim');
    aimBtn?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.touchAiming = !this.input.touchAiming;
      aimBtn.classList.toggle('active', this.input.touchAiming);
    });

    const fireBtn = this.root.querySelector('#tbtn-fire');
    fireBtn?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.touchFiring = true;
      this.input.triggerTouchAction('fire');
    });
    fireBtn?.addEventListener('touchend', () => {
      this.input.touchFiring = false;
    });

    this.root.querySelector('#tbtn-kick')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.triggerTouchAction('action');
      this.input.triggerTouchAction('melee');
    });
    this.root.querySelector('#tbtn-reload')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.triggerTouchAction('reload');
    });
    this.root.querySelector('#tbtn-herb')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.triggerTouchAction('herb');
    });
    this.root.querySelector('#tbtn-turn')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.triggerTouchAction('turn180');
    });
  }

  public updateHud(h: HudSnapshot): void {
    if (this.screen !== 'playing') return;

    if (this.hudRefs.hpCircle) {
      const ratio = Math.max(0, Math.min(1, h.hp / h.maxHp));
      const circum = 339.29;
      this.hudRefs.hpCircle.style.strokeDashoffset = String(circum * (1 - ratio));
      this.hudRefs.hpCircle.style.stroke = ratio > 0.55 ? '#3ddc60' : ratio > 0.28 ? '#f0c430' : '#ff2e38';
    }
    if (this.hudRefs.ammoMag) this.hudRefs.ammoMag.textContent = String(h.mag);
    if (this.hudRefs.ammoRes) this.hudRefs.ammoRes.textContent = `/ ${h.reserve}`;
    if (this.hudRefs.weaponTag) this.hudRefs.weaponTag.textContent = WEAPONS[h.weaponId].cnName;
    if (this.hudRefs.reloadTag) this.hudRefs.reloadTag.style.display = h.reloading ? 'block' : 'none';

    if (this.hudRefs.zoneText && this.hudRefs.progressBar) {
      this.hudRefs.zoneText.textContent = h.isMercenaries
        ? `📍 ${h.zoneName} · 全图自由穿梭`
        : `📍 当前区域：${h.zoneName} · 推进度 ${h.progressPercent}%`;
      this.hudRefs.progressBar.style.width = h.isMercenaries ? '100%' : `${h.progressPercent}%`;
    }
    if (this.hudRefs.objectiveText) {
      this.hudRefs.objectiveText.textContent = `🎯 ${h.objectiveText}`;
    }
    if (this.hudRefs.killsText) {
      this.hudRefs.killsText.textContent = h.isMercenaries
        ? `击杀: ${h.kills}`
        : `击杀: ${h.kills} / ${h.targetKills}`;
    }
    if (this.hudRefs.pesetasText) this.hudRefs.pesetasText.textContent = `💰 ${h.pesetas} PTAS`;
    if (this.hudRefs.herbsBtn) this.hudRefs.herbsBtn.textContent = `🌿 ${h.herbs} (H)`;

    if (this.hudRefs.kickPrompt) this.hudRefs.kickPrompt.style.display = h.canKick ? 'block' : 'none';
    if (this.hudRefs.interactPrompt) {
      const showInter = !h.canKick && Boolean(h.interactPrompt);
      this.hudRefs.interactPrompt.style.display = showInter ? 'block' : 'none';
      if (showInter && h.interactPrompt) this.hudRefs.interactPrompt.textContent = h.interactPrompt;
    }

    if (this.hudRefs.dropTag) {
      this.hudRefs.dropTag.style.display = 'none';
    }

    if (this.hudRefs.dropLabels) {
      this.hudRefs.dropLabels.innerHTML = h.visibleDrops
        .map(
          (d) =>
            `<div style="position:absolute; left:${d.x}px; top:${d.y}px; transform:translate(-50%,-100%); background:rgba(12,12,15,0.68); border:1px solid rgba(255,255,255,0.18); color:${d.color}; padding:2px 7px; border-radius:3px; font-size:11px; font-weight:600; white-space:nowrap;">${d.label}</div>`
        )
        .join('');
    }

    if (this.hudRefs.feedBox) {
      this.hudRefs.feedBox.innerHTML = h.feedMessages
        .map((m) => `<div class="hud-feed-item">${m}</div>`)
        .join('');
    }

    if (this.hudRefs.vignette) this.hudRefs.vignette.classList.toggle('hit', h.hitFlash);

    if (this.hudRefs.banner) {
      this.hudRefs.banner.style.display = h.bannerText ? 'block' : 'none';
      if (h.bannerText) this.hudRefs.banner.textContent = h.bannerText;
    }

    if (this.hudRefs.bossBox && this.hudRefs.bossName && this.hudRefs.bossFill) {
      this.hudRefs.bossBox.style.display = h.bossName ? 'block' : 'none';
      if (h.bossName) {
        this.hudRefs.bossName.textContent = h.bossName;
        this.hudRefs.bossFill.style.width = `${(h.bossHp / h.bossMaxHp) * 100}%`;
      }
    }

    if (this.hudRefs.mercBox && this.hudRefs.mercTime && this.hudRefs.mercScore && this.hudRefs.mercCombo) {
      this.hudRefs.mercBox.style.display = h.isMercenaries ? 'flex' : 'none';
      if (h.isMercenaries) {
        this.hudRefs.mercTime.textContent = `⏱ ${Math.ceil(h.timeLeft)}s`;
        this.hudRefs.mercScore.textContent = `SCORE: ${h.score.toLocaleString()}`;
        this.hudRefs.mercCombo.textContent = `COMBO x${h.combo}`;
      }
    }
  }

  private renderPauseOverlay(): void {
    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="menu-panel" style="max-width:420px; text-align:center;">
          <h2 class="re-title-font" style="margin-top:0;">PAUSED · 游戏暂停</h2>
          <div style="display:flex; flex-direction:column; gap:10px; margin-top:18px;">
            <button class="re-btn re-btn-primary" id="btn-resume">继续任务</button>
            <button class="re-btn" id="btn-quit">撤退并返回主菜单</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-resume')?.addEventListener('click', () => this.resumeGame());
    this.root.querySelector('#btn-quit')?.addEventListener('click', () => this.showMenu());
  }

  private renderResult(): void {
    const r = this.lastResult;
    if (!r) return;
    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="menu-panel" style="max-width:500px; text-align:center;">
          <h1 class="re-title-font" style="margin:0; color:${r.cleared ? 'var(--re-gold)' : 'var(--re-red-bright)'};">
            ${r.cleared ? 'MISSION CLEAR' : 'YOU ARE DEAD'}
          </h1>
          <p style="color:#c2bab0; margin-top:6px;">${r.stage.cnTitle}</p>

          <div style="margin:18px 0; text-align:left; background:rgba(0,0,0,0.4); padding:14px; border-radius:4px; display:flex; flex-direction:column; gap:8px; font-size:14px;">
            <div style="display:flex; justify-content:space-between;"><span>击杀数 (Kills)</span><strong>${r.kills}</strong></div>
            <div style="display:flex; justify-content:space-between;"><span>爆头数 (Headshots)</span><strong>${r.headshots}</strong></div>
            <div style="display:flex; justify-content:space-between;"><span>用时 (Time)</span><strong>${r.timeElapsed.toFixed(1)}s</strong></div>
            ${r.stage.isMercenaries ? `<div style="display:flex; justify-content:space-between;"><span>佣兵总分</span><strong style="color:var(--re-gold);">${r.score.toLocaleString()}</strong></div>` : ''}
            <div style="display:flex; justify-content:space-between;"><span>获得奖金</span><strong style="color:var(--re-gold);">+${r.pesetasEarned} PTAS</strong></div>
            <div style="display:flex; justify-content:space-between; font-size:18px; border-top:1px solid rgba(255,255,255,0.12); padding-top:8px;">
              <span>任务评价 (RANK)</span><strong style="color:${r.rank === 'S' ? '#ffd700' : '#fff'};">${r.rank}</strong>
            </div>
          </div>

          <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
            <button class="re-btn re-btn-primary" id="btn-retry">再次挑战</button>
            <button class="re-btn re-btn-gold" id="btn-res-merchant">🛒 前往武器商人</button>
            <button class="re-btn" id="btn-res-menu">返回主菜单</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-retry')?.addEventListener('click', () => this.startStage(r.stage));
    this.root.querySelector('#btn-res-merchant')?.addEventListener('click', () => this.showMerchant());
    this.root.querySelector('#btn-res-menu')?.addEventListener('click', () => this.showMenu());
  }
}
