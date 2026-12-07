import type { ClefType, NotationSystem } from '../types/music';

export interface NoteSpec {
  midi: number;
  letter: string; // e.g., 'C', 'C#', 'Db'
  baseLetter: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
  accidental: '' | '#' | 'b';
  octave: number;
  key: string; // e.g. 'C4', 'F#4'
  solfege: string; // e.g. 'دو', 'فا دیز'
  diatonicStep: number; // C0 = 0, D0 = 1, ..., C4 = 28, E4 = 30
  frequencyHz: number;
}

const LETTER_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const SOLFEGE_BASE: Record<string, string> = {
  C: 'دو',
  D: 'ر',
  E: 'می',
  F: 'فا',
  G: 'سل',
  A: 'لا',
  B: 'سی',
};

const DIATONIC_OFFSETS: Record<string, number> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};

export function midiToFrequency(midi: number, referenceA4Hz = 440): number {
  return referenceA4Hz * Math.pow(2, (midi - 69) / 12);
}

export function frequencyToPitchInfo(
  freqHz: number,
  referenceA4Hz = 440
): {
  midi: number;
  cents: number;
  note: NoteSpec;
} {
  const exactMidi = 69 + 12 * Math.log2(freqHz / referenceA4Hz);
  const nearestMidi = Math.round(exactMidi);
  const cents = Math.round((exactMidi - nearestMidi) * 100);
  return {
    midi: nearestMidi,
    cents,
    note: midiToNoteSpec(nearestMidi, referenceA4Hz),
  };
}

export function midiToNoteSpec(midi: number, referenceA4Hz = 440): NoteSpec {
  const clamped = Math.max(24, Math.min(108, Math.round(midi)));
  const pitchClass = ((clamped % 12) + 12) % 12;
  const octave = Math.floor(clamped / 12) - 1;
  const rawName = LETTER_NAMES[pitchClass];
  const baseLetter = rawName[0] as NoteSpec['baseLetter'];
  const accidental = (rawName.length > 1 ? '#' : '') as '' | '#';
  const solfegeBase = SOLFEGE_BASE[baseLetter];
  const solfege = accidental === '#' ? `${solfegeBase} دیز` : solfegeBase;
  const diatonicStep = octave * 7 + DIATONIC_OFFSETS[baseLetter];

  return {
    midi: clamped,
    letter: rawName,
    baseLetter,
    accidental,
    octave,
    key: `${rawName}${octave}`,
    solfege,
    diatonicStep,
    frequencyHz: midiToFrequency(clamped, referenceA4Hz),
  };
}

