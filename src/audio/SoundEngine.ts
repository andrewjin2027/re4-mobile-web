import { WeaponId } from '../types/game';

const SOUND_PATHS: Record<string, string> = {
  handgun_fire: './audio/handgun_fire.mp3',
  handgun_reload: './audio/handgun_reload.mp3',
  shotgun_fire: './audio/shotgun_fire.mp3',
  shotgun_reload: './audio/shotgun_reload.mp3',
  tmp_fire: './audio/tmp_fire.mp3',
  tmp_reload: './audio/tmp_reload.mp3',
  rifle_fire: './audio/rifle_fire.mp3',
  rifle_reload: './audio/rifle_reload.mp3',
  magnum_fire: './audio/magnum_fire.mp3',
  magnum_reload: './audio/magnum_reload.mp3',
  explosion: './audio/explosion.mp3',
  knife: './audio/knife.mp3',
  kick: './audio/kick.mp3',
  crate_break: './audio/crate_break.mp3',
  hit_flesh: './audio/hit_flesh.mp3',
  player_hurt: './audio/player_hurt.mp3',
  pickup: './audio/pickup.mp3',
  ammo_pickup: './audio/ammo_pickup.mp3',
  heal: './audio/heal.mp3',
  door_open: './audio/door_open.mp3',
  puzzle_solved: './audio/puzzle_solved.mp3',
  puzzle_error: './audio/puzzle_error.mp3',
  typewriter: './audio/typewriter.mp3',
  step_dirt: './audio/step_dirt.mp3',
  step_wood: './audio/step_wood.mp3',
  ambience: './audio/ambience.mp3',
  infected: './audio/infected.mp3'
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = false;
  private muted = false;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceGain: GainNode | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.loading) {
      this.loading = true;
      void this.preloadAll();
    }
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    const entries = Object.entries(SOUND_PATHS);
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (!this.ctx) return;
          const decoded = await this.ctx.decodeAudioData(arr);
          this.buffers.set(key, decoded);
          if (key === 'ambience' && !this.ambienceSource) {
            this.startAmbient();
          }
        } catch {
          // Fallback to synth if decode fails
        }
      })
    );
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(m ? 0 : 0.22, this.ctx.currentTime, 0.15);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public startAmbient(): void {
    this.unlock();
    if (!this.ctx || this.ambienceSource) return;
    const buf = this.buffers.get('ambience');
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.22;
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(0);
    this.ambienceSource = src;
    this.ambienceGain = gain;
  }

  private playSample(key: string, volume = 0.65, pitchJitter = 0.04, rateBase = 1.0): boolean {
    if (this.muted || !this.ctx) return false;
    const buf = this.buffers.get(key);
    if (!buf) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rateBase + (Math.random() - 0.5) * 2 * pitchJitter;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(0);
    return true;
  }

  private playTone(freq: number, endFreq: number, duration: number, type: OscillatorType, volume: number): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playGunshot(weapon: WeaponId): void {
    this.unlock();
    const vol = weapon === 'shotgun' || weapon === 'magnum' ? 0.8 : 0.62;
    if (!this.playSample(`${weapon}_fire`, vol, 0.04)) {
      this.playTone(180, 45, 0.14, 'sawtooth', 0.28);
    }
  }

  public playReload(weapon: WeaponId = 'handgun'): void {
    this.unlock();
    if (!this.playSample(`${weapon}_reload`, 0.58, 0.02)) {
      this.playTone(520, 780, 0.08, 'triangle', 0.15);
    }
  }

  public playEmptyClick(): void {
    this.unlock();
    this.playTone(950, 620, 0.035, 'square', 0.12);
  }

  public playKnife(): void {
    this.unlock();
    if (!this.playSample('knife', 0.65, 0.07)) {
      this.playTone(400, 120, 0.1, 'triangle', 0.2);
    }
  }

  public playKick(): void {
    this.unlock();
    if (!this.playSample('kick', 0.82, 0.05, 0.9)) {
      this.playTone(150, 40, 0.18, 'sine', 0.4);
    }
  }

  public playCrateBreak(): void {
    this.unlock();
    if (!this.playSample('crate_break', 0.72, 0.08)) {
      this.playTone(220, 65, 0.15, 'sawtooth', 0.3);
    }
  }

  public playHit(headshot: boolean): void {
    this.unlock();
    this.playSample('hit_flesh', headshot ? 0.72 : 0.45, 0.08, headshot ? 1.25 : 0.95);
    if (headshot) {
      this.playTone(960, 420, 0.07, 'triangle', 0.18);
    }
  }

  public playExplosion(): void {
    this.unlock();
    if (!this.playSample('explosion', 0.9, 0.05)) {
      this.playTone(100, 22, 0.5, 'sawtooth', 0.5);
    }
  }

  public playEnemyGroan(): void {
    this.unlock();
    if (!this.playSample('infected', 0.5, 0.12, 0.85)) {
      this.playTone(135, 85, 0.35, 'sawtooth', 0.14);
    }
  }

  public playChainsaw(): void {
    this.unlock();
    this.playSample('infected', 0.55, 0.05, 0.65);
    this.playTone(96, 155, 0.26, 'sawtooth', 0.22);
  }

  public playPickup(isAmmo = false): void {
    this.unlock();
    if (!this.playSample(isAmmo ? 'ammo_pickup' : 'pickup', 0.62, 0.03)) {
      this.playTone(580, 980, 0.11, 'sine', 0.16);
    }
  }

  public playHeal(): void {
    this.unlock();
    if (!this.playSample('heal', 0.68, 0.02)) {
      this.playTone(420, 740, 0.22, 'sine', 0.2);
    }
  }

  public playDoorOpen(): void {
    this.unlock();
    if (!this.playSample('door_open', 0.7, 0.03)) {
      this.playTone(180, 90, 0.2, 'triangle', 0.2);
    }
  }

  public playPuzzleSolved(): void {
    this.unlock();
    if (!this.playSample('puzzle_solved', 0.75, 0.0)) {
      this.playTone(520, 880, 0.25, 'triangle', 0.24);
    }
  }

  public playPuzzleError(): void {
    this.unlock();
    if (!this.playSample('puzzle_error', 0.65, 0.0)) {
      this.playTone(220, 120, 0.2, 'sawtooth', 0.22);
    }
  }

  public playTypewriter(): void {
    this.unlock();
    if (!this.playSample('typewriter', 0.65, 0.06, 1.15)) {
      this.playTone(720, 480, 0.05, 'square', 0.15);
    }
  }

  public playFootstep(onWood: boolean): void {
    this.unlock();
    this.playSample(onWood ? 'step_wood' : 'step_dirt', 0.28, 0.12);
  }

  public playMerchant(): void {
    this.unlock();
    this.playSample('pickup', 0.55, 0.02, 0.88);
  }

  public playPlayerHurt(): void {
    this.unlock();
    if (!this.playSample('player_hurt', 0.75, 0.06)) {
      this.playTone(170, 65, 0.22, 'sawtooth', 0.3);
    }
  }
}
