import { useCallback, useEffect, useRef, useState } from 'react';
import { TIME_SIGNATURE_BEATS, TimeSigId, toolsAudio } from './toolsAudio';

export interface MetronomeController {
  isPlaying: boolean;
  bpm: number;
  timeSignature: TimeSigId;
  beatsPerBar: number;
  currentBeat: number; // 0-indexed when running, -1 when stopped
  volume: number;
  accentFirstBeat: boolean;
  subdivideEighth: boolean;
  setBpm: (next: number) => void;
  stepBpm: (delta: number) => void;
  setTimeSignature: (sig: TimeSigId) => void;
  setVolume: (vol: number) => void;
  setAccentFirstBeat: (val: boolean) => void;
  setSubdivideEighth: (val: boolean) => void;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  reset: () => void;
  tapTempo: () => void;
}

export function useMetronomeController(initialBpm = 90): MetronomeController {
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpmState] = useState(initialBpm);
  const [timeSignature, setTimeSignatureState] = useState<TimeSigId>('4/4');
  const [currentBeat, setCurrentBeat] = useState(-1);
  const [volume, setVolumeState] = useState(0.8);
  const [accentFirstBeat, setAccentFirstBeat] = useState(true);
  const [subdivideEighth, setSubdivideEighth] = useState(false);

  const beatsPerBar = TIME_SIGNATURE_BEATS[timeSignature];

  const bpmRef = useRef(bpm);
  const beatsPerBarRef = useRef(beatsPerBar);
  const volumeRef = useRef(volume);
  const accentRef = useRef(accentFirstBeat);
  const subdivideRef = useRef(subdivideEighth);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    beatsPerBarRef.current = beatsPerBar;
  }, [beatsPerBar]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    accentRef.current = accentFirstBeat;
  }, [accentFirstBeat]);

  useEffect(() => {
    subdivideRef.current = subdivideEighth;
  }, [subdivideEighth]);

  const schedulerTimerRef = useRef<number | null>(null);
  const uiTimersRef = useRef<number[]>([]);
  const nextNoteTimeRef = useRef(0);
  const nextSubStepRef = useRef(0); // counts eighth-note steps (0, 1, 2, ...)
  const tapTimesRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    if (schedulerTimerRef.current !== null) {
      window.clearInterval(schedulerTimerRef.current);
      schedulerTimerRef.current = null;
    }
    for (const id of uiTimersRef.current) {
      window.clearTimeout(id);
    }
    uiTimersRef.current = [];
  }, []);

  const stop = useCallback(() => {
    clearTimers();
    setIsPlaying(false);
    setCurrentBeat(-1);
    nextSubStepRef.current = 0;
  }, [clearTimers]);

  const start = useCallback(() => {
    clearTimers();
    const ctx = toolsAudio.getContext();
    nextNoteTimeRef.current = ctx.currentTime + 0.04;
    nextSubStepRef.current = 0;
    setIsPlaying(true);

    const lookaheadMs = 25;
    const scheduleAheadSec = 0.1;

    schedulerTimerRef.current = window.setInterval(() => {
      const audioCtx = toolsAudio.getContext();
      while (nextNoteTimeRef.current < audioCtx.currentTime + scheduleAheadSec) {
        const subStep = nextSubStepRef.current;
        const isMainBeat = subStep % 2 === 0;
        const totalBeats = beatsPerBarRef.current;
        const beatIdx = Math.floor(subStep / 2) % totalBeats;
        const scheduledTime = nextNoteTimeRef.current;

        if (isMainBeat) {
          const isAccent = accentRef.current && beatIdx === 0;
          toolsAudio.playMetronomeClick(isAccent, volumeRef.current, scheduledTime, audioCtx, false);

          const delayMs = Math.max(0, (scheduledTime - audioCtx.currentTime) * 1000);
          const tid = window.setTimeout(() => {
            setCurrentBeat(beatIdx);
          }, delayMs);
          uiTimersRef.current.push(tid);
        } else if (subdivideRef.current) {
          toolsAudio.playMetronomeClick(false, volumeRef.current, scheduledTime, audioCtx, true);
        }

        const secPerEighth = 60 / bpmRef.current / 2;
        nextNoteTimeRef.current += secPerEighth;
        nextSubStepRef.current = (subStep + 1) % (totalBeats * 2);
      }
    }, lookaheadMs);
  }, [clearTimers]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const setBpm = useCallback((next: number) => {
    const clamped = Math.max(20, Math.min(300, Math.round(next)));
    setBpmState(clamped);
  }, []);

  const stepBpm = useCallback((delta: number) => {
    setBpmState((prev) => Math.max(20, Math.min(300, prev + delta)));
  }, []);

  const setTimeSignature = useCallback((sig: TimeSigId) => {
    setTimeSignatureState(sig);
    nextSubStepRef.current = 0;
  }, []);

  const setVolume = useCallback((vol: number) => {
    setVolumeState(Math.max(0, Math.min(1, vol)));
  }, []);

  const toggle = useCallback(() => {
    if (isPlaying) stop();
    else start();
  }, [isPlaying, start, stop]);

  const reset = useCallback(() => {
    stop();
    setBpmState(90);
    setTimeSignatureState('4/4');
    setAccentFirstBeat(true);
    setSubdivideEighth(false);
    setVolumeState(0.8);
  }, [stop]);

  const tapTempo = useCallback(() => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2500);
    recent.push(now);
    tapTimesRef.current = recent;
    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) {
        sum += recent[i] - recent[i - 1];
      }
      const avgMs = sum / (recent.length - 1);
      if (avgMs > 180 && avgMs < 3100) {
        const computed = Math.round(60000 / avgMs);
        setBpm(computed);
      }
    }
  }, [setBpm]);

  return {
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
    start,
    stop,
    toggle,
    reset,
    tapTempo,
  };
}
