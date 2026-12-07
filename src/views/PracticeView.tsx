import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Ear,
  Mic,
  Music,
  Play,
  RotateCcw,
  Save,
  Square,
  Timer,
  Volume2,
  XCircle,
} from 'lucide-react';
import { StaffCanvas } from '../components/StaffCanvas';
import { audioEngine } from '../music/audioEngine';
import { detectPitchYIN, PitchDetectionFrame } from '../music/pitchDetector';
import {
  BASS_LINE_MIDI,
  BASS_SPACE_MIDI,
  CHORD_TYPES,
  formatNoteDisplay,
  generateSightReadingExamQuestions,
  INTERVALS,
  midiToNoteSpec,
  NATURAL_BASS_MIDI,
  NATURAL_TREBLE_MIDI,
  parseNoteKeyToMidi,
  RHYTHM_PATTERNS,
  SightReadingQuizQuestion,
  TREBLE_LINE_MIDI,
  TREBLE_SPACE_MIDI,
} from '../music/theory';
import type {
  ClefType,
  MistakeItemRecord,
  NotationSystem,
  PracticeSessionRecord,
  PracticeSubMode,
  SightReadingCategory,
  SkillLevel,
} from '../types/music';

interface PracticeViewProps {
  activeMode: PracticeSubMode;
  onModeChange: (mode: PracticeSubMode) => void;
  preferredClef: ClefType;
  notationSystem: NotationSystem;
  skillLevel: SkillLevel;
  referencePitchHz: number;
  mistakes: MistakeItemRecord[];
  onSaveSession: (
    session: Omit<PracticeSessionRecord, 'id' | 'uid' | 'createdAt' | 'createdAtMs'>
  ) => Promise<void>;
  onRecordMistake: (item: {
    itemType: MistakeItemRecord['itemType'];
    targetKey: string;
    label: string;
    clef: MistakeItemRecord['clef'];
  }) => Promise<void>;
  onResolveMistakeDrill: (mistakeId: string, markResolved: boolean) => Promise<void>;
}

const MODE_TABS: Array<{ id: PracticeSubMode; label: string }> = [
  { id: 'sight_reading', label: 'آزمون نت‌خوانی' },
  { id: 'ear_training', label: 'تربیت شنوایی' },
  { id: 'instrument_tuner', label: 'کوک و ساز واقعی' },
  { id: 'rhythm', label: 'ریتم و مترونوم' },
  { id: 'mistake_drill', label: 'اصلاح اشتباهات' },
];

const SIGHT_CATEGORY_INFO: Record<
  SightReadingCategory,
  { title: string; countLabel: string; description: string }
> = {
  lines: {
    title: 'آزمون نت‌های روی خطوط',
    countLabel: '۱۰ پرسش · صرفاً نت‌های روی ۵ خط حامل',
    description:
      'نمایش تصادفی نت‌های روی ۵ خط حامل با گزینه‌های متناسب با همین دسته و تصحیح آنی.',
  },
  spaces: {
    title: 'آزمون نت‌های بین خطوط',
    countLabel: '۱۰ پرسش · صرفاً نت‌های ۴ فضای حامل',
    description:
      'نمایش تصادفی نت‌های بین خطوط حامل با گزینه‌های اختصاصی فضاها و بازخورد فوری.',
  },
  combined: {
    title: 'آزمون ترکیبی (خطوط و بین خطوط)',
    countLabel: '۱۲ پرسش · ترکیب تصادفی کل حامل',
    description:
      'ترکیب تصادفی تمام نت‌های روی خطوط و بین خطوط با ثبت تفکیکی دقت در گزارش پیشرفت.',
  },
};

