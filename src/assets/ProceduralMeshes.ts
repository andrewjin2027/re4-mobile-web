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
      ctx.fillStyle = i % 3 === 0 ? accentColor : i % 3 === 1 ? 'rgba(0,0,0,0.22)' : 'rgba(90,75,55,0.25)';
      const x = Math.floor(Math.random() * 128);
      const y = Math.floor(Math.random() * 128);
      ctx.fillRect(x, y, 2 + (i % 4), 2 + (i % 3));
    }
    // Subtle mud cracks
    ctx.strokeStyle = 'rgba(20,16,12,0.28)';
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
    // Cobblestone bricks
    for (let row = 0; row < 8; row++) {
      const y = row * 16;
      const offset = (row % 2) * 16;
      for (let col = -1; col < 5; col++) {
        const x = col * 32 + offset;
        ctx.fillStyle = (row + col) % 2 === 0 ? baseColor : accentColor;
        ctx.fillRect(x + 1, y + 1, 30, 14);
        ctx.strokeStyle = 'rgba(10,10,14,0.65)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 32, 16);
      }
    }
  } else if (pattern === 'wood' || pattern === 'planks') {
    const step = pattern === 'planks' ? 16 : 12;
    for (let y = 0; y < 128; y += step) {
      ctx.fillStyle = y % (step * 2) === 0 ? baseColor : accentColor;
      ctx.fillRect(0, y, 128, step - 1);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, y + step - 1, 128, 2);
      // Wood grain lines
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(Math.random() * 110, y + 2 + Math.random() * (step - 4), 18, 1);
      }
    }
  } else if (pattern === 'roof') {
    for (let y = 0; y < 128; y += 14) {
      ctx.fillStyle = y % 28 === 0 ? baseColor : accentColor;
      ctx.fillRect(0, y, 128, 12);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(0, y + 12, 128, 2);
    }
  } else if (pattern === 'crate') {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);
    // Planks
    for (let y = 0; y < 128; y += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y, 128, 2);
    }
    // Frame + diagonal brace
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 116, 116);
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(118, 118);
    ctx.moveTo(118, 10);
    ctx.lineTo(10, 118);
    ctx.stroke();
    // Yellow RE4 stencil mark
    ctx.fillStyle = 'rgba(220, 185, 60, 0.72)';
    ctx.fillRect(50, 56, 28, 14);
  } else if (pattern === 'barrel') {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 26, 128, 10);
    ctx.fillRect(0, 92, 128, 10);
    // Hazard warning diamond
    ctx.fillStyle = '#f5c518';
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
  dirt: createRetroTexture('#3e3428', '#524535', 'dirt'),
  stone: createRetroTexture('#3e3e46', '#2c2c34', 'stone'),
  wood: createRetroTexture('#543b24', '#3d2817', 'wood'),
  planks: createRetroTexture('#5e432a', '#48321e', 'planks'),
  roof: createRetroTexture('#3b2319', '#2b1810', 'roof'),
  crate: createRetroTexture('#7a5832', '#442d16', 'crate'),
  barrel: createRetroTexture('#a81a1a', '#3d0e0e', 'barrel')
};

export interface PlayerMeshParts {
  root: THREE.Group;
  body: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMesh: THREE.Group;
  muzzleFlash: THREE.Mesh;
  laserLine: THREE.Line;
  laserDot: THREE.Mesh;
}

