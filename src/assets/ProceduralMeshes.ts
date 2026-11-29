import * as THREE from 'three';
import { EnemyType, PickupType, WeaponId } from '../types/game';

function createPixelTexture(
  baseColor: string,
  accentColor: string,
  pattern: 'dirt' | 'wood' | 'stone' | 'crate' | 'barrel'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 64, 64);

  if (pattern === 'dirt' || pattern === 'stone') {
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = i % 2 === 0 ? accentColor : 'rgba(0,0,0,0.22)';
      const x = Math.floor(Math.random() * 64);
      const y = Math.floor(Math.random() * 64);
      const s = pattern === 'stone' ? 4 + Math.floor(Math.random() * 6) : 2 + Math.floor(Math.random() * 3);
      ctx.fillRect(x, y, s, s);
    }
  } else if (pattern === 'wood') {
    ctx.fillStyle = accentColor;
    for (let y = 0; y < 64; y += 8) {
      ctx.fillRect(0, y, 64, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 30; i++) {
      ctx.fillRect(Math.random() * 64, Math.random() * 64, 12, 1);
    }
  } else if (pattern === 'crate') {
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 58, 58);
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(60, 60);
    ctx.moveTo(60, 4);
    ctx.lineTo(4, 60);
    ctx.stroke();
  } else if (pattern === 'barrel') {
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 14, 64, 5);
    ctx.fillRect(0, 45, 64, 5);
    ctx.fillStyle = '#ffcc00';
    ctx.fillRect(22, 24, 20, 16);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export const TEXTURES = {
  dirt: createPixelTexture('#3b3328', '#4d4233', 'dirt'),
  stone: createPixelTexture('#393940', '#25252b', 'stone'),
  wood: createPixelTexture('#4d3622', '#352315', 'wood'),
  crate: createPixelTexture('#6e4e2e', '#3d2814', 'crate'),
  barrel: createPixelTexture('#a81e1e', '#401010', 'barrel')
};

export interface PlayerMeshParts {
  root: THREE.Group;
  body: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  weaponMesh: THREE.Group;
  muzzleFlash: THREE.Mesh;
  laserLine: THREE.Line;
  laserDot: THREE.Mesh;
}

export function createLeonMesh(): PlayerMeshParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const jacketMat = new THREE.MeshLambertMaterial({ color: 0x5c3c24 });
  const collarMat = new THREE.MeshLambertMaterial({ color: 0xd7c49e });
  const pantsMat = new THREE.MeshLambertMaterial({ color: 0x22262e });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xe3b896 });
  const hairMat = new THREE.MeshLambertMaterial({ color: 0x7c5836 });
  const bootMat = new THREE.MeshLambertMaterial({ color: 0x18181a });

  // Torso (bomber jacket)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.7, 0.32), jacketMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  body.add(torso);

  // Fur collar
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.34), collarMat);
  collar.position.y = 1.52;
  body.add(collar);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat);
  head.position.y = 1.74;
  head.castShadow = true;
  body.add(head);

  // Hair (Leon bangs)
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.35), hairMat);
  hair.position.set(0, 1.88, -0.02);
  body.add(hair);

  // Left arm
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), jacketMat);
  leftArm.position.set(-0.37, 1.18, 0.04);
  leftArm.rotation.x = -0.35;
  body.add(leftArm);

  // Right arm (aiming pivot)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.4, 0.04);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.16), jacketMat);
  armMesh.position.set(0, -0.2, 0.14);
  armMesh.rotation.x = Math.PI / 2;
  rightArm.add(armMesh);
  body.add(rightArm);

  // Weapon group attached to right hand
  const weaponMesh = new THREE.Group();
  weaponMesh.position.set(0, -0.18, 0.42);
  rightArm.add(weaponMesh);

  // Muzzle flash
  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffcc44 })
  );
  muzzleFlash.position.set(0, 0.04, 0.48);
  muzzleFlash.visible = false;
  weaponMesh.add(muzzleFlash);

  // Laser sight
  const laserGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 20)
  ]);
  const laserMat = new THREE.LineBasicMaterial({ color: 0xff1e1e, transparent: true, opacity: 0.78 });
  const laserLine = new THREE.Line(laserGeo, laserMat);
  laserLine.visible = false;
  root.add(laserLine);

  const laserDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  laserDot.visible = false;
  root.add(laserDot);

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.78, 0.22), pantsMat);
  leftLeg.position.set(-0.15, 0.44, 0);
  leftLeg.castShadow = true;
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.78, 0.22), pantsMat);
  rightLeg.position.set(0.15, 0.44, 0);
  rightLeg.castShadow = true;
  body.add(rightLeg);

  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.28), bootMat);
  lBoot.position.set(0, -0.34, 0.03);
  leftLeg.add(lBoot);

  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.28), bootMat);
  rBoot.position.set(0, -0.34, 0.03);
  rightLeg.add(rBoot);

  updateWeaponVisual(weaponMesh, 'handgun');

  return {
    root,
    body,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMesh,
    muzzleFlash,
    laserLine,
    laserDot
  };
}

