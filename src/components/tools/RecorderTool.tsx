import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Save,
  Square,
  Trash2,
} from 'lucide-react';
import { getInstrumentLabel } from '../../music/instruments';
import {
  deleteRecordingEntry,
  listRecordingEntries,
  saveRecordingEntry,
  type StoredRecording,
} from '../../services/recordingsDb';
import type { InstrumentType } from '../../types/music';
import { downloadBlobFile } from '../../utils/fileDownload';

interface RecorderToolProps {
  defaultInstrument: InstrumentType;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem}`;
}

function getSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export const RecorderTool: React.FC<RecorderToolProps> = ({ defaultInstrument }) => {
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused' | 'preview'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  const [draftBlob, setDraftBlob] = useState<Blob | null>(null);
  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  const [draftMime, setDraftMime] = useState('audio/webm');
  const [draftTitle, setDraftTitle] = useState('');

  const [recordings, setRecordings] = useState<Array<StoredRecording & { objectUrl: string }>>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const playerRef = useRef<HTMLAudioElement | null>(null);

  const refreshRecordings = useCallback(async () => {
    const rows = await listRecordingEntries();
    setRecordings((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.objectUrl));
      return rows.map((row) => ({
        ...row,
        objectUrl: URL.createObjectURL(row.blob),
      }));
    });
  }, []);

  useEffect(() => {
    void refreshRecordings();
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (audioCtxRef.current) void audioCtxRef.current.close();
      setRecordings((prev) => {
        prev.forEach((p) => URL.revokeObjectURL(p.objectUrl));
        return [];
      });
    };
  }, [refreshRecordings]);

  useEffect(() => {
    return () => {
      if (draftUrl) URL.revokeObjectURL(draftUrl);
    };
  }, [draftUrl]);

  const cleanupCapture = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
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
  }, []);

  const drawWaveform = useCallback((analyser: AnalyserNode) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    const data = new Uint8Array(analyser.frequencyBinCount);

    const render = () => {
      analyser.getByteTimeDomainData(data);
      const { width, height } = canvas;
      ctx2d.clearRect(0, 0, width, height);
      ctx2d.fillStyle = document.documentElement.classList.contains('dark')
        ? '#0f172a'
        : '#f8fafc';
      ctx2d.fillRect(0, 0, width, height);

      ctx2d.lineWidth = 2;
      ctx2d.strokeStyle = '#2563eb';
      ctx2d.beginPath();
      const sliceWidth = width / data.length;
      let x = 0;
      for (let i = 0; i < data.length; i++) {
        const v = data[i] / 128.0;
        const y = (v * height) / 2;
        if (i === 0) ctx2d.moveTo(x, y);
        else ctx2d.lineTo(x, y);
        x += sliceWidth;
      }
      ctx2d.lineTo(width, height / 2);
      ctx2d.stroke();
      rafRef.current = requestAnimationFrame(render);
    };
    render();
  }, []);

  const startRecording = async () => {
    setErrorMsg('');
    setSaveMessage('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('دسترسی به میکروفون در این مرورگر پشتیبانی نمی‌شود.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg('قابلیت ضبط صدا (MediaRecorder) در این مرورگر فعال نیست.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = audioCtx;
      recorderRef.current = recorder;
      chunksRef.current = [];
      setElapsedSec(0);
      setDraftBlob(null);
      if (draftUrl) {
        URL.revokeObjectURL(draftUrl);
        setDraftUrl(null);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const url = URL.createObjectURL(blob);
        setDraftMime(finalMime);
        setDraftBlob(blob);
        setDraftUrl(url);
        setDraftTitle(`تمرین ${getInstrumentLabel(defaultInstrument)} - ${new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}`);
        setStatus('preview');
        cleanupCapture();
      };

      recorder.onerror = () => {
        setErrorMsg('هنگام ضبط صدا خطایی رخ داد. لطفاً دوباره امتحان کنید.');
        cleanupCapture();
        setStatus('idle');
      };

      recorder.start(250);
      setStatus('recording');
      drawWaveform(analyser);
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch {
      setErrorMsg(
        'اجازه دسترسی به میکروفون صادر نشد یا میکروفونی پیدا نشد. لطفاً مجوز میکروفون مرورگر را بررسی کنید.'
      );
      cleanupCapture();
      setStatus('idle');
    }
  };

  const pauseOrResumeRecording = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording' && typeof rec.pause === 'function') {
      rec.pause();
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setStatus('paused');
    } else if (rec.state === 'paused' && typeof rec.resume === 'function') {
      rec.resume();
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
      setStatus('recording');
    }
  };

  const finishRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      cleanupCapture();
      setStatus('idle');
    }
  };

  const resetDraft = () => {
    if (draftUrl) URL.revokeObjectURL(draftUrl);
    setDraftBlob(null);
    setDraftUrl(null);
    setElapsedSec(0);
    setSaveMessage('');
    setStatus('idle');
  };

  const handleSaveRecording = async () => {
    if (!draftBlob) return;
    try {
      const record: StoredRecording = {
        id: `rec_${Date.now()}`,
        title: draftTitle.trim() || 'تمرین ضبط‌شده',
        instrumentLabel: getInstrumentLabel(defaultInstrument),
        durationSeconds: Math.max(1, elapsedSec),
        mimeType: draftMime,
        createdAtMs: Date.now(),
        blob: draftBlob,
      };
      await saveRecordingEntry(record);
      await refreshRecordings();
      resetDraft();
      setSaveMessage('فایل صوتی با موفقیت در فهرست ضبط‌های دستگاه ذخیره شد.');
    } catch {
      setErrorMsg('ذخیره فایل صوتی با خطا مواجه شد.');
    }
  };

  const handleDeleteRecording = async (id: string) => {
    if (playingId === id && playerRef.current) {
      playerRef.current.pause();
      setPlayingId(null);
    }
    await deleteRecordingEntry(id);
    await refreshRecordings();
  };

  const handlePlaySaved = (rec: StoredRecording & { objectUrl: string }) => {
    const audio = playerRef.current;
    if (!audio) return;
    if (playingId === rec.id && !audio.paused) {
      audio.pause();
      setPlayingId(null);
      return;
    }
    audio.src = rec.objectUrl;
    audio
      .play()
      .then(() => setPlayingId(rec.id))
      .catch(() => setErrorMsg('پخش فایل ذخیره‌شده با خطا مواجه شد.'));
  };

  return (
    <div className="space-y-6">
      <audio ref={playerRef} onEnded={() => setPlayingId(null)} className="hidden" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recorder Studio */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                استودیوی ضبط نوازندگی و آواز
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                صدای واقعی خود را ضبط کنید، بشنوید و برای ارزیابی پیشرفت ذخیره کنید.
              </p>
            </div>
            <span className="text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
              {formatDuration(elapsedSec)}
            </span>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {saveMessage && (
            <div className="p-3.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {saveMessage}
            </div>
          )}

          {/* Live Waveform Canvas */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950">
            <canvas
              ref={canvasRef}
              width={520}
              height={110}
              className="w-full h-[110px] block"
            />
          </div>

          {/* Controls */}
          {status === 'idle' && (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>شروع ضبط صدا</span>
            </button>
          )}

          {(status === 'recording' || status === 'paused') && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={pauseOrResumeRecording}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                {status === 'recording' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{status === 'recording' ? 'مکث ضبط' : 'ادامه ضبط'}</span>
              </button>
              <button
                type="button"
                onClick={finishRecording}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 cursor-pointer"
              >
                <Square className="w-4 h-4" />
                <span>پایان ضبط</span>
              </button>
            </div>
          )}

          {status === 'preview' && draftUrl && (
            <div className="space-y-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                پیش‌شنیدن و ذخیره فایل ضبط‌شده ({formatDuration(elapsedSec)})
              </p>

              <audio controls src={draftUrl} className="w-full" />

              <div className="space-y-1.5">
                <label
                  htmlFor="recording-title-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  عنوان فایل ضبط‌شده
                </label>
                <input
                  id="recording-title-input"
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleSaveRecording()}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>ذخیره در فهرست</span>
                </button>
                <button
                  type="button"
                  onClick={resetDraft}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>ضبط مجدد</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Saved Recordings Manager */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              آرشیو صداهای ضبط‌شده
            </h3>
            <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
              {recordings.length} فایل
            </span>
          </div>

          {recordings.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                هنوز صدایی ذخیره نکرده‌اید
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                پس از ضبط و ذخیره اجراهای خود، می‌توانید هر زمان آن‌ها را بشنوید، دانلود یا مدیریت کنید.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
              {recordings.map((rec) => {
                const isNowPlaying = playingId === rec.id;
                return (
                  <div
                    key={rec.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => handlePlaySaved(rec)}
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-white cursor-pointer transition-colors ${
                          isNowPlaying
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : 'bg-blue-600 hover:bg-blue-700'
                        }`}
                        aria-label={isNowPlaying ? 'توقف پخش' : 'پخش ضبط'}
                      >
                        {isNowPlaying ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {rec.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {rec.instrumentLabel} · {formatDuration(rec.durationSeconds)} ·{' '}
                          {new Date(rec.createdAtMs).toLocaleDateString('fa-IR')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const ext = rec.mimeType.includes('mp4')
                            ? 'm4a'
                            : rec.mimeType.includes('ogg')
                              ? 'ogg'
                              : 'webm';
                          downloadBlobFile(rec.blob, `${rec.title}.${ext}`);
                        }}
                        className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        aria-label="دانلود فایل ضبط‌شده"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRecording(rec.id)}
                        className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        aria-label="حذف ضبط"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
