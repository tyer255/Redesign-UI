/**
 * Procedural Web Audio Synthesizer (Zero External Audio Dependencies)
 * Synthesizes jet turbines, afterburners, 30mm autocannon, AA flak,
 * missile rocket ignitions, flares, layered explosions, ocean splashes,
 * Doppler flybys, RWR warnings, and cockpit rain ambience.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private lockOsc: OscillatorNode | null = null;
  private lockGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  public warnTimer = 0;
  private initialized = false;
  public enabled = true;
  private engineBaseFreq = 320;
  private engineBoostFreq = 920;
  private gunProfile: 'gsh30' | 'vulcan20' | 'gau22' | 'gau8_brrrt' = 'gsh30';

  public setAircraftProfile(
    baseFreq: number,
    boostFreq: number,
    gunProfile: 'gsh30' | 'vulcan20' | 'gau22' | 'gau8_brrrt'
  ): void {
    this.engineBaseFreq = baseFreq;
    this.engineBoostFreq = boostFreq;
    this.gunProfile = gunProfile;
  }

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.initialized = true;

      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = noiseBuf;

      // Continuous twin-turbine roar
      const turbineSrc = this.ctx.createBufferSource();
      turbineSrc.buffer = noiseBuf;
      turbineSrc.loop = true;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = this.engineBaseFreq;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      turbineSrc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      turbineSrc.start();

      // Subtle rain/wind canopy ambience
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;

      this.rainFilter = this.ctx.createBiquadFilter();
      this.rainFilter.type = 'bandpass';
      this.rainFilter.frequency.value = 2600;
      this.rainFilter.Q.value = 0.6;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;

      rainSrc.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.ctx.destination);
      rainSrc.start();

      // Missile seeker lock tone
      this.lockOsc = this.ctx.createOscillator();
      this.lockOsc.type = 'sine';
      this.lockOsc.frequency.value = 840;
      this.lockGain = this.ctx.createGain();
      this.lockGain.gain.value = 0;
      this.lockOsc.connect(this.lockGain);
      this.lockGain.connect(this.ctx.destination);
      this.lockOsc.start();
    } catch {
      // Ignore audio context autoplay restrictions until next user gesture
    }
  }

  public updateEngine(active: boolean, boosting: boolean, rainIntensity = 0, inCockpit = false): void {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.engineFilter) return;
    const now = this.ctx.currentTime;
    if (!this.enabled || !active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }
    const cockpitDamp = inCockpit ? 0.68 : 1.0;
    const targetGain = (boosting ? 0.13 : 0.055) * cockpitDamp;
    const targetFreq = boosting ? this.engineBoostFreq : this.engineBaseFreq;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.1);
    this.engineFilter.frequency.setTargetAtTime(targetFreq, now, 0.1);

    if (this.rainGain) {
      const rainVol = rainIntensity * (inCockpit ? 0.055 : 0.018);
      this.rainGain.gain.setTargetAtTime(rainVol, now, 0.2);
    }
  }

  public updateLockTone(locking: boolean, locked: boolean): void {
    if (!this.initialized || !this.ctx || !this.lockGain || !this.lockOsc) return;
    const now = this.ctx.currentTime;
    if (!this.enabled || !locking) {
      this.lockGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }
    if (locked) {
      this.lockOsc.frequency.setTargetAtTime(1520, now, 0.025);
      this.lockGain.gain.setTargetAtTime(0.068, now, 0.025);
    } else {
      const pulse = Math.sin(performance.now() * 0.026) > 0 ? 0.04 : 0;
      this.lockOsc.frequency.setTargetAtTime(760, now, 0.025);
      this.lockGain.gain.setTargetAtTime(pulse, now, 0.02);
    }
  }

  public playGun(): void {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (this.gunProfile === 'gau8_brrrt') {
      // Iconic low-frequency A-10 GAU-8 Avenger 30mm rotary buzz
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92 + Math.random() * 14, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.052);
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.058);
      return;
    }
    osc.type = this.gunProfile === 'vulcan20' ? 'square' : 'sawtooth';
    const startHz = this.gunProfile === 'vulcan20' ? 235 : this.gunProfile === 'gau22' ? 195 : 160;
    osc.frequency.setValueAtTime(startHz + Math.random() * 28, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.058);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playAAFlak(): void {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(120 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playMissileLaunch(): void {
    if (!this.initialized || !this.ctx || !this.enabled || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.65);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.7);
  }

  public playFlare(): void {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.14);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playExplosion(big = false): void {
    if (!this.initialized || !this.ctx || !this.enabled || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dur = big ? 1.7 : 0.9;

    // Low-end sub impact punch
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(big ? 78 : 110, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + dur * 0.6);
    subGain.gain.setValueAtTime(big ? 0.34 : 0.18, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.65);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + dur * 0.7);

    // Filtered debris roar
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(big ? 420 : 560, now);
    filter.frequency.exponentialRampToValueAtTime(48, now + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(big ? 0.42 : 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur);
  }

  public playWaterSplash(): void {
    if (!this.initialized || !this.ctx || !this.enabled || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dur = 1.35;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1500, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + dur);
    filter.Q.value = 0.65;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur);
  }

  public playFlybyWhoosh(): void {
    if (!this.initialized || !this.ctx || !this.enabled || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dur = 1.05;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, now);
    filter.frequency.exponentialRampToValueAtTime(210, now + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.26, now + dur * 0.42);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur);
  }

  public playWarningBeep(): void {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.setValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.068, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playSamRadarWarning(): void {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.setValueAtTime(1340, now + 0.055);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playSamLaunch(heavy = true): void {
    if (!this.initialized || !this.ctx || !this.enabled || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    // Cold-launch booster thump + rocket roar
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(heavy ? 105 : 145, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.25);
    thumpGain.gain.setValueAtTime(heavy ? 0.22 : 0.15, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    thump.connect(thumpGain);
    thumpGain.connect(this.ctx.destination);
    thump.start(now);
    thump.stop(now + 0.3);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 640 : 880, now);
    filter.frequency.exponentialRampToValueAtTime(210, now + 0.85);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.9);
  }

  public playBarrageSalvoShot(index: number): void {
    if (!this.initialized || !this.ctx || !this.enabled || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    // Crisp high-tech missile rail ignition with ascending harmonic pitch per salvo shot
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseHz = 520 + index * 55;
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);
    oscGain.gain.setValueAtTime(0.09, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1220 + index * 80, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.45);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.5);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.initialized = false;
    }
  }
}
