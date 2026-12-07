import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Ear, Play, RotateCcw, Square, Volume2, XCircle } from 'lucide-react';
import { toolsAudio } from '../../music/toolsAudio';
import { loadToolStats, saveToolStats } from '../../services/recordingsDb';
import type { PracticeSessionRecord } from '../../types/music';
import type { MetronomeController } from '../../music/useMetronome';

interface RhythmTrainerToolProps {
  metronome: MetronomeController;
  onSaveSession: (
    session: Omit<PracticeSessionRecord, 'id' | 'uid' | 'createdAt' | 'createdAtMs'>
  ) => Promise<void>;
}

interface NoteValueSpec {
  id: string;
  name: string;
  englishName: string;
  beats: number;
  beatLabel: string;
  description: string;
  symbol: 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth' | 'dotted_quarter' | 'quarter_rest';
}

const NOTE_VALUES: NoteValueSpec[] = [
  {
    id: 'whole',
    name: 'نت گِرد',
    englishName: 'Whole Note',
    beats: 4,
    beatLabel: '۴ ضرب کامل (در میزان ۴/۴)',
    description: 'دایره‌ای توخالی بدون دسته که کشش آن ۴ ضرب متوالی است.',
    symbol: 'whole',
  },
  {
    id: 'half',
    name: 'نت سفید',
    englishName: 'Half Note',
    beats: 2,
    beatLabel: '۲ ضرب',
    description: 'دایره‌ای توخالی با دسته؛ معادل نصف نت گرد و برابر با دو نت سیاه.',
    symbol: 'half',
  },
  {
    id: 'quarter',
    name: 'نت سیاه',
    englishName: 'Quarter Note',
    beats: 1,
    beatLabel: '۱ ضرب پایه',
    description: 'دایره توپر با دسته؛ مبنای شمارش ضرب در میزان‌های ۲/۴، ۳/۴ و ۴/۴.',
    symbol: 'quarter',
  },
  {
    id: 'dotted_quarter',
    name: 'نت سیاه نقطه‌دار',
    englishName: 'Dotted Quarter',
    beats: 1.5,
    beatLabel: '۱٫۵ ضرب (سیاه + چنگ)',
    description: 'نقطه پس از نت، نصف ارزش زمانی خود نت را به آن اضافه می‌کند.',
    symbol: 'dotted_quarter',
  },
  {
    id: 'eighth',
    name: 'نت چَنگ',
    englishName: 'Eighth Note',
    beats: 0.5,
    beatLabel: '½ ضرب (دو چنگ = ۱ ضرب)',
    description: 'دایره توپر با دسته و یک پرچم؛ دو نت چنگ با هم برابر با یک ضرب سیاه هستند.',
    symbol: 'eighth',
  },
  {
    id: 'sixteenth',
    name: 'نت دولاچنگ',
    englishName: 'Sixteenth Note',
    beats: 0.25,
    beatLabel: '¼ ضرب (چهار دولاچنگ = ۱ ضرب)',
    description: 'دارای دو پرچم؛ چهار نت دولاچنگ در مدت زمان یک نت سیاه اجرا می‌شوند.',
    symbol: 'sixteenth',
  },
  {
    id: 'quarter_rest',
    name: 'سکوت سیاه',
    englishName: 'Quarter Rest',
    beats: 1,
    beatLabel: '۱ ضرب سکوت',
    description: 'نشانگر توقف صدای ساز به اندازه دقیق یک ضرب کامل است.',
    symbol: 'quarter_rest',
  },
];

interface TrainerPattern {
  id: string;
  level: 1 | 2 | 3 | 4;
  title: string;
  timeSignature: '4/4' | '3/4' | '2/4';
  beatsPerBar: number;
  hitBeats: number[];
  notationSteps: string[];
}

