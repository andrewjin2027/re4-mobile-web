import * as THREE from 'three';
import { EnemyRig, HumanoidJoints, LeonRig } from '../assets/CharacterRigs';
import { EnemyType, WeaponId } from '../types/game';

export type DeathStyle = 'blowback' | 'crumple' | 'spin_fall';

export interface LeonAnimState {
  time: number;
  dt: number;
  moveSpeedRatio: number; // 0 = idle, 0.6 = walk, 1.0 = sprint
  strafeX: number; // -1..1
  moveForward: number; // -1..1
  walkPhase: number;
  aimBlend: number; // 0..1
  pitch: number;
  weaponId: WeaponId;
  recoil: number; // 0..1
  pumpTimer: number; // >0 after shotgun shot
  reloadTimer: number;
  reloadDuration: number;
  meleeTimer: number;
  meleeCombo: number; // 0 or 1 alternating slash
  kickTimer: number;
  hurtTimer: number;
  pickupTimer?: number;
}

function dampRot(
  obj: THREE.Object3D,
  tx: number,
  ty: number,
  tz: number,
  lambda: number,
  dt: number
): void {
  const k = 1 - Math.exp(-lambda * dt);
  obj.rotation.x = THREE.MathUtils.lerp(obj.rotation.x, tx, k);
  obj.rotation.y = THREE.MathUtils.lerp(obj.rotation.y, ty, k);
  obj.rotation.z = THREE.MathUtils.lerp(obj.rotation.z, tz, k);
}

function dampPosY(obj: THREE.Object3D, ty: number, lambda: number, dt: number): void {
  const k = 1 - Math.exp(-lambda * dt);
  obj.position.y = THREE.MathUtils.lerp(obj.position.y, ty, k);
}

/**
 * Natural 13-joint procedural animation for Leon S. Kennedy
 */
