import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BASS_LINE_MIDI,
  BASS_SPACE_MIDI,
  classifyStaffPosition,
  frequencyToPitchInfo,
  generateSightReadingExamQuestions,
  getStaffStepOffset,
  midiToFrequency,
  midiToNoteSpec,
  parseNoteKeyToMidi,
  TREBLE_LINE_MIDI,
  TREBLE_SPACE_MIDI,
} from '../src/music/theory';
import { detectPitchYIN } from '../src/music/pitchDetector';
import {
  CURRICULUM_LESSONS,
  EXAM_STAGES,
  generateQuizQuestions,
  generateStageExamQuestions,
} from '../src/music/curriculum';
import { ALL_INSTRUMENT_IDS, getInstrumentLabel, INSTRUMENT_GROUPS } from '../src/music/instruments';
import {
  ACCOMPANIMENT_STYLES,
  BUILTIN_PRACTICE_SONGS,
  TIME_SIGNATURE_BEATS,
} from '../src/music/toolsAudio';
import {
  createInitialWorkspaceState,
  validateAndParseWorkspaceBackup,
} from '../src/services/localStore';

function makeHarmonicWave(freqHz: number, sampleRate: number, length: number): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    buf[i] =
      0.65 * Math.sin(2 * Math.PI * freqHz * t) +
      0.22 * Math.sin(2 * Math.PI * freqHz * 2 * t) +
      0.1 * Math.sin(2 * Math.PI * freqHz * 3 * t);
  }
  return buf;
}

// 1. Equal-temperament frequency & pitch math
assert.equal(Math.round(midiToFrequency(69, 440) * 100) / 100, 440);
assert.equal(Math.round(midiToFrequency(60, 440) * 100) / 100, 261.63);
assert.equal(Math.round(midiToFrequency(69, 415) * 100) / 100, 415);
const a4Info = frequencyToPitchInfo(440, 440);
assert.equal(a4Info.midi, 69);
assert.equal(a4Info.cents, 0);
assert.equal(a4Info.note.key, 'A4');

// 2. Staff geometry math + Line vs Space classification
assert.equal(getStaffStepOffset(midiToNoteSpec(64).diatonicStep, 'treble'), 0); // E4 bottom line
assert.equal(getStaffStepOffset(midiToNoteSpec(67).diatonicStep, 'treble'), 2); // G4 2nd line
assert.equal(getStaffStepOffset(midiToNoteSpec(77).diatonicStep, 'treble'), 8); // F5 top line
assert.equal(getStaffStepOffset(midiToNoteSpec(60).diatonicStep, 'treble'), -2); // C4 bottom ledger
assert.equal(getStaffStepOffset(midiToNoteSpec(43).diatonicStep, 'bass'), 0); // G2 bottom line
assert.equal(getStaffStepOffset(midiToNoteSpec(53).diatonicStep, 'bass'), 6); // F3 4th line
assert.equal(parseNoteKeyToMidi('F#4'), 66);
assert.equal(parseNoteKeyToMidi('Bb3'), 58);

for (const m of TREBLE_LINE_MIDI) {
  assert.equal(classifyStaffPosition(m, 'treble'), 'line', `Treble line expected for MIDI ${m}`);
}
for (const m of TREBLE_SPACE_MIDI) {
  assert.equal(classifyStaffPosition(m, 'treble'), 'space', `Treble space expected for MIDI ${m}`);
}
for (const m of BASS_LINE_MIDI) {
  assert.equal(classifyStaffPosition(m, 'bass'), 'line', `Bass line expected for MIDI ${m}`);
}
for (const m of BASS_SPACE_MIDI) {
  assert.equal(classifyStaffPosition(m, 'bass'), 'space', `Bass space expected for MIDI ${m}`);
}

