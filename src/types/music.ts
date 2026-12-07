export type InstrumentType =
  | 'piano'
  | 'guitar'
  | 'violin'
  | 'viola'
  | 'cello'
  | 'double_bass'
  | 'harp'
  | 'flute'
  | 'clarinet'
  | 'saxophone'
  | 'trumpet'
  | 'accordion'
  | 'drums'
  | 'vocal'
  | 'tar'
  | 'setar'
  | 'santoor'
  | 'kamancheh'
  | 'ney'
  | 'oud'
  | 'tonbak'
  | 'daf'
  | 'qanun'
  | 'dotar'
  | 'tanbur'
  | 'gheychak'
  | 'wind'
  | 'general';

export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';
export type ClefType = 'treble' | 'bass' | 'grand';
export type NotationSystem = 'solfege' | 'letter' | 'both';
export type ThemeMode = 'light' | 'dark';
export type SightReadingCategory = 'lines' | 'spaces' | 'combined';

export interface UserProfile {
  uid: string;
  displayName: string;
  avatarDataUrl?: string;
  instrument: InstrumentType;
  skillLevel: SkillLevel;
  preferredClef: ClefType;
  notationSystem: NotationSystem;
  dailyGoalMinutes: number;
  referencePitchHz: number;
  theme: ThemeMode;
  xp: number;
  streakDays: number;
  lastPracticeDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LessonProgressRecord {
  uid: string;
  lessonId: string;
  moduleId: string;
  status: 'in_progress' | 'completed';
  masteryScore: number;
  completedSteps: number;
  totalSteps: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PracticeMode =
  | 'sight_reading'
  | 'ear_training'
  | 'instrument_tuner'
  | 'rhythm'
  | 'mistake_drill';

export interface SightReadingBreakdown {
  linesCorrect: number;
  linesTotal: number;
  spacesCorrect: number;
  spacesTotal: number;
}

export interface PracticeSessionRecord {
  id?: string;
  uid: string;
  mode: PracticeMode;
  sightCategory?: SightReadingCategory;
  breakdown?: SightReadingBreakdown;
  clef: 'treble' | 'bass' | 'grand' | 'rhythm' | 'pitch';
  durationSeconds: number;
  totalAttempts: number;
  correctAttempts: number;
  accuracy: number;
  avgResponseMs: number;
  avgTimingOffsetMs: number;
  xpEarned: number;
  weakNotes: string[];
  createdAt?: unknown;
  createdAtMs?: number;
}

export type QuizCategory =
  | 'notes'
  | 'intervals'
  | 'chords'
  | 'rhythm'
  | 'theory'
  | 'comprehensive';

export interface QuizAttemptRecord {
  id?: string;
  uid: string;
  category: QuizCategory;
  level: SkillLevel;
  stageNumber?: number;
  stageTitle?: string;
  passThreshold?: number;
  passed?: boolean;
  earnedPoints?: number;
  maxPoints?: number;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  durationSeconds: number;
  missedTopics: string[];
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface MistakeItemRecord {
  id?: string;
  uid: string;
  itemType: 'note' | 'interval' | 'chord' | 'rhythm' | 'theory';
  targetKey: string;
  label: string;
  clef: 'treble' | 'bass' | 'grand' | 'rhythm' | 'theory';
  errorCount: number;
  resolvedCount: number;
  status: 'active' | 'resolved';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppSection =
  | 'dashboard'
  | 'learn'
  | 'practice'
  | 'tools'
  | 'quiz'
  | 'reports'
  | 'profile';

export type PracticeSubMode =
  | 'sight_reading'
  | 'ear_training'
  | 'instrument_tuner'
  | 'rhythm'
  | 'mistake_drill';

export type ToolId =
  | 'metronome'
  | 'accompaniment'
  | 'practice_song'
  | 'tuner'
  | 'recorder'
  | 'rhythm_trainer'
  | 'sight_reading'
  | 'solfege';

export interface SavedRecordingMeta {
  id: string;
  title: string;
  instrumentLabel: string;
  durationSeconds: number;
  mimeType: string;
  createdAtMs: number;
}

