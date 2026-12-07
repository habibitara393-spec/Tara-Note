import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Ear, Mic, MicOff, Volume2, XCircle } from 'lucide-react';
import { StaffCanvas } from '../StaffCanvas';
import { audioEngine } from '../../music/audioEngine';
import { detectPitchYIN, PitchDetectionFrame } from '../../music/pitchDetector';
import {
  formatNoteDisplay,
  INTERVALS,
  midiToNoteSpec,
  NATURAL_TREBLE_MIDI,
} from '../../music/theory';
import { loadToolStats, saveToolStats } from '../../services/recordingsDb';
import type { NotationSystem, PracticeSessionRecord } from '../../types/music';

interface SolfegeToolProps {
  notationSystem: NotationSystem;
  referencePitchHz: number;
  onSaveSession: (
    session: Omit<PracticeSessionRecord, 'id' | 'uid' | 'createdAt' | 'createdAtMs'>
  ) => Promise<void>;
}

const SOLFEGE_NOTES = [
  { midi: 60, name: 'دو (C4)' },
  { midi: 62, name: 'ر (D4)' },
  { midi: 64, name: 'می (E4)' },
  { midi: 65, name: 'فا (F4)' },
  { midi: 67, name: 'سل (G4)' },
  { midi: 69, name: 'لا (A4)' },
  { midi: 71, name: 'سی (B4)' },
  { midi: 72, name: 'دو (C5)' },
];

