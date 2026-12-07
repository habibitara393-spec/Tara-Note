import React, { useEffect, useMemo, useState } from 'react';
import { audioEngine } from '../music/audioEngine';
import { midiToNoteSpec } from '../music/theory';
import type { NotationSystem } from '../types/music';

interface PianoKeyboardProps {
  startMidi?: number;
  endMidi?: number;
  onNotePlay?: (midi: number) => void;
  highlightedMidis?: Record<number, 'target' | 'correct' | 'wrong' | 'detected'>;
  showLabels?: boolean;
  notationSystem?: NotationSystem;
  enableKeyboardShortcuts?: boolean;
}

const KEYBOARD_MAP: Record<string, number> = {
  a: 60, // C4
  w: 61,
  s: 62, // D4
  e: 63,
  d: 64, // E4
  f: 65, // F4
  t: 66,
  g: 67, // G4
  y: 68,
  h: 69, // A4
  u: 70,
  j: 71, // B4
  k: 72, // C5
  o: 73,
  l: 74, // D5
  p: 75,
  ';': 76, // E5
};

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  startMidi = 48, // C3
  endMidi = 79,   // G5
  onNotePlay,
  highlightedMidis = {},
  showLabels = true,
  notationSystem = 'both',
  enableKeyboardShortcuts = true,
}) => {
  const [activeMidi, setActiveMidi] = useState<number | null>(null);

  const keys = useMemo(() => {
    const whites: Array<{ midi: number; index: number }> = [];
    const blacks: Array<{ midi: number; leftWhiteIndex: number }> = [];
    let whiteCounter = 0;

    for (let m = startMidi; m <= endMidi; m++) {
      const pc = ((m % 12) + 12) % 12;
      const isBlack = [1, 3, 6, 8, 10].includes(pc);
      if (!isBlack) {
        whites.push({ midi: m, index: whiteCounter });
        whiteCounter++;
      } else {
        blacks.push({ midi: m, leftWhiteIndex: whiteCounter - 1 });
      }
    }
    return { whites, blacks, whiteCount: whiteCounter };
  }, [startMidi, endMidi]);

  const triggerKey = (midi: number) => {
    setActiveMidi(midi);
    audioEngine.playNote(midi, 0.75, 0, 0.72);
    onNotePlay?.(midi);
    window.setTimeout(() => {
      setActiveMidi((prev) => (prev === midi ? null : prev));
    }, 180);
  };

  useEffect(() => {
    if (!enableKeyboardShortcuts) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mapped = KEYBOARD_MAP[e.key.toLowerCase()];
      if (mapped && mapped >= startMidi && mapped <= endMidi) {
        triggerKey(mapped);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const getKeyHighlightClass = (midi: number, isBlack: boolean) => {
    const state = highlightedMidis[midi];
    if (state === 'correct') {
      return isBlack
        ? 'bg-emerald-600 border-emerald-500 text-white'
        : 'bg-emerald-100 dark:bg-emerald-900/60 border-emerald-500 text-emerald-900 dark:text-emerald-100';
    }
    if (state === 'wrong') {
      return isBlack
        ? 'bg-rose-600 border-rose-500 text-white'
        : 'bg-rose-100 dark:bg-rose-900/60 border-rose-500 text-rose-900 dark:text-rose-100';
    }
    if (state === 'target') {
      return isBlack
        ? 'bg-blue-600 border-blue-500 text-white'
        : 'bg-blue-100 dark:bg-blue-900/60 border-blue-500 text-blue-900 dark:text-blue-100';
    }
    if (state === 'detected') {
      return isBlack
        ? 'bg-amber-600 border-amber-500 text-white'
        : 'bg-amber-100 dark:bg-amber-900/60 border-amber-500 text-amber-900 dark:text-amber-100';
    }
    if (activeMidi === midi) {
      return isBlack
        ? 'bg-slate-600 border-slate-500 text-white'
        : 'bg-slate-200 dark:bg-slate-700 border-slate-400 text-slate-900 dark:text-white';
    }
    return isBlack
      ? 'bg-slate-900 dark:bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80';
  };

  return (
    <div dir="ltr" className="w-full overflow-x-auto select-none">
      <div
        className="relative mx-auto h-40 min-w-[600px] border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-900"
      >
        <div className="flex h-full w-full">
          {keys.whites.map((k) => {
            const spec = midiToNoteSpec(k.midi);
            const label =
              notationSystem === 'letter'
                ? `${spec.baseLetter}${spec.octave}`
                : notationSystem === 'solfege'
                  ? spec.solfege
                  : `${spec.baseLetter}${spec.octave}`;
            return (
              <button
                key={k.midi}
                type="button"
                onMouseDown={() => triggerKey(k.midi)}
                className={`relative flex-1 h-full border-r last:border-r-0 flex flex-col justify-end items-center pb-2.5 transition-colors cursor-pointer ${getKeyHighlightClass(
                  k.midi,
                  false
                )}`}
                aria-label={`Piano key ${spec.key}`}
              >
                {showLabels && (
                  <span className="text-[11px] font-semibold font-mono-nums leading-none">
                    {label}
                  </span>
                )}
                {showLabels && notationSystem === 'both' && (
                  <span className="text-[10px] opacity-75 mt-1 leading-none">
                    {spec.solfege}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Black keys overlay */}
        {keys.blacks.map((k) => {
          const leftPct = ((k.leftWhiteIndex + 0.68) / keys.whiteCount) * 100;
          const widthPct = (0.64 / keys.whiteCount) * 100;
          const spec = midiToNoteSpec(k.midi);
          return (
            <button
              key={k.midi}
              type="button"
              onMouseDown={(e) => {
                e.stopPropagation();
                triggerKey(k.midi);
              }}
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              className={`absolute top-0 h-[58%] z-10 rounded-b-md border flex flex-col justify-end items-center pb-2 transition-colors cursor-pointer ${getKeyHighlightClass(
                k.midi,
                true
              )}`}
              aria-label={`Piano key ${spec.key}`}
            >
              {showLabels && (
                <span className="text-[9px] font-mono-nums leading-none">
                  {spec.baseLetter}♯
                </span>
              )}
            </button>
          );
        })}
      </div>
      {enableKeyboardShortcuts && (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 text-center" dir="rtl">
          میان‌بر صفحه‌کلید کامپیوتر برای اکتاو میانی (C4 تا E5): حروف انگلیسی <span className="font-mono-nums">A S D F G H J K L</span>
        </p>
      )}
    </div>
  );
};