export const PracticeView: React.FC<PracticeViewProps> = ({
  activeMode,
  onModeChange,
  preferredClef,
  notationSystem,
  skillLevel,
  referencePitchHz,
  mistakes,
  onSaveSession,
  onRecordMistake,
  onResolveMistakeDrill,
}) => {
  // ---------------- SIGHT READING EXAM STATE ----------------
  const [srCategory, setSrCategory] = useState<SightReadingCategory>('lines');
  const [srShowGuide, setSrShowGuide] = useState<boolean>(false);
  const [srClef, setSrClef] = useState<ClefType>(preferredClef);
  const [srDifficulty, setSrDifficulty] = useState<SkillLevel>(skillLevel);
  const [srPhase, setSrPhase] = useState<'select' | 'running' | 'summary'>('select');
  const [srQuestions, setSrQuestions] = useState<SightReadingQuizQuestion[]>([]);
  const [srIdx, setSrIdx] = useState(0);
  const [srAnswers, setSrAnswers] = useState<Record<number, number>>({});
  const [srResponseTimes, setSrResponseTimes] = useState<number[]>([]);
  const [srRecentKeys, setSrRecentKeys] = useState<string[]>([]);
  const [srStartTime, setSrStartTime] = useState<number>(() => Date.now());
  const [srQuestionTime, setSrQuestionTime] = useState<number>(() => Date.now());
  const [srSavedMsg, setSrSavedMsg] = useState<string | null>(null);
  const srExamSavedRef = useRef(false);

  // ---------------- EAR TRAINING STATE ----------------
  const [earType, setEarType] = useState<'interval' | 'chord'>('interval');
  const [earTarget, setEarTarget] = useState<{
    rootMidi: number;
    midis: number[];
    answerKey: string;
    answerLabel: string;
  }>(() => ({
    rootMidi: 60,
    midis: [60, 67],
    answerKey: 'P5',
    answerLabel: 'پنجم درست',
  }));
  const [earFeedback, setEarFeedback] = useState<{
    status: 'idle' | 'correct' | 'wrong';
    message: string;
  }>({ status: 'idle', message: 'روی «پخش صدا» بزنید و فاصله یا آکورد را تشخیص دهید.' });
  const [earAttempts, setEarAttempts] = useState(0);
  const [earCorrect, setEarCorrect] = useState(0);
  const [earWeakKeys, setEarWeakKeys] = useState<string[]>([]);
  const [earStartTime, setEarStartTime] = useState<number>(() => Date.now());
  const [earSavedMsg, setEarSavedMsg] = useState<string | null>(null);

  // ---------------- MICROPHONE PITCH & TUNER STATE ----------------
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [pitchFrame, setPitchFrame] = useState<PitchDetectionFrame>({
    frequencyHz: null,
    clarity: 0,
    rms: 0,
    midi: null,
    cents: null,
    note: null,
  });
  const [tunerChallengeMidi, setTunerChallengeMidi] = useState<number>(67);
  const [tunerHits, setTunerHits] = useState(0);
  const [tunerAttempts, setTunerAttempts] = useState(0);
  const [tunerStartTime, setTunerStartTime] = useState<number>(() => Date.now());
  const [tunerHoldCount, setTunerHoldCount] = useState(0);
  const [tunerBanner, setTunerBanner] = useState<string | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stableMatchFramesRef = useRef(0);

  // ---------------- RHYTHM & METRONOME STATE ----------------
  const [bpm, setBpm] = useState<number>(84);
  const [selectedPatternId, setSelectedPatternId] = useState<string>(RHYTHM_PATTERNS[0].id);
  const [metroRunning, setMetroRunning] = useState(false);
  const [currentBeatIdx, setCurrentBeatIdx] = useState<number>(-1);
  const [rhythmChallengeActive, setRhythmChallengeActive] = useState(false);
  const [rhythmTapErrorsMs, setRhythmTapErrorsMs] = useState<number[]>([]);
  const [rhythmHitsCount, setRhythmHitsCount] = useState(0);
  const [rhythmTotalExpected, setRhythmTotalExpected] = useState(0);
  const [rhythmFeedback, setRhythmFeedback] = useState<string>(
    'دکمه مترونوم را روشن کنید یا «شروع چالش ضرب» را بزنید و هم‌زمان با ضرب کلید Space یا دکمه ضربه را بزنید.'
  );

  const metroTimerRef = useRef<number | null>(null);
  const nextNoteTimeRef = useRef<number>(0);
  const beatCounterRef = useRef<number>(0);
  const expectedHitTimesRef = useRef<number[]>([]);
  const matchedHitSetRef = useRef<Set<number>>(new Set());

  // ---------------- MISTAKE DRILL STATE ----------------
  const activeMistakes = useMemo(
    () =>
      [...mistakes]
        .filter((m) => m.status === 'active')
        .sort((a, b) => (b.errorCount || 1) - (a.errorCount || 1)),
    [mistakes]
  );
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillFeedback, setDrillFeedback] = useState<string | null>(null);

  // Sync reference pitch to audioEngine
  useEffect(() => {
    audioEngine.setReferencePitch(referencePitchHz);
  }, [referencePitchHz]);

  // ---------------- SIGHT READING EXAM ACTIONS ----------------
  const startSightExam = useCallback(
    (category: SightReadingCategory = srCategory) => {
      const generated = generateSightReadingExamQuestions(
        category,
        srClef,
        srDifficulty,
        notationSystem,
        referencePitchHz,
        srRecentKeys
      );
      setSrCategory(category);
      setSrQuestions(generated);
      setSrIdx(0);
      setSrAnswers({});
      setSrResponseTimes([]);
      setSrStartTime(Date.now());
      setSrQuestionTime(Date.now());
      setSrSavedMsg(null);
      srExamSavedRef.current = false;
      setSrPhase('running');
    },
    [notationSystem, referencePitchHz, srCategory, srClef, srDifficulty, srRecentKeys]
  );

  const generateNextEarChallenge = useCallback((kind: 'interval' | 'chord') => {
    const rootMidi = 57 + Math.floor(Math.random() * 10);
    if (kind === 'interval') {
      const pool =
        skillLevel === 'beginner'
          ? INTERVALS.filter((i) => [2, 3, 4, 5, 7, 12].includes(i.semitones))
          : INTERVALS;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      const midis = [rootMidi, rootMidi + chosen.semitones];
      setEarTarget({
        rootMidi,
        midis,
        answerKey: chosen.code,
        answerLabel: chosen.persianName,
      });
      audioEngine.playSequence(midis, 0.45, 0.55);
    } else {
      const pool = skillLevel === 'beginner' ? CHORD_TYPES.slice(0, 3) : CHORD_TYPES;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      const midis = chosen.intervals.map((i) => rootMidi + i);
      setEarTarget({
        rootMidi,
        midis,
        answerKey: chosen.id,
        answerLabel: chosen.persianName,
      });
      audioEngine.playChord(midis, 1.15, false);
    }
    setEarFeedback({ status: 'idle', message: 'گوش دهید و گزینه درست را انتخاب کنید.' });
  }, [skillLevel]);

  // ---------------- MICROPHONE STOP/START ----------------
  const stopMicrophone = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close();
      micCtxRef.current = null;
    }
    analyserRef.current = null;
    setMicActive(false);
    stableMatchFramesRef.current = 0;
  }, []);

  useEffect(() => {
    const onAndroidBack = (e: Event) => {
      if (activeMode === 'sight_reading' && srPhase !== 'select') {
        e.preventDefault();
        setSrPhase('select');
      }
    };
    window.addEventListener('tara:android-back', onAndroidBack);
    return () => window.removeEventListener('tara:android-back', onAndroidBack);
  }, [activeMode, srPhase]);

  useEffect(() => {
    return () => {
      stopMicrophone();
      if (metroTimerRef.current !== null) {
        window.clearInterval(metroTimerRef.current);
      }
    };
  }, [stopMicrophone]);

  const handleSelectSightOption = useCallback(
    (optionIndex: number) => {
      // Prevent re-answering or multi-scoring on the same question
      if (srAnswers[srIdx] !== undefined) return;
      const q = srQuestions[srIdx];
      if (!q) return;

      const responseMs = Math.max(150, Date.now() - srQuestionTime);
      const isCorrect = optionIndex === q.correctIndex;
      const specTarget = midiToNoteSpec(q.midi, referencePitchHz);

      setSrAnswers((prev) => ({ ...prev, [srIdx]: optionIndex }));
      setSrResponseTimes((prev) => [...prev, responseMs]);
      setSrRecentKeys((prev) => [...prev, `${q.clef}_${q.midi}`].slice(-12));

      if (isCorrect) {
        audioEngine.playFeedbackChime(true);
      } else {
        audioEngine.playFeedbackChime(false);
        void onRecordMistake({
          itemType: 'note',
          targetKey: specTarget.key,
          label: `نت ${formatNoteDisplay(specTarget, 'both')}`,
          clef: q.clef,
        });
      }
    },
    [onRecordMistake, referencePitchHz, srAnswers, srIdx, srQuestionTime, srQuestions]
  );

  // Keep latest handlers in refs for RAF pitch loop
  const activeModeRef = useRef(activeMode);
  activeModeRef.current = activeMode;
  const tunerChallengeMidiRef = useRef(tunerChallengeMidi);
  tunerChallengeMidiRef.current = tunerChallengeMidi;

  const startMicrophone = async () => {
    setMicError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('مرورگر شما از دسترسی به میکروفون پشتیبانی نمی‌کند.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);

      micStreamRef.current = stream;
      micCtxRef.current = ctx;
      analyserRef.current = analyser;
      setMicActive(true);

      const buffer = new Float32Array(analyser.fftSize);

      const loop = () => {
        if (!analyserRef.current || !micCtxRef.current) return;
        analyserRef.current.getFloatTimeDomainData(buffer);

        // Draw live oscilloscope waveform
        const canvas = waveCanvasRef.current;
        if (canvas) {
          const cctx = canvas.getContext('2d');
          if (cctx) {
            const w = canvas.width;
            const h = canvas.height;
            cctx.clearRect(0, 0, w, h);
            cctx.strokeStyle = '#3b82f6';
            cctx.lineWidth = 2;
            cctx.beginPath();
            const step = Math.max(1, Math.floor(buffer.length / w));
            for (let x = 0; x < w; x++) {
              const v = buffer[x * step] || 0;
              const y = h / 2 + v * (h * 0.42);
              if (x === 0) cctx.moveTo(x, y);
              else cctx.lineTo(x, y);
            }
            cctx.stroke();
          }
        }

        const frame = detectPitchYIN(buffer, micCtxRef.current.sampleRate, referencePitchHz);
        setPitchFrame(frame);

        if (frame.midi !== null && frame.cents !== null && frame.clarity > 0.78) {
          if (
            activeModeRef.current === 'instrument_tuner' &&
            frame.midi === tunerChallengeMidiRef.current &&
            Math.abs(frame.cents) <= 22
          ) {
            stableMatchFramesRef.current += 1;
            setTunerHoldCount(stableMatchFramesRef.current);
            if (stableMatchFramesRef.current >= 14) {
              stableMatchFramesRef.current = 0;
              setTunerHoldCount(0);
              setTunerHits((h) => h + 1);
              setTunerAttempts((a) => a + 1);
              audioEngine.playFeedbackChime(true);
              const pool = NATURAL_TREBLE_MIDI;
              const next = pool[Math.floor(Math.random() * pool.length)];
              setTunerChallengeMidi(next);
              setTunerBanner('نت با کوک دقیق شناسایی شد! نت بعدی را بنوازید.');
            }
          } else {
            stableMatchFramesRef.current = Math.max(0, stableMatchFramesRef.current - 1);
            setTunerHoldCount(stableMatchFramesRef.current);
          }
        } else {
          stableMatchFramesRef.current = 0;
          setTunerHoldCount(0);
        }

        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      setMicError(
        err instanceof Error
          ? err.message
          : 'دسترسی به میکروفون مسدود است. لطفاً مجوز میکروفون مرورگر را فعال کنید.'
      );
      stopMicrophone();
    }
  };

  // ---------------- METRONOME & RHYTHM ENGINE ----------------
  const activePattern = useMemo(
    () => RHYTHM_PATTERNS.find((p) => p.id === selectedPatternId) || RHYTHM_PATTERNS[0],
    [selectedPatternId]
  );

  const stopMetronome = useCallback(() => {
    if (metroTimerRef.current !== null) {
      window.clearInterval(metroTimerRef.current);
      metroTimerRef.current = null;
    }
    setMetroRunning(false);
    setRhythmChallengeActive(false);
    setCurrentBeatIdx(-1);
  }, []);

  const startMetronome = (withChallenge: boolean) => {
    stopMetronome();
    const secPerBeat = 60 / bpm;
    const beatsPerBar = activePattern.beatsPerBar;
    const baseTime = audioEngine.getCurrentTime() + 0.08;
    nextNoteTimeRef.current = baseTime;
    beatCounterRef.current = 0;

    if (withChallenge) {
      // Bar 0 = 1 bar count-in, Bar 1 = target pattern hits
      const targets = activePattern.hitBeats.map(
        (b) => baseTime + (beatsPerBar + b) * secPerBeat
      );
      expectedHitTimesRef.current = targets;
      matchedHitSetRef.current = new Set();
      setRhythmTapErrorsMs([]);
      setRhythmHitsCount(0);
      setRhythmTotalExpected(targets.length);
      setRhythmChallengeActive(true);
      setRhythmFeedback(`شمارش معکوس (${beatsPerBar} ضرب)... از میزان دوم الگوی ریتم را با Space یا دکمه ضربه بزنید!`);
    }

    setMetroRunning(true);

    metroTimerRef.current = window.setInterval(() => {
      const now = audioEngine.getCurrentTime();
      while (nextNoteTimeRef.current < now + 0.12) {
        const beatInBar = beatCounterRef.current % beatsPerBar;
        const scheduledTime = nextNoteTimeRef.current;
        audioEngine.playMetronomeClick(beatInBar === 0, scheduledTime);

        const visualIdx = beatInBar;
        const delayMs = Math.max(0, (scheduledTime - now) * 1000);
        window.setTimeout(() => {
          setCurrentBeatIdx(visualIdx);
        }, delayMs);

        if (withChallenge && beatCounterRef.current === beatsPerBar * 2) {
          // Challenge bar finished! Evaluate
          window.setTimeout(() => {
            stopMetronome();
            const hits = matchedHitSetRef.current.size;
            const total = expectedHitTimesRef.current.length;
            setRhythmFeedback(
              `پایان چالش ریتم! ${hits} از ${total} ضرب به موقع نواخته شد.`
            );
          }, delayMs + 250);
        }

        nextNoteTimeRef.current += secPerBeat;
        beatCounterRef.current += 1;
      }
    }, 25);
  };

  const handleRhythmTap = useCallback(() => {
    const tapTime = audioEngine.getCurrentTime();
    audioEngine.playNote(76, 0.08, 0, 0.45);

    if (!rhythmChallengeActive) return;

    let bestIdx = -1;
    let bestOffsetMs = Infinity;
    expectedHitTimesRef.current.forEach((expTime, idx) => {
      if (matchedHitSetRef.current.has(idx)) return;
      const diffMs = Math.round((tapTime - expTime) * 1000);
      if (Math.abs(diffMs) < Math.abs(bestOffsetMs)) {
        bestOffsetMs = diffMs;
        bestIdx = idx;
      }
    });

    if (bestIdx !== -1 && Math.abs(bestOffsetMs) <= 280) {
      matchedHitSetRef.current.add(bestIdx);
      setRhythmHitsCount(matchedHitSetRef.current.size);
      setRhythmTapErrorsMs((prev) => [...prev, bestOffsetMs]);
      const dirLabel = bestOffsetMs === 0 ? 'کاملاً دقیق' : bestOffsetMs > 0 ? `${bestOffsetMs}ms دیرتر` : `${Math.abs(bestOffsetMs)}ms زودتر`;
      setRhythmFeedback(`ضرب ثبت شد (${dirLabel})`);
    } else {
      setRhythmFeedback('ضربه خارج از پنجره ریتمیک بود.');
    }
  }, [rhythmChallengeActive]);

  useEffect(() => {
    if (activeMode !== 'rhythm') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        handleRhythmTap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeMode, handleRhythmTap]);

  // ---------------- SAVE SESSION HANDLERS ----------------
  const finalizeAndSaveSightExam = async () => {
    if (srExamSavedRef.current || srQuestions.length === 0) {
      setSrPhase('summary');
      return;
    }
    srExamSavedRef.current = true;

    let correctCount = 0;
    let linesCorrect = 0;
    let linesTotal = 0;
    let spacesCorrect = 0;
    let spacesTotal = 0;
    let earnedPoints = 0;
    const weakNotes: string[] = [];

    srQuestions.forEach((q, idx) => {
      const chosen = srAnswers[idx];
      const ok = chosen === q.correctIndex;
      if (ok) {
        correctCount += 1;
        earnedPoints += q.points;
      } else {
        const key = midiToNoteSpec(q.midi, referencePitchHz).key;
        if (!weakNotes.includes(key)) weakNotes.push(key);
      }

      if (q.positionType === 'line') {
        linesTotal += 1;
        if (ok) linesCorrect += 1;
      } else {
        spacesTotal += 1;
        if (ok) spacesCorrect += 1;
      }
    });

    const totalAttempts = srQuestions.length;
    const accuracy = Math.round((correctCount / Math.max(1, totalAttempts)) * 1000) / 10;
    const avgRes =
      srResponseTimes.length > 0
        ? Math.round(srResponseTimes.reduce((a, b) => a + b, 0) / srResponseTimes.length)
        : 0;
    const durationSeconds = Math.max(5, Math.round((Date.now() - srStartTime) / 1000));
    const bonusXp = accuracy >= 80 ? 25 : 5;

    await onSaveSession({
      mode: 'sight_reading',
      sightCategory: srCategory,
      breakdown: { linesCorrect, linesTotal, spacesCorrect, spacesTotal },
      clef: srClef,
      durationSeconds,
      totalAttempts,
      correctAttempts: correctCount,
      accuracy,
      avgResponseMs: avgRes,
      avgTimingOffsetMs: 0,
      xpEarned: earnedPoints + bonusXp,
      weakNotes: weakNotes.slice(0, 12),
    });

    setSrSavedMsg(
      `نتیجه «${SIGHT_CATEGORY_INFO[srCategory].title}» (${correctCount}/${totalAttempts} · ${accuracy}%) با موفقیت در گزارش پیشرفت ذخیره شد.`
    );
    setSrPhase('summary');
  };

  const advanceSightQuestion = () => {
    if (srIdx < srQuestions.length - 1) {
      setSrIdx((i) => i + 1);
      setSrQuestionTime(Date.now());
    } else {
      void finalizeAndSaveSightExam();
    }
  };

  const saveEarSession = async () => {
    if (earAttempts === 0) return;
    const durationSeconds = Math.max(10, Math.round((Date.now() - earStartTime) / 1000));
    const accuracy = Math.round((earCorrect / earAttempts) * 1000) / 10;
    await onSaveSession({
      mode: 'ear_training',
      clef: 'treble',
      durationSeconds,
      totalAttempts: earAttempts,
      correctAttempts: earCorrect,
      accuracy,
      avgResponseMs: 0,
      avgTimingOffsetMs: 0,
      xpEarned: earCorrect * 14 + (accuracy >= 80 ? 25 : 5),
      weakNotes: earWeakKeys,
    });
    setEarSavedMsg(`جلسه تربیت شنوایی (${earCorrect}/${earAttempts}) ذخیره شد.`);
    setEarAttempts(0);
    setEarCorrect(0);
    setEarWeakKeys([]);
    setEarStartTime(Date.now());
  };

  const saveTunerSession = async () => {
    const total = Math.max(1, tunerAttempts);
    const accuracy = Math.round((tunerHits / total) * 1000) / 10;
    const durationSeconds = Math.max(10, Math.round((Date.now() - tunerStartTime) / 1000));
    await onSaveSession({
      mode: 'instrument_tuner',
      clef: 'pitch',
      durationSeconds,
      totalAttempts: total,
      correctAttempts: tunerHits,
      accuracy,
      avgResponseMs: 0,
      avgTimingOffsetMs: 0,
      xpEarned: tunerHits * 15 + 10,
      weakNotes: [],
    });
    setTunerBanner('جلسه تمرین با ساز واقعی ذخیره شد.');
    setTunerHits(0);
    setTunerAttempts(0);
    setTunerStartTime(Date.now());
  };

  const saveRhythmSession = async () => {
    if (rhythmTotalExpected === 0) return;
    const avgOffset =
      rhythmTapErrorsMs.length > 0
        ? Math.round(
            rhythmTapErrorsMs.reduce((a, b) => a + b, 0) / rhythmTapErrorsMs.length
          )
        : 0;
    const acc = Math.round((rhythmHitsCount / rhythmTotalExpected) * 1000) / 10;
    await onSaveSession({
      mode: 'rhythm',
      clef: 'rhythm',
      durationSeconds: 30,
      totalAttempts: rhythmTotalExpected,
      correctAttempts: rhythmHitsCount,
      accuracy: acc,
      avgResponseMs: 0,
      avgTimingOffsetMs: avgOffset,
      xpEarned: rhythmHitsCount * 15,
      weakNotes: [],
    });
    setRhythmFeedback('عملکرد ریتم شما در پایگاه داده ثبت شد.');
  };

  // ---------------- MISTAKE DRILL ACTIVE ITEM ----------------
  const currentMistake = activeMistakes[drillIdx % Math.max(1, activeMistakes.length)];
  const currentMistakeMidi =
    currentMistake?.itemType === 'note' ? parseNoteKeyToMidi(currentMistake.targetKey) : 60;

  const drillNoteOptions = useMemo(() => {
    if (!currentMistake || currentMistake.itemType !== 'note') return [];
    const basePool = currentMistake.clef === 'bass' ? NATURAL_BASS_MIDI : NATURAL_TREBLE_MIDI;
    const uniquePool = Array.from(new Set([currentMistakeMidi, ...basePool]));
    const distractors = uniquePool
      .filter((m) => m !== currentMistakeMidi)
      .sort((a, b) => Math.abs(a - currentMistakeMidi) - Math.abs(b - currentMistakeMidi))
      .slice(0, 3);
    const merged = [currentMistakeMidi, ...distractors];
    // Deterministic rotation based on drillIdx + target midi so it stays varied yet stable during render
    const offset = (drillIdx + currentMistakeMidi) % merged.length;
    return [...merged.slice(offset), ...merged.slice(0, offset)];
  }, [currentMistake, currentMistakeMidi, drillIdx]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            استودیوی تمرین تعاملی TARA NOTE
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            پنج موتور تمرینی متصل به سنتز صدا، میکروفون زنده و پرونده پیشرفت شما
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          {MODE_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onModeChange(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeMode === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {t.label}
              {t.id === 'mistake_drill' && activeMistakes.length > 0 && (
                <span className="mr-1.5 font-mono-nums text-rose-600 dark:text-rose-400">
                  ({activeMistakes.length})
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 1. UNIFIED SIGHT READING EXAM («آزمون نت‌خوانی») */}
      {activeMode === 'sight_reading' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          {/* Header & Config Strip */}
          {srPhase === 'select' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    آزمون نت‌خوانی
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    دسته آزمون موردنظر را انتخاب کنید؛ نت‌ها در هر اجرا به‌صورت تصادفی چیده می‌شوند و نتایج در گزارش پیشرفت ذخیره می‌شوند.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={srClef}
                    onChange={(e) => setSrClef(e.target.value as ClefType)}
                    className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-200"
                    aria-label="انتخاب کلید خط حامل"
                  >
                    <option value="treble">کلید سُل (Treble)</option>
                    <option value="bass">کلید فا (Bass)</option>
                    <option value="grand">دو خط حامل (Grand)</option>
                  </select>

                  <select
                    value={srDifficulty}
                    onChange={(e) => setSrDifficulty(e.target.value as SkillLevel)}
                    className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-200"
                    aria-label="سطح آزمون نت‌خوانی"
                  >
                    <option value="beginner">مقدماتی (۱۰ امتیاز/سؤال)</option>
                    <option value="intermediate">متوسط (۱۵ امتیاز/سؤال)</option>
                    <option value="advanced">پیشرفته (۲۰ امتیاز/سؤال)</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setSrShowGuide((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      srShowGuide
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{srShowGuide ? 'بستن راهنما' : 'راهنمای نت‌ها'}</span>
                  </button>
                </div>
              </div>

              {srShowGuide && (
                <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                  {(() => {
                    const refClef: 'treble' | 'bass' = srClef === 'bass' ? 'bass' : 'treble';
                    const lineMidis = refClef === 'bass' ? BASS_LINE_MIDI : TREBLE_LINE_MIDI;
                    const spaceMidis = refClef === 'bass' ? BASS_SPACE_MIDI : TREBLE_SPACE_MIDI;
                    const guideMidis =
                      srCategory === 'lines'
                        ? lineMidis
                        : srCategory === 'spaces'
                          ? spaceMidis
                          : refClef === 'bass'
                            ? [43, 45, 47, 48, 50, 52, 53, 55, 57]
                            : [64, 65, 67, 69, 71, 72, 74, 76, 77];

                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              مرور پیش از آزمون: {SIGHT_CATEGORY_INFO[srCategory].title}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                              {srCategory === 'lines'
                                ? '۵ خط حامل از پایین به بالا شمرده می‌شوند.'
                                : srCategory === 'spaces'
                                  ? '۴ فضای بین خطوط حامل از پایین به بالا شمرده می‌شوند.'
                                  : 'پله‌های خط حامل به‌صورت یک‌درمیان روی خط و در فضا قرار می‌گیرند.'}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {(['lines', 'spaces', 'combined'] as SightReadingCategory[]).map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setSrCategory(c)}
                                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border cursor-pointer ${
                                  srCategory === c
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {c === 'lines' ? 'خطوط' : c === 'spaces' ? 'بین خطوط' : 'ترکیبی'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <StaffCanvas
                          notes={guideMidis.map((m, idx) => ({
                            midi: m,
                            state:
                              srCategory === 'spaces'
                                ? 'detected'
                                : srCategory === 'lines'
                                  ? 'target'
                                  : idx % 2 === 0
                                    ? 'target'
                                    : 'detected',
                          }))}
                          clef={refClef}
                          showLabels={true}
                          notationSystem={notationSystem}
                        />
                      </>
                    );
                  })()}
                </div>
              )}

              {/* 3 Distinct Sight-Reading Exam Category Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(['lines', 'spaces', 'combined'] as SightReadingCategory[]).map((cat) => {
                  const info = SIGHT_CATEGORY_INFO[cat];
                  return (
                    <div
                      key={cat}
                      className="bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
                    >
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                          {info.countLabel}
                        </p>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {info.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {info.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => startSightExam(cat)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>شروع {info.title}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Running Exam View */}
          {srPhase === 'running' && srQuestions[srIdx] && (() => {
            const q = srQuestions[srIdx];
            const selectedOpt = srAnswers[srIdx];
            const isAnswered = selectedOpt !== undefined;
            const isCorrect = isAnswered && selectedOpt === q.correctIndex;

            const answeredEntries = Object.entries(srAnswers);
            const correctSoFar = answeredEntries.filter(
              ([qIdx, optIdx]) => srQuestions[Number(qIdx)]?.correctIndex === optIdx
            ).length;
            const wrongSoFar = answeredEntries.length - correctSoFar;
            const scoreSoFar = answeredEntries.reduce((sum, [qIdx, optIdx]) => {
              const item = srQuestions[Number(qIdx)];
              return sum + (item && item.correctIndex === optIdx ? item.points : 0);
            }, 0);

            return (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {SIGHT_CATEGORY_INFO[srCategory].title} ·{' '}
                      {q.clef === 'treble' ? 'کلید سُل' : 'کلید فا'}
                    </p>
                    <h2 className="text-base font-bold font-mono-nums text-slate-900 dark:text-slate-100">
                      سؤال {srIdx + 1} از {srQuestions.length}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono-nums">
                    <span className="text-amber-700 dark:text-amber-400 font-semibold">
                      امتیاز: {scoreSoFar}
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      صحیح: {correctSoFar}
                    </span>
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      اشتباه: {wrongSoFar}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSrPhase('select')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      بازگشت
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: `${((srIdx + 1) / srQuestions.length) * 100}%` }}
                  />
                </div>

                {/* Staff Note Display */}
                <StaffCanvas
                  notes={[
                    {
                      midi: q.midi,
                      state: !isAnswered ? 'target' : isCorrect ? 'correct' : 'wrong',
                    },
                  ]}
                  clef={q.clef}
                  showLabels={isAnswered}
                  notationSystem={notationSystem}
                />

                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    نام صحیح نت نمایش داده‌شده روی خط حامل را انتخاب کنید:
                  </p>
                  {isAnswered && (
                    <button
                      type="button"
                      onClick={() => audioEngine.playNote(q.midi, 0.75)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>شنیدن صدای نت</span>
                    </button>
                  )}
                </div>

                {/* Professional 4-Option Card Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {q.options.map((opt, optIdx) => {
                    const isThisCorrect = optIdx === q.correctIndex;
                    const isThisSelected = selectedOpt === optIdx;

                    let cardCls =
                      'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 text-slate-900 dark:text-slate-100 cursor-pointer';
                    if (isAnswered) {
                      if (isThisCorrect) {
                        cardCls =
                          'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-100 cursor-default';
                      } else if (isThisSelected) {
                        cardCls =
                          'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-900 dark:text-rose-100 cursor-default';
                      } else {
                        cardCls =
                          'bg-slate-50/60 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-70 cursor-default';
                      }
                    }

                    return (
                      <button
                        key={`${q.id}_opt_${optIdx}`}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectSightOption(optIdx)}
                        className={`text-right p-4 rounded-xl border-2 transition-all flex items-center justify-between gap-3 ${cardCls}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold font-mono-nums shrink-0 ${
                              isAnswered && isThisCorrect
                                ? 'bg-emerald-600 text-white'
                                : isAnswered && isThisSelected && !isThisCorrect
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {optIdx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-base font-bold truncate">{opt.label}</p>
                            <p className="text-xs opacity-75 font-mono-nums">{opt.subLabel}</p>
                          </div>
                        </div>

                        {isAnswered && isThisCorrect && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>پاسخ صحیح</span>
                          </span>
                        )}
                        {isAnswered && isThisSelected && !isThisCorrect && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 dark:text-rose-300 shrink-0">
                            <XCircle className="w-4 h-4" />
                            <span>اشتباه</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Immediate Learning Feedback & Next Question Action */}
                {isAnswered && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border ${
                      isCorrect
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100'
                    }`}
                  >
                    <div className="space-y-0.5 text-xs sm:text-sm">
                      <p className="font-bold">
                        {isCorrect
                          ? `آفرین! پاسخ صحیح است (+${q.points} امتیاز)`
                          : `پاسخ شما نادرست بود؛ پاسخ صحیح: ${q.options[q.correctIndex].label}`}
                      </p>
                      <p className="text-xs opacity-85">
                        جایگاه نت روی حامل: {q.positionLabel}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={advanceSightQuestion}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors cursor-pointer shrink-0"
                    >
                      {srIdx < srQuestions.length - 1 ? (
                        <>
                          <span>سؤال بعدی</span>
                          <ArrowLeft className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          <ClipboardCheck className="w-4 h-4" />
                          <span>مشاهده نتیجه نهایی و ثبت در گزارش</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Final Exam Summary View */}
          {srPhase === 'summary' && (() => {
            const totalQ = srQuestions.length;
            const correctCount = srQuestions.filter(
              (q, idx) => srAnswers[idx] === q.correctIndex
            ).length;
            const wrongCount = Math.max(0, totalQ - correctCount);
            const accuracy = totalQ > 0 ? Math.round((correctCount / totalQ) * 1000) / 10 : 0;
            const earnedPoints = srQuestions.reduce(
              (sum, q, idx) => sum + (srAnswers[idx] === q.correctIndex ? q.points : 0),
              0
            );
            const maxPoints = srQuestions.reduce((sum, q) => sum + q.points, 0);
            const linesQuestions = srQuestions.filter((q) => q.positionType === 'line');
            const spacesQuestions = srQuestions.filter((q) => q.positionType === 'space');
            const linesOk = srQuestions.filter(
              (q, idx) => q.positionType === 'line' && srAnswers[idx] === q.correctIndex
            ).length;
            const spacesOk = srQuestions.filter(
              (q, idx) => q.positionType === 'space' && srAnswers[idx] === q.correctIndex
            ).length;

            return (
              <div className="space-y-6">
                {srSavedMsg && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 rounded-lg">
                    {srSavedMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      نتیجه نهایی {SIGHT_CATEGORY_INFO[srCategory].title}
                    </p>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1">
                      آفرین! آزمون با دقت {accuracy}% به پایان رسید
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => startSightExam(srCategory)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>آزمون مجدد با نت‌های جدید</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSrPhase('select')}
                      className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      تغییر دسته آزمون
                    </button>
                  </div>
                </div>

                {/* Result KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>امتیاز کسب‌شده</span>
                      <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <p className="text-2xl font-bold font-mono-nums text-amber-700 dark:text-amber-400">
                      {earnedPoints} <span className="text-xs font-normal text-slate-500">/ {maxPoints}</span>
                    </p>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400">پاسخ‌های صحیح</p>
                    <p className="text-2xl font-bold font-mono-nums text-emerald-600 dark:text-emerald-400">
                      {correctCount} از {totalQ}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400">پاسخ‌های اشتباه</p>
                    <p className="text-2xl font-bold font-mono-nums text-rose-600 dark:text-rose-400">
                      {wrongCount}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400">درصد دقت</p>
                    <p className="text-2xl font-bold font-mono-nums text-blue-600 dark:text-blue-400">
                      {accuracy}%
                    </p>
                  </div>
                </div>

                {srCategory === 'combined' && (
                  <div className="flex flex-wrap items-center gap-6 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono-nums text-slate-700 dark:text-slate-300">
                    <span>
                      دقت نت‌های روی خطوط: <strong>{linesOk}/{linesQuestions.length}</strong>
                    </span>
                    <span>
                      دقت نت‌های بین خطوط: <strong>{spacesOk}/{spacesQuestions.length}</strong>
                    </span>
                  </div>
                )}

                {/* Per-Question Answer Review */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    مرور پاسخ‌های این آزمون
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {srQuestions.map((q, idx) => {
                      const chosen = srAnswers[idx];
                      const ok = chosen === q.correctIndex;
                      return (
                        <div
                          key={q.id}
                          className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                            ok
                              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              سؤال {idx + 1}: {q.positionLabel}
                            </span>
                            {ok ? (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                صحیح
                              </span>
                            ) : (
                              <span className="text-rose-700 dark:text-rose-400 font-semibold">
                                اشتباه
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600 dark:text-slate-300">
                            پاسخ شما: <strong>{chosen !== undefined ? q.options[chosen].label : '—'}</strong> · پاسخ صحیح:{' '}
                            <strong className="text-emerald-700 dark:text-emerald-400">
                              {q.options[q.correctIndex].label}
                            </strong>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 2. EAR TRAINING */}
      {activeMode === 'ear_training' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEarType('interval');
                  generateNextEarChallenge('interval');
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  earType === 'interval'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                تشخیص فواصل (Intervals)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEarType('chord');
                  generateNextEarChallenge('chord');
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  earType === 'chord'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                تشخیص آکوردها (Chords)
              </button>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono-nums">
              <span>
                دقت: <strong>{earAttempts > 0 ? Math.round((earCorrect / earAttempts) * 100) : 0}%</strong> ({earCorrect}/{earAttempts})
              </span>
              <button
                type="button"
                onClick={saveEarSession}
                disabled={earAttempts === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>ثبت جلسه</span>
              </button>
            </div>
          </div>

          {earSavedMsg && (
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 rounded-lg">
              {earSavedMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-3">
              <Ear className="w-6 h-6 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {earType === 'interval' ? 'کدام فاصله پخش شد؟' : 'کدام کیفیت آکورد پخش شد؟'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {earFeedback.message}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  earType === 'interval'
                    ? audioEngine.playSequence(earTarget.midis, 0.42, 0.55)
                    : audioEngine.playChord(earTarget.midis, 1.25, false)
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>پخش ملودیک / هم‌زمان</span>
              </button>
              <button
                type="button"
                onClick={() => audioEngine.playChord(earTarget.midis, 1.2, true)}
                className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                آرپژ
              </button>
            </div>
          </div>

          {earFeedback.status !== 'idle' && (
            <StaffCanvas
              notes={earTarget.midis.map((m) => ({
                midi: m,
                state: earFeedback.status === 'correct' ? 'correct' : 'target',
              }))}
              clef="treble"
              mode="chord"
              showLabels={true}
              notationSystem={notationSystem}
            />
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {(earType === 'interval' ? INTERVALS : CHORD_TYPES).map((item) => {
              const key = 'code' in item ? item.code : item.id;
              const label = item.persianName;
              const sub = 'semitones' in item ? `${item.semitones} نیم‌پرده` : item.englishName;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setEarAttempts((a) => a + 1);
                    if (key === earTarget.answerKey) {
                      setEarCorrect((c) => c + 1);
                      setEarFeedback({
                        status: 'correct',
                        message: `دقیقاً درست بود: ${earTarget.answerLabel}`,
                      });
                      audioEngine.playFeedbackChime(true);
                      window.setTimeout(() => generateNextEarChallenge(earType), 900);
                    } else {
                      setEarFeedback({
                        status: 'wrong',
                        message: `پاسخ شما «${label}» بود، اما صدای پخش‌شده «${earTarget.answerLabel}» است.`,
                      });
                      setEarWeakKeys((prev) =>
                        prev.includes(earTarget.answerKey) ? prev : [...prev, earTarget.answerKey].slice(0, 12)
                      );
                      void onRecordMistake({
                        itemType: earType === 'interval' ? 'interval' : 'chord',
                        targetKey: earTarget.answerKey,
                        label: earTarget.answerLabel,
                        clef: 'treble',
                      });
                      audioEngine.playFeedbackChime(false);
                    }
                  }}
                  className="text-right p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 bg-slate-50/50 dark:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums mt-0.5">{sub}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. INSTRUMENT PITCH & LIVE TUNER */}
      {activeMode === 'instrument_tuner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  تشخیص نت و کوک ساز با میکروفون زنده (YIN DSP)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  مناسب برای پیانو، گیتار، ویولن، تار، سه‌تار، سازهای بادی و آواز · مرجع: {referencePitchHz}Hz
                </p>
              </div>
              <button
                type="button"
                onClick={() => (micActive ? stopMicrophone() : void startMicrophone())}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                  micActive
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {micActive ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{micActive ? 'توقف میکروفون' : 'روشن کردن میکروفون'}</span>
              </button>
            </div>

            {micError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3 rounded-lg">
                {micError}
              </p>
            )}

            {/* Live Oscilloscope */}
            <div className="bg-slate-950 rounded-xl p-4 border border-slate-800 space-y-4">
              <canvas
                ref={waveCanvasRef}
                width={560}
                height={96}
                className="w-full h-24 block rounded bg-slate-900"
              />

              <div className="grid grid-cols-3 gap-4 text-center pt-2 border-t border-slate-800">
                <div>
                  <p className="text-xs text-slate-400">نت تشخیص‌داده‌شده</p>
                  <p className="text-2xl font-bold text-white mt-1 font-mono-nums">
                    {pitchFrame.note
                      ? formatNoteDisplay(pitchFrame.note, notationSystem)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">فرکانس (Hz)</p>
                  <p className="text-2xl font-bold text-blue-400 mt-1 font-mono-nums">
                    {pitchFrame.frequencyHz ? `${pitchFrame.frequencyHz.toFixed(1)} Hz` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">انحراف کوک (Cents)</p>
                  <p
                    className={`text-2xl font-bold mt-1 font-mono-nums ${
                      pitchFrame.cents === null
                        ? 'text-slate-500'
                        : Math.abs(pitchFrame.cents) <= 10
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {pitchFrame.cents !== null
                      ? `${pitchFrame.cents > 0 ? '+' : ''}${pitchFrame.cents} ¢`
                      : '—'}
                  </p>
                </div>
              </div>

              {/* Cents Meter Bar */}
              <div className="space-y-1.5">
                <div className="relative h-3 bg-slate-800 rounded-full overflow-hidden">
                  <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-emerald-400 z-10" />
                  {pitchFrame.cents !== null && (
                    <div
                      className={`absolute top-0.5 bottom-0.5 w-3 rounded-full transition-all ${
                        Math.abs(pitchFrame.cents) <= 10 ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                      style={{
                        left: `calc(${Math.max(2, Math.min(98, 50 + pitchFrame.cents))}% - 6px)`,
                      }}
                    />
                  )}
                </div>
                <div className="flex justify-between text-[11px] font-mono-nums text-slate-400" dir="ltr">
                  <span>-50¢ (بم‌تر / Flat)</span>
                  <span className="text-emerald-400">0¢ (کوک دقیق)</span>
                  <span>+50¢ (زیرتر / Sharp)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Instrument Play Challenge */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                چالش اجرا با ساز واقعی
              </h3>
              <span className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
                اجرای موفق: {tunerHits}
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              میکروفون را روشن کنید و نت نمایش داده‌شده زیر را با ساز خودتان یا با صدا بنوازید و حدود نیم ثانیه ثابت نگه دارید.
            </p>

            <StaffCanvas
              notes={[
                {
                  midi: tunerChallengeMidi,
                  state: tunerHoldCount > 4 ? 'correct' : 'target',
                },
              ]}
              clef="treble"
              showLabels={true}
              notationSystem={notationSystem}
            />

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>پایداری تشخیص نت</span>
                <span className="font-mono-nums">{Math.min(100, Math.round((tunerHoldCount / 14) * 100))}%</span>
              </div>
              <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${Math.min(100, Math.round((tunerHoldCount / 14) * 100))}%` }}
                />
              </div>
            </div>

            {tunerBanner && (
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 rounded-lg">
                {tunerBanner}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => audioEngine.playNote(tunerChallengeMidi, 0.9)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>پخش نت مرجع</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const pool = NATURAL_TREBLE_MIDI;
                  setTunerChallengeMidi(pool[Math.floor(Math.random() * pool.length)]);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تغییر نت</span>
              </button>
              <button
                type="button"
                onClick={saveTunerSession}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>ذخیره جلسه</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. RHYTHM & PRECISION METRONOME */}
      {activeMode === 'rhythm' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <Timer className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  مترونوم دقیق و تمرین ریتم
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  سنجش میلی‌ثانیه‌ای دقت ضربه‌های شما بر اساس کلاک سخت‌افزاری Web Audio
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedPatternId}
                onChange={(e) => {
                  stopMetronome();
                  setSelectedPatternId(e.target.value);
                }}
                className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-200"
                aria-label="الگوی ریتم"
              >
                {RHYTHM_PATTERNS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={saveRhythmSession}
                disabled={rhythmTotalExpected === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>ثبت امتیاز ریتم</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  تندای مترونوم (BPM)
                </span>
                <span className="text-2xl font-bold font-mono-nums text-blue-600 dark:text-blue-400">
                  {bpm} BPM
                </span>
              </div>
              <input
                type="range"
                min={40}
                max={180}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-full accent-blue-600"
                aria-label="تنظیم سرعت مترونوم BPM"
              />
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => (metroRunning ? stopMetronome() : startMetronome(false))}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    metroRunning && !rhythmChallengeActive
                      ? 'bg-rose-600 text-white'
                      : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {metroRunning ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{metroRunning ? 'توقف مترونوم' : 'فقط مترونوم'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => startMetronome(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>شروع چالش ضرب</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              {/* Visual Beat Boxes */}
              <div className="flex items-center justify-center gap-3 py-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl" dir="ltr">
                {Array.from({ length: activePattern.beatsPerBar }).map((_, idx) => {
                  const isCurrent = currentBeatIdx === idx;
                  return (
                    <div
                      key={idx}
                      className={`w-12 h-12 rounded-lg border flex flex-col items-center justify-center font-mono-nums font-bold transition-transform ${
                        isCurrent
                          ? idx === 0
                            ? 'bg-amber-500 text-white border-amber-500 scale-110'
                            : 'bg-blue-600 text-white border-blue-600 scale-105'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>{idx + 1}</span>
                    </div>
                  );
                })}
              </div>

              {/* Pattern Notation Slots */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {activePattern.notationLabels.map((lbl, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {lbl}
                  </div>
                ))}
              </div>

              {/* Interactive Tap Pad */}
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onMouseDown={handleRhythmTap}
                  className="w-full py-5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-sm font-bold hover:bg-slate-800 dark:hover:bg-blue-700 active:scale-[0.99] transition-transform cursor-pointer"
                >
                  پد ضربه‌زدن ریتم (کلیک کنید یا کلید Space را فشار دهید)
                </button>
                <p className="text-xs text-slate-600 dark:text-slate-300 text-center">
                  {rhythmFeedback}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. MISTAKE REMEDIATION DRILL */}
      {activeMode === 'mistake_drill' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  تمرین هدفمند برای رفع اشتباهات ثبت‌شده
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  هر مورد پس از ۳ پاسخ صحیح متوالی به‌صورت خودکار به وضعیت «رفع‌شده» منتقل می‌شود
                </p>
              </div>
            </div>
            <span className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
              موارد فعال: {activeMistakes.length}
            </span>
          </div>

          {activeMistakes.length === 0 ? (
            <div className="py-12 text-center space-y-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                صف اشتباهات شما در حال حاضر پاک است
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                هر نتی که در نت‌خوانی، تربیت شنوایی یا آزمون‌ها اشتباه پاسخ دهید به‌طور خودکار برای تمرین مجدد اینجا اضافه می‌شود.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div>
                  <span className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                    تعداد خطاهای قبلی: {currentMistake.errorCount} · پیشرفت رفع خطا: {currentMistake.resolvedCount}/3
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {currentMistake.label}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDrillIdx((i) => i + 1)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  مورد بعدی
                </button>
              </div>

              {currentMistake.itemType === 'note' ? (
                <>
                  <StaffCanvas
                    notes={[{ midi: currentMistakeMidi, state: 'target' }]}
                    clef={currentMistake.clef === 'bass' ? 'bass' : 'treble'}
                    showLabels={false}
                    notationSystem={notationSystem}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {drillNoteOptions.map((optMidi) => {
                      const optSpec = midiToNoteSpec(optMidi, referencePitchHz);
                      return (
                        <button
                          key={optMidi}
                          type="button"
                          onClick={async () => {
                            if (optMidi === currentMistakeMidi) {
                              audioEngine.playFeedbackChime(true);
                              await onResolveMistakeDrill(
                                currentMistake.id!,
                                currentMistake.resolvedCount + 1 >= 3
                              );
                              setDrillFeedback('پاسخ صحیح ثبت شد! پیشرفت رفع خطا افزایش یافت.');
                              setDrillIdx((i) => i + 1);
                            } else {
                              audioEngine.playFeedbackChime(false);
                              setDrillFeedback(
                                `نت انتخاب‌شده (${formatNoteDisplay(optSpec, notationSystem)}) صحیح نبود؛ دوباره روی خط حامل دقت کنید.`
                              );
                            }
                          }}
                          className="text-right p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 bg-slate-50/70 dark:bg-slate-800/40 text-sm font-semibold text-slate-900 dark:text-slate-100 transition-colors cursor-pointer"
                        >
                          {formatNoteDisplay(optSpec, notationSystem)}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (currentMistake.itemType === 'interval') {
                        const found = INTERVALS.find((i) => i.code === currentMistake.targetKey);
                        if (found) audioEngine.playSequence([60, 60 + found.semitones], 0.45);
                      } else if (currentMistake.itemType === 'chord') {
                        const found = CHORD_TYPES.find((c) => c.id === currentMistake.targetKey);
                        if (found) audioEngine.playChord(found.intervals.map((i) => 60 + i), 1.1);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <Music className="w-4 h-4" />
                    <span>پخش و مرور صوتی</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onResolveMistakeDrill(
                        currentMistake.id!,
                        currentMistake.resolvedCount + 1 >= 3
                      );
                      setDrillFeedback('مرور این مورد با موفقیت ثبت شد.');
                      setDrillIdx((i) => i + 1);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-emerald-500 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تسلط کامل بر این مورد را تأیید می‌کنم</span>
                  </button>
                </div>
              )}

              {drillFeedback && (
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  {drillFeedback}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
