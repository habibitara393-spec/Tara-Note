import React, { useCallback, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardView } from './views/DashboardView';
import { LearnView } from './views/LearnView';
import { PracticeView } from './views/PracticeView';
import { ToolsView } from './views/ToolsView';
import { QuizView } from './views/QuizView';
import { ReportsView } from './views/ReportsView';
import { ProfileView } from './views/ProfileView';
import { OnboardingView } from './views/OnboardingView';
import { DEFAULT_AVATAR_URL } from './utils/avatarImage';
import { downloadBlobFile } from './utils/fileDownload';
import {
  clearWorkspaceState,
  createInitialWorkspaceState,
  getTodayDateString,
  getYesterdayDateString,
  loadWorkspaceState,
  saveWorkspaceState,
  type TaraWorkspaceState,
  validateAndParseWorkspaceBackup,
} from './services/localStore';
import { audioEngine } from './music/audioEngine';
import { CurriculumLesson } from './music/curriculum';
import type {
  AppSection,
  LessonProgressRecord,
  MistakeItemRecord,
  PracticeSessionRecord,
  PracticeSubMode,
  QuizAttemptRecord,
  ThemeMode,
  UserProfile,
} from './types/music';

const NAV_LINKS: Array<{ id: AppSection; label: string }> = [
  { id: 'dashboard', label: 'داشبورد' },
  { id: 'learn', label: 'آموزش و تئوری' },
  { id: 'practice', label: 'تمرین عملی' },
  { id: 'tools', label: 'ابزار' },
  { id: 'quiz', label: 'آزمون' },
  { id: 'reports', label: 'گزارش پیشرفت' },
];

function computeNextStreak(prevProfile: UserProfile): { streakDays: number; lastPracticeDate: string } {
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();
  if (prevProfile.lastPracticeDate === today) {
    return {
      streakDays: Math.max(1, prevProfile.streakDays),
      lastPracticeDate: today,
    };
  }
  if (prevProfile.lastPracticeDate === yesterday) {
    return {
      streakDays: prevProfile.streakDays + 1,
      lastPracticeDate: today,
    };
  }
  return {
    streakDays: 1,
    lastPracticeDate: today,
  };
}