// 3. YIN DSP pitch detector on synthetic harmonic audio buffers
const sr = 44100;
const testNotes = [
  { freq: 440, expectedMidi: 69 },
  { freq: 261.63, expectedMidi: 60 },
  { freq: 329.63, expectedMidi: 64 },
  { freq: 110, expectedMidi: 45 },
];
for (const tn of testNotes) {
  const buf = makeHarmonicWave(tn.freq, sr, 4096);
  const res = detectPitchYIN(buf, sr, 440);
  assert.equal(res.midi, tn.expectedMidi, `YIN failed for ${tn.freq}Hz: got ${res.midi}`);
  assert.ok(res.cents !== null && Math.abs(res.cents) <= 3, `Cents off for ${tn.freq}Hz: ${res.cents}`);
}
const silenceRes = detectPitchYIN(new Float32Array(4096), sr, 440);
assert.equal(silenceRes.midi, null);

// 4. Curriculum, Progressive 6-Stage Exams & Non-Repeating Signature Logic
assert.ok(CURRICULUM_LESSONS.length >= 7);
assert.equal(EXAM_STAGES.length, 6);

for (const stage of EXAM_STAGES) {
  const firstRun = generateStageExamQuestions(stage.stageNumber, 'both', []);
  assert.equal(firstRun.length, stage.questionCount);

  let prevTier = 1;
  for (const q of firstRun) {
    assert.ok(q.options.length >= 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
    assert.ok(q.prompt.length > 5);
    assert.ok((q.points || 0) >= stage.basePointsPerQuestion);
    const tier = q.difficultyTier || 1;
    assert.ok(tier >= prevTier, `Stage ${stage.stageNumber} tiers must progress monotonically`);
    prevTier = tier;
  }

  const firstSigs = firstRun.map((q) => q.signature || q.id);
  const secondRun = generateStageExamQuestions(stage.stageNumber, 'both', firstSigs);
  assert.equal(secondRun.length, stage.questionCount);
  const overlapCount = secondRun.filter((q) => firstSigs.includes(q.signature || q.id)).length;
  assert.ok(
    overlapCount < stage.questionCount,
    `Stage ${stage.stageNumber} should avoid repeating identical question signatures`
  );
}

for (const cat of ['notes', 'intervals', 'chords', 'rhythm', 'theory', 'comprehensive'] as const) {
  for (const lvl of ['beginner', 'intermediate', 'advanced'] as const) {
    const qs = generateQuizQuestions(cat, lvl, 'both', 10);
    assert.equal(qs.length, 10);
    for (const q of qs) {
      assert.ok(q.options.length >= 4);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
      assert.ok(q.prompt.length > 5);
    }
  }
}

// 5. Instruments catalog verification
assert.equal(INSTRUMENT_GROUPS.length, 3);
assert.ok(ALL_INSTRUMENT_IDS.includes('tar'));
assert.ok(ALL_INSTRUMENT_IDS.includes('santoor'));
assert.ok(ALL_INSTRUMENT_IDS.includes('piano'));
assert.equal(getInstrumentLabel('tar'), 'تار');
assert.equal(getInstrumentLabel('kamancheh'), 'کمانچه');

// 6. Sight Reading Exam question generator verification (lines, spaces, combined)
for (const clefPref of ['treble', 'bass', 'grand'] as const) {
  const linesQs = generateSightReadingExamQuestions('lines', clefPref, 'beginner', 'both');
  assert.equal(linesQs.length, 10);
  for (let i = 0; i < linesQs.length; i++) {
    const q = linesQs[i];
    assert.equal(q.positionType, 'line', `Lines exam must only emit line notes (${clefPref})`);
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.equal(q.options[q.correctIndex].midi, q.midi);
    for (const opt of q.options) {
      assert.equal(
        classifyStaffPosition(opt.midi, q.clef),
        'line',
        `Lines exam distractors must stay strictly on lines (${opt.key} on ${q.clef})`
      );
    }
    if (i > 0) {
      assert.notEqual(q.midi, linesQs[i - 1].midi, 'Lines exam must not repeat consecutive MIDIs');
    }
  }

  const spacesQs = generateSightReadingExamQuestions('spaces', clefPref, 'intermediate', 'solfege');
  assert.equal(spacesQs.length, 10);
  for (let i = 0; i < spacesQs.length; i++) {
    const q = spacesQs[i];
    assert.equal(q.positionType, 'space', `Spaces exam must only emit space notes (${clefPref})`);
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.equal(q.options[q.correctIndex].midi, q.midi);
    for (const opt of q.options) {
      assert.equal(
        classifyStaffPosition(opt.midi, q.clef),
        'space',
        `Spaces exam distractors must stay strictly in spaces (${opt.key} on ${q.clef})`
      );
    }
    if (i > 0) {
      assert.notEqual(q.midi, spacesQs[i - 1].midi, 'Spaces exam must not repeat consecutive MIDIs');
    }
  }

  const combinedQs = generateSightReadingExamQuestions('combined', clefPref, 'advanced', 'letter');
  assert.equal(combinedQs.length, 12);
  const hasLines = combinedQs.some((q) => q.positionType === 'line');
  const hasSpaces = combinedQs.some((q) => q.positionType === 'space');
  assert.ok(hasLines && hasSpaces, `Combined exam must include both lines and spaces (${clefPref})`);
  for (let i = 0; i < combinedQs.length; i++) {
    const q = combinedQs[i];
    assert.equal(q.options.length, 4);
    assert.equal(q.options[q.correctIndex].midi, q.midi);
    if (i > 0) {
      assert.notEqual(q.midi, combinedQs[i - 1].midi, 'Combined exam must not repeat consecutive MIDIs');
    }
  }
}

// 7. Tools section audio specifications verification
assert.equal(TIME_SIGNATURE_BEATS['2/4'], 2);
assert.equal(TIME_SIGNATURE_BEATS['3/4'], 3);
assert.equal(TIME_SIGNATURE_BEATS['4/4'], 4);
assert.equal(TIME_SIGNATURE_BEATS['6/8'], 6);
assert.ok(ACCOMPANIMENT_STYLES.length >= 6);
for (const style of ACCOMPANIMENT_STYLES) {
  assert.ok(style.defaultBpm >= 40 && style.defaultBpm <= 220);
  assert.ok(style.pattern.length > 0);
  assert.ok(style.chordProgression.length > 0);
}
assert.ok(BUILTIN_PRACTICE_SONGS.length >= 4);
for (const song of BUILTIN_PRACTICE_SONGS) {
  assert.ok(song.bpm >= 40 && song.bpm <= 220);
  assert.ok(song.durationSec > 10);
}

// 8. Backup JSON validation & sanitization verification
const initial = createInitialWorkspaceState();
initial.onboardingCompleted = true;
initial.profile.displayName = 'تارا هنرجو';
initial.profile.instrument = 'tar';
initial.passedExamStages = [1, 2];
const backupJson = JSON.stringify(initial);
const restored = validateAndParseWorkspaceBackup(backupJson);
assert.ok(restored !== null);
assert.equal(restored.profile.displayName, 'تارا هنرجو');
assert.equal(restored.profile.instrument, 'tar');
assert.deepEqual(restored.passedExamStages, [1, 2]);
assert.equal(validateAndParseWorkspaceBackup('{invalid json'), null);
assert.equal(validateAndParseWorkspaceBackup(JSON.stringify({ noProfile: true })), null);

// 9. Native Android build assets & offline readiness checks
const root = process.cwd();
const manifestXml = fs.readFileSync(
  path.join(root, 'android/app/src/main/AndroidManifest.xml'),
  'utf8'
);
assert.ok(manifestXml.includes('android.permission.RECORD_AUDIO'));
assert.ok(manifestXml.includes('android.permission.MODIFY_AUDIO_SETTINGS'));
assert.ok(manifestXml.includes('android:windowSoftInputMode="adjustResize"'));

const mainActivityJava = fs.readFileSync(
  path.join(root, 'android/app/src/main/java/com/taranote/app/MainActivity.java'),
  'utf8'
);
assert.ok(mainActivityJava.includes('TaraDownloadBridge'));
assert.ok(mainActivityJava.includes('OnBackPressedCallback'));
assert.ok(mainActivityJava.includes('setMediaPlaybackRequiresUserGesture(false)'));

const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.ok(!indexHtml.includes('fonts.googleapis.com'), 'No external Google Fonts CDN allowed for offline Android APK');

console.log('ALL_TARA_NOTE_TESTS_PASSED: 9/9 suites verified.');
