import * as THREE from 'three';
import { EnemyType, WeaponId } from '../types/game';

export interface HumanoidJoints {
  root: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  neck: THREE.Group;
  head: THREE.Mesh;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  handMount: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
}

export interface LeonRig extends HumanoidJoints {
  weaponMesh: THREE.Group;
  pumpMesh: THREE.Object3D | null;
  knifeMesh: THREE.Group;
  slashArc: THREE.Mesh;
  muzzleTip: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  laserLine: THREE.Line;
  laserDot: THREE.Mesh;
}

export type EnemyWeaponStyle = 'axe' | 'pitchfork' | 'sickle' | 'chainsaw' | 'claws' | 'mace';

export interface EnemyRig extends HumanoidJoints {
  hitboxes: THREE.Object3D[];
  weaponStyle: EnemyWeaponStyle;
  plagaMesh?: THREE.Mesh;
  chainsawChain?: THREE.Mesh;
}

function makeCapsuleSegment(
  topR: number,
  botR: number,
  len: number,
  mat: THREE.Material,
  jointMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const joint = new THREE.Mesh(new THREE.SphereGeometry(topR * 0.98, 8, 6), jointMat ?? mat);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, len, 8), mat);
  shaft.position.y = -len / 2;
  shaft.castShadow = true;
  g.add(joint, shaft);
  return g;
}

function addFacialFeatures(
  head: THREE.Mesh,
  skinMat: THREE.Material,
  eyeColor: number,
  browColor: number,
  glowingEyes = false
): void {
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.075, 0.055), skinMat);
  nose.position.set(0, -0.01, 0.145);
  head.add(nose);

  const eyeMat = glowingEyes
    ? new THREE.MeshBasicMaterial({ color: eyeColor })
    : new THREE.MeshStandardMaterial({ color: eyeColor, roughness: 0.3 });
  const browMat = new THREE.MeshStandardMaterial({ color: browColor, roughness: 0.8 });

  for (const sx of [-0.062, 0.062]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.028, 0.03), eyeMat);
    eye.position.set(sx, 0.025, 0.135);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.018, 0.035), browMat);
    brow.position.set(sx, 0.052, 0.138);
    brow.rotation.z = sx < 0 ? -0.12 : 0.12;
    head.add(eye, brow);
  }
}