export function updateWeaponVisual(container: THREE.Group, weaponId: WeaponId): void {
  while (container.children.length > 0) {
    const child = container.children[0];
    if (child.type === 'Mesh' && (child as THREE.Mesh).material && ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).color?.getHex() === 0xffcc44) {
      // keep muzzleFlash? Actually easier: remove non-muzzle or rebuild
      break;
    }
    container.remove(child);
  }
  // Keep muzzleFlash if it's the last child, or simply clear all except muzzleFlash
  const savedFlash = container.children.find(
    (c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.SphereGeometry
  );
  container.clear();
  if (savedFlash) container.add(savedFlash);

  const metalMat = new THREE.MeshLambertMaterial({ color: 0x33363d });
  const silverMat = new THREE.MeshLambertMaterial({ color: 0xbcc2cc });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5c361a });

  if (weaponId === 'handgun') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.28), silverMat);
    slide.position.set(0, 0.03, 0.1);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.08), metalMat);
    grip.position.set(0, -0.05, 0.0);
    container.add(slide, grip);
  } else if (weaponId === 'shotgun') {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.68), metalMat);
    barrel.position.set(0, 0.04, 0.24);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.28), woodMat);
    stock.position.set(0, 0.0, -0.14);
    container.add(barrel, stock);
  } else if (weaponId === 'tmp') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.36), metalMat);
    body.position.set(0, 0.02, 0.12);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.06), metalMat);
    mag.position.set(0, -0.1, 0.16);
    container.add(body, mag);
  } else if (weaponId === 'rifle') {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.85), metalMat);
    barrel.position.set(0, 0.04, 0.3);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 6), metalMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.11, 0.16);
    container.add(barrel, scope);
  } else if (weaponId === 'magnum') {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.38), silverMat);
    barrel.position.set(0, 0.04, 0.16);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.08), woodMat);
    grip.position.set(0, -0.05, 0);
    container.add(barrel, grip);
  }
}

export interface EnemyMeshParts {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  hitboxes: THREE.Object3D[];
}