export function createLeonMesh(): PlayerMeshParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x623e24, roughness: 0.82 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x22252c, roughness: 0.9 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xdfcba6, roughness: 0.95 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x252a33, roughness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe3b692, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x855e3a, roughness: 0.7 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.65 });

  // Sculpted upper torso (tapered chest)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.23, 0.56, 7), jacketMat);
  chest.position.y = 1.24;
  chest.scale.set(1.05, 1, 0.65);
  chest.castShadow = true;
  body.add(chest);

  // Inner dark shirt V-panel
  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.06), shirtMat);
  innerShirt.position.set(0, 1.25, 0.16);
  body.add(innerShirt);

  // Tactical belt + buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 8), leatherMat);
  belt.position.y = 0.93;
  belt.scale.set(1.02, 1, 0.68);
  body.add(belt);

  // Fur bomber collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.065, 6, 10), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.53;
  body.add(collar);

  // Neck + Sculpted Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.12, 6), skinMat);
  neck.position.y = 1.56;
  body.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.29), skinMat);
  head.position.y = 1.75;
  head.castShadow = true;
  body.add(head);

  // Leon's iconic parted hair
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.33), hairMat);
  hairTop.position.set(0, 1.89, -0.02);
  const hairSideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.26), hairMat);
  hairSideL.position.set(-0.14, 1.79, 0.01);
  const hairSideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.24), hairMat);
  hairSideR.position.set(0.14, 1.8, 0.01);
  body.add(hairTop, hairSideL, hairSideR);

  // Shoulder pads
  const lShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), jacketMat);
  lShoulder.position.set(-0.33, 1.44, 0);
  const rShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), jacketMat);
  rShoulder.position.set(0.33, 1.44, 0);
  body.add(lShoulder, rShoulder);

  // Left arm
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.56, 6), jacketMat);
  leftArm.position.set(-0.36, 1.18, 0.08);
  leftArm.rotation.x = -0.38;
  body.add(leftArm);

  // Right arm (aiming pivot)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.42, 0.04);
  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.54, 6), jacketMat);
  armMesh.position.set(0, -0.18, 0.16);
  armMesh.rotation.x = Math.PI / 2;
  rightArm.add(armMesh);
  body.add(rightArm);

  // Weapon container
  const weaponMesh = new THREE.Group();
  weaponMesh.position.set(0, -0.16, 0.44);
  rightArm.add(weaponMesh);

  // Muzzle flash
  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd24c })
  );
  muzzleFlash.position.set(0, 0.04, 0.5);
  muzzleFlash.visible = false;
  weaponMesh.add(muzzleFlash);

  // Laser sight
  const laserGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 20)
  ]);
  const laserMat = new THREE.LineBasicMaterial({ color: 0xff1e1e, transparent: true, opacity: 0.82 });
  const laserLine = new THREE.Line(laserGeo, laserMat);
  laserLine.visible = false;
  root.add(laserLine);

  const laserDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  laserDot.visible = false;
  root.add(laserDot);

  // Articulated Legs with holster & combat boots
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
  const savedFlash = container.children.find(
    (c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.OctahedronGeometry
  );
  container.clear();
  if (savedFlash) container.add(savedFlash);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x2d3038, metalness: 0.6, roughness: 0.35 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xc8cfd8, metalness: 0.75, roughness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.8 });

  if (weaponId === 'handgun') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.28), silverMat);
    slide.position.set(0, 0.03, 0.1);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.08), metalMat);
    grip.position.set(0, -0.05, 0.0);
    container.add(slide, grip);
  } else if (weaponId === 'shotgun') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.24);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 0.24), woodMat);
    pump.position.set(0, 0.01, 0.26);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.3), woodMat);
    stock.position.set(0, 0.0, -0.15);
    container.add(barrel, pump, stock);
  } else if (weaponId === 'tmp') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.36), metalMat);
    body.position.set(0, 0.02, 0.12);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.055), metalMat);
    mag.position.set(0, -0.11, 0.16);
    container.add(body, mag);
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
  } else if (weaponId === 'magnum') {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.4), silverMat);
    barrel.position.set(0, 0.04, 0.18);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), silverMat);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(0, 0.03, 0.04);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.08), woodMat);
    grip.position.set(0, -0.05, -0.02);
    container.add(barrel, cyl, grip);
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

  const scale = type === 'garrador' ? 1.35 : type === 'chainsaw' ? 1.15 : 1.0;
  root.scale.setScalar(scale);

  const shirtColor =
    type === 'ganado' ? 0x5c4f3e :
    type === 'zealot' ? 0x1c1424 :
    type === 'chainsaw' ? 0x3b281e :
    0x3a3a44;

  const pantsColor = type === 'zealot' ? 0x160f1c : 0x26211c;
  const skinColor = type === 'chainsaw' ? 0x997c56 : 0xa18f7e;

  const torsoMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.9 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.92 });
  const headMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.85 });

  // Tapered hunched torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.23, 0.72, 7), torsoMat);
  torso.position.y = 1.18;
  torso.scale.set(1.05, 1, 0.7);
  torso.castShadow = true;
  torso.userData = { enemyId, hitbox: 'body' };
  body.add(torso);

  // Bloodied apron / cultist sash
  if (type === 'chainsaw') {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.72, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x4f1717, roughness: 0.95 })
    );
    apron.position.set(0, 1.04, 0.19);
    body.add(apron);
  } else if (type === 'zealot') {
    const sash = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.75, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x7d141c, roughness: 0.8 })
    );
    sash.position.set(0, 1.12, 0.19);
    body.add(sash);
  }

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.35, 0.32), headMat);
  head.position.set(0, 1.72, 0.04);
  head.castShadow = true;
  head.userData = { enemyId, hitbox: 'head' };
  body.add(head);

  if (type !== 'chainsaw') {
    const eyeMat = new THREE.MeshBasicMaterial({ color: type === 'garrador' ? 0xffaa00 : 0xff2626 });
    const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.05), eyeMat);
    lEye.position.set(-0.075, 0.02, 0.155);
    const rEye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.05), eyeMat);
    rEye.position.set(0.075, 0.02, 0.155);
    head.add(lEye, rEye);
  }

  if (type === 'zealot') {
    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.52, 6),
      new THREE.MeshStandardMaterial({ color: 0x24132b, roughness: 0.9 })
    );
    hood.position.set(0, 0.16, -0.02);
    head.add(hood);
  } else if (type === 'chainsaw') {
    const rope = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.035, 6, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b2212 })
    );
    rope.rotation.x = Math.PI / 2;
    rope.position.y = -0.15;
    const eyeHole = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0x0a0505 }));
    eyeHole.position.set(-0.07, 0.03, 0.16);
    head.add(rope, eyeHole);
  } else if (type === 'garrador') {
    const helm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.22, 0.4, 7),
      new THREE.MeshStandardMaterial({ color: 0x626973, metalness: 0.7, roughness: 0.35 })
    );
    head.add(helm);
    // Glowing weakspot Plagas on back
    const plaga = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: 0xff2b4a })
    );
    plaga.position.set(0, 1.28, -0.25);
    plaga.userData = { enemyId, hitbox: 'head' };
    body.add(plaga);
  }

  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.56, 6), torsoMat);
  leftArm.position.set(-0.36, 1.22, 0.14);
  leftArm.rotation.x = -0.95;
  leftArm.userData = { enemyId, hitbox: 'body' };
  body.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.56, 6), torsoMat);
  rightArm.position.set(0.36, 1.22, 0.14);
  rightArm.rotation.x = -0.95;
  rightArm.userData = { enemyId, hitbox: 'body' };
  body.add(rightArm);

  if (type === 'chainsaw') {
    const sawBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.38),
      new THREE.MeshStandardMaterial({ color: 0xd43a1c, roughness: 0.5 })
    );
    sawBody.position.set(0, -0.28, 0.2);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.13, 0.75),
      new THREE.MeshStandardMaterial({ color: 0xc2cbd4, metalness: 0.75, roughness: 0.3 })
    );
    blade.position.set(0, -0.28, 0.72);
    rightArm.add(sawBody, blade);
  } else if (type === 'garrador') {
    const clawMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e8, metalness: 0.85, roughness: 0.2 });
    for (const offset of [-0.055, 0, 0.055]) {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.75), clawMat);
      c1.position.set(offset, -0.28, 0.4);
      rightArm.add(c1);
      leftArm.add(c1.clone());
    }
  } else {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.65, 5),
      new THREE.MeshStandardMaterial({ color: 0x4d3119 })
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, -0.26, 0.25);
    const axeHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.18, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x8a9096, metalness: 0.6 })
    );
    axeHead.position.set(0, -0.26, 0.52);
    rightArm.add(handle, axeHead);
  }

  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.8, 6), pantsMat);
  leftLeg.position.set(-0.14, 0.42, 0);
  leftLeg.userData = { enemyId, hitbox: 'legs' };
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.8, 6), pantsMat);
  rightLeg.position.set(0.14, 0.42, 0);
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
  const geo = new THREE.BoxGeometry(1.12, 1.12, 1.12);
  const mat = new THREE.MeshStandardMaterial({ map: TEXTURES.crate, roughness: 0.9 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createBarrelMesh(): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.46, 0.46, 1.32, 12);
  const mat = new THREE.MeshStandardMaterial({ map: TEXTURES.barrel, roughness: 0.55, metalness: 0.35 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Classic RE4 glowing loot drops with vertical light pillar & recognizable 3D silhouette
 */
export function createPickupMesh(type: PickupType): THREE.Group {
  const g = new THREE.Group();
  let color = 0xffd700;
  if (type === 'herb') color = 0x32e655;
  else if (type.startsWith('ammo_')) color = 0x459bff;
  else if (type === 'time_bonus') color = 0xffaa00;
  else if (type === 'treasure') color = 0xff3b7d;
  else if (type === 'key_item') color = 0x3bf0ff;

  // Vertical glowing RE4 loot beacon beam
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.24, 2.2, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  beam.position.y = 1.1;
  g.add(beam);

  // Ground glow ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.42, 14),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);

  // Recognizable 3D model
  const itemGroup = new THREE.Group();
  itemGroup.position.y = 0.42;
  if (type === 'herb') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.16, 6), new THREE.MeshStandardMaterial({ color: 0x6b4428 }));
    itemGroup.add(pot);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2ce04b, emissive: 0x0a3812 });
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 4), leafMat);
      leaf.position.set(Math.cos((i * Math.PI) / 2) * 0.08, 0.16, Math.sin((i * Math.PI) / 2) * 0.08);
      leaf.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.35;
      itemGroup.add(leaf);
    }
  } else if (type === 'pesetas') {
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.85, roughness: 0.25, emissive: 0x3b2c00 });
    for (let i = 0; i < 3; i++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 10), coinMat);
      coin.position.set(i * 0.04 - 0.04, i * 0.06, 0);
      itemGroup.add(coin);
    }
  } else if (type === 'treasure' || type === 'key_item') {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, metalness: 0.4, roughness: 0.15 })
    );
    itemGroup.add(gem);
  } else {
    // Ammo box
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.24, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x26354a, roughness: 0.6 })
    );
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.07, 0.25),
      new THREE.MeshBasicMaterial({ color })
    );
    itemGroup.add(box, stripe);
  }
  g.add(itemGroup);
  return g;
}