export function parseNoteKeyToMidi(key: string): number {
  const match = key.trim().match(/^([A-Ga-g])([#b♯♭]?)(-?\d)$/);
  if (!match) return 60;
  const letter = match[1].toUpperCase();
  const acc = match[2];
  const octave = parseInt(match[3], 10);
  const baseSemi: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };
  let semi = baseSemi[letter];
  if (acc === '#' || acc === '♯') semi += 1;
  if (acc === 'b' || acc === '♭') semi -= 1;
  return (octave + 1) * 12 + semi;
}

export function formatNoteDisplay(
  note: NoteSpec,
  system: NotationSystem = 'both'
): string {
  const letterLabel = `${note.baseLetter}${note.accidental === '#' ? '♯' : note.accidental === 'b' ? '♭' : ''}${note.octave}`;
  const solfegeLabel = `${note.solfege} (${note.octave})`;
  if (system === 'letter') return letterLabel;
  if (system === 'solfege') return solfegeLabel;
  return `${note.solfege} · ${letterLabel}`;
}

export function getStaffStepOffset(
  diatonicStep: number,
  clef: 'treble' | 'bass'
): number {
  // Returns integer step relative to the BOTTOM line of the staff (0 = bottom line, 8 = top line)
  // Treble bottom line = E4 (4*7 + 2 = 30)
  // Bass bottom line = G2 (2*7 + 4 = 18)
  const bottomLineStep = clef === 'treble' ? 30 : 18;
  return diatonicStep - bottomLineStep;
}

export function getClefForMidi(midi: number, preferred: ClefType): 'treble' | 'bass' {
  if (preferred === 'treble') return 'treble';
  if (preferred === 'bass') return 'bass';
  return midi >= 60 ? 'treble' : 'bass';
}

export interface IntervalSpec {
  semitones: number;
  code: string;
  persianName: string;
  englishName: string;
  quality: 'مطبوع کامل' | 'مطبوع ناکامل' | 'نامطبوع';
}

export const INTERVALS: IntervalSpec[] = [
  { semitones: 1, code: 'm2', persianName: 'دوم کوچک', englishName: 'Minor 2nd', quality: 'نامطبوع' },
  { semitones: 2, code: 'M2', persianName: 'دوم بزرگ', englishName: 'Major 2nd', quality: 'نامطبوع' },
  { semitones: 3, code: 'm3', persianName: 'سوم کوچک', englishName: 'Minor 3rd', quality: 'مطبوع ناکامل' },
  { semitones: 4, code: 'M3', persianName: 'سوم بزرگ', englishName: 'Major 3rd', quality: 'مطبوع ناکامل' },
  { semitones: 5, code: 'P4', persianName: 'چهارم درست', englishName: 'Perfect 4th', quality: 'مطبوع کامل' },
  { semitones: 6, code: 'TT', persianName: 'چهارم افزوده (ترایتون)', englishName: 'Tritone', quality: 'نامطبوع' },
  { semitones: 7, code: 'P5', persianName: 'پنجم درست', englishName: 'Perfect 5th', quality: 'مطبوع کامل' },
  { semitones: 8, code: 'm6', persianName: 'ششم کوچک', englishName: 'Minor 6th', quality: 'مطبوع ناکامل' },
  { semitones: 9, code: 'M6', persianName: 'ششم بزرگ', englishName: 'Major 6th', quality: 'مطبوع ناکامل' },
  { semitones: 10, code: 'm7', persianName: 'هفتم کوچک', englishName: 'Minor 7th', quality: 'نامطبوع' },
  { semitones: 11, code: 'M7', persianName: 'هفتم بزرگ', englishName: 'Major 7th', quality: 'نامطبوع' },
  { semitones: 12, code: 'P8', persianName: 'اکتاو درست', englishName: 'Perfect Octave', quality: 'مطبوع کامل' },
];

export interface ChordSpec {
  id: string;
  persianName: string;
  englishName: string;
  symbolSuffix: string;
  intervals: number[];
  mood: string;
}

export const CHORD_TYPES: ChordSpec[] = [
  {
    id: 'major',
    persianName: 'سه‌صدایی ماژور',
    englishName: 'Major Triad',
    symbolSuffix: '',
    intervals: [0, 4, 7],
    mood: 'روشن، پایدار و استوار',
  },
  {
    id: 'minor',
    persianName: 'سه‌صدایی مینور',
    englishName: 'Minor Triad',
    symbolSuffix: 'm',
    intervals: [0, 3, 7],
    mood: 'ملایم، تأمل‌برانگیز و غمگین',
  },
  {
    id: 'diminished',
    persianName: 'سه‌صدایی کاسته',
    englishName: 'Diminished Triad',
    symbolSuffix: 'dim',
    intervals: [0, 3, 6],
    mood: 'پرتنش و نیازمند حل‌شدن',
  },
  {
    id: 'augmented',
    persianName: 'سه‌صدایی افزوده',
    englishName: 'Augmented Triad',
    symbolSuffix: 'aug',
    intervals: [0, 4, 8],
    mood: 'معلق و رؤیاگونه',
  },
  {
    id: 'dom7',
    persianName: 'هفتم نمایان',
    englishName: 'Dominant 7th',
    symbolSuffix: '7',
    intervals: [0, 4, 7, 10],
    mood: 'پرانرژی و کشاننده به تونیک',
  },
  {
    id: 'maj7',
    persianName: 'هفتم بزرگ',
    englishName: 'Major 7th',
    symbolSuffix: 'maj7',
    intervals: [0, 4, 7, 11],
    mood: 'لطیف، گرم و جزپسند',
  },
];

export interface ScaleSpec {
  id: string;
  persianName: string;
  englishName: string;
  steps: number[];
  formulaLabel: string;
}

export const SCALE_TYPES: ScaleSpec[] = [
  {
    id: 'major',
    persianName: 'گام ماژور (بزرگ)',
    englishName: 'Major (Ionian)',
    steps: [0, 2, 4, 5, 7, 9, 11, 12],
    formulaLabel: 'پرده - پرده - نیم‌پرده - پرده - پرده - پرده - نیم‌پرده',
  },
  {
    id: 'natural_minor',
    persianName: 'گام مینور تئوریک (طبیعی)',
    englishName: 'Natural Minor (Aeolian)',
    steps: [0, 2, 3, 5, 7, 8, 10, 12],
    formulaLabel: 'پرده - نیم‌پرده - پرده - پرده - نیم‌پرده - پرده - پرده',
  },
  {
    id: 'harmonic_minor',
    persianName: 'گام مینور هارمونیک',
    englishName: 'Harmonic Minor',
    steps: [0, 2, 3, 5, 7, 8, 11, 12],
    formulaLabel: 'پرده - نیم‌پرده - پرده - پرده - نیم‌پرده - یک‌ونیم‌پرده - نیم‌پرده',
  },
  {
    id: 'major_pentatonic',
    persianName: 'پنتاتونیک ماژور',
    englishName: 'Major Pentatonic',
    steps: [0, 2, 4, 7, 9, 12],
    formulaLabel: 'درجات ۱، ۲، ۳، ۵، ۶ گام ماژور',
  },
];

export interface CircleFifthsNode {
  majorKey: string;
  minorKey: string;
  persianMajor: string;
  sharpsOrFlats: number; // + for sharps, - for flats
  signatureLabel: string;
  rootMidi: number;
}

export const CIRCLE_OF_FIFTHS: CircleFifthsNode[] = [
  { majorKey: 'C', minorKey: 'Am', persianMajor: 'دو ماژور', sharpsOrFlats: 0, signatureLabel: 'بدون دیز و بمل', rootMidi: 60 },
  { majorKey: 'G', minorKey: 'Em', persianMajor: 'سل ماژور', sharpsOrFlats: 1, signatureLabel: '۱ دیز (F♯)', rootMidi: 67 },
  { majorKey: 'D', minorKey: 'Bm', persianMajor: 'ر ماژور', sharpsOrFlats: 2, signatureLabel: '۲ دیز (F♯, C♯)', rootMidi: 62 },
  { majorKey: 'A', minorKey: 'F♯m', persianMajor: 'لا ماژور', sharpsOrFlats: 3, signatureLabel: '۳ دیز (F♯, C♯, G♯)', rootMidi: 69 },
  { majorKey: 'E', minorKey: 'C♯m', persianMajor: 'می ماژور', sharpsOrFlats: 4, signatureLabel: '۴ دیز', rootMidi: 64 },
  { majorKey: 'B', minorKey: 'G♯m', persianMajor: 'سی ماژور', sharpsOrFlats: 5, signatureLabel: '۵ دیز', rootMidi: 71 },
  { majorKey: 'F♯', minorKey: 'D♯m', persianMajor: 'فا دیز ماژور', sharpsOrFlats: 6, signatureLabel: '۶ دیز', rootMidi: 66 },
  { majorKey: 'D♭', minorKey: 'B♭m', persianMajor: 'ر بمل ماژور', sharpsOrFlats: -5, signatureLabel: '۵ بمل', rootMidi: 61 },
  { majorKey: 'A♭', minorKey: 'Fm', persianMajor: 'لا بمل ماژور', sharpsOrFlats: -4, signatureLabel: '۴ بمل', rootMidi: 68 },
  { majorKey: 'E♭', minorKey: 'Cm', persianMajor: 'می بمل ماژور', sharpsOrFlats: -3, signatureLabel: '۳ بمل', rootMidi: 63 },
  { majorKey: 'B♭', minorKey: 'Gm', persianMajor: 'سی بمل ماژور', sharpsOrFlats: -2, signatureLabel: '۲ بمل', rootMidi: 70 },
  { majorKey: 'F', minorKey: 'Dm', persianMajor: 'فا ماژور', sharpsOrFlats: -1, signatureLabel: '۱ بمل (B♭)', rootMidi: 65 },
];

export const NATURAL_TREBLE_MIDI = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77]; // C4..F5
export const NATURAL_BASS_MIDI = [43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60]; // G2..C4
export const CHROMATIC_TREBLE_MIDI = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 74, 76, 77];

