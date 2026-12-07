import { midiToFrequency } from './theory';

class TaraAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private referenceA4Hz = 440;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.75;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setReferencePitch(hz: number): void {
    if (Number.isFinite(hz) && hz >= 415 && hz <= 466) {
      this.referenceA4Hz = hz;
    }
  }

  public getCurrentTime(): number {
    return this.ensureContext().currentTime;
  }

  public playNote(midi: number, durationSec = 0.9, delaySec = 0, velocity = 0.7): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const startTime = ctx.currentTime + delaySec;
    const freq = midiToFrequency(midi, this.referenceA4Hz);

    // Warm acoustic piano-inspired harmonic synthesis
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(6000, freq * 6), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 2.2), startTime + durationSec);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(velocity * 0.42, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(velocity * 0.22, startTime + 0.18);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    const partials: Array<{ ratio: number; gain: number; type: OscillatorType }> = [
      { ratio: 1, gain: 1.0, type: 'triangle' },
      { ratio: 2, gain: 0.35, type: 'sine' },
      { ratio: 3, gain: 0.14, type: 'sine' },
      { ratio: 4, gain: 0.06, type: 'sine' },
    ];

    filter.connect(env);
    env.connect(this.masterGain);

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const pGain = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.ratio, startTime);
      pGain.gain.value = p.gain;
      osc.connect(pGain);
      pGain.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + durationSec + 0.04);
    }
  }

  public playSequence(midis: number[], stepSec = 0.42, noteDurationSec = 0.55): void {
    midis.forEach((m, i) => {
      this.playNote(m, noteDurationSec, i * stepSec, 0.72);
    });
  }

  public playChord(midis: number[], durationSec = 1.25, arpeggiate = false): void {
    midis.forEach((m, i) => {
      this.playNote(m, durationSec, arpeggiate ? i * 0.09 : 0, 0.55);
    });
  }

  public playMetronomeClick(accent: boolean, atTime?: number): number {
    const ctx = this.ensureContext();
    if (!this.masterGain) return ctx.currentTime;
    const t = atTime ?? ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1120 : 760, t);
    osc.frequency.exponentialRampToValueAtTime(accent ? 620 : 420, t + 0.035);

    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(accent ? 0.55 : 0.32, t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.06);
    return t;
  }

  public playFeedbackChime(correct: boolean): void {
    if (correct) {
      this.playNote(72, 0.18, 0, 0.35);
      this.playNote(76, 0.25, 0.07, 0.35);
    } else {
      this.playNote(52, 0.22, 0, 0.32);
      this.playNote(51, 0.28, 0.08, 0.28);
    }
  }
}

export const audioEngine = new TaraAudioEngine();