/**
 * Enterable RE4 Village Cabin with open doorway, interior wood floor, walls, roof & lantern
 */
export function createEnterableCabinMesh(width = 7.2, depth = 6.4, height = 3.6): THREE.Group {
  const cabin = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: TEXTURES.wood, roughness: 0.92 });
  const floorMat = new THREE.MeshStandardMaterial({ map: TEXTURES.planks, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ map: TEXTURES.roof, roughness: 0.95 });

  // Slightly raised wood floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), floorMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  cabin.add(floor);

  const t = 0.28;
  // Back wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, t), wallMat);
  backWall.position.set(0, height / 2, -depth / 2 + t / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  cabin.add(backWall);

  // Left & Right walls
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

  // Front wall split for doorway (doorway width = 2.2)
  const sideW = (width - 2.2) / 2;
  const frontL = new THREE.Mesh(new THREE.BoxGeometry(sideW, height, t), wallMat);
  frontL.position.set(-width / 2 + sideW / 2, height / 2, depth / 2 - t / 2);
  const frontR = new THREE.Mesh(new THREE.BoxGeometry(sideW, height, t), wallMat);
  frontR.position.set(width / 2 - sideW / 2, height / 2, depth / 2 - t / 2);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, t), wallMat);
  lintel.position.set(0, height - 0.425, depth / 2 - t / 2);
  cabin.add(frontL, frontR, lintel);

  // Sloped roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(width, depth) * 0.82, 2.2, 4), roofMat);
  roof.position.y = height + 1.05;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  cabin.add(roof);

  // Interior warm lantern light
  const lamp = new THREE.PointLight(0xff9c42, 1.6, 11);
  lamp.position.set(0, height - 0.6, 0);
  cabin.add(lamp);

  return cabin;
}

