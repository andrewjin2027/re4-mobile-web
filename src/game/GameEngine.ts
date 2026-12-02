import * as THREE from 'three';
import {
  EnemyRig,
  LeonRig,
  createEnemyRig,
  createLeonRig,
  equipLeonWeaponMesh
} from '../assets/CharacterRigs';
import {
  DoubleGateParts,
  TEXTURES,
  createBarrelMesh,
  createBloodPoolMesh,
  createCliffRockMesh,
  createCrateMesh,
  createDeadTreeMesh,
  createDoubleGateMesh,
  createEnterableCabinMesh,
  createExitArchMesh,
  createLoreNoteMesh,
  createPadlockMesh,
  createPickupMesh,
  createPuzzlePedestalMesh,
  createTypewriterMesh
} from '../assets/ProceduralMeshes';
import { DeathStyle, animateCorpse, animateEnemy, animateLeon } from './CharacterAnimator';
import { SoundEngine } from '../audio/SoundEngine';
import { InputManager } from '../core/InputManager';
import {
  consumeAmmoFromCase,
  consumeQuickHealFromCase,
  pickupTypeToCaseKind,
  syncSaveFromCase,
  tryAddItemToCase
} from '../core/InventorySystem';
import {
  CaseItem,
  EnemyType,
  PickupType,
  SaveData,
  StageConfig,
  WEAPONS,
  WeaponId,
  getWeaponCapacity,
  getWeaponDamage,
  getWeaponReloadTime
} from '../types/game';

interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Obstacle {
  x: number;
  z: number;
  radius: number;
}

interface BreakableProp {
  id: number;
  kind: 'crate' | 'barrel' | 'padlock';
  x: number;
  y: number;
  z: number;
  radius: number;
  hp: number;
  mesh: THREE.Mesh;
}

interface EnemyEntity {
  id: number;
  type: EnemyType;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  walkPhase: number;
  staggerTimer: number;
  staggerType: 'head' | 'legs';
  attackCooldown: number;
  windupTimer: number;
  windupDuration: number;
  swingTimer: number;
  knockbackVx: number;
  knockbackVz: number;
  hitFlash: number;
  hitTwistDir: number;
  parts: EnemyRig;
}

interface CorpseEntity {
  parts: EnemyRig;
  bloodPool: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  style: DeathStyle;
  age: number;
  maxAge: number;
  lootSpawned: boolean;
  pendingLoot: Array<{ type: PickupType; amount: number; label: string; dx: number; dz: number }>;
}

interface PickupEntity {
  id: number;
  type: PickupType;
  label: string;
  amount: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  mesh: THREE.Group;
}

interface Interactable {
  id: string;
  kind: 'typewriter' | 'lore' | 'puzzle';
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  done?: boolean;
  mesh: THREE.Object3D;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export interface ProjectedDropTag {
  label: string;
  x: number; // screen px
  y: number; // screen px
  color: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  herbs: number;
  pesetas: number;
  weaponId: WeaponId;
  mag: number;
  reserve: number;
  reloading: boolean;
  kills: number;
  targetKills: number;
  stageTitle: string;
  zoneName: string;
  progressPercent: number;
  objectiveText: string;
  isMercenaries: boolean;
  timeLeft: number;
  score: number;
  combo: number;
  canKick: boolean;
  interactPrompt: string | null;
  nearbyDropLabel: string | null;
  visibleDrops: ProjectedDropTag[];
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bannerText: string | null;
  feedMessages: string[];
  hitFlash: boolean;
  elevationY: number;
}

export interface StageResult {
  cleared: boolean;
  stage: StageConfig;
  kills: number;
  headshots: number;
  timeElapsed: number;
  score: number;
  pesetasEarned: number;
  rank: 'S' | 'A' | 'B' | 'C';
}

export class GameEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private input: InputManager;
  private sound: SoundEngine;

  private save: SaveData;
  private stage: StageConfig | null = null;
  private running = false;
  private paused = false;
  private rafId = 0;
  private lastTime = 0;

  // Player state
  private leon: LeonRig;
  private playerLight: THREE.PointLight;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private yaw = Math.PI;
  private pitch = 0.06;
  private hp = 100;
  private aimBlend = 0;
  private recoilKick = 0;
  private pumpTimer = 0;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private reloadDuration = 1.4;
  private meleeTimer = 0;
  private meleeCombo = 0;
  private kickTimer = 0;
  private pickupTimer = 0;
  private muzzleFlashTimer = 0;
  private hurtFlashTimer = 0;
  private cameraShake = 0;
  private invulnTimer = 0;
  private walkCycle = 0;
  private stepTimer = 0;

  // Camera smoothing
  private camFov = 62;
  private camDist = 3.2;
  private camShoulder = 0.58;

  // World entities
  private worldGroup = new THREE.Group();
  private obstacles: Obstacle[] = [];
  private boxColliders: BoxCollider[] = [];
  private shotBlockers: THREE.Object3D[] = [];
  private cameraBlockers: THREE.Object3D[] = [];
  private props: BreakableProp[] = [];
  private enemies: EnemyEntity[] = [];
  private corpses: CorpseEntity[] = [];
  private pickups: PickupEntity[] = [];
  private interactables: Interactable[] = [];
  private particles: Particle[] = [];
  private dustPoints: THREE.Points | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private gate1Parts: DoubleGateParts | null = null;
  private gate2Parts: DoubleGateParts | null = null;
  private exitPortalMesh: THREE.Mesh | null = null;
  private gate1Open = false;
  private gate2Open = false;
  private gate1Angle = 0;
  private gate2Angle = 0;
  private nextEntityId = 1;

  // Stage progress
  private stageElapsed = 0;
  private waveIndex = 0;
  private mercSpawnTimer = 0;
  private kills = 0;
  private headshots = 0;
  private pesetasEarned = 0;
  private timeLeft = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private puzzleSolved = false;
  private loreRead = false;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private feedMessages: Array<{ text: string; timer: number }> = [];

  private raycaster = new THREE.Raycaster();
  private camRaycaster = new THREE.Raycaster();
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onStageEnd: (result: StageResult) => void;
  private onPauseRequest: () => void;
  private onOpenTypewriter: () => void;
  private onOpenLore: (stage: StageConfig) => void;
  private onOpenPuzzle: (stage: StageConfig) => void;
  private onOpenCodec: (stage: StageConfig) => void;
  private onOpenInventory: (pendingItem?: CaseItem, onPlaced?: () => void) => void;

  constructor(
    canvas: HTMLCanvasElement,
    input: InputManager,
    sound: SoundEngine,
    save: SaveData,
    callbacks: {
      onHudUpdate: (hud: HudSnapshot) => void;
      onStageEnd: (result: StageResult) => void;
      onPauseRequest: () => void;
      onOpenTypewriter: () => void;
      onOpenLore: (stage: StageConfig) => void;
      onOpenPuzzle: (stage: StageConfig) => void;
      onOpenCodec: (stage: StageConfig) => void;
      onOpenInventory: (pendingItem?: CaseItem, onPlaced?: () => void) => void;
    }
  ) {
    this.input = input;
    this.sound = sound;
    this.save = save;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onStageEnd = callbacks.onStageEnd;
    this.onPauseRequest = callbacks.onPauseRequest;
    this.onOpenTypewriter = callbacks.onOpenTypewriter;
    this.onOpenLore = callbacks.onOpenLore;
    this.onOpenPuzzle = callbacks.onOpenPuzzle;
    this.onOpenCodec = callbacks.onOpenCodec;
    this.onOpenInventory = callbacks.onOpenInventory;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 160);

    this.leon = createLeonRig();
    this.scene.add(this.leon.root);

    // Tactical fill light attached to Leon so interiors & enemies are always clearly visible
    this.playerLight = new THREE.PointLight(0xffe8cc, 1.8, 16);
    this.playerLight.position.set(0, 2.0, 0.6);
    this.leon.root.add(this.playerLight);

    this.scene.add(this.worldGroup);
    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  public syncSave(save: SaveData): void {
    this.save = save;
    syncSaveFromCase(this.save);
    equipLeonWeaponMesh(this.leon, this.save.equippedWeapon);
  }

  public applyCaseHeal(healAmount: number, maxHpBonus: number, itemName: string): boolean {
    if (this.hp >= this.save.maxHealth && maxHpBonus <= 0) return false;
    if (maxHpBonus > 0) {
      this.save.maxHealth += maxHpBonus;
    }
    this.hp = Math.min(this.save.maxHealth, this.hp + healAmount);
    this.sound.playHeal();
    this.pushFeed(
      maxHpBonus > 0
        ? `🧪 使用 ${itemName}：体力全满，上限永久 +${maxHpBonus}！`
        : `🌿 使用 ${itemName}：体力恢复`
    );
    return true;
  }

  public getCurrentStage(): StageConfig | null {
    return this.stage;
  }

  public getPlayerHp(): number {
    return Math.ceil(this.hp);
  }

  public markPuzzleSolved(): void {
    if (!this.stage || this.puzzleSolved) return;
    this.puzzleSolved = true;
    this.gate2Open = true;
    this.sound.playPuzzleSolved();
    this.sound.playDoorOpen();
    const reward = 500 + this.stage.id * 200;
    this.save.pesetas += reward;
    this.pesetasEarned += reward;
    const pz = this.interactables.find((i) => i.kind === 'puzzle');
    if (pz) {
      pz.done = true;
      const crystal = pz.mesh.getObjectByName('puzzleCrystal') as THREE.Mesh | undefined;
      if (crystal) (crystal.material as THREE.MeshBasicMaterial).color.setHex(0x3ddc60);
    }
    this.pushFeed(`🔓 圣殿石门已敞开！获得 +${reward} PTAS`);
    this.showBanner('圣殿大门已开启！突破前方守卫踏入终点拱门', 3.2);
  }

  public startStage(stage: StageConfig): void {
    this.stage = stage;
    this.gate1Open = Boolean(stage.isMercenaries);
    this.gate2Open = Boolean(stage.isMercenaries || !stage.puzzle);
    this.gate1Angle = this.gate1Open ? 1.65 : 0;
    this.gate2Angle = this.gate2Open ? 1.65 : 0;
    this.clearWorld();
    this.buildStageEnvironment(stage);

    this.playerX = stage.playerStart[0];
    this.playerZ = stage.playerStart[2];
    this.playerY = this.getGroundHeight(this.playerX, this.playerZ);
    this.yaw = Math.PI;
    this.pitch = 0.05;
    this.hp = this.save.maxHealth;
    this.aimBlend = 0;
    this.recoilKick = 0;
    this.pumpTimer = 0;
    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.meleeTimer = 0;
    this.kickTimer = 0;
    this.invulnTimer = 0;
    this.hurtFlashTimer = 0;

    this.stageElapsed = 0;
    this.waveIndex = 0;
    this.mercSpawnTimer = 2.0;
    this.kills = 0;
    this.headshots = 0;
    this.pesetasEarned = 0;
    this.timeLeft = stage.timeLimit ?? 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.puzzleSolved = !stage.puzzle;
    this.loreRead = false;
    this.feedMessages = [];

    this.showBanner(stage.cnTitle, 3.2);
    equipLeonWeaponMesh(this.leon, this.save.equippedWeapon);
    this.sound.startAmbient();

    this.running = true;
    this.paused = false;
    this.input.setActive(true);
    this.lastTime = performance.now();
    cancelAnimationFrame(this.rafId);
    this.loop(this.lastTime);

    if (stage.codecIntro.length > 0) {
      this.setPaused(true);
      this.onOpenCodec(stage);
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.input.setActive(!paused && this.running);
    if (!paused && this.running) {
      this.lastTime = performance.now();
    }
  }

  public stop(): void {
    this.running = false;
    this.paused = false;
    this.input.setActive(false);
    cancelAnimationFrame(this.rafId);
  }

  private clearWorld(): void {
    this.worldGroup.clear();
    this.obstacles = [];
    this.boxColliders = [];
    this.shotBlockers = [];
    this.cameraBlockers = [];
    this.props = [];
    this.enemies = [];
    this.corpses = [];
    this.pickups = [];
    this.interactables = [];
    this.particles = [];
    this.dustPoints = null;
    this.sunLight = null;
    this.gate1Parts = null;
    this.gate2Parts = null;
    this.exitPortalMesh = null;
  }

  /**
   * Smooth cosine-interpolated outer canyon cliff corridor from z=+46 (south) to z=-92 (north).
   * Chokepoints at Ravine Bridge, Gate 1, Grand Stairs, and Gate 2 use real visible 3D walls/fences
   * rather than invisible mid-street spline pinching!
   */
  private getTrailBounds(z: number): { cx: number; hw: number } {
    const pts: Array<{ z: number; cx: number; hw: number }> = [
      { z: -92, cx: 0, hw: 6.5 },
      { z: -85, cx: 0, hw: 11.5 },
      { z: -62, cx: 0, hw: 11.5 },
      { z: -56, cx: 0, hw: 9.6 },
      { z: -49, cx: 2.2, hw: 15.6 },
      { z: -24, cx: 2.2, hw: 15.2 },
      { z: -20, cx: -3.8, hw: 14.4 },
      { z: -5, cx: -4.2, hw: 14.4 },
      { z: 5, cx: -4.0, hw: 14.2 },
      { z: 17, cx: -4.0, hw: 14.2 },
      { z: 32, cx: -4.5, hw: 14.2 },
      { z: 46, cx: -2.0, hw: 8.5 }
    ];
    if (z <= pts[0].z) return { cx: pts[0].cx, hw: pts[0].hw };
    const last = pts[pts.length - 1];
    if (z >= last.z) return { cx: last.cx, hw: last.hw };

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (z >= a.z && z <= b.z) {
        const rawT = (z - a.z) / (b.z - a.z);
        const s = 0.5 - 0.5 * Math.cos(rawT * Math.PI);
        return {
          cx: THREE.MathUtils.lerp(a.cx, b.cx, s),
          hw: THREE.MathUtils.lerp(a.hw, b.hw, s)
        };
      }
    }
    return { cx: 0, hw: 10 };
  }