// Notes positioned strictly on the 5 staff lines (steps 0, 2, 4, 6, 8)
export const TREBLE_LINE_MIDI = [64, 67, 71, 74, 77]; // E4, G4, B4, D5, F5
export const BASS_LINE_MIDI = [43, 47, 50, 53, 57]; // G2, B2, D3, F3, A3

// Notes positioned strictly in the 4 spaces between staff lines (steps 1, 3, 5, 7)
export const TREBLE_SPACE_MIDI = [65, 69, 72, 76]; // F4, A4, C5, E5
export const BASS_SPACE_MIDI = [45, 48, 52, 55]; // A2, C3, E3, G3

export function classifyStaffPosition(midi: number, clef: ClefType): 'line' | 'space' {
  const spec = midiToNoteSpec(midi);
  const resolvedClef = getClefForMidi(midi, clef);
  const step = getStaffStepOffset(spec.diatonicStep, resolvedClef);
  return Math.abs(step) % 2 === 0 ? 'line' : 'space';
}

export function getStaffPositionDescription(midi: number, clef: ClefType): string {
  const spec = midiToNoteSpec(midi);
  const resolvedClef = getClefForMidi(midi, clef);
  const step = getStaffStepOffset(spec.diatonicStep, resolvedClef);
  const clefName = resolvedClef === 'treble' ? 'کلید سُل' : 'کلید فا';

  if (step >= 0 && step <= 8) {
    if (step % 2 === 0) {
      const lineNum = step / 2 + 1;
      return `خط ${lineNum} از پایین (${clefName})`;
    }
    const spaceNum = (step - 1) / 2 + 1;
    return `فضای ${spaceNum} از پایین (${clefName})`;
  }
  return step < 0 ? `خطوط اضافه پایین (${clefName})` : `خطوط اضافه بالا (${clefName})`;
}

