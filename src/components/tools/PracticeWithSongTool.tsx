import React, { useEffect, useRef, useState } from 'react';
import {
  FileAudio,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  BUILTIN_PRACTICE_SONGS,
  getOrRenderBuiltinSongUrl,
} from '../../music/toolsAudio';
import type { MetronomeController } from '../../music/useMetronome';

interface PracticeWithSongToolProps {
  metronome: MetronomeController;
}

interface ActiveTrack {
  id: string;
  title: string;
  subtitle: string;
  source: 'builtin' | 'local';
  suggestedBpm?: number;
}

const SPEED_OPTIONS = [0.5, 0.75, 0.9, 1, 1.15, 1.25, 1.5];

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const mins = String(Math.floor(total / 60)).padStart(2, '0');
  const rem = String(total % 60).padStart(2, '0');
  return `${mins}:${rem}`;
}

export const PracticeWithSongTool: React.FC<PracticeWithSongToolProps> = ({ metronome }) => {
  const [selectedTrack, setSelectedTrack] = useState<ActiveTrack>({
    id: BUILTIN_PRACTICE_SONGS[0].id,
    title: BUILTIN_PRACTICE_SONGS[0].title,
    subtitle: `${BUILTIN_PRACTICE_SONGS[0].keyLabel} · ${BUILTIN_PRACTICE_SONGS[0].bpm} BPM`,
    source: 'builtin',
    suggestedBpm: BUILTIN_PRACTICE_SONGS[0].bpm,
  });

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loadingSong, setLoadingSong] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [playbackRate, setPlaybackRate] = useState(1);

  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopStart, setLoopStart] = useState<number | null>(null);
  const [loopEnd, setLoopEnd] = useState<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const localObjectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load built-in song audio URL when built-in track changes
  useEffect(() => {
    if (selectedTrack.source !== 'builtin') return;
    let cancelled = false;
    setLoadingSong(true);
    setErrorMsg('');
    setIsPlaying(false);
    setCurrentTime(0);
    setLoopStart(null);
    setLoopEnd(null);
    setLoopEnabled(false);

    getOrRenderBuiltinSongUrl(selectedTrack.id)
      .then((url) => {
        if (!cancelled) {
          setAudioUrl(url);
          setLoadingSong(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('تولید صوتی قطعه با خطا مواجه شد. لطفاً دوباره تلاش کنید.');
          setLoadingSong(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedTrack.id, selectedTrack.source]);

  useEffect(() => {
    return () => {
      if (localObjectUrlRef.current) {
        URL.revokeObjectURL(localObjectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = volume;
  }, [volume, audioUrl]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
    const withPitch = el as HTMLAudioElement & { preservesPitch?: boolean };
    if (typeof withPitch.preservesPitch === 'boolean') {
      withPitch.preservesPitch = true;
    }
  }, [playbackRate, audioUrl]);

  const handleUploadLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(file.name)) {
      setErrorMsg('فایل انتخاب‌شده فرمت صوتی معتبر ندارد (MP3، WAV، M4A یا OGG انتخاب کنید).');
      return;
    }
    if (localObjectUrlRef.current) {
      URL.revokeObjectURL(localObjectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    localObjectUrlRef.current = url;
    setErrorMsg('');
    setIsPlaying(false);
    setCurrentTime(0);
    setLoopStart(null);
    setLoopEnd(null);
    setLoopEnabled(false);
    setSelectedTrack({
      id: `local_${Date.now()}`,
      title: file.name,
      subtitle: 'فایل صوتی از دستگاه شما',
      source: 'local',
    });
    setAudioUrl(url);
  };

  const togglePlayPause = async () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    try {
      if (el.paused) {
        await el.play();
        setIsPlaying(true);
        setErrorMsg('');
      } else {
        el.pause();
        setIsPlaying(false);
      }
    } catch {
      setErrorMsg('پخش فایل صوتی در مرورگر ممکن نشد. فایل دیگری را امتحان کنید.');
      setIsPlaying(false);
    }
  };

  const handleStop = () => {
    const el = audioRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = loopEnabled && loopStart !== null ? loopStart : 0;
    setCurrentTime(el.currentTime);
    setIsPlaying(false);
  };

  const handleSeek = (val: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = val;
    setCurrentTime(val);
  };

  const handleTimeUpdate = () => {
    const el = audioRef.current;
    if (!el) return;
    const t = el.currentTime;
    if (loopEnabled && loopStart !== null && loopEnd !== null && loopEnd > loopStart + 0.3) {
      if (t >= loopEnd) {
        el.currentTime = loopStart;
        setCurrentTime(loopStart);
        return;
      }
    }
    setCurrentTime(t);
  };

  const handleSetLoopA = () => {
    const t = Math.round(currentTime * 10) / 10;
    setLoopStart(t);
    if (loopEnd !== null && loopEnd <= t + 0.5) {
      setLoopEnd(null);
      setLoopEnabled(false);
    }
  };

  const handleSetLoopB = () => {
    const startVal = loopStart ?? 0;
    const t = Math.round(currentTime * 10) / 10;
    if (t <= startVal + 0.4) {
      setErrorMsg('نقطه پایان (B) باید بعد از نقطه شروع (A) باشد.');
      return;
    }
    setErrorMsg('');
    if (loopStart === null) setLoopStart(0);
    setLoopEnd(t);
    setLoopEnabled(true);
  };

  const handleClearLoop = () => {
    setLoopEnabled(false);
    setLoopStart(null);
    setLoopEnd(null);
  };

  const safeDuration = Math.max(0.1, duration || 0);
  const loopStartPct = loopStart !== null ? Math.min(100, (loopStart / safeDuration) * 100) : 0;
  const loopEndPct = loopEnd !== null ? Math.min(100, (loopEnd / safeDuration) * 100) : 0;

  return (
    <div className="space-y-6">
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          onLoadedMetadata={() => {
            if (audioRef.current) {
              setDuration(audioRef.current.duration || 0);
              audioRef.current.playbackRate = playbackRate;
              audioRef.current.volume = volume;
            }
          }}
          onTimeUpdate={handleTimeUpdate}
          onEnded={() => setIsPlaying(false)}
          onError={() => {
            setErrorMsg('امکان بارگذاری یا پخش این فایل صوتی وجود ندارد.');
            setIsPlaying(false);
          }}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Track Picker: Built-in + Local Device Upload */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              انتخاب آهنگ تمرینی
            </h3>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>فایل از دستگاه</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleUploadLocalFile}
              className="hidden"
            />
          </div>

          <div className="space-y-2.5">
            {BUILTIN_PRACTICE_SONGS.map((song) => {
              const active = selectedTrack.source === 'builtin' && selectedTrack.id === song.id;
              return (
                <button
                  key={song.id}
                  type="button"
                  onClick={() =>
                    setSelectedTrack({
                      id: song.id,
                      title: song.title,
                      subtitle: `${song.keyLabel} · ${song.bpm} BPM`,
                      source: 'builtin',
                      suggestedBpm: song.bpm,
                    })
                  }
                  className={`w-full text-right p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                    active
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-500'
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {song.title}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                      {song.timeSignature}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {song.composerSubtitle}
                  </p>
                </button>
              );
            })}

            {selectedTrack.source === 'local' && (
              <div className="p-3.5 rounded-xl border border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 flex items-center gap-3">
                <FileAudio className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {selectedTrack.title}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    فایل انتخاب‌شده از حافظه دستگاه
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Player Deck, A-B Loop, Speed & Simultaneous Practice */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">قطعه آماده پخش</p>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 mt-0.5">
                {selectedTrack.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {selectedTrack.subtitle}
              </p>
            </div>

            {selectedTrack.suggestedBpm && (
              <button
                type="button"
                onClick={() => {
                  metronome.setBpm(selectedTrack.suggestedBpm!);
                  metronome.toggle();
                }}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  metronome.isPlaying
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {metronome.isPlaying
                  ? `مترونوم فعال (${metronome.bpm} BPM) — توقف`
                  : `اجرای هم‌زمان مترونوم (${selectedTrack.suggestedBpm} BPM)`}
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Timeline + Loop Range Highlight */}
          <div className="space-y-2">
            <div className="relative pt-1">
              {loopStart !== null && loopEnd !== null && duration > 0 && (
                <div
                  className="h-1.5 bg-blue-200 dark:bg-blue-900/70 rounded-full pointer-events-none mb-1 relative"
                  dir="ltr"
                >
                  <div
                    className="absolute top-0 bottom-0 bg-blue-600 rounded-full"
                    style={{
                      left: `${loopStartPct}%`,
                      width: `${Math.max(2, loopEndPct - loopStartPct)}%`,
                    }}
                  />
                </div>
              )}
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.1}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => handleSeek(Number(e.target.value))}
                disabled={loadingSong || !audioUrl}
                aria-label="موقعیت پخش آهنگ"
                dir="ltr"
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between text-xs tabular-nums text-slate-600 dark:text-slate-400">
              <span>{formatSeconds(currentTime)}</span>
              <span>{loadingSong ? 'در حال آماده‌سازی...' : formatSeconds(duration)}</span>
            </div>
          </div>

          {/* Transport Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={loadingSong || !audioUrl}
              onClick={() => void togglePlayPause()}
              className={`min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer transition-colors disabled:opacity-50 ${
                isPlaying
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? 'توقف موقت' : currentTime > 0 ? 'ادامه پخش' : 'پخش آهنگ'}</span>
            </button>

            <button
              type="button"
              disabled={!audioUrl}
              onClick={handleStop}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <Square className="w-4 h-4" />
              <span>توقف کامل</span>
            </button>

            <div className="flex items-center gap-2 flex-1 min-w-[160px] pr-2">
              <Volume2 className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="تنظیم بلندی صدای آهنگ"
                className="w-full accent-blue-600 cursor-pointer"
              />
              <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-400 w-9 text-left">
                {Math.round(volume * 100)}%
              </span>
            </div>
          </div>

          {/* A-B Segment Loop */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Repeat className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>تکرار یک بخش مشخص از آهنگ (حلقه A–B)</span>
              </span>
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {loopStart !== null ? `A: ${formatSeconds(loopStart)}` : 'A: —'} ·{' '}
                {loopEnd !== null ? `B: ${formatSeconds(loopEnd)}` : 'B: —'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSetLoopA}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                ثبت نقطه شروع (A)
              </button>
              <button
                type="button"
                onClick={handleSetLoopB}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                ثبت نقطه پایان (B)
              </button>
              <button
                type="button"
                disabled={loopStart === null || loopEnd === null}
                onClick={() => setLoopEnabled((v) => !v)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                  loopEnabled
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                {loopEnabled ? 'تکرار فعال است' : 'فعال‌سازی تکرار'}
              </button>
              <button
                type="button"
                onClick={handleClearLoop}
                className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>پاک‌کردن</span>
              </button>
            </div>
          </div>

          {/* Playback Speed */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                تنظیم سرعت پخش بدون تغییر گام
              </span>
              <span className="text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400" dir="ltr">
                {playbackRate.toFixed(2)}x
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2" dir="ltr">
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setPlaybackRate(sp)}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                    playbackRate === sp
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
