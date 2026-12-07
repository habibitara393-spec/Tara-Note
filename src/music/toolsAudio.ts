import { midiToFrequency } from './theory';

export type DrumKind =
  | 'kick'
  | 'snare'
  | 'hihat'
  | 'rim'
  | 'tonbak_low'
  | 'tonbak_high'
  | 'shaker';

export type TimeSigId = '2/4' | '3/4' | '4/4' | '6/8';

export interface AccompanimentStyle {
  id: string;
  title: string;
  description: string;
  timeSignature: TimeSigId;
  defaultBpm: number;
  stepsPerBar: number; // eighth-note grid: 4 (2/4), 6 (3/4), 8 (4/4), 6 (6/8)
  beatsPerBar: number;
  chordProgression: Array<{ rootMidi: number; intervals: number[] }>;
  pattern: Array<{ step: number; drums: DrumKind[]; bass?: boolean; chord?: boolean }>;
}

export const TIME_SIGNATURE_BEATS: Record<TimeSigId, number> = {
  '2/4': 2,
  '3/4': 3,
  '4/4': 4,
  '6/8': 6,
};

export const ACCOMPANIMENT_STYLES: AccompanimentStyle[] = [
  {
    id: 'pop_44',
    title: 'چهارضربی کلاسیک و پاپ (۴/۴)',
    description: 'همنوازی استاندارد کیک، اسنیر و های‌هت همراه با آکورد دو ماژور',
    timeSignature: '4/4',
    defaultBpm: 96,
    stepsPerBar: 8,
    beatsPerBar: 4,
    chordProgression: [
      { rootMidi: 48, intervals: [0, 4, 7] }, // C
      { rootMidi: 45, intervals: [0, 3, 7] }, // Am
      { rootMidi: 41, intervals: [0, 4, 7] }, // F
      { rootMidi: 43, intervals: [0, 4, 7] }, // G
    ],
    pattern: [
      { step: 0, drums: ['kick', 'hihat'], bass: true, chord: true },
      { step: 1, drums: ['hihat'] },
      { step: 2, drums: ['snare', 'hihat'] },
      { step: 3, drums: ['hihat'] },
      { step: 4, drums: ['kick', 'hihat'], chord: true },
      { step: 5, drums: ['hihat'] },
      { step: 6, drums: ['snare', 'hihat'] },
      { step: 7, drums: ['hihat'] },
    ],
  },
  {
    id: 'waltz_34',
    title: 'والس سه‌ضربی (۳/۴)',
    description: 'ضرب اول پرقدرت و دو ضرب پاسخ سبک برای تمرین قطعات سه‌چهارم',
    timeSignature: '3/4',
    defaultBpm: 108,
    stepsPerBar: 6,
    beatsPerBar: 3,
    chordProgression: [
      { rootMidi: 48, intervals: [0, 4, 7] }, // C
      { rootMidi: 41, intervals: [0, 4, 7] }, // F
      { rootMidi: 43, intervals: [0, 4, 7] }, // G
      { rootMidi: 48, intervals: [0, 4, 7] }, // C
    ],
    pattern: [
      { step: 0, drums: ['kick', 'shaker'], bass: true },
      { step: 2, drums: ['rim', 'shaker'], chord: true },
      { step: 4, drums: ['rim', 'shaker'], chord: true },
    ],
  },
  {
    id: 'march_24',
    title: 'مارش دوتایی پرانرژی (۲/۴)',
    description: 'الگوی منظم دوچهارم برای اتودهای سرعتی و تمرین آرپژ',
    timeSignature: '2/4',
    defaultBpm: 104,
    stepsPerBar: 4,
    beatsPerBar: 2,
    chordProgression: [
      { rootMidi: 45, intervals: [0, 3, 7] }, // Am
      { rootMidi: 43, intervals: [0, 4, 7] }, // G
      { rootMidi: 41, intervals: [0, 4, 7] }, // F
      { rootMidi: 40, intervals: [0, 4, 7] }, // E
    ],
    pattern: [
      { step: 0, drums: ['kick', 'hihat'], bass: true, chord: true },
      { step: 1, drums: ['hihat'] },
      { step: 2, drums: ['snare', 'hihat'], chord: true },
      { step: 3, drums: ['hihat'] },
    ],
  },
  {
    id: 'persian_68_upbeat',
    title: 'ریتم ۶/۸ ایرانی شاد',
    description: 'الگوی تنبک و دف با آکسان لنگ و شاد برای سازهای ایرانی و پاپ',
    timeSignature: '6/8',
    defaultBpm: 120,
    stepsPerBar: 6,
    beatsPerBar: 6,
    chordProgression: [
      { rootMidi: 45, intervals: [0, 3, 7] }, // Am
      { rootMidi: 43, intervals: [0, 4, 7] }, // G
      { rootMidi: 41, intervals: [0, 4, 7] }, // F
      { rootMidi: 40, intervals: [0, 4, 7] }, // E
    ],
    pattern: [
      { step: 0, drums: ['tonbak_low', 'shaker'], bass: true, chord: true },
      { step: 1, drums: ['tonbak_high'] },
      { step: 2, drums: ['tonbak_high', 'shaker'] },
      { step: 3, drums: ['tonbak_low', 'rim'], chord: true },
      { step: 4, drums: ['shaker'] },
      { step: 5, drums: ['tonbak_high', 'shaker'] },
    ],
  },
  {
    id: 'ballad_68',
    title: 'ریتم ۶/۸ آرام و ملودیک',
    description: 'همنوازی نرم شش‌هشتم مناسب آواز، ویولن، پیانو و قطعات احساسی',
    timeSignature: '6/8',
    defaultBpm: 72,
    stepsPerBar: 6,
    beatsPerBar: 6,
    chordProgression: [
      { rootMidi: 48, intervals: [0, 4, 7] },
      { rootMidi: 45, intervals: [0, 3, 7] },
      { rootMidi: 41, intervals: [0, 4, 7] },
      { rootMidi: 43, intervals: [0, 4, 7] },
    ],
    pattern: [
      { step: 0, drums: ['kick', 'hihat'], bass: true, chord: true },
      { step: 1, drums: ['hihat'] },
      { step: 2, drums: ['hihat'] },
      { step: 3, drums: ['rim', 'hihat'], chord: true },
      { step: 4, drums: ['hihat'] },
      { step: 5, drums: ['hihat'] },
    ],
  },
  {
    id: 'persian_tonbak_44',
    title: 'چهارمضراب و تمبک پایه (۴/۴)',
    description: 'ضرب‌گیری اصیل تم (بم) و بک (زیر) برای تمرین رپرتوار ایرانی',
    timeSignature: '4/4',
    defaultBpm: 92,
    stepsPerBar: 8,
    beatsPerBar: 4,
    chordProgression: [
      { rootMidi: 50, intervals: [0, 3, 7] }, // Dm
      { rootMidi: 48, intervals: [0, 4, 7] }, // C
      { rootMidi: 46, intervals: [0, 4, 7] }, // Bb
      { rootMidi: 45, intervals: [0, 4, 7] }, // A
    ],
    pattern: [
      { step: 0, drums: ['tonbak_low'], bass: true },
      { step: 1, drums: ['tonbak_high'] },
      { step: 2, drums: ['tonbak_high', 'shaker'], chord: true },
      { step: 3, drums: ['tonbak_high'] },
      { step: 4, drums: ['tonbak_low'], bass: true },
      { step: 5, drums: ['shaker'] },
      { step: 6, drums: ['tonbak_high', 'rim'], chord: true },
      { step: 7, drums: ['tonbak_high'] },
    ],
  },
];

