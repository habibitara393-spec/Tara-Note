import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Mic, MicOff, RotateCcw, Volume2 } from 'lucide-react';
import { INSTRUMENT_GROUPS, getInstrumentLabel } from '../../music/instruments';
import { detectPitchYIN, PitchDetectionFrame } from '../../music/pitchDetector';
import { midiToNoteSpec, parseNoteKeyToMidi } from '../../music/theory';
import { audioEngine } from '../../music/audioEngine';
import type { InstrumentType } from '../../types/music';

interface TunerToolProps {
  defaultInstrument: InstrumentType;
  defaultReferenceHz: number;
}

const INSTRUMENT_STANDARD_TUNINGS: Partial<
  Record<InstrumentType, Array<{ key: string; label: string }>>
> = {
  guitar: [
    { key: 'E2', label: 'می (سیم ۶)' },
    { key: 'A2', label: 'لا (سیم ۵)' },
    { key: 'D3', label: 'ر (سیم ۴)' },
    { key: 'G3', label: 'سل (سیم ۳)' },
    { key: 'B3', label: 'سی (سیم ۲)' },
    { key: 'E4', label: 'می (سیم ۱)' },
  ],
  violin: [
    { key: 'G3', label: 'سل (سیم ۴)' },
    { key: 'D4', label: 'ر (سیم ۳)' },
    { key: 'A4', label: 'لا (سیم ۲)' },
    { key: 'E5', label: 'می (سیم ۱)' },
  ],
  tar: [
    { key: 'C4', label: 'دو (سیم سفید)' },
    { key: 'G3', label: 'سل (سیم زرد)' },
    { key: 'C4', label: 'دو (واخوان)' },
    { key: 'C3', label: 'دو (بم)' },
  ],
  setar: [
    { key: 'C4', label: 'دو (سیم اول)' },
    { key: 'G3', label: 'سل (سیم دوم)' },
    { key: 'C4', label: 'دو (مشتاق)' },
    { key: 'C3', label: 'دو (بم)' },
  ],
  oud: [
    { key: 'D2', label: 'ر (بم)' },
    { key: 'G2', label: 'سل' },
    { key: 'A2', label: 'لا' },
    { key: 'D3', label: 'ر' },
    { key: 'G3', label: 'سل' },
    { key: 'C4', label: 'دو' },
  ],
  santoor: [
    { key: 'E4', label: 'می ۴' },
    { key: 'F4', label: 'فا ۴' },
    { key: 'G4', label: 'سل ۴' },
    { key: 'A4', label: 'لا ۴' },
    { key: 'C5', label: 'دو ۵' },
    { key: 'D5', label: 'ر ۵' },
  ],
  cello: [
    { key: 'C2', label: 'دو ۲' },
    { key: 'G2', label: 'سل ۲' },
    { key: 'D3', label: 'ر ۳' },
    { key: 'A3', label: 'لا ۳' },
  ],
};