export const SolfegeTool: React.FC<SolfegeToolProps> = ({
  notationSystem,
  referencePitchHz,
  onSaveSession,
}) => {
  const [subMode, setSubMode] = useState<'sing' | 'intervals' | 'ear_notes'>('sing');
  const [stats, setStats] = useState(() => loadToolStats());

  // Vocal Pitch Matching state
  const [targetIdx, setTargetIdx] = useState(0);
  const [octaveFlexible, setOctaveFlexible] = useState(true);
  const [isMicOn, setIsMicOn] = useState(false);
  const [micError, setMicError] = useState('');
  const [frame, setFrame] = useState<PitchDetectionFrame | null>(null);
  const [singAccuracyPct, setSingAccuracyPct] = useState<number>(0);
  const [holdFrames, setHoldFrames] = useState(0);
  const [sungSuccessCount, setSungSuccessCount] = useState(0);
  const [hitConfirmed, setHitConfirmed] = useState(false);

  // Intervals explorer + quiz state
  const [selectedIntervalSemitones, setSelectedIntervalSemitones] = useState(4);
  const [earTargetMidi, setEarTargetMidi] = useState(64);
  const [earSelectedMidi, setEarSelectedMidi] = useState<number | null>(null);
  const [earStats, setEarStats] = useState({ correct: 0, total: 0 });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const targetNote = SOLFEGE_NOTES[targetIdx % SOLFEGE_NOTES.length];
  const targetMidiRef = useRef(targetNote.midi);
  const octaveFlexRef = useRef(octaveFlexible);
  const refHzRef = useRef(referencePitchHz);
  const lockedThisTargetRef = useRef(false);
  const consecutiveMatchesRef = useRef(0);

  useEffect(() => {
    targetMidiRef.current = targetNote.midi;
    lockedThisTargetRef.current = false;
    consecutiveMatchesRef.current = 0;
    setHitConfirmed(false);
    setHoldFrames(0);
  }, [targetNote.midi]);

  useEffect(() => {
    octaveFlexRef.current = octaveFlexible;
  }, [octaveFlexible]);

  useEffect(() => {
    refHzRef.current = referencePitchHz;
    audioEngine.setReferencePitch(referencePitchHz);
  }, [referencePitchHz]);

  const stopMic = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setIsMicOn(false);
    setFrame(null);
    setHoldFrames(0);
  }, []);

  useEffect(() => {
    return () => stopMic();
  }, [stopMic]);

  const startMic = async () => {
    setMicError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('مرورگر شما از دریافت صدای میکروفون پشتیبانی نمی‌کند.');
      return;
    }

    try {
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

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      setIsMicOn(true);

      const buf = new Float32Array(analyser.fftSize);

      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        const res = detectPitchYIN(buf, ctx.sampleRate, refHzRef.current);
        setFrame(res);

        if (res.midi !== null && res.cents !== null) {
          const tMidi = targetMidiRef.current;
          const samePitch = octaveFlexRef.current
            ? ((res.midi % 12) + 12) % 12 === ((tMidi % 12) + 12) % 12
            : res.midi === tMidi;

          // Compute continuous accuracy in % based on semitone & cent distance
          let semitoneDiff = Math.abs(res.midi - tMidi);
          if (octaveFlexRef.current) {
            const pcDiff = Math.abs((((res.midi - tMidi) % 12) + 12) % 12);
            semitoneDiff = Math.min(pcDiff, 12 - pcDiff);
          }
          const totalCentDist = semitoneDiff * 100 + (semitoneDiff === 0 ? Math.abs(res.cents) : 0);
          const pct = Math.max(0, Math.min(100, Math.round(100 - totalCentDist / 2.2)));
          setSingAccuracyPct(pct);

          if (samePitch && Math.abs(res.cents) <= 35) {
            consecutiveMatchesRef.current += 1;
            setHoldFrames(Math.min(10, consecutiveMatchesRef.current));
            if (consecutiveMatchesRef.current >= 10 && !lockedThisTargetRef.current) {
              lockedThisTargetRef.current = true;
              setHitConfirmed(true);
              setSungSuccessCount((c) => c + 1);
              audioEngine.playFeedbackChime(true);
            }
          } else {
            consecutiveMatchesRef.current = Math.max(0, consecutiveMatchesRef.current - 1);
            setHoldFrames(Math.min(10, consecutiveMatchesRef.current));
          }
        } else {
          setSingAccuracyPct(0);
        }

        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setMicError(
        'اجازه دسترسی به میکروفون داده نشد یا میکروفونی پیدا نشد. لطفاً دسترسی میکروفون را بررسی کنید.'
      );
      stopMic();
    }
  };

  const handleNextTargetNote = () => {
    setTargetIdx((prev) => (prev + 1) % SOLFEGE_NOTES.length);
  };

  const handleSaveSolfegeProgress = async () => {
    const score = sungSuccessCount * 15 + earStats.correct * 10;
    const totalAttempts = Math.max(1, sungSuccessCount + earStats.total);
    const accuracy = Math.min(
      100,
      Math.round(((sungSuccessCount + earStats.correct) / totalAttempts) * 100)
    );
    const nextStats = saveToolStats({
      solfegeHighScore: Math.max(stats.solfegeHighScore, score),
      solfegeSessions: stats.solfegeSessions + 1,
    });
    setStats(nextStats);
    await onSaveSession({
      mode: 'ear_training',
      clef: 'treble',
      durationSeconds: 30,
      totalAttempts,
      correctAttempts: sungSuccessCount + earStats.correct,
      accuracy,
      avgResponseMs: 0,
      avgTimingOffsetMs: 0,
      xpEarned: Math.max(15, score),
      weakNotes: [],
    });
  };

  const selectedInterval = useMemo(
    () => INTERVALS.find((iv) => iv.semitones === selectedIntervalSemitones) || INTERVALS[3],
    [selectedIntervalSemitones]
  );

  const pickNextEarNote = () => {
    const pool = NATURAL_TREBLE_MIDI.slice(0, 8);
    const next = pool[Math.floor(Math.random() * pool.length)];
    setEarTargetMidi(next);
    setEarSelectedMidi(null);
    audioEngine.playSequence([60, next], 0.65, 0.75);
  };

  return (
    <div className="space-y-6">
      {/* Sub-mode tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setSubMode('sing')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subMode === 'sing'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            خواندن نت با صدا (میکروفون واقعی)
          </button>
          <button
            type="button"
            onClick={() => setSubMode('intervals')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subMode === 'intervals'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            آموزش فواصل موسیقایی
          </button>
          <button
            type="button"
            onClick={() => setSubMode('ear_notes')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subMode === 'ear_notes'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            تمرین تشخیص نت‌های مختلف
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleSaveSolfegeProgress()}
          className="min-h-[40px] px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
        >
          ثبت تمرین سلفژ ({sungSuccessCount + earStats.correct} موفق)
        </button>
      </div>

      {/* Mode 1: Real Microphone Vocal Pitch Matching */}
      {subMode === 'sing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">نت هدف سلفژ</p>
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                  {targetNote.name}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => audioEngine.playNote(targetNote.midi, 1.3, 0, 0.78)}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>پخش نت مرجع</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isMicOn) stopMic();
                    else void startMic();
                  }}
                  className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer ${
                    isMicOn ? 'bg-rose-600 hover:bg-rose-700' : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {isMicOn ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{isMicOn ? 'خاموش‌کردن میکروفون' : 'شروع تشخیص صدای آواز'}</span>
                </button>
              </div>
            </div>

            {micError && (
              <div className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{micError}</span>
              </div>
            )}

            <StaffCanvas
              clef="treble"
              notes={[
                { midi: targetNote.midi, state: hitConfirmed ? 'correct' : 'target' },
                ...(frame?.midi ? [{ midi: frame.midi, state: 'detected' as const }] : []),
              ]}
              showLabels
              notationSystem={notationSystem}
            />

            {/* Live Vocal Comparison Strip */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">صدای خوانده‌شده</p>
                  <p className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {frame?.note ? `${frame.note.solfege} (${frame.note.octave})` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">فرکانس صوتی</p>
                  <p className="text-lg font-bold tabular-nums text-blue-600 dark:text-blue-400 mt-0.5" dir="ltr">
                    {frame?.frequencyHz ? `${frame.frequencyHz.toFixed(1)} Hz` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">میزان دقت زیر و بمی</p>
                  <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {isMicOn ? `${singAccuracyPct}%` : '—'}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>ثبات نگهداری نت روی کوک صحیح</span>
                  <span className="tabular-nums">{holdFrames * 10}%</span>
                </div>
                <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      hitConfirmed ? 'bg-emerald-600' : 'bg-blue-600'
                    }`}
                    style={{ width: `${holdFrames * 10}%` }}
                  />
                </div>
              </div>

              {hitConfirmed && (
                <div className="flex items-center justify-between gap-3 pt-1 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>آفرین! نت {targetNote.name} با کوک دقیق خوانده شد.</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleNextTargetNote}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                  >
                    نت بعدی ←
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Note Selector & Vocal Range Settings */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                انتخاب نت تمرین سلفژ (دو تا دو)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {SOLFEGE_NOTES.map((sn, idx) => (
                  <button
                    key={sn.midi}
                    type="button"
                    onClick={() => {
                      setTargetIdx(idx);
                      audioEngine.playNote(sn.midi, 0.9, 0, 0.72);
                    }}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      targetIdx % SOLFEGE_NOTES.length === idx
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {sn.name}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                تطبیق هم‌نام در تمام اکتاوها (مناسب صدای بم و زیر)
              </span>
              <input
                type="checkbox"
                checked={octaveFlexible}
                onChange={(e) => setOctaveFlexible(e.target.checked)}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* Mode 2: Musical Intervals Explorer */}
      {subMode === 'intervals' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                آموزش و شنیدن فواصل موسیقایی (از دوم کوچک تا اکتاو)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                فاصله انتخاب‌شده از نت پایه دو (C4): <strong>{selectedInterval.persianName}</strong> ({selectedInterval.semitones} نیم‌پرده · {selectedInterval.quality})
              </p>
            </div>

            <button
              type="button"
              onClick={() => audioEngine.playSequence([60, 60 + selectedInterval.semitones], 0.55, 0.85)}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>پخش فاصله ({selectedInterval.persianName})</span>
            </button>
          </div>

          <StaffCanvas
            clef="treble"
            notes={[
              { midi: 60, state: 'target' },
              { midi: 60 + selectedInterval.semitones, state: 'correct' },
            ]}
            showLabels
            notationSystem={notationSystem}
          />

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {INTERVALS.map((iv) => (
              <button
                key={iv.code}
                type="button"
                onClick={() => {
                  setSelectedIntervalSemitones(iv.semitones);
                  audioEngine.playSequence([60, 60 + iv.semitones], 0.52, 0.78);
                }}
                className={`text-right p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  selectedIntervalSemitones === iv.semitones
                    ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-500 text-blue-700 dark:text-blue-300'
                    : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                <p className="text-sm font-bold">{iv.persianName}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  {iv.semitones} نیم‌پرده · {iv.quality}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mode 3: Ear Note Identification */}
      {subMode === 'ear_notes' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Ear className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  تشخیص شنیداری نت‌ها نسبت به نت مرجع دو (C4)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ابتدا نت دو (C4) و سپس نت هدف پخش می‌شود؛ نام نت دوم را انتخاب کنید.
                </p>
              </div>
            </div>

            <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-400">
              صحیح: {earStats.correct} از {earStats.total}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => audioEngine.playSequence([60, earTargetMidi], 0.65, 0.78)}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>پخش دو مرجع و نت سؤال</span>
            </button>

            <button
              type="button"
              onClick={pickNextEarNote}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              سؤال جدید
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {SOLFEGE_NOTES.map((sn) => {
              const answered = earSelectedMidi !== null;
              const isCorrect = sn.midi === earTargetMidi;
              const isSelected = earSelectedMidi === sn.midi;

              let cls =
                'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 hover:border-blue-500';
              if (answered && isCorrect) {
                cls =
                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
              } else if (answered && isSelected && !isCorrect) {
                cls =
                  'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200';
              }

              return (
                <button
                  key={sn.midi}
                  type="button"
                  disabled={answered}
                  onClick={() => {
                    if (answered) return;
                    setEarSelectedMidi(sn.midi);
                    const ok = sn.midi === earTargetMidi;
                    audioEngine.playFeedbackChime(ok);
                    setEarStats((p) => ({
                      correct: p.correct + (ok ? 1 : 0),
                      total: p.total + 1,
                    }));
                  }}
                  className={`min-h-[54px] px-4 py-3 rounded-xl border text-sm font-bold flex items-center justify-between cursor-pointer disabled:cursor-default ${cls}`}
                >
                  <span>{formatNoteDisplay(midiToNoteSpec(sn.midi, referencePitchHz), notationSystem)}</span>
                  {answered && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  {answered && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
