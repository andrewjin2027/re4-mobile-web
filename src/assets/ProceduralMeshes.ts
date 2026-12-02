import * as THREE from 'three';
import { EnemyType, PickupType, WeaponId } from '../types/game';

function createRetroTexture(
  baseColor: string,
  accentColor: string,
  pattern: 'dirt' | 'wood' | 'stone' | 'crate' | 'barrel' | 'roof' | 'planks'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);

  if (pattern === 'dirt') {
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 3 === 0 ? accentColor : i % 3 === 1 ? 'rgba(0,0,0,0.16)' : 'rgba(130,112,86,0.28)';
      const x = Math.floor(Math.random() * 128);
      const y = Math.floor(Math.random() * 128);
      ctx.fillRect(x, y, 2 + (i % 4), 2 + (i % 3));
    }
    ctx.strokeStyle = 'rgba(30,24,18,0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      const sx = Math.random() * 128;
      const sy = Math.random() * 128;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 32, sy + (Math.random() - 0.5) * 32);
      ctx.stroke();
    }
  } else if (pattern === 'stone') {
    for (let row = 0; row < 8; row++) {
      const y = row * 16;
      const offset = (row % 2) * 16;
      for (let col = -1; col < 5; col++) {
        const x = col * 32 + offset;
        ctx.fillStyle = (row + col) % 2 === 0 ? baseColor : accentColor;
        ctx.fillRect(x + 1, y + 1, 30, 14);
        ctx.strokeStyle = 'rgba(16,16,22,0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 32, 16);
      }
    }
  } else if (pattern === 'wood' || pattern === 'planks') {
    const step = pattern === 'planks' ? 16 : 12;
    for (let y = 0; y < 128; y += step) {
      ctx.fillStyle = y % (step * 2) === 0 ? baseColor : accentColor;
      ctx.fillRect(0, y, 128, step - 1);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(0, y + step - 1, 128, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(Math.random() * 110, y + 2 + Math.random() * (step - 4), 18, 1);
      }
    }
  } else if (pattern === 'roof') {
    for (let y = 0; y < 128; y += 14) {
      ctx.fillStyle = y % 28 === 0 ? baseColor : accentColor;
      ctx.fillRect(0, y, 128, 12);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, y + 12, 128, 2);
    }
  } else if (pattern === 'crate') {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, y, 128, 2);
    }
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 116, 116);
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(118, 118);
    ctx.moveTo(118, 10);
    ctx.lineTo(10, 118);
    ctx.stroke();
    ctx.fillStyle = 'rgba(235, 200, 68, 0.85)';
    ctx.fillRect(50, 56, 28, 14);
  } else if (pattern === 'barrel') {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 26, 128, 10);
    ctx.fillRect(0, 92, 128, 10);
    ctx.fillStyle = '#ffd026';
    ctx.beginPath();
    ctx.moveTo(64, 42);
    ctx.lineTo(86, 64);
    ctx.lineTo(64, 86);
    ctx.lineTo(42, 64);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a1010';
    ctx.fillRect(61, 52, 6, 15);
    ctx.fillRect(61, 71, 6, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export const TEXTURES = {
  dirt: createRetroTexture('#5d503f', '#73634e', 'dirt'),
  stone: createRetroTexture('#5a5a66', '#454552', 'stone'),
  wood: createRetroTexture('#6e4f32', '#563c24', 'wood'),
  planks: createRetroTexture('#7a5939', '#61452b', 'planks'),
  roof: createRetroTexture('#4f3124', '#3b2319', 'roof'),
  crate: createRetroTexture('#966e40', '#593b1d', 'crate'),
  barrel: createRetroTexture('#c42222', '#4d1414', 'barrel')
};

export interface PlayerMeshParts {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMesh: THREE.Group;
  muzzleTip: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  laserLine: THREE.Line;
  laserDot: THREE.Mesh;
}

export function createLeonMesh(): PlayerMeshParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x734b2c, roughness: 0.8 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2a2e38, roughness: 0.88 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xe8d5b0, roughness: 0.92 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2f3542, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xebbfa0, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x916842, roughness: 0.68 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x221e1b, roughness: 0.62 });

  // Sculpted upper torso
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.23, 0.56, 7), jacketMat);
  chest.position.y = 1.24;
  chest.scale.set(1.05, 1, 0.65);
  chest.castShadow = true;
  body.add(chest);

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.06), shirtMat);
  innerShirt.position.set(0, 1.25, 0.16);
  body.add(innerShirt);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 8), leatherMat);
  belt.position.y = 0.93;
  belt.scale.set(1.02, 1, 0.68);
  body.add(belt);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.065, 6, 10), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.53;
  body.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.12, 6), skinMat);
  neck.position.y = 1.56;
  body.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.29), skinMat);
  head.position.y = 1.75;
  head.castShadow = true;
  body.add(head);

  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.33), hairMat);
  hairTop.position.set(0, 1.89, -0.02);
  const hairSideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.26), hairMat);
  hairSideL.position.set(-0.14, 1.79, 0.01);
  const hairSideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.24), hairMat);
  hairSideR.position.set(0.14, 1.8, 0.01);
  body.add(hairTop, hairSideL, hairSideR);

  // Left arm shoulder pivot — at rotation (0,0,0) points STRAIGHT FORWARD (+Z)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.33, 1.43, 0.02);
  const lShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), jacketMat);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.54, 6), jacketMat);
  lUpper.rotation.x = Math.PI / 2;
  lUpper.position.set(0, 0, 0.27);
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.1), skinMat);
  lHand.position.set(0, 0, 0.54);
  leftArm.add(lShoulder, lUpper, lHand);
  body.add(leftArm);

  // Right arm shoulder pivot — at rotation (0,0,0) points STRAIGHT FORWARD (+Z)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.33, 1.43, 0.02);
  const rShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), jacketMat);
  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.54, 6), jacketMat);
  rUpper.rotation.x = Math.PI / 2;
  rUpper.position.set(0, 0, 0.27);
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.1), skinMat);
  rHand.position.set(0, 0, 0.54);
  rightArm.add(rShoulder, rUpper, rHand);
  body.add(rightArm);

  // Weapon mounted cleanly in Leon's right hand (+Z is barrel direction!)
  const weaponMesh = new THREE.Group();
  weaponMesh.position.set(0, 0.02, 0.58);
  rightArm.add(weaponMesh);

  // Exact muzzle tip anchor for laser sight & muzzle flash
  const muzzleTip = new THREE.Object3D();
  muzzleTip.position.set(0, 0.035, 0.3);
  weaponMesh.add(muzzleTip);

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd24c })
  );
  muzzleFlash.visible = false;
  muzzleTip.add(muzzleFlash);

  // Laser sight line & dot (in world-aligned root space)
  const laserGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 20)
  ]);
  const laserMat = new THREE.LineBasicMaterial({ color: 0xff1e1e, transparent: true, opacity: 0.88 });
  const laserLine = new THREE.Line(laserGeo, laserMat);
  laserLine.visible = false;
  laserLine.frustumCulled = false;
  root.add(laserLine);

  const laserDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  laserDot.visible = false;
  root.add(laserDot);

  // Articulated Legs
  const makeLeg = (side: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.46, 6), pantsMat);
    thigh.position.y = -0.23;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.36, 6), pantsMat);
    shin.position.y = -0.6;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.18, 0.27), leatherMat);
    boot.position.set(0, -0.8, 0.04);
    leg.add(thigh, shin, boot);
    if (side > 0) {
      const holster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.12), leatherMat);
      holster.position.set(0.1, -0.2, 0.02);
      leg.add(holster);
    }
    return leg;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  updateWeaponVisual(weaponMesh, muzzleTip, 'handgun');

  return {
    root,
    body,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMesh,
    muzzleTip,
    muzzleFlash,
    laserLine,
    laserDot
  };
}

