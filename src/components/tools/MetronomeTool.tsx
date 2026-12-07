import React from 'react';
import { Minus, Pause, Play, Plus, RotateCcw, Volume2 } from 'lucide-react';
import type { MetronomeController } from '../../music/useMetronome';
import type { TimeSigId } from '../../music/toolsAudio';

interface MetronomeToolProps {
  metronome: MetronomeController;
}

const TIME_SIGNATURES: Array<{ id: TimeSigId; label: string }> = [
  { id: '2/4', label: '۲/۴' },
  { id: '3/4', label: '۳/۴' },
  { id: '4/4', label: '۴/۴' },
  { id: '6/8', label: '۶/۸' },
];

function getTempoItalianLabel(bpm: number): string {
  if (bpm < 45) return 'گراو / لارگو (بسیار آهسته)';
  if (bpm < 66) return 'آداجیو (آرام و کشیده)';
  if (bpm < 88) return 'آندانته (ملایم و روان)';
  if (bpm < 112) return 'مدراتو (متوسط)';
  if (bpm < 140) return 'آلگرو (تند و پرانرژی)';
  if (bpm < 176) return 'ویواچه (سریع و زنده)';
  return 'پرستو / پرستی‌سیمو (بسیار سریع)';
}

export const MetronomeTool: React.FC<MetronomeToolProps> = ({ metronome }) => {
  const {
    isPlaying,
    bpm,
    timeSignature,
    beatsPerBar,
    currentBeat,
    volume,
    accentFirstBeat,
    subdivideEighth,
    setBpm,
    stepBpm,
    setTimeSignature,
    setVolume,
    setAccentFirstBeat,
    setSubdivideEighth,
    toggle,
    reset,
    tapTempo,
  } = metronome;

  const swingLeft = isPlaying && currentBeat >= 0 && currentBeat % 2 === 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Main Tempo & Beat Indicator Stage */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                سرعت فعلی ({getTempoItalianLabel(bpm)})
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-5xl sm:text-6xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {bpm}
                </span>
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  ضرب در دقیقه (BPM)
                </span>
              </div>
            </div>

            <div className="text-left">
              <p className="text-xs text-slate-500 dark:text-slate-400">میزان فعال</p>
              <p className="text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400 mt-1" dir="ltr">
                {timeSignature}
              </p>
            </div>
          </div>

          {/* Visual Beat Indicator Row */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>نمایش بصری ضرب‌های میزان</span>
              <span>
                {isPlaying && currentBeat >= 0
                  ? `ضرب ${currentBeat + 1} از ${beatsPerBar}`
                  : 'آماده شروع'}
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
              {Array.from({ length: beatsPerBar }).map((_, idx) => {
                const isActive = isPlaying && currentBeat === idx;
                const isFirst = idx === 0;
                return (
                  <div
                    key={idx}
                    className={`h-16 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all duration-100 ${
                      isActive
                        ? isFirst && accentFirstBeat
                          ? 'bg-blue-600 border-blue-600 text-white scale-[1.03]'
                          : 'bg-emerald-600 border-emerald-600 text-white scale-[1.03]'
                        : isFirst && accentFirstBeat
                          ? 'bg-blue-50/60 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span className="text-lg font-bold tabular-nums">{idx + 1}</span>
                    <span className="text-[11px]">
                      {isFirst && accentFirstBeat ? 'تأکید' : 'ضرب'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Pendulum / Pulse Track */}
            <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded-full relative overflow-hidden">
              <div
                className="absolute top-0 bottom-0 w-1/4 rounded-full bg-blue-600 dark:bg-blue-500 transition-transform duration-150"
                style={{
                  transform: !isPlaying
                    ? 'translateX(150%)'
                    : swingLeft
                      ? 'translateX(0%)'
                      : 'translateX(300%)',
                }}
              />
            </div>
          </div>

          {/* Primary Play / Stop / Reset / Tap Tempo Controls */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={toggle}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer ${
                isPlaying
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? 'توقف مترونوم' : 'شروع مترونوم'}</span>
            </button>

            <button
              type="button"
              onClick={tapTempo}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <span>تعیین سرعت با ضربه (Tap)</span>
            </button>

            <button
              type="button"
              onClick={reset}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>تنظیم مجدد</span>
            </button>
          </div>
        </div>

        {/* Fine Tempo Slider, Time Signature & Sound Options */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="metronome-bpm-slider"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                تنظیم دقیق سرعت (۲۰ تا ۳۰۰ BPM)
              </label>
              <span className="text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                {bpm} BPM
              </span>
            </div>

            <input
              id="metronome-bpm-slider"
              type="range"
              min={20}
              max={300}
              step={1}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />

            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => stepBpm(-5)}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                -۵
              </button>
              <button
                type="button"
                onClick={() => stepBpm(-1)}
                className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="کاهش یک ضرب در دقیقه"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepBpm(1)}
                className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="افزایش یک ضرب در دقیقه"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepBpm(5)}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                +۵
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              انتخاب میزان موسیقی
            </p>
            <div className="grid grid-cols-4 gap-2">
              {TIME_SIGNATURES.map((sig) => (
                <button
                  key={sig.id}
                  type="button"
                  onClick={() => setTimeSignature(sig.id)}
                  className={`min-h-[44px] rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                    timeSignature === sig.id
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {sig.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Volume2 className="w-4 h-4 text-slate-500" />
                <span>بلندی صدای مترونوم</span>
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
              aria-label="بلندی صدای مترونوم"
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                تأکید صوتی روی ضرب اول هر میزان
              </span>
              <input
                type="checkbox"
                checked={accentFirstBeat}
                onChange={(e) => setAccentFirstBeat(e.target.checked)}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                پخش ضرب‌های میانی (چنگ / Subdivision)
              </span>
              <input
                type="checkbox"
                checked={subdivideEighth}
                onChange={(e) => setSubdivideEighth(e.target.checked)}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            نکته کاربردی: اگر مترونوم را روشن بگذارید و وارد ابزارهای دشیفر، ضرب‌آموز یا تمرین با آهنگ شوید،
            همچنان در پس‌زمینه قابل کنترل و هم‌زمان خواهد بود.
          </p>
        </div>
      </div>
    </div>
  );
};