export function createLeonRig(): LeonRig {
  const root = new THREE.Group();

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.78 });
  const jacketDarkMat = new THREE.MeshStandardMaterial({ color: 0x52341e, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x232730, roughness: 0.88 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xead8b5, roughness: 0.92 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2d3340, roughness: 0.84 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xebc0a0, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x8f6640, roughness: 0.62 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x1e1b19, roughness: 0.55 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: 0xc8b88a, metalness: 0.7, roughness: 0.3 });

  // 1. Pelvis (y = 0.92)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  root.add(pelvis);

  const hipsMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.175, 0.18, 8), pantsMat);
  hipsMesh.scale.set(1.12, 1, 0.78);
  hipsMesh.castShadow = true;
  pelvis.add(hipsMesh);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.075, 10), leatherMat);
  belt.position.y = 0.055;
  belt.scale.set(1.12, 1, 0.8);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.04), buckleMat);
  buckle.position.set(0, 0.055, 0.165);
  // Ammo pouches on belt
  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.06), leatherMat);
  pouchL.position.set(0.18, 0.05, 0.08);
  const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.06), leatherMat);
  pouchR.position.set(-0.18, 0.05, -0.08);
  pelvis.add(belt, buckle, pouchL, pouchR);

  // 2. Spine / Chest (pivots at waist)
  const spine = new THREE.Group();
  spine.position.set(0, 0.08, 0);
  pelvis.add(spine);

  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.24, 8), jacketDarkMat);
  abdomen.position.y = 0.12;
  abdomen.scale.set(1.08, 1, 0.74);
  abdomen.castShadow = true;
  spine.add(abdomen);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.34, 9), jacketMat);
  chest.position.y = 0.36;
  chest.scale.set(1.14, 1, 0.76);
  chest.castShadow = true;
  spine.add(chest);

  // Inner tactical shirt + jacket shearling lapels + chest knife sheath
  const shirtPanel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, 0.04), shirtMat);
  shirtPanel.position.set(0, 0.33, 0.185);
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.05), collarMat);
  lapelL.position.set(0.09, 0.36, 0.195);
  lapelL.rotation.z = 0.14;
  const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.05), collarMat);
  lapelR.position.set(-0.09, 0.36, 0.195);
  lapelR.rotation.z = -0.14;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.058, 7, 12), collarMat);
  collar.rotation.x = Math.PI / 2 + 0.1;
  collar.position.set(0, 0.53, -0.01);
  spine.add(shirtPanel, lapelL, lapelR, collar);

  // 3. Neck & Sculpted Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.54, 0);
  spine.add(neck);

  const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.12, 8), skinMat);
  neckCyl.position.y = 0.05;
  neck.add(neckCyl);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.27, 0.26), skinMat);
  head.position.set(0, 0.21, 0.01);
  head.castShadow = true;
  // Jawline taper
  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.085, 0.1, 6), skinMat);
  jaw.position.set(0, -0.11, 0.01);
  head.add(jaw);
  addFacialFeatures(head, skinMat, 0x2c4a63, 0x5c3e24, false);

  // Layered Leon Curtain Bangs & Hair
  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.155, 8, 7), hairMat);
  hairCrown.position.set(0, 0.08, -0.015);
  hairCrown.scale.set(0.95, 0.85, 1.02);
  const bangL = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 5), hairMat);
  bangL.position.set(0.085, 0.03, 0.11);
  bangL.rotation.set(Math.PI - 0.25, 0, -0.22);
  const bangR = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 5), hairMat);
  bangR.position.set(-0.08, 0.02, 0.115);
  bangR.rotation.set(Math.PI - 0.22, 0, 0.2);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.1), hairMat);
  hairBack.position.set(0, 0.0, -0.1);
  head.add(hairCrown, bangL, bangR, hairBack);
  neck.add(head);

  // 4. Left Arm (+X is character's anatomical LEFT when facing +Z!)
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0.29, 0.47, 0);
  spine.add(leftShoulder);
  leftShoulder.add(makeCapsuleSegment(0.082, 0.068, 0.28, jacketMat));

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.28, 0);
  leftShoulder.add(leftElbow);
  leftElbow.add(makeCapsuleSegment(0.066, 0.054, 0.25, jacketDarkMat, collarMat));

  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.095), leatherMat);
  lGlove.position.set(0, -0.26, 0.015);
  const lFingers = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.045, 0.065), skinMat);
  lFingers.position.set(0, -0.31, 0.02);
  leftElbow.add(lGlove, lFingers);

  // 5. Right Arm (-X is character's anatomical RIGHT — aligns with right-shoulder camera!)
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(-0.29, 0.47, 0);
  spine.add(rightShoulder);
  rightShoulder.add(makeCapsuleSegment(0.082, 0.068, 0.28, jacketMat));

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.28, 0);
  rightShoulder.add(rightElbow);
  rightElbow.add(makeCapsuleSegment(0.066, 0.054, 0.25, jacketDarkMat, collarMat));

  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.095), leatherMat);
  rGlove.position.set(0, -0.26, 0.015);
  rightElbow.add(rGlove);

  // Hand weapon mount (barrel +Z aligns along forearm -Y when rotation.x = +PI/2)
  const handMount = new THREE.Group();
  handMount.position.set(0, -0.27, 0.02);
  handMount.rotation.x = Math.PI / 2;
  rightElbow.add(handMount);

  const weaponMesh = new THREE.Group();
  handMount.add(weaponMesh);

  // Combat Knife (shown during knife slash!)
  const knifeMesh = new THREE.Group();
  const kGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), leatherMat);
  kGrip.rotation.x = Math.PI / 2;
  const kBlade = new THREE.Mesh(
    new THREE.ConeGeometry(0.028, 0.28, 4),
    new THREE.MeshStandardMaterial({ color: 0xe6eef5, metalness: 0.85, roughness: 0.15 })
  );
  kBlade.rotation.x = Math.PI / 2;
  kBlade.position.z = 0.19;
  knifeMesh.add(kGrip, kBlade);
  knifeMesh.visible = false;
  handMount.add(knifeMesh);

  // Knife slash arc visual effect attached to spine
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 1.05, 14, 1, -0.9, 1.8),
    new THREE.MeshBasicMaterial({
      color: 0xdff4ff,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  slashArc.rotation.x = Math.PI / 2;
  slashArc.position.set(0, 0.35, 0.55);
  slashArc.visible = false;
  spine.add(slashArc);

  const muzzleTip = new THREE.Object3D();
  muzzleTip.position.set(0, 0.04, 0.3);
  weaponMesh.add(muzzleTip);

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.15, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd859 })
  );
  muzzleFlash.visible = false;
  muzzleTip.add(muzzleFlash);

  // Laser sight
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
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  laserDot.visible = false;
  root.add(laserDot);

  // 6. Articulated Legs (Hip -> Knee -> Ankle -> Boot)
  const buildLeg = (xPos: number, withHolster: boolean) => {
    const hip = new THREE.Group();
    hip.position.set(xPos, -0.02, 0);
    pelvis.add(hip);
    hip.add(makeCapsuleSegment(0.102, 0.084, 0.43, pantsMat));

    if (withHolster) {
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.094, 0.04, 8), leatherMat);
      strap.position.y = -0.18;
      const holster = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.17, 0.11), leatherMat);
      holster.position.set(-0.095, -0.19, 0.02);
      hip.add(strap, holster);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);
    knee.add(makeCapsuleSegment(0.08, 0.066, 0.39, pantsMat, leatherMat));

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.39, 0);
    knee.add(ankle);

    const bootAnkle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.11, 8), leatherMat);
    bootAnkle.position.y = -0.03;
    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.09, 0.25), leatherMat);
    bootFoot.position.set(0, -0.06, 0.045);
    bootFoot.castShadow = true;
    ankle.add(bootAnkle, bootFoot);

    return { hip, knee, ankle };
  };

  const lLeg = buildLeg(0.115, false);
  const rLeg = buildLeg(-0.115, true);

  const rig: LeonRig = {
    root,
    pelvis,
    spine,
    neck,
    head,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    handMount,
    leftHip: lLeg.hip,
    leftKnee: lLeg.knee,
    leftAnkle: lLeg.ankle,
    rightHip: rLeg.hip,
    rightKnee: rLeg.knee,
    rightAnkle: rLeg.ankle,
    weaponMesh,
    pumpMesh: null,
    knifeMesh,
    slashArc,
    muzzleTip,
    muzzleFlash,
    laserLine,
    laserDot
  };

  equipLeonWeaponMesh(rig, 'handgun');
  return rig;
}

