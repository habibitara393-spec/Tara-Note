import { frequencyToPitchInfo, NoteSpec } from './theory';

export interface PitchDetectionFrame {
  frequencyHz: number | null;
  clarity: number;
  rms: number;
  midi: number | null;
  cents: number | null;
  note: NoteSpec | null;
}

/**
 * YIN fundamental frequency estimator on raw time-domain PCM frames.
 * Handles acoustic instruments (piano, guitar, violin, setar/tar, wind, voice)
 * across 65 Hz (C2) to 1400 Hz (F6).
 */
export function detectPitchYIN(
  buffer: Float32Array,
  sampleRate: number,
  referenceA4Hz = 440
): PitchDetectionFrame {
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / buffer.length);

  // Silence gate
  if (rms < 0.012) {
    return { frequencyHz: null, clarity: 0, rms, midi: null, cents: null, note: null };
  }

  const halfLen = Math.floor(buffer.length / 2);
  const minLag = Math.max(16, Math.floor(sampleRate / 1400));
  const maxLag = Math.min(halfLen - 2, Math.floor(sampleRate / 65));

  const diff = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0;
    for (let i = 0; i < halfLen; i++) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  // Cumulative mean normalized difference function (CMNDF)
  const cmndf = new Float32Array(maxLag + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  const threshold = 0.16;
  let bestTau = -1;
  for (let tau = minLag; tau < maxLag; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 < maxLag && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  // Fallback to global minimum if no dip below strict threshold
  if (bestTau === -1) {
    let minVal = 1;
    for (let tau = minLag; tau < maxLag; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        bestTau = tau;
      }
    }
    if (minVal > 0.35) {
      return { frequencyHz: null, clarity: 1 - minVal, rms, midi: null, cents: null, note: null };
    }
  }

  // Parabolic interpolation for sub-sample accuracy
  let refinedTau = bestTau;
  if (bestTau > 1 && bestTau < maxLag) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-6) {
      refinedTau = bestTau + (s2 - s0) / denom;
    }
  }

  const frequencyHz = sampleRate / refinedTau;
  if (!Number.isFinite(frequencyHz) || frequencyHz < 60 || frequencyHz > 1500) {
    return { frequencyHz: null, clarity: 0, rms, midi: null, cents: null, note: null };
  }

  const clarity = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));
  const pitchInfo = frequencyToPitchInfo(frequencyHz, referenceA4Hz);

  return {
    frequencyHz,
    clarity,
    rms,
    midi: pitchInfo.midi,
    cents: pitchInfo.cents,
    note: pitchInfo.note,
  };
}