  /**
   * Continuous 3D multi-tier elevation along the 140m journey:
   * - Zone 1 Forest Trail (z > 16): y = 0.0m (Safe Cabin floor = 0.16m)
   * - Ravine Wooden Bridge (6 <= z <= 16): climbs smoothly 0.0m -> 1.6m
   * - Zone 2 & 3 Village Street & Plaza (-50 < z < 6): y = 1.6m
   *   - Chief's Lore Cabin floor: y = 1.76m
   *   - East Cliff Watchtower Deck (x in [10, 16.8], z in [-44.5, -34.5]): y = 3.8m (west ramp x: 3.5 -> 10.0)
   * - Grand Stone Staircase (-57 <= z <= -50, |x| <= 4.2): climbs smoothly 1.6m -> 3.2m
   * - Zone 4 Sanctuary Landing & Summit (z < -57): y = 3.2m
   */
  public getGroundHeight(x: number, z: number): number {
    if (z < -57.0) return 3.2;
    if (z <= -50.0 && z >= -57.0) {
      if (Math.abs(x) <= 4.2) {
        return 1.6 + THREE.MathUtils.clamp((-50.0 - z) / 7.0, 0, 1) * 1.6;
      }
      return 1.6;
    }
    if (z < 6) {
      // East cliffside watchtower deck (x: 10..16.8, z: -44.5..-34.5) & west-facing plaza ramp (x: 3.5..10.0, z: -41.0..-36.2)!
      if (x >= 10.0 && x <= 16.8 && z >= -44.5 && z <= -34.5) return 3.8;
      if (x >= 3.5 && x < 10.0 && z >= -41.0 && z <= -36.2) {
        return 1.6 + THREE.MathUtils.clamp((x - 3.5) / 6.5, 0, 1) * 2.2;
      }
      // Chief's cabin wood floor in Zone 2 Street (east-facing cabin at cx=-12.2, cz=-9, d=6.4, w=7.2)
      if (x >= -15.4 && x <= -9.0 && z >= -12.6 && z <= -5.4) return 1.76;
      return 1.6;
    }
    if (z >= 6 && z <= 16) {
      return THREE.MathUtils.clamp((16 - z) / 10.0, 0, 1) * 1.6;
    }
    // Hunter's Safe Cabin wood floor in Zone 1 Forest (east-facing cabin at cx=-13.2, cz=28, d=6.4, w=7.2)
    if (x >= -16.4 && x <= -10.0 && z >= 24.4 && z <= 31.6) return 0.16;
    return 0;
  }

  private isOnWoodSurface(x: number, z: number): boolean {
    if (z >= 6 && z <= 16 && x >= 0.3 && x <= 5.7) return true; // Ravine wooden bridge
    if (x >= 3.5 && x <= 16.8 && z >= -44.5 && z <= -34.5) return true; // Watchtower & ramp
    if (x >= -15.4 && x <= -9.0 && z >= -12.6 && z <= -5.4) return true;
    if (x >= -16.4 && x <= -10.0 && z >= 24.4 && z <= 31.6) return true;
    return false;
  }

  private seededRandom(seed: number): () => number {
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  }