export function animateLeon(rig: LeonRig, s: LeonAnimState): void {
  const { dt, time, walkPhase, aimBlend, moveSpeedRatio } = s;
  const isLongGun = s.weaponId === 'shotgun' || s.weaponId === 'rifle' || s.weaponId === 'tmp';

  // Toggle knife vs gun visibility
  const inKnife = s.meleeTimer > 0;
  rig.knifeMesh.visible = inKnife;
  rig.slashArc.visible = inKnife && s.meleeTimer > 0.08 && s.meleeTimer < 0.28;
  rig.weaponMesh.visible = !inKnife;

  // Shotgun pump slide animation
  if (rig.pumpMesh) {
    if (s.pumpTimer > 0) {
      const p = Math.sin((1 - s.pumpTimer / 0.42) * Math.PI);
      rig.pumpMesh.position.z = 0.3 - p * 0.11;
    } else {
      rig.pumpMesh.position.z = 0.3;
    }
  }

  // 1. ROUNDHOUSE KICK (Full-body martial arts spin + chambered whip kick!)
  if (s.kickTimer > 0) {
    const prog = 1 - s.kickTimer / 0.45; // 0 -> 1
    const spin = prog * Math.PI * 2;
    rig.pelvis.position.y = 0.96 + Math.sin(prog * Math.PI) * 0.14;
    rig.pelvis.rotation.set(0.18 * Math.sin(prog * Math.PI), spin, 0.28 * Math.sin(prog * Math.PI));
    dampRot(rig.spine, -0.28, 0.25, 0.2, 24, dt);
    dampRot(rig.neck, 0.1, -0.2, 0, 24, dt);

    // Planted left pivot leg, whipping horizontal right kick leg!
    dampRot(rig.leftHip, -0.2, 0, 0.1, 24, dt);
    dampRot(rig.leftKnee, 0.35, 0, 0, 24, dt);
    const kickExtend = Math.sin(prog * Math.PI);
    dampRot(rig.rightHip, -1.45 * kickExtend, 0, -0.55 * kickExtend, 28, dt);
    dampRot(rig.rightKnee, (1 - kickExtend) * 1.35 + 0.08, 0, 0, 28, dt);

    // Guarded martial-arts arms
    dampRot(rig.leftShoulder, -0.9, 0, 0.45, 22, dt);
    dampRot(rig.leftElbow, -1.35, 0, 0, 22, dt);
    dampRot(rig.rightShoulder, -0.7, 0, -0.5, 22, dt);
    dampRot(rig.rightElbow, -1.25, 0, 0, 22, dt);
    return;
  }

  // 1b. ITEM PICKUP REACH-DOWN MOTION
  if (s.pickupTimer && s.pickupTimer > 0) {
    const prog = Math.sin((1 - s.pickupTimer / 0.28) * Math.PI);
    dampPosY(rig.pelvis, 0.92 - prog * 0.28, 26, dt);
    dampRot(rig.pelvis, 0.12 * prog, 0, 0, 24, dt);
    dampRot(rig.spine, 0.58 * prog, 0.15 * prog, 0, 26, dt);
    dampRot(rig.neck, 0.25 * prog, 0, 0, 24, dt);
    dampRot(rig.leftHip, -0.75 * prog, 0, 0.06, 26, dt);
    dampRot(rig.leftKnee, 0.95 * prog + 0.1, 0, 0, 26, dt);
    dampRot(rig.rightHip, -0.45 * prog, 0, -0.06, 26, dt);
    dampRot(rig.rightKnee, 0.85 * prog + 0.1, 0, 0, 26, dt);
    dampRot(rig.leftShoulder, -1.25 * prog, 0, -0.15 * prog, 28, dt);
    dampRot(rig.leftElbow, -0.25 * prog - 0.15, 0, 0, 28, dt);
    dampRot(rig.rightShoulder, -0.25, 0, -0.1, 22, dt);
    dampRot(rig.rightElbow, -0.65, 0, 0, 22, dt);
    return;
  }

  // 2. LOWER BODY: Natural 2-harmonic gait + knees/ankles + staggered aiming stance
  const breathe = Math.sin(time * 2.3);
  const strideAmp = THREE.MathUtils.lerp(0.68, 0.32, aimBlend) * moveSpeedRatio;
  const sinP = Math.sin(walkPhase);
  const cosP = Math.cos(walkPhase);

  // Double-frequency vertical hip bounce on each step + athletic crouch when aiming/sprinting
  const stepBounce = moveSpeedRatio > 0.05 ? Math.abs(sinP) * 0.055 * moveSpeedRatio : 0;
  const crouchDrop = aimBlend * 0.055 + (moveSpeedRatio > 0.8 ? 0.04 : 0);
  dampPosY(rig.pelvis, 0.92 + stepBounce - crouchDrop + breathe * 0.006, 18, dt);

  // Hip yaw & roll (contrapposto weight shift!)
  const aimHipYaw = isLongGun ? -0.34 : -0.18;
  const walkHipYaw = sinP * 0.11 * moveSpeedRatio;
  const walkHipRoll = cosP * 0.055 * moveSpeedRatio;
  dampRot(
    rig.pelvis,
    0,
    THREE.MathUtils.lerp(walkHipYaw, aimHipYaw + walkHipYaw * 0.4, aimBlend),
    walkHipRoll,
    16,
    dt
  );

  // Left & Right Leg kinematics (knees ONLY bend backward >= 0!)
  if (moveSpeedRatio > 0.04) {
    const dirSign = s.moveForward < -0.1 ? -1 : 1;
    const lHipX = -sinP * strideAmp * dirSign;
    const rHipX = sinP * strideAmp * dirSign;
    // Swing phase lifts knee high; stance phase has slight shock-absorption bend
    const lSwing = Math.max(0, -cosP * dirSign);
    const rSwing = Math.max(0, cosP * dirSign);
    const lKneeX = 0.1 + lSwing * 0.95 * moveSpeedRatio + aimBlend * 0.14;
    const rKneeX = 0.1 + rSwing * 0.95 * moveSpeedRatio + aimBlend * 0.16;

    const strafeRoll = s.strafeX * 0.18;
    dampRot(rig.leftHip, lHipX - aimBlend * 0.1, 0, 0.03 + strafeRoll, 20, dt);
    dampRot(rig.leftKnee, lKneeX, 0, 0, 22, dt);
    dampRot(rig.leftAnkle, -lHipX * 0.35 - lKneeX * 0.3, 0, 0, 20, dt);

    dampRot(rig.rightHip, rHipX + aimBlend * 0.12, 0, -0.03 + strafeRoll, 20, dt);
    dampRot(rig.rightKnee, rKneeX, 0, 0, 22, dt);
    dampRot(rig.rightAnkle, -rHipX * 0.35 - rKneeX * 0.3, 0, 0, 20, dt);
  } else {
    // Planted gunfighter / idle stance with subtle weight shift
    const idleShift = Math.sin(time * 1.1) * 0.025;
    dampRot(rig.leftHip, THREE.MathUtils.lerp(-0.06, -0.18, aimBlend), 0, 0.05 + idleShift, 14, dt);
    dampRot(rig.leftKnee, THREE.MathUtils.lerp(0.1, 0.24, aimBlend), 0, 0, 14, dt);
    dampRot(rig.leftAnkle, -0.06, 0, 0, 14, dt);

    dampRot(rig.rightHip, THREE.MathUtils.lerp(0.08, 0.22, aimBlend), 0, -0.06 + idleShift, 14, dt);
    dampRot(rig.rightKnee, THREE.MathUtils.lerp(0.12, 0.26, aimBlend), 0, 0, 14, dt);
    dampRot(rig.rightAnkle, -0.12, 0, 0, 14, dt);
  }

  // 3. SPINE & HEAD: Counter-rotation, sprint forward lean, hurt flinch & recoil!
  const hurtFlinch = s.hurtTimer > 0 ? -0.35 * (s.hurtTimer / 0.25) : 0;
  const sprintLean = moveSpeedRatio > 0.75 && aimBlend < 0.2 ? 0.22 : moveSpeedRatio * 0.08;
  const aimSpinePitch = -s.pitch * 0.35 + 0.06 - s.recoil * 0.14;
  const aimSpineYaw = isLongGun ? 0.34 : 0.2; // Counter-twists pelvis so chest faces target!

  let spinePitch = THREE.MathUtils.lerp(sprintLean + breathe * 0.018, aimSpinePitch, aimBlend) + hurtFlinch;
  let spineYaw = THREE.MathUtils.lerp(-walkHipYaw * 1.3, aimSpineYaw, aimBlend);
  let spineRoll = -walkHipRoll * 0.8;

  // 4. UPPER BODY ARMS: Melee Combo / Reload / Two-Handed Aim / Natural Walk Swing
  if (inKnife) {
    // Crisp 2-hit alternating diagonal combat knife slash!
    const t = 1 - s.meleeTimer / 0.32; // 0 -> 1
    const swing = Math.sin(t * Math.PI);
    const dir = s.meleeCombo % 2 === 0 ? 1 : -1;
    rig.slashArc.rotation.z = dir > 0 ? -0.3 + t * 1.2 : 2.8 - t * 1.2;

    spinePitch += 0.18 * swing;
    spineYaw += dir * (-0.35 + t * 0.85);
    dampRot(rig.spine, spinePitch, spineYaw, spineRoll, 26, dt);
    dampRot(rig.neck, -0.08, -spineYaw * 0.45, 0, 22, dt);

    dampRot(rig.rightShoulder, -1.35, dir * (0.65 - t * 1.55), -0.35, 30, dt);
    dampRot(rig.rightElbow, -0.45 + 0.25 * swing, 0, 0, 30, dt);
    dampRot(rig.handMount, Math.PI / 2 + 0.2, 0, dir * 0.6, 30, dt);

    dampRot(rig.leftShoulder, -0.55, 0, 0.32, 20, dt);
    dampRot(rig.leftElbow, -1.15, 0, 0, 20, dt);
    return;
  }

  dampRot(rig.spine, spinePitch, spineYaw, spineRoll, 18, dt);

  // Head tracks aim pitch & cheek-welds on rifles!
  const aimHeadPitch = -s.pitch * 0.55 + (isLongGun ? 0.12 : 0.04);
  const aimHeadRoll = isLongGun ? -0.14 : -0.04;
  dampRot(
    rig.neck,
    THREE.MathUtils.lerp(-sprintLean * 0.5 + breathe * 0.015, aimHeadPitch, aimBlend),
    THREE.MathUtils.lerp(Math.sin(time * 0.7) * 0.06, -0.02, aimBlend),
    THREE.MathUtils.lerp(0, aimHeadRoll, aimBlend),
    18,
    dt
  );

  if (s.reloadTimer > 0) {
    // Authentic magazine swap / shell-loading hand choreography!
    const prog = 1 - s.reloadTimer / Math.max(0.2, s.reloadDuration);
    const magTap = Math.sin(prog * Math.PI * 2);
    dampRot(rig.rightShoulder, -0.85 + magTap * 0.08, 0.28, -0.12, 18, dt);
    dampRot(rig.rightElbow, -1.05, 0, 0, 18, dt);
    dampRot(rig.handMount, Math.PI / 2 + 0.45, 0, 0.35, 18, dt);

    // Left hand reaches down to ammo belt pouch (prog < 0.35) then inserts mag into gun!
    if (prog < 0.35) {
      dampRot(rig.leftShoulder, 0.15, 0, 0.18, 18, dt);
      dampRot(rig.leftElbow, -0.95, 0, 0, 18, dt);
    } else {
      dampRot(rig.leftShoulder, -0.95 - magTap * 0.12, -0.45, -0.42, 20, dt);
      dampRot(rig.leftElbow, -1.15 + magTap * 0.15, 0, 0, 20, dt);
    }
    return;
  }

  // Subtle classic RE4 laser-sight hand tremor
  const tremorX = Math.sin(time * 5.7) * 0.008 + Math.cos(time * 11.3) * 0.004;
  const tremorY = Math.cos(time * 4.9) * 0.007;

  // Walk/Sprint natural bent-elbow arm swing vs Two-Handed Aiming Grip!
  const armSwing = sinP * (moveSpeedRatio > 0.75 ? 0.62 : 0.38) * moveSpeedRatio;
  const walkLShoulderX = armSwing - 0.12;
  const walkLElbowX = -0.35 - Math.max(0, -armSwing) * 0.55 - (moveSpeedRatio > 0.75 ? 0.45 : 0);

  // Low-ready tactical gun carry when exploring (bent right elbow, gun pointed safely forward-down)
  const walkRShoulderX = -0.28 - armSwing * 0.45;
  const walkRElbowX = -0.68 - (moveSpeedRatio > 0.75 ? 0.35 : 0) + breathe * 0.03;

  if (isLongGun) {
    // Shotgun / Rifle / TMP Shoulder Stock Grip + Left-hand Forend Pump Support!
    const recoilPitch = s.recoil * 0.26;
    const pumpPull = s.pumpTimer > 0 ? Math.sin((1 - s.pumpTimer / 0.42) * Math.PI) * 0.24 : 0;

    const aimRShoulderX = -1.15 - s.pitch * 0.65 - recoilPitch + tremorX;
    const aimRElbowX = -0.58 - recoilPitch * 0.4;
    // Wrist compensates shoulder + spine + elbow so barrel aligns cleanly forward!
    const aimWristX = Math.PI / 2 + 0.16;

    const aimLShoulderX = -1.32 - s.pitch * 0.65 - recoilPitch * 0.7 + pumpPull + tremorX;
    const aimLElbowX = -0.48 - pumpPull * 1.1;

    dampRot(
      rig.rightShoulder,
      THREE.MathUtils.lerp(walkRShoulderX, aimRShoulderX, aimBlend),
      THREE.MathUtils.lerp(0.05, 0.12 + tremorY, aimBlend),
      THREE.MathUtils.lerp(-0.1, -0.22, aimBlend),
      20,
      dt
    );
    dampRot(rig.rightElbow, THREE.MathUtils.lerp(walkRElbowX, aimRElbowX, aimBlend), 0, 0, 20, dt);
    dampRot(rig.handMount, THREE.MathUtils.lerp(Math.PI / 2 + 0.35, aimWristX, aimBlend), 0, 0, 20, dt);

    dampRot(
      rig.leftShoulder,
      THREE.MathUtils.lerp(walkLShoulderX, aimLShoulderX, aimBlend),
      THREE.MathUtils.lerp(0, -0.35, aimBlend),
      THREE.MathUtils.lerp(0.12, -0.52, aimBlend), // Negative Z crosses left arm inward across chest to barrel!
      20,
      dt
    );
    dampRot(rig.leftElbow, THREE.MathUtils.lerp(walkLElbowX, aimLElbowX, aimBlend), 0, 0, 20, dt);
  } else {
    // Handgun / Magnum Classic RE4 Two-Handed Weaver Pistol Stance!
    const recoilFlip = s.recoil * 0.42;
    const aimRShoulderX = -1.36 - s.pitch * 0.65 - recoilFlip * 0.55 + tremorX;
    const aimRElbowX = -0.24 - recoilFlip * 0.65;
    const aimWristX = Math.PI / 2 + 0.04 - recoilFlip * 0.35;

    // Left arm crosses chest (`rotation.z = -0.58`) with bent elbow cupping under right fist!
    const aimLShoulderX = -1.28 - s.pitch * 0.65 - recoilFlip * 0.4 + tremorX;
    const aimLElbowX = -0.46 - recoilFlip * 0.4;

    dampRot(
      rig.rightShoulder,
      THREE.MathUtils.lerp(walkRShoulderX, aimRShoulderX, aimBlend),
      THREE.MathUtils.lerp(0, 0.18 + tremorY, aimBlend),
      THREE.MathUtils.lerp(-0.08, 0.16, aimBlend),
      20,
      dt
    );
    dampRot(rig.rightElbow, THREE.MathUtils.lerp(walkRElbowX, aimRElbowX, aimBlend), 0, 0, 20, dt);
    dampRot(rig.handMount, THREE.MathUtils.lerp(Math.PI / 2 + 0.32, aimWristX, aimBlend), 0, 0, 20, dt);

    dampRot(
      rig.leftShoulder,
      THREE.MathUtils.lerp(walkLShoulderX, aimLShoulderX, aimBlend),
      THREE.MathUtils.lerp(0, -0.28, aimBlend),
      THREE.MathUtils.lerp(0.1, -0.58, aimBlend),
      20,
      dt
    );
    dampRot(rig.leftElbow, THREE.MathUtils.lerp(walkLElbowX, aimLElbowX, aimBlend), 0, 0, 20, dt);
  }
}

