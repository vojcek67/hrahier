export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore autoplay rejection gracefully
      });
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    startOffset: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.12,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playTap(): void {
    this.playTone(520, 0.06, 0, 'sine', 0.05);
  }

  public playCorrect(): void {
    this.playTone(523.25, 0.12, 0, 'triangle', 0.11); // C5
    this.playTone(659.25, 0.12, 0.08, 'triangle', 0.11); // E5
    this.playTone(783.99, 0.22, 0.16, 'triangle', 0.13); // G5
  }

  public playWrong(): void {
    // Gentle, non-scary descending chime
    this.playTone(349.23, 0.16, 0, 'sine', 0.08); // F4
    this.playTone(293.66, 0.26, 0.11, 'sine', 0.07); // D4
  }

  public playFlagUnlock(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.18, idx * 0.075, 'triangle', 0.11);
    });
  }

  public playRoundComplete(stars: number): void {
    const fanfare =
      stars >= 3
        ? [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5]
        : [440, 554.37, 659.25, 880];
    fanfare.forEach((n, idx) => {
      this.playTone(n, 0.2, idx * 0.09, 'triangle', 0.11);
    });
  }
}
