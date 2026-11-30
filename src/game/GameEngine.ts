import * as THREE from 'three';
import {
  EnemyMeshParts,
  PlayerMeshParts,
  TEXTURES,
  createBarrelMesh,
  createBloodPoolMesh,
  createCrateMesh,
  createDeadTreeMesh,
  createEnemyMesh,
  createEnterableCabinMesh,
  createLeonMesh,
  createLoreNoteMesh,
  createPickupMesh,
  createPuzzlePedestalMesh,
  createTypewriterMesh,
  updateWeaponVisual
} from '../assets/ProceduralMeshes';
import { SoundEngine } from '../audio/SoundEngine';
import { InputManager } from '../core/InputManager';
import {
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
  kind: 'crate' | 'barrel';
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
  parts: EnemyMeshParts;
}

interface CorpseEntity {
  parts: EnemyMeshParts;
  bloodPool: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  fallDir: number; // -1 backwards, +1 forwards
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
  private leon: PlayerMeshParts;
  private playerLight: THREE.PointLight;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private yaw = Math.PI;
  private pitch = 0.06;
  private hp = 100;
  private aimBlend = 0; // 0 = explore, 1 = full two-handed aim
  private recoilKick = 0;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private meleeTimer = 0;
  private kickTimer = 0;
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
  private props: BreakableProp[] = [];
  private enemies: EnemyEntity[] = [];
  private corpses: CorpseEntity[] = [];
  private pickups: PickupEntity[] = [];
  private interactables: Interactable[] = [];
  private particles: Particle[] = [];
  private dustPoints: THREE.Points | null = null;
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
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onStageEnd: (result: StageResult) => void;
  private onPauseRequest: () => void;
  private onOpenTypewriter: () => void;
  private onOpenLore: (stage: StageConfig) => void;
  private onOpenPuzzle: (stage: StageConfig) => void;
  private onOpenCodec: (stage: StageConfig) => void;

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

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 160);

    this.leon = createLeonMesh();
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
    updateWeaponVisual(this.leon.weaponMesh, this.leon.muzzleTip, this.save.equippedWeapon);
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
    this.pushFeed(`🔓 机关已解开！获得 +${reward} PTAS`);
    this.showBanner('机关已解开！消灭残余敌人完成本章', 3.0);
  }

  public startStage(stage: StageConfig): void {
    this.stage = stage;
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
    updateWeaponVisual(this.leon.weaponMesh, this.leon.muzzleTip, this.save.equippedWeapon);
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
    this.props = [];
    this.enemies = [];
    this.corpses = [];
    this.pickups = [];
    this.interactables = [];
    this.particles = [];
    this.dustPoints = null;
  }

  public getGroundHeight(x: number, z: number): number {
    if (x >= 10 && x <= 17 && z >= -5 && z <= 5) return 2.5;
    if (x >= 4.5 && x < 10 && z >= -2.3 && z <= 2.3) {
      return THREE.MathUtils.clamp((x - 4.5) / 5.5, 0, 1) * 2.5;
    }
    if (x >= -6.5 && x <= 6.5 && z >= -24 && z <= -14) return 1.6;
    if (x >= -3.2 && x <= 3.2 && z > -14 && z <= -10) {
      return THREE.MathUtils.clamp((-10 - z) / 4.0, 0, 1) * 1.6;
    }
    if (x >= -17.6 && x <= -10.4 && z >= 0.8 && z <= 7.2) return 0.16;
    if (x >= -16.6 && x <= -9.4 && z >= -15.2 && z <= -8.8) return 0.16;
    return 0;
  }

  private isOnWoodSurface(x: number, z: number): boolean {
    if (x >= 4.5 && x <= 17 && z >= -5 && z <= 5) return true;
    if (x >= -17.6 && x <= -10.4 && z >= 0.8 && z <= 7.2) return true;
    if (x >= -16.6 && x <= -9.4 && z >= -15.2 && z <= -8.8) return true;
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
    // Brighter, readable RE4 overcast twilight palette
    const skyCol = new THREE.Color(stage.skyColor).lerp(new THREE.Color(0x525866), 0.45);
    const fogCol = new THREE.Color(stage.fogColor).lerp(new THREE.Color(0x63605a), 0.42);
    this.scene.background = skyCol;
    this.scene.fog = new THREE.FogExp2(fogCol.getHex(), 0.013);

    const hemi = new THREE.HemisphereLight(0xdce6f5, 0x70604c, Math.max(1.2, stage.ambientIntensity + 0.6));
    this.worldGroup.add(hemi);

    const dir = new THREE.DirectionalLight(stage.id === 3 ? 0xcce0ff : 0xfff0dc, 1.55);
    dir.position.set(20, 34, 18);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 95;
    const d = 38;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    this.worldGroup.add(dir);

    // Base Ground (no double-darkening tint!)
    const groundTex = stage.id === 4 ? TEXTURES.stone.clone() : TEXTURES.dirt.clone();
    groundTex.needsUpdate = true;
    groundTex.repeat.set(24, 24);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(stage.arenaRadius * 2.5, stage.arenaRadius * 2.5),
      new THREE.MeshStandardMaterial({ map: groundTex, color: 0xe8dfd2, roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // 1. EAST ELEVATED WATCHTOWER + RAMP
    const plankMat = new THREE.MeshStandardMaterial({ map: TEXTURES.planks, roughness: 0.85 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7.0, 2.5, 10.0), plankMat);
    deck.position.set(13.5, 1.25, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    this.worldGroup.add(deck);

    const rampLen = Math.hypot(5.5, 2.5);
    const rampAngle = Math.atan2(2.5, 5.5);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.22, 4.4), plankMat);
    ramp.position.set(7.25, 1.18, 0);
    ramp.rotation.z = rampAngle;
    ramp.receiveShadow = true;
    ramp.castShadow = true;
    this.worldGroup.add(ramp);

    const railMat = new THREE.MeshStandardMaterial({ map: TEXTURES.wood, roughness: 0.88 });
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 10), railMat);
    backRail.position.set(16.9, 2.95, 0);
    this.worldGroup.add(backRail);
    const towerLight = new THREE.PointLight(0xffb055, 2.0, 18);
    towerLight.position.set(13.5, 4.2, 0);
    this.worldGroup.add(towerLight);

    // 2. NORTH STONE TERRACE + STAIRS
    const stoneMat = new THREE.MeshStandardMaterial({ map: TEXTURES.stone, roughness: 0.9 });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(13.0, 1.6, 10.0), stoneMat);
    terrace.position.set(0, 0.8, -19.0);
    terrace.castShadow = true;
    terrace.receiveShadow = true;
    this.worldGroup.add(terrace);

    const stairLen = Math.hypot(4.0, 1.6);
    const stairAngle = Math.atan2(1.6, 4.0);
    const stairs = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.25, stairLen), stoneMat);
    stairs.position.set(0, 0.72, -12.0);
    stairs.rotation.x = stairAngle;
    stairs.receiveShadow = true;
    this.worldGroup.add(stairs);

    // 3. ENTERABLE SAFE CABIN
    this.addEnterableCabin(-14, 4, 7.2, 6.4);

    const typewriter = createTypewriterMesh();
    typewriter.position.set(-15.8, 0.16, 2.2);
    this.worldGroup.add(typewriter);
    this.interactables.push({
      id: 'typewriter_save',
      kind: 'typewriter',
      label: '[E] 打字机存档 (SAVE)',
      x: -15.8,
      y: 0.16,
      z: 2.2,
      radius: 2.3,
      mesh: typewriter
    });

    if (stage.loreNote) {
      const loreMesh = createLoreNoteMesh();
      loreMesh.position.set(-12.0, 0.16, 2.2);
      this.worldGroup.add(loreMesh);
      this.interactables.push({
        id: 'lore_note',
        kind: 'lore',
        label: `[E] 阅读 ${stage.loreNote.title}`,
        x: -12.0,
        y: 0.16,
        z: 2.2,
        radius: 2.2,
        mesh: loreMesh
      });
    }

    // 4. ENTERABLE SUPPLY SHED
    this.addEnterableCabin(-13, -12, 7.2, 6.4);
    this.spawnPickup('treasure', 800, -13, -13.2, 0.16, '精致红宝石 (800 PTAS)');

    // 5. PUZZLE PEDESTAL
    if (stage.puzzle) {
      const pedestal = createPuzzlePedestalMesh();
      pedestal.position.set(0, 1.6, -19.5);
      this.worldGroup.add(pedestal);
      this.interactables.push({
        id: 'stage_puzzle',
        kind: 'puzzle',
        label: `[E] 调查机关：${stage.puzzle.title}`,
        x: 0,
        y: 1.6,
        z: -19.5,
        radius: 2.8,
        mesh: pedestal
      });
    }

    // Perimeter boundary walls
    const wallCount = 26;
    for (let i = 0; i < wallCount; i++) {
      const angle = (i / wallCount) * Math.PI * 2;
      const r = stage.arenaRadius;
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(9.2, 3.8, 1.4),
        new THREE.MeshStandardMaterial({ map: stage.id === 4 ? TEXTURES.stone : TEXTURES.wood, roughness: 0.92 })
      );
      wall.position.set(Math.cos(angle) * r, 1.9, Math.sin(angle) * r);
      wall.rotation.y = -angle + Math.PI / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.worldGroup.add(wall);
    }

    // Gnarled Dead Trees + Flickering Torches
    const rand = this.seededRandom(stage.propSeed);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.15;
      const r = 24 + rand() * 6;
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      if (this.isBlocked(tx, tz, 1.5, 0)) continue;
      const tree = createDeadTreeMesh();
      tree.position.set(tx, 0, tz);
      tree.rotation.y = rand() * Math.PI * 2;
      this.worldGroup.add(tree);
      this.obstacles.push({ x: tx, z: tz, radius: 0.5 });
    }

    for (const [tx, tz] of [
      [-6, 8],
      [4, 10],
      [-5, -8],
      [6, -11]
    ]) {
      const ty = this.getGroundHeight(tx, tz);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.12, 2.3, 6),
        new THREE.MeshStandardMaterial({ color: 0x4d331d })
      );
      post.position.set(tx, ty + 1.15, tz);
      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshBasicMaterial({ color: 0xff9436 })
      );
      flame.position.set(tx, ty + 2.4, tz);
      const light = new THREE.PointLight(0xff9940, 2.2, 20);
      light.position.set(tx, ty + 2.6, tz);
      this.worldGroup.add(post, flame, light);
    }

    // Breakable Crates & Explosive Barrels
    const fixedProps: Array<{ kind: 'crate' | 'barrel'; x: number; z: number }> = [
      { kind: 'crate', x: -15.8, z: 5.5 },
      { kind: 'crate', x: -11.5, z: -13.5 },
      { kind: 'crate', x: 14.5, z: -2.8 },
      { kind: 'barrel', x: 2.5, z: 2.0 },
      { kind: 'barrel', x: -3.5, z: -5.5 },
      { kind: 'barrel', x: 11.5, z: 3.2 },
      { kind: 'crate', x: 4.5, z: -18.5 },
      { kind: 'crate', x: -4.5, z: 12.5 },
      { kind: 'crate', x: 8.5, z: 12.0 }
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

    this.spawnPickup('ammo_shotgun', 6, 15.2, 2.5, 2.5, '霰弹枪弹药 x6');

    if (stage.isMercenaries) {
      this.spawnPickup('time_bonus', 30, 14.5, 0, 2.5, '时间沙漏 (+30s)');
      this.spawnPickup('time_bonus', 30, 0, -20.5, 1.6, '时间沙漏 (+30s)');
      this.spawnPickup('time_bonus', 30, -14, 4, 0.16, '时间沙漏 (+30s)');
      this.spawnPickup('time_bonus', 30, 0, 8, 0, '时间沙漏 (+30s)');
    }

    // Floating Atmospheric Ash Motes
    const moteCount = 160;
    const positions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 60;
      positions[i * 3 + 1] = 0.5 + Math.random() * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xe6dcc8,
      size: 0.12,
      transparent: true,
      opacity: 0.42
    });
    this.dustPoints = new THREE.Points(moteGeo, moteMat);
    this.worldGroup.add(this.dustPoints);
  }

  private addEnterableCabin(cx: number, cz: number, w: number, d: number): void {
    const cabin = createEnterableCabinMesh(w, d, 3.6);
    cabin.position.set(cx, 0, cz);
    this.worldGroup.add(cabin);

    const hw = w / 2;
    const hd = d / 2;
    const t = 0.35;
    this.boxColliders.push({ minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz - hd + t });
    this.boxColliders.push({ minX: cx - hw, maxX: cx - hw + t, minZ: cz - hd, maxZ: cz + hd });
    this.boxColliders.push({ minX: cx + hw - t, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd });
    this.boxColliders.push({ minX: cx - hw, maxX: cx - 1.1, minZ: cz + hd - t, maxZ: cz + hd });
    this.boxColliders.push({ minX: cx + 1.1, maxX: cx + hw, minZ: cz + hd - t, maxZ: cz + hd });
  }

  private isBlocked(x: number, z: number, radius: number, currentY: number): boolean {
    if (!this.stage) return false;
    if (Math.hypot(x, z) > this.stage.arenaRadius - 1.4) return true;
    for (const o of this.obstacles) {
      if (Math.hypot(x - o.x, z - o.z) < o.radius + radius) return true;
    }
    for (const b of this.boxColliders) {
      if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
        return true;
      }
    }
    const nextY = this.getGroundHeight(x, z);
    if (nextY - currentY > 0.75) return true;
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
    if (this.meleeTimer > 0) this.meleeTimer -= dt;
    if (this.kickTimer > 0) this.kickTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer -= dt;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 6.5);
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
        const take = Math.min(needed, wState.reserve);
        wState.mag += take;
        wState.reserve -= take;
      }
    } else if (inp.reloadJustPressed && wState.mag < getWeaponCapacity(wId, wState) && wState.reserve > 0) {
      this.startReload();
    }

    const staggeredNear = this.findNearestStaggeredEnemy(3.1);
    const nearInteract = this.findNearestInteractable();

    if (inp.actionJustPressed) {
      if (staggeredNear && this.kickTimer <= 0) {
        this.performKick(staggeredNear);
      } else if (nearInteract) {
        this.triggerInteractable(nearInteract);
        return;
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

    // Animate Leon (Walk + Two-Handed RE4 Pistol Aiming Stance + Recoil + Reload + Knife + Kick)
    this.leon.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.leon.root.rotation.y = this.yaw;

    const legSwing = isMoving ? Math.sin(this.walkCycle) * (aiming ? 0.25 : 0.5) : 0;
    this.leon.leftLeg.rotation.x = legSwing;
    this.leon.rightLeg.rotation.x = -legSwing;

    if (this.kickTimer > 0) {
      this.leon.body.position.y = 0.06;
      this.leon.body.rotation.y = (0.38 - this.kickTimer) * 16;
      this.leon.rightLeg.rotation.x = -1.25;
      this.leon.rightArm.rotation.set(0.6, 0, 0);
      this.leon.leftArm.rotation.set(0.6, 0, 0);
    } else {
      // Classic RE4 slight tactical body turn & athletic dip when aiming
      this.leon.body.position.y = -0.04 * this.aimBlend + (isMoving ? Math.abs(Math.sin(this.walkCycle)) * 0.04 : 0);
      this.leon.body.rotation.y = -0.2 * this.aimBlend;

      if (this.meleeTimer > 0) {
        // Horizontal knife slash swing
        const t = 1 - this.meleeTimer / 0.3;
        this.leon.rightArm.rotation.set(0.15, -0.9 + Math.sin(t * Math.PI) * 1.9, 0);
        this.leon.leftArm.rotation.set(0.95, 0, 0);
      } else if (this.reloadTimer > 0) {
        // Reload pose: both hands dip toward chest/magazine
        const bob = Math.sin(this.stageElapsed * 14) * 0.08;
        this.leon.rightArm.rotation.set(0.48 + bob, 0.35, 0);
        this.leon.leftArm.rotation.set(0.52 - bob, -0.52, 0);
      } else {
        // Smooth blend between relaxed walk and two-handed RE4 tactical aim!
        // Note: at rotation.x = 0, Leon's arms point STRAIGHT FORWARD (+Z).
        // Positive rotation.x lowers the arms downward toward his sides.
        const aimPitchX = -this.pitch - this.recoilKick * 0.32;
        const relaxedRightX = 1.05 - legSwing * 0.35;
        const relaxedLeftX = 1.15 + legSwing * 0.55;

        this.leon.rightArm.rotation.x = THREE.MathUtils.lerp(relaxedRightX, aimPitchX, this.aimBlend);
        this.leon.rightArm.rotation.y = THREE.MathUtils.lerp(0.05, 0.16, this.aimBlend);
        this.leon.rightArm.rotation.z = 0;

        // Left arm swings inward across torso to support the pistol/rifle with both hands!
        this.leon.leftArm.rotation.x = THREE.MathUtils.lerp(relaxedLeftX, aimPitchX + 0.04, this.aimBlend);
        this.leon.leftArm.rotation.y = THREE.MathUtils.lerp(0, -0.58, this.aimBlend);
        this.leon.leftArm.rotation.z = 0;
      }
    }

    // Update world matrices BEFORE laser raycast so muzzleTip world position is 100% exact!
    this.leon.root.updateMatrixWorld(true);

    this.updateCamera(dt, aiming, wId);
    this.updateLaserAndCombat(aiming, inp.firing, inp.fireJustPressed, inp.meleeJustPressed, wId, wCfg);
    this.updateSpawning(dt);
    this.updateEnemies(dt);
    this.updateCorpses(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);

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
      if (allWavesSpawned && this.enemies.length === 0 && this.puzzleSolved) {
        this.finishStage(true);
        return;
      }
    }

    const nearbyDrop = this.findNearestPickupLabel(4.2);
    this.emitHud(staggeredNear !== null, nearInteract ? nearInteract.label : null, nearbyDrop);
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
    const nx = this.playerX + dx;
    if (!this.isBlocked(nx, this.playerZ, r, this.playerY) && !this.hitsProp(nx, this.playerZ, r)) {
      this.playerX = nx;
    }
    const nz = this.playerZ + dz;
    if (!this.isBlocked(this.playerX, nz, r, this.playerY) && !this.hitsProp(this.playerX, nz, r)) {
      this.playerZ = nz;
    }
  }

  private hitsProp(x: number, z: number, r: number): boolean {
    for (const p of this.props) {
      if (Math.abs(p.y - this.playerY) < 1.2 && Math.hypot(x - p.x, z - p.z) < p.radius + r) return true;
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

    const camX = this.playerX - forwardX * this.camDist + rightX * this.camShoulder + shakeX;
    const camY = this.playerY + 1.64 - forwardY * this.camDist + shakeY;
    const camZ = this.playerZ - forwardZ * this.camDist + rightZ * this.camShoulder;

    this.camera.position.set(camX, Math.max(this.playerY + 0.5, camY), camZ);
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
      const targets: THREE.Object3D[] = [];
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
    this.recoilKick = wId === 'shotgun' || wId === 'magnum' ? 1.0 : 0.55;
    this.sound.playGunshot(wId);
    this.leon.muzzleFlash.visible = true;
    this.muzzleFlashTimer = 0.055;
    this.cameraShake = wId === 'shotgun' || wId === 'magnum' ? 0.55 : 0.2;

    const dmg = getWeaponDamage(wId, wState);
    const targets: THREE.Object3D[] = [];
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
      }
    }
  }

  private performKnifeSlash(): void {
    this.meleeTimer = 0.3;
    this.sound.playKnife();
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);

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
    this.kickTimer = 0.38;
    this.invulnTimer = 0.55;
    this.sound.playKick();
    this.cameraShake = 0.45;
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
    this.reloadTimer = getWeaponReloadTime(wId, this.save.weapons[wId]);
    this.sound.playReload(wId);
  }

  public equipWeapon(id: WeaponId): void {
    if (!this.save.weapons[id].owned || this.save.equippedWeapon === id) return;
    this.save.equippedWeapon = id;
    this.reloadTimer = 0;
    updateWeaponVisual(this.leon.weaponMesh, this.leon.muzzleTip, id);
  }

  public useHerb(): void {
    if (this.save.herbs <= 0 || this.hp >= this.save.maxHealth) return;
    this.save.herbs -= 1;
    this.hp = Math.min(this.save.maxHealth, this.hp + 60);
    this.sound.playHeal();
    this.pushFeed('🌿 使用绿草药，恢复体力 +60');
  }

  private damageProp(propId: number, dmg: number): void {
    const idx = this.props.findIndex((p) => p.id === propId);
    if (idx === -1) return;
    const prop = this.props[idx];
    prop.hp -= dmg;
    if (prop.hp > 0) return;

    this.worldGroup.remove(prop.mesh);
    this.props.splice(idx, 1);

    if (prop.kind === 'barrel') {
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
      if (roll < 0.35) {
        this.spawnPickup('herb', 1, prop.x, prop.z, prop.y, '绿草药');
      } else if (roll < 0.78) {
        const w = this.save.equippedWeapon;
        this.spawnPickup(
          `ammo_${w}` as PickupType,
          WEAPONS[w].ammoDropAmount,
          prop.x,
          prop.z,
          prop.y,
          `${WEAPONS[w].cnName}弹药 x${WEAPONS[w].ammoDropAmount}`
        );
      } else {
        this.spawnPickup('pesetas', 400, prop.x, prop.z, prop.y, '400 PTAS');
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    dmg: number,
    isHead: boolean,
    isLegs: boolean,
    heavyKnock: boolean
  ): void {
    enemy.hp -= dmg;
    enemy.hitFlash = 0.16;
    this.sound.playHit(isHead);

    if (isHead || isLegs || heavyKnock) {
      enemy.staggerTimer = Math.max(enemy.staggerTimer, enemy.type === 'garrador' ? 1.4 : 2.6);
      enemy.staggerType = isLegs ? 'legs' : 'head';
      enemy.windupTimer = 0;
      enemy.swingTimer = 0;
    }

    if (enemy.hp <= 0) {
      this.killEnemy(enemy, isHead);
    }
  }

  private killEnemy(enemy: EnemyEntity, wasHeadshot: boolean): void {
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

    // Create corpse + blood pool: collapses -> drops loot -> melts away like classic RE4!
    const bloodPool = createBloodPoolMesh();
    bloodPool.position.set(enemy.x, enemy.y + 0.03, enemy.z);
    this.worldGroup.add(bloodPool);

    this.corpses.push({
      parts: enemy.parts,
      bloodPool,
      x: enemy.x,
      y: enemy.y,
      z: enemy.z,
      fallDir: wasHeadshot || Math.random() < 0.7 ? -1 : 1,
      age: 0,
      maxAge: 3.8,
      lootSpawned: false,
      pendingLoot
    });
  }

  private updateCorpses(dt: number): void {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.age += dt;

      // Collapse animation over first 0.5s
      const fallT = Math.min(1, c.age / 0.5);
      const eased = 1 - Math.pow(1 - fallT, 3);

      c.parts.body.rotation.x = c.fallDir * (Math.PI / 2) * eased;
      c.parts.body.rotation.z = 0.14 * eased;
      c.parts.body.position.y = 0.18 * eased;
      c.parts.leftArm.rotation.set(-0.4 * eased, 0, 0.75 * eased);
      c.parts.rightArm.rotation.set(-0.5 * eased, 0, -0.75 * eased);
      c.parts.leftLeg.rotation.set(0.15 * eased, 0, 0.16 * eased);
      c.parts.rightLeg.rotation.set(-0.1 * eased, 0, -0.18 * eased);

      // Expand blood pool under fallen corpse
      const poolScale = 0.2 + Math.min(1, c.age / 0.9) * 1.15;
      c.bloodPool.scale.setScalar(poolScale);

      // Pop loot clearly from the corpse with a visible sparkle burst!
      if (!c.lootSpawned && fallT >= 0.85) {
        c.lootSpawned = true;
        this.spawnParticles(new THREE.Vector3(c.x, c.y + 0.5, c.z), 0xffd700, 8);
        for (const item of c.pendingLoot) {
          this.spawnPickup(item.type, item.amount, c.x + item.dx, c.z + item.dz, c.y, item.label, 5.4);
        }
      }

      // Classic RE4 corpse melt & dark ash dissolve after ~2.6s on the ground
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
        this.spawnEnemy(type);
      }
      return;
    }

    while (
      this.waveIndex < this.stage.waves.length &&
      this.stageElapsed >= this.stage.waves[this.waveIndex].delay
    ) {
      const wave = this.stage.waves[this.waveIndex];
      for (const group of wave.enemies) {
        for (let i = 0; i < group.count; i++) {
          this.spawnEnemy(group.type);
        }
      }
      if (wave.enemies.some((g) => g.type === 'chainsaw' || g.type === 'garrador')) {
        this.sound.playChainsaw();
        this.showBanner(`⚠️ 强敌现身：${this.stage.bossName ?? 'BOSS'}！`, 3.2);
      }
      this.waveIndex += 1;
    }
  }

  private spawnEnemy(type: EnemyType): void {
    const spawns: Array<[number, number]> = [
      [0, -8],
      [-5, -2],
      [3, -15],
      [13, 0],
      [-4, 8],
      [6, 12],
      [-8, -16]
    ];
    const pick = spawns[Math.floor(Math.random() * spawns.length)];
    const x = pick[0] + (Math.random() - 0.5) * 3;
    const z = pick[1] + (Math.random() - 0.5) * 3;
    const y = this.getGroundHeight(x, z);

    const id = this.nextEntityId++;
    const parts = createEnemyMesh(type, id);
    parts.root.position.set(x, y, z);
    this.worldGroup.add(parts.root);

    const stats: Record<EnemyType, { hp: number; speed: number; dmg: number; range: number }> = {
      ganado: { hp: 72, speed: 2.3, dmg: 14, range: 1.55 },
      zealot: { hp: 105, speed: 2.7, dmg: 18, range: 1.65 },
      chainsaw: { hp: 420, speed: 2.6, dmg: 40, range: 1.85 },
      garrador: { hp: 620, speed: 3.05, dmg: 35, range: 2.1 }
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
      windupDuration: type === 'chainsaw' ? 0.55 : 0.45,
      swingTimer: 0,
      knockbackVx: 0,
      knockbackVz: 0,
      hitFlash: 0,
      parts
    });
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.swingTimer > 0) e.swingTimer -= dt;

      if (Math.hypot(e.knockbackVx, e.knockbackVz) > 0.1) {
        const nx = e.x + e.knockbackVx * dt;
        const nz = e.z + e.knockbackVz * dt;
        if (!this.isBlocked(nx, nz, 0.45, e.y)) {
          e.x = nx;
          e.z = nz;
        }
        e.knockbackVx *= Math.pow(0.05, dt);
        e.knockbackVz *= Math.pow(0.05, dt);
      }

      e.y = THREE.MathUtils.lerp(e.y, this.getGroundHeight(e.x, e.z), Math.min(1, dt * 12));

      // Hit flinch recoil
      const flinchX = e.hitFlash > 0 ? -0.25 * (e.hitFlash / 0.16) : 0;

      // 1. Staggered Animation (Headshot clutching face vs Legshot kneeling!)
      if (e.staggerTimer > 0) {
        e.staggerTimer -= dt;
        const sway = Math.sin(this.stageElapsed * 8 + e.id) * 0.12;
        if (e.staggerType === 'legs') {
          e.parts.body.position.y = THREE.MathUtils.lerp(e.parts.body.position.y, -0.34, dt * 12);
          e.parts.body.rotation.set(0.36, 0, sway);
          e.parts.leftLeg.rotation.x = -0.9;
          e.parts.rightLeg.rotation.x = 0.65;
          e.parts.leftArm.rotation.set(-0.6, 0, 0.2);
          e.parts.rightArm.rotation.set(-0.6, 0, -0.2);
        } else {
          // Headshot stagger: clutching face & stumbling back
          e.parts.body.position.y = THREE.MathUtils.lerp(e.parts.body.position.y, 0, dt * 10);
          e.parts.body.rotation.set(-0.2 + flinchX, 0, sway * 1.4);
          e.parts.leftArm.rotation.set(-2.2, 0.4, 0.3);
          e.parts.rightArm.rotation.set(-2.2, -0.4, -0.3);
          e.parts.leftLeg.rotation.x = 0.15;
          e.parts.rightLeg.rotation.x = -0.15;
        }
        e.parts.root.position.set(e.x, e.y, e.z);
        continue;
      }

      e.parts.body.position.y = THREE.MathUtils.lerp(e.parts.body.position.y, 0, dt * 10);

      const dx = this.playerX - e.x;
      const dz = this.playerZ - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      e.yaw = Math.atan2(dx, dz);
      e.parts.root.rotation.y = e.yaw;

      // 2. Attack Windup & Slash Swing Animation
      if (e.windupTimer > 0) {
        e.windupTimer -= dt;
        const prog = 1 - e.windupTimer / e.windupDuration;
        e.parts.body.rotation.set(-0.15 * prog + flinchX, -0.45 * prog, 0);
        e.parts.rightArm.rotation.set(-1.1 - 1.35 * prog, 0, -0.2);
        e.parts.leftArm.rotation.set(-0.9, 0, 0.2);
        if (e.windupTimer <= 0) {
          e.swingTimer = 0.3;
          if (dist < e.attackRange + 0.55 && Math.abs(e.y - this.playerY) < 1.3 && this.invulnTimer <= 0) {
            this.damagePlayer(e.damage);
          }
          e.attackCooldown = 1.25;
        }
      } else if (e.swingTimer > 0) {
        const swingProg = 1 - e.swingTimer / 0.3;
        e.parts.body.rotation.set(0.28 + flinchX, 0.45 * swingProg, 0);
        e.parts.rightArm.rotation.set(-2.4 + 2.2 * swingProg, 0, -0.1);
        e.parts.leftArm.rotation.set(-0.6, 0, 0.15);
      } else if (dist <= e.attackRange && Math.abs(e.y - this.playerY) < 1.3 && e.attackCooldown <= 0) {
        e.windupTimer = e.windupDuration;
        if (e.type === 'chainsaw') this.sound.playChainsaw();
        else if (Math.random() < 0.45) this.sound.playEnemyGroan();
      } else if (dist > e.attackRange * 0.85) {
        // 3. Organic Hunched Ganado Shuffle Walk Animation
        const step = e.speed * dt;
        const nx = e.x + (dx / dist) * step;
        const nz = e.z + (dz / dist) * step;
        if (!this.isBlocked(nx, e.z, 0.42, e.y)) e.x = nx;
        if (!this.isBlocked(e.x, nz, 0.42, e.y)) e.z = nz;

        e.walkPhase += dt * (e.speed * 2.7);
        const s = Math.sin(e.walkPhase);
        e.parts.body.rotation.set(0.16 + flinchX, 0, s * 0.08);
        e.parts.body.position.y = Math.abs(s) * 0.05;
        e.parts.leftLeg.rotation.set(s * 0.58, 0, 0);
        e.parts.rightLeg.rotation.set(-s * 0.58, 0, 0);
        // Reaching left arm + raised weapon right arm
        e.parts.leftArm.rotation.set(-1.05 - s * 0.25, 0, 0.12);
        e.parts.rightArm.rotation.set(-1.15 + s * 0.22, 0, -0.15);
      } else {
        // Idle menacing sway
        const idle = Math.sin(this.stageElapsed * 3 + e.id) * 0.06;
        e.parts.body.rotation.set(0.12 + flinchX, 0, idle);
        e.parts.leftArm.rotation.set(-0.95, 0, 0.1);
        e.parts.rightArm.rotation.set(-1.1, 0, -0.1);
        e.parts.leftLeg.rotation.x = 0;
        e.parts.rightLeg.rotation.x = 0;
      }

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

  private spawnPickup(
    type: PickupType,
    amount: number,
    x: number,
    z: number,
    groundY: number,
    label: string,
    initialVy = 3.6
  ): void {
    const mesh = createPickupMesh(type);
    mesh.position.set(x, groundY + 0.35, z);
    this.worldGroup.add(mesh);
    this.pickups.push({
      id: this.nextEntityId++,
      type,
      label,
      amount,
      x,
      y: groundY + 0.35,
      z,
      vy: initialVy,
      mesh
    });
  }

  private findNearestPickupLabel(maxDist: number): string | null {
    let best: string | null = null;
    let bestD = maxDist;
    for (const p of this.pickups) {
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < bestD && Math.abs(p.y - this.playerY) < 1.5) {
        bestD = d;
        best = p.label;
      }
    }
    return best;
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.mesh.rotation.y += dt * 2.2;
      const floorY = this.getGroundHeight(p.x, p.z);
      if (p.y > floorY || p.vy > 0) {
        p.vy -= 11 * dt;
        p.y = Math.max(floorY, p.y + p.vy * dt);
        if (p.y <= floorY) p.vy = 0;
        p.mesh.position.y = p.y;
      }
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < 1.35 && Math.abs(p.y - this.playerY) < 1.3) {
        this.collectPickup(p);
        this.worldGroup.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(p: PickupEntity): void {
    this.sound.playPickup(p.type.startsWith('ammo_'));
    this.pushFeed(`✨ 拾取 ${p.label}`);
    if (p.type === 'pesetas' || p.type === 'treasure') {
      this.save.pesetas += p.amount;
      this.pesetasEarned += p.amount;
    } else if (p.type === 'herb') {
      this.save.herbs += p.amount;
    } else if (p.type === 'time_bonus') {
      this.timeLeft += p.amount;
      this.showBanner(`⏱ +${p.amount}秒 时间奖励！`, 1.4);
    } else if (p.type.startsWith('ammo_')) {
      const wId = p.type.replace('ammo_', '') as WeaponId;
      if (this.save.weapons[wId]) {
        this.save.weapons[wId].reserve += p.amount;
      }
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

    const objectiveText = this.stage.isMercenaries
      ? '连续击杀敌人，拾取沙漏延长时间'
      : !this.puzzleSolved
        ? this.loreRead
          ? `前往北侧高台解开【${this.stage.puzzle?.title}】`
          : '探索西侧木屋阅读线索，前往北侧高台解开石碑机关'
        : '机关已解除！消灭所有残余感染者完成任务';

    // Project nearby drops to 2D screen coordinates so player sees floating item tags right over them!
    const visibleDrops: ProjectedDropTag[] = [];
    const proj = new THREE.Vector3();
    for (const p of this.pickups) {
      const dist = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (dist > 20) continue;
      proj.set(p.x, p.y + 1.45, p.z);
      proj.project(this.camera);
      if (proj.z >= 1 || proj.z < -1) continue;
      const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
      if (sx < 20 || sx > window.innerWidth - 20 || sy < 20 || sy > window.innerHeight - 20) continue;
      const color =
        p.type === 'herb' ? '#4dff77' :
        p.type.startsWith('ammo_') ? '#66b8ff' :
        p.type === 'treasure' ? '#ff6ea8' :
        '#ffd94a';
      visibleDrops.push({ label: p.label, x: Math.round(sx), y: Math.round(sy), color });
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
      objectiveText,
      isMercenaries: Boolean(this.stage.isMercenaries),
      timeLeft: this.timeLeft,
      score: this.score,
      combo: this.combo,
      canKick,
      interactPrompt,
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
