export interface InputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward is +1)
  lookDeltaX: number;
  lookDeltaY: number;
  aiming: boolean;
  firing: boolean;
  fireJustPressed: boolean;
  sprint: boolean;
  reloadJustPressed: boolean;
  meleeJustPressed: boolean;
  actionJustPressed: boolean;
  herbJustPressed: boolean;
  turn180JustPressed: boolean;
  pauseJustPressed: boolean;
  inventoryJustPressed: boolean;
  weaponSlotPressed: number | null; // 1..5
  weaponCycleDelta: number; // -1 or +1 from mouse wheel
}

export class InputManager {
  private keys = new Set<string>();
  private mouseAim = false;
  private mouseFire = false;
  private fireQueued = false;
  private reloadQueued = false;
  private meleeQueued = false;
  private actionQueued = false;
  private herbQueued = false;
  private turn180Queued = false;
  private pauseQueued = false;
  private inventoryQueued = false;
  private weaponSlotQueued: number | null = null;
  private weaponCycleQueued = 0;

  private lookAccumX = 0;
  private lookAccumY = 0;

  // Touch state
  public touchMoveX = 0;
  public touchMoveY = 0;
  public touchAiming = false;
  public touchFiring = false;
  private touchLookId: number | null = null;
  private touchLookLastX = 0;
  private touchLookLastY = 0;

  private canvas: HTMLCanvasElement;
  private active = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.bindEvents();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.keys.clear();
      this.mouseAim = false;
      this.mouseFire = false;
      this.touchAiming = false;
      this.touchFiring = false;
      this.fireQueued = false;
      this.reloadQueued = false;
      this.meleeQueued = false;
      this.actionQueued = false;
      this.herbQueued = false;
      this.turn180Queued = false;
      this.pauseQueued = false;
      this.inventoryQueued = false;
      this.weaponSlotQueued = null;
      this.weaponCycleQueued = 0;
      this.lookAccumX = 0;
      this.lookAccumY = 0;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
    }
  }

  public tryLockPointer(): void {
    if (!this.active || this.isTouchDevice()) return;
    if (document.pointerLockElement !== this.canvas) {
      try {
        const res = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
        res?.catch?.(() => {});
      } catch {
        // Ignore if called outside gesture
      }
    }
  }

  public isTouchDevice(): boolean {
    if (typeof window.matchMedia === 'function') {
      return (
        window.matchMedia('(pointer: coarse)').matches &&
        !window.matchMedia('(any-pointer: fine)').matches
      );
    }
    return false;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const code = e.code;
      if (code === 'Tab') {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'KeyR') this.reloadQueued = true;
        if (code === 'KeyV' || code === 'Space') this.meleeQueued = true;
        if (code === 'KeyE') this.actionQueued = true;
        if (code === 'KeyH') this.herbQueued = true;
        if (code === 'KeyQ') this.turn180Queued = true;
        if (code === 'Tab' || code === 'KeyI' || code === 'KeyB') this.inventoryQueued = true;
        if (code === 'Escape' || code === 'KeyP') this.pauseQueued = true;
        if (code >= 'Digit1' && code <= 'Digit5') {
          this.weaponSlotQueued = Number(code.replace('Digit', ''));
        }
      }
      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      if (document.pointerLockElement !== this.canvas) {
        try {
          const res = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
          res?.catch?.(() => {});
        } catch {
          // Ignore
        }
      }
      if (e.button === 0) {
        this.mouseFire = true;
        this.fireQueued = true;
      } else if (e.button === 2) {
        this.mouseAim = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseFire = false;
      if (e.button === 2) this.mouseAim = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('wheel', (e) => {
      if (!this.active) return;
      if (Math.abs(e.deltaY) > 4) {
        this.weaponCycleQueued = e.deltaY > 0 ? 1 : -1;
      }
    }, { passive: true });

    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      if (document.pointerLockElement === this.canvas || this.mouseAim || this.mouseFire) {
        this.lookAccumX += e.movementX * 0.0024;
        this.lookAccumY += e.movementY * 0.002;
      }
    });

    // Touch look on right side of canvas
    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.active) return;
      for (const t of Array.from(e.changedTouches)) {
        if (this.touchLookId === null && t.clientX > window.innerWidth * 0.35) {
          this.touchLookId = t.identifier;
          this.touchLookLastX = t.clientX;
          this.touchLookLastY = t.clientY;
        }
      }
    }, { passive: true });

    this.canvas.addEventListener('touchmove', (e) => {
      if (!this.active) return;
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.touchLookId) {
          const dx = t.clientX - this.touchLookLastX;
          const dy = t.clientY - this.touchLookLastY;
          this.touchLookLastX = t.clientX;
          this.touchLookLastY = t.clientY;
          this.lookAccumX += dx * 0.0045;
          this.lookAccumY += dy * 0.0038;
        }
      }
    }, { passive: true });

    this.canvas.addEventListener('touchend', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.touchLookId) {
          this.touchLookId = null;
        }
      }
    });
  }

  public triggerTouchAction(action: 'fire' | 'melee' | 'reload' | 'action' | 'herb' | 'turn180'): void {
    if (action === 'fire') this.fireQueued = true;
    else if (action === 'melee') this.meleeQueued = true;
    else if (action === 'reload') this.reloadQueued = true;
    else if (action === 'action') this.actionQueued = true;
    else if (action === 'herb') this.herbQueued = true;
    else if (action === 'turn180') this.turn180Queued = true;
  }

  public poll(): InputState {
    let moveX = this.touchMoveX;
    let moveY = this.touchMoveY;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const state: InputState = {
      moveX,
      moveY,
      lookDeltaX: this.lookAccumX,
      lookDeltaY: this.lookAccumY,
      aiming: this.mouseAim || this.keys.has('KeyF') || this.touchAiming,
      firing: this.mouseFire || this.touchFiring,
      fireJustPressed: this.fireQueued,
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      reloadJustPressed: this.reloadQueued,
      meleeJustPressed: this.meleeQueued,
      actionJustPressed: this.actionQueued,
      herbJustPressed: this.herbQueued,
      turn180JustPressed: this.turn180Queued,
      pauseJustPressed: this.pauseQueued,
      inventoryJustPressed: this.inventoryQueued,
      weaponSlotPressed: this.weaponSlotQueued,
      weaponCycleDelta: this.weaponCycleQueued
    };

    this.lookAccumX = 0;
    this.lookAccumY = 0;
    this.fireQueued = false;
    this.reloadQueued = false;
    this.meleeQueued = false;
    this.actionQueued = false;
    this.herbQueued = false;
    this.turn180Queued = false;
    this.pauseQueued = false;
    this.inventoryQueued = false;
    this.weaponSlotQueued = null;
    this.weaponCycleQueued = 0;

    return state;
  }
}