export function createEnemyMesh(type: EnemyType, enemyId: number): EnemyMeshParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const scale = type === 'garrador' ? 1.32 : type === 'chainsaw' ? 1.12 : 1.0;
  root.scale.setScalar(scale);

  const shirtColor =
    type === 'ganado' ? 0x5c5344 :
    type === 'zealot' ? 0x1e1824 :
    type === 'chainsaw' ? 0x3b2c22 :
    0x3b3842;

  const pantsColor = type === 'zealot' ? 0x17121c : 0x26221e;
  const skinColor = type === 'chainsaw' ? 0x8c7352 : 0xa39282;

  const torsoMat = new THREE.MeshLambertMaterial({ color: shirtColor });
  const pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });
  const headMat = new THREE.MeshLambertMaterial({ color: skinColor });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.32), torsoMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  torso.userData = { enemyId, hitbox: 'body' };
  body.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), headMat);
  head.position.y = 1.74;
  head.castShadow = true;
  head.userData = { enemyId, hitbox: 'head' };
  body.add(head);

  // Glowing infected eyes
  if (type !== 'chainsaw') {
    const eyeMat = new THREE.MeshBasicMaterial({ color: type === 'garrador' ? 0xffaa00 : 0xff2a2a });
    const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.05), eyeMat);
    lEye.position.set(-0.08, 0.02, 0.16);
    const rEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.05), eyeMat);
    rEye.position.set(0.08, 0.02, 0.16);
    head.add(lEye, rEye);
  }

  // Zealot hood / Garrador helm / Chainsaw sack details
  if (type === 'zealot') {
    const hood = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.4, 0.38),
      new THREE.MeshLambertMaterial({ color: 0x26152b })
    );
    hood.position.set(0, 0.04, -0.02);
    head.add(hood);
  } else if (type === 'chainsaw') {
    // Burlap sack + rope
    const rope = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.06, 0.36),
      new THREE.MeshLambertMaterial({ color: 0x3b2212 })
    );
    rope.position.y = -0.14;
    head.add(rope);
  } else if (type === 'garrador') {
    const helm = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.38, 0.38),
      new THREE.MeshLambertMaterial({ color: 0x626770 })
    );
    head.add(helm);
    // Weakspot Plagas on back
    const plaga = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b52 })
    );
    plaga.position.set(0, 1.25, -0.22);
    plaga.userData = { enemyId, hitbox: 'head' };
    body.add(plaga);
  }

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.56, 0.17), torsoMat);
  leftArm.position.set(-0.37, 1.22, 0.12);
  leftArm.rotation.x = -0.9;
  leftArm.userData = { enemyId, hitbox: 'body' };
  body.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.56, 0.17), torsoMat);
  rightArm.position.set(0.37, 1.22, 0.12);
  rightArm.rotation.x = -0.9;
  rightArm.userData = { enemyId, hitbox: 'body' };
  body.add(rightArm);

  // Weapons on enemy hands
  if (type === 'chainsaw') {
    const sawBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.22, 0.36),
      new THREE.MeshLambertMaterial({ color: 0xd43a24 })
    );
    sawBody.position.set(0, -0.28, 0.2);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.12, 0.65),
      new THREE.MeshLambertMaterial({ color: 0xb5bcc4 })
    );
    blade.position.set(0, -0.28, 0.66);
    rightArm.add(sawBody, blade);
  } else if (type === 'garrador') {
    const clawMat = new THREE.MeshLambertMaterial({ color: 0xd0d8e0 });
    for (const offset of [-0.05, 0, 0.05]) {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.65), clawMat);
      c1.position.set(offset, -0.28, 0.35);
      rightArm.add(c1);
      const c2 = c1.clone();
      leftArm.add(c2);
    }
  } else {
    const axeHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.55),
      new THREE.MeshLambertMaterial({ color: 0x4d3119 })
    );
    axeHandle.position.set(0, -0.26, 0.22);
    rightArm.add(axeHandle);
  }

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.2), pantsMat);
  leftLeg.position.set(-0.14, 0.44, 0);
  leftLeg.userData = { enemyId, hitbox: 'legs' };
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.2), pantsMat);
  rightLeg.position.set(0.14, 0.44, 0);
  rightLeg.userData = { enemyId, hitbox: 'legs' };
  body.add(rightLeg);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    hitboxes: [head, torso, leftArm, rightArm, leftLeg, rightLeg]
  };
}

export function createCrateMesh(): THREE.Mesh {
  const geo = new THREE.BoxGeometry(1.15, 1.15, 1.15);
  const mat = new THREE.MeshLambertMaterial({ map: TEXTURES.crate });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.575;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createBarrelMesh(): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.48, 0.48, 1.35, 10);
  const mat = new THREE.MeshLambertMaterial({ map: TEXTURES.barrel });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.675;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createPickupMesh(type: PickupType): THREE.Group {
  const g = new THREE.Group();
  let color = 0xffd700;
  if (type === 'herb') color = 0x32e655;
  else if (type.startsWith('ammo_')) color = 0x3b8cff;
  else if (type === 'time_bonus') color = 0xffae00;

  const core = new THREE.Mesh(
    type === 'pesetas'
      ? new THREE.CylinderGeometry(0.22, 0.22, 0.08, 8)
      : new THREE.BoxGeometry(0.36, 0.28, 0.26),
    new THREE.MeshBasicMaterial({ color })
  );
  core.position.y = 0.45;
  g.add(core);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.38, 12),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  return g;
}