export interface EnemyAnimInput {
  id: number;
  type: EnemyType;
  time: number;
  dt: number;
  walkPhase: number;
  isMoving: boolean;
  isAggroSprint: boolean;
  staggerTimer: number;
  staggerType: 'head' | 'legs';
  windupTimer: number;
  windupDuration: number;
  swingTimer: number;
  hitFlash: number;
  hitTwistDir: number; // -1 or +1
}

/**
 * Rich, organic 13-joint animation for Ganados, Zealots, Dr. Salvador & Garrador
 */
export function animateEnemy(rig: EnemyRig, e: EnemyAnimInput): void {
  const { dt, time, walkPhase } = e;

  // Pulse Garrador's Plagas parasite & vibrate Chainsaw teeth!
  if (rig.plagaMesh) {
    const pulse = 1 + Math.sin(time * 9 + e.id) * 0.14;
    rig.plagaMesh.scale.setScalar(pulse);
  }
  if (rig.chainsawChain) {
    rig.chainsawChain.position.z = 0.64 + Math.sin(time * 60) * 0.018;
  }

  const flinch = e.hitFlash > 0 ? (e.hitFlash / 0.18) : 0;
  const flinchPitch = -0.36 * flinch;
  const flinchYaw = e.hitTwistDir * 0.45 * flinch;

  // 1. STAGGERED STATES (Headshot face-clutch vs Legshot true 90-90 kneeling!)
  if (e.staggerTimer > 0) {
    const sway = Math.sin(time * 7.5 + e.id) * 0.12;
    if (e.staggerType === 'legs') {
      // True anatomical one-knee kneel!
      dampPosY(rig.pelvis, 0.53, 14, dt);
      dampRot(rig.pelvis, 0.08, 0, sway * 0.5, 14, dt);
      dampRot(rig.spine, 0.34 + flinchPitch, flinchYaw, sway, 14, dt);
      dampRot(rig.neck, 0.22, sway * 1.4, 0, 14, dt);

      // Left foot planted forward, right knee resting on dirt!
      dampRot(rig.leftHip, -1.25, 0, 0.08, 16, dt);
      dampRot(rig.leftKnee, 1.32, 0, 0, 16, dt);
      dampRot(rig.leftAnkle, -0.05, 0, 0, 16, dt);

      dampRot(rig.rightHip, 0.18, 0, -0.08, 16, dt);
      dampRot(rig.rightKnee, 1.56, 0, 0, 16, dt);
      dampRot(rig.rightAnkle, 0.2, 0, 0, 16, dt);

      // Left hand bracing on left knee, right weapon arm drooping
      dampRot(rig.leftShoulder, -0.85, 0, -0.15, 14, dt);
      dampRot(rig.leftElbow, -0.55, 0, 0, 14, dt);
      dampRot(rig.rightShoulder, -0.25, 0, -0.2, 14, dt);
      dampRot(rig.rightElbow, -0.45, 0, 0, 14, dt);
    } else {
      // Headshot stagger: stumbling back, both elbows sharply bent clutching face/eyes!
      dampPosY(rig.pelvis, 0.89, 14, dt);
      dampRot(rig.pelvis, -0.08, sway * 0.8, sway * 0.6, 14, dt);
      dampRot(rig.spine, -0.22 + flinchPitch, flinchYaw, sway * 1.2, 16, dt);
      dampRot(rig.neck, -0.28, Math.sin(time * 13) * 0.22, 0, 18, dt);

      dampRot(rig.leftHip, -0.25 + sway * 0.4, 0, 0.08, 14, dt);
      dampRot(rig.leftKnee, 0.38, 0, 0, 14, dt);
      dampRot(rig.rightHip, 0.18 - sway * 0.4, 0, -0.08, 14, dt);
      dampRot(rig.rightKnee, 0.32, 0, 0, 14, dt);

      dampRot(rig.leftShoulder, -1.55, 0, -0.35, 18, dt);
      dampRot(rig.leftElbow, -1.55, 0, 0, 18, dt);
      dampRot(rig.rightShoulder, -1.45, 0, 0.32, 18, dt);
      dampRot(rig.rightElbow, -1.48, 0, 0, 18, dt);
    }
    return;
  }

  // 2. LOWER BODY GAIT (Asymmetric villager limp / aggro sprint / heavy boss stomp)
  const sinP = Math.sin(walkPhase);
  const cosP = Math.cos(walkPhase);
  // Subtle villager limp asymmetry (right step slightly heavier than left!)
  const limpBias = e.type === 'ganado' && (e.id % 2 === 0) ? 0.12 : 0;

  if (e.isMoving) {
    const stride = e.isAggroSprint ? 0.72 : 0.52;
    const bounce = Math.abs(sinP) * (e.isAggroSprint ? 0.065 : 0.042);
    dampPosY(rig.pelvis, 0.9 - (e.isAggroSprint ? 0.05 : 0.02) + bounce, 16, dt);
    dampRot(rig.pelvis, 0, sinP * 0.14, cosP * 0.075 + limpBias * 0.4, 16, dt);

    const lSwing = Math.max(0, -cosP);
    const rSwing = Math.max(0, cosP);
    const lHip = -sinP * stride;
    const rHip = sinP * (stride - limpBias);
    const lKnee = 0.14 + lSwing * (e.isAggroSprint ? 1.05 : 0.82);
    const rKnee = 0.18 + rSwing * (e.isAggroSprint ? 1.05 : 0.72);

    dampRot(rig.leftHip, lHip, 0, 0.04, 18, dt);
    dampRot(rig.leftKnee, lKnee, 0, 0, 20, dt);
    dampRot(rig.leftAnkle, -lHip * 0.35 - lKnee * 0.3, 0, 0, 18, dt);

    dampRot(rig.rightHip, rHip, 0, -0.04, 18, dt);
    dampRot(rig.rightKnee, rKnee, 0, 0, 20, dt);
    dampRot(rig.rightAnkle, -rHip * 0.35 - rKnee * 0.3, 0, 0, 18, dt);
  } else {
    const breathe = Math.sin(time * 2.5 + e.id);
    dampPosY(rig.pelvis, 0.89 + breathe * 0.008, 12, dt);
    dampRot(rig.pelvis, 0, 0, breathe * 0.02, 12, dt);
    dampRot(rig.leftHip, -0.1, 0, 0.06, 12, dt);
    dampRot(rig.leftKnee, 0.22, 0, 0, 12, dt);
    dampRot(rig.rightHip, 0.12, 0, -0.06, 12, dt);
    dampRot(rig.rightKnee, 0.24, 0, 0, 12, dt);
  }

  // 3. ATTACK WINDUP & WEAPON-SPECIFIC STRIKE CHOREOGRAPHY
  if (e.windupTimer > 0) {
    const prog = 1 - e.windupTimer / Math.max(0.15, e.windupDuration);
    if (rig.weaponStyle === 'pitchfork') {
      // Two-handed spear pull-back at hip
      dampRot(rig.spine, 0.12 + flinchPitch, 0.45 * prog + flinchYaw, 0, 18, dt);
      dampRot(rig.neck, -0.05, -0.35 * prog, 0.1, 18, dt);
      dampRot(rig.rightShoulder, 0.35 * prog, 0, -0.2, 20, dt);
      dampRot(rig.rightElbow, -1.15, 0, 0, 20, dt);
      dampRot(rig.handMount, Math.PI / 2 - 0.35, 0, 0, 20, dt);
      dampRot(rig.leftShoulder, -0.75, 0, -0.48, 20, dt);
      dampRot(rig.leftElbow, -0.65, 0, 0, 20, dt);
    } else if (rig.weaponStyle === 'chainsaw') {
      // Revving chainsaw pulled high to left side for wide horizontal sweep!
      const jitter = Math.sin(time * 55) * 0.04;
      dampRot(rig.spine, -0.1 + flinchPitch, -0.55 * prog + flinchYaw, -0.15 * prog, 18, dt);
      dampRot(rig.neck, 0.1, 0.4 * prog, 0.18, 18, dt);
      dampRot(rig.rightShoulder, -1.35 + jitter, -0.45 * prog, 0.35 * prog, 20, dt);
      dampRot(rig.rightElbow, -0.75, 0, 0, 20, dt);
      dampRot(rig.leftShoulder, -1.35 - jitter, -0.35 * prog, -0.35, 20, dt);
      dampRot(rig.leftElbow, -0.75, 0, 0, 20, dt);
    } else if (rig.weaponStyle === 'claws') {
      // Garrador twin-claw crossed windup
      dampRot(rig.spine, -0.15 + flinchPitch, flinchYaw, 0, 20, dt);
      dampRot(rig.leftShoulder, -1.65 * prog, 0, 0.55 * prog, 22, dt);
      dampRot(rig.leftElbow, -0.65, 0, 0, 22, dt);
      dampRot(rig.rightShoulder, -1.65 * prog, 0, -0.55 * prog, 22, dt);
      dampRot(rig.rightElbow, -0.65, 0, 0, 22, dt);
    } else {
      // Overhead axe / sickle / mace windup with arched spine!
      dampRot(rig.spine, -0.22 * prog + flinchPitch, 0.42 * prog + flinchYaw, 0, 18, dt);
      dampRot(rig.neck, 0.18 * prog, -0.3 * prog, -0.12, 18, dt);
      dampRot(rig.rightShoulder, -2.35 * prog - 0.3, 0, -0.28, 22, dt);
      dampRot(rig.rightElbow, -0.85 * prog - 0.3, 0, 0, 22, dt);
      dampRot(rig.handMount, Math.PI / 2 + 0.25, 0, 0, 22, dt);
      dampRot(rig.leftShoulder, -0.65, 0, 0.3, 16, dt);
      dampRot(rig.leftElbow, -0.85, 0, 0, 16, dt);
    }
    return;
  }

  if (e.swingTimer > 0) {
    const prog = 1 - e.swingTimer / 0.32; // 0 -> 1 explosive follow-through
    if (rig.weaponStyle === 'pitchfork') {
      dampRot(rig.spine, 0.38 + flinchPitch, -0.35 * prog + flinchYaw, 0, 28, dt);
      dampRot(rig.rightShoulder, -1.45, 0, -0.05, 30, dt);
      dampRot(rig.rightElbow, -0.15, 0, 0, 30, dt);
      dampRot(rig.handMount, Math.PI / 2 + 0.1, 0, 0, 30, dt);
      dampRot(rig.leftShoulder, -1.25, 0, -0.52, 28, dt);
      dampRot(rig.leftElbow, -0.35, 0, 0, 28, dt);
    } else if (rig.weaponStyle === 'chainsaw') {
      dampRot(rig.spine, 0.26 + flinchPitch, 0.65 * prog + flinchYaw, 0.12, 26, dt);
      dampRot(rig.rightShoulder, -1.2, 0.55 * prog, -0.35 * prog, 28, dt);
      dampRot(rig.rightElbow, -0.45, 0, 0, 28, dt);
      dampRot(rig.leftShoulder, -1.15, 0.45 * prog, -0.55, 28, dt);
      dampRot(rig.leftElbow, -0.5, 0, 0, 28, dt);
    } else if (rig.weaponStyle === 'claws') {
      dampRot(rig.spine, 0.35 + flinchPitch, Math.sin(prog * Math.PI * 2) * 0.4, 0, 28, dt);
      dampRot(rig.leftShoulder, -1.15, -0.5 * prog, -0.55 * prog, 30, dt);
      dampRot(rig.leftElbow, -0.35, 0, 0, 30, dt);
      dampRot(rig.rightShoulder, -1.15, 0.5 * prog, 0.55 * prog, 30, dt);
      dampRot(rig.rightElbow, -0.35, 0, 0, 30, dt);
    } else {
      // Heavy diagonal downward cleave!
      dampRot(rig.spine, 0.36 + flinchPitch, -0.48 * prog + flinchYaw, 0.1, 28, dt);
      dampRot(rig.rightShoulder, -2.4 + 2.15 * prog, 0.35 * prog, 0.2 * prog, 32, dt);
      dampRot(rig.rightElbow, -0.35, 0, 0, 30, dt);
      dampRot(rig.handMount, Math.PI / 2 + 0.45, 0, 0, 30, dt);
      dampRot(rig.leftShoulder, -0.35, 0, 0.35, 22, dt);
      dampRot(rig.leftElbow, -0.95, 0, 0, 22, dt);
    }
    return;
  }

  // 4. IDLE / LOCOMOTION UPPER BODY & MENACING WEAPON CARRY
  const hunch = e.isAggroSprint ? 0.32 : 0.18;
  const torsoSway = e.isMoving ? sinP * 0.08 : Math.sin(time * 2.2 + e.id) * 0.04;
  dampRot(rig.spine, hunch + flinchPitch, -sinP * 0.12 + flinchYaw, torsoSway, 15, dt);

  // Eerie head cocking & tracking (Garrador cocks head listening!)
  const headCock =
    e.type === 'garrador'
      ? Math.sin(time * 3.1 + e.id) * 0.28
      : Math.sin(time * 1.7 + e.id * 2.3) * 0.14;
  dampRot(rig.neck, -hunch * 0.65, Math.cos(time * 1.4 + e.id) * 0.12, headCock, 14, dt);

  if (rig.weaponStyle === 'chainsaw') {
    const jitter = Math.sin(time * 48) * 0.025;
    const revSway = Math.sin(time * 3.2) * 0.15;
    dampRot(rig.rightShoulder, -0.78 + jitter, revSway, -0.12, 16, dt);
    dampRot(rig.rightElbow, -0.88 - jitter, 0, 0, 16, dt);
    dampRot(rig.handMount, Math.PI / 2 - 0.15, 0.25, 0, 16, dt);
    dampRot(rig.leftShoulder, -0.92 - jitter, revSway, -0.52, 16, dt);
    dampRot(rig.leftElbow, -0.72 + jitter, 0, 0, 16, dt);
  } else if (rig.weaponStyle === 'pitchfork') {
    // Carried diagonally across body with both hands!
    dampRot(rig.rightShoulder, -0.45 + sinP * 0.12, 0, -0.18, 15, dt);
    dampRot(rig.rightElbow, -0.95, 0, 0, 15, dt);
    dampRot(rig.handMount, Math.PI / 2 - 0.2, 0.28, 0, 15, dt);
    dampRot(rig.leftShoulder, -0.88 + sinP * 0.12, 0, -0.48, 15, dt);
    dampRot(rig.leftElbow, -0.68, 0, 0, 15, dt);
  } else if (rig.weaponStyle === 'claws') {
    // Garrador menacing wide claw prowl
    dampRot(rig.leftShoulder, -0.75 + sinP * 0.25, 0, 0.28, 16, dt);
    dampRot(rig.leftElbow, -0.82, 0, 0, 16, dt);
    dampRot(rig.rightShoulder, -0.75 - sinP * 0.25, 0, -0.28, 16, dt);
    dampRot(rig.rightElbow, -0.82, 0, 0, 16, dt);
  } else {
    // Villager / Zealot carrying axe/sickle/mace: raised during aggro charge, stalking low otherwise!
    const lReach = e.isAggroSprint ? -1.15 - sinP * 0.3 : -0.55 + sinP * 0.35;
    const rCarry = e.isAggroSprint ? -1.55 + sinP * 0.25 : -0.52 - sinP * 0.28;
    dampRot(rig.leftShoulder, lReach, 0, 0.16, 15, dt);
    dampRot(rig.leftElbow, e.isAggroSprint ? -0.55 : -0.65, 0, 0, 15, dt);

    dampRot(rig.rightShoulder, rCarry, 0, -0.18, 15, dt);
    dampRot(rig.rightElbow, e.isAggroSprint ? -0.78 : -0.72, 0, 0, 15, dt);
    dampRot(rig.handMount, Math.PI / 2 + 0.15, 0, 0, 15, dt);
  }
}