export function updateWeaponVisual(
  container: THREE.Group,
  muzzleTip: THREE.Object3D,
  weaponId: WeaponId
): void {
  // Preserve muzzleTip while replacing gun geometry
  const toRemove = container.children.filter((c) => c !== muzzleTip);
  for (const c of toRemove) container.remove(c);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x343842, metalness: 0.6, roughness: 0.35 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd0d7e0, metalness: 0.75, roughness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4220, roughness: 0.8 });

  if (weaponId === 'handgun') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.08, 0.28), silverMat);
    slide.position.set(0, 0.03, 0.12);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.08), metalMat);
    grip.position.set(0, -0.05, 0.02);
    container.add(slide, grip);
    muzzleTip.position.set(0, 0.035, 0.27);
  } else if (weaponId === 'shotgun') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.24);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 0.24), woodMat);
    pump.position.set(0, 0.01, 0.26);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.3), woodMat);
    stock.position.set(0, 0.0, -0.15);
    container.add(barrel, pump, stock);
    muzzleTip.position.set(0, 0.045, 0.62);
  } else if (weaponId === 'tmp') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.36), metalMat);
    body.position.set(0, 0.02, 0.14);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.055), metalMat);
    mag.position.set(0, -0.11, 0.18);
    container.add(body, mag);
    muzzleTip.position.set(0, 0.03, 0.34);
  } else if (weaponId === 'rifle') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.88, 6), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, 0.3);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.45), woodMat);
    body.position.set(0, 0.01, 0.02);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 6), metalMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.11, 0.16);
    container.add(barrel, body, scope);
    muzzleTip.position.set(0, 0.04, 0.76);
  } else if (weaponId === 'magnum') {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.4), silverMat);
    barrel.position.set(0, 0.04, 0.18);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), silverMat);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(0, 0.03, 0.04);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.08), woodMat);
    grip.position.set(0, -0.05, -0.02);
    container.add(barrel, cyl, grip);
    muzzleTip.position.set(0, 0.04, 0.4);
  }
}

