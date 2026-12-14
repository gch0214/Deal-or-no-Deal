// Broadcast TV Game Show Web Audio API synthesizer

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private ringInterval: number | null = null;

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (!val) {
      this.stopPhoneRing();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPickLuckyCase() {
    // Noble studio chord locking in the player's briefcase
    this.playTone(261.63, 0.35, 'triangle', 0.16, 0);
    this.playTone(329.63, 0.35, 'triangle', 0.14, 0.06);
    this.playTone(392.0, 0.45, 'triangle', 0.16, 0.12);
    this.playTone(523.25, 0.6, 'sine', 0.15, 0.18);
  }

  public playCaseLatch() {
    // Crisp metallic briefcase click before reveal
    this.playTone(900, 0.05, 'square', 0.08, 0, 320);
    this.playTone(1400, 0.06, 'triangle', 0.1, 0.05, 500);
  }

  public playRevealLow() {
    // Great news! Small amount knocked out -> bright celebratory major chime
    this.playTone(523.25, 0.22, 'triangle', 0.16, 0.04);
    this.playTone(659.25, 0.22, 'triangle', 0.16, 0.12);
    this.playTone(783.99, 0.36, 'triangle', 0.18, 0.2);
    this.playTone(1046.5, 0.48, 'sine', 0.14, 0.28);
  }

  public playRevealMid() {
    // Mid-tier amount -> neutral studio suspense chord
    this.playTone(392.0, 0.28, 'triangle', 0.14, 0.04);
    this.playTone(466.16, 0.38, 'sine', 0.13, 0.14);
  }

  public playRevealHigh() {
    // Ouch! Top-tier big money knocked out -> dramatic low brass boom & minor drop
    this.playTone(146.83, 0.75, 'sawtooth', 0.14, 0.02, 73.42);
    this.playTone(110.0, 0.85, 'triangle', 0.2, 0.04, 65.41);
    this.playTone(233.08, 0.45, 'sawtooth', 0.08, 0.1, 185.0);
  }

  public startPhoneRing() {
    this.stopPhoneRing();
    if (!this.enabled) return;

    const triggerRingBurst = () => {
      if (!this.enabled) return;
      // Classic double-pulse studio red phone ring
      for (let i = 0; i < 6; i++) {
        this.playTone(i % 2 === 0 ? 480 : 620, 0.065, 'square', 0.07, i * 0.065);
      }
      for (let i = 0; i < 6; i++) {
        this.playTone(i % 2 === 0 ? 480 : 620, 0.065, 'square', 0.07, 0.55 + i * 0.065);
      }
    };

    triggerRingBurst();
    this.ringInterval = window.setInterval(triggerRingBurst, 2400);
  }

  public stopPhoneRing() {
    if (this.ringInterval !== null) {
      window.clearInterval(this.ringInterval);
      this.ringInterval = null;
    }
  }

  public playOfferReveal() {
    // Dramatic golden broadcast flourish when Banker reveals the number
    this.playTone(196.0, 0.5, 'triangle', 0.18, 0);
    this.playTone(293.66, 0.5, 'triangle', 0.16, 0.08);
    this.playTone(392.0, 0.65, 'sine', 0.18, 0.16);
    this.playTone(587.33, 0.85, 'triangle', 0.14, 0.25);
  }

  public playNoDeal() {
    // Bold studio percussive slam -> game continues!
    this.playTone(164.81, 0.28, 'sawtooth', 0.12, 0, 98.0);
    this.playTone(246.94, 0.3, 'triangle', 0.14, 0.08);
    this.playTone(329.63, 0.4, 'triangle', 0.14, 0.16);
  }

  public playDealVictory() {
    // Grand game show celebration fanfare!
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
    const times = [0, 0.1, 0.2, 0.32, 0.48, 0.58, 0.72];
    const durs = [0.2, 0.2, 0.2, 0.3, 0.16, 0.22, 0.85];
    notes.forEach((n, idx) => {
      this.playTone(n, durs[idx], 'triangle', 0.17, times[idx]);
      this.playTone(n * 0.5, durs[idx], 'sine', 0.1, times[idx]);
    });
  }

  public playEnvelopeShuffle() {
    // Soft card riffle ticks while the 5 envelope cards shuffle
    for (let i = 0; i < 10; i++) {
      this.playTone(1800 + (i % 3) * 220, 0.035, 'triangle', 0.05, i * 0.11, 900);
    }
  }

  public playCardFlip() {
    // Paper swish + golden ping when an envelope card flips
    this.playTone(620, 0.12, 'triangle', 0.1, 0, 1240);
    this.playTone(1567.98, 0.28, 'sine', 0.09, 0.08);
  }

  public playEnvelopeSuspense() {
    // Rising drum-roll style shimmer before the chosen card opens
    for (let i = 0; i < 12; i++) {
      this.playTone(220 + i * 18, 0.06, 'square', 0.035 + i * 0.003, i * 0.07);
    }
  }

  public playJackpotReversal() {
    // Big reversal: celebration fanfare layered with a bright upward sweep
    this.playDealVictory();
    this.playTone(392.0, 1.2, 'sawtooth', 0.06, 0.05, 1567.98);
    this.playTone(1046.5, 0.9, 'sine', 0.1, 0.95);
    this.playTone(1318.5, 0.9, 'sine', 0.09, 1.05);
    this.playTone(1567.98, 1.1, 'sine', 0.09, 1.15);
  }
}

export const soundEngine = new SoundEngine();