export interface BuiltinPracticeSong {
  id: string;
  title: string;
  composerSubtitle: string;
  bpm: number;
  timeSignature: TimeSigId;
  keyLabel: string;
  durationSec: number;
}

export const BUILTIN_PRACTICE_SONGS: BuiltinPracticeSong[] = [
  {
    id: 'song_cmaj_etude',
    title: 'اتود ملودیک در دو ماژور',
    composerSubtitle: 'پیشنهادی برای نت‌خوانی، سلفژ و پیانو/گیتار',
    bpm: 84,
    timeSignature: '4/4',
    keyLabel: 'دو ماژور (C Major)',
    durationSec: 23,
  },
  {
    id: 'song_waltz_gmaj',
    title: 'والس بهاری در سُل ماژور',
    composerSubtitle: 'قطعه سه‌چهارم روان برای ویولن، فلوت و پیانو',
    bpm: 100,
    timeSignature: '3/4',
    keyLabel: 'سل ماژور (G Major)',
    durationSec: 22,
  },
  {
    id: 'song_dmin_rhythm',
    title: 'پیش‌درآمد ریتمیک در رِ مینور',
    composerSubtitle: 'همراهی پرانرژی برای تار، سنتور، عود و گیتار',
    bpm: 108,
    timeSignature: '4/4',
    keyLabel: 'ر مینور (D Minor)',
    durationSec: 20,
  },
  {
    id: 'song_isfahan_68',
    title: 'ترانه ملایم در لا مینور (۶/۸)',
    composerSubtitle: 'الگوی ترکیبی شش‌هشتم برای تمرین همراهی و آواز',
    bpm: 90,
    timeSignature: '6/8',
    keyLabel: 'لا مینور (A Minor)',
    durationSec: 22,
  },
];