export interface EnemyMeshParts {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hitboxes: THREE.Object3D[];
}

export function createEnemyMesh(type: EnemyType, enemyId: number): EnemyMeshParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const scale = type === 'garrador' ? 1.35 : type === 'chainsaw' ? 1.15 : 1.0;
  root.scale.setScalar(scale);

  const shirtColor =
    type === 'ganado' ? 0x70604c :
    type === 'zealot' ? 0x2b1f38 :
    type === 'chainsaw' ? 0x4f3528 :
    0x4d4d5a;

  const pantsColor = type === 'zealot' ? 0x21172b : 0x352e27;
  const skinColor = type === 'chainsaw' ? 0xb5956c : 0xbca693;

  const torsoMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.88 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.9 });
  const headMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.82 });

  const hitboxes: THREE.Object3D[] = [];

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.23, 0.72, 7), torsoMat);
  torso.position.y = 1.18;
  torso.scale.set(1.05, 1, 0.7);
  torso.castShadow = true;
  torso.userData = { enemyId, hitbox: 'body' };
  body.add(torso);
  hitboxes.push(torso);

  if (type === 'chainsaw') {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.72, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x6b1e1e, roughness: 0.92 })
    );
    apron.position.set(0, 1.04, 0.19);
    body.add(apron);
  } else if (type === 'zealot') {
    const sash = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.75, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x9c1a24, roughness: 0.78 })
    );
    sash.position.set(0, 1.12, 0.19);
    body.add(sash);
  }

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.35, 0.32), headMat);
  head.position.set(0, 1.72, 0.04);
  head.castShadow = true;
  head.userData = { enemyId, hitbox: 'head' };
  body.add(head);
  hitboxes.push(head);

  if (type !== 'chainsaw') {
    const eyeMat = new THREE.MeshBasicMaterial({ color: type === 'garrador' ? 0xffbb00 : 0xff2b2b });
    const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.05), eyeMat);
    lEye.position.set(-0.075, 0.02, 0.155);
    const rEye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.05), eyeMat);
    rEye.position.set(0.075, 0.02, 0.155);
    head.add(lEye, rEye);
  }

  if (type === 'zealot') {
    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.52, 6),
      new THREE.MeshStandardMaterial({ color: 0x331b3d, roughness: 0.88 })
    );
    hood.position.set(0, 0.16, -0.02);
    head.add(hood);
  } else if (type === 'chainsaw') {
    const rope = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.035, 6, 8),
      new THREE.MeshStandardMaterial({ color: 0x4a2c18 })
    );
    rope.rotation.x = Math.PI / 2;
    rope.position.y = -0.15;
    const eyeHole = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0x0a0505 }));
    eyeHole.position.set(-0.07, 0.03, 0.16);
    head.add(rope, eyeHole);
  } else if (type === 'garrador') {
    const helm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.22, 0.4, 7),
      new THREE.MeshStandardMaterial({ color: 0x78808c, metalness: 0.7, roughness: 0.35 })
    );
    head.add(helm);
    const plaga = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: 0xff2b4a })
    );
    plaga.position.set(0, 1.28, -0.26);
    plaga.userData = { enemyId, hitbox: 'head' };
    body.add(plaga);
    hitboxes.push(plaga);
  }

  // Properly shoulder-pivoted arms (hanging down along -Y at rotation 0)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.35, 1.44, 0.02);
  const lArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.56, 6), torsoMat);
  lArmMesh.position.y = -0.28;
  lArmMesh.userData = { enemyId, hitbox: 'body' };
  leftArm.add(lArmMesh);
  body.add(leftArm);
  hitboxes.push(lArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.35, 1.44, 0.02);
  const rArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.56, 6), torsoMat);
  rArmMesh.position.y = -0.28;
  rArmMesh.userData = { enemyId, hitbox: 'body' };
  rightArm.add(rArmMesh);
  body.add(rightArm);
  hitboxes.push(rArmMesh);

  // Weapon attached to enemy's hand (y = -0.54, pointing +Z)
  if (type === 'chainsaw') {
    const sawBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.38),
      new THREE.MeshStandardMaterial({ color: 0xe64522, roughness: 0.45 })
    );
    sawBody.position.set(0, -0.52, 0.22);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.13, 0.78),
      new THREE.MeshStandardMaterial({ color: 0xd0d8e0, metalness: 0.75, roughness: 0.3 })
    );
    blade.position.set(0, -0.52, 0.74);
    rightArm.add(sawBody, blade);
  } else if (type === 'garrador') {
    const clawMat = new THREE.MeshStandardMaterial({ color: 0xe2eaf2, metalness: 0.85, roughness: 0.2 });
    for (const offset of [-0.055, 0, 0.055]) {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.78), clawMat);
      c1.position.set(offset, -0.54, 0.38);
      rightArm.add(c1);
      leftArm.add(c1.clone());
    }
  } else {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.68, 5),
      new THREE.MeshStandardMaterial({ color: 0x5c3a1e })
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, -0.52, 0.26);
    const axeHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.2, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xa0a8b0, metalness: 0.6 })
    );
    axeHead.position.set(0, -0.52, 0.56);
    rightArm.add(handle, axeHead);
  }

  // Properly hip-pivoted legs (hanging down along -Y at rotation 0)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.84, 0);
  const lLegMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.82, 6), pantsMat);
  lLegMesh.position.y = -0.41;
  lLegMesh.castShadow = true;
  lLegMesh.userData = { enemyId, hitbox: 'legs' };
  leftLeg.add(lLegMesh);
  body.add(leftLeg);
  hitboxes.push(lLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.84, 0);
  const rLegMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.82, 6), pantsMat);
  rLegMesh.position.y = -0.41;
  rLegMesh.castShadow = true;
  rLegMesh.userData = { enemyId, hitbox: 'legs' };
  rightLeg.add(rLegMesh);
  body.add(rightLeg);
  hitboxes.push(rLegMesh);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    hitboxes
  };
}