export const TunerTool: React.FC<TunerToolProps> = ({
  defaultInstrument,
  defaultReferenceHz,
}) => {
  const [instrument, setInstrument] = useState<InstrumentType>(defaultInstrument);
  const [referenceHz, setReferenceHz] = useState<number>(defaultReferenceHz || 440);
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState('');
  const [frame, setFrame] = useState<PitchDetectionFrame | null>(null);
  const [smoothedCents, setSmoothedCents] = useState<number>(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const referenceHzRef = useRef(referenceHz);
  const smoothCentsRef = useRef(0);

  useEffect(() => {
    referenceHzRef.current = referenceHz;
    audioEngine.setReferencePitch(referenceHz);
  }, [referenceHz]);

  const stopTuner = useCallback(() => {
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
    setIsListening(false);
    setFrame(null);
    setSmoothedCents(0);
    smoothCentsRef.current = 0;
  }, []);

  useEffect(() => {
    return () => stopTuner();
  }, [stopTuner]);

  const startTuner = async () => {
    setMicError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('مرورگر یا دستگاه شما از دریافت صدای میکروفون پشتیبانی نمی‌کند.');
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
      setIsListening(true);

      const buffer = new Float32Array(analyser.fftSize);
      const tick = () => {
        analyser.getFloatTimeDomainData(buffer);
        const detected = detectPitchYIN(buffer, ctx.sampleRate, referenceHzRef.current);
        setFrame(detected);
        if (detected.cents !== null) {
          smoothCentsRef.current = smoothCentsRef.current * 0.72 + detected.cents * 0.28;
          setSmoothedCents(Math.round(smoothCentsRef.current));
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setMicError(
        'دسترسی به میکروفون مجاز نشد یا میکروفونی متصل نیست. لطفاً مجوز میکروفون را در تنظیمات مرورگر فعال کرده و دوباره تلاش کنید.'
      );
      stopTuner();
    }
  };

  const tuningPresetNotes = useMemo(
    () => INSTRUMENT_STANDARD_TUNINGS[instrument] || [],
    [instrument]
  );

  const activeNote = frame?.note;
  const rawCents = frame?.cents;
  const clampedCents = rawCents !== null && rawCents !== undefined ? Math.max(-50, Math.min(50, smoothedCents)) : 0;
  const needleAngleDeg = (clampedCents / 50) * 65; // -65deg to +65deg

  const tuningStatus = useMemo(() => {
    if (!isListening) {
      return {
        label: 'تیونر آماده دریافت صدای ساز شماست',
        tone: 'neutral' as const,
      };
    }
    if (!activeNote || rawCents === null || rawCents === undefined) {
      return {
        label: 'در حال گوش‌دادن... سیم یا صدای ساز را بنوازید',
        tone: 'neutral' as const,
      };
    }
    if (Math.abs(rawCents) <= 5) {
      return {
        label: 'کوک دقیق و استاندارد است',
        tone: 'ok' as const,
      };
    }
    if (rawCents < -5) {
      return {
        label: `کوک پایین (بم) است — ${Math.abs(rawCents)} سنت به سمت بالا بکشید`,
        tone: 'low' as const,
      };
    }
    return {
      label: `کوک بالا (زیر) است — ${Math.abs(rawCents)} سنت پایین‌تر بیاورید`,
      tone: 'high' as const,
    };
  }, [activeNote, isListening, rawCents]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Gauge & Live Readout */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ساز انتخابی: {getInstrumentLabel(instrument)} · مرجع A4 = {referenceHz} Hz
              </p>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                تشخیص زنده فرکانس و عقربه کوک
              </h3>
            </div>

            <button
              type="button"
              onClick={() => {
                if (isListening) stopTuner();
                else void startTuner();
              }}
              className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer transition-colors ${
                isListening
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{isListening ? 'توقف تیونر' : 'روشن‌کردن میکروفون و کوک'}</span>
            </button>
          </div>

          {micError && (
            <div className="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{micError}</span>
            </div>
          )}

          {/* SVG Precision Tuner Needle Gauge */}
          <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col items-center space-y-4">
            <div className="w-full max-w-[340px]" dir="ltr">
              <svg viewBox="0 0 320 175" className="w-full overflow-visible">
                {/* Background arc */}
                <path
                  d="M 30 150 A 130 130 0 0 1 290 150"
                  fill="none"
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={14}
                  strokeLinecap="round"
                />
                {/* Center green target zone */}
                <path
                  d="M 142 21.5 A 130 130 0 0 1 178 21.5"
                  fill="none"
                  className="stroke-emerald-500/80"
                  strokeWidth={14}
                  strokeLinecap="round"
                />
                {/* Tick marks */}
                {[-50, -25, 0, 25, 50].map((val) => {
                  const rad = (((val / 50) * 65 - 90) * Math.PI) / 180;
                  const x1 = 160 + Math.cos(rad) * 112;
                  const y1 = 150 + Math.sin(rad) * 112;
                  const x2 = 160 + Math.cos(rad) * 136;
                  const y2 = 150 + Math.sin(rad) * 136;
                  return (
                    <g key={val}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        className={
                          val === 0
                            ? 'stroke-emerald-600 dark:stroke-emerald-400'
                            : 'stroke-slate-400 dark:stroke-slate-600'
                        }
                        strokeWidth={val === 0 ? 3 : 2}
                      />
                      <text
                        x={160 + Math.cos(rad) * 96}
                        y={150 + Math.sin(rad) * 96 + 4}
                        textAnchor="middle"
                        fontSize={10}
                        className="fill-slate-500 dark:fill-slate-400 font-semibold"
                      >
                        {val > 0 ? `+${val}` : val}
                      </text>
                    </g>
                  );
                })}

                {/* Rotating Needle */}
                <g
                  transform={`rotate(${activeNote ? needleAngleDeg : 0} 160 150)`}
                  style={{ transition: 'transform 90ms ease-out' }}
                >
                  <line
                    x1={160}
                    y1={150}
                    x2={160}
                    y2={34}
                    className={
                      !activeNote
                        ? 'stroke-slate-400 dark:stroke-slate-600'
                        : tuningStatus.tone === 'ok'
                          ? 'stroke-emerald-600 dark:stroke-emerald-400'
                          : 'stroke-blue-600 dark:stroke-blue-400'
                    }
                    strokeWidth={3.5}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={160}
                    cy={150}
                    r={7}
                    className="fill-slate-800 dark:fill-slate-100"
                  />
                </g>
              </svg>
            </div>

            {/* Detected Note, Octave & Frequency Readout */}
            <div className="grid grid-cols-3 gap-4 w-full text-center border-t border-slate-200 dark:border-slate-800 pt-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">نت و اکتاو</p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 mt-1">
                  {activeNote ? `${activeNote.solfege} ${activeNote.octave}` : '—'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5" dir="ltr">
                  {activeNote ? activeNote.key : '---'}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">فرکانس اندازه‌گیری</p>
                <p className="text-2xl sm:text-3xl font-bold tabular-nums text-blue-600 dark:text-blue-400 mt-1" dir="ltr">
                  {frame?.frequencyHz ? frame.frequencyHz.toFixed(1) : '—'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">هرتز (Hz)</p>
              </div>

              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">انحراف کوک</p>
                <p
                  className={`text-2xl sm:text-3xl font-bold tabular-nums mt-1 ${
                    rawCents === null || rawCents === undefined
                      ? 'text-slate-400'
                      : Math.abs(rawCents) <= 5
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                  }`}
                  dir="ltr"
                >
                  {rawCents !== null && rawCents !== undefined
                    ? `${rawCents > 0 ? `+${rawCents}` : rawCents}¢`
                    : '—'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">سنت (Cents)</p>
              </div>
            </div>

            {/* Direction Banner */}
            <div
              className={`w-full text-center py-2.5 px-4 rounded-xl text-xs font-semibold ${
                tuningStatus.tone === 'ok'
                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                  : tuningStatus.tone === 'low' || tuningStatus.tone === 'high'
                    ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {tuningStatus.label}
            </div>
          </div>
        </div>

        {/* Instrument Selector, A4 Calibration & Reference String Tones */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="space-y-2">
            <label
              htmlFor="tuner-instrument-select"
              className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              انتخاب ساز
            </label>
            <select
              id="tuner-instrument-select"
              value={instrument}
              onChange={(e) => setInstrument(e.target.value as InstrumentType)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100"
            >
              {INSTRUMENT_GROUPS.map((grp) => (
                <optgroup key={grp.groupLabel} label={grp.groupLabel}>
                  {grp.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="tuner-a4-slider"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                فرکانس مرجع نت لا (A4)
              </label>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tabular-nums text-blue-600 dark:text-blue-400">
                  {referenceHz} Hz
                </span>
                {referenceHz !== 440 && (
                  <button
                    type="button"
                    onClick={() => setReferenceHz(440)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>۴۴۰</span>
                  </button>
                )}
              </div>
            </div>

            <input
              id="tuner-a4-slider"
              type="range"
              min={415}
              max={466}
              step={1}
              value={referenceHz}
              onChange={(e) => setReferenceHz(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>۴۱۵ هرتز (باروک)</span>
              <span>۴۴۰ هرتز (استاندارد)</span>
              <span>۴۶۶ هرتز</span>
            </div>
          </div>

          {tuningPresetNotes.length > 0 ? (
            <div className="space-y-2.5 pt-1">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                کوک استاندارد و صدای مرجع {getInstrumentLabel(instrument)} (برای شنیدن لمس کنید)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {tuningPresetNotes.map((str, i) => {
                  const midi = parseNoteKeyToMidi(str.key);
                  const spec = midiToNoteSpec(midi, referenceHz);
                  return (
                    <button
                      key={`${str.key}-${i}`}
                      type="button"
                      onClick={() => audioEngine.playNote(midi, 1.4, 0, 0.75)}
                      className="min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-blue-500 text-xs cursor-pointer"
                    >
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {str.label}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums text-blue-600 dark:text-blue-400">
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{Math.round(spec.frequencyHz)}Hz</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                پخش صدای مرجع نت لا (A4)
              </p>
              <button
                type="button"
                onClick={() => audioEngine.playNote(69, 1.6, 0, 0.75)}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>پخش نت لا مرجع ({referenceHz} Hz)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
