import * as THREE from 'three';
import {
  EnemyMeshParts,
  PlayerMeshParts,
  TEXTURES,
  createBarrelMesh,
  createCrateMesh,
  createEnemyMesh,
  createLeonMesh,
  createPickupMesh,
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

interface Obstacle {
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Object3D;
}

interface BreakableProp {
  id: number;
  kind: 'crate' | 'barrel';
  x: number;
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
  z: number;
  yaw: number;
  staggerTimer: number;
  attackCooldown: number;
  windupTimer: number;
  knockbackVx: number;
  knockbackVz: number;
  hitFlash: number;
  parts: EnemyMeshParts;
}

interface PickupEntity {
  id: number;
  type: PickupType;
  amount: number;
  x: number;
  z: number;
  life: number;
  mesh: THREE.Group;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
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
  reloadProgress: number;
  kills: number;
  targetKills: number;
  stageTitle: string;
  isMercenaries: boolean;
  timeLeft: number;
  score: number;
  combo: number;
  comboTimer: number;
  canKick: boolean;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bannerText: string | null;
  hitFlash: boolean;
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
  private playerX = 0;
  private playerZ = 0;
  private yaw = 0;
  private pitch = 0.08;
  private hp = 100;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private reloadDuration = 1;
  private meleeTimer = 0;
  private kickTimer = 0;
  private muzzleFlashTimer = 0;
  private hurtFlashTimer = 0;
  private cameraShake = 0;
  private invulnTimer = 0;
  private walkCycle = 0;

  // Camera smoothing
  private camFov = 62;
  private camDist = 3.2;
  private camShoulder = 0.58;

  // World entities
  private worldGroup = new THREE.Group();
  private obstacles: Obstacle[] = [];
  private props: BreakableProp[] = [];
  private enemies: EnemyEntity[] = [];
  private pickups: PickupEntity[] = [];
  private particles: Particle[] = [];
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
  private bannerText: string | null = null;
  private bannerTimer = 0;

  private raycaster = new THREE.Raycaster();
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onStageEnd: (result: StageResult) => void;
  private onPauseRequest: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    input: InputManager,
    sound: SoundEngine,
    save: SaveData,
    callbacks: {
      onHudUpdate: (hud: HudSnapshot) => void;
      onStageEnd: (result: StageResult) => void;
      onPauseRequest: () => void;
    }
  ) {
    this.input = input;
    this.sound = sound;
    this.save = save;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onStageEnd = callbacks.onStageEnd;
    this.onPauseRequest = callbacks.onPauseRequest;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 140);

    this.leon = createLeonMesh();
    this.scene.add(this.leon.root);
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
    updateWeaponVisual(this.leon.weaponMesh, this.save.equippedWeapon);
  }

  public startStage(stage: StageConfig): void {
    this.stage = stage;
    this.clearWorld();
    this.buildStageEnvironment(stage);

    this.playerX = stage.playerStart[0];
    this.playerZ = stage.playerStart[2];
    this.yaw = Math.PI; // face toward center (0,0,0)
    this.pitch = 0.05;
    this.hp = this.save.maxHealth;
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

    this.showBanner(stage.cnTitle, 3.2);
    updateWeaponVisual(this.leon.weaponMesh, this.save.equippedWeapon);
    this.sound.startAmbient();

    this.running = true;
    this.paused = false;
    this.input.setActive(true);
    this.lastTime = performance.now();
    cancelAnimationFrame(this.rafId);
    this.loop(this.lastTime);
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
    this.props = [];
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
  }

  private seededRandom(seed: number): () => number {
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  }

  private buildStageEnvironment(stage: StageConfig): void {
    this.scene.background = new THREE.Color(stage.skyColor);
    this.scene.fog = new THREE.FogExp2(stage.fogColor, 0.026);

    const amb = new THREE.AmbientLight(0xd9d2c5, stage.ambientIntensity);
    this.worldGroup.add(amb);

    const dir = new THREE.DirectionalLight(0xffe6cc, 0.95);
    dir.position.set(18, 30, 14);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 90;
    const d = 36;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    this.worldGroup.add(dir);

    // Ground
    const groundTex = stage.id === 4 ? TEXTURES.stone.clone() : TEXTURES.dirt.clone();
    groundTex.needsUpdate = true;
    groundTex.repeat.set(22, 22);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(stage.arenaRadius * 2.4, stage.arenaRadius * 2.4),
      new THREE.MeshLambertMaterial({ map: groundTex, color: stage.groundColor })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    const rand = this.seededRandom(stage.propSeed);

    // Perimeter fence / stone walls
    const wallCount = 24;
    for (let i = 0; i < wallCount; i++) {
      const angle = (i / wallCount) * Math.PI * 2;
      const r = stage.arenaRadius;
      const wx = Math.cos(angle) * r;
      const wz = Math.sin(angle) * r;
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(9.5, 3.4, 1.4),
        new THREE.MeshLambertMaterial({ map: stage.id === 4 ? TEXTURES.stone : TEXTURES.wood })
      );
      wall.position.set(wx, 1.7, wz);
      wall.rotation.y = -angle + Math.PI / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.worldGroup.add(wall);
    }

    // Village Cabins / Castle Pillars
    const structCount = 6;
    for (let i = 0; i < structCount; i++) {
      const angle = (i / structCount) * Math.PI * 2 + 0.4;
      const dist = 12 + rand() * 11;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      if (stage.id === 4) {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 5.5, 2.6),
          new THREE.MeshLambertMaterial({ map: TEXTURES.stone })
        );
        pillar.position.set(x, 2.75, z);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        this.worldGroup.add(pillar);
        this.obstacles.push({ x, z, radius: 1.8, mesh: pillar });
      } else {
        const house = new THREE.Group();
        const walls = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 3.2, 4.0),
          new THREE.MeshLambertMaterial({ map: TEXTURES.wood })
        );
        walls.position.y = 1.6;
        walls.castShadow = true;
        walls.receiveShadow = true;
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(3.6, 1.8, 4),
          new THREE.MeshLambertMaterial({ color: 0x3b2318 })
        );
        roof.position.y = 4.1;
        roof.rotation.y = Math.PI / 4;
        house.add(walls, roof);
        house.position.set(x, 0, z);
        house.rotation.y = rand() * Math.PI;
        this.worldGroup.add(house);
        this.obstacles.push({ x, z, radius: 2.6, mesh: house });
      }
    }

    // Torches with warm point lights
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.25;
      const tx = Math.cos(a) * 14;
      const tz = Math.sin(a) * 14;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 2.2, 6),
        new THREE.MeshLambertMaterial({ color: 0x3d2817 })
      );
      post.position.set(tx, 1.1, tz);
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xff7b1c })
      );
      flame.position.set(tx, 2.3, tz);
      const light = new THREE.PointLight(0xff7722, 1.4, 15);
      light.position.set(tx, 2.5, tz);
      this.worldGroup.add(post, flame, light);
    }

    // Breakable Crates & Explosive Barrels
    for (let i = 0; i < 10; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = 5 + rand() * 19;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (this.isBlocked(x, z, 1.5)) continue;

      const isBarrel = i % 3 === 0;
      const mesh = isBarrel ? createBarrelMesh() : createCrateMesh();
      mesh.position.x = x;
      mesh.position.z = z;
      const id = this.nextEntityId++;
      mesh.userData = { propId: id };
      this.worldGroup.add(mesh);
      this.props.push({
        id,
        kind: isBarrel ? 'barrel' : 'crate',
        x,
        z,
        radius: 0.75,
        hp: 15,
        mesh
      });
    }

    // Mercenaries Time Bonus Crystals
    if (stage.isMercenaries) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        this.spawnPickup('time_bonus', 30, Math.cos(a) * 16, Math.sin(a) * 16);
      }
    }
  }

  private isBlocked(x: number, z: number, radius: number): boolean {
    if (!this.stage) return false;
    if (Math.hypot(x, z) > this.stage.arenaRadius - 1.5) return true;
    for (const o of this.obstacles) {
      if (Math.hypot(x - o.x, z - o.z) < o.radius + radius) return true;
    }
    return false;
  }

  private showBanner(text: string, duration = 2.5): void {
    this.bannerText = text;
    this.bannerTimer = duration;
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

    // Timers
    this.stageElapsed += dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.meleeTimer > 0) this.meleeTimer -= dt;
    if (this.kickTimer > 0) this.kickTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer -= dt;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.leon.muzzleFlash.visible = false;
    }

    // Weapon switching (1..5)
    if (inp.weaponSlotPressed !== null) {
      const order: WeaponId[] = ['handgun', 'shotgun', 'tmp', 'rifle', 'magnum'];
      const targetId = order[inp.weaponSlotPressed - 1];
      if (targetId && this.save.weapons[targetId].owned) {
        this.equipWeapon(targetId);
      }
    }

    // Quick Herb Heal
    if (inp.herbJustPressed) {
      this.useHerb();
    }

    // Quick 180 turn
    if (inp.turn180JustPressed) {
      this.yaw += Math.PI;
    }

    // Camera Look
    this.yaw -= inp.lookDeltaX;
    this.pitch = THREE.MathUtils.clamp(this.pitch - inp.lookDeltaY, -0.55, 0.65);

    // Reloading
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

    // Context Kick Check
    const staggeredNear = this.findNearestStaggeredEnemy(3.1);
    if (inp.actionJustPressed && staggeredNear && this.kickTimer <= 0) {
      this.performKick(staggeredNear);
    }

    // Player Movement
    const aiming = inp.aiming && this.kickTimer <= 0;
    const moveSpeed = aiming ? 2.1 : inp.sprint ? 6.6 : 4.5;
    if (this.kickTimer <= 0 && (Math.abs(inp.moveX) > 0.02 || Math.abs(inp.moveY) > 0.02)) {
      const forwardX = Math.sin(this.yaw);
      const forwardZ = Math.cos(this.yaw);
      const rightX = -Math.cos(this.yaw);
      const rightZ = Math.sin(this.yaw);

      const dx = (forwardX * inp.moveY + rightX * inp.moveX) * moveSpeed * dt;
      const dz = (forwardZ * inp.moveY + rightZ * inp.moveX) * moveSpeed * dt;
      this.movePlayer(dx, dz);
      this.walkCycle += dt * (inp.sprint ? 12 : 8);
    } else {
      this.walkCycle = 0;
    }

    // Animate Leon
    this.leon.root.position.set(this.playerX, 0, this.playerZ);
    this.leon.root.rotation.y = this.yaw;
    this.leon.leftLeg.rotation.x = Math.sin(this.walkCycle) * 0.45;
    this.leon.rightLeg.rotation.x = -Math.sin(this.walkCycle) * 0.45;

    if (this.kickTimer > 0) {
      this.leon.body.rotation.y = (0.38 - this.kickTimer) * 16;
      this.leon.rightLeg.rotation.x = -1.2;
    } else {
      this.leon.body.rotation.y = 0;
    }

    // Arm aiming pose
    if (this.meleeTimer > 0) {
      this.leon.rightArm.rotation.x = -Math.PI / 2 + Math.sin(this.meleeTimer * 22) * 1.1;
    } else if (aiming) {
      this.leon.rightArm.rotation.x = -Math.PI / 2 - this.pitch;
    } else {
      this.leon.rightArm.rotation.x = -0.25;
    }

    // Update Over-the-Shoulder Camera
    this.updateCamera(dt, aiming, wId);

    // Laser Sight & Shooting
    this.updateLaserAndCombat(aiming, inp.firing, inp.fireJustPressed, inp.meleeJustPressed, wId, wCfg);

    // Waves & Mercenaries Spawning
    this.updateSpawning(dt);

    // Update Enemies, Pickups, Particles
    this.updateEnemies(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);

    // Mercenaries Timer & Combo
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
      // Check Stage Clear
      const allWavesSpawned = this.waveIndex >= this.stage.waves.length;
      if (allWavesSpawned && this.enemies.length === 0) {
        this.finishStage(true);
        return;
      }
    }

    this.emitHud(staggeredNear !== null);
  }

  private movePlayer(dx: number, dz: number): void {
    const r = 0.5;
    const nx = this.playerX + dx;
    if (!this.isBlocked(nx, this.playerZ, r) && !this.hitsProp(nx, this.playerZ, r)) {
      this.playerX = nx;
    }
    const nz = this.playerZ + dz;
    if (!this.isBlocked(this.playerX, nz, r) && !this.hitsProp(this.playerX, nz, r)) {
      this.playerZ = nz;
    }
  }

  private hitsProp(x: number, z: number, r: number): boolean {
    for (const p of this.props) {
      if (Math.hypot(x - p.x, z - p.z) < p.radius + r) return true;
    }
    return false;
  }

  private updateCamera(dt: number, aiming: boolean, wId: WeaponId): void {
    const targetFov = aiming ? (wId === 'rifle' ? 35 : 46) : 62;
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
    const camY = 1.62 - forwardY * this.camDist + shakeY;
    const camZ = this.playerZ - forwardZ * this.camDist + rightZ * this.camShoulder;

    this.camera.position.set(camX, Math.max(0.45, camY), camZ);
    this.camera.lookAt(
      this.playerX + forwardX * 14 + rightX * (aiming ? 0.12 : 0.25),
      1.48 + forwardY * 14,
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
    const showLaser = aiming && this.reloadTimer <= 0 && this.kickTimer <= 0;
    this.leon.laserLine.visible = showLaser;
    this.leon.laserDot.visible = showLaser;

    // Melee knife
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

      const muzzleWorld = new THREE.Vector3(0, 0.04, 0.45);
      this.leon.weaponMesh.localToWorld(muzzleWorld);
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
        this.spawnParticles(hit.point, 0xc29b61, 5);
      } else if (data.enemyId !== undefined) {
        const enemy = this.enemies.find((e) => e.id === data.enemyId);
        if (enemy) {
          const isHead = data.hitbox === 'head';
          const isLegs = data.hitbox === 'legs';
          const mult = isHead ? 2.2 : isLegs ? 0.85 : 1.0;
          this.damageEnemy(enemy, dmg * mult, isHead, isLegs, wId === 'shotgun' || wId === 'magnum');
          this.spawnParticles(hit.point, 0xaa1118, isHead ? 9 : 4);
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
      if (d < 2.3 && (dx * fx + dz * fz) / (d || 1) > 0.25) {
        this.damageProp(p.id, 20);
      }
    }

    for (const e of [...this.enemies]) {
      const dx = e.x - this.playerX;
      const dz = e.z - this.playerZ;
      const d = Math.hypot(dx, dz);
      if (d < 2.2 && (dx * fx + dz * fz) / (d || 1) > 0.2) {
        this.damageEnemy(e, 26, false, false, false);
      }
    }
  }

  private findNearestStaggeredEnemy(maxDist: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      if (e.staggerTimer <= 0) continue;
      const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (d < bestD) {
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
      if (d < 3.4) {
        e.knockbackVx = nx * 9.5;
        e.knockbackVz = nz * 9.5;
        e.staggerTimer = 0;
        this.damageEnemy(e, 60, false, false, true);
      }
    }
  }

  private startReload(): void {
    const wId = this.save.equippedWeapon;
    this.reloadDuration = getWeaponReloadTime(wId, this.save.weapons[wId]);
    this.reloadTimer = this.reloadDuration;
    this.sound.playReload();
  }

  public equipWeapon(id: WeaponId): void {
    if (!this.save.weapons[id].owned || this.save.equippedWeapon === id) return;
    this.save.equippedWeapon = id;
    this.reloadTimer = 0;
    updateWeaponVisual(this.leon.weaponMesh, id);
  }

  public useHerb(): void {
    if (this.save.herbs <= 0 || this.hp >= this.save.maxHealth) return;
    this.save.herbs -= 1;
    this.hp = Math.min(this.save.maxHealth, this.hp + 60);
    this.sound.playPickup();
    this.showBanner('使用绿草药：体力恢复', 1.2);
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
      this.cameraShake = 0.9;
      this.spawnParticles(new THREE.Vector3(prop.x, 0.8, prop.z), 0xff5500, 18);
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - prop.x, e.z - prop.z);
        if (d < 6.0) {
          this.damageEnemy(e, 160 * (1 - d / 6.5), false, false, true);
        }
      }
    } else {
      // Crate drops loot
      const roll = Math.random();
      if (roll < 0.35) this.spawnPickup('herb', 1, prop.x, prop.z);
      else if (roll < 0.75) {
        const w = this.save.equippedWeapon;
        this.spawnPickup(`ammo_${w}` as PickupType, WEAPONS[w].ammoDropAmount, prop.x, prop.z);
      } else {
        this.spawnPickup('pesetas', 350, prop.x, prop.z);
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
    enemy.hitFlash = 0.12;
    this.sound.playHit(isHead);

    if (isHead || isLegs || heavyKnock) {
      enemy.staggerTimer = Math.max(enemy.staggerTimer, enemy.type === 'garrador' ? 1.4 : 2.5);
      enemy.windupTimer = 0;
    }

    if (enemy.hp <= 0) {
      this.killEnemy(enemy, isHead);
    }
  }

  private killEnemy(enemy: EnemyEntity, wasHeadshot: boolean): void {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    this.worldGroup.remove(enemy.parts.root);
    this.spawnParticles(new THREE.Vector3(enemy.x, 1.1, enemy.z), 0x8a0c12, 10);

    this.kills += 1;
    if (wasHeadshot) this.headshots += 1;

    if (this.stage?.isMercenaries) {
      this.combo += 1;
      this.comboTimer = 9.0;
      const basePts = enemy.type === 'chainsaw' ? 1500 : enemy.type === 'zealot' ? 500 : 300;
      this.score += basePts * Math.min(10, this.combo);
    }

    // Loot drop
    const roll = Math.random();
    if (enemy.type === 'chainsaw' || enemy.type === 'garrador') {
      this.spawnPickup('pesetas', 2500, enemy.x, enemy.z);
      this.spawnPickup('herb', 1, enemy.x + 0.6, enemy.z);
    } else if (roll < 0.45) {
      this.spawnPickup('pesetas', 200 + Math.floor(Math.random() * 200), enemy.x, enemy.z);
    } else if (roll < 0.72) {
      const w = this.save.equippedWeapon;
      this.spawnPickup(`ammo_${w}` as PickupType, Math.max(2, Math.round(WEAPONS[w].ammoDropAmount * 0.6)), enemy.x, enemy.z);
    } else if (roll < 0.84) {
      this.spawnPickup('herb', 1, enemy.x, enemy.z);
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
        this.showBanner(`WARNING: ${this.stage.bossName ?? '强敌出现'}!`, 3.0);
      }
      this.waveIndex += 1;
    }
  }

  private spawnEnemy(type: EnemyType): void {
    const arena = this.stage?.arenaRadius ?? 30;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.min(arena - 3, 18 + Math.random() * 8);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;

    const id = this.nextEntityId++;
    const parts = createEnemyMesh(type, id);
    parts.root.position.set(x, 0, z);
    this.worldGroup.add(parts.root);

    const stats: Record<EnemyType, { hp: number; speed: number; dmg: number; range: number }> = {
      ganado: { hp: 72, speed: 2.35, dmg: 14, range: 1.55 },
      zealot: { hp: 105, speed: 2.75, dmg: 18, range: 1.65 },
      chainsaw: { hp: 420, speed: 2.65, dmg: 42, range: 1.85 },
      garrador: { hp: 620, speed: 3.1, dmg: 35, range: 2.1 }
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
      z,
      yaw: 0,
      staggerTimer: 0,
      attackCooldown: 0.6,
      windupTimer: 0,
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

      // Knockback decay
      if (Math.hypot(e.knockbackVx, e.knockbackVz) > 0.1) {
        const nx = e.x + e.knockbackVx * dt;
        const nz = e.z + e.knockbackVz * dt;
        if (!this.isBlocked(nx, nz, 0.5)) {
          e.x = nx;
          e.z = nz;
        }
        e.knockbackVx *= Math.pow(0.05, dt);
        e.knockbackVz *= Math.pow(0.05, dt);
      }

      if (e.staggerTimer > 0) {
        e.staggerTimer -= dt;
        e.parts.body.rotation.x = 0.45;
        e.parts.root.position.set(e.x, 0, e.z);
        continue;
      }
      e.parts.body.rotation.x = 0;

      const dx = this.playerX - e.x;
      const dz = this.playerZ - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      e.yaw = Math.atan2(dx, dz);
      e.parts.root.rotation.y = e.yaw;

      if (e.windupTimer > 0) {
        e.windupTimer -= dt;
        e.parts.rightArm.rotation.x = -2.1;
        if (e.windupTimer <= 0) {
          if (dist < e.attackRange + 0.5 && this.invulnTimer <= 0) {
            this.damagePlayer(e.damage);
          }
          e.attackCooldown = 1.2;
          e.parts.rightArm.rotation.x = -0.9;
        }
      } else if (dist <= e.attackRange && e.attackCooldown <= 0) {
        e.windupTimer = e.type === 'chainsaw' ? 0.55 : 0.45;
        if (e.type === 'chainsaw') this.sound.playChainsaw();
        else if (Math.random() < 0.45) this.sound.playEnemyGroan();
      } else if (dist > e.attackRange * 0.85) {
        const step = e.speed * dt;
        const nx = e.x + (dx / dist) * step;
        const nz = e.z + (dz / dist) * step;
        if (!this.isBlocked(nx, nz, 0.45)) {
          e.x = nx;
          e.z = nz;
        }
        const t = this.stageElapsed * 6 + e.id;
        e.parts.leftLeg.rotation.x = Math.sin(t) * 0.45;
        e.parts.rightLeg.rotation.x = -Math.sin(t) * 0.45;
      }

      e.parts.root.position.set(e.x, 0, e.z);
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

  private spawnPickup(type: PickupType, amount: number, x: number, z: number): void {
    const mesh = createPickupMesh(type);
    mesh.position.set(x, 0, z);
    this.worldGroup.add(mesh);
    this.pickups.push({
      id: this.nextEntityId++,
      type,
      amount,
      x,
      z,
      life: 25,
      mesh
    });
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.mesh.rotation.y += dt * 2.4;
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < 1.35) {
        this.collectPickup(p);
        this.worldGroup.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(p: PickupEntity): void {
    this.sound.playPickup();
    if (p.type === 'pesetas') {
      this.save.pesetas += p.amount;
      this.pesetasEarned += p.amount;
    } else if (p.type === 'herb') {
      this.save.herbs += p.amount;
    } else if (p.type === 'time_bonus') {
      this.timeLeft += p.amount;
      this.showBanner(`+${p.amount}秒 时间奖励！`, 1.4);
    } else if (p.type.startsWith('ammo_')) {
      const wId = p.type.replace('ammo_', '') as WeaponId;
      if (this.save.weapons[wId]) {
        this.save.weapons[wId].reserve += p.amount;
      }
    }
  }

  private spawnParticles(pos: THREE.Vector3, color: number, count: number): void {
    const geo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      this.worldGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 5,
        vy: 1.5 + Math.random() * 4,
        vz: (Math.random() - 0.5) * 5,
        life: 0.45 + Math.random() * 0.25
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

    const bonus = cleared ? (stage.isMercenaries ? Math.round(this.score * 0.15) : 1000 + stage.id * 400) : 0;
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
        : this.hp >= 75 && this.stageElapsed < 95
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

  private emitHud(canKick: boolean): void {
    if (!this.stage) return;
    const wId = this.save.equippedWeapon;
    const wState = this.save.weapons[wId];
    const boss = this.enemies.find((e) => e.type === 'chainsaw' || e.type === 'garrador');

    this.onHudUpdate({
      hp: Math.ceil(this.hp),
      maxHp: this.save.maxHealth,
      herbs: this.save.herbs,
      pesetas: this.save.pesetas,
      weaponId: wId,
      mag: wState.mag,
      reserve: wState.reserve,
      reloading: this.reloadTimer > 0,
      reloadProgress: this.reloadTimer > 0 ? 1 - this.reloadTimer / this.reloadDuration : 0,
      kills: this.kills,
      targetKills: this.stage.targetKills,
      stageTitle: this.stage.cnTitle,
      isMercenaries: Boolean(this.stage.isMercenaries),
      timeLeft: this.timeLeft,
      score: this.score,
      combo: this.combo,
      comboTimer: this.comboTimer,
      canKick,
      bossName: boss ? (boss.type === 'chainsaw' ? 'DR. SALVADOR (电锯男)' : 'GARRADOR (铁爪瞎子)') : null,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      bannerText: this.bannerText,
      hitFlash: this.hurtFlashTimer > 0
    });
  }
}
