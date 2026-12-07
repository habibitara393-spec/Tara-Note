import React from 'react';
import { getClefForMidi, getStaffStepOffset, midiToNoteSpec } from '../music/theory';
import type { ClefType, NotationSystem } from '../types/music';

export interface StaffNoteDisplay {
  midi: number;
  state?: 'default' | 'target' | 'correct' | 'wrong' | 'detected';
  label?: string;
}

interface StaffCanvasProps {
  notes: StaffNoteDisplay[];
  clef: ClefType;
  mode?: 'melody' | 'chord';
  showLabels?: boolean;
  notationSystem?: NotationSystem;
  height?: number;
}

const STEP_PX = 7; // Half-space = 7px, line spacing = 14px

export const StaffCanvas: React.FC<StaffCanvasProps> = ({
  notes,
  clef,
  mode = 'melody',
  showLabels = false,
  notationSystem = 'both',
  height,
}) => {
  const isGrand = clef === 'grand';
  const viewBoxWidth = Math.max(460, mode === 'chord' ? 460 : 170 + notes.length * 64);
  const viewBoxHeight = isGrand ? 260 : 168;
  const trebleBottomY = isGrand ? 104 : 112;
  const bassBottomY = 206;

  const renderSingleStaffLines = (bottomY: number, staffClef: 'treble' | 'bass') => {
    const lines = [0, 2, 4, 6, 8];
    return (
      <g>
        {lines.map((step) => {
          const y = bottomY - step * STEP_PX;
          return (
            <line
              key={`${staffClef}-line-${step}`}
              x1={24}
              y1={y}
              x2={viewBoxWidth - 20}
              y2={y}
              className="stroke-slate-400 dark:stroke-slate-600"
              strokeWidth={1.25}
            />
          );
        })}

        {/* Clef Symbol */}
        {staffClef === 'treble' ? (
          <text
            x={34}
            y={bottomY - 12}
            fontSize={68}
            className="fill-slate-800 dark:fill-slate-200 select-none"
            style={{ fontFamily: 'serif' }}
          >
            𝄞
          </text>
        ) : (
          <text
            x={36}
            y={bottomY - 10}
            fontSize={52}
            className="fill-slate-800 dark:fill-slate-200 select-none"
            style={{ fontFamily: 'serif' }}
          >
            𝄢
          </text>
        )}
      </g>
    );
  };

  const noteFillClass = (state: StaffNoteDisplay['state']) => {
    switch (state) {
      case 'correct':
        return 'fill-emerald-600 dark:fill-emerald-400 stroke-emerald-700 dark:stroke-emerald-300';
      case 'wrong':
        return 'fill-rose-600 dark:fill-rose-400 stroke-rose-700 dark:stroke-rose-300';
      case 'detected':
        return 'fill-amber-600 dark:fill-amber-400 stroke-amber-700 dark:stroke-amber-300';
      case 'target':
        return 'fill-blue-600 dark:fill-blue-400 stroke-blue-700 dark:stroke-blue-300';
      default:
        return 'fill-slate-900 dark:fill-slate-100 stroke-slate-900 dark:stroke-slate-100';
    }
  };

  const renderNoteItem = (item: StaffNoteDisplay, index: number, allNotes: StaffNoteDisplay[]) => {
    const spec = midiToNoteSpec(item.midi);
    const targetClef = getClefForMidi(item.midi, clef);
    const bottomY = targetClef === 'treble' ? trebleBottomY : bassBottomY;
    const step = getStaffStepOffset(spec.diatonicStep, targetClef);
    const y = bottomY - step * STEP_PX;

    let baseX = mode === 'chord' ? 210 : 128 + index * 58;
    // Handle second-interval horizontal offset in chords so adjacent noteheads don't collide
    if (mode === 'chord' && index > 0) {
      const prevSpec = midiToNoteSpec(allNotes[index - 1].midi);
      if (Math.abs(spec.diatonicStep - prevSpec.diatonicStep) === 1) {
        baseX += 16;
      }
    }

    // Ledger lines below (step <= -2) and above (step >= 10)
    const ledgerSteps: number[] = [];
    if (step <= -2) {
      for (let s = -2; s >= step; s -= 2) ledgerSteps.push(s);
    }
    if (step >= 10) {
      for (let s = 10; s <= step; s += 2) ledgerSteps.push(s);
    }

    const stemDown = step >= 4;
    const stemX = stemDown ? baseX - 7.5 : baseX + 7.5;
    const stemY2 = stemDown ? y + 36 : y - 36;
    const colorCls = noteFillClass(item.state);

    const labelText =
      item.label ||
      (notationSystem === 'letter'
        ? `${spec.baseLetter}${spec.accidental === '#' ? '♯' : ''}${spec.octave}`
        : notationSystem === 'solfege'
          ? spec.solfege
          : `${spec.solfege} (${spec.baseLetter}${spec.accidental === '#' ? '♯' : ''})`);

    return (
      <g key={`${index}-${item.midi}`}>
        {ledgerSteps.map((ls) => {
          const ly = bottomY - ls * STEP_PX;
          return (
            <line
              key={`ledger-${index}-${ls}`}
              x1={baseX - 15}
              y1={ly}
              x2={baseX + 15}
              y2={ly}
              className="stroke-slate-500 dark:stroke-slate-400"
              strokeWidth={1.5}
            />
          );
        })}

        {spec.accidental === '#' && (
          <text
            x={baseX - 24}
            y={y + 6}
            fontSize={20}
            fontWeight={600}
            className="fill-slate-800 dark:fill-slate-200 select-none"
          >
            ♯
          </text>
        )}

        <ellipse
          cx={baseX}
          cy={y}
          rx={8.5}
          ry={6}
          transform={`rotate(-18 ${baseX} ${y})`}
          className={colorCls}
          strokeWidth={1.2}
        />

        {mode === 'melody' && (
          <line
            x1={stemX}
            y1={y}
            x2={stemX}
            y2={stemY2}
            className={colorCls}
            strokeWidth={1.8}
          />
        )}

        {showLabels && (
          <text
            x={baseX}
            y={bottomY + 34}
            textAnchor="middle"
            fontSize={11}
            fontWeight={600}
            className="fill-slate-700 dark:fill-slate-300 select-none"
          >
            {labelText}
          </text>
        )}
      </g>
    );
  };

  const sortedForChord =
    mode === 'chord' ? [...notes].sort((a, b) => a.midi - b.midi) : notes;

  return (
    <div dir="ltr" className="w-full overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
      <svg
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        style={{ height: height ? `${height}px` : isGrand ? '220px' : '152px' }}
        className="w-full min-w-[340px] mx-auto block"
        role="img"
        aria-label="خط حامل موسیقی"
      >
        {/* Left barline */}
        <line
          x1={24}
          y1={trebleBottomY - 8 * STEP_PX}
          x2={24}
          y2={isGrand ? bassBottomY : trebleBottomY}
          className="stroke-slate-700 dark:stroke-slate-300"
          strokeWidth={2}
        />
        {/* Right ending double barline */}
        <line
          x1={viewBoxWidth - 26}
          y1={trebleBottomY - 8 * STEP_PX}
          x2={viewBoxWidth - 26}
          y2={isGrand ? bassBottomY : trebleBottomY}
          className="stroke-slate-400 dark:stroke-slate-600"
          strokeWidth={1.2}
        />
        <line
          x1={viewBoxWidth - 20}
          y1={trebleBottomY - 8 * STEP_PX}
          x2={viewBoxWidth - 20}
          y2={isGrand ? bassBottomY : trebleBottomY}
          className="stroke-slate-700 dark:stroke-slate-300"
          strokeWidth={2.5}
        />

        {clef !== 'bass' && renderSingleStaffLines(trebleBottomY, 'treble')}
        {clef === 'bass' && renderSingleStaffLines(trebleBottomY, 'bass')}
        {isGrand && renderSingleStaffLines(bassBottomY, 'bass')}

        {sortedForChord.map((n, idx) => renderNoteItem(n, idx, sortedForChord))}
      </svg>
    </div>
  );
};