export interface SightReadingQuizQuestion {
  id: string;
  midi: number;
  clef: 'treble' | 'bass';
  positionType: 'line' | 'space';
  positionLabel: string;
  options: Array<{
    midi: number;
    key: string;
    label: string;
    subLabel: string;
  }>;
  correctIndex: number;
  points: number;
}

function shuffleItems<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateSightReadingExamQuestions(
  category: 'lines' | 'spaces' | 'combined',
  clefPreference: ClefType,
  difficulty: 'beginner' | 'intermediate' | 'advanced',
  notationSystem: NotationSystem,
  referencePitchHz = 440,
  recentTargetKeys: string[] = []
): SightReadingQuizQuestion[] {
  const questionCount = category === 'combined' ? 12 : 10;
  const pointsPerQuestion =
    difficulty === 'beginner' ? 10 : difficulty === 'intermediate' ? 15 : 20;

  // Build strict target & option pools matching the requested category
  const getPoolForClef = (
    targetClef: 'treble' | 'bass',
    cat: 'lines' | 'spaces' | 'combined'
  ): number[] => {
    if (cat === 'lines') {
      return targetClef === 'treble' ? TREBLE_LINE_MIDI : BASS_LINE_MIDI;
    }
    if (cat === 'spaces') {
      return targetClef === 'treble' ? TREBLE_SPACE_MIDI : BASS_SPACE_MIDI;
    }
    if (difficulty === 'beginner') {
      return targetClef === 'treble'
        ? [...TREBLE_LINE_MIDI, ...TREBLE_SPACE_MIDI]
        : [...BASS_LINE_MIDI, ...BASS_SPACE_MIDI];
    }
    if (difficulty === 'intermediate') {
      return targetClef === 'treble' ? NATURAL_TREBLE_MIDI : NATURAL_BASS_MIDI;
    }
    return targetClef === 'treble' ? CHROMATIC_TREBLE_MIDI : NATURAL_BASS_MIDI;
  };

  interface PoolEntry {
    midi: number;
    clef: 'treble' | 'bass';
    pos: 'line' | 'space';
  }

  const buildEntries = (cat: 'lines' | 'spaces' | 'combined'): PoolEntry[] => {
    const list: PoolEntry[] = [];
    if (clefPreference === 'treble' || clefPreference === 'grand') {
      for (const m of getPoolForClef('treble', cat)) {
        list.push({ midi: m, clef: 'treble', pos: classifyStaffPosition(m, 'treble') });
      }
    }
    if (clefPreference === 'bass' || clefPreference === 'grand') {
      for (const m of getPoolForClef('bass', cat)) {
        list.push({ midi: m, clef: 'bass', pos: classifyStaffPosition(m, 'bass') });
      }
    }
    return list;
  };

  const recentSet = new Set(recentTargetKeys.slice(-6));
  const selectedTargets: PoolEntry[] = [];

  if (category === 'combined') {
    const lineEntries = shuffleItems(buildEntries('lines'));
    const spaceEntries = shuffleItems(buildEntries('spaces'));
    const allCombined = shuffleItems(buildEntries('combined'));

    // Ensure balanced random mix of lines and spaces in every combined exam
    const seeded: PoolEntry[] = [];
    for (let i = 0; i < 4; i++) {
      if (lineEntries.length > 0) seeded.push(lineEntries[i % lineEntries.length]);
      if (spaceEntries.length > 0) seeded.push(spaceEntries[i % spaceEntries.length]);
    }
    while (seeded.length < questionCount) {
      const candidate = allCombined[seeded.length % allCombined.length];
      seeded.push(candidate);
    }
    const ordered = shuffleItems(seeded);
    for (let i = 0; i < ordered.length; i++) {
      let item = ordered[i];
      if (i > 0 && item.midi === selectedTargets[i - 1].midi && allCombined.length > 1) {
        const alt = allCombined.find((e) => e.midi !== selectedTargets[i - 1].midi);
        if (alt) item = alt;
      }
      selectedTargets.push(item);
    }
  } else {
    const pool = buildEntries(category);
    const prioritized = [
      ...shuffleItems(pool.filter((e) => !recentSet.has(`${e.clef}_${e.midi}`))),
      ...shuffleItems(pool.filter((e) => recentSet.has(`${e.clef}_${e.midi}`))),
    ];
    let cursor = 0;
    let currentPass = prioritized;
    while (selectedTargets.length < questionCount) {
      if (cursor >= currentPass.length) {
        currentPass = shuffleItems(pool);
        cursor = 0;
      }
      let candidate = currentPass[cursor++];
      const prev = selectedTargets[selectedTargets.length - 1];
      if (prev && candidate.midi === prev.midi && pool.length > 1) {
        const alt = currentPass.find((e) => e.midi !== prev.midi) || pool.find((e) => e.midi !== prev.midi);
        if (alt) candidate = alt;
      }
      selectedTargets.push(candidate);
    }
  }

  // Build each question with category-matched (and clef-matched) distractors
  return selectedTargets.map((target, idx) => {
    const sameClefPool = buildEntries(category).filter((e) => e.clef === target.clef);
    const optionPool = sameClefPool.length >= 4 ? sameClefPool : buildEntries(category);
    const uniqueByMidi = Array.from(
      new Map(optionPool.map((e) => [e.midi, e])).values()
    );
    const distractors = shuffleItems(
      uniqueByMidi.filter((e) => e.midi !== target.midi)
    ).slice(0, 3);

    const optionEntries = shuffleItems([target, ...distractors]);
    const options = optionEntries.map((entry) => {
      const spec = midiToNoteSpec(entry.midi, referencePitchHz);
      const label = formatNoteDisplay(spec, notationSystem);
      const altSystem: NotationSystem = notationSystem === 'letter' ? 'solfege' : 'letter';
      const subLabel =
        notationSystem === 'both'
          ? `اکتاو ${spec.octave}`
          : formatNoteDisplay(spec, altSystem);
      return {
        midi: entry.midi,
        key: spec.key,
        label,
        subLabel,
      };
    });

    const correctIndex = options.findIndex((o) => o.midi === target.midi);
    return {
      id: `sr_q_${Date.now()}_${idx}_${target.midi}`,
      midi: target.midi,
      clef: target.clef,
      positionType: target.pos,
      positionLabel: getStaffPositionDescription(target.midi, target.clef),
      options,
      correctIndex,
      points: pointsPerQuestion,
    };
  });
}

