import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  CheckCircle2,
  Download,
  Layers,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { CURRICULUM_LESSONS, EXAM_STAGES } from '../music/curriculum';
import { getInstrumentLabel } from '../music/instruments';
import { downloadBlobFile } from '../utils/fileDownload';
import type {
  AppSection,
  LessonProgressRecord,
  MistakeItemRecord,
  PracticeSessionRecord,
  PracticeSubMode,
  QuizAttemptRecord,
  SkillLevel,
  UserProfile,
} from '../types/music';

interface ReportsViewProps {
  profile: UserProfile;
  lessons: LessonProgressRecord[];
  sessions: PracticeSessionRecord[];
  quizzes: QuizAttemptRecord[];
  mistakes: MistakeItemRecord[];
  passedExamStages: number[];
  onNavigate: (section: AppSection, practiceMode?: PracticeSubMode) => void;
  onRemoveMistake: (mistakeId: string) => Promise<void>;
}

const MODE_NAMES: Record<PracticeSessionRecord['mode'], string> = {
  sight_reading: 'آزمون نت‌خوانی',
  ear_training: 'تربیت شنوایی',
  instrument_tuner: 'کوک و ساز واقعی',
  rhythm: 'ریتم و مترونوم',
  mistake_drill: 'رفع اشتباهات',
};

const LEVEL_NAMES: Record<SkillLevel, string> = {
  beginner: 'مقدماتی',
  intermediate: 'متوسط',
  advanced: 'پیشرفته',
};

type ChartFilter =
  | 'all_timeline'
  | 'sight_all'
  | 'sight_lines'
  | 'sight_spaces'
  | 'sight_combined'
  | 'ear_training'
  | 'rhythm_tuner'
  | 'quizzes_only';