export function createBloodPoolMesh(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 12),
    new THREE.MeshBasicMaterial({ color: 0x5c070b, transparent: true, opacity: 0.78, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.setScalar(0.15);
  return mesh;
}

export function createCrateMesh(): THREE.Mesh {
  const geo = new THREE.BoxGeometry(1.12, 1.12, 1.12);
  const mat = new THREE.MeshStandardMaterial({ map: TEXTURES.crate, roughness: 0.88 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createBarrelMesh(): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.46, 0.46, 1.32, 12);
  const mat = new THREE.MeshStandardMaterial({ map: TEXTURES.barrel, roughness: 0.5, metalness: 0.35 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createPickupMesh(type: PickupType): THREE.Group {
  const g = new THREE.Group();
  let color = 0xd4af37;
  if (type === 'herb') color = 0x45b858;
  else if (type === 'red_herb') color = 0xd94854;
  else if (type.startsWith('ammo_')) color = 0x5c8fc4;
  else if (type === 'time_bonus') color = 0xe09b24;
  else if (type === 'treasure') color = 0xd94c7a;
  else if (type === 'key_item') color = 0x4cc4d9;

  // Classic RE4 understated thin vertical glint needle (subtle, never distracting!)
  const glintLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.025, 0.9, 6, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  glintLine.position.y = 0.52;
  g.add(glintLine);

  // Subtle ground shadow/tint ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.24, 12),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.22 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);

  // Grounded realistic item scale resting naturally near the floor
  const itemGroup = new THREE.Group();
  itemGroup.position.y = 0.2;
  itemGroup.scale.setScalar(0.92);
  if (type === 'herb' || type === 'red_herb') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.15, 6), new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.9 }));
    itemGroup.add(pot);
    const leafMat = new THREE.MeshStandardMaterial({
      color: type === 'red_herb' ? 0xc43642 : 0x389c48,
      emissive: type === 'red_herb' ? 0x260609 : 0x081f0c,
      roughness: 0.75
    });
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.3, 4), leafMat);
      leaf.position.set(Math.cos((i * Math.PI) / 2) * 0.08, 0.16, Math.sin((i * Math.PI) / 2) * 0.08);
      leaf.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.35;
      itemGroup.add(leaf);
    }
  } else if (type === 'pesetas') {
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xd9b43b, metalness: 0.78, roughness: 0.32, emissive: 0x1f1600 });
    for (let i = 0; i < 3; i++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.045, 10), coinMat);
      coin.position.set(i * 0.035 - 0.035, i * 0.05, 0);
      itemGroup.add(coin);
    }
  } else if (type === 'treasure' || type === 'key_item') {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, metalness: 0.5, roughness: 0.2 })
    );
    itemGroup.add(gem);
  } else {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.22, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x3b483e, roughness: 0.72 })
    );
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.055, 0.23),
      new THREE.MeshStandardMaterial({ color, roughness: 0.5 })
    );
    itemGroup.add(box, stripe);
  }
  g.add(itemGroup);
  return g;
}