/**
 * Multi-stage articulated death animations (Blowback, Knees-then-Crumple, Spin-Fall)
 */
export function animateCorpse(rig: HumanoidJoints, style: DeathStyle, age: number, dt: number): void {
  if (style === 'blowback') {
    // Violent headshot/shotgun knockback onto back with knee & arm settle
    const t = Math.min(1, age / 0.52);
    const e = 1 - Math.pow(1 - t, 3);
    const bounce = t > 0.75 ? Math.sin(((t - 0.75) / 0.25) * Math.PI) * 0.06 : 0;

    rig.pelvis.position.y = THREE.MathUtils.lerp(0.88, 0.14 + bounce, e);
    rig.pelvis.rotation.set(-Math.PI / 2 * e, 0.12 * e, 0.08 * e);
    dampRot(rig.spine, -0.12 * e, 0, 0.08 * e, 18, dt);
    dampRot(rig.neck, -0.25 * e, 0.35 * e, 0, 18, dt);

    dampRot(rig.leftHip, -0.22 * e, 0, 0.22 * e, 16, dt);
    dampRot(rig.leftKnee, 0.45 * e, 0, 0, 16, dt);
    dampRot(rig.rightHip, -0.1 * e, 0, -0.28 * e, 16, dt);
    dampRot(rig.rightKnee, 0.28 * e, 0, 0, 16, dt);

    dampRot(rig.leftShoulder, -0.35 * e, 0, 1.15 * e, 16, dt);
    dampRot(rig.leftElbow, -0.55 * e, 0, 0, 16, dt);
    dampRot(rig.rightShoulder, -0.25 * e, 0, -1.05 * e, 16, dt);
    dampRot(rig.rightElbow, -0.45 * e, 0, 0, 16, dt);
  } else if (style === 'crumple') {
    // Stage 1 (0..0.34s): Clutches stomach & drops onto knees
    // Stage 2 (0.34..0.75s): Collapses face-down onto the ground!
    if (age < 0.34) {
      const p = age / 0.34;
      rig.pelvis.position.y = THREE.MathUtils.lerp(0.88, 0.46, p);
      dampRot(rig.pelvis, 0.15 * p, 0, 0, 20, dt);
      dampRot(rig.spine, 0.55 * p, 0, 0.08 * p, 20, dt);
      dampRot(rig.neck, 0.35 * p, 0, 0, 20, dt);
      dampRot(rig.leftHip, -0.3 * p, 0, 0.08, 20, dt);
      dampRot(rig.leftKnee, 1.65 * p, 0, 0, 20, dt);
      dampRot(rig.rightHip, -0.25 * p, 0, -0.08, 20, dt);
      dampRot(rig.rightKnee, 1.65 * p, 0, 0, 20, dt);
      dampRot(rig.leftShoulder, -0.75 * p, 0, -0.35 * p, 20, dt);
      dampRot(rig.leftElbow, -1.1 * p, 0, 0, 20, dt);
      dampRot(rig.rightShoulder, -0.65 * p, 0, 0.25 * p, 20, dt);
      dampRot(rig.rightElbow, -0.95 * p, 0, 0, 20, dt);
    } else {
      const p = Math.min(1, (age - 0.34) / 0.42);
      const e = p * p * (3 - 2 * p);
      rig.pelvis.position.y = THREE.MathUtils.lerp(0.46, 0.15, e);
      rig.pelvis.rotation.set(0.15 + (Math.PI / 2 - 0.15) * e, -0.15 * e, 0.1 * e);
      dampRot(rig.spine, 0.15 * (1 - e), 0, 0.12 * e, 18, dt);
      dampRot(rig.neck, -0.2 * e, 0.55 * e, 0, 18, dt);
      dampRot(rig.leftHip, 0.05 * e, 0, 0.18 * e, 16, dt);
      dampRot(rig.leftKnee, THREE.MathUtils.lerp(1.65, 0.35, e), 0, 0, 16, dt);
      dampRot(rig.rightHip, 0.1 * e, 0, -0.22 * e, 16, dt);
      dampRot(rig.rightKnee, THREE.MathUtils.lerp(1.65, 0.55, e), 0, 0, 16, dt);
      dampRot(rig.leftShoulder, -0.9 * e, 0, 0.65 * e, 16, dt);
      dampRot(rig.leftElbow, -0.75 * e, 0, 0, 16, dt);
      dampRot(rig.rightShoulder, -0.4 * e, 0, -0.75 * e, 16, dt);
      dampRot(rig.rightElbow, -0.55 * e, 0, 0, 16, dt);
    }
  } else {
    // 'spin_fall': Twists 100 degrees & buckles onto side
    const t = Math.min(1, age / 0.58);
    const e = 1 - Math.pow(1 - t, 3);
    rig.pelvis.position.y = THREE.MathUtils.lerp(0.88, 0.16, e);
    rig.pelvis.rotation.set(1.25 * e, 1.55 * e, 0.55 * e);
    dampRot(rig.spine, 0.2 * e, 0.25 * e, 0, 18, dt);
    dampRot(rig.leftKnee, 0.75 * e, 0, 0, 18, dt);
    dampRot(rig.rightKnee, 0.4 * e, 0, 0, 18, dt);
    dampRot(rig.leftShoulder, -0.6 * e, 0, 0.85 * e, 18, dt);
    dampRot(rig.rightShoulder, -0.5 * e, 0, -0.8 * e, 18, dt);
  }
}