class ToolsAudioSynthesizer {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public getContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.3);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    if (ctx === this.ctx) {
      this.noiseBuffer = buf;
    }
    return buf;
  }

  public playMetronomeClick(
    accent: boolean,
    volume = 0.8,
    atTime?: number,
    targetCtx?: BaseAudioContext,
    subdivision = false
  ): void {
    const ctx = targetCtx ?? this.getContext();
    const t = atTime ?? ctx.currentTime;
    const vol = Math.max(0, Math.min(1, volume));
    if (vol <= 0.001) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = subdivision ? 'sine' : 'triangle';
    const startFreq = subdivision ? 620 : accent ? 1320 : 880;
    const endFreq = subdivision ? 420 : accent ? 760 : 520;
    const peakGain = (subdivision ? 0.22 : accent ? 0.65 : 0.38) * vol;

    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.032);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peakGain, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playDrumHit(
    kind: DrumKind,
    volume = 0.75,
    atTime?: number,
    targetCtx?: BaseAudioContext
  ): void {
    const ctx = targetCtx ?? this.getContext();
    const t = atTime ?? ctx.currentTime;
    const vol = Math.max(0, Math.min(1, volume));
    if (vol <= 0.001) return;

    if (kind === 'kick' || kind === 'tonbak_low') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const fStart = kind === 'kick' ? 145 : 178;
      const fEnd = kind === 'kick' ? 44 : 68;
      const dur = kind === 'kick' ? 0.22 : 0.19;
      osc.frequency.setValueAtTime(fStart, t);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t + dur * 0.75);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.7 * vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      return;
    }

    if (kind === 'tonbak_high' || kind === 'rim') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(kind === 'tonbak_high' ? 420 : 720, t);
      osc.frequency.exponentialRampToValueAtTime(kind === 'tonbak_high' ? 210 : 410, t + 0.05);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.36 * vol, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.085);
      return;
    }

    // Snare, hihat, shaker use filtered noise
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    if (kind === 'snare') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900, t);
      filter.Q.setValueAtTime(0.8, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.42 * vol, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.16);

      const bodyOsc = ctx.createOscillator();
      const bodyG = ctx.createGain();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(185, t);
      bodyOsc.frequency.exponentialRampToValueAtTime(95, t + 0.08);
      bodyG.gain.setValueAtTime(0.0001, t);
      bodyG.gain.linearRampToValueAtTime(0.28 * vol, t + 0.002);
      bodyG.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      bodyOsc.connect(bodyG);
      bodyG.connect(ctx.destination);
      bodyOsc.start(t);
      bodyOsc.stop(t + 0.1);
      return;
    }

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(kind === 'hihat' ? 6200 : 4200, t);
    const dur = kind === 'hihat' ? 0.055 : 0.075;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime((kind === 'hihat' ? 0.22 : 0.18) * vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  public playPianoNoteAt(
    midi: number,
    durationSec: number,
    atTime: number,
    volume = 0.5,
    targetCtx?: BaseAudioContext
  ): void {
    const ctx = targetCtx ?? this.getContext();
    const freq = midiToFrequency(midi, 440);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5000, freq * 5.2), atTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 2.1), atTime + durationSec);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, atTime);
    env.gain.linearRampToValueAtTime(0.32 * volume, atTime + 0.014);
    env.gain.exponentialRampToValueAtTime(0.15 * volume, atTime + Math.min(0.2, durationSec * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, atTime + durationSec);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, atTime);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, atTime);
    const g2 = ctx.createGain();
    g2.gain.value = 0.28;

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);

    osc1.start(atTime);
    osc2.start(atTime);
    osc1.stop(atTime + durationSec + 0.03);
    osc2.stop(atTime + durationSec + 0.03);
  }

  public playBassNoteAt(
    midi: number,
    durationSec: number,
    atTime: number,
    volume = 0.5,
    targetCtx?: BaseAudioContext
  ): void {
    const ctx = targetCtx ?? this.getContext();
    const freq = midiToFrequency(midi, 440);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, atTime);

    g.gain.setValueAtTime(0.0001, atTime);
    g.gain.linearRampToValueAtTime(0.32 * volume, atTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, atTime + durationSec);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(atTime);
    osc.stop(atTime + durationSec + 0.03);
  }
}