const TRAINER_PATTERNS: TrainerPattern[] = [
  {
    id: 'rt_l1_a',
    level: 1,
    title: 'چهار سیاه منظم',
    timeSignature: '4/4',
    beatsPerBar: 4,
    hitBeats: [0, 1, 2, 3],
    notationSteps: ['سیاه', 'سیاه', 'سیاه', 'سیاه'],
  },
  {
    id: 'rt_l1_b',
    level: 1,
    title: 'سفید + دو سیاه',
    timeSignature: '4/4',
    beatsPerBar: 4,
    hitBeats: [0, 2, 3],
    notationSteps: ['سفید', 'سیاه', 'سیاه'],
  },
  {
    id: 'rt_l2_a',
    level: 2,
    title: 'چنگ‌های ضرب سوم',
    timeSignature: '4/4',
    beatsPerBar: 4,
    hitBeats: [0, 1, 2, 2.5, 3],
    notationSteps: ['سیاه', 'سیاه', 'چنگ', 'چنگ', 'سیاه'],
  },
  {
    id: 'rt_l2_b',
    level: 2,
    title: 'والس سه‌ضربی پایه',
    timeSignature: '3/4',
    beatsPerBar: 3,
    hitBeats: [0, 1, 1.5, 2],
    notationSteps: ['سیاه', 'چنگ', 'چنگ', 'سیاه'],
  },
  {
    id: 'rt_l3_a',
    level: 3,
    title: 'سیاه نقطه‌دار و چنگ',
    timeSignature: '4/4',
    beatsPerBar: 4,
    hitBeats: [0, 1.5, 2, 3],
    notationSteps: ['سیاه نقطه‌دار', 'چنگ', 'سیاه', 'سیاه'],
  },
  {
    id: 'rt_l3_b',
    level: 3,
    title: 'دوچهارم تند با چنگ',
    timeSignature: '2/4',
    beatsPerBar: 2,
    hitBeats: [0, 0.5, 1, 1.5],
    notationSteps: ['چنگ', 'چنگ', 'چنگ', 'چنگ'],
  },
  {
    id: 'rt_l4_a',
    level: 4,
    title: 'سنکوپ میانی ۴/۴',
    timeSignature: '4/4',
    beatsPerBar: 4,
    hitBeats: [0, 0.5, 1.5, 2.5, 3],
    notationSteps: ['چنگ', 'سیاه (سنکوپ)', 'سیاه (سنکوپ)', 'چنگ', 'سیاه'],
  },
  {
    id: 'rt_l4_b',
    level: 4,
    title: 'ضدضرب و دولاچنگ ترکیبی',
    timeSignature: '4/4',
    beatsPerBar: 4,
    hitBeats: [0, 1, 1.5, 2.5, 3, 3.5],
    notationSteps: ['سیاه', 'چنگ', 'سیاه (ضدضرب)', 'چنگ', 'چنگ', 'چنگ'],
  },
];