export interface RhythmPatternSpec {
  id: string;
  title: string;
  timeSignature: [number, number];
  beatsPerBar: number;
  // Relative beat positions within bar (0 = beat 1, 1 = beat 2, 1.5 = beat 2-and, etc.)
  hitBeats: number[];
  notationLabels: string[];
  level: 'beginner' | 'intermediate' | 'advanced';
}

export const RHYTHM_PATTERNS: RhythmPatternSpec[] = [
  {
    id: 'r_44_quarters',
    title: 'چهارضربی پایه (نت‌های سیاه)',
    timeSignature: [4, 4],
    beatsPerBar: 4,
    hitBeats: [0, 1, 2, 3],
    notationLabels: ['سیاه', 'سیاه', 'سیاه', 'سیاه'],
    level: 'beginner',
  },
  {
    id: 'r_44_half_quarters',
    title: 'سفید و دو سیاه (۴/۴)',
    timeSignature: [4, 4],
    beatsPerBar: 4,
    hitBeats: [0, 2, 3],
    notationLabels: ['سفید', 'سیاه', 'سیاه'],
    level: 'beginner',
  },
  {
    id: 'r_34_waltz',
    title: 'ریتم والس سه‌ضربی (۳/۴)',
    timeSignature: [3, 4],
    beatsPerBar: 3,
    hitBeats: [0, 1, 2],
    notationLabels: ['سیاه (تکیه‌دار)', 'سیاه', 'سیاه'],
    level: 'beginner',
  },
  {
    id: 'r_44_eighths',
    title: 'ترکیب چنگ و سیاه (۴/۴)',
    timeSignature: [4, 4],
    beatsPerBar: 4,
    hitBeats: [0, 1, 1.5, 2, 3],
    notationLabels: ['سیاه', 'چنگ', 'چنگ', 'سیاه', 'سیاه'],
    level: 'intermediate',
  },
  {
    id: 'r_44_syncopation',
    title: 'سنکوپ و ضدضرب (۴/۴)',
    timeSignature: [4, 4],
    beatsPerBar: 4,
    hitBeats: [0, 1.5, 2.5, 3],
    notationLabels: ['سیاه نقطه‌دار', 'چنگ', 'چنگ', 'سیاه'],
    level: 'advanced',
  },
  {
    id: 'r_68_compound',
    title: 'میزان ترکیبی ۶/۸ (دوتایی ترکیبی)',
    timeSignature: [6, 8],
    beatsPerBar: 6,
    hitBeats: [0, 1, 2, 3, 5],
    notationLabels: ['چنگ', 'چنگ', 'چنگ', 'سیاه', 'چنگ'],
    level: 'advanced',
  },
];
