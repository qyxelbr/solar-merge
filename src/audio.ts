// Sintetizador Web Audio para SOLAR MERGE — notas pentatônicas ascendentes nas fusões

export class SolarAudio {
  private ctx: AudioContext | null = null;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  playDrop(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.tone(240, 'sine', 0.06, 0.1, now);
  }

  playMerge(tier: number, combo: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [330, 392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const freq = notes[Math.min(tier + Math.min(combo - 1, 3), notes.length - 1)]!;
    this.tone(110, 'sine', 0.09, 0.2, now);
    this.tone(freq, 'triangle', 0.13, 0.2, now);
    this.tone(freq * 1.5, 'sine', 0.18, 0.14, now + 0.03);
  }

  playPowerup(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.tone(523.25, 'triangle', 0.1, 0.18, now);
    this.tone(783.99, 'sine', 0.16, 0.18, now + 0.05);
  }

  playLevelUp(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.tone(392, 'triangle', 0.12, 0.18, now);
    this.tone(523.25, 'triangle', 0.12, 0.18, now + 0.07);
    this.tone(659.25, 'sine', 0.14, 0.2, now + 0.14);
    this.tone(1046.5, 'sine', 0.3, 0.22, now + 0.21);
  }

  private tone(freq: number, type: OscillatorType, dur: number, vol: number, start: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.01);
  }
}