function renderNoteSvg(symbol: NoteValueSpec['symbol']) {
  return (
    <svg viewBox="0 0 64 56" className="w-14 h-12 shrink-0">
      {symbol === 'whole' && (
        <ellipse
          cx={32}
          cy={32}
          rx={12}
          ry={8}
          fill="none"
          className="stroke-blue-600 dark:stroke-blue-400"
          strokeWidth={3}
        />
      )}
      {symbol === 'half' && (
        <g>
          <ellipse
            cx={26}
            cy={38}
            rx={10}
            ry={7}
            transform="rotate(-18 26 38)"
            fill="none"
            className="stroke-blue-600 dark:stroke-blue-400"
            strokeWidth={2.8}
          />
          <line x1={35} y1={37} x2={35} y2={10} className="stroke-blue-600 dark:stroke-blue-400" strokeWidth={2.5} />
        </g>
      )}
      {(symbol === 'quarter' || symbol === 'dotted_quarter') && (
        <g>
          <ellipse
            cx={25}
            cy={38}
            rx={9.5}
            ry={6.8}
            transform="rotate(-18 25 38)"
            className="fill-blue-600 dark:fill-blue-400"
          />
          <line x1={33.5} y1={36} x2={33.5} y2={10} className="stroke-blue-600 dark:stroke-blue-400" strokeWidth={2.5} />
          {symbol === 'dotted_quarter' && (
            <circle cx={43} cy={38} r={3.2} className="fill-amber-500" />
          )}
        </g>
      )}
      {symbol === 'eighth' && (
        <g>
          <ellipse
            cx={24}
            cy={38}
            rx={9}
            ry={6.5}
            transform="rotate(-18 24 38)"
            className="fill-blue-600 dark:fill-blue-400"
          />
          <line x1={32} y1={36} x2={32} y2={10} className="stroke-blue-600 dark:stroke-blue-400" strokeWidth={2.5} />
          <path d="M32 10 Q44 16 42 26" fill="none" className="stroke-blue-600 dark:stroke-blue-400" strokeWidth={2.6} />
        </g>
      )}
      {symbol === 'sixteenth' && (
        <g>
          <ellipse
            cx={24}
            cy={38}
            rx={9}
            ry={6.5}
            transform="rotate(-18 24 38)"
            className="fill-blue-600 dark:fill-blue-400"
          />
          <line x1={32} y1={36} x2={32} y2={10} className="stroke-blue-600 dark:stroke-blue-400" strokeWidth={2.5} />
          <path d="M32 10 Q44 15 42 23" fill="none" className="stroke-blue-600 dark:stroke-blue-400" strokeWidth={2.4} />
          <path d="M32 18 Q44 23 42 31" fill="none" className="stroke-blue-600 dark:stroke-blue-400" strokeWidth={2.4} />
        </g>
      )}
      {symbol === 'quarter_rest' && (
        <path
          d="M28 12 L36 21 L27 29 L36 37 Q30 41 33 47"
          fill="none"
          className="stroke-amber-600 dark:stroke-amber-400"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export const RhythmTrainerTool: React.FC<RhythmTrainerToolProps> = ({
  metronome,
  onSaveSession,
}) => {
  const [subMode, setSubMode] = useState<'learn' | 'tap' | 'identify'>('tap');
  const [stats, setStats] = useState(() => loadToolStats());
  const [level, setLevel] = useState<1 | 2 | 3 | 4>(() => (loadToolStats().rhythmLevel as 1 | 2 | 3 | 4) || 1);
  const [bpm, setBpm] = useState(80);
  const [patternIdx, setPatternIdx] = useState(0);

  // Tap execution state
  const [phase, setPhase] = useState<'idle' | 'countin' | 'active' | 'done'>('idle');
  const [countInBeat, setCountInBeat] = useState(0);
  const [activeBeatPos, setActiveBeatPos] = useState<number>(-1);
  const [tapResults, setTapResults] = useState<
    Array<{ targetBeat: number; offsetMs: number; quality: 'عالی' | 'خوب' | 'خطا' }>
  >([]);
  const [lastTapMsg, setLastTapMsg] = useState('');
  const [savedFlag, setSavedFlag] = useState(false);

  // Audio identification quiz state
  const [quizPattern, setQuizPattern] = useState<TrainerPattern>(TRAINER_PATTERNS[0]);
  const [quizOptions, setQuizOptions] = useState<TrainerPattern[]>([]);
  const [quizSelectedId, setQuizSelectedId] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState({ correct: 0, total: 0, points: 0 });

  const timersRef = useRef<number[]>([]);
  const activeStartCtxRef = useRef<number>(0);
  const matchedIndicesRef = useRef<Set<number>>(new Set());

  const levelPatterns = useMemo(
    () => TRAINER_PATTERNS.filter((p) => p.level === level),
    [level]
  );
  const currentPattern = levelPatterns[patternIdx % levelPatterns.length] || TRAINER_PATTERNS[0];

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const stopPractice = useCallback(() => {
    clearTimers();
    setPhase('idle');
    setCountInBeat(0);
    setActiveBeatPos(-1);
  }, [clearTimers]);

  const playPatternAudioOnly = (pat: TrainerPattern, tempo = bpm) => {
    const ctx = toolsAudio.getContext();
    const beatSec = 60 / tempo;
    const base = ctx.currentTime + 0.05;
    for (let b = 0; b < pat.beatsPerBar; b++) {
      toolsAudio.playMetronomeClick(b === 0, 0.45, base + b * beatSec, ctx, false);
    }
    for (const hit of pat.hitBeats) {
      toolsAudio.playDrumHit('tonbak_high', 0.85, base + hit * beatSec, ctx);
    }
  };

  const startTapDrill = () => {
    if (metronome.isPlaying) metronome.stop();
    clearTimers();
    setSavedFlag(false);
    setTapResults([]);
    setLastTapMsg('');
    matchedIndicesRef.current = new Set();

    const ctx = toolsAudio.getContext();
    const beatSec = 60 / bpm;
    const countBeats = currentPattern.beatsPerBar;
    const baseTime = ctx.currentTime + 0.08;
    activeStartCtxRef.current = baseTime + countBeats * beatSec;

    setPhase('countin');

    // Schedule count-in bar
    for (let b = 0; b < countBeats; b++) {
      const t = baseTime + b * beatSec;
      toolsAudio.playMetronomeClick(b === 0, 0.75, t, ctx, false);
      const id = window.setTimeout(() => {
        setCountInBeat(b + 1);
      }, Math.max(0, (t - ctx.currentTime) * 1000));
      timersRef.current.push(id);
    }

    // Schedule active bar metronome ticks + visual cursor
    const activeStart = activeStartCtxRef.current;
    const startActiveUiId = window.setTimeout(() => {
      setPhase('active');
      setCountInBeat(0);
    }, Math.max(0, (activeStart - ctx.currentTime) * 1000));
    timersRef.current.push(startActiveUiId);

    for (let b = 0; b < currentPattern.beatsPerBar; b++) {
      const t = activeStart + b * beatSec;
      toolsAudio.playMetronomeClick(b === 0, 0.7, t, ctx, false);
      const uiId = window.setTimeout(() => {
        setActiveBeatPos(b);
      }, Math.max(0, (t - ctx.currentTime) * 1000));
      timersRef.current.push(uiId);
    }

    // End evaluation slightly after last beat
    const endDelayMs = (countBeats + currentPattern.beatsPerBar + 0.35) * beatSec * 1000;
    const endId = window.setTimeout(() => {
      setPhase('done');
      setActiveBeatPos(-1);
    }, endDelayMs);
    timersRef.current.push(endId);
  };

  const handleUserTap = useCallback(() => {
    if (phase !== 'active') return;
    const ctx = toolsAudio.getContext();
    toolsAudio.playDrumHit('tonbak_high', 0.65);

    const beatSec = 60 / bpm;
    const tappedBeat = (ctx.currentTime - activeStartCtxRef.current) / beatSec;

    let bestIdx = -1;
    let bestDiffMs = Infinity;
    currentPattern.hitBeats.forEach((hb, idx) => {
      if (matchedIndicesRef.current.has(idx)) return;
      const diffMs = (tappedBeat - hb) * beatSec * 1000;
      if (Math.abs(diffMs) < Math.abs(bestDiffMs)) {
        bestDiffMs = diffMs;
        bestIdx = idx;
      }
    });

    if (bestIdx === -1) return;
    matchedIndicesRef.current.add(bestIdx);
    const absMs = Math.round(Math.abs(bestDiffMs));
    const quality: 'عالی' | 'خوب' | 'خطا' =
      absMs <= 75 ? 'عالی' : absMs <= 160 ? 'خوب' : 'خطا';

    const targetBeat = currentPattern.hitBeats[bestIdx];
    const signedMs = Math.round(bestDiffMs);
    setTapResults((prev) => [...prev, { targetBeat, offsetMs: signedMs, quality }]);
    setLastTapMsg(
      quality === 'عالی'
        ? `دقیق! اختلاف زمانی ${absMs} میلی‌ثانیه`
        : quality === 'خوب'
          ? `قابل قبول (${signedMs > 0 ? `+${signedMs}` : signedMs}ms)`
          : `اختلاف زیاد (${signedMs > 0 ? `+${signedMs}` : signedMs}ms)`
    );
  }, [bpm, currentPattern.hitBeats, phase]);

  // Allow Spacebar tapping during active rhythm execution
  useEffect(() => {
    if (subMode !== 'tap' || phase !== 'active') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleUserTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUserTap, phase, subMode]);

  const drillEvaluation = useMemo(() => {
    if (phase !== 'done') return null;
    const expected = currentPattern.hitBeats.length;
    const goodCount = tapResults.filter((r) => r.quality !== 'خطا').length;
    const accuracy = Math.round((goodCount / Math.max(1, expected)) * 100);
    const avgErrorMs =
      tapResults.length > 0
        ? Math.round(
            tapResults.reduce((sum, r) => sum + Math.abs(r.offsetMs), 0) / tapResults.length
          )
        : 0;
    const points = goodCount * 10 * level;
    return { expected, goodCount, accuracy, avgErrorMs, points };
  }, [currentPattern.hitBeats.length, level, phase, tapResults]);

  const handleSaveDrillResult = async () => {
    if (!drillEvaluation || savedFlag) return;
    setSavedFlag(true);
    const promoted =
      drillEvaluation.accuracy >= 80 && level < 4 ? (level + 1) : stats.rhythmLevel;
    const nextStats = saveToolStats({
      rhythmHighScore: Math.max(stats.rhythmHighScore, drillEvaluation.points),
      rhythmSessions: stats.rhythmSessions + 1,
      rhythmLevel: Math.max(stats.rhythmLevel, promoted),
    });
    setStats(nextStats);
    if (drillEvaluation.accuracy >= 80 && level < 4) {
      setLevel((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
    }

    await onSaveSession({
      mode: 'rhythm',
      clef: 'rhythm',
      durationSeconds: Math.max(10, Math.round((currentPattern.beatsPerBar * 2 * 60) / bpm)),
      totalAttempts: drillEvaluation.expected,
      correctAttempts: drillEvaluation.goodCount,
      accuracy: drillEvaluation.accuracy,
      avgResponseMs: 0,
      avgTimingOffsetMs: drillEvaluation.avgErrorMs,
      xpEarned: Math.max(10, drillEvaluation.points),
      weakNotes: drillEvaluation.accuracy < 75 ? [currentPattern.title] : [],
    });
  };

  // Setup listening identification round
  const generateIdentificationRound = useCallback(() => {
    const pool = TRAINER_PATTERNS.filter((p) => p.level <= level + 1);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || TRAINER_PATTERNS[0];
    const others = TRAINER_PATTERNS.filter((p) => p.id !== chosen.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const opts = [chosen, ...others].sort(() => Math.random() - 0.5);
    setQuizPattern(chosen);
    setQuizOptions(opts);
    setQuizSelectedId(null);
  }, [level]);

  useEffect(() => {
    if (subMode === 'identify' && quizOptions.length === 0) {
      generateIdentificationRound();
    }
  }, [generateIdentificationRound, quizOptions.length, subMode]);

  const handleSelectQuizOption = (id: string) => {
    if (quizSelectedId !== null) return;
    setQuizSelectedId(id);
    const correct = id === quizPattern.id;
    setQuizScore((prev) => ({
      correct: prev.correct + (correct ? 1 : 0),
      total: prev.total + 1,
      points: prev.points + (correct ? 15 : 0),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Sub-mode Segmented Tabs + Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => {
              stopPractice();
              setSubMode('tap');
            }}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              subMode === 'tap'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            تمرین اجرای ریتم با مترونوم
          </button>
          <button
            type="button"
            onClick={() => {
              stopPractice();
              setSubMode('identify');
            }}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              subMode === 'identify'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            تشخیص شنیداری الگوهای ضرب
          </button>
          <button
            type="button"
            onClick={() => {
              stopPractice();
              setSubMode('learn');
            }}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              subMode === 'learn'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            آموزش کشش نت‌ها و سکوت‌ها
          </button>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          سطح فعلی: <strong className="text-slate-900 dark:text-slate-100">{level} از ۴</strong> ·
          بهترین امتیاز: <strong className="text-amber-600 dark:text-amber-400">{stats.rhythmHighScore}</strong>
        </div>
      </div>

      {/* Mode 1: Note Durations Curriculum */}
      {subMode === 'learn' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {NOTE_VALUES.map((nv) => (
            <div
              key={nv.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {nv.name}
                  </h3>
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {nv.beatLabel}
                  </p>
                </div>
                {renderNoteSvg(nv.symbol)}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {nv.description}
              </p>

              <button
                type="button"
                onClick={() => {
                  const ctx = toolsAudio.getContext();
                  const beatSec = 60 / 80;
                  const now = ctx.currentTime + 0.05;
                  for (let i = 0; i < 4; i++) {
                    toolsAudio.playMetronomeClick(i === 0, 0.45, now + i * beatSec, ctx, false);
                  }
                  if (nv.symbol !== 'quarter_rest') {
                    toolsAudio.playPianoNoteAt(64, nv.beats * beatSec * 0.92, now, 0.7, ctx);
                  }
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>شنیدن کشش زمانی در میزان ۴/۴</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Mode 2: Interactive Rhythm Execution with Metronome */}
      {subMode === 'tap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  سطح {level} · میزان {currentPattern.timeSignature} · سرعت {bpm} BPM
                </p>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 mt-0.5">
                  {currentPattern.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => playPatternAudioOnly(currentPattern, bpm)}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>شنیدن الگوی نمونه</span>
              </button>
            </div>

            {/* Visual Rhythm Beat Timeline */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {currentPattern.notationSteps.map((lbl, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {lbl}
                  </span>
                ))}
              </div>

              {/* Subdivision Timeline */}
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${currentPattern.beatsPerBar * 2}, minmax(0, 1fr))`,
                }}
                dir="ltr"
              >
                {Array.from({ length: currentPattern.beatsPerBar * 2 }).map((_, subIdx) => {
                  const beatPos = subIdx * 0.5;
                  const isTargetHit = currentPattern.hitBeats.includes(beatPos);
                  const isMainBeat = subIdx % 2 === 0;
                  const isCursor =
                    phase === 'active' &&
                    activeBeatPos === Math.floor(beatPos) &&
                    isMainBeat;

                  return (
                    <div
                      key={subIdx}
                      className={`h-14 rounded-lg border flex flex-col items-center justify-center text-[11px] font-semibold transition-colors ${
                        isCursor
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : isTargetHit
                            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                      }`}
                    >
                      <span className="tabular-nums">
                        {isMainBeat ? Math.floor(beatPos) + 1 : 'و'}
                      </span>
                      <span>{isTargetHit ? 'ضربه' : '—'}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Execution Area */}
            {phase === 'countin' && (
              <div className="py-6 text-center rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                  آماده‌باش! پس از شمارش معکوس اجرا کنید:
                </p>
                <p className="text-4xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                  {countInBeat || 1}
                </p>
              </div>
            )}

            {phase === 'active' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleUserTap}
                  className="w-full min-h-[84px] rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-lg font-bold transition-transform cursor-pointer"
                >
                  اینجا ضربه بزنید (یا کلید Space)
                </button>
                {lastTapMsg && (
                  <p className="text-center text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                    {lastTapMsg}
                  </p>
                )}
              </div>
            )}

            {phase === 'done' && drillEvaluation && (
              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">نتیجه اجرای ریتم</p>
                    <p className="text-xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                      دقت زمانی: {drillEvaluation.accuracy}% ({drillEvaluation.goodCount} از{' '}
                      {drillEvaluation.expected} ضرب)
                    </p>
                  </div>
                  <div className="text-left tabular-nums">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-600 dark:text-amber-400">
                      <Award className="w-4 h-4" />
                      <span>+{drillEvaluation.points} امتیاز</span>
                    </span>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      میانگین خطا: {drillEvaluation.avgErrorMs}ms
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={savedFlag}
                    onClick={() => void handleSaveDrillResult()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                  >
                    {savedFlag ? 'نتیجه ثبت شد' : 'ثبت امتیاز و پیشرفت'}
                  </button>
                  <button
                    type="button"
                    onClick={startTapDrill}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>تمرین مجدد</span>
                  </button>
                </div>
              </div>
            )}

            {phase === 'idle' && (
              <button
                type="button"
                onClick={startTapDrill}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>شروع شمارش معکوس و اجرای ریتم</span>
              </button>
            )}

            {(phase === 'countin' || phase === 'active') && (
              <button
                type="button"
                onClick={stopPractice}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>توقف تمرین</span>
              </button>
            )}
          </div>

          {/* Difficulty & Tempo Settings */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                انتخاب سطح دشواری (تدریجی)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {([1, 2, 3, 4] as const).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => {
                      stopPractice();
                      setLevel(lv);
                      setPatternIdx(0);
                    }}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border cursor-pointer ${
                      level === lv
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    سطح {lv}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                الگوهای این سطح
              </p>
              <div className="space-y-2">
                {levelPatterns.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      stopPractice();
                      setPatternIdx(idx);
                    }}
                    className={`w-full text-right p-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                      patternIdx % levelPatterns.length === idx
                        ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-500 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {p.title} ({p.timeSignature})
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>سرعت مترونوم تمرین</span>
                <span className="tabular-nums text-blue-600 dark:text-blue-400">{bpm} BPM</span>
              </div>
              <input
                type="range"
                min={50}
                max={140}
                step={2}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                aria-label="سرعت مترونوم ضرب‌آموز"
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* Mode 3: Auditory Rhythm Pattern Identification */}
      {subMode === 'identify' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Ear className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  تشخیص شنیداری الگوی ریتم
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  به ضرب‌های پخش‌شده گوش دهید و الگوی متناظر با آن را انتخاب کنید.
                </p>
              </div>
            </div>

            <div className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
              صحیح: {quizScore.correct} از {quizScore.total} · امتیاز: {quizScore.points}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => playPatternAudioOnly(quizPattern, bpm)}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>پخش الگوی ریتم</span>
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              میزان: {quizPattern.timeSignature} · سرعت: {bpm} BPM
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quizOptions.map((opt) => {
              const answered = quizSelectedId !== null;
              const isCorrect = opt.id === quizPattern.id;
              const isSelected = quizSelectedId === opt.id;

              let cls =
                'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-blue-500';
              if (answered && isCorrect) {
                cls =
                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
              } else if (answered && isSelected && !isCorrect) {
                cls =
                  'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelectQuizOption(opt.id)}
                  className={`text-right p-4 rounded-xl border transition-colors cursor-pointer disabled:cursor-default space-y-2 ${cls}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{opt.title}</span>
                    {answered && isCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {answered && isSelected && !isCorrect && (
                      <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {opt.notationSteps.map((st, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700"
                      >
                        {st}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {quizSelectedId !== null && (
            <button
              type="button"
              onClick={() => {
                generateIdentificationRound();
              }}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>سؤال بعدی</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
