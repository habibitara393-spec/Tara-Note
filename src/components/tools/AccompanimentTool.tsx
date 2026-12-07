import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link2, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import {
  ACCOMPANIMENT_STYLES,
  TIME_SIGNATURE_BEATS,
  TimeSigId,
  toolsAudio,
} from '../../music/toolsAudio';
import { midiToNoteSpec } from '../../music/theory';
import type { MetronomeController } from '../../music/useMetronome';

interface AccompanimentToolProps {
  metronome: MetronomeController;
}

const TIME_SIGS: TimeSigId[] = ['2/4', '3/4', '4/4', '6/8'];

export const AccompanimentTool: React.FC<AccompanimentToolProps> = ({ metronome }) => {
  const [selectedStyleId, setSelectedStyleId] = useState(ACCOMPANIMENT_STYLES[0].id);
  const selectedStyle = useMemo(
    () => ACCOMPANIMENT_STYLES.find((s) => s.id === selectedStyleId) || ACCOMPANIMENT_STYLES[0],
    [selectedStyleId]
  );

  const [bpm, setBpm] = useState(selectedStyle.defaultBpm);
  const [timeSig, setTimeSig] = useState<TimeSigId>(selectedStyle.timeSignature);
  const [volume, setVolume] = useState(0.75);
  const [playHarmony, setPlayHarmony] = useState(true);
  const [syncWithMetronome, setSyncWithMetronome] = useState(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [activeBarIndex, setActiveBarIndex] = useState(0);

  const effectiveBpm = syncWithMetronome ? metronome.bpm : bpm;
  const effectiveTimeSig = syncWithMetronome ? metronome.timeSignature : timeSig;
  const stepsPerBar =
    effectiveTimeSig === '2/4' ? 4 : effectiveTimeSig === '3/4' ? 6 : effectiveTimeSig === '6/8' ? 6 : 8;

  const bpmRef = useRef(effectiveBpm);
  const volumeRef = useRef(volume);
  const harmonyRef = useRef(playHarmony);
  const syncMetronomeRef = useRef(syncWithMetronome);
  const metVolumeRef = useRef(metronome.volume);
  const metAccentRef = useRef(metronome.accentFirstBeat);
  const styleRef = useRef(selectedStyle);
  const stepsPerBarRef = useRef(stepsPerBar);

  useEffect(() => {
    bpmRef.current = effectiveBpm;
  }, [effectiveBpm]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    harmonyRef.current = playHarmony;
  }, [playHarmony]);

  useEffect(() => {
    syncMetronomeRef.current = syncWithMetronome;
  }, [syncWithMetronome]);

  useEffect(() => {
    metVolumeRef.current = metronome.volume;
    metAccentRef.current = metronome.accentFirstBeat;
  }, [metronome.accentFirstBeat, metronome.volume]);

  useEffect(() => {
    styleRef.current = selectedStyle;
  }, [selectedStyle]);

  useEffect(() => {
    stepsPerBarRef.current = stepsPerBar;
  }, [stepsPerBar]);

  const timerRef = useRef<number | null>(null);
  const uiTimersRef = useRef<number[]>([]);
  const nextTimeRef = useRef(0);
  const stepCursorRef = useRef(0);
  const barCursorRef = useRef(0);

  const clearEngine = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    for (const id of uiTimersRef.current) {
      window.clearTimeout(id);
    }
    uiTimersRef.current = [];
  }, []);

  const stop = useCallback(() => {
    clearEngine();
    setIsPlaying(false);
    setActiveStep(-1);
    stepCursorRef.current = 0;
    barCursorRef.current = 0;
  }, [clearEngine]);

  const start = useCallback(() => {
    // Pause standalone metronome when synced so both don't double-schedule out of phase; we synthesize synced click right on our bar clock!
    if (syncMetronomeRef.current && metronome.isPlaying) {
      metronome.stop();
    }
    clearEngine();
    const ctx = toolsAudio.getContext();
    nextTimeRef.current = ctx.currentTime + 0.04;
    stepCursorRef.current = 0;
    barCursorRef.current = 0;
    setIsPlaying(true);

    timerRef.current = window.setInterval(() => {
      const audioCtx = toolsAudio.getContext();
      while (nextTimeRef.current < audioCtx.currentTime + 0.1) {
        const curSteps = stepsPerBarRef.current;
        const step = stepCursorRef.current % curSteps;
        const barIdx = barCursorRef.current;
        const t = nextTimeRef.current;
        const style = styleRef.current;

        const mappedStep = step % style.stepsPerBar;
        const event = style.pattern.find((p) => p.step === mappedStep);
        const eighthSec = 60 / bpmRef.current / 2;

        if (event) {
          for (const d of event.drums) {
            toolsAudio.playDrumHit(d, volumeRef.current, t, audioCtx);
          }
          if (harmonyRef.current) {
            const ch = style.chordProgression[barIdx % style.chordProgression.length];
            if (event.bass) {
              toolsAudio.playBassNoteAt(ch.rootMidi - 12, eighthSec * 2.4, t, volumeRef.current * 0.8, audioCtx);
            }
            if (event.chord) {
              for (const iv of ch.intervals) {
                toolsAudio.playPianoNoteAt(ch.rootMidi + 12 + iv, eighthSec * 1.6, t, volumeRef.current * 0.45, audioCtx);
              }
            }
          }
        }

        // Exact synchronized metronome click on beat steps
        const beatsInSig = TIME_SIGNATURE_BEATS[effectiveTimeSig];
        const isBeatTick = effectiveTimeSig === '6/8' ? true : step % 2 === 0;
        if (syncMetronomeRef.current && isBeatTick) {
          const isAccent = metAccentRef.current && step === 0;
          toolsAudio.playMetronomeClick(
            isAccent,
            Math.max(0.35, metVolumeRef.current),
            t,
            audioCtx,
            false
          );
          if (beatsInSig > 0 && step === 0) {
            // beat 1 synced
          }
        }

        const delayMs = Math.max(0, (t - audioCtx.currentTime) * 1000);
        const uiId = window.setTimeout(() => {
          setActiveStep(step);
          setActiveBarIndex(barIdx);
        }, delayMs);
        uiTimersRef.current.push(uiId);

        nextTimeRef.current += eighthSec;
        const nextStep = step + 1;
        if (nextStep >= curSteps) {
          stepCursorRef.current = 0;
          barCursorRef.current = barIdx + 1;
        } else {
          stepCursorRef.current = nextStep;
        }
      }
    }, 25);
  }, [clearEngine, effectiveTimeSig, metronome]);

  useEffect(() => {
    return () => clearEngine();
  }, [clearEngine]);

  const handleSelectStyle = (styleId: string) => {
    const found = ACCOMPANIMENT_STYLES.find((s) => s.id === styleId);
    if (!found) return;
    setSelectedStyleId(styleId);
    if (syncWithMetronome) {
      metronome.setBpm(found.defaultBpm);
      metronome.setTimeSignature(found.timeSignature);
    } else {
      setBpm(found.defaultBpm);
      setTimeSig(found.timeSignature);
    }
    stepCursorRef.current = 0;
  };

  const handleTogglePlay = () => {
    if (isPlaying) stop();
    else start();
  };

  const handleReset = () => {
    stop();
    setSelectedStyleId(ACCOMPANIMENT_STYLES[0].id);
    setBpm(ACCOMPANIMENT_STYLES[0].defaultBpm);
    setTimeSig(ACCOMPANIMENT_STYLES[0].timeSignature);
    setVolume(0.75);
    setPlayHarmony(true);
  };

  const currentChord = selectedStyle.chordProgression[activeBarIndex % selectedStyle.chordProgression.length];
  const currentChordRoot = midiToNoteSpec(currentChord.rootMidi);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Pattern Cards */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                انتخاب الگوی ریتمی همنوازی
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {ACCOMPANIMENT_STYLES.length} الگوی زنده
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ACCOMPANIMENT_STYLES.map((style) => {
                const selected = style.id === selectedStyle.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => handleSelectStyle(style.id)}
                    className={`text-right p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                      selected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-500'
                        : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {style.title}
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400" dir="ltr">
                        {style.timeSignature}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {style.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Step Sequencer & Chord View */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">نوار گام‌به‌گام میزان</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {selectedStyle.title} · آکورد فعلی:{' '}
                  <span className="text-blue-600 dark:text-blue-400">
                    {currentChordRoot.solfege} ({currentChordRoot.letter})
                  </span>
                </p>
              </div>
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                میزان {activeBarIndex + 1}
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2" dir="ltr">
              {Array.from({ length: stepsPerBar }).map((_, sIdx) => {
                const isNow = isPlaying && activeStep === sIdx;
                const mapped = selectedStyle.pattern.find((p) => p.step === sIdx % selectedStyle.stepsPerBar);
                const hasKick = mapped?.drums.some((d) => d === 'kick' || d === 'tonbak_low');
                const hasSnare = mapped?.drums.some((d) => d === 'snare' || d === 'rim' || d === 'tonbak_high');

                return (
                  <div
                    key={sIdx}
                    className={`h-14 rounded-xl border flex flex-col items-center justify-center text-xs font-semibold transition-all ${
                      isNow
                        ? 'bg-blue-600 border-blue-600 text-white scale-[1.03]'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="tabular-nums">{sIdx + 1}</span>
                    <span className="text-[10px] opacity-80">
                      {hasKick ? 'بم' : hasSnare ? 'ضرب' : mapped ? 'ریتم' : '·'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer transition-colors ${
                  isPlaying
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'توقف همنوازی' : 'شروع همنوازی'}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>شروع مجدد</span>
              </button>
            </div>
          </div>
        </div>

        {/* Accompaniment Controls */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                سرعت همنوازی
              </span>
              <span className="text-sm font-bold tabular-nums text-blue-600 dark:text-blue-400">
                {effectiveBpm} BPM
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={220}
              step={1}
              value={effectiveBpm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (syncWithMetronome) metronome.setBpm(v);
                else setBpm(v);
              }}
              aria-label="سرعت همنوازی"
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">میزان موسیقی</p>
            <div className="grid grid-cols-4 gap-2">
              {TIME_SIGS.map((sig) => (
                <button
                  key={sig}
                  type="button"
                  onClick={() => {
                    if (syncWithMetronome) metronome.setTimeSignature(sig);
                    else setTimeSig(sig);
                  }}
                  className={`min-h-[44px] rounded-xl text-sm font-semibold border cursor-pointer transition-colors ${
                    effectiveTimeSig === sig
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {sig}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Volume2 className="w-4 h-4 text-slate-500" />
                <span>تنظیم صدای همنوازی</span>
              </span>
              <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-400">
                {Math.round(volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="تنظیم صدای همنوازی"
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                <Link2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>هماهنگی دقیق و پخش هم‌زمان مترونوم</span>
              </span>
              <input
                type="checkbox"
                checked={syncWithMetronome}
                onChange={(e) => setSyncWithMetronome(e.target.checked)}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                پخش بیس و آکورد هارمونی همراه ریتم
              </span>
              <input
                type="checkbox"
                checked={playHarmony}
                onChange={(e) => setPlayHarmony(e.target.checked)}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