export default function App() {
  const [section, setSection] = useState<AppSection>('dashboard');
  const [practiceMode, setPracticeMode] = useState<PracticeSubMode>('sight_reading');

  const [workspace, setWorkspace] = useState<TaraWorkspaceState>(() => loadWorkspaceState());
  const { profile, lessons, sessions, quizzes, mistakes, passedExamStages, seenQuestionSignatures } =
    workspace;

  const applyTheme = useCallback((mode: ThemeMode) => {
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    applyTheme(profile.theme);
    audioEngine.setReferencePitch(profile.referencePitchHz);
  }, [applyTheme, profile.referencePitchHz, profile.theme]);

  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  const handleNavigate = useCallback((nextSection: AppSection, nextPractice?: PracticeSubMode) => {
    setSection(nextSection);
    if (nextPractice) setPracticeMode(nextPractice);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const win = window as Window & { __taraHandleBack?: () => boolean };
    win.__taraHandleBack = () => {
      if (!workspace.onboardingCompleted) return false;
      const ev = new CustomEvent('tara:android-back', { cancelable: true });
      window.dispatchEvent(ev);
      if (ev.defaultPrevented) {
        return true;
      }
      if (section !== 'dashboard') {
        handleNavigate('dashboard');
        return true;
      }
      return false;
    };
    return () => {
      delete win.__taraHandleBack;
    };
  }, [handleNavigate, section, workspace.onboardingCompleted]);

  const handleCompleteLesson = async (
    lesson: CurriculumLesson,
    completedSteps: number,
    masteryScore: number,
    markCompleted: boolean
  ) => {
    setWorkspace((prev) => {
      const existing = prev.lessons.find((l) => l.lessonId === lesson.id);
      const nextLessons: LessonProgressRecord[] = [
        ...prev.lessons.filter((l) => l.lessonId !== lesson.id),
        {
          uid: 'local_learner',
          lessonId: lesson.id,
          moduleId: lesson.moduleId,
          status: markCompleted || existing?.status === 'completed' ? 'completed' : 'in_progress',
          masteryScore: Math.max(existing?.masteryScore || 0, masteryScore),
          completedSteps: Math.max(existing?.completedSteps || 0, completedSteps),
          totalSteps: lesson.checks.length,
        },
      ];
      const xpBonus = markCompleted && existing?.status !== 'completed' ? 40 : 0;
      return {
        ...prev,
        lessons: nextLessons,
        profile: xpBonus > 0 ? { ...prev.profile, xp: prev.profile.xp + xpBonus } : prev.profile,
      };
    });
  };

  const handleSavePracticeSession = async (
    session: Omit<PracticeSessionRecord, 'id' | 'uid' | 'createdAt' | 'createdAtMs'>
  ) => {
    const localRecord: PracticeSessionRecord = {
      ...session,
      id: `local_${Date.now()}`,
      uid: 'local_learner',
      createdAtMs: Date.now(),
    };
    setWorkspace((prev) => {
      const streak = computeNextStreak(prev.profile);
      return {
        ...prev,
        sessions: [localRecord, ...prev.sessions],
        profile: {
          ...prev.profile,
          xp: prev.profile.xp + session.xpEarned,
          streakDays: streak.streakDays,
          lastPracticeDate: streak.lastPracticeDate,
        },
      };
    });
  };

  const handleRecordMistake = async (item: {
    itemType: MistakeItemRecord['itemType'];
    targetKey: string;
    label: string;
    clef: MistakeItemRecord['clef'];
  }) => {
    const id = `${item.itemType}_${item.clef}_${item.targetKey}`;
    setWorkspace((prev) => {
      const existing = prev.mistakes.find((m) => m.id === id);
      const nextMistakes: MistakeItemRecord[] = existing
        ? prev.mistakes.map((m) =>
            m.id === id
              ? { ...m, label: item.label, errorCount: m.errorCount + 1, status: 'active' }
              : m
          )
        : [
            ...prev.mistakes,
            {
              id,
              uid: 'local_learner',
              ...item,
              errorCount: 1,
              resolvedCount: 0,
              status: 'active',
            },
          ];
      return { ...prev, mistakes: nextMistakes };
    });
  };

  const handleResolveMistake = async (mistakeId: string, markResolved: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      mistakes: prev.mistakes.map((m) =>
        m.id === mistakeId
          ? {
              ...m,
              resolvedCount: m.resolvedCount + 1,
              status: markResolved || m.resolvedCount + 1 >= 3 ? 'resolved' : 'active',
            }
          : m
      ),
    }));
  };

  const handleRemoveMistake = async (mistakeId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      mistakes: prev.mistakes.filter((m) => m.id !== mistakeId),
    }));
  };

  const handleSaveQuizAttempt = async (
    attempt: Omit<QuizAttemptRecord, 'id' | 'uid' | 'createdAt' | 'createdAtMs'>,
    usedSignatures: string[] = []
  ) => {
    setWorkspace((prev) => {
      const streak = computeNextStreak(prev.profile);
      const nextPassedStages =
        attempt.passed && attempt.stageNumber
          ? Array.from(new Set([...prev.passedExamStages, attempt.stageNumber])).sort(
              (a, b) => a - b
            )
          : prev.passedExamStages;
      const nextSeenSignatures =
        usedSignatures.length > 0
          ? Array.from(new Set([...prev.seenQuestionSignatures, ...usedSignatures])).slice(-300)
          : prev.seenQuestionSignatures;
      const earnedXp = attempt.earnedPoints ?? attempt.correctCount * 15;

      return {
        ...prev,
        passedExamStages: nextPassedStages,
        seenQuestionSignatures: nextSeenSignatures,
        quizzes: [
          { ...attempt, id: `quiz_${Date.now()}`, uid: 'local_learner', createdAtMs: Date.now() },
          ...prev.quizzes,
        ],
        profile: {
          ...prev.profile,
          xp: prev.profile.xp + earnedXp,
          streakDays: streak.streakDays,
          lastPracticeDate: streak.lastPracticeDate,
        },
      };
    });
  };

  const handleSaveSettings = (
    patch: Pick<
      UserProfile,
      | 'displayName'
      | 'avatarDataUrl'
      | 'instrument'
      | 'skillLevel'
      | 'preferredClef'
      | 'notationSystem'
      | 'dailyGoalMinutes'
      | 'referencePitchHz'
      | 'theme'
    >
  ) => {
    applyTheme(patch.theme);
    setWorkspace((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...patch,
        dailyGoalMinutes: Math.max(5, Math.min(240, Math.round(patch.dailyGoalMinutes))),
        referencePitchHz: Math.max(415, Math.min(466, Math.round(patch.referencePitchHz))),
      },
    }));
  };

  const handleToggleTheme = (nextTheme: ThemeMode) => {
    applyTheme(nextTheme);
    setWorkspace((prev) => ({
      ...prev,
      profile: { ...prev.profile, theme: nextTheme },
    }));
  };

  const handleExportBackupJson = () => {
    const payload = JSON.stringify(workspace, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    downloadBlobFile(blob, `tara-note-backup-${getTodayDateString()}.json`);
  };

  const handleImportBackupJson = (rawJson: string): { ok: boolean; message: string } => {
    const parsed = validateAndParseWorkspaceBackup(rawJson);
    if (!parsed) {
      return {
        ok: false,
        message: 'ساختار فایل پشتیبان معتبر نیست. لطفاً فایل JSON خروجی‌گرفته‌شده از TARA NOTE را انتخاب کنید.',
      };
    }
    setWorkspace(parsed);
    applyTheme(parsed.profile.theme);
    return {
      ok: true,
      message: 'اطلاعات تمرینی، دروس و تنظیمات از فایل پشتیبان با موفقیت بازیابی شدند.',
    };
  };

  const handleResetWorkspace = () => {
    clearWorkspaceState();
    const fresh = createInitialWorkspaceState();
    setWorkspace(fresh);
    applyTheme(fresh.profile.theme);
  };

  const handleCompleteOnboarding = (
    patch: Pick<
      UserProfile,
      | 'displayName'
      | 'avatarDataUrl'
      | 'instrument'
      | 'skillLevel'
      | 'preferredClef'
      | 'notationSystem'
      | 'dailyGoalMinutes'
      | 'referencePitchHz'
      | 'theme'
    >
  ) => {
    applyTheme(patch.theme);
    audioEngine.setReferencePitch(patch.referencePitchHz);
    setWorkspace((prev) => ({
      ...prev,
      onboardingCompleted: true,
      profile: {
        ...prev.profile,
        ...patch,
      },
    }));
    setSection('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!workspace.onboardingCompleted) {
    return (
      <ErrorBoundary>
        <OnboardingView
          initialProfile={profile}
          onComplete={handleCompleteOnboarding}
          onToggleTheme={handleToggleTheme}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        {/* Top Bar Strictly Following 3-Zone Contract */}
        <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              dir="ltr"
            >
              TARA NOTE
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
              {NAV_LINKS.map((link) => {
                const active = section === link.id;
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => handleNavigate(link.id)}
                    className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 cursor-pointer ${
                      active
                        ? 'text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400 font-semibold'
                        : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {link.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => handleNavigate('profile')}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <img
                  src={profile.avatarDataUrl || DEFAULT_AVATAR_URL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded object-cover"
                />
                <span className="max-w-[140px] truncate">{profile.displayName}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Secondary Compact Workspace Bar */}
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
              {NAV_LINKS.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNavigate(link.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                    section === link.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>کلید: {profile.preferredClef === 'treble' ? 'سل' : profile.preferredClef === 'bass' ? 'فا' : 'دوتایی'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">A4 = {profile.referencePitchHz}Hz</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">{profile.xp} XP</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNavigate('profile')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'profile'
                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                پروفایل و تنظیمات
              </button>
              <button
                type="button"
                onClick={() => handleToggleTheme(profile.theme === 'dark' ? 'light' : 'dark')}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="تغییر تم روز و شب"
              >
                {profile.theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-8">
          {section === 'dashboard' && (
            <DashboardView
              profile={profile}
              lessons={lessons}
              sessions={sessions}
              quizzes={quizzes}
              mistakes={mistakes}
              passedExamStages={passedExamStages}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'learn' && (
            <LearnView
              notationSystem={profile.notationSystem}
              lessonProgress={lessons}
              onCompleteLesson={handleCompleteLesson}
            />
          )}

          {section === 'practice' && (
            <PracticeView
              activeMode={practiceMode}
              onModeChange={setPracticeMode}
              preferredClef={profile.preferredClef}
              notationSystem={profile.notationSystem}
              skillLevel={profile.skillLevel}
              referencePitchHz={profile.referencePitchHz}
              mistakes={mistakes}
              onSaveSession={handleSavePracticeSession}
              onRecordMistake={handleRecordMistake}
              onResolveMistakeDrill={handleResolveMistake}
            />
          )}

          {section === 'tools' && (
            <ToolsView
              profile={profile}
              onSaveSession={handleSavePracticeSession}
            />
          )}

          {section === 'quiz' && (
            <QuizView
              notationSystem={profile.notationSystem}
              defaultLevel={profile.skillLevel}
              passedExamStages={passedExamStages}
              seenQuestionSignatures={seenQuestionSignatures}
              recentQuizzes={quizzes}
              onSaveQuizAttempt={handleSaveQuizAttempt}
              onRecordMistake={handleRecordMistake}
            />
          )}

          {section === 'reports' && (
            <ReportsView
              profile={profile}
              lessons={lessons}
              sessions={sessions}
              quizzes={quizzes}
              mistakes={mistakes}
              passedExamStages={passedExamStages}
              onNavigate={handleNavigate}
              onRemoveMistake={handleRemoveMistake}
            />
          )}

          {section === 'profile' && (
            <ProfileView
              profile={profile}
              onSaveSettings={handleSaveSettings}
              onToggleTheme={handleToggleTheme}
              onExportBackupJson={handleExportBackupJson}
              onImportBackupJson={handleImportBackupJson}
              onResetWorkspace={handleResetWorkspace}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>TARA NOTE — پلتفرم آموزش و تمرین موسیقی</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => handleNavigate('learn')}
                className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
              >
                دروس تئوری
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('practice', 'instrument_tuner')}
                className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
              >
                تیونر و میکروفون
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('reports')}
                className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
              >
                گزارش پیشرفت
              </button>
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
