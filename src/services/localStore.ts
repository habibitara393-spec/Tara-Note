import { ALL_INSTRUMENT_IDS } from '../music/instruments';
import type {
  ClefType,
  InstrumentType,
  LessonProgressRecord,
  MistakeItemRecord,
  NotationSystem,
  PracticeSessionRecord,
  QuizAttemptRecord,
  SkillLevel,
  ThemeMode,
  UserProfile,
} from '../types/music';

const STORAGE_KEY = 'tara_note_workspace_v1';

export interface TaraWorkspaceState {
  onboardingCompleted: boolean;
  passedExamStages: number[];
  seenQuestionSignatures: string[];
  profile: UserProfile;
  lessons: LessonProgressRecord[];
  sessions: PracticeSessionRecord[];
  quizzes: QuizAttemptRecord[];
  mistakes: MistakeItemRecord[];
}

export const DEFAULT_LOCAL_PROFILE: UserProfile = {
  uid: 'local_learner',
  displayName: 'هنرجوی موسیقی',
  avatarDataUrl: undefined,
  instrument: 'piano',
  skillLevel: 'beginner',
  preferredClef: 'treble',
  notationSystem: 'both',
  dailyGoalMinutes: 20,
  referencePitchHz: 440,
  theme: 'light',
  xp: 0,
  streakDays: 0,
  lastPracticeDate: '',
};

const VALID_INSTRUMENTS: ReadonlySet<InstrumentType> = new Set(ALL_INSTRUMENT_IDS);
const VALID_LEVELS: ReadonlySet<SkillLevel> = new Set(['beginner', 'intermediate', 'advanced']);
const VALID_CLEFS: ReadonlySet<ClefType> = new Set(['treble', 'bass', 'grand']);
const VALID_NOTATIONS: ReadonlySet<NotationSystem> = new Set(['solfege', 'letter', 'both']);
const VALID_THEMES: ReadonlySet<ThemeMode> = new Set(['light', 'dark']);

function sanitizeAvatarDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  if (raw.length > 300_000) return undefined;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)) {
    return raw;
  }
  return undefined;
}

function sanitizeProfile(raw: unknown): UserProfile {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_LOCAL_PROFILE };
  const p = raw as Partial<UserProfile>;
  return {
    uid: 'local_learner',
    displayName:
      typeof p.displayName === 'string' && p.displayName.trim().length > 0
        ? p.displayName.trim().slice(0, 80)
        : DEFAULT_LOCAL_PROFILE.displayName,
    avatarDataUrl: sanitizeAvatarDataUrl(p.avatarDataUrl),
    instrument:
      typeof p.instrument === 'string' && VALID_INSTRUMENTS.has(p.instrument as InstrumentType)
        ? (p.instrument as InstrumentType)
        : DEFAULT_LOCAL_PROFILE.instrument,
    skillLevel:
      typeof p.skillLevel === 'string' && VALID_LEVELS.has(p.skillLevel as SkillLevel)
        ? (p.skillLevel as SkillLevel)
        : DEFAULT_LOCAL_PROFILE.skillLevel,
    preferredClef:
      typeof p.preferredClef === 'string' && VALID_CLEFS.has(p.preferredClef as ClefType)
        ? (p.preferredClef as ClefType)
        : DEFAULT_LOCAL_PROFILE.preferredClef,
    notationSystem:
      typeof p.notationSystem === 'string' && VALID_NOTATIONS.has(p.notationSystem as NotationSystem)
        ? (p.notationSystem as NotationSystem)
        : DEFAULT_LOCAL_PROFILE.notationSystem,
    dailyGoalMinutes:
      typeof p.dailyGoalMinutes === 'number' && Number.isFinite(p.dailyGoalMinutes)
        ? Math.max(5, Math.min(240, Math.round(p.dailyGoalMinutes)))
        : DEFAULT_LOCAL_PROFILE.dailyGoalMinutes,
    referencePitchHz:
      typeof p.referencePitchHz === 'number' && Number.isFinite(p.referencePitchHz)
        ? Math.max(415, Math.min(466, Math.round(p.referencePitchHz)))
        : DEFAULT_LOCAL_PROFILE.referencePitchHz,
    theme:
      typeof p.theme === 'string' && VALID_THEMES.has(p.theme as ThemeMode)
        ? (p.theme as ThemeMode)
        : DEFAULT_LOCAL_PROFILE.theme,
    xp: typeof p.xp === 'number' && Number.isFinite(p.xp) && p.xp >= 0 ? Math.min(10_000_000, Math.round(p.xp)) : 0,
    streakDays:
      typeof p.streakDays === 'number' && Number.isFinite(p.streakDays) && p.streakDays >= 0
        ? Math.min(36_500, Math.round(p.streakDays))
        : 0,
    lastPracticeDate:
      typeof p.lastPracticeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.lastPracticeDate)
        ? p.lastPracticeDate
        : '',
  };
}

