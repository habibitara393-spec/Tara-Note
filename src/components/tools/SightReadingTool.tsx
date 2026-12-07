import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Play,
  RotateCcw,
  Save,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { audioEngine } from '../../music/audioEngine';
import {
  CHROMATIC_TREBLE_MIDI,
  formatNoteDisplay,
  getClefForMidi,
  getStaffStepOffset,
  midiToNoteSpec,
  NATURAL_BASS_MIDI,
  NATURAL_TREBLE_MIDI,
  TREBLE_LINE_MIDI,
  TREBLE_SPACE_MIDI,
  BASS_LINE_MIDI,
  BASS_SPACE_MIDI,
} from '../../music/theory';
import { toolsAudio } from '../../music/toolsAudio';
import { loadToolStats, saveToolStats } from '../../services/recordingsDb';
import type { ClefType, NotationSystem, PracticeSessionRecord } from '../../types/music';
import type { MetronomeController } from '../../music/useMetronome';

interface SightReadingToolProps {
  defaultClef: ClefType;
  notationSystem: NotationSystem;
  referencePitchHz: number;
  metronome: MetronomeController;
  onSaveSession: (
    session: Omit<PracticeSessionRecord, 'id' | 'uid' | 'createdAt' | 'createdAtMs'>
  ) => Promise<void>;
}

type RhythmDurationType = 'quarter' | 'half' | 'eighth';

interface PhraseNote {
  midi: number;
  clef: 'treble' | 'bass';
  durationType: RhythmDurationType;
  beats: number;
  durationLabel: string;
}

const DURATION_POOLS: Record<number, RhythmDurationType[]> = {
  1: ['quarter', 'quarter', 'quarter', 'quarter'],
  2: ['half', 'quarter', 'quarter'],
  3: ['quarter', 'eighth', 'eighth', 'half'],
  4: ['eighth', 'eighth', 'quarter', 'eighth', 'eighth', 'quarter'],
};

function pickPoolFor(clef: ClefType, level: number): number[] {
  if (clef === 'bass') {
    if (level === 1) return [...BASS_LINE_MIDI, ...BASS_SPACE_MIDI];
    return NATURAL_BASS_MIDI;
  }
  if (clef === 'treble') {
    if (level === 1) return [...TREBLE_LINE_MIDI, ...TREBLE_SPACE_MIDI];
    if (level <= 3) return NATURAL_TREBLE_MIDI;
    return CHROMATIC_TREBLE_MIDI;
  }
  // grand
  if (level === 1) return [...TREBLE_LINE_MIDI, ...TREBLE_SPACE_MIDI, ...BASS_LINE_MIDI];
  return [...NATURAL_BASS_MIDI, ...NATURAL_TREBLE_MIDI];
}

function buildRandomPhrase(clef: ClefType, level: number): PhraseNote[] {
  const midiPool = pickPoolFor(clef, level);
  const rhythms = DURATION_POOLS[level] || DURATION_POOLS[1];
  const notes: PhraseNote[] = [];

  for (let i = 0; i < rhythms.length; i++) {
    let midi = midiPool[Math.floor(Math.random() * midiPool.length)];
    if (i > 0 && midi === notes[i - 1].midi && midiPool.length > 1) {
      midi = midiPool.find((m) => m !== notes[i - 1].midi) || midi;
    }
    const dur = rhythms[i];
    notes.push({
      midi,
      clef: getClefForMidi(midi, clef),
      durationType: dur,
      beats: dur === 'half' ? 2 : dur === 'quarter' ? 1 : 0.5,
      durationLabel: dur === 'half' ? 'سفید' : dur === 'quarter' ? 'سیاه' : 'چنگ',
    });
  }
  return notes;
}