export function equipLeonWeaponMesh(rig: LeonRig, weaponId: WeaponId): void {
  const container = rig.weaponMesh;
  const toRemove = container.children.filter((c) => c !== rig.muzzleTip);
  for (const c of toRemove) container.remove(c);
  rig.pumpMesh = null;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x323640, metalness: 0.65, roughness: 0.32 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe4, metalness: 0.8, roughness: 0.22 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4220, roughness: 0.78 });

  if (weaponId === 'handgun') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.05, 0.24), metalMat);
    frame.position.set(0, 0.015, 0.1);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.055, 0.26), silverMat);
    slide.position.set(0, 0.05, 0.11);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.13, 0.075), metalMat);
    grip.position.set(0, -0.05, 0.01);
    grip.rotation.x = -0.2;
    container.add(frame, slide, grip);
    rig.muzzleTip.position.set(0, 0.05, 0.26);
  } else if (weaponId === 'shotgun') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.74, 8), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.28);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), metalMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.02, 0.22);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.22, 8), woodMat);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, 0.018, 0.3);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.3), woodMat);
    stock.position.set(0, -0.01, -0.14);
    stock.rotation.x = -0.12;
    container.add(barrel, tube, pump, stock);
    rig.pumpMesh = pump;
    rig.muzzleTip.position.set(0, 0.055, 0.66);
  } else if (weaponId === 'tmp') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.36), metalMat);
    body.position.set(0, 0.03, 0.13);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.05), metalMat);
    mag.position.set(0, -0.1, 0.18);
    const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.11, 6), metalMat);
    foregrip.position.set(0, -0.05, 0.27);
    container.add(body, mag, foregrip);
    rig.muzzleTip.position.set(0, 0.04, 0.34);
  } else if (weaponId === 'rifle') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.9, 8), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.34);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.48), woodMat);
    body.position.set(0, 0.01, 0.04);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.28, 8), metalMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.11, 0.16);
    container.add(barrel, body, scope);
    rig.muzzleTip.position.set(0, 0.045, 0.8);
  } else if (weaponId === 'magnum') {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.4), silverMat);
    barrel.position.set(0, 0.05, 0.18);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.1, 8), silverMat);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(0, 0.035, 0.04);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.14, 0.08), woodMat);
    grip.position.set(0, -0.05, -0.02);
    grip.rotation.x = -0.22;
    container.add(barrel, cyl, grip);
    rig.muzzleTip.position.set(0, 0.05, 0.4);
  }
}