export const toolsAudio = new ToolsAudioSynthesizer();

function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2 + 44;
  const arrayBuffer = new ArrayBuffer(length);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, length - 8, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, 'data');
  view.setUint32(40, buffer.length * numChannels * 2, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

const songBlobUrlCache = new Map<string, string>();

export async function getOrRenderBuiltinSongUrl(songId: string): Promise<string> {
  const cached = songBlobUrlCache.get(songId);
  if (cached) return cached;

  const song = BUILTIN_PRACTICE_SONGS.find((s) => s.id === songId) || BUILTIN_PRACTICE_SONGS[0];
  const sampleRate = 22050;
  const totalSamples = Math.floor(sampleRate * song.durationSec);
  const offline = new OfflineAudioContext(1, totalSamples, sampleRate);

  const beatSec = 60 / song.bpm;

  if (song.id === 'song_cmaj_etude') {
    const chords = [
      [48, 52, 55],
      [45, 48, 52],
      [41, 45, 48],
      [43, 47, 50],
    ];
    const melody = [
      60, 64, 67, 64, 69, 67, 64, 62,
      60, 62, 64, 67, 69, 71, 72, 67,
      65, 69, 72, 69, 67, 64, 62, 60,
      62, 65, 67, 71, 72, 67, 64, 60,
    ];
    for (let bar = 0; bar < 8; bar++) {
      const barStart = bar * 4 * beatSec;
      const ch = chords[bar % chords.length];
      toolsAudio.playBassNoteAt(ch[0] - 12, beatSec * 3.6, barStart, 0.55, offline);
      for (let b = 0; b < 4; b++) {
        const t = barStart + b * beatSec;
        if (b === 0 || b === 2) toolsAudio.playDrumHit('kick', 0.45, t, offline);
        else toolsAudio.playDrumHit('rim', 0.35, t, offline);
        toolsAudio.playDrumHit('hihat', 0.35, t + beatSec * 0.5, offline);
        if (b % 2 === 0) {
          ch.forEach((m) => toolsAudio.playPianoNoteAt(m, beatSec * 1.6, t, 0.22, offline));
        }
        const mNote = melody[(bar * 4 + b) % melody.length];
        toolsAudio.playPianoNoteAt(mNote, beatSec * 0.9, t, 0.65, offline);
      }
    }
  } else if (song.id === 'song_waltz_gmaj') {
    const chords = [
      [43, 47, 50], // G
      [48, 52, 55], // C
      [45, 48, 52], // Am
      [50, 54, 57], // D
    ];
    const melody = [
      67, 71, 74, 72, 71, 69, 67, 69, 71, 74, 72, 69,
      67, 74, 76, 74, 72, 71, 69, 71, 72, 74, 69, 67,
    ];
    for (let bar = 0; bar < 12; bar++) {
      const barStart = bar * 3 * beatSec;
      const ch = chords[bar % chords.length];
      for (let b = 0; b < 3; b++) {
        const t = barStart + b * beatSec;
        if (b === 0) {
          toolsAudio.playDrumHit('kick', 0.5, t, offline);
          toolsAudio.playBassNoteAt(ch[0] - 12, beatSec * 2.5, t, 0.55, offline);
        } else {
          toolsAudio.playDrumHit('shaker', 0.45, t, offline);
          ch.forEach((m) => toolsAudio.playPianoNoteAt(m, beatSec * 0.75, t, 0.22, offline));
        }
        const mNote = melody[(bar * 3 + b) % melody.length];
        toolsAudio.playPianoNoteAt(mNote, beatSec * 0.92, t, 0.62, offline);
      }
    }
  } else if (song.id === 'song_dmin_rhythm') {
    const chords = [
      [50, 53, 57], // Dm
      [48, 52, 55], // C
      [46, 50, 53], // Bb
      [45, 49, 52], // A
    ];
    const melody = [
      62, 65, 69, 67, 65, 64, 62, 65,
      69, 70, 72, 70, 69, 67, 65, 64,
      62, 64, 65, 69, 74, 72, 70, 69,
      65, 67, 69, 64, 62, 65, 64, 62,
    ];
    for (let bar = 0; bar < 9; bar++) {
      const barStart = bar * 4 * beatSec;
      const ch = chords[bar % chords.length];
      for (let b = 0; b < 4; b++) {
        const t = barStart + b * beatSec;
        toolsAudio.playDrumHit(b % 2 === 0 ? 'tonbak_low' : 'tonbak_high', 0.55, t, offline);
        toolsAudio.playDrumHit('shaker', 0.35, t + beatSec * 0.5, offline);
        if (b === 0) toolsAudio.playBassNoteAt(ch[0] - 12, beatSec * 1.9, t, 0.55, offline);
        if (b === 2) toolsAudio.playBassNoteAt(ch[2] - 12, beatSec * 1.8, t, 0.45, offline);
        ch.forEach((m) => toolsAudio.playPianoNoteAt(m, beatSec * 0.7, t, 0.2, offline));
        const mNote = melody[(bar * 4 + b) % melody.length];
        toolsAudio.playPianoNoteAt(mNote, beatSec * 0.85, t, 0.65, offline);
      }
    }
  } else {
    // song_isfahan_68
    const eighthSec = 60 / song.bpm / 2;
    const chords = [
      [45, 48, 52], // Am
      [43, 47, 50], // G
      [41, 45, 48], // F
      [40, 44, 47], // E
    ];
    const melody = [
      69, 71, 72, 71, 69, 67,
      64, 65, 67, 69, 67, 64,
      65, 67, 69, 72, 71, 69,
      67, 65, 64, 62, 64, 69,
    ];
    for (let bar = 0; bar < 11; bar++) {
      const barStart = bar * 6 * eighthSec;
      const ch = chords[bar % chords.length];
      for (let s = 0; s < 6; s++) {
        const t = barStart + s * eighthSec;
        if (s === 0) {
          toolsAudio.playDrumHit('tonbak_low', 0.58, t, offline);
          toolsAudio.playBassNoteAt(ch[0] - 12, eighthSec * 5.2, t, 0.55, offline);
        } else if (s === 3) {
          toolsAudio.playDrumHit('rim', 0.45, t, offline);
          ch.forEach((m) => toolsAudio.playPianoNoteAt(m, eighthSec * 2.5, t, 0.22, offline));
        } else {
          toolsAudio.playDrumHit('shaker', 0.3, t, offline);
        }
        const mNote = melody[(bar * 6 + s) % melody.length];
        toolsAudio.playPianoNoteAt(mNote, eighthSec * 0.9, t, 0.58, offline);
      }
    }
  }

  const rendered = await offline.startRendering();
  const wavBlob = encodeAudioBufferToWav(rendered);
  const url = URL.createObjectURL(wavBlob);
  songBlobUrlCache.set(song.id, url);
  return url;
}