export const SightReadingTool: React.FC<SightReadingToolProps> = ({
  defaultClef,
  notationSystem,
  referencePitchHz,
  metronome,
  onSaveSession,
}) => {
  const [clef, setClef] = useState<ClefType>(defaultClef);
  const [stats, setStats] = useState(() => loadToolStats());
  const [level, setLevel] = useState<number>(() => stats.sightLevel || 1);
  const [useMetronomeGuide, setUseMetronomeGuide] = useState(true);
  const [bpm, setBpm] = useState(72);

  const [phrase, setPhrase] = useState<PhraseNote[]>(() => buildRandomPhrase(defaultClef, stats.sightLevel || 1));
  const [cursorIndex, setCursorIndex] = useState(0);
  const [answers, setAnswers] = useState<Array<{ correct: boolean; responseMs: number; label: string }>>([]);
  const [lastFeedback, setLastFeedback] = useState<{ correct: boolean; message: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState('');

  const [playheadActive, setPlayheadActive] = useState(false);
  const [playheadStep, setPlayheadStep] = useState(-1);

  const noteShownAtRef = useRef<number>(Date.now());
  const guideTimersRef = useRef<number[]>([]);

  const clearGuide = useCallback(() => {
    for (const id of guideTimersRef.current) window.clearTimeout(id);
    guideTimersRef.current = [];
    setPlayheadActive(false);
    setPlayheadStep(-1);
  }, []);

  useEffect(() => {
    return () => clearGuide();
  }, [clearGuide]);

  const startNewPhrase = useCallback(
    (nextClef = clef, nextLevel = level) => {
      clearGuide();
      setPhrase(buildRandomPhrase(nextClef, nextLevel));
      setCursorIndex(0);
      setAnswers([]);
      setLastFeedback(null);
      setSavedNotice('');
      noteShownAtRef.current = Date.now();
    },
    [clearGuide, clef, level]
  );

  const currentNote = phrase[cursorIndex];
  const isFinished = cursorIndex >= phrase.length;

  // Answer choices: 7 natural letter classes (or chromatic if accidental is present)
  const answerPad = useMemo(() => {
    const naturals = [
      { base: 'C', solfege: 'دو' },
      { base: 'D', solfege: 'ر' },
      { base: 'E', solfege: 'می' },
      { base: 'F', solfege: 'فا' },
      { base: 'G', solfege: 'سل' },
      { base: 'A', solfege: 'لا' },
      { base: 'B', solfege: 'سی' },
    ];
    const items: Array<{ code: string; title: string; sub: string }> = naturals.map((n) => ({
      code: n.base,
      title: notationSystem === 'letter' ? n.base : n.solfege,
      sub: notationSystem === 'solfege' ? '' : n.base,
    }));
    if (level >= 4) {
      items.push(
        { code: 'F#', title: notationSystem === 'letter' ? 'F♯' : 'فا دیز', sub: 'F♯' },
        { code: 'C#', title: notationSystem === 'letter' ? 'C♯' : 'دو دیز', sub: 'C♯' },
        { code: 'G#', title: notationSystem === 'letter' ? 'G♯' : 'سل دیز', sub: 'G♯' }
      );
    }
    return items;
  }, [level, notationSystem]);

  const handleChooseNote = (letterCode: string) => {
    if (isFinished || !currentNote) return;
    const spec = midiToNoteSpec(currentNote.midi, referencePitchHz);
    const isCorrect = spec.letter === letterCode;
    const responseMs = Math.max(150, Date.now() - noteShownAtRef.current);

    audioEngine.playNote(currentNote.midi, 0.45, 0, isCorrect ? 0.65 : 0.35);

    const displayName = formatNoteDisplay(spec, notationSystem);
    setAnswers((prev) => [...prev, { correct: isCorrect, responseMs, label: displayName }]);
    setLastFeedback({
      correct: isCorrect,
      message: isCorrect
        ? `صحیح! ${displayName} (${currentNote.durationLabel})`
        : `پاسخ درست: ${displayName} (${currentNote.durationLabel})`,
    });

    const nextIdx = cursorIndex + 1;
    setCursorIndex(nextIdx);
    noteShownAtRef.current = Date.now();
  };

  const playPhraseWithMetronome = () => {
    if (metronome.isPlaying) metronome.stop();
    clearGuide();
    setPlayheadActive(true);
    const ctx = toolsAudio.getContext();
    const beatSec = 60 / bpm;
    let offsetBeats = 0;

    // 4-beat count-in if metronome guide enabled
    const startDelay = useMetronomeGuide ? 4 * beatSec : 0.08;
    const baseTime = ctx.currentTime + startDelay;

    if (useMetronomeGuide) {
      for (let c = 0; c < 4; c++) {
        toolsAudio.playMetronomeClick(c === 0, 0.6, ctx.currentTime + c * beatSec, ctx, false);
      }
      for (let b = 0; b < 4; b++) {
        toolsAudio.playMetronomeClick(b === 0, 0.5, baseTime + b * beatSec, ctx, false);
      }
    }

    phrase.forEach((n, idx) => {
      const startAt = baseTime + offsetBeats * beatSec;
      toolsAudio.playPianoNoteAt(n.midi, n.beats * beatSec * 0.9, startAt, 0.72, ctx);
      const tid = window.setTimeout(() => {
        setPlayheadStep(idx);
      }, Math.max(0, (startAt - ctx.currentTime) * 1000));
      guideTimersRef.current.push(tid);
      offsetBeats += n.beats;
    });

    const endTid = window.setTimeout(() => {
      setPlayheadActive(false);
      setPlayheadStep(-1);
    }, Math.max(0, (startDelay + offsetBeats * beatSec) * 1000 + 250));
    guideTimersRef.current.push(endTid);
  };

  const summary = useMemo(() => {
    if (!isFinished || answers.length === 0) return null;
    const correctCount = answers.filter((a) => a.correct).length;
    const accuracy = Math.round((correctCount / answers.length) * 100);
    const avgMs = Math.round(
      answers.reduce((sum, a) => sum + a.responseMs, 0) / answers.length
    );
    const points = correctCount * 15 * level;
    return { correctCount, total: answers.length, accuracy, avgMs, points };
  }, [answers, isFinished, level]);

  const handleSaveResult = async () => {
    if (!summary || savedNotice) return;
    const nextLv = summary.accuracy >= 80 && level < 4 ? level + 1 : level;
    const nextStats = saveToolStats({
      sightHighScore: Math.max(stats.sightHighScore, summary.points),
      sightSessions: stats.sightSessions + 1,
      sightLevel: Math.max(stats.sightLevel, nextLv),
    });
    setStats(nextStats);
    if (nextLv > level) setLevel(nextLv);

    await onSaveSession({
      mode: 'sight_reading',
      sightCategory: 'combined',
      clef: clef === 'grand' ? 'grand' : clef,
      durationSeconds: Math.max(8, Math.round((summary.avgMs * summary.total) / 1000)),
      totalAttempts: summary.total,
      correctAttempts: summary.correctCount,
      accuracy: summary.accuracy,
      avgResponseMs: summary.avgMs,
      avgTimingOffsetMs: 0,
      xpEarned: summary.points,
      weakNotes: [],
    });
    setSavedNotice('نتیجه دشیفر با موفقیت در سوابق پیشرفت ذخیره شد.');
  };

  // Render rhythmic + melodic staff SVG
  const isGrand = clef === 'grand';
  const viewWidth = 640;
  const viewHeight = isGrand ? 255 : 175;
  const trebleBottomY = isGrand ? 102 : 112;
  const bassBottomY = 204;
  const stepPx = 7;

  return (
    <div className="space-y-6">
      {/* Configuration Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(
              [
                { id: 'treble', label: 'کلید سل' },
                { id: 'bass', label: 'کلید فا' },
                { id: 'grand', label: 'دوتایی' },
              ] as Array<{ id: ClefType; label: string }>
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setClef(c.id);
                  startNewPhrase(c.id, level);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  clef === c.id
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {[1, 2, 3, 4].map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => {
                  setLevel(lv);
                  startNewPhrase(clef, lv);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  level === lv
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                سطح {lv}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          <span>امتیاز برتر: <strong className="text-amber-600 dark:text-amber-400">{stats.sightHighScore}</strong></span>
          <span>·</span>
          <span>تعداد تمرین‌های ثبت‌شده: <strong className="text-slate-900 dark:text-slate-100">{stats.sightSessions}</strong></span>
        </div>
      </div>

      {/* Staff + Rhythm Measure Display */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              عبارت دشیفر ترکیبی (نت‌خوانی و ریتم‌خوانی)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={useMetronomeGuide}
                onChange={(e) => setUseMetronomeGuide(e.target.checked)}
                className="accent-blue-600"
              />
              <span>مترونوم همراه ({bpm} BPM)</span>
            </label>

            {playheadActive ? (
              <button
                type="button"
                onClick={clearGuide}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>توقف پخش</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={playPhraseWithMetronome}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>پخش الگو با مترونوم</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => startNewPhrase(clef, level)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>عبارت تصادفی جدید</span>
            </button>
          </div>
        </div>

        {/* Custom Musical Phrase SVG combining pitch + rhythmic shapes */}
        <div
          dir="ltr"
          className="w-full overflow-x-auto bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3"
        >
          <svg viewBox={`0 0 ${viewWidth} ${viewHeight}`} className="w-full min-w-[460px] max-h-[240px] mx-auto block">
            {/* Time signature */}
            <text x={82} y={trebleBottomY - 31} fontSize={20} fontWeight={700} className="fill-slate-700 dark:fill-slate-300">
              4
            </text>
            <text x={82} y={trebleBottomY - 12} fontSize={20} fontWeight={700} className="fill-slate-700 dark:fill-slate-300">
              4
            </text>

            {/* Treble / Bass Staff Lines */}
            {(clef !== 'bass' ? [trebleBottomY] : []).concat(clef === 'bass' ? [trebleBottomY] : []).concat(isGrand ? [bassBottomY] : []).map((bottomY, sIdx) => {
              const isTreble = clef === 'treble' || (isGrand && sIdx === 0);
              return (
                <g key={sIdx}>
                  {[0, 2, 4, 6, 8].map((step) => (
                    <line
                      key={step}
                      x1={24}
                      y1={bottomY - step * stepPx}
                      x2={viewWidth - 20}
                      y2={bottomY - step * stepPx}
                      className="stroke-slate-400 dark:stroke-slate-600"
                      strokeWidth={1.3}
                    />
                  ))}
                  {isTreble ? (
                    <text x={32} y={bottomY - 12} fontSize={64} className="fill-slate-800 dark:fill-slate-200" style={{ fontFamily: 'serif' }}>
                      𝄞
                    </text>
                  ) : (
                    <text x={34} y={bottomY - 10} fontSize={50} className="fill-slate-800 dark:fill-slate-200" style={{ fontFamily: 'serif' }}>
                      𝄢
                    </text>
                  )}
                </g>
              );
            })}

            {/* Barlines */}
            <line x1={24} y1={trebleBottomY - 8 * stepPx} x2={24} y2={isGrand ? bassBottomY : trebleBottomY} className="stroke-slate-700 dark:stroke-slate-300" strokeWidth={2} />
            <line x1={viewWidth - 20} y1={trebleBottomY - 8 * stepPx} x2={viewWidth - 20} y2={isGrand ? bassBottomY : trebleBottomY} className="stroke-slate-700 dark:stroke-slate-300" strokeWidth={3} />

            {/* Phrase Notes */}
            {phrase.map((n, idx) => {
              const spec = midiToNoteSpec(n.midi, referencePitchHz);
              const targetClef = n.clef;
              const bottomY = targetClef === 'treble' ? trebleBottomY : isGrand ? bassBottomY : trebleBottomY;
              const step = getStaffStepOffset(spec.diatonicStep, targetClef);
              const y = bottomY - step * stepPx;
              const spacing = (viewWidth - 180) / Math.max(1, phrase.length);
              const x = 135 + idx * spacing;
              const stemDown = step >= 4;
              const stemX = stemDown ? x - 7.5 : x + 7.5;
              const stemY2 = stemDown ? y + 34 : y - 34;

              const answered = answers[idx];
              const isCurrent = idx === cursorIndex || (playheadActive && playheadStep === idx);
              const colorClass = answered
                ? answered.correct
                  ? 'fill-emerald-600 stroke-emerald-600'
                  : 'fill-rose-600 stroke-rose-600'
                : isCurrent
                  ? 'fill-blue-600 stroke-blue-600'
                  : 'fill-slate-900 dark:fill-slate-100 stroke-slate-900 dark:stroke-slate-100';

              const ledgers: number[] = [];
              if (step <= -2) for (let s = -2; s >= step; s -= 2) ledgers.push(s);
              if (step >= 10) for (let s = 10; s <= step; s += 2) ledgers.push(s);

              return (
                <g key={idx}>
                  {isCurrent && (
                    <rect
                      x={x - 18}
                      y={trebleBottomY - 64}
                      width={36}
                      height={isGrand ? 190 : 112}
                      rx={8}
                      className="fill-blue-500/10 stroke-blue-400/50"
                      strokeWidth={1}
                    />
                  )}
                  {ledgers.map((ls) => (
                    <line
                      key={ls}
                      x1={x - 14}
                      y1={bottomY - ls * stepPx}
                      x2={x + 14}
                      y2={bottomY - ls * stepPx}
                      className="stroke-slate-500"
                      strokeWidth={1.5}
                    />
                  ))}
                  {spec.accidental === '#' && (
                    <text x={x - 22} y={y + 6} fontSize={18} className="fill-slate-800 dark:fill-slate-200">
                      ♯
                    </text>
                  )}
                  <ellipse
                    cx={x}
                    cy={y}
                    rx={8.5}
                    ry={6}
                    transform={`rotate(-18 ${x} ${y})`}
                    className={colorClass}
                    style={n.durationType === 'half' ? { fill: 'transparent', strokeWidth: 2.5 } : undefined}
                  />
                  <line x1={stemX} y1={y} x2={stemX} y2={stemY2} className={colorClass} strokeWidth={1.8} />
                  {n.durationType === 'eighth' && (
                    <path
                      d={
                        stemDown
                          ? `M${stemX} ${stemY2} Q${stemX + 10} ${stemY2 - 6} ${stemX + 8} ${stemY2 - 14}`
                          : `M${stemX} ${stemY2} Q${stemX + 10} ${stemY2 + 6} ${stemX + 8} ${stemY2 + 14}`
                      }
                      fill="none"
                      className={colorClass}
                      strokeWidth={2}
                    />
                  )}
                  <text
                    x={x}
                    y={viewHeight - 10}
                    textAnchor="middle"
                    fontSize={10.5}
                    className="fill-slate-500 dark:fill-slate-400 font-semibold"
                  >
                    {n.durationLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Speed slider for Metronome guide */}
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            سرعت مترونوم دشیفر: <strong className="tabular-nums text-slate-900 dark:text-slate-100">{bpm} BPM</strong>
          </span>
          <input
            type="range"
            min={50}
            max={140}
            step={2}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            aria-label="سرعت مترونوم دشیفر"
            className="w-48 accent-blue-600 cursor-pointer"
          />
          {lastFeedback && (
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                lastFeedback.correct
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {lastFeedback.correct ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              <span>{lastFeedback.message}</span>
            </span>
          )}
        </div>

        {/* Interactive Note Pad OR Completion Summary */}
        {!isFinished ? (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              نت مشخص‌شده با کادر آبی را از نظر نام نت انتخاب کنید ({cursorIndex + 1} از {phrase.length} · ارزش زمانی: {currentNote?.durationLabel}):
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
              {answerPad.map((btn) => (
                <button
                  key={btn.code}
                  type="button"
                  onClick={() => handleChooseNote(btn.code)}
                  className="min-h-[54px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-blue-500 hover:bg-blue-50/70 dark:hover:bg-blue-950/30 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
                >
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {btn.title}
                  </span>
                  {btn.sub && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400" dir="ltr">
                      {btn.sub}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        ) : (
          summary && (
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">دقت نت‌خوانی</p>
                  <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                    {summary.accuracy}%
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">سرعت میانگین</p>
                  <p className="text-xl font-bold tabular-nums text-blue-600 dark:text-blue-400 mt-1" dir="ltr">
                    {(summary.avgMs / 1000).toFixed(1)}s
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">پاسخ صحیح</p>
                  <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                    {summary.correctCount}/{summary.total}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">امتیاز کسب‌شده</p>
                  <p className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                    +{summary.points}
                  </p>
                </div>
              </div>

              {savedNotice && (
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {savedNotice}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(savedNotice)}
                  onClick={() => void handleSaveResult()}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{savedNotice ? 'نتیجه ثبت شد' : 'ثبت نتیجه در کارنامه'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => startNewPhrase(clef, level)}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>عبارت دشیفر بعدی</span>
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};