export function createEnemyRig(type: EnemyType, enemyId: number, variantSeed = 0): EnemyRig {
  const root = new THREE.Group();
  const scale = type === 'garrador' ? 1.32 : type === 'chainsaw' ? 1.12 : 0.96 + (variantSeed % 3) * 0.045;
  root.scale.setScalar(scale);

  const ganadoShirts = [0x6e5d49, 0x525c47, 0x786855, 0x5e493d];
  const shirtColor =
    type === 'ganado'
      ? ganadoShirts[variantSeed % ganadoShirts.length]
      : type === 'zealot'
        ? 0x261a33
        : type === 'chainsaw'
          ? 0x4f3528
          : 0x4b4c59;

  const pantsColor = type === 'zealot' ? 0x1d1426 : 0x332b24;
  const skinColor = type === 'chainsaw' ? 0xb5956c : 0xbba490;

  const torsoMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.88 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.82 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1c1815, roughness: 0.85 });

  const hitboxes: THREE.Object3D[] = [];

  // 1. Pelvis
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.9, 0);
  root.add(pelvis);

  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.18, 8), pantsMat);
  hips.scale.set(1.1, 1, 0.78);
  hips.userData = { enemyId, hitbox: 'body' };
  pelvis.add(hips);
  hitboxes.push(hips);

  // Zealot robe skirt
  if (type === 'zealot') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.32, 0.62, 8), torsoMat);
    skirt.position.y = -0.32;
    pelvis.add(skirt);
  }

  // 2. Spine
  const spine = new THREE.Group();
  spine.position.set(0, 0.07, 0);
  pelvis.add(spine);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.52, 8), torsoMat);
  torso.position.y = 0.26;
  torso.scale.set(1.12, 1, 0.75);
  torso.castShadow = true;
  torso.userData = { enemyId, hitbox: 'body' };
  spine.add(torso);
  hitboxes.push(torso);

  let plagaMesh: THREE.Mesh | undefined;

  if (type === 'chainsaw') {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.62, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x6e1b1b, roughness: 0.92 })
    );
    apron.position.set(0, 0.18, 0.19);
    spine.add(apron);
  } else if (type === 'zealot') {
    const sash = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.65, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x9e1924, roughness: 0.78 })
    );
    sash.position.set(0, 0.22, 0.19);
    spine.add(sash);
  } else if (type === 'garrador') {
    // Pauldrons + Glowing Plagas Weakspot on Spine!
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x6c7380, metalness: 0.75, roughness: 0.32 });
    const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), armorMat);
    pauldronL.position.set(0.32, 0.48, 0);
    const pauldronR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), armorMat);
    pauldronR.position.set(-0.32, 0.48, 0);
    spine.add(pauldronL, pauldronR);

    plagaMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.23, 1),
      new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xcc0a28, roughness: 0.3 })
    );
    plagaMesh.position.set(0, 0.32, -0.24);
    plagaMesh.userData = { enemyId, hitbox: 'head' };
    spine.add(plagaMesh);
    hitboxes.push(plagaMesh);
  } else if (variantSeed % 2 === 0) {
    // Villager suspenders / vest detail
    const vest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.278, 0.22, 0.44, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b2f25, roughness: 0.92 })
    );
    vest.position.y = 0.25;
    vest.scale.set(1.13, 1, 0.77);
    spine.add(vest);
  }

  // 3. Neck & Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.52, 0);
  spine.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.27), skinMat);
  head.position.set(0, 0.18, 0.02);
  head.castShadow = true;
  head.userData = { enemyId, hitbox: 'head' };
  neck.add(head);
  hitboxes.push(head);

  if (type === 'chainsaw') {
    const sackMat = new THREE.MeshStandardMaterial({ color: 0x9e8058, roughness: 0.95 });
    head.material = sackMat;
    const rope = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.032, 6, 9),
      new THREE.MeshStandardMaterial({ color: 0x4a2c18 })
    );
    rope.rotation.x = Math.PI / 2;
    rope.position.y = -0.13;
    const eyeHoleL = new THREE.Mesh(new THREE.CircleGeometry(0.036, 7), new THREE.MeshBasicMaterial({ color: 0x0a0404 }));
    eyeHoleL.position.set(0.055, 0.02, 0.138);
    const eyeHoleR = new THREE.Mesh(new THREE.CircleGeometry(0.03, 7), new THREE.MeshBasicMaterial({ color: 0xff2200 }));
    eyeHoleR.position.set(-0.055, 0.02, 0.138);
    head.add(rope, eyeHoleL, eyeHoleR);
  } else if (type === 'garrador') {
    const helm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.19, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0x767e8a, metalness: 0.72, roughness: 0.34 })
    );
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.08, 0.29),
      new THREE.MeshStandardMaterial({ color: 0x2b2e36, metalness: 0.8 })
    );
    visor.position.y = 0.03;
    head.add(helm, visor);
  } else {
    addFacialFeatures(head, skinMat, 0xff2b2b, 0x2b221a, true);
    if (type === 'zealot') {
      const hood = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.45, 7),
        new THREE.MeshStandardMaterial({ color: 0x2d1638, roughness: 0.9 })
      );
      hood.position.set(0, 0.14, -0.02);
      head.add(hood);
    } else if (variantSeed % 3 === 1) {
      // Villager flat cap / hat
      const hat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.19, 0.07, 8),
        new THREE.MeshStandardMaterial({ color: 0x2e261f, roughness: 0.92 })
      );
      hat.position.set(0, 0.16, 0.02);
      head.add(hat);
    }
  }

  // 4. Articulated Arms (Shoulder -> Elbow)
  const buildArm = (xPos: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xPos, 0.45, 0);
    spine.add(shoulder);
    const uSeg = makeCapsuleSegment(0.08, 0.066, 0.28, torsoMat);
    uSeg.children.forEach((c) => {
      c.userData = { enemyId, hitbox: 'body' };
      hitboxes.push(c);
    });
    shoulder.add(uSeg);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);
    const fSeg = makeCapsuleSegment(0.064, 0.052, 0.25, type === 'chainsaw' || type === 'garrador' ? skinMat : torsoMat);
    fSeg.children.forEach((c) => {
      c.userData = { enemyId, hitbox: 'body' };
      hitboxes.push(c);
    });
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), skinMat);
    hand.position.set(0, -0.26, 0.01);
    elbow.add(fSeg, hand);
    return { shoulder, elbow };
  };

  const lArm = buildArm(0.29);
  const rArm = buildArm(-0.29);

  const handMount = new THREE.Group();
  handMount.position.set(0, -0.26, 0.02);
  handMount.rotation.x = Math.PI / 2;
  rArm.elbow.add(handMount);

  // Varied Enemy Weapons!
  let weaponStyle: EnemyWeaponStyle = 'axe';
  let chainsawChain: THREE.Mesh | undefined;
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0xa4acb5, metalness: 0.68, roughness: 0.32 });

  if (type === 'chainsaw') {
    weaponStyle = 'chainsaw';
    const motor = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xe0421f, roughness: 0.45 })
    );
    motor.position.set(0.08, 0.02, 0.14);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.78), ironMat);
    bar.position.set(0.08, 0.02, 0.64);
    chainsawChain = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.14, 0.79),
      new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.8, wireframe: true })
    );
    chainsawChain.position.copy(bar.position);
    handMount.add(motor, bar, chainsawChain);
  } else if (type === 'garrador') {
    weaponStyle = 'claws';
    const clawMat = new THREE.MeshStandardMaterial({ color: 0xe6eef8, metalness: 0.88, roughness: 0.18 });
    for (const offset of [-0.045, 0, 0.045]) {
      const cR = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.72, 4), clawMat);
      cR.rotation.x = Math.PI / 2;
      cR.position.set(offset, 0, 0.36);
      handMount.add(cR);

      const cL = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.72, 4), clawMat);
      cL.position.set(offset, -0.6, 0.02);
      cL.rotation.x = Math.PI;
      lArm.elbow.add(cL);
    }
  } else if (type === 'zealot') {
    weaponStyle = 'mace';
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6), woodMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.26;
    const headBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), ironMat);
    headBall.position.z = 0.62;
    handMount.add(shaft, headBall);
  } else if (variantSeed % 3 === 1) {
    weaponStyle = 'pitchfork';
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.35, 6), woodMat);
    pole.rotation.x = Math.PI / 2;
    pole.position.z = 0.42;
    handMount.add(pole);
    for (const ox of [-0.07, 0, 0.07]) {
      const tine = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.28, 4), ironMat);
      tine.rotation.x = Math.PI / 2;
      tine.position.set(ox, 0, 1.2);
      handMount.add(tine);
    }
  } else if (variantSeed % 3 === 2) {
    weaponStyle = 'sickle';
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.35, 6), woodMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = 0.12;
    const curve = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 5, 10, Math.PI * 0.85), ironMat);
    curve.position.set(0, 0.06, 0.38);
    curve.rotation.y = Math.PI / 2;
    handMount.add(grip, curve);
  } else {
    weaponStyle = 'axe';
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.65, 6), woodMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.24;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.2, 0.16), ironMat);
    blade.position.set(0, -0.06, 0.5);
    handMount.add(shaft, blade);
  }

  // 5. Articulated Legs (Hip -> Knee -> Ankle)
  const buildLeg = (xPos: number) => {
    const hip = new THREE.Group();
    hip.position.set(xPos, -0.02, 0);
    pelvis.add(hip);
    const tSeg = makeCapsuleSegment(0.098, 0.08, 0.42, pantsMat);
    tSeg.children.forEach((c) => {
      c.userData = { enemyId, hitbox: 'legs' };
      hitboxes.push(c);
    });
    hip.add(tSeg);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);
    const cSeg = makeCapsuleSegment(0.078, 0.062, 0.39, pantsMat);
    cSeg.children.forEach((c) => {
      c.userData = { enemyId, hitbox: 'legs' };
      hitboxes.push(c);
    });
    knee.add(cSeg);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.39, 0);
    knee.add(ankle);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.24), bootMat);
    shoe.position.set(0, -0.05, 0.04);
    ankle.add(shoe);

    return { hip, knee, ankle };
  };

  const lLeg = buildLeg(0.115);
  const rLeg = buildLeg(-0.115);

  return {
    root,
    pelvis,
    spine,
    neck,
    head,
    leftShoulder: lArm.shoulder,
    leftElbow: lArm.elbow,
    rightShoulder: rArm.shoulder,
    rightElbow: rArm.elbow,
    handMount,
    leftHip: lLeg.hip,
    leftKnee: lLeg.knee,
    leftAnkle: lLeg.ankle,
    rightHip: rLeg.hip,
    rightKnee: rLeg.knee,
    rightAnkle: rLeg.ankle,
    hitboxes,
    weaponStyle,
    plagaMesh,
    chainsawChain
  };
}