/**
 * Classic Resident Evil Typewriter Save Point on a wooden table
 */
export function createTypewriterMesh(): THREE.Group {
  const g = new THREE.Group();
  const tableMat = new THREE.MeshStandardMaterial({ map: TEXTURES.wood, roughness: 0.85 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1d1f24, metalness: 0.55, roughness: 0.35 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf0e8d4, roughness: 0.9 });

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

  // Typewriter chassis
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.42), bodyMat);
  base.position.set(0, 1.0, 0);
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8), bodyMat);
  roller.rotation.z = Math.PI / 2;
  roller.position.set(0, 1.14, -0.1);
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.02), paperMat);
  paper.position.set(0, 1.24, -0.12);
  paper.rotation.x = -0.25;
  g.add(base, roller, paper);

  // Subtle green save glow beacon
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x4cff7b })
  );
  glow.position.set(0.38, 1.05, 0.15);
  g.add(glow);

  return g;
}

/**
 * Ancient Puzzle Pedestal (Emblem / Altar / Bell Lock)
 */
export function createPuzzlePedestalMesh(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: TEXTURES.stone, roughness: 0.92 });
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

  const light = new THREE.PointLight(0x3bf0ff, 1.3, 9);
  light.position.y = 2.2;

  g.add(base, pillar, crystal, light);
  return g;
}

/**
 * Glowing Lore Note on wooden stand
 */
export function createLoreNoteMesh(): THREE.Group {
  const g = new THREE.Group();
  const paper = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.03, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xf2e4bc, emissive: 0x4a3b14 })
  );
  paper.position.y = 0.92;
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.9, 0.75),
    new THREE.MeshStandardMaterial({ map: TEXTURES.wood, roughness: 0.9 })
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

/**
 * Gnarled Dead Village Tree for RE4 atmosphere
 */
export function createDeadTreeMesh(): THREE.Group {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x2b2017, roughness: 0.96 });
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