export function createEnterableCabinMesh(width = 7.2, depth = 6.4, height = 3.6): THREE.Group {
  const cabin = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: TEXTURES.wood, roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ map: TEXTURES.planks, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ map: TEXTURES.roof, roughness: 0.92 });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), floorMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  cabin.add(floor);

  const t = 0.28;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, t), wallMat);
  backWall.position.set(0, height / 2, -depth / 2 + t / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  cabin.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(t, height, depth), wallMat);
  leftWall.position.set(-width / 2 + t / 2, height / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  cabin.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(t, height, depth), wallMat);
  rightWall.position.set(width / 2 - t / 2, height / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  cabin.add(rightWall);

  const doorW = 2.5;
  const sideW = (width - doorW) / 2;
  const frontL = new THREE.Mesh(new THREE.BoxGeometry(sideW, height, t), wallMat);
  frontL.position.set(-width / 2 + sideW / 2, height / 2, depth / 2 - t / 2);
  const frontR = new THREE.Mesh(new THREE.BoxGeometry(sideW, height, t), wallMat);
  frontR.position.set(width / 2 - sideW / 2, height / 2, depth / 2 - t / 2);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.85, t), wallMat);
  lintel.position.set(0, height - 0.425, depth / 2 - t / 2);
  cabin.add(frontL, frontR, lintel);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(width, depth) * 0.82, 2.2, 4), roofMat);
  roof.position.y = height + 1.05;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  cabin.add(roof);

  // Brighter interior warm lantern
  const lamp = new THREE.PointLight(0xffb566, 2.6, 14);
  lamp.position.set(0, height - 0.55, 0);
  cabin.add(lamp);

  return cabin;
}