function sanitizePassedStages(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const valid = raw.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 6);
  return Array.from(new Set(valid)).sort((a, b) => a - b);
}

function sanitizeSignatures(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 120)
    .slice(-300);
}

function sanitizeWorkspaceObject(parsed: unknown): TaraWorkspaceState | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Partial<TaraWorkspaceState>;
  if (!obj.profile || typeof obj.profile !== 'object') return null;

  const lessons = Array.isArray(obj.lessons)
    ? obj.lessons
        .filter(
          (l): l is LessonProgressRecord =>
            Boolean(l) &&
            typeof l === 'object' &&
            typeof l.lessonId === 'string' &&
            typeof l.moduleId === 'string' &&
            (l.status === 'in_progress' || l.status === 'completed')
        )
        .map((l) => ({ ...l, uid: 'local_learner' }))
    : [];

  const sessions = Array.isArray(obj.sessions)
    ? obj.sessions
        .filter(
          (s): s is PracticeSessionRecord =>
            Boolean(s) &&
            typeof s === 'object' &&
            typeof s.mode === 'string' &&
            typeof s.accuracy === 'number'
        )
        .map((s) => ({ ...s, uid: 'local_learner' }))
    : [];

  const quizzes = Array.isArray(obj.quizzes)
    ? obj.quizzes
        .filter(
          (q): q is QuizAttemptRecord =>
            Boolean(q) &&
            typeof q === 'object' &&
            typeof q.category === 'string' &&
            typeof q.scorePercent === 'number'
        )
        .map((q) => ({ ...q, uid: 'local_learner' }))
    : [];

  const mistakes = Array.isArray(obj.mistakes)
    ? obj.mistakes
        .filter(
          (m): m is MistakeItemRecord =>
            Boolean(m) &&
            typeof m === 'object' &&
            typeof m.targetKey === 'string' &&
            typeof m.label === 'string'
        )
        .map((m) => ({ ...m, uid: 'local_learner' }))
    : [];

  return {
    onboardingCompleted: obj.onboardingCompleted !== false,
    passedExamStages: sanitizePassedStages(obj.passedExamStages),
    seenQuestionSignatures: sanitizeSignatures(obj.seenQuestionSignatures),
    profile: sanitizeProfile(obj.profile),
    lessons,
    sessions,
    quizzes,
    mistakes,
  };
}

export function createInitialWorkspaceState(): TaraWorkspaceState {
  return {
    onboardingCompleted: false,
    passedExamStages: [],
    seenQuestionSignatures: [],
    profile: { ...DEFAULT_LOCAL_PROFILE },
    lessons: [],
    sessions: [],
    quizzes: [],
    mistakes: [],
  };
}

export function loadWorkspaceState(): TaraWorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialWorkspaceState();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createInitialWorkspaceState();
    const obj = parsed as Partial<TaraWorkspaceState>;
    return {
      onboardingCompleted: obj.onboardingCompleted === true,
      passedExamStages: sanitizePassedStages(obj.passedExamStages),
      seenQuestionSignatures: sanitizeSignatures(obj.seenQuestionSignatures),
      profile: sanitizeProfile(obj.profile),
      lessons: Array.isArray(obj.lessons) ? obj.lessons : [],
      sessions: Array.isArray(obj.sessions) ? obj.sessions : [],
      quizzes: Array.isArray(obj.quizzes) ? obj.quizzes : [],
      mistakes: Array.isArray(obj.mistakes) ? obj.mistakes : [],
    };
  } catch {
    return createInitialWorkspaceState();
  }
}

export function validateAndParseWorkspaceBackup(rawJson: string): TaraWorkspaceState | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    return sanitizeWorkspaceObject(parsed);
  } catch {
    return null;
  }
}

export function saveWorkspaceState(state: TaraWorkspaceState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearWorkspaceState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors gracefully
  }
}

export function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getYesterdayDateString(): string {
  const d = new Date(Date.now() - 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