export const ReportsView: React.FC<ReportsViewProps> = ({
  profile,
  lessons,
  sessions,
  quizzes,
  mistakes,
  passedExamStages,
  onNavigate,
  onRemoveMistake,
}) => {
  const [chartFilter, setChartFilter] = useState<ChartFilter>('all_timeline');

  const summary = useMemo(() => {
    const practiceCorrect = sessions.reduce((sum, s) => sum + (s.correctAttempts || 0), 0);
    const practiceTotal = sessions.reduce((sum, s) => sum + (s.totalAttempts || 0), 0);
    const quizCorrect = quizzes.reduce((sum, q) => sum + (q.correctCount || 0), 0);
    const quizTotal = quizzes.reduce((sum, q) => sum + (q.totalQuestions || 0), 0);

    const totalCorrect = practiceCorrect + quizCorrect;
    const totalAttempts = practiceTotal + quizTotal;
    const totalWrong = Math.max(0, totalAttempts - totalCorrect);
    const overallAccuracy =
      totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 1000) / 10 : 0;

    const completedLessons = lessons.filter((l) => l.status === 'completed').length;
    const lessonRatio = completedLessons / Math.max(1, CURRICULUM_LESSONS.length);
    const stageRatio = passedExamStages.length / Math.max(1, EXAM_STAGES.length);
    const practiceRatio = Math.min(1, sessions.length / 12);
    const overallProgressPct = Math.round(
      (lessonRatio * 0.35 + stageRatio * 0.4 + practiceRatio * 0.25) * 100
    );

    const totalMinutes = Math.round(
      sessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60
    );
    const totalExamPoints = quizzes.reduce((sum, q) => sum + (q.earnedPoints || 0), 0);

    return {
      totalSessions: sessions.length,
      totalMinutes,
      totalCorrect,
      totalWrong,
      totalAttempts,
      overallAccuracy,
      overallProgressPct,
      completedLessons,
      totalExamPoints,
    };
  }, [lessons, passedExamStages.length, quizzes, sessions]);

  // Separate metrics for Lines vs Spaces vs Combined Sight Reading
  const sightAnalytics = useMemo(() => {
    let linesCorrect = 0;
    let linesTotal = 0;
    let spacesCorrect = 0;
    let spacesTotal = 0;
    let combinedSessionsCount = 0;
    let combinedCorrect = 0;
    let combinedTotal = 0;
    const combinedAccList: number[] = [];

    const chronological = [...sessions].sort(
      (a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0)
    );

    for (const s of chronological) {
      if (s.mode !== 'sight_reading') continue;

      if (s.breakdown) {
        linesCorrect += s.breakdown.linesCorrect || 0;
        linesTotal += s.breakdown.linesTotal || 0;
        spacesCorrect += s.breakdown.spacesCorrect || 0;
        spacesTotal += s.breakdown.spacesTotal || 0;
      } else if (s.sightCategory === 'lines') {
        linesCorrect += s.correctAttempts || 0;
        linesTotal += s.totalAttempts || 0;
      } else if (s.sightCategory === 'spaces') {
        spacesCorrect += s.correctAttempts || 0;
        spacesTotal += s.totalAttempts || 0;
      }

      if (s.sightCategory === 'combined') {
        combinedSessionsCount += 1;
        combinedCorrect += s.correctAttempts || 0;
        combinedTotal += s.totalAttempts || 0;
        combinedAccList.push(s.accuracy);
      }
    }

    const linesAccuracy =
      linesTotal > 0 ? Math.round((linesCorrect / linesTotal) * 1000) / 10 : null;
    const spacesAccuracy =
      spacesTotal > 0 ? Math.round((spacesCorrect / spacesTotal) * 1000) / 10 : null;
    const combinedAccuracy =
      combinedTotal > 0 ? Math.round((combinedCorrect / combinedTotal) * 1000) / 10 : null;

    let combinedImprovementDelta: number | null = null;
    if (combinedAccList.length >= 2) {
      combinedImprovementDelta =
        Math.round((combinedAccList[combinedAccList.length - 1] - combinedAccList[0]) * 10) / 10;
    }

    return {
      linesCorrect,
      linesTotal,
      linesAccuracy,
      spacesCorrect,
      spacesTotal,
      spacesAccuracy,
      combinedSessionsCount,
      combinedCorrect,
      combinedTotal,
      combinedAccuracy,
      combinedImprovementDelta,
    };
  }, [sessions]);

  // Progress over time chart points (chronological left-to-right)
  const timelinePoints = useMemo(() => {
    interface TimelineEntry {
      ts: number;
      value: number;
      title: string;
      dateLabel: string;
      kind: 'practice' | 'quiz';
    }

    const items: TimelineEntry[] = [];

    if (chartFilter !== 'quizzes_only') {
      for (const s of sessions) {
        if (chartFilter === 'sight_all' && s.mode !== 'sight_reading') continue;
        if (
          chartFilter === 'sight_lines' &&
          !(s.mode === 'sight_reading' && (s.sightCategory === 'lines' || (s.breakdown?.linesTotal || 0) > 0))
        ) {
          continue;
        }
        if (
          chartFilter === 'sight_spaces' &&
          !(s.mode === 'sight_reading' && (s.sightCategory === 'spaces' || (s.breakdown?.spacesTotal || 0) > 0))
        ) {
          continue;
        }
        if (
          chartFilter === 'sight_combined' &&
          !(s.mode === 'sight_reading' && s.sightCategory === 'combined')
        ) {
          continue;
        }
        if (chartFilter === 'ear_training' && s.mode !== 'ear_training') continue;
        if (
          chartFilter === 'rhythm_tuner' &&
          s.mode !== 'rhythm' &&
          s.mode !== 'instrument_tuner'
        ) {
          continue;
        }

        let val = s.accuracy;
        if (chartFilter === 'sight_lines' && s.breakdown && s.breakdown.linesTotal > 0) {
          val = Math.round((s.breakdown.linesCorrect / s.breakdown.linesTotal) * 1000) / 10;
        } else if (chartFilter === 'sight_spaces' && s.breakdown && s.breakdown.spacesTotal > 0) {
          val = Math.round((s.breakdown.spacesCorrect / s.breakdown.spacesTotal) * 1000) / 10;
        }

        const ts = s.createdAtMs || 0;
        const dateLabel = ts
          ? new Date(ts).toLocaleDateString('fa-IR', { month: 'numeric', day: 'numeric' })
          : 'تمرین';
        const subTitle =
          s.mode === 'sight_reading' && s.sightCategory
            ? s.sightCategory === 'lines'
              ? 'آزمون نت‌های روی خطوط'
              : s.sightCategory === 'spaces'
                ? 'آزمون نت‌های بین خطوط'
                : 'آزمون ترکیبی نت‌خوانی'
            : MODE_NAMES[s.mode];

        items.push({
          ts,
          value: Math.max(0, Math.min(100, val)),
          title: `${subTitle} (${val}%)`,
          dateLabel,
          kind: 'practice',
        });
      }
    }

    if (chartFilter === 'all_timeline' || chartFilter === 'quizzes_only') {
      for (const q of quizzes) {
        const ts = q.createdAtMs || 0;
        const dateLabel = ts
          ? new Date(ts).toLocaleDateString('fa-IR', { month: 'numeric', day: 'numeric' })
          : 'آزمون';
        items.push({
          ts,
          value: Math.max(0, Math.min(100, q.scorePercent)),
          title: `${q.stageTitle || 'آزمون'} (${q.scorePercent}%)`,
          dateLabel,
          kind: 'quiz',
        });
      }
    }

    return items.sort((a, b) => a.ts - b.ts).slice(-16);
  }, [chartFilter, quizzes, sessions]);

  const rankedWeaknesses = useMemo(() => {
    return [...mistakes].sort((a, b) => (b.errorCount || 1) - (a.errorCount || 1));
  }, [mistakes]);

  const handleDownloadReport = () => {
    const instrumentLabel = getInstrumentLabel(profile.instrument);
    const reportLines = [
      `گزارش جامع پیشرفت موسیقی — TARA NOTE`,
      `هنرجو: ${profile.displayName}`,
      `تاریخ صدور: ${new Date().toLocaleDateString('fa-IR')}`,
      `سطح فعلی یادگیری: ${LEVEL_NAMES[profile.skillLevel]} | ساز: ${instrumentLabel} | کوک مرجع: ${profile.referencePitchHz}Hz`,
      ``,
      `=== شاخص‌های کلی عملکرد ===`,
      `- تعداد کل تمرین‌های انجام‌شده: ${summary.totalSessions} جلسه (${summary.totalMinutes} دقیقه)`,
      `- پاسخ‌های صحیح: ${summary.totalCorrect} | پاسخ‌های اشتباه: ${summary.totalWrong}`,
      `- درصد دقت کل: ${summary.overallAccuracy}% | میزان پیشرفت کلی: ${summary.overallProgressPct}%`,
      `- امتیاز کسب‌شده (XP): ${profile.xp} (امتیاز آزمون‌های مرحله‌ای: ${summary.totalExamPoints})`,
      `- مراحل آزمون گذرانده‌شده: ${passedExamStages.length} از ${EXAM_STAGES.length}`,
      `- دروس تکمیل‌شده: ${summary.completedLessons}/${CURRICULUM_LESSONS.length}`,
      ``,
      `=== تحلیل تفکیکی آزمون نت‌خوانی ===`,
      `- آزمون نت‌های روی خطوط: ${sightAnalytics.linesAccuracy !== null ? `${sightAnalytics.linesAccuracy}%` : '—'} (${sightAnalytics.linesCorrect}/${sightAnalytics.linesTotal})`,
      `- آزمون نت‌های بین خطوط: ${sightAnalytics.spacesAccuracy !== null ? `${sightAnalytics.spacesAccuracy}%` : '—'} (${sightAnalytics.spacesCorrect}/${sightAnalytics.spacesTotal})`,
      `- آزمون ترکیبی: ${sightAnalytics.combinedAccuracy !== null ? `${sightAnalytics.combinedAccuracy}%` : '—'} در ${sightAnalytics.combinedSessionsCount} آزمون (${sightAnalytics.combinedCorrect}/${sightAnalytics.combinedTotal})`,
      ``,
      `=== نقاط ضعف و نت‌های پراشتباه ===`,
      ...(rankedWeaknesses.length > 0
        ? rankedWeaknesses.map(
            (m) =>
              `- ${m.label} | تعداد اشتباه: ${m.errorCount} | وضعیت: ${m.status === 'resolved' ? 'برطرف‌شده' : 'نیازمند تمرین'}`
          )
        : ['- مورد اشتباهی ثبت نشده است.']),
    ].join('\n');

    const blob = new Blob([reportLines], { type: 'text/plain;charset=utf-8' });
    downloadBlobFile(blob, 'tara-note-progress-report.txt');
  };

  const passedSet = new Set(passedExamStages);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            گزارش دقیق پیشرفت و تحلیل عملکرد
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            تحلیل جامع تمرین‌ها، دقت آزمون نت‌خوانی (روی خطوط، بین خطوط و ترکیبی)، آزمون‌های مرحله‌ای و نقاط ضعف
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadReport}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer self-start"
        >
          <Download className="w-4 h-4" />
          <span>دانلود گزارش کامل (.txt)</span>
        </button>
      </div>

      {/* Top 6 Core KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>تعداد کل تمرین‌های انجام‌شده</span>
            <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-50">
            {summary.totalSessions} جلسه
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
            مجموع زمان ثبت‌شده: {summary.totalMinutes} دقیقه · {quizzes.length} آزمون
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>تعداد پاسخ‌های صحیح و اشتباه</span>
            <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-4 font-mono-nums">
            <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {summary.totalCorrect} صحیح
            </span>
            <span className="text-lg font-bold text-rose-600 dark:text-rose-400">
              {summary.totalWrong} اشتباه
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
            از مجموع {summary.totalAttempts} تلاش ثبت‌شده در تمرین و آزمون
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>درصد دقت و میزان پیشرفت کل</span>
            <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex items-baseline gap-3 font-mono-nums">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-50">
              دقت {summary.overallAccuracy}%
            </span>
            <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
              پیشرفت {summary.overallProgressPct}%
            </span>
          </div>
          <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{ width: `${summary.overallProgressPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>امتیاز کسب‌شده</span>
            <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="text-2xl font-bold font-mono-nums text-amber-700 dark:text-amber-400">
            {profile.xp} XP
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
            امتیاز وزنی آزمون‌ها: {summary.totalExamPoints} · زنجیره: {profile.streakDays} روز
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>مراحل آزمون گذرانده‌شده</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-50">
            {passedExamStages.length} از {EXAM_STAGES.length} مرحله
          </p>
          <div className="flex items-center gap-1.5 pt-1" dir="ltr">
            {EXAM_STAGES.map((st) => (
              <span
                key={st.stageNumber}
                title={st.title}
                className={`flex-1 h-2 rounded-full ${
                  passedSet.has(st.stageNumber)
                    ? 'bg-emerald-500'
                    : 'bg-slate-200 dark:bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>سطح فعلی یادگیری</span>
            <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            {LEVEL_NAMES[profile.skillLevel]}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ساز: {getInstrumentLabel(profile.instrument)} · دروس: {summary.completedLessons}/{CURRICULUM_LESSONS.length}
          </p>
        </div>
      </section>

      {/* Sight Reading Separate Breakdown: Lines vs Spaces vs Combined */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              عملکرد آزمون نت‌های روی خطوط
            </h2>
            <span className="text-xs font-mono-nums text-blue-600 dark:text-blue-400 font-semibold">
              {sightAnalytics.linesAccuracy !== null ? `${sightAnalytics.linesAccuracy}%` : '—'}
            </span>
          </div>
          <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{ width: `${sightAnalytics.linesAccuracy ?? 0}%` }}
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-mono-nums">
            پاسخ صحیح: {sightAnalytics.linesCorrect} از {sightAnalytics.linesTotal} (شامل آزمون روی خطوط و ترکیبی)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              عملکرد آزمون نت‌های بین خطوط
            </h2>
            <span className="text-xs font-mono-nums text-amber-600 dark:text-amber-400 font-semibold">
              {sightAnalytics.spacesAccuracy !== null ? `${sightAnalytics.spacesAccuracy}%` : '—'}
            </span>
          </div>
          <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all"
              style={{ width: `${sightAnalytics.spacesAccuracy ?? 0}%` }}
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-mono-nums">
            پاسخ صحیح: {sightAnalytics.spacesCorrect} از {sightAnalytics.spacesTotal} (شامل آزمون بین خطوط و ترکیبی)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              عملکرد آزمون ترکیبی
            </h2>
            <span className="text-xs font-mono-nums text-emerald-600 dark:text-emerald-400 font-semibold">
              {sightAnalytics.combinedAccuracy !== null ? `${sightAnalytics.combinedAccuracy}%` : '—'}
            </span>
          </div>
          <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{ width: `${sightAnalytics.combinedAccuracy ?? 0}%` }}
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-mono-nums">
            {sightAnalytics.combinedSessionsCount} آزمون ترکیبی ({sightAnalytics.combinedCorrect}/{sightAnalytics.combinedTotal})
            {sightAnalytics.combinedImprovementDelta !== null && (
              <span>
                {' '}
                · روند تغییر: {sightAnalytics.combinedImprovementDelta >= 0 ? '+' : ''}
                {sightAnalytics.combinedImprovementDelta}%
              </span>
            )}
          </p>
        </div>
      </section>

      {/* Progress Over Time Chart + Weakness & Most-Missed Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                نمودار پیشرفت در طول زمان
              </h2>
            </div>

            <select
              value={chartFilter}
              onChange={(e) => setChartFilter(e.target.value as ChartFilter)}
              className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200"
              aria-label="فیلتر نمودار پیشرفت"
            >
              <option value="all_timeline">همه فعالیت‌ها (تمرین + آزمون)</option>
              <option value="sight_all">کل آزمون نت‌خوانی</option>
              <option value="sight_lines">آزمون نت‌های روی خطوط</option>
              <option value="sight_spaces">آزمون نت‌های بین خطوط</option>
              <option value="sight_combined">آزمون ترکیبی</option>
              <option value="ear_training">تربیت شنوایی</option>
              <option value="rhythm_tuner">ریتم و ساز واقعی</option>
              <option value="quizzes_only">فقط آزمون‌ها</option>
            </select>
          </div>

          {timelinePoints.length < 2 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                برای ترسیم نمودار پیشرفت در طول زمان، حداقل ۲ فعالیت ثبت‌شده در این فیلتر لازم است.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تعداد رکوردهای فعلی: {timelinePoints.length}
              </p>
            </div>
          ) : (
            <div dir="ltr" className="w-full space-y-2">
              <svg viewBox="0 0 600 220" className="w-full h-56">
                {[0, 25, 50, 75, 100].map((val) => {
                  const y = 175 - (val / 100) * 145;
                  return (
                    <g key={val}>
                      <line
                        x1={42}
                        y1={y}
                        x2={580}
                        y2={y}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={8}
                        y={y + 4}
                        fontSize={10}
                        className="fill-slate-400 font-mono-nums"
                      >
                        {val}%
                      </text>
                    </g>
                  );
                })}
                <polyline
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  points={timelinePoints
                    .map((pt, i) => {
                      const x = 52 + (i / Math.max(1, timelinePoints.length - 1)) * 514;
                      const y = 175 - (pt.value / 100) * 145;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
                {timelinePoints.map((pt, i) => {
                  const x = 52 + (i / Math.max(1, timelinePoints.length - 1)) * 514;
                  const y = 175 - (pt.value / 100) * 145;
                  return (
                    <g key={i}>
                      <circle
                        cx={x}
                        cy={y}
                        r={5}
                        className={`${
                          pt.kind === 'quiz' ? 'fill-emerald-600' : 'fill-blue-600'
                        } stroke-white dark:stroke-slate-900`}
                        strokeWidth={1.5}
                      >
                        <title>{pt.title}</title>
                      </circle>
                      {(i === 0 ||
                        i === timelinePoints.length - 1 ||
                        i % Math.max(1, Math.floor(timelinePoints.length / 5)) === 0) && (
                        <text
                          x={x}
                          y={198}
                          textAnchor="middle"
                          fontSize={9.5}
                          className="fill-slate-400 font-mono-nums"
                        >
                          {pt.dateLabel}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
              <div className="flex items-center justify-end gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
                  <span>جلسات تمرین</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                  <span>آزمون‌های مرحله‌ای</span>
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Weaknesses & Most-Missed Notes */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                نقاط ضعف و نت‌های پراشتباه
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('practice', 'mistake_drill')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer shrink-0"
            >
              تمرین رفع خطا ←
            </button>
          </div>

          {rankedWeaknesses.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              هنوز نت یا مبحث پراشتباهی ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {rankedWeaknesses.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {m.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-nums">
                      تعداد اشتباه: <strong className="text-rose-600 dark:text-rose-400">{m.errorCount}</strong> ·
                      مرور موفق: {m.resolvedCount}/3 · {m.status === 'resolved' ? 'رفع‌شده' : 'نیازمند تمرین'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {m.status === 'resolved' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {m.id && (
                      <button
                        type="button"
                        onClick={() => void onRemoveMistake(m.id!)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="حذف مورد"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Exam Stages Breakdown Grid */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            وضعیت مراحل آزمون استاندارد (۶ مرحله)
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('quiz')}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            ورود به بخش آزمون ←
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {EXAM_STAGES.map((st) => {
            const passed = passedSet.has(st.stageNumber);
            const stageAttempts = quizzes.filter((q) => q.stageNumber === st.stageNumber);
            const bestScore =
              stageAttempts.length > 0
                ? Math.max(...stageAttempts.map((q) => q.scorePercent))
                : null;
            return (
              <div
                key={st.stageNumber}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    مرحله {st.stageNumber}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      passed
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {passed ? 'گذرانده‌شده' : 'در انتظار قبولی'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{st.title}</p>
                <p className="text-[11px] font-mono-nums text-slate-500 dark:text-slate-400">
                  بهترین نمره: {bestScore !== null ? `${bestScore}%` : '—'} · حدنصاب: {st.passThreshold}%
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Full Activity Ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            سابقه تفصیلی تمرین‌ها و آزمون‌ها
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
            دروس تکمیل‌شده: {summary.completedLessons}/{CURRICULUM_LESSONS.length} · مجموع XP: {profile.xp}
          </span>
        </div>

        {sessions.length === 0 && quizzes.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
            هنوز رکوردی در تاریخچه وجود ندارد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 text-right font-medium">نوع فعالیت</th>
                  <th className="py-2.5 text-center font-medium">دقت / نمره</th>
                  <th className="py-2.5 text-center font-medium">مدت زمان</th>
                  <th className="py-2.5 text-left font-medium">جزئیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {sessions.slice(0, 12).map((s, idx) => {
                  const subLabel =
                    s.mode === 'sight_reading' && s.sightCategory
                      ? s.sightCategory === 'lines'
                        ? 'آزمون نت‌های روی خطوط'
                        : s.sightCategory === 'spaces'
                          ? 'آزمون نت‌های بین خطوط'
                          : 'آزمون ترکیبی نت‌خوانی'
                      : `تمرین ${MODE_NAMES[s.mode]}`;
                  return (
                    <tr key={s.id || idx}>
                      <td className="py-3 font-medium text-slate-800 dark:text-slate-200">
                        {subLabel}
                      </td>
                      <td className="py-3 text-center font-mono-nums font-semibold text-blue-600 dark:text-blue-400">
                        {s.accuracy}%
                      </td>
                      <td className="py-3 text-center font-mono-nums text-slate-600 dark:text-slate-400">
                        {s.durationSeconds} ثانیه
                      </td>
                      <td className="py-3 text-left font-mono-nums text-slate-600 dark:text-slate-400">
                        {s.correctAttempts}/{s.totalAttempts} صحیح
                      </td>
                    </tr>
                  );
                })}
                {quizzes.slice(0, 6).map((q, idx) => (
                  <tr key={q.id || idx}>
                    <td className="py-3 font-medium text-slate-800 dark:text-slate-200">
                      {q.stageTitle || `آزمون (${q.category})`}
                    </td>
                    <td className="py-3 text-center font-mono-nums font-semibold text-emerald-600 dark:text-emerald-400">
                      {q.scorePercent}%
                    </td>
                    <td className="py-3 text-center font-mono-nums text-slate-600 dark:text-slate-400">
                      {q.durationSeconds} ثانیه
                    </td>
                    <td className="py-3 text-left font-mono-nums text-slate-600 dark:text-slate-400">
                      {q.correctCount}/{q.totalQuestions} پاسخ درست
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