export function createTypewriterMesh(): THREE.Group {
  const g = new THREE.Group();
  const tableMat = new THREE.MeshStandardMaterial({ map: TEXTURES.wood, roughness: 0.85 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x262930, metalness: 0.55, roughness: 0.35 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf7f0de, roughness: 0.85 });

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.85), tableMat);
  tableTop.position.y = 0.86;
  const legGeo = new THREE.BoxGeometry(0.09, 0.85, 0.09);
  for (const sx of [-0.55, 0.55]) {
    for (const sz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(legGeo, tableMat);
      leg.position.set(sx, 0.42, sz);
      g.add(leg);
    }
  }
  g.add(tableTop);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.42), bodyMat);
  base.position.set(0, 1.0, 0);
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8), bodyMat);
  roller.rotation.z = Math.PI / 2;
  roller.position.set(0, 1.14, -0.1);
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.02), paperMat);
  paper.position.set(0, 1.24, -0.12);
  paper.rotation.x = -0.25;
  g.add(base, roller, paper);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x4cff7b })
  );
  glow.position.set(0.38, 1.05, 0.15);
  g.add(glow);

  return g;
}

export function createPuzzlePedestalMesh(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: TEXTURES.stone, roughness: 0.9 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.5), stoneMat);
  base.position.y = 0.2;
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.95), stoneMat);
  pillar.position.y = 1.05;
  pillar.castShadow = true;

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.3, 0),
    new THREE.MeshBasicMaterial({ color: 0x3bf0ff })
  );
  crystal.position.y = 2.15;
  crystal.name = 'puzzleCrystal';

  const light = new THREE.PointLight(0x3bf0ff, 2.0, 12);
  light.position.y = 2.2;

  g.add(base, pillar, crystal, light);
  return g;
}

export function createLoreNoteMesh(): THREE.Group {
  const g = new THREE.Group();
  const paper = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.03, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xfaecc8, emissive: 0x5c4a18 })
  );
  paper.position.y = 0.92;
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.9, 0.75),
    new THREE.MeshStandardMaterial({ map: TEXTURES.wood, roughness: 0.88 })
  );
  stand.position.y = 0.45;
  const spark = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe066 })
  );
  spark.position.y = 1.25;
  g.add(stand, paper, spark);
  return g;
}

export function createDeadTreeMesh(): THREE.Group {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3d2e22, roughness: 0.94 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 4.2, 6), barkMat);
  trunk.position.y = 2.1;
  trunk.castShadow = true;
  g.add(trunk);

  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 2.2, 5), barkMat);
  b1.position.set(0.65, 3.6, 0.15);
  b1.rotation.z = -0.68;
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.9, 5), barkMat);
  b2.position.set(-0.55, 3.3, -0.2);
  b2.rotation.z = 0.72;
  g.add(b1, b2);
  return g;
}

/**
 * Jagged low-poly canyon cliff boulder / castle rampart for organic winding paths
 */
export function createCliffRockMesh(scaleW = 4.5, scaleH = 5.2, isCastle = false): THREE.Group {
  const g = new THREE.Group();
  const mat = isCastle
    ? new THREE.MeshStandardMaterial({ map: TEXTURES.stone, color: 0x8a8a96, roughness: 0.92 })
    : new THREE.MeshStandardMaterial({ color: 0x574c40, roughness: 0.96, flatShading: true });

  if (isCastle) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(scaleW, scaleH, scaleW * 0.9), mat);
    block.position.y = scaleH * 0.45;
    block.castShadow = true;
    block.receiveShadow = true;
    g.add(block);
  } else {
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 0), mat);
    main.scale.set(scaleW * 0.62, scaleH * 0.65, scaleW * 0.58);
    main.position.y = scaleH * 0.42;
    main.castShadow = true;
    main.receiveShadow = true;

    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), mat);
    shoulder.scale.set(scaleW * 0.48, scaleH * 0.4, scaleW * 0.48);
    shoulder.position.set(scaleW * 0.3, scaleH * 0.22, 0.4);
    g.add(main, shoulder);
  }
  return g;
}