  private buildStageEnvironment(stage: StageConfig): void {
    const isCastle = stage.id === 4;
    const skyCol = new THREE.Color(stage.skyColor).lerp(new THREE.Color(0x525866), 0.45);
    const fogCol = new THREE.Color(stage.fogColor).lerp(new THREE.Color(0x63605a), 0.42);
    this.scene.background = skyCol;
    this.scene.fog = new THREE.FogExp2(fogCol.getHex(), 0.012);

    const hemi = new THREE.HemisphereLight(0xdce6f5, 0x70604c, Math.max(1.2, stage.ambientIntensity + 0.6));
    this.worldGroup.add(hemi);

    const dir = new THREE.DirectionalLight(stage.id === 3 ? 0xcce0ff : 0xfff0dc, 1.55);
    dir.position.set(18, 34, 48);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 95;
    const d = 34;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    this.worldGroup.add(dir, dir.target);
    this.sunLight = dir;

    const dirtTex = (isCastle ? TEXTURES.stone : TEXTURES.dirt).clone();
    dirtTex.needsUpdate = true;
    dirtTex.repeat.set(16, 22);
    const dirtMat = new THREE.MeshStandardMaterial({ map: dirtTex, color: 0xe8dfd2, roughness: 0.92 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: TEXTURES.stone, roughness: 0.9 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ map: TEXTURES.stone, color: 0x9b9ba8, roughness: 0.92 });
    const plankMat = new THREE.MeshStandardMaterial({ map: TEXTURES.planks, roughness: 0.86 });
    const railMat = new THREE.MeshStandardMaterial({ map: TEXTURES.wood, roughness: 0.9 });

    // 1. ZONE 1 LOWER FOREST BLUFF (z: +16.2 -> +52, top at y = 0) & VISIBLE DEEP RAVINE CHASM (z: +6 -> +16.2, y = -3.0)
    const lowerGround = new THREE.Mesh(new THREE.BoxGeometry(58, 3.2, 36.0), dirtMat);
    lowerGround.position.set(-4, -1.6, 34.2);
    lowerGround.receiveShadow = true;
    this.worldGroup.add(lowerGround);

    const chasmFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(58, 14),
      new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.98 })
    );
    chasmFloor.rotation.x = -Math.PI / 2;
    chasmFloor.position.set(-2, -3.0, 11);
    this.worldGroup.add(chasmFloor);

    // Visible Wooden Cliffside Guardrail Fences along BOTH rims of the Ravine (leaving Bridge x=0.35..5.65 open!)
    const buildRimFence = (rimZ: number, rimY: number) => {
      // Left rim segment (x: -19.5 -> +0.2)
      const leftLen = 19.7;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(leftLen, 0.14, 0.14), railMat);
      topBar.position.set(-9.65, rimY + 0.95, rimZ);
      const midBar = new THREE.Mesh(new THREE.BoxGeometry(leftLen, 0.12, 0.12), railMat);
      midBar.position.set(-9.65, rimY + 0.5, rimZ);
      this.worldGroup.add(topBar, midBar);
      for (let px = -19.0; px <= 0.15; px += 2.4) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), railMat);
        post.position.set(px, rimY + 0.55, rimZ);
        post.castShadow = true;
        this.worldGroup.add(post);
      }
      // Right rim segment (x: +5.8 -> +12.0)
      const rBar = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 0.14), railMat);
      rBar.position.set(8.9, rimY + 0.95, rimZ);
      const rMid = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.12, 0.12), railMat);
      rMid.position.set(8.9, rimY + 0.5, rimZ);
      this.worldGroup.add(rBar, rMid);
      for (const px of [5.9, 8.2, 10.5, 11.8]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), railMat);
        post.position.set(px, rimY + 0.55, rimZ);
        this.worldGroup.add(post);
      }
    };
    buildRimFence(16.25, 0.0);
    buildRimFence(5.75, 1.6);

    // RAVINE SLOPED WOODEN BRIDGE (z: +16 [y=0] -> z: +6 [y=1.6], centered at x = +3)
    const bridgeLen = Math.hypot(10.2, 1.6);
    const bridgePitch = Math.atan2(1.6, 10.0);
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, bridgeLen), plankMat);
    bridgeDeck.position.set(3, 0.76, 11);
    bridgeDeck.rotation.x = bridgePitch;
    bridgeDeck.castShadow = true;
    bridgeDeck.receiveShadow = true;
    this.worldGroup.add(bridgeDeck);

    // Bridge support posts & side wooden railings
    for (const sx of [-2.65, 2.65]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, bridgeLen), railMat);
      rail.position.set(3 + sx, 1.72, 11);
      rail.rotation.x = bridgePitch;
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, bridgeLen), railMat);
      midRail.position.set(3 + sx, 1.28, 11);
      midRail.rotation.x = bridgePitch;
      this.worldGroup.add(rail, midRail);
      for (const bz of [15, 11, 7]) {
        const postY = this.getGroundHeight(3, bz);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.2, 0.22), railMat);
        post.position.set(3 + sx, postY - 1.1, bz);
        this.worldGroup.add(post);
      }
    }

    // 2. ZONE 2 & 3 MID-TIER BLUFF DECK (z: -50.0 -> +6.1, top at y = 1.6m)
    const midDeck = new THREE.Mesh(new THREE.BoxGeometry(56, 3.8, 56.2), dirtMat);
    midDeck.position.set(-1, -0.3, -21.95);
    midDeck.receiveShadow = true;
    this.worldGroup.add(midDeck);

    // EAST CLIFF WATCHTOWER IN ZONE 3 PLAZA (x: 10..16.8, z: -44.5..-34.5, top at y = 3.8m)
    // With wide wooden ramp extending WESTWARD directly into the open Plaza (x: 3.5 -> 10.0, z: -40.8..-36.4)!
    const watchDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.2, 10.0), plankMat);
    watchDeck.position.set(13.4, 2.7, -39.5);
    watchDeck.castShadow = true;
    watchDeck.receiveShadow = true;
    this.worldGroup.add(watchDeck);
    this.shotBlockers.push(watchDeck);
    this.cameraBlockers.push(watchDeck);

    const wRampLen = Math.hypot(6.5, 2.2);
    const wRampAngle = Math.atan2(2.2, 6.5);
    const watchRamp = new THREE.Mesh(new THREE.BoxGeometry(wRampLen, 0.24, 4.4), plankMat);
    watchRamp.position.set(6.75, 2.64, -38.6);
    watchRamp.rotation.z = wRampAngle;
    watchRamp.castShadow = true;
    watchRamp.receiveShadow = true;
    this.worldGroup.add(watchRamp);

    // Watchtower perimeter safety railings + edge colliders (leaving West ramp mouth x=3.5..10.0, z=-40.7..-36.5 open!)
    const addDeckFenceX = (x1: number, x2: number, fz: number, fy: number) => {
      const len = Math.abs(x2 - x1);
      const midX = (x1 + x2) * 0.5;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.13, 0.13), railMat);
      bar.position.set(midX, fy + 0.92, fz);
      const lowBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.1), railMat);
      lowBar.position.set(midX, fy + 0.48, fz);
      this.worldGroup.add(bar, lowBar);
      for (const px of [x1 + 0.1, midX, x2 - 0.1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), railMat);
        p.position.set(px, fy + 0.5, fz);
        this.worldGroup.add(p);
      }
    };
    const addDeckFenceZ = (fx: number, z1: number, z2: number, fy: number) => {
      const len = Math.abs(z2 - z1);
      const midZ = (z1 + z2) * 0.5;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, len), railMat);
      bar.position.set(fx, fy + 0.92, midZ);
      const lowBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len), railMat);
      lowBar.position.set(fx, fy + 0.48, midZ);
      this.worldGroup.add(bar, lowBar);
      for (const pz of [z1 + 0.1, midZ, z2 - 0.1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), railMat);
        p.position.set(fx, fy + 0.5, pz);
        this.worldGroup.add(p);
      }
    };
    addDeckFenceX(10.05, 16.75, -44.4, 3.8);
    addDeckFenceX(10.05, 16.75, -34.6, 3.8);
    addDeckFenceZ(16.7, -44.4, -34.6, 3.8);
    addDeckFenceZ(10.1, -44.4, -40.85, 3.8);
    addDeckFenceZ(10.1, -36.35, -34.6, 3.8);

    // Watchtower Ramp sloped side handrails & colliders
    for (const rz of [-40.85, -36.35]) {
      const rRail = new THREE.Mesh(new THREE.BoxGeometry(wRampLen, 0.13, 0.13), railMat);
      rRail.position.set(6.75, 3.56, rz);
      rRail.rotation.z = wRampAngle;
      this.worldGroup.add(rRail);
      for (const rx of [3.7, 6.75, 9.8]) {
        const py = this.getGroundHeight(rx, -38.6);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.95, 0.15), railMat);
        post.position.set(rx, py + 0.46, rz);
        this.worldGroup.add(post);
      }
    }
    // Watchtower & Ramp edge colliders
    this.boxColliders.push(
      { minX: 10.0, maxX: 16.9, minZ: -44.6, maxZ: -44.25 }, // North rail
      { minX: 10.0, maxX: 16.9, minZ: -34.75, maxZ: -34.4 }, // South rail
      { minX: 16.55, maxX: 16.95, minZ: -44.6, maxZ: -34.4 }, // East rail
      { minX: 9.92, maxX: 10.25, minZ: -44.6, maxZ: -40.75 }, // West rail (north of ramp)
      { minX: 9.92, maxX: 10.25, minZ: -36.45, maxZ: -34.4 }, // West rail (south of ramp)
      { minX: 3.65, maxX: 10.1, minZ: -41.05, maxZ: -40.72 }, // Ramp north handrail
      { minX: 3.65, maxX: 10.1, minZ: -36.48, maxZ: -36.15 }  // Ramp south handrail
    );

    // 3. GRAND STONE STAIRCASE (z: -50 -> -57, x: -4.1..+4.1, y: 1.6 -> 3.2m),
    //    SOLID FLANKING STONE RETAINING TERRACES (NO VOID CHASM!), & ZONE 4 SUMMIT DECK (z: -57 -> -96, y = 3.2m)
    const stairLen = Math.hypot(7.2, 1.6);
    const stairPitch = Math.atan2(1.6, 7.0);
    const grandStairs = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.35, stairLen), stoneMat);
    grandStairs.position.set(0, 2.35, -53.5);
    grandStairs.rotation.x = stairPitch;
    grandStairs.receiveShadow = true;
    this.worldGroup.add(grandStairs);

    // Carved 3D stepped stone treads & side balustrades on Grand Staircase
    for (let stepIdx = 0; stepIdx < 10; stepIdx++) {
      const sz = -50.35 - stepIdx * 0.7;
      const sy = 1.6 + ((stepIdx + 0.5) / 10) * 1.6;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.18, 0.72), darkStoneMat);
      tread.position.set(0, sy - 0.06, sz);
      tread.receiveShadow = true;
      this.worldGroup.add(tread);
    }
    for (const sx of [-4.05, 4.05]) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, stairLen), darkStoneMat);
      bal.position.set(sx, 2.95, -53.5);
      bal.rotation.x = stairPitch;
      bal.castShadow = true;
      this.worldGroup.add(bal);
    }

    // Solid Stone Retaining Cliff Terraces on BOTH sides of Grand Stairs (z: -57.2 -> -50.0) so zero void exists!
    for (const side of [-1, 1]) {
      const retainBlock = new THREE.Mesh(new THREE.BoxGeometry(19.0, 3.6, 7.3), darkStoneMat);
      retainBlock.position.set(side * 13.5, 1.4, -53.55);
      retainBlock.castShadow = true;
      retainBlock.receiveShadow = true;
      const parapetSouth = new THREE.Mesh(new THREE.BoxGeometry(19.0, 1.05, 0.55), stoneMat);
      parapetSouth.position.set(side * 13.5, 3.72, -50.25);
      const parapetNorth = new THREE.Mesh(new THREE.BoxGeometry(19.0, 1.05, 0.55), stoneMat);
      parapetNorth.position.set(side * 13.5, 3.72, -56.95);
      this.worldGroup.add(retainBlock, parapetSouth, parapetNorth);
      this.shotBlockers.push(retainBlock, parapetSouth, parapetNorth);
      this.cameraBlockers.push(retainBlock, parapetSouth, parapetNorth);
    }
    this.boxColliders.push(
      { minX: -26.0, maxX: -3.85, minZ: -57.25, maxZ: -49.85 },
      { minX: 3.85, maxX: 26.0, minZ: -57.25, maxZ: -49.85 }
    );

    const summitDeck = new THREE.Mesh(new THREE.BoxGeometry(46, 5.4, 39.2), stoneMat);
    summitDeck.position.set(0, 0.5, -76.5);
    summitDeck.receiveShadow = true;
    this.worldGroup.add(summitDeck);

    // Winding cobblestone road pavers visually guiding the player onto the bridge & up the canyon!
    const getRoadGuideX = (z: number): number => {
      if (z >= 16) return THREE.MathUtils.lerp(3.0, -2.0, THREE.MathUtils.clamp((z - 16) / 26, 0, 1));
      if (z >= -8) return THREE.MathUtils.lerp(-3.2, 3.0, THREE.MathUtils.clamp((z - -8) / 14, 0, 1));
      if (z >= -24) return THREE.MathUtils.lerp(-2.0, -3.2, THREE.MathUtils.clamp((z - -24) / 16, 0, 1));
      if (z >= -50) return THREE.MathUtils.lerp(0.0, -2.0, THREE.MathUtils.clamp((z - -50) / 26, 0, 1));
      return 0;
    };
    const roadMat = new THREE.MeshStandardMaterial({
      map: TEXTURES.stone,
      color: isCastle ? 0xb5b5c4 : 0x9c8b74,
      roughness: 0.94
    });
    for (let rz = 44; rz >= -88; rz -= 3.5) {
      if (rz >= 6 && rz <= 16) continue; // skip bridge
      if (rz <= -50 && rz >= -57) continue; // skip stairs
      const cx = getRoadGuideX(rz);
      const nextCx = getRoadGuideX(rz - 3.5);
      const roadY = this.getGroundHeight(cx, rz) + 0.025;
      const slab = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 4.1), roadMat);
      slab.rotation.x = -Math.PI / 2;
      slab.rotation.z = -Math.atan2(nextCx - cx, 3.5);
      slab.position.set((cx + nextCx) * 0.5, roadY, rz - 1.75);
      slab.receiveShadow = true;
      this.worldGroup.add(slab);
    }

    // Helper ensuring procedurally placed border rocks/trees NEVER clip into cabins, watchtower, bridges, or stairs!
    const overlapsLandmark = (px: number, pz: number, margin: number): boolean => {
      // Cabin 1 (-16.4..-10.0, 24.4..31.6)
      if (px > -16.4 - margin && px < -9.2 + margin && pz > 24.4 - margin && pz < 31.6 + margin) return true;
      // Cabin 2 (-15.4..-9.0, -12.6..-5.4)
      if (px > -15.4 - margin && px < -8.2 + margin && pz > -12.6 - margin && pz < -5.4 + margin) return true;
      // Watchtower & Ramp (3.5..16.8, -44.5..-34.5)
      if (px > 3.2 - margin && px < 16.8 + margin && pz > -44.5 - margin && pz < -34.5 + margin) return true;
      // Ravine Bridge (0.3..5.7, 5.5..16.5)
      if (px > 0.3 - margin && px < 5.7 + margin && pz > 5.5 - margin && pz < 16.5 + margin) return true;
      // Grand Stairs (-4.3..4.3, -57.2..-49.8)
      if (px > -4.3 - margin && px < 4.3 + margin && pz > -57.2 - margin && pz < -49.8 + margin) return true;
      return false;
    };

    // 4. ORGANIC CANYON CLIFFS & DEAD TREES STRICTLY OUTSIDE WALKABLE BOUNDS
    const rand = this.seededRandom(stage.propSeed);
    for (let cz = 47; cz >= -93; cz -= 4.2) {
      const { cx, hw } = this.getTrailBounds(cz);
      for (const side of [-1, 1]) {
        const edgeX = cx + side * (hw + 4.4 + rand() * 0.8);
        const baseY = cz < -56 ? 3.0 : cz < 6 ? 1.4 : -0.2;
        if (!overlapsLandmark(edgeX, cz, 4.2)) {
          const cliff = createCliffRockMesh(4.6 + rand() * 1.8, 5.2 + rand() * 2.4, isCastle);
          cliff.position.set(edgeX, baseY, cz);
          cliff.rotation.y = rand() * Math.PI * 2;
          this.worldGroup.add(cliff);
        }

        const treeX = cx + side * (hw + 1.6);
        const treeZ = cz + 1.4;
        if (!isCastle && rand() < 0.45 && !overlapsLandmark(treeX, treeZ, 2.2)) {
          const tree = createDeadTreeMesh();
          tree.position.set(treeX, Math.max(0, baseY + 0.2), treeZ);
          tree.rotation.y = rand() * Math.PI * 2;
          this.worldGroup.add(tree);
        }
      }
    }
    // Seal south behind start & north behind exit arch
    for (let bx = -12; bx <= 10; bx += 4.2) {
      const southRock = createCliffRockMesh(5.2, 5.5, isCastle);
      southRock.position.set(bx, 0, 48.5);
      this.worldGroup.add(southRock);

      if (Math.abs(bx) > 3.4) {
        const northRock = createCliffRockMesh(5.2, 5.8, isCastle);
        northRock.position.set(bx, 3.2, -92.5);
        this.worldGroup.add(northRock);
      }
    }

    // 5. ENTERABLE HOUSES FACING EAST DIRECTLY ONTO THE ROAD!
    // House 1 (Zone 1 Forest Clearing: Hunter's Safe Cabin facing East toward the road!)
    this.addEastFacingCabin(-13.2, 0, 28, 7.2, 6.4);
    const typewriter = createTypewriterMesh();
    typewriter.position.set(-14.8, 0.16, 26.2);
    typewriter.rotation.y = Math.PI / 2;
    this.worldGroup.add(typewriter);
    this.obstacles.push({ x: -14.8, z: 26.2, radius: 0.52 });
    this.interactables.push({
      id: 'typewriter_save',
      kind: 'typewriter',
      label: '[E] 打字机存档 (SAVE)',
      x: -14.8,
      y: 0.16,
      z: 26.2,
      radius: 2.3,
      mesh: typewriter
    });

    // House 2 (Zone 2 Village Street: Chief's Cabin at y = 1.6m facing East onto the street!)
    this.addEastFacingCabin(-12.2, 1.6, -9, 7.2, 6.4);
    this.spawnPickup('treasure', 800, -14.0, -10.8, 1.76, '💎 精致红宝石 (800 PTAS)', 0.5);
    if (stage.loreNote) {
      const loreMesh = createLoreNoteMesh();
      loreMesh.position.set(-14.0, 1.76, -7.2);
      loreMesh.rotation.y = Math.PI / 2;
      this.worldGroup.add(loreMesh);
      this.obstacles.push({ x: -14.0, z: -7.2, radius: 0.45 });
      this.interactables.push({
        id: 'lore_note',
        kind: 'lore',
        label: `[E] 阅读 ${stage.loreNote.title}`,
        x: -14.0,
        y: 1.76,
        z: -7.2,
        radius: 2.3,
        mesh: loreMesh
      });
    }

    // Helper for solid fortified flanking barricade walls stretching from Gate pillars to canyon cliffs!
    const buildFortifiedFlankWall = (x1: number, x2: number, wallZ: number, baseY: number, h: number) => {
      const wLen = Math.abs(x2 - x1);
      const midX = (x1 + x2) * 0.5;
      const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(wLen, h, 1.15), darkStoneMat);
      wallMesh.position.set(midX, baseY + h * 0.5, wallZ);
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      const capMesh = new THREE.Mesh(new THREE.BoxGeometry(wLen, 0.28, 1.35), railMat);
      capMesh.position.set(midX, baseY + h + 0.12, wallZ);
      this.worldGroup.add(wallMesh, capMesh);
      this.shotBlockers.push(wallMesh);
      this.cameraBlockers.push(wallMesh);
    };

    // 6. GATE 1 (z = -22, x = -2, y = 1.6m) + FLANKING VILLAGE WALLS + SHOOTABLE YELLOW PADLOCK!
    this.gate1Parts = createDoubleGateMesh(5.6, 3.8);
    this.gate1Parts.root.position.set(-2, 1.6, -22);
    this.gate1Parts.leftDoor.rotation.y = this.gate1Angle;
    this.gate1Parts.rightDoor.rotation.y = -this.gate1Angle;
    this.worldGroup.add(this.gate1Parts.root);
    for (const c of this.gate1Parts.root.children) {
      if (c instanceof THREE.Mesh) {
        this.shotBlockers.push(c);
        this.cameraBlockers.push(c);
      }
    }
    buildFortifiedFlankWall(-20.5, -6.1, -22.0, 1.6, 3.6);
    buildFortifiedFlankWall(2.1, 19.5, -22.0, 1.6, 3.6);
    // Permanent colliders for Gate 1 flanking walls + stone pillars (leaving 5.5m doorway x in [-4.75, +0.75]!)
    this.boxColliders.push(
      { minX: -26.0, maxX: -4.75, minZ: -22.65, maxZ: -21.35 },
      { minX: 0.75, maxX: 26.0, minZ: -22.65, maxZ: -21.35 }
    );

    if (!this.gate1Open) {
      const padlock = createPadlockMesh();
      padlock.position.set(-2, 1.6 + 1.85, -21.75);
      const lockId = this.nextEntityId++;
      padlock.userData = { propId: lockId };
      this.worldGroup.add(padlock);
      this.props.push({
        id: lockId,
        kind: 'padlock',
        x: -2,
        y: 1.6,
        z: -21.75,
        radius: 0.45,
        hp: 10,
        mesh: padlock
      });
    }

    // 7. GATE 2 (z = -61, x = 0, y = 3.2m) + FLANKING SANCTUARY WALLS + 3-RING EMBLEM PUZZLE PEDESTAL!
    this.gate2Parts = createDoubleGateMesh(5.6, 4.0);
    this.gate2Parts.root.position.set(0, 3.2, -61);
    this.gate2Parts.leftDoor.rotation.y = this.gate2Angle;
    this.gate2Parts.rightDoor.rotation.y = -this.gate2Angle;
    this.worldGroup.add(this.gate2Parts.root);
    for (const c of this.gate2Parts.root.children) {
      if (c instanceof THREE.Mesh) {
        this.shotBlockers.push(c);
        this.cameraBlockers.push(c);
      }
    }
    buildFortifiedFlankWall(-15.5, -4.1, -61.0, 3.2, 3.9);
    buildFortifiedFlankWall(4.1, 15.5, -61.0, 3.2, 3.9);
    // Permanent colliders for Gate 2 flanking walls + stone pillars (leaving 5.5m doorway x in [-2.75, +2.75]!)
    this.boxColliders.push(
      { minX: -26.0, maxX: -2.75, minZ: -61.65, maxZ: -60.35 },
      { minX: 2.75, maxX: 26.0, minZ: -61.65, maxZ: -60.35 }
    );

    if (stage.puzzle) {
      // Grounded cleanly on the flat y=3.2m Sanctuary Stone Landing (z in [-61, -57])!
      const pedestal = createPuzzlePedestalMesh();
      pedestal.position.set(-4.2, 3.2, -59.0);
      this.worldGroup.add(pedestal);
      this.obstacles.push({ x: -4.2, z: -59.0, radius: 0.76 });
      this.interactables.push({
        id: 'stage_puzzle',
        kind: 'puzzle',
        label: `[E] 调查石碑机关：${stage.puzzle.title}`,
        x: -4.2,
        y: 3.2,
        z: -59.0,
        radius: 2.7,
        mesh: pedestal
      });
    }

    // 8. CHAPTER EXIT ARCHWAY AT NORTH SUMMIT (z = -89.5, x = 0, y = 3.2m) + FLANKING WALL COLLIDERS
    const exitArch = createExitArchMesh();
    exitArch.position.set(0, 3.2, -89.5);
    this.worldGroup.add(exitArch);
    this.exitPortalMesh = exitArch.getObjectByName('exitPortal') as THREE.Mesh | null;
    buildFortifiedFlankWall(-12.0, -2.9, -89.5, 3.2, 4.0);
    buildFortifiedFlankWall(2.9, 12.0, -89.5, 3.2, 4.0);
    this.boxColliders.push(
      { minX: -24.0, maxX: -1.8, minZ: -91.2, maxZ: -88.9 },
      { minX: 1.8, maxX: 24.0, minZ: -91.2, maxZ: -88.9 }
    );

    // 9. GUIDING TORCHES ALONG THE 140m TRAIL (placed beside pillars/fences, never blocking walkways!)
    for (const [tx, tz] of [
      [-6.8, 34.0],
      [-0.35, 16.65],
      [6.35, 5.4],
      [-8.3, -6.2],
      [-5.5, -20.8],
      [3.2, -41.45],
      [-4.6, -49.2],
      [3.6, -59.8],
      [-2.8, -88.2]
    ]) {
      const ty = this.getGroundHeight(tx, tz);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.12, 2.3, 6),
        new THREE.MeshStandardMaterial({ color: 0x4d331d })
      );
      post.position.set(tx, ty + 1.15, tz);
      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshBasicMaterial({ color: 0xff9436 })
      );
      flame.position.set(tx, ty + 2.4, tz);
      const light = new THREE.PointLight(0xff9940, 2.0, 20);
      light.position.set(tx, ty + 2.6, tz);
      this.worldGroup.add(post, flame, light);
      this.obstacles.push({ x: tx, z: tz, radius: 0.2 });
    }

    // 10. BREAKABLE CRATES & EXPLOSIVE BARRELS DISTRIBUTED ACROSS ALL 4 ZONES
    const fixedProps: Array<{ kind: 'crate' | 'barrel'; x: number; z: number }> = [
      { kind: 'crate', x: -14.6, z: 30.2 }, // Inside Safe Cabin
      { kind: 'crate', x: -1.5, z: 22.0 },  // Zone 1 Trailside
      { kind: 'barrel', x: -3.2, z: -4.5 }, // Zone 2 Village Street ambush barrel!
      { kind: 'crate', x: 2.2, z: -13.5 },  // Zone 2 Street crate
      { kind: 'barrel', x: 0.2, z: -33.5 }, // Zone 3 Plaza center barrel!
      { kind: 'barrel', x: -5.8, z: -43.5 }, // Zone 3 Plaza north barrel!
      { kind: 'crate', x: 14.5, z: -42.2 }, // On East Cliff Watchtower!
      { kind: 'crate', x: -7.2, z: -72.0 }, // Zone 4 Summit crate
      { kind: 'barrel', x: 4.8, z: -76.5 }  // Zone 4 Boss courtyard barrel!
    ];

    for (const fp of fixedProps) {
      const y = this.getGroundHeight(fp.x, fp.z);
      const mesh = fp.kind === 'barrel' ? createBarrelMesh() : createCrateMesh();
      const hOff = fp.kind === 'barrel' ? 0.66 : 0.56;
      mesh.position.set(fp.x, y + hOff, fp.z);
      const id = this.nextEntityId++;
      mesh.userData = { propId: id };
      this.worldGroup.add(mesh);
      this.props.push({
        id,
        kind: fp.kind,
        x: fp.x,
        y,
        z: fp.z,
        radius: 0.72,
        hp: 15,
        mesh
      });
    }

    // Watchtower high-ground reward
    this.spawnPickup('ammo_shotgun', 6, 14.5, -37.2, 3.8, '🔫 霰弹枪弹药 x6', 0.5);

    if (stage.isMercenaries) {
      this.spawnPickup('time_bonus', 30, -2, 26, 0, '⏱ 时间沙漏 (+30s)', 0.5);
      this.spawnPickup('time_bonus', 30, -4, -10, 1.6, '⏱ 时间沙漏 (+30s)', 0.5);
      this.spawnPickup('time_bonus', 30, 13.6, -39.5, 3.8, '⏱ 时间沙漏 (+30s)', 0.5);
      this.spawnPickup('time_bonus', 30, 0, -78, 3.2, '⏱ 时间沙漏 (+30s)', 0.5);
    }

    // Atmospheric Ash Motes along the entire 140m valley
    const moteCount = 220;
    const positions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = 0.8 + Math.random() * 8;
      positions[i * 3 + 2] = 46 - Math.random() * 140;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xe6dcc8,
      size: 0.11,
      transparent: true,
      opacity: 0.36
    });
    this.dustPoints = new THREE.Points(moteGeo, moteMat);
    this.worldGroup.add(this.dustPoints);
    this.worldGroup.updateMatrixWorld(true);
  }

  private addEastFacingCabin(cx: number, cy: number, cz: number, w: number, d: number): void {
    const cabin = createEnterableCabinMesh(w, d, 3.6);
    cabin.position.set(cx, cy, cz);
    cabin.rotation.y = Math.PI / 2; // Open doorway faces +X (EAST, directly toward main road!)
    this.worldGroup.add(cabin);

    // Register solid wooden cabin walls & roof as bullet/laser & third-person camera blockers!
    cabin.children.forEach((child, idx) => {
      if (child instanceof THREE.Mesh && idx > 0) {
        this.shotBlockers.push(child);
        this.cameraBlockers.push(child);
      }
    });

    const hw = w / 2; // span along Z
    const hd = d / 2; // span along X
    const t = 0.35;
    // West back wall (x = cx - hd)
    this.boxColliders.push({ minX: cx - hd, maxX: cx - hd + t, minZ: cz - hw, maxZ: cz + hw });
    // North & South side walls (z = cz - hw, z = cz + hw)
    this.boxColliders.push({ minX: cx - hd, maxX: cx + hd, minZ: cz - hw, maxZ: cz - hw + t });
    this.boxColliders.push({ minX: cx - hd, maxX: cx + hd, minZ: cz + hw - t, maxZ: cz + hw });
    // East front wall (x = cx + hd) with wide 2.5m doorway centered at cz!
    this.boxColliders.push({ minX: cx + hd - t, maxX: cx + hd, minZ: cz - hw, maxZ: cz - 1.25 });
    this.boxColliders.push({ minX: cx + hd - t, maxX: cx + hd, minZ: cz + 1.25, maxZ: cz + hw });
  }

  private isBlocked(x: number, z: number, radius: number, prevGroundY: number): boolean {
    if (!this.stage) return false;
    if (z > 45.8 || z < -90.5) return true;

    const { cx, hw } = this.getTrailBounds(z);
    if (x - radius < cx - hw || x + radius > cx + hw) return true;

    // Ravine Chasm Guardrail (z in [5.75, 16.25]): ONLY passable across the Wooden Bridge (x in [0.4, 5.6])!
    if (z - radius < 16.25 && z + radius > 5.75) {
      if (x - radius < 0.38 || x + radius > 5.62) return true;
    }

    // Closed Gate 1 blocks doorway at z = -22!
    if (!this.gate1Open && Math.abs(z - -22) < 0.65 + radius) return true;
    // Closed Gate 2 blocks doorway at z = -61!
    if (!this.gate2Open && Math.abs(z - -61) < 0.65 + radius) return true;

    for (const o of this.obstacles) {
      if (Math.hypot(x - o.x, z - o.z) < o.radius + radius) return true;
    }
    for (const b of this.boxColliders) {
      if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
        return true;
      }
    }
    // Block sheer height discontinuities in BOTH directions (stepping into cliff OR falling off unrailed ledge)
    // while allowing smooth continuous traversal along every bridge, ramp, staircase & 0.16m doorstep!
    const nextY = this.getGroundHeight(x, z);
    if (Math.abs(nextY - prevGroundY) > 0.65) return true;
    return false;
  }

  private showBanner(text: string, duration = 2.5): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  public pushFeed(text: string): void {
    this.feedMessages.unshift({ text, timer: 3.5 });
    if (this.feedMessages.length > 4) this.feedMessages.pop();
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (!this.paused) {
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    }
  };

  private update(dt: number): void {
    if (!this.stage) return;
    const inp = this.input.poll();

    if (inp.pauseJustPressed) {
      this.onPauseRequest();
      return;
    }
    if (inp.inventoryJustPressed) {
      this.setPaused(true);
      this.onOpenInventory();
      return;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    for (let i = this.feedMessages.length - 1; i >= 0; i--) {
      this.feedMessages[i].timer -= dt;
      if (this.feedMessages[i].timer <= 0) this.feedMessages.splice(i, 1);
    }

    if (this.dustPoints) {
      this.dustPoints.rotation.y += dt * 0.015;
    }

    this.stageElapsed += dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.pumpTimer > 0) this.pumpTimer -= dt;
    if (this.meleeTimer > 0) this.meleeTimer -= dt;
    if (this.kickTimer > 0) this.kickTimer -= dt;
    if (this.pickupTimer > 0) this.pickupTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer -= dt;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 5.8);
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.leon.muzzleFlash.visible = false;
    }

    if (inp.weaponSlotPressed !== null) {
      const order: WeaponId[] = ['handgun', 'shotgun', 'tmp', 'rifle', 'magnum'];
      const targetId = order[inp.weaponSlotPressed - 1];
      if (targetId && this.save.weapons[targetId].owned) {
        this.equipWeapon(targetId);
      }
    } else if (inp.weaponCycleDelta !== 0) {
      const owned = (['handgun', 'shotgun', 'tmp', 'rifle', 'magnum'] as WeaponId[]).filter(
        (id) => this.save.weapons[id].owned
      );
      if (owned.length > 1) {
        const curIdx = owned.indexOf(this.save.equippedWeapon);
        const nextIdx = (curIdx + inp.weaponCycleDelta + owned.length) % owned.length;
        this.equipWeapon(owned[nextIdx]);
      }
    }

    if (inp.herbJustPressed) this.useHerb();
    if (inp.turn180JustPressed) this.yaw += Math.PI;

    this.yaw -= inp.lookDeltaX;
    this.pitch = THREE.MathUtils.clamp(this.pitch - inp.lookDeltaY, -0.65, 0.65);

    const wId = this.save.equippedWeapon;
    const wState = this.save.weapons[wId];
    const wCfg = WEAPONS[wId];
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const cap = getWeaponCapacity(wId, wState);
        const needed = cap - wState.mag;
        if (needed > 0) {
          const taken = consumeAmmoFromCase(this.save, wId, needed);
          wState.mag += taken;
        }
      }
    } else if (inp.reloadJustPressed && wState.mag < getWeaponCapacity(wId, wState) && wState.reserve > 0) {
      this.startReload();
    }

    const staggeredNear = this.findNearestStaggeredEnemy(3.1);
    const nearInteract = this.findNearestInteractable();
    const nearPickup = this.findNearestPickup(2.15);

    if (inp.actionJustPressed) {
      if (staggeredNear && this.kickTimer <= 0) {
        this.performKick(staggeredNear);
      } else if (nearInteract) {
        this.triggerInteractable(nearInteract);
        return;
      } else if (nearPickup) {
        this.pickupGroundItem(nearPickup);
        if (this.paused) return;
      }
    }

    // Player Movement
    const aiming = inp.aiming && this.kickTimer <= 0;
    this.aimBlend = THREE.MathUtils.lerp(this.aimBlend, aiming ? 1 : 0, Math.min(1, dt * 14));

    const moveSpeed = aiming ? 2.2 : inp.sprint ? 6.6 : 4.6;
    const isMoving = this.kickTimer <= 0 && (Math.abs(inp.moveX) > 0.02 || Math.abs(inp.moveY) > 0.02);
    if (isMoving) {
      const forwardX = Math.sin(this.yaw);
      const forwardZ = Math.cos(this.yaw);
      const rightX = -Math.cos(this.yaw);
      const rightZ = Math.sin(this.yaw);

      const dx = (forwardX * inp.moveY + rightX * inp.moveX) * moveSpeed * dt;
      const dz = (forwardZ * inp.moveY + rightZ * inp.moveX) * moveSpeed * dt;
      this.movePlayer(dx, dz);
      this.walkCycle += dt * (inp.sprint ? 12 : 8.5);
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.sound.playFootstep(this.isOnWoodSurface(this.playerX, this.playerZ));
        this.stepTimer = inp.sprint ? 0.3 : 0.44;
      }
    } else {
      this.walkCycle = THREE.MathUtils.lerp(this.walkCycle, 0, dt * 8);
    }

    const targetY = this.getGroundHeight(this.playerX, this.playerZ);
    this.playerY = THREE.MathUtils.lerp(this.playerY, targetY, Math.min(1, dt * 14));

    // 13-Joint Natural Procedural Animation for Leon!
    this.leon.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.leon.root.rotation.y = this.yaw;

    const moveMag = Math.min(1, Math.hypot(inp.moveX, inp.moveY));
    const speedRatio = isMoving ? (inp.sprint && !aiming ? 1.0 : aiming ? 0.42 : 0.68) * moveMag : 0;

    animateLeon(this.leon, {
      time: this.stageElapsed,
      dt,
      moveSpeedRatio: speedRatio,
      strafeX: inp.moveX,
      moveForward: inp.moveY,
      walkPhase: this.walkCycle,
      aimBlend: this.aimBlend,
      pitch: this.pitch,
      weaponId: wId,
      recoil: this.recoilKick,
      pumpTimer: this.pumpTimer,
      reloadTimer: this.reloadTimer,
      reloadDuration: this.reloadDuration,
      meleeTimer: this.meleeTimer,
      meleeCombo: this.meleeCombo,
      kickTimer: this.kickTimer,
      hurtTimer: this.hurtFlashTimer,
      pickupTimer: this.pickupTimer
    });

    // Update world matrices BEFORE laser raycast so muzzleTip world position is 100% exact!
    this.leon.root.updateMatrixWorld(true);

    this.updateCamera(dt, aiming, wId);
    this.updateLaserAndCombat(aiming, inp.firing, inp.fireJustPressed, inp.meleeJustPressed, wId, wCfg);
    this.updateSpawning(dt);
    this.updateEnemies(dt);
    this.updateCorpses(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);

    // Follow Leon with directional shadow frustum along the 140m mountain trail!
    if (this.sunLight) {
      this.sunLight.position.set(this.playerX + 18, this.playerY + 34, this.playerZ + 16);
      this.sunLight.target.position.set(this.playerX, this.playerY, this.playerZ);
      this.sunLight.target.updateMatrixWorld();
    }

    // Smoothly swing open Gate 1 & Gate 2 doors when unlocked!
    if (this.gate1Parts) {
      const target1 = this.gate1Open ? 1.65 : 0;
      this.gate1Angle = THREE.MathUtils.lerp(this.gate1Angle, target1, Math.min(1, dt * 4.5));
      this.gate1Parts.leftDoor.rotation.y = this.gate1Angle;
      this.gate1Parts.rightDoor.rotation.y = -this.gate1Angle;
    }
    if (this.gate2Parts) {
      const target2 = this.gate2Open ? 1.65 : 0;
      this.gate2Angle = THREE.MathUtils.lerp(this.gate2Angle, target2, Math.min(1, dt * 3.8));
      this.gate2Parts.leftDoor.rotation.y = this.gate2Angle;
      this.gate2Parts.rightDoor.rotation.y = -this.gate2Angle;
    }

    for (const inter of this.interactables) {
      if (inter.kind === 'puzzle') {
        const c = inter.mesh.getObjectByName('puzzleCrystal');
        if (c) c.rotation.y += dt * 1.8;
      }
    }

    if (this.stage.isMercenaries) {
      this.timeLeft -= dt;
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.finishStage(true);
        return;
      }
    } else {
      const allWavesSpawned = this.waveIndex >= this.stage.waves.length;
      const canExtract = allWavesSpawned && this.enemies.length === 0 && this.puzzleSolved;
      if (this.exitPortalMesh) {
        const mat = this.exitPortalMesh.material as THREE.MeshBasicMaterial;
        mat.color.setHex(canExtract ? 0x4dff88 : 0x5c6878);
        mat.opacity = canExtract ? 0.36 + Math.sin(this.stageElapsed * 5) * 0.1 : 0.1;
      }
      // Physical walk-through extraction at the north summit arch!
      if (canExtract && this.playerZ <= -87.0) {
        this.finishStage(true);
        return;
      }
    }

    const promptLabel = nearInteract
      ? nearInteract.label
      : nearPickup
        ? `[E] 拾取 ${nearPickup.label}`
        : null;
    this.emitHud(staggeredNear !== null, promptLabel, nearPickup ? nearPickup.label : null);
  }

  private findNearestInteractable(): Interactable | null {
    for (const inter of this.interactables) {
      if (inter.done) continue;
      const d = Math.hypot(inter.x - this.playerX, inter.z - this.playerZ);
      if (d < inter.radius && Math.abs(inter.y - this.playerY) < 1.5) {
        return inter;
      }
    }
    return null;
  }

  private triggerInteractable(inter: Interactable): void {
    if (!this.stage) return;
    this.setPaused(true);
    if (inter.kind === 'typewriter') {
      this.sound.playTypewriter();
      this.onOpenTypewriter();
    } else if (inter.kind === 'lore') {
      this.loreRead = true;
      this.sound.playPickup(false);
      this.onOpenLore(this.stage);
    } else if (inter.kind === 'puzzle') {
      this.sound.playTypewriter();
      this.onOpenPuzzle(this.stage);
    }
  }

  private movePlayer(dx: number, dz: number): void {
    const r = 0.46;
    const prevGroundY = this.getGroundHeight(this.playerX, this.playerZ);
    const nx = this.playerX + dx;
    if (!this.isBlocked(nx, this.playerZ, r, prevGroundY) && !this.hitsProp(nx, this.playerZ, r)) {
      this.playerX = nx;
    }
    const midGroundY = this.getGroundHeight(this.playerX, this.playerZ);
    const nz = this.playerZ + dz;
    if (!this.isBlocked(this.playerX, nz, r, midGroundY) && !this.hitsProp(this.playerX, nz, r)) {
      this.playerZ = nz;
    }
  }

  private hitsProp(x: number, z: number, r: number, refY = this.playerY): boolean {
    for (const p of this.props) {
      if (p.kind === 'padlock') continue;
      if (Math.abs(p.y - refY) < 1.2 && Math.hypot(x - p.x, z - p.z) < p.radius + r) return true;
    }
    return false;
  }

  private updateCamera(dt: number, aiming: boolean, wId: WeaponId): void {
    const targetFov = aiming ? (wId === 'rifle' ? 34 : 46) : 62;
    const targetDist = aiming ? 1.85 : 3.25;
    const targetShoulder = aiming ? 0.72 : 0.56;

    this.camFov = THREE.MathUtils.lerp(this.camFov, targetFov, dt * 12);
    this.camDist = THREE.MathUtils.lerp(this.camDist, targetDist, dt * 12);
    this.camShoulder = THREE.MathUtils.lerp(this.camShoulder, targetShoulder, dt * 12);

    this.camera.fov = this.camFov;
    this.camera.updateProjectionMatrix();

    const forwardX = Math.sin(this.yaw) * Math.cos(this.pitch);
    const forwardY = Math.sin(this.pitch);
    const forwardZ = Math.cos(this.yaw) * Math.cos(this.pitch);

    const rightX = -Math.cos(this.yaw);
    const rightZ = Math.sin(this.yaw);

    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.18;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.18;

    let camX = this.playerX - forwardX * this.camDist + rightX * this.camShoulder + shakeX;
    let camY = Math.max(this.playerY + 0.5, this.playerY + 1.64 - forwardY * this.camDist + shakeY);
    let camZ = this.playerZ - forwardZ * this.camDist + rightZ * this.camShoulder;

    // Prevent camera from clipping behind cabin walls, gate walls, or cliff terraces!
    if (this.cameraBlockers.length > 0) {
      const anchor = new THREE.Vector3(
        this.playerX + rightX * (this.camShoulder * 0.35),
        this.playerY + 1.54,
        this.playerZ + rightZ * (this.camShoulder * 0.35)
      );
      const desired = new THREE.Vector3(camX, camY, camZ);
      const rayVec = desired.clone().sub(anchor);
      const rayLen = rayVec.length();
      if (rayLen > 0.05) {
        this.camRaycaster.set(anchor, rayVec.normalize());
        this.camRaycaster.far = rayLen;
        const camHits = this.camRaycaster.intersectObjects(this.cameraBlockers, false);
        if (camHits.length > 0 && camHits[0].distance < rayLen) {
          const safeDist = Math.max(0.55, camHits[0].distance - 0.24);
          anchor.addScaledVector(this.camRaycaster.ray.direction, safeDist);
          camX = anchor.x;
          camY = anchor.y;
          camZ = anchor.z;
        }
      }
    }

    // Also keep camera safely above sloped bridges & grand stairs!
    const groundAtCam = this.getGroundHeight(camX, camZ);
    camY = Math.max(camY, groundAtCam + 0.42);

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(
      this.playerX + forwardX * 14 + rightX * (aiming ? 0.12 : 0.25),
      this.playerY + 1.48 + forwardY * 14,
      this.playerZ + forwardZ * 14 + rightZ * (aiming ? 0.12 : 0.25)
    );
  }

  private updateLaserAndCombat(
    aiming: boolean,
    firing: boolean,
    fireJustPressed: boolean,
    meleeJustPressed: boolean,
    wId: WeaponId,
    wCfg: typeof WEAPONS['handgun']
  ): void {
    const showLaser = aiming && this.aimBlend > 0.35 && this.reloadTimer <= 0 && this.kickTimer <= 0;
    this.leon.laserLine.visible = showLaser;
    this.leon.laserDot.visible = showLaser;

    if (meleeJustPressed || (!aiming && fireJustPressed)) {
      if (this.meleeTimer <= 0 && this.kickTimer <= 0) {
        this.performKnifeSlash();
      }
      return;
    }

    if (showLaser) {
      (this.leon.laserLine.material as THREE.LineBasicMaterial).color.setHex(wCfg.laserColor);
      this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
      const targets: THREE.Object3D[] = [...this.shotBlockers];
      for (const e of this.enemies) targets.push(...e.parts.hitboxes);
      for (const p of this.props) targets.push(p.mesh);

      const hits = this.raycaster.intersectObjects(targets, false);
      const maxLen = wCfg.range;
      const dist = hits.length > 0 && hits[0].distance < maxLen ? hits[0].distance : maxLen;

      // Exact barrel tip world position!
      const muzzleWorld = new THREE.Vector3();
      this.leon.muzzleTip.getWorldPosition(muzzleWorld);
      const endWorld = this.raycaster.ray.origin
        .clone()
        .add(this.raycaster.ray.direction.clone().multiplyScalar(dist));

      const localStart = this.leon.root.worldToLocal(muzzleWorld.clone());
      const localEnd = this.leon.root.worldToLocal(endWorld.clone());
      this.leon.laserLine.geometry.setFromPoints([localStart, localEnd]);
      this.leon.laserDot.position.copy(localEnd);

      const wantsShot = wCfg.automatic ? firing : fireJustPressed;
      if (wantsShot && this.fireCooldown <= 0 && this.reloadTimer <= 0) {
        this.fireWeapon(wId);
      }
    }
  }

  private fireWeapon(wId: WeaponId): void {
    const wState = this.save.weapons[wId];
    const wCfg = WEAPONS[wId];
    if (wState.mag <= 0) {
      this.sound.playEmptyClick();
      this.fireCooldown = 0.25;
      if (wState.reserve > 0) this.startReload();
      return;
    }

    wState.mag -= 1;
    this.fireCooldown = wCfg.fireRate;
    this.recoilKick = wId === 'shotgun' || wId === 'magnum' ? 1.0 : 0.58;
    if (wId === 'shotgun') {
      this.pumpTimer = 0.42;
    }
    this.sound.playGunshot(wId);
    this.leon.muzzleFlash.visible = true;
    this.muzzleFlashTimer = 0.055;
    this.cameraShake = wId === 'shotgun' || wId === 'magnum' ? 0.55 : 0.2;

    // Eject brass shell casing out to the right!
    const muzzleWorld = new THREE.Vector3();
    this.leon.muzzleTip.getWorldPosition(muzzleWorld);
    this.ejectShellCasing(muzzleWorld, wId === 'shotgun' ? 0xc42222 : 0xe6be4c);

    const dmg = getWeaponDamage(wId, wState);
    const targets: THREE.Object3D[] = [...this.shotBlockers];
    for (const e of this.enemies) targets.push(...e.parts.hitboxes);
    for (const p of this.props) targets.push(p.mesh);

    for (let p = 0; p < wCfg.pellets; p++) {
      const spreadX = (Math.random() - 0.5) * wCfg.spread;
      const spreadY = (Math.random() - 0.5) * wCfg.spread;
      this.raycaster.setFromCamera(new THREE.Vector2(spreadX, spreadY), this.camera);
      const hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length === 0 || hits[0].distance > wCfg.range) continue;

      const hit = hits[0];
      const data = hit.object.userData as { enemyId?: number; hitbox?: string; propId?: number };
      if (data.propId !== undefined) {
        this.damageProp(data.propId, dmg);
        this.spawnParticles(hit.point, 0xc29b61, 7);
      } else if (data.enemyId !== undefined) {
        const enemy = this.enemies.find((e) => e.id === data.enemyId);
        if (enemy) {
          const isHead = data.hitbox === 'head';
          const isLegs = data.hitbox === 'legs';
          const mult = isHead ? 2.2 : isLegs ? 0.85 : 1.0;
          this.damageEnemy(enemy, dmg * mult, isHead, isLegs, wId === 'shotgun' || wId === 'magnum');
          this.spawnParticles(hit.point, 0xaa1118, isHead ? 10 : 4);
        }
      } else {
        // Bullet stopped cleanly by a solid cabin/stone wall!
        this.spawnParticles(hit.point, 0x9c9488, 3);
      }
    }
  }

  private performKnifeSlash(): void {
    this.meleeTimer = 0.32;
    this.meleeCombo += 1;
    this.sound.playKnife();
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    // Subtle tactical step forward during slash
    this.movePlayer(fx * 0.18, fz * 0.18);

    for (const p of [...this.props]) {
      const dx = p.x - this.playerX;
      const dz = p.z - this.playerZ;
      const d = Math.hypot(dx, dz);
      if (d < 2.4 && Math.abs(p.y - this.playerY) < 1.3 && (dx * fx + dz * fz) / (d || 1) > 0.25) {
        this.damageProp(p.id, 20);
      }
    }

    for (const e of [...this.enemies]) {
      const dx = e.x - this.playerX;
      const dz = e.z - this.playerZ;
      const d = Math.hypot(dx, dz);
      if (d < 2.3 && Math.abs(e.y - this.playerY) < 1.3 && (dx * fx + dz * fz) / (d || 1) > 0.2) {
        this.damageEnemy(e, 28, false, false, false);
      }
    }
  }

  private findNearestStaggeredEnemy(maxDist: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      if (e.staggerTimer <= 0) continue;
      const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (d < bestD && Math.abs(e.y - this.playerY) < 1.2) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private performKick(target: EnemyEntity): void {
    this.kickTimer = 0.45;
    this.invulnTimer = 0.58;
    this.sound.playKick();
    this.cameraShake = 0.48;
    this.showBanner('体术：回旋踢！', 0.9);

    const dirX = target.x - this.playerX;
    const dirZ = target.z - this.playerZ;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;

    for (const e of [...this.enemies]) {
      const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (d < 3.4 && Math.abs(e.y - this.playerY) < 1.4) {
        e.knockbackVx = nx * 9.5;
        e.knockbackVz = nz * 9.5;
        e.staggerTimer = 0;
        this.damageEnemy(e, 62, false, false, true);
      }
    }
  }

  private startReload(): void {
    const wId = this.save.equippedWeapon;
    this.reloadDuration = getWeaponReloadTime(wId, this.save.weapons[wId]);
    this.reloadTimer = this.reloadDuration;
    this.sound.playReload(wId);
  }

  public equipWeapon(id: WeaponId): void {
    if (!this.save.weapons[id].owned || this.save.equippedWeapon === id) return;
    this.save.equippedWeapon = id;
    this.reloadTimer = 0;
    equipLeonWeaponMesh(this.leon, id);
  }

  public useHerb(): void {
    if (this.hp >= this.save.maxHealth) return;
    const used = consumeQuickHealFromCase(this.save, this.save.maxHealth - this.hp);
    if (!used) return;
    if (used.maxHpBonus > 0) {
      this.save.maxHealth += used.maxHpBonus;
    }
    this.hp = Math.min(this.save.maxHealth, this.hp + used.heal);
    this.sound.playHeal();
    this.pushFeed(
      used.maxHpBonus > 0
        ? `🧪 使用 ${used.name}，体力全满且上限 +${used.maxHpBonus}！`
        : `🌿 使用 ${used.name}，恢复体力`
    );
  }

  private damageProp(propId: number, dmg: number): void {
    const idx = this.props.findIndex((p) => p.id === propId);
    if (idx === -1) return;
    const prop = this.props[idx];
    prop.hp -= dmg;
    if (prop.hp > 0) return;

    this.worldGroup.remove(prop.mesh);
    this.props.splice(idx, 1);

    if (prop.kind === 'padlock') {
      this.gate1Open = true;
      this.sound.playCrateBreak();
      this.sound.playDoorOpen();
      this.cameraShake = 0.35;
      this.spawnParticles(new THREE.Vector3(prop.x, prop.y + 1.85, prop.z), 0xf2c438, 12);
      this.pushFeed('🔓 击碎挂锁！村道铁门已敞开');
      this.showBanner('铁栅门已打开！继续向北深入中央广场', 2.6);
    } else if (prop.kind === 'barrel') {
      this.sound.playExplosion();
      this.cameraShake = 0.95;
      this.spawnParticles(new THREE.Vector3(prop.x, prop.y + 0.8, prop.z), 0xff5500, 22);
      this.pushFeed('💥 油桶引爆！');
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - prop.x, e.z - prop.z);
        if (d < 6.4) {
          this.damageEnemy(e, 175 * (1 - d / 6.8), false, false, true);
        }
      }
    } else {
      this.sound.playCrateBreak();
      this.spawnParticles(new THREE.Vector3(prop.x, prop.y + 0.6, prop.z), 0x8a6238, 14);
      const roll = Math.random();
      if (roll < 0.24) {
        this.spawnPickup('herb', 1, prop.x, prop.z, prop.y, '🌿 绿草药');
      } else if (roll < 0.38) {
        this.spawnPickup('red_herb', 1, prop.x, prop.z, prop.y, '🌺 红草药');
      } else if (roll < 0.78) {
        const w = this.save.equippedWeapon;
        this.spawnPickup(
          `ammo_${w}` as PickupType,
          WEAPONS[w].ammoDropAmount,
          prop.x,
          prop.z,
          prop.y,
          `🔫 ${WEAPONS[w].cnName}弹药 x${WEAPONS[w].ammoDropAmount}`
        );
      } else {
        this.spawnPickup('pesetas', 400, prop.x, prop.z, prop.y, '💰 400 PTAS');
      }
    }
  }

  private ejectShellCasing(origin: THREE.Vector3, color: number): void {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.055, 6),
      new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.25 })
    );
    mesh.position.copy(origin);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    this.worldGroup.add(mesh);

    const rightX = -Math.cos(this.yaw);
    const rightZ = Math.sin(this.yaw);
    this.particles.push({
      mesh,
      vx: rightX * (2.2 + Math.random() * 1.2) + (Math.random() - 0.5) * 0.6,
      vy: 2.0 + Math.random() * 1.3,
      vz: rightZ * (2.2 + Math.random() * 1.2) + (Math.random() - 0.5) * 0.6,
      life: 0.75
    });
  }

  private damageEnemy(
    enemy: EnemyEntity,
    dmg: number,
    isHead: boolean,
    isLegs: boolean,
    heavyKnock: boolean
  ): void {
    enemy.hp -= dmg;
    enemy.hitFlash = 0.18;
    enemy.hitTwistDir = Math.random() < 0.5 ? -1 : 1;
    this.sound.playHit(isHead);

    if (isHead || isLegs || heavyKnock) {
      enemy.staggerTimer = Math.max(enemy.staggerTimer, enemy.type === 'garrador' ? 1.4 : 2.6);
      enemy.staggerType = isLegs ? 'legs' : 'head';
      enemy.windupTimer = 0;
      enemy.swingTimer = 0;
    }

    if (enemy.hp <= 0) {
      this.killEnemy(enemy, isHead, heavyKnock);
    }
  }

  private killEnemy(enemy: EnemyEntity, wasHeadshot: boolean, heavyKnock = false): void {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    this.spawnParticles(new THREE.Vector3(enemy.x, enemy.y + 1.1, enemy.z), 0x8a0c12, 12);

    this.kills += 1;
    if (wasHeadshot) {
      this.headshots += 1;
      this.pushFeed('🎯 爆头击杀！');
    }

    if (this.stage?.isMercenaries) {
      this.combo += 1;
      this.comboTimer = 9.0;
      const basePts = enemy.type === 'chainsaw' ? 1500 : enemy.type === 'zealot' ? 500 : 300;
      this.score += basePts * Math.min(10, this.combo);
    }

    // Queue 100% guaranteed loot to pop out clearly once the corpse hits the ground!
    const pendingLoot: CorpseEntity['pendingLoot'] = [];
    const roll = Math.random();
    if (enemy.type === 'chainsaw' || enemy.type === 'garrador') {
      pendingLoot.push({ type: 'treasure', amount: 2500, label: '💎 染血红宝石 (2500 PTAS)', dx: 0.4, dz: 0.2 });
      pendingLoot.push({ type: 'herb', amount: 1, label: '🌿 绿草药', dx: -0.5, dz: 0.3 });
    } else if (roll < 0.46) {
      const amt = 250 + Math.floor(Math.random() * 250);
      pendingLoot.push({ type: 'pesetas', amount: amt, label: `💰 ${amt} PTAS`, dx: 0.35, dz: 0.25 });
    } else if (roll < 0.82) {
      const w = this.save.equippedWeapon;
      const amt = Math.max(3, Math.round(WEAPONS[w].ammoDropAmount * 0.65));
      pendingLoot.push({ type: `ammo_${w}` as PickupType, amount: amt, label: `🔫 弹药 x${amt}`, dx: 0.35, dz: 0.25 });
    } else {
      pendingLoot.push({ type: 'herb', amount: 1, label: '🌿 绿草药', dx: 0.35, dz: 0.25 });
    }

    // Pick natural multi-stage death style!
    const style: DeathStyle =
      wasHeadshot || heavyKnock
        ? 'blowback'
        : enemy.id % 2 === 0
          ? 'crumple'
          : 'spin_fall';

    const bloodPool = createBloodPoolMesh();
    bloodPool.position.set(enemy.x, enemy.y + 0.03, enemy.z);
    this.worldGroup.add(bloodPool);

    this.corpses.push({
      parts: enemy.parts,
      bloodPool,
      x: enemy.x,
      y: enemy.y,
      z: enemy.z,
      style,
      age: 0,
      maxAge: 3.9,
      lootSpawned: false,
      pendingLoot
    });
  }

  private updateCorpses(dt: number): void {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.age += dt;

      // Multi-joint articulated collapse (blowback / knees-then-crumple / spin-fall)
      animateCorpse(c.parts, c.style, c.age, dt);

      // Expand blood pool under fallen corpse
      const poolScale = 0.2 + Math.min(1, c.age / 0.9) * 1.15;
      c.bloodPool.scale.setScalar(poolScale);

      // Grounded, understated loot drop once corpse hits the dirt!
      if (!c.lootSpawned && c.age >= 0.52) {
        c.lootSpawned = true;
        for (const item of c.pendingLoot) {
          this.spawnPickup(item.type, item.amount, c.x + item.dx, c.z + item.dz, c.y, item.label, 3.0, c.x, c.z);
        }
      }

      // Classic RE4 corpse melt & dark ash dissolve after ~2.7s
      if (c.age > c.maxAge - 1.2) {
        const sinkT = (c.age - (c.maxAge - 1.2)) / 1.2;
        c.parts.root.position.y = c.y - sinkT * 0.65;
        c.parts.root.scale.setScalar(Math.max(0.05, 1 - sinkT * 0.45));
        (c.bloodPool.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.78 * (1 - sinkT));
        if (Math.random() < 0.35) {
          this.spawnParticles(new THREE.Vector3(c.x, c.y + 0.25, c.z), 0x1a1518, 1);
        }
      }

      if (c.age >= c.maxAge) {
        this.worldGroup.remove(c.parts.root);
        this.worldGroup.remove(c.bloodPool);
        this.corpses.splice(i, 1);
      }
    }
  }

  private updateSpawning(dt: number): void {
    if (!this.stage) return;
    if (this.stage.isMercenaries) {
      this.mercSpawnTimer -= dt;
      if (this.mercSpawnTimer <= 0 && this.enemies.length < 14) {
        this.mercSpawnTimer = Math.max(2.4, 5.0 - this.stageElapsed * 0.02);
        const type: EnemyType =
          this.kills > 0 && this.kills % 12 === 0 ? 'chainsaw' : Math.random() < 0.4 ? 'zealot' : 'ganado';
        this.spawnEnemy(type, -1);
      }
      return;
    }

    // Zone-based forward progression triggers as Leon pushes north along the 140m road!
    const zoneTriggered = (idx: number): boolean => {
      if (idx === 0) return this.stageElapsed >= 0.5; // Zone 1: Forest Trail
      if (idx === 1) return this.playerZ <= 15.0; // Zone 2: Crossing Ravine Bridge into Village Street
      if (idx === 2) return this.gate1Open || this.playerZ <= -20.5; // Zone 3: Entering Main Plaza
      return this.gate2Open || this.playerZ <= -59.5; // Zone 4: Summit Climax / Boss!
    };

    while (this.waveIndex < this.stage.waves.length && zoneTriggered(this.waveIndex)) {
      const zIdx = this.waveIndex;
      const wave = this.stage.waves[zIdx];
      for (const group of wave.enemies) {
        for (let i = 0; i < group.count; i++) {
          this.spawnEnemy(group.type, zIdx);
        }
      }
      if (wave.enemies.some((g) => g.type === 'chainsaw' || g.type === 'garrador')) {
        this.sound.playChainsaw();
        this.showBanner(`⚠️ 强敌现身：${this.stage.bossName ?? 'BOSS'}！`, 3.2);
      }
      this.waveIndex += 1;
    }
  }

  private spawnEnemy(type: EnemyType, zoneIdx = -1): void {
    const zoneSpawns: Record<number, Array<[number, number]>> = {
      0: [
        [-3.5, 25.5],
        [-7.5, 20.5],
        [2.2, 19.5]
      ],
      1: [
        [-1.2, -1.5],
        [-5.8, -9.5],
        [2.5, -9.0],
        [-2.5, -16.8]
      ],
      2: [
        [-2.0, -29.0],
        [5.5, -31.5],
        [-2.5, -40.5],
        [2.5, -46.0],
        [12.6, -38.8]
      ],
      3: [
        [0.0, -70.0],
        [-4.8, -76.5],
        [4.8, -81.5],
        [0.0, -83.5]
      ]
    };

    let pool: Array<[number, number]>;
    if (zoneIdx >= 0 && zoneSpawns[zoneIdx]) {
      pool = zoneSpawns[zoneIdx];
    } else {
      // Mercenaries spawns ahead/around player's current region
      pool = [
        ...zoneSpawns[1],
        ...zoneSpawns[2],
        ...zoneSpawns[3]
      ];
    }

    const pick = pool[Math.floor(Math.random() * pool.length)];
    let x = pick[0];
    let z = pick[1];
    let y = this.getGroundHeight(x, z);

    // Guarantee enemy never spawns embedded in a crate, barrel, wall, or right on top of Leon!
    for (let attempt = 0; attempt < 12; attempt++) {
      const jitter = attempt === 11 ? 0 : 2.2;
      const cx = pick[0] + (Math.random() - 0.5) * jitter;
      const cz = pick[1] + (Math.random() - 0.5) * jitter;
      const cy = this.getGroundHeight(cx, cz);
      if (
        !this.isBlocked(cx, cz, 0.48, cy) &&
        !this.hitsProp(cx, cz, 0.55, cy) &&
        Math.hypot(cx - this.playerX, cz - this.playerZ) > 2.2
      ) {
        x = cx;
        z = cz;
        y = cy;
        break;
      }
    }

    const id = this.nextEntityId++;
    const parts = createEnemyRig(type, id, id * 7);
    parts.root.position.set(x, y, z);
    this.worldGroup.add(parts.root);

    const stats: Record<EnemyType, { hp: number; speed: number; dmg: number; range: number }> = {
      ganado: { hp: 72, speed: 2.25, dmg: 14, range: 1.65 },
      zealot: { hp: 105, speed: 2.65, dmg: 18, range: 1.75 },
      chainsaw: { hp: 420, speed: 2.55, dmg: 40, range: 1.95 },
      garrador: { hp: 620, speed: 3.05, dmg: 35, range: 2.15 }
    };

    const st = stats[type];
    this.enemies.push({
      id,
      type,
      hp: st.hp,
      maxHp: st.hp,
      speed: st.speed,
      damage: st.dmg,
      attackRange: st.range,
      x,
      y,
      z,
      yaw: 0,
      walkPhase: Math.random() * Math.PI * 2,
      staggerTimer: 0,
      staggerType: 'head',
      attackCooldown: 0.7,
      windupTimer: 0,
      windupDuration: type === 'chainsaw' ? 0.55 : 0.46,
      swingTimer: 0,
      knockbackVx: 0,
      knockbackVz: 0,
      hitFlash: 0,
      hitTwistDir: 1,
      parts
    });
  }

  /**
   * Smart multi-zone chokepoint waypoint router so enemies cleanly cross Cabins, Watchtower Ramp,
   * Ravine Bridge, Gate 1, Grand Stone Staircase, and Gate 2 without ever getting stuck behind walls!
   */
  private getEnemyNavTarget(e: EnemyEntity): [number, number] {
    const eInCab1 = e.x < -9.9 && e.z >= 24.3 && e.z <= 31.7;
    const pInCab1 = this.playerX < -9.9 && this.playerZ >= 24.3 && this.playerZ <= 31.7;
    const eInCab2 = e.x < -8.9 && e.z >= -12.7 && e.z <= -5.3;
    const pInCab2 = this.playerX < -8.9 && this.playerZ >= -12.7 && this.playerZ <= -5.3;
    const eOnTower = e.x >= 3.6 && e.z >= -44.7 && e.z <= -34.3 && (e.y > 2.05 || (e.z >= -40.8 && e.z <= -36.4));
    const pOnTower =
      this.playerX >= 3.6 &&
      this.playerZ >= -44.7 &&
      this.playerZ <= -34.3 &&
      (this.playerY > 2.05 || (this.playerZ >= -40.8 && this.playerZ <= -36.4));

    // 1. Exit local sub-areas onto main road/plaza first when player is outside
    if (eInCab1 && !pInCab1) {
      return Math.abs(e.z - 28.0) > 0.85 ? [-11.4, 28.0] : [-8.3, 28.0];
    }
    if (eInCab2 && !pInCab2) {
      return Math.abs(e.z - -9.0) > 0.85 ? [-10.4, -9.0] : [-7.3, -9.0];
    }
    if (eOnTower && !pOnTower) {
      if (e.x > 10.2 && Math.abs(e.z - -38.6) > 1.25) return [11.5, -38.6];
      return [2.4, -38.6];
    }

    // 2. Inter-zone Northbound (-Z) & Southbound (+Z) chokepoint traversal
    if (this.playerZ < e.z) {
      // Moving North (-Z)
      if (e.z > 5.6 && this.playerZ < 5.6) {
        return e.z > 16.2 && (e.x < 1.3 || e.x > 4.7) ? [3.0, 17.3] : [3.0, 4.6];
      }
      if (e.z > -22.7 && this.playerZ < -22.7) {
        if (!this.gate1Open) return [-2.0, -20.5];
        return e.z > -21.2 && Math.abs(e.x - -2.0) > 1.8 ? [-2.0, -20.4] : [-2.0, -23.6];
      }
      if (e.z > -57.3 && this.playerZ < -57.3) {
        return e.z > -49.8 && Math.abs(e.x) > 2.6 ? [0.0, -48.6] : [0.0, -58.2];
      }
      if (e.z > -61.7 && this.playerZ < -61.7) {
        if (!this.gate2Open) return [0.0, -59.6];
        return e.z > -60.2 && Math.abs(e.x) > 1.8 ? [0.0, -59.6] : [0.0, -62.6];
      }
    } else {
      // Moving South (+Z)
      if (e.z < -60.3 && this.playerZ > -60.3) {
        if (!this.gate2Open) return [0.0, -62.4];
        return e.z < -61.8 && Math.abs(e.x) > 1.8 ? [0.0, -62.4] : [0.0, -59.4];
      }
      if (e.z < -49.7 && this.playerZ > -49.7) {
        return e.z < -57.2 && Math.abs(e.x) > 2.6 ? [0.0, -58.2] : [0.0, -48.6];
      }
      if (e.z < -21.3 && this.playerZ > -21.3) {
        if (!this.gate1Open) return [-2.0, -23.4];
        return e.z < -22.8 && Math.abs(e.x - -2.0) > 1.8 ? [-2.0, -23.5] : [-2.0, -20.4];
      }
      if (e.z < 16.4 && this.playerZ > 16.4) {
        return e.z < 5.8 && (e.x < 1.3 || e.x > 4.7) ? [3.0, 4.6] : [3.0, 17.3];
      }
    }

    // 3. Enter player's local sub-area once inside the same zone
    if (!eInCab1 && pInCab1) {
      if (e.x < -9.5 && Math.abs(e.z - 28.0) > 0.85) {
        return [-8.3, e.z < 28.0 ? 23.6 : 32.4];
      }
      return Math.abs(e.z - 28.0) > 0.85 ? [-8.3, 28.0] : [-11.8, 28.0];
    }
    if (!eInCab2 && pInCab2) {
      if (e.x < -8.5 && Math.abs(e.z - -9.0) > 0.85) {
        return [-7.3, e.z < -9.0 ? -13.4 : -4.6];
      }
      return Math.abs(e.z - -9.0) > 0.85 ? [-7.3, -9.0] : [-10.8, -9.0];
    }
    if (!eOnTower && pOnTower) {
      if (e.x > 3.8 && Math.abs(e.z - -38.6) > 1.35) {
        return [2.3, e.z < -38.6 ? -41.8 : -35.4];
      }
      return Math.abs(e.z - -38.6) > 1.35 ? [2.3, -38.6] : [11.8, -38.6];
    }

    return [this.playerX, this.playerZ];
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.swingTimer > 0) e.swingTimer -= dt;

      if (Math.hypot(e.knockbackVx, e.knockbackVz) > 0.1) {
        const nx = e.x + e.knockbackVx * dt;
        const nz = e.z + e.knockbackVz * dt;
        const egY = this.getGroundHeight(e.x, e.z);
        if (!this.isBlocked(nx, nz, 0.45, egY) && !this.hitsProp(nx, nz, 0.45, egY)) {
          e.x = nx;
          e.z = nz;
        }
        e.knockbackVx *= Math.pow(0.05, dt);
        e.knockbackVz *= Math.pow(0.05, dt);
      }

      e.y = THREE.MathUtils.lerp(e.y, this.getGroundHeight(e.x, e.z), Math.min(1, dt * 12));

      const playerDx = this.playerX - e.x;
      const playerDz = this.playerZ - e.z;
      const dist = Math.hypot(playerDx, playerDz) || 1;
      const [navX, navZ] = this.getEnemyNavTarget(e);
      const navDx = navX - e.x;
      const navDz = navZ - e.z;
      const navDist = Math.hypot(navDx, navDz) || 1;

      const isAggroSprint = dist < 7.5 && e.type !== 'chainsaw';
      let isMoving = false;

      if (e.staggerTimer > 0) {
        e.staggerTimer -= dt;
      } else {
        // Smooth yaw turn toward navigation direction (or player when in close combat)
        const lookDx = dist < 3.5 ? playerDx : navDx;
        const lookDz = dist < 3.5 ? playerDz : navDz;
        const targetYaw = Math.atan2(lookDx, lookDz);
        let diff = targetYaw - e.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        e.yaw += diff * Math.min(1, dt * 10);
        e.parts.root.rotation.y = e.yaw;

        if (e.windupTimer > 0) {
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            e.swingTimer = 0.32;
            const lx = e.x + (playerDx / dist) * 0.28;
            const lz = e.z + (playerDz / dist) * 0.28;
            const egY = this.getGroundHeight(e.x, e.z);
            if (!this.isBlocked(lx, lz, 0.42, egY) && !this.hitsProp(lx, lz, 0.42, egY)) {
              e.x = lx;
              e.z = lz;
            }
            if (dist < e.attackRange + 0.6 && Math.abs(e.y - this.playerY) < 1.3 && this.invulnTimer <= 0) {
              this.damagePlayer(e.damage);
            }
            e.attackCooldown = 1.25;
          }
        } else if (e.swingTimer <= 0 && dist <= e.attackRange && Math.abs(e.y - this.playerY) < 1.3 && e.attackCooldown <= 0) {
          e.windupTimer = e.windupDuration;
          if (e.type === 'chainsaw') this.sound.playChainsaw();
          else if (Math.random() < 0.45) this.sound.playEnemyGroan();
        } else if (e.swingTimer <= 0 && dist > e.attackRange * 0.85) {
          isMoving = true;
          const activeSpeed = e.speed * (isAggroSprint ? 1.28 : 1.0);
          const step = activeSpeed * dt;
          const ux = navDx / navDist;
          const uz = navDz / navDist;
          const prevX = e.x;
          const prevZ = e.z;
          const egY = this.getGroundHeight(e.x, e.z);
          const nx = e.x + ux * step;
          if (!this.isBlocked(nx, e.z, 0.42, egY) && !this.hitsProp(nx, e.z, 0.42, egY)) e.x = nx;
          const egY2 = this.getGroundHeight(e.x, e.z);
          const nz = e.z + uz * step;
          if (!this.isBlocked(e.x, nz, 0.42, egY2) && !this.hitsProp(e.x, nz, 0.42, egY2)) e.z = nz;

          // Tangential obstacle steering if blocked head-on by a barrel, crate, or pillar
          if (Math.hypot(e.x - prevX, e.z - prevZ) < step * 0.25) {
            const sideSign = e.id % 2 === 0 ? 1 : -1;
            for (const sgn of [sideSign, -sideSign]) {
              const sx = prevX + -uz * sgn * step;
              const sz = prevZ + ux * sgn * step;
              if (!this.isBlocked(sx, sz, 0.42, egY) && !this.hitsProp(sx, sz, 0.42, egY)) {
                e.x = sx;
                e.z = sz;
                break;
              }
            }
          }
          e.walkPhase += dt * (activeSpeed * 3.1);
        }
      }

      animateEnemy(e.parts, {
        id: e.id,
        type: e.type,
        time: this.stageElapsed,
        dt,
        walkPhase: e.walkPhase,
        isMoving,
        isAggroSprint,
        staggerTimer: e.staggerTimer,
        staggerType: e.staggerType,
        windupTimer: e.windupTimer,
        windupDuration: e.windupDuration,
        swingTimer: e.swingTimer,
        hitFlash: e.hitFlash,
        hitTwistDir: e.hitTwistDir
      });

      e.parts.root.position.set(e.x, e.y, e.z);
    }
  }

  private damagePlayer(amount: number): void {
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlashTimer = 0.25;
    this.cameraShake = 0.6;
    this.invulnTimer = 0.55;
    this.sound.playPlayerHurt();
    if (this.hp <= 0) {
      this.finishStage(false);
    }
  }

  private findSafeDropSpot(
    x: number,
    z: number,
    refY: number,
    fallbackX?: number,
    fallbackZ?: number
  ): { x: number; z: number; y: number } {
    const isOk = (px: number, pz: number): boolean => {
      const py = this.getGroundHeight(px, pz);
      return Math.abs(py - refY) < 0.45 && !this.isBlocked(px, pz, 0.28, refY);
    };
    if (isOk(x, z)) return { x, z, y: this.getGroundHeight(x, z) };

    const cx = fallbackX ?? x;
    const cz = fallbackZ ?? z;
    if (isOk(cx, cz)) return { x: cx, z: cz, y: this.getGroundHeight(cx, cz) };

    for (const r of [0.45, 0.85, 1.35]) {
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const tx = cx + Math.cos(ang) * r;
        const tz = cz + Math.sin(ang) * r;
        if (isOk(tx, tz)) return { x: tx, z: tz, y: this.getGroundHeight(tx, tz) };
      }
    }
    return { x: cx, z: cz, y: refY };
  }

  private spawnPickup(
    type: PickupType,
    amount: number,
    x: number,
    z: number,
    groundY: number,
    label: string,
    initialVy = 3.6,
    fallbackX?: number,
    fallbackZ?: number
  ): void {
    const safe = this.findSafeDropSpot(x, z, groundY, fallbackX, fallbackZ);
    const mesh = createPickupMesh(type);
    mesh.position.set(safe.x, safe.y + 0.35, safe.z);
    this.worldGroup.add(mesh);
    this.pickups.push({
      id: this.nextEntityId++,
      type,
      label,
      amount,
      x: safe.x,
      y: safe.y + 0.35,
      z: safe.z,
      vy: initialVy,
      mesh
    });
  }

  public dropCaseItemToGround(item: CaseItem): void {
    let pType: PickupType | null = null;
    let label = '';
    if (item.kind === 'herb_green') {
      pType = 'herb';
      label = '🌿 绿草药';
    } else if (item.kind === 'herb_red') {
      pType = 'red_herb';
      label = '🌺 红草药';
    } else if (item.kind.startsWith('ammo_')) {
      pType = item.kind as PickupType;
      label = `🔫 弹药 x${item.quantity}`;
    }
    if (pType && this.running) {
      this.spawnPickup(
        pType,
        item.quantity,
        this.playerX + 0.45,
        this.playerZ + 0.35,
        this.playerY,
        label,
        1.8,
        this.playerX,
        this.playerZ
      );
      this.pushFeed(`📦 空间不足，已放到地面：${label}`);
    }
  }

  private findNearestPickup(maxDist: number): PickupEntity | null {
    let best: PickupEntity | null = null;
    let bestD = maxDist;
    for (const p of this.pickups) {
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < bestD && Math.abs(p.y - this.playerY) < 1.5) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private updatePickups(dt: number): void {
    // Ground items rest & rotate gently; NO auto-pickup — player presses [E] to pick up!
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.mesh.rotation.y += dt * 1.6;
      const floorY = this.getGroundHeight(p.x, p.z);
      if (p.y > floorY || p.vy > 0) {
        p.vy -= 11 * dt;
        p.y = Math.max(floorY, p.y + p.vy * dt);
        if (p.y <= floorY) p.vy = 0;
        p.mesh.position.y = p.y;
      }
    }
  }

  private removePickupEntity(p: PickupEntity): void {
    const idx = this.pickups.indexOf(p);
    if (idx !== -1) {
      this.worldGroup.remove(p.mesh);
      this.pickups.splice(idx, 1);
    }
  }

  private pickupGroundItem(p: PickupEntity): void {
    this.pickupTimer = 0.28;

    if (p.type === 'pesetas' || p.type === 'treasure') {
      this.sound.playPickup(false);
      this.save.pesetas += p.amount;
      this.pesetasEarned += p.amount;
      this.pushFeed(`✨ 拾取 ${p.label}`);
      this.removePickupEntity(p);
      return;
    }

    if (p.type === 'time_bonus') {
      this.sound.playPickup(false);
      this.timeLeft += p.amount;
      this.showBanner(`⏱ +${p.amount}秒 时间奖励！`, 1.4);
      this.removePickupEntity(p);
      return;
    }

    const caseKind = pickupTypeToCaseKind(p.type);
    if (!caseKind) {
      this.sound.playPickup(false);
      this.removePickupEntity(p);
      return;
    }

    const { added, leftoverItem } = tryAddItemToCase(this.save, caseKind, p.amount);
    if (!leftoverItem) {
      this.sound.playPickup(p.type.startsWith('ammo_'));
      this.pushFeed(`💼 放入手提箱：${p.label}`);
      this.removePickupEntity(p);
    } else {
      // Partial fit or full case -> open Attache Case with leftoverItem in Pending Tray!
      if (added > 0) {
        p.amount = leftoverItem.quantity;
        p.label = `🔫 弹药 x${p.amount}`;
      }
      this.sound.playPuzzleError();
      this.pushFeed('⚠️ 手提箱空间不足！请旋转或整理物品腾出格子');
      this.setPaused(true);
      this.onOpenInventory(leftoverItem, () => {
        this.removePickupEntity(p);
        this.sound.playPickup(p.type.startsWith('ammo_'));
        this.pushFeed(`💼 整理并放入：${p.label}`);
      });
    }
  }

  private spawnParticles(pos: THREE.Vector3, color: number, count: number): void {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      this.worldGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 5.5,
        vy: 1.8 + Math.random() * 4.2,
        vz: (Math.random() - 0.5) * 5.5,
        life: 0.48 + Math.random() * 0.25
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.worldGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 12 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += 9 * dt;
      pt.mesh.rotation.z += 7 * dt;
    }
  }

  private finishStage(cleared: boolean): void {
    if (!this.stage) return;
    const stage = this.stage;
    this.stop();

    const bonus = cleared ? (stage.isMercenaries ? Math.round(this.score * 0.15) : 1000 + stage.id * 450) : 0;
    this.save.pesetas += bonus;
    this.pesetasEarned += bonus;

    if (cleared && !stage.isMercenaries && this.save.unlockedStage <= stage.id && stage.id < 4) {
      this.save.unlockedStage = stage.id + 1;
    }
    if (stage.isMercenaries && this.score > this.save.mercenariesBestScore) {
      this.save.mercenariesBestScore = this.score;
    }

    const rank: 'S' | 'A' | 'B' | 'C' = !cleared
      ? 'C'
      : stage.isMercenaries
        ? this.score >= 25000 ? 'S' : this.score >= 12000 ? 'A' : 'B'
        : this.hp >= 75 && this.stageElapsed < 115
          ? 'S'
          : this.hp >= 45
            ? 'A'
            : 'B';

    if (cleared) {
      this.save.bestRanks[stage.key] = rank;
    }

    this.onStageEnd({
      cleared,
      stage,
      kills: this.kills,
      headshots: this.headshots,
      timeElapsed: this.stageElapsed,
      score: this.score,
      pesetasEarned: this.pesetasEarned,
      rank
    });
  }

  private emitHud(canKick: boolean, interactPrompt: string | null, nearbyDropLabel: string | null): void {
    if (!this.stage) return;
    const wId = this.save.equippedWeapon;
    const wState = this.save.weapons[wId];
    const boss = this.enemies.find((e) => e.type === 'chainsaw' || e.type === 'garrador');

    const zoneName =
      this.playerZ > 16 ? '林间山径' :
      this.playerZ >= 6 ? '峡谷木桥' :
      this.playerZ > -22 ? '迷雾村道' :
      this.playerZ > -50 ? '中央广场' :
      this.playerZ >= -61 ? '圣殿石阶' :
      '山顶圣殿';

    const progressPercent = Math.round(
      THREE.MathUtils.clamp((42 - this.playerZ) / (42 - -88), 0, 1) * 100
    );

    const allWavesSpawned = this.waveIndex >= this.stage.waves.length;
    let objectiveText: string;
    if (this.stage.isMercenaries) {
      objectiveText = '穿梭四大区域连续击杀敌人，拾取沙漏延长时间';
    } else if (this.playerZ > 15) {
      objectiveText = '沿山径向北推进，穿过前方峡谷木桥（西侧小屋可存档）';
    } else if (!this.gate1Open) {
      objectiveText = this.loreRead
        ? '射击或挥刀击碎北侧铁栅门上的黄色铜锁，进入中央广场'
        : '搜查村道西侧木屋获取日志线索，并击碎北侧铁门挂锁';
    } else if (!this.puzzleSolved) {
      objectiveText = this.loreRead
        ? `穿过广场登上北侧石阶，解开【${this.stage.puzzle?.title}】`
        : '返回村道西侧木屋查阅密码线索，再开启广场尽头的圣殿石门';
    } else if (!allWavesSpawned || this.enemies.length > 0) {
      objectiveText = `击败山顶圣殿守卫（剩余 ${this.enemies.length} 名敌人）`;
    } else {
      objectiveText = '道路已肃清！向北穿过发光的翠绿撤离石拱门';
    }

    // Helpful hint if standing right in front of locked Gate 1 or unactivated Exit Arch
    let activePrompt = interactPrompt;
    if (!activePrompt && !this.gate1Open && Math.abs(this.playerZ - -22) < 3.4) {
      activePrompt = '🔒 铁栅门已上锁：开枪或挥刀击碎门上的黄色铜锁！';
    } else if (!activePrompt && !this.stage.isMercenaries && this.playerZ <= -85.2 && this.enemies.length > 0) {
      activePrompt = `⚠️ 撤离门尚未激活：请先肃清剩余 ${this.enemies.length} 名敌人！`;
    }

    // Understated close-range-only drop tags (< 5.2m) so drops never clutter the screen!
    const visibleDrops: ProjectedDropTag[] = [];
    const proj = new THREE.Vector3();
    for (const p of this.pickups) {
      const dist = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (dist > 5.2) continue;
      proj.set(p.x, p.y + 0.95, p.z);
      proj.project(this.camera);
      if (proj.z >= 1 || proj.z < -1) continue;
      const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
      if (sx < 20 || sx > window.innerWidth - 20 || sy < 20 || sy > window.innerHeight - 20) continue;
      visibleDrops.push({ label: p.label, x: Math.round(sx), y: Math.round(sy), color: '#e6dec8' });
    }

    this.onHudUpdate({
      hp: Math.ceil(this.hp),
      maxHp: this.save.maxHealth,
      herbs: this.save.herbs,
      pesetas: this.save.pesetas,
      weaponId: wId,
      mag: wState.mag,
      reserve: wState.reserve,
      reloading: this.reloadTimer > 0,
      kills: this.kills,
      targetKills: this.stage.targetKills,
      stageTitle: this.stage.cnTitle,
      zoneName,
      progressPercent,
      objectiveText,
      isMercenaries: Boolean(this.stage.isMercenaries),
      timeLeft: this.timeLeft,
      score: this.score,
      combo: this.combo,
      canKick,
      interactPrompt: activePrompt,
      nearbyDropLabel,
      visibleDrops,
      bossName: boss ? (boss.type === 'chainsaw' ? 'DR. SALVADOR (电锯男)' : 'GARRADOR (铁爪瞎子)') : null,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      bannerText: this.bannerText,
      feedMessages: this.feedMessages.map((m) => m.text),
      hitFlash: this.hurtFlashTimer > 0,
      elevationY: this.playerY
    });
  }
}
