import { WeaponId } from '../types/game';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private ambientGain: GainNode | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(m ? 0 : 0.04, this.ctx.currentTime, 0.1);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public startAmbient(): void {
    this.unlock();
    if (!this.ctx || this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    gain.gain.value = this.muted ? 0 : 0.035;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    this.ambientGain = gain;
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume: number, type: BiquadFilterType = 'bandpass'): void {
    if (this.muted || !this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();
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
    switch (weapon) {
      case 'handgun':
        this.playNoiseBurst(0.14, 1400, 0.35);
        this.playTone(180, 55, 0.11, 'triangle', 0.25);
        break;
      case 'shotgun':
        this.playNoiseBurst(0.32, 750, 0.55, 'lowpass');
        this.playTone(130, 32, 0.22, 'sawtooth', 0.38);
        break;
      case 'tmp':
        this.playNoiseBurst(0.08, 1900, 0.24);
        this.playTone(230, 90, 0.06, 'square', 0.14);
        break;
      case 'rifle':
        this.playNoiseBurst(0.24, 2100, 0.45);
        this.playTone(260, 48, 0.18, 'sawtooth', 0.32);
        break;
      case 'magnum':
        this.playNoiseBurst(0.38, 1100, 0.6);
        this.playTone(160, 28, 0.28, 'sawtooth', 0.45);
        break;
    }
  }

  public playEmptyClick(): void {
    this.unlock();
    this.playTone(900, 600, 0.04, 'square', 0.12);
  }

  public playReload(): void {
    this.unlock();
    this.playTone(520, 780, 0.06, 'triangle', 0.15);
    setTimeout(() => this.playTone(840, 420, 0.08, 'square', 0.14), 160);
  }

  public playKnife(): void {
    this.unlock();
    this.playNoiseBurst(0.12, 2600, 0.22, 'highpass');
  }

  public playKick(): void {
    this.unlock();
    this.playNoiseBurst(0.16, 400, 0.4, 'lowpass');
    this.playTone(140, 40, 0.18, 'sine', 0.42);
  }

  public playHit(headshot: boolean): void {
    this.unlock();
    if (headshot) {
      this.playTone(980, 320, 0.09, 'sawtooth', 0.24);
      this.playNoiseBurst(0.09, 2200, 0.25);
    } else {
      this.playTone(220, 90, 0.06, 'triangle', 0.15);
    }
  }

  public playExplosion(): void {
    this.unlock();
    this.playNoiseBurst(0.65, 340, 0.75, 'lowpass');
    this.playTone(95, 22, 0.55, 'sawtooth', 0.55);
  }

  public playEnemyGroan(): void {
    this.unlock();
    this.playTone(135, 85, 0.35, 'sawtooth', 0.12);
  }

  public playChainsaw(): void {
    this.unlock();
    this.playTone(92, 145, 0.22, 'sawtooth', 0.18);
  }

  public playPickup(): void {
    this.unlock();
    this.playTone(580, 980, 0.11, 'sine', 0.16);
  }

  public playMerchant(): void {
    this.unlock();
    this.playTone(440, 660, 0.1, 'triangle', 0.18);
    setTimeout(() => this.playTone(660, 880, 0.14, 'triangle', 0.18), 90);
  }

  public playPlayerHurt(): void {
    this.unlock();
    this.playTone(170, 65, 0.22, 'sawtooth', 0.32);
  }
}
