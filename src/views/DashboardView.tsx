import React, { useMemo } from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Flame,
  Mic,
  Music,
  Play,
  Timer,
} from 'lucide-react';
import type {
  AppSection,
  LessonProgressRecord,
  MistakeItemRecord,
  PracticeSessionRecord,
  PracticeSubMode,
  QuizAttemptRecord,
  UserProfile,
} from '../types/music';
import { CURRICULUM_LESSONS } from '../music/curriculum';
import { getInstrumentLabel } from '../music/instruments';
import { getTodayDateString } from '../services/localStore';
import { DEFAULT_AVATAR_URL } from '../utils/avatarImage';

interface DashboardViewProps {
  profile: UserProfile;
  lessons: LessonProgressRecord[];
  sessions: PracticeSessionRecord[];
  quizzes: QuizAttemptRecord[];
  mistakes: MistakeItemRecord[];
  passedExamStages: number[];
  onNavigate: (section: AppSection, practiceMode?: PracticeSubMode) => void;
}

const MODE_LABELS: Record<PracticeSessionRecord['mode'], string> = {
  sight_reading: 'آزمون نت‌خوانی',
  ear_training: 'تربیت شنوایی',
  instrument_tuner: 'کوک و تشخیص نت با ساز',
  rhythm: 'تمرین ریتم و مترونوم',
  mistake_drill: 'تمرین رفع اشتباهات',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  lessons,
  sessions,
  quizzes,
  mistakes,
  passedExamStages,
  onNavigate,
}) => {
  const stats = useMemo(() => {
    const todayStr = getTodayDateString();
    const todayStart = new Date(`${todayStr}T00:00:00`).getTime();

    const todaySeconds = sessions
      .filter((s) => (s.createdAtMs || 0) >= todayStart)
      .reduce((acc, s) => acc + (s.durationSeconds || 0), 0);

    const todayMinutes = Math.round(todaySeconds / 60);

    const avgAccuracy =
      sessions.length > 0
        ? Math.round(
            (sessions.reduce((acc, s) => acc + (s.accuracy || 0), 0) / sessions.length) * 10
          ) / 10
        : null;

    const completedLessons = lessons.filter((l) => l.status === 'completed').length;
    const activeMistakes = mistakes.filter((m) => m.status === 'active');

    return {
      todayMinutes,
      goalPct: Math.min(100, Math.round((todayMinutes / Math.max(1, profile.dailyGoalMinutes)) * 100)),
      avgAccuracy,
      completedLessons,
      totalLessons: CURRICULUM_LESSONS.length,
      activeMistakesCount: activeMistakes.length,
    };
  }, [lessons, mistakes, profile.dailyGoalMinutes, sessions]);

  const nextLesson = useMemo(() => {
    const completedIds = new Set(lessons.filter((l) => l.status === 'completed').map((l) => l.lessonId));
    return CURRICULUM_LESSONS.find((l) => !completedIds.has(l.id)) || CURRICULUM_LESSONS[0];
  }, [lessons]);

  const instrumentName = getInstrumentLabel(profile.instrument);

  return (
    <div className="space-y-8">
      {/* Top User Welcome & Profile Summary Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={profile.avatarDataUrl || DEFAULT_AVATAR_URL}
            alt={`تصویر پروفایل ${profile.displayName}`}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div className="min-w-0 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              خوش آمدید به آکادمی موسیقی TARA NOTE
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 truncate">
              سلام، {profile.displayName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-blue-600 dark:text-blue-400">
                ساز انتخاب‌شده: {instrumentName}
              </span>
              <span aria-hidden="true">·</span>
              <span>سطح {profile.skillLevel === 'beginner' ? 'مقدماتی' : profile.skillLevel === 'intermediate' ? 'متوسط' : 'پیشرفته'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">کوک مرجع {profile.referencePitchHz}Hz</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('practice', 'sight_reading')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>شروع آزمون نت‌خوانی</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <span>ویرایش مشخصات</span>
          </button>
        </div>
      </section>

      {/* Hero Split Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>مسیر آموزش ساختاریافته</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">آزمون مرحله‌ای: {passedExamStages.length}/6 مرحله</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 leading-snug">
              تسلط گام‌به‌گام بر آزمون نت‌خوانی، گوش موسیقایی و ریتم برای {instrumentName}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              آزمون نت‌خوانی (روی خطوط، بین خطوط و ترکیبی)، تشخیص زنده نت ساز با میکروفون،
              مترونوم میلی‌ثانیه‌ای، آزمون ۶ مرحله‌ای و گزارش دقیق پیشرفت آماده استفاده شماست.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('practice', 'sight_reading')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>آزمون نت‌خوانی (خطوط / فضاها / ترکیبی)</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('learn')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>ادامه درس: {nextLesson.title}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[240px]">
          <img
            src="/src/assets/images/hero_conservatory_studio_1795448707148.jpg"
            alt="پیانو، مترونوم کلاسیک و پارتیتور موسیقی در استودیوی آموزش"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent flex flex-col justify-end p-6">
            <p className="text-xs text-slate-300 mb-1">درس پیشنهادی امروز</p>
            <p className="text-base font-semibold text-white">{nextLesson.title}</p>
            <p className="text-xs text-slate-300 mt-1">
              {nextLesson.moduleTitle} · {nextLesson.durationMinutes} دقیقه
            </p>
          </div>
        </div>
      </section>

      {/* 4-Column Full-Width KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>تمرین امروز</span>
            <Timer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-50">
              {stats.todayMinutes}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              از {profile.dailyGoalMinutes} دقیقه هدف
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 dark:bg-blue-500 transition-all"
              style={{ width: `${stats.goalPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>میانگین دقت تمرین</span>
            <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-50">
              {stats.avgAccuracy !== null ? `${stats.avgAccuracy}%` : '—'}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              در {sessions.length} جلسه ثبت‌شده
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            دروس تکمیل‌شده: <span className="font-mono-nums font-semibold">{stats.completedLessons}/{stats.totalLessons}</span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>تداوم و امتیاز یادگیری</span>
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-50">
              {profile.streakDays} روز
            </span>
            <span className="text-xs font-mono-nums text-amber-700 dark:text-amber-400 font-semibold">
              {profile.xp} XP
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            تعداد کل آزمون‌ها: <span className="font-mono-nums font-semibold">{quizzes.length}</span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>صف اصلاح اشتباهات</span>
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-50">
              {stats.activeMistakesCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              مورد نیازمند تمرین هدفمند
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('practice', 'mistake_drill')}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            شروع رفع اشتباهات ←
          </button>
        </div>
      </section>

      {/* Practice & Learning Studio Shortcuts */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            بخش‌های تخصصی اکوسیستم TARA NOTE
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            تمامی ابزارها متصل به موتور صوتی و تحلیل عملکرد
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('practice', 'sight_reading')}
            className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                آزمون نت‌خوانی (Sight Reading)
              </span>
              <Music className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              تشخیص نام نت‌های روی خطوط، بین خطوط و ترکیبی با سؤالات تصادفی چهارگزینه‌ای و کارنامه دقیق.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('practice', 'instrument_tuner')}
            className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                تشخیص نت ساز با میکروفون و تیونر
              </span>
              <Mic className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              تحلیل بلادرنگ فرکانس با الگوریتم YIN، نمایش انحراف سنت و تمرین اجرای نت با ساز واقعی خودتان.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('practice', 'ear_training')}
            className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                تربیت شنوایی (فواصل و آکوردها)
              </span>
              <Activity className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              تشخیص شنیداری فواصل دوازده‌گانه و کیفیت آکوردهای ماژور، مینور، کاسته و هفتم.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('practice', 'rhythm')}
            className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                مترونوم و سنجش دقت ریتم
              </span>
              <Timer className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              مترونوم دقیق ۴۰ تا ۲۰۰ BPM در میزان‌های ۴/۴، ۳/۴، ۲/۴ و ۶/۸ همراه با سنجش خطای ضرب بر حسب میلی‌ثانیه.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('quiz')}
            className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                آزمون سطح و ارزیابی جامع
              </span>
              <ClipboardCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              آزمون‌های موضوعی و جامع با کارنامه تشریحی و انتقال خودکار نقاط ضعف به بخش اصلاح اشتباهات.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('learn')}
            className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                آموزش تئوری و دایره پنجم‌ها
              </span>
              <Compass className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              یادگیری گام‌به‌گام نت‌خوانی، کاوشگر گام‌ها، سازنده آکورد و دایره پنجم‌ها همراه با پخش صدا.
            </p>
          </button>
        </div>
      </section>

      {/* Recent Activity & Progress Table */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              آخرین جلسات تمرین ثبت‌شده
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              مشاهده گزارش کامل ←
            </button>
          </div>

          {sessions.length === 0 ? (
            <div className="py-10 text-center space-y-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                هنوز جلسه تمرینی ثبت نشده است
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                پس از پایان هر آزمون نت‌خوانی، ریتم یا شنوایی و ذخیره آن، آمار واقعی شما اینجا نمایش داده می‌شود.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('practice', 'sight_reading')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
              >
                ثبت اولین تمرین
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 text-right font-medium">بخش تمرین</th>
                    <th className="py-2.5 text-center font-medium">دقت</th>
                    <th className="py-2.5 text-center font-medium">تعداد</th>
                    <th className="py-2.5 text-left font-medium">امتیاز</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {sessions.slice(0, 6).map((s, i) => (
                    <tr key={s.id || i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 text-slate-800 dark:text-slate-200 font-medium">
                        {MODE_LABELS[s.mode]}
                      </td>
                      <td className="py-3 text-center font-mono-nums font-semibold text-emerald-700 dark:text-emerald-400">
                        {s.accuracy}%
                      </td>
                      <td className="py-3 text-center font-mono-nums text-slate-600 dark:text-slate-400">
                        {s.correctAttempts}/{s.totalAttempts}
                      </td>
                      <td className="py-3 text-left font-mono-nums text-amber-700 dark:text-amber-400 font-semibold">
                        +{s.xpEarned} XP
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              وضعیت مسیر آموزشی
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('learn')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              تمام دروس ←
            </button>
          </div>
          <div className="space-y-3">
            {CURRICULUM_LESSONS.slice(0, 5).map((lesson) => {
              const prog = lessons.find((l) => l.lessonId === lesson.id);
              const done = prog?.status === 'completed';
              return (
                <div
                  key={lesson.id}
                  className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                      {lesson.order}. {lesson.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lesson.moduleTitle} · {lesson.durationMinutes} دقیقه
                    </p>
                  </div>
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>تکمیل</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('learn')}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                    >
                      مطالعه
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