export interface DoubleGateParts {
  root: THREE.Group;
  leftDoor: THREE.Group;
  rightDoor: THREE.Group;
}

/**
 * Iconic RE4 Iron/Wood Barred Double Gate spanning a canyon chokepoint
 */
export function createDoubleGateMesh(openingWidth = 5.6, height = 3.8): DoubleGateParts {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: TEXTURES.stone, roughness: 0.92 });
  const woodMat = new THREE.MeshStandardMaterial({ map: TEXTURES.wood, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2e3138, metalness: 0.72, roughness: 0.38 });

  const half = openingWidth / 2;
  // Side stone pillars + overhead arch beam
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, height + 0.8, 1.4), stoneMat);
    pillar.position.set(sx * (half + 0.7), (height + 0.8) / 2, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);
  }
  const arch = new THREE.Mesh(new THREE.BoxGeometry(openingWidth + 3.0, 0.75, 1.5), stoneMat);
  arch.position.set(0, height + 0.55, 0);
  root.add(arch);

  const buildDoorLeaf = (isLeft: boolean): THREE.Group => {
    const pivot = new THREE.Group();
    const leafW = half - 0.05;
    pivot.position.set(isLeft ? -half : half, 0, 0);

    const offsetX = isLeft ? leafW / 2 : -leafW / 2;
    const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(leafW, height * 0.48, 0.18), woodMat);
    lowerPanel.position.set(offsetX, height * 0.24, 0);
    lowerPanel.castShadow = true;
    pivot.add(lowerPanel);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.14, 0.2), ironMat);
    topRail.position.set(offsetX, height * 0.94, 0);
    pivot.add(topRail);

    // Vertical iron bars
    for (let i = 1; i <= 4; i++) {
      const bx = (isLeft ? 1 : -1) * ((i / 5) * leafW);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, height * 0.48, 6), ironMat);
      bar.position.set(bx, height * 0.72, 0);
      pivot.add(bar);
    }
    return pivot;
  };

  const leftDoor = buildDoorLeaf(true);
  const rightDoor = buildDoorLeaf(false);
  root.add(leftDoor, rightDoor);

  return { root, leftDoor, rightDoor };
}

/**
 * Shootable RE4 Brass Padlock & Chain hanging on a locked gate!
 */
export function createPadlockMesh(): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf2c438,
    emissive: 0x453200,
    metalness: 0.75,
    roughness: 0.28
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.22), mat);
  const shackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.04, 6, 10, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xc8d0d8, metalness: 0.85, roughness: 0.2 })
  );
  shackle.position.y = 0.22;
  const chain = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.045, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b3f47, metalness: 0.7, roughness: 0.4 })
  );
  chain.rotation.y = 0.35;
  body.add(shackle, chain);
  return body;
}

/**
 * Glowing Chapter Exit Archway at the end of the linear trail
 */
export function createExitArchMesh(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: TEXTURES.stone, roughness: 0.9 });
  for (const sx of [-2.4, 2.4]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.4, 1.1), stoneMat);
    col.position.set(sx, 2.2, 0);
    g.add(col);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 1.3), stoneMat);
  top.position.set(0, 4.5, 0);
  g.add(top);

  const portal = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 4.0),
    new THREE.MeshBasicMaterial({
      color: 0x6bf2a5,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  portal.position.set(0, 2.0, 0);
  portal.name = 'exitPortal';
  g.add(portal);

  const lantern = new THREE.PointLight(0x6bf2a5, 1.8, 14);
  lantern.position.set(0, 3.6, 0.8);
  g.add(lantern);

  return g;
}
