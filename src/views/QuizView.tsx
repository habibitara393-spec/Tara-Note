import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  EXAM_STAGES,
  ExamStageConfig,
  generateQuizQuestions,
  generateStageExamQuestions,
  QuizQuestionItem,
} from '../music/curriculum';
import { StaffCanvas } from '../components/StaffCanvas';
import { audioEngine } from '../music/audioEngine';
import type {
  MistakeItemRecord,
  NotationSystem,
  QuizAttemptRecord,
  QuizCategory,
  SkillLevel,
} from '../types/music';

interface QuizViewProps {
  notationSystem: NotationSystem;
  defaultLevel: SkillLevel;
  passedExamStages: number[];
  seenQuestionSignatures: string[];
  recentQuizzes: QuizAttemptRecord[];
  onSaveQuizAttempt: (
    attempt: Omit<QuizAttemptRecord, 'id' | 'uid' | 'createdAt' | 'createdAtMs'>,
    usedSignatures?: string[]
  ) => Promise<void>;
  onRecordMistake: (item: {
    itemType: MistakeItemRecord['itemType'];
    targetKey: string;
    label: string;
    clef: MistakeItemRecord['clef'];
  }) => Promise<void>;
}

const CATEGORY_LABELS: Record<QuizCategory, string> = {
  comprehensive: 'آزمون جامع (نت + گوش + آکورد + تئوری)',
  notes: 'نت‌خوانی کلید سل و فا',
  intervals: 'فواصل موسیقی',
  chords: 'آکوردها و هارمونی',
  rhythm: 'ریتم و میزان‌نما',
  theory: 'تئوری و سرکلیدها',
};

const TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: 'مقدماتی',
  2: 'متوسط',
  3: 'پیشرفته',
};

export const QuizView: React.FC<QuizViewProps> = ({
  notationSystem,
  defaultLevel,
  passedExamStages,
  seenQuestionSignatures,
  recentQuizzes,
  onSaveQuizAttempt,
  onRecordMistake,
}) => {
  const [examModeTab, setExamModeTab] = useState<'stages' | 'custom'>('stages');
  const [activeStage, setActiveStage] = useState<ExamStageConfig | null>(null);

  // Custom practice quiz config
  const [category, setCategory] = useState<QuizCategory>('comprehensive');
  const [level, setLevel] = useState<SkillLevel>(defaultLevel);
  const [questionCount, setQuestionCount] = useState<number>(10);

  // Active assessment state
  const [questions, setQuestions] = useState<QuizQuestionItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizPhase, setQuizPhase] = useState<'setup' | 'running' | 'review'>('setup');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (quizPhase !== 'running') return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [quizPhase]);

  const stageBestStats = useMemo(() => {
    const map = new Map<number, { bestPct: number; attempts: number }>();
    for (const q of recentQuizzes) {
      if (!q.stageNumber) continue;
      const cur = map.get(q.stageNumber) || { bestPct: 0, attempts: 0 };
      map.set(q.stageNumber, {
        bestPct: Math.max(cur.bestPct, q.scorePercent),
        attempts: cur.attempts + 1,
      });
    }
    return map;
  }, [recentQuizzes]);

  const startStageExam = (stage: ExamStageConfig) => {
    const unlocked = stage.stageNumber === 1 || passedExamStages.includes(stage.stageNumber - 1);
    if (!unlocked) return;

    const generated = generateStageExamQuestions(
      stage.stageNumber,
      notationSystem,
      seenQuestionSignatures
    );
    setActiveStage(stage);
    setQuestions(generated);
    setCurrentIndex(0);
    setAnswers({});
    setElapsedSec(0);
    setQuizPhase('running');
  };

  const startCustomQuiz = () => {
    const generated = generateQuizQuestions(category, level, notationSystem, questionCount);
    setActiveStage(null);
    setQuestions(generated);
    setCurrentIndex(0);
    setAnswers({});
    setElapsedSec(0);
    setQuizPhase('running');
  };

  const finishQuiz = async () => {
    setSaving(true);
    let correctCount = 0;
    let earnedPoints = 0;
    let maxPoints = 0;
    const missedTopics: string[] = [];
    const usedSignatures: string[] = [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const qPoints = q.points || 10;
      maxPoints += qPoints;
      if (q.signature) usedSignatures.push(q.signature);

      if (answers[i] === q.correctIndex) {
        correctCount++;
        earnedPoints += qPoints;
      } else {
        missedTopics.push(q.topicLabel);
        await onRecordMistake({
          itemType: q.itemType,
          targetKey: q.topicKey,
          label: q.topicLabel,
          clef: q.clef,
        });
      }
    }

    const scorePercent =
      maxPoints > 0
        ? Math.round((earnedPoints / maxPoints) * 100)
        : Math.round((correctCount / Math.max(1, questions.length)) * 100);

    const passed = activeStage ? scorePercent >= activeStage.passThreshold : scorePercent >= 70;

    try {
      await onSaveQuizAttempt(
        {
          category: activeStage ? 'comprehensive' : category,
          level: activeStage ? activeStage.level : level,
          stageNumber: activeStage?.stageNumber,
          stageTitle: activeStage?.title,
          passThreshold: activeStage?.passThreshold,
          passed,
          earnedPoints,
          maxPoints,
          totalQuestions: questions.length,
          correctCount,
          scorePercent,
          durationSeconds: Math.max(1, elapsedSec),
          missedTopics: missedTopics.slice(0, 20),
        },
        usedSignatures
      );
    } finally {
      setSaving(false);
      setQuizPhase('review');
    }
  };

  const activeQuestion = questions[currentIndex];
  const passedSet = new Set(passedExamStages);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            آزمون مرحله‌ای و ارزیابی استاندارد
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            ۶ مرحله استاندارد از مقدماتی تا پیشرفته با سؤالات غیرتکراری، امتیازدهی وزنی و بازشدن مرحله بعد با قبولی
          </p>
        </div>

        {quizPhase === 'setup' && (
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setExamModeTab('stages')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                examModeTab === 'stages'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              آزمون ۶ مرحله‌ای استاندارد
            </button>
            <button
              type="button"
              onClick={() => setExamModeTab('custom')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                examModeTab === 'custom'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              آزمون موضوعی آزاد
            </button>
          </div>
        )}
      </div>

      {quizPhase === 'setup' && examModeTab === 'stages' && (
        <div className="space-y-6">
          {/* Stage Progress Summary Strip */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Award className="w-6 h-6 text-blue-600 dark:text-blue-400 shrink-0" />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  پیشرفت مراحل آزمون استاندارد: {passedExamStages.length} از {EXAM_STAGES.length} مرحله گذرانده‌شده
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  سؤالات هر مرحله هنگام هر ورود به‌صورت پویا و بدون تکرار از بانک سؤالات تخصصی انتخاب می‌شوند.
                </p>
              </div>
            </div>
            <div className="w-full sm:w-56 space-y-1.5">
              <div className="flex justify-between text-xs font-mono-nums text-slate-600 dark:text-slate-300">
                <span>پیشرفت کل</span>
                <span>{Math.round((passedExamStages.length / EXAM_STAGES.length) * 100)}%</span>
              </div>
              <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all"
                  style={{ width: `${(passedExamStages.length / EXAM_STAGES.length) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* 6 Stage Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {EXAM_STAGES.map((stage) => {
              const isPassed = passedSet.has(stage.stageNumber);
              const isUnlocked = stage.stageNumber === 1 || passedSet.has(stage.stageNumber - 1);
              const best = stageBestStats.get(stage.stageNumber);
              const levelLabel =
                stage.level === 'beginner'
                  ? 'مقدماتی'
                  : stage.level === 'intermediate'
                    ? 'متوسط'
                    : 'پیشرفته';

              return (
                <div
                  key={stage.stageNumber}
                  className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                    isPassed
                      ? 'border-emerald-300 dark:border-emerald-800'
                      : isUnlocked
                        ? 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                        : 'border-slate-200 dark:border-slate-800 opacity-75'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
                          سطح {levelLabel} · {stage.questionCount} پرسش · حدنصاب قبولی {stage.passThreshold}%
                        </p>
                        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
                          {stage.title}
                        </h2>
                      </div>

                      {isPassed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>گذرانده‌شده</span>
                        </span>
                      ) : isUnlocked ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                          <ShieldCheck className="w-4 h-4" />
                          <span>باز است</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 shrink-0">
                          <Lock className="w-4 h-4" />
                          <span>قفل</span>
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {stage.subtitle}
                    </p>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      مباحث: {stage.topics.join(' · ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
                      <span>امتیاز پایه هر سؤال: {stage.basePointsPerQuestion}</span>
                      {best && (
                        <span>
                          {' '}
                          · بهترین نمره: <strong className="text-slate-800 dark:text-slate-200">{best.bestPct}%</strong>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => startStageExam(stage)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                        isUnlocked
                          ? 'bg-blue-600 text-white hover:bg-blue-700 cursor-pointer'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isUnlocked ? (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>{isPassed ? 'شرکت مجدد با سؤالات جدید' : `شروع مرحله ${stage.stageNumber}`}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>نیازمند قبولی مرحله {stage.stageNumber - 1}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recent Exam History */}
          {recentQuizzes.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                کارنامه آخرین آزمون‌های ثبت‌شده
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 text-right font-medium">عنوان آزمون</th>
                      <th className="py-2.5 text-center font-medium">پاسخ درست</th>
                      <th className="py-2.5 text-center font-medium">امتیاز وزنی</th>
                      <th className="py-2.5 text-center font-medium">نمره</th>
                      <th className="py-2.5 text-left font-medium">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {recentQuizzes.slice(0, 8).map((q, i) => (
                      <tr key={q.id || i}>
                        <td className="py-3 font-medium text-slate-800 dark:text-slate-200">
                          {q.stageTitle || CATEGORY_LABELS[q.category]}
                        </td>
                        <td className="py-3 text-center font-mono-nums text-slate-600 dark:text-slate-400">
                          {q.correctCount}/{q.totalQuestions}
                        </td>
                        <td className="py-3 text-center font-mono-nums text-slate-600 dark:text-slate-400">
                          {q.earnedPoints !== undefined && q.maxPoints !== undefined
                            ? `${q.earnedPoints}/${q.maxPoints}`
                            : '—'}
                        </td>
                        <td className="py-3 text-center font-mono-nums font-bold text-slate-900 dark:text-slate-100">
                          {q.scorePercent}%
                        </td>
                        <td className="py-3 text-left font-semibold">
                          {q.passed ? (
                            <span className="text-emerald-600 dark:text-emerald-400">قبول</span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400">نیازمند تلاش مجدد</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {quizPhase === 'setup' && examModeTab === 'custom' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              پیکربندی آزمون موضوعی آزاد
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  موضوع آزمون
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as QuizCategory)}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
                >
                  {(Object.keys(CATEGORY_LABELS) as QuizCategory[]).map((k) => (
                    <option key={k} value={k}>
                      {CATEGORY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  سطح دشواری
                </label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as SkillLevel)}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
                >
                  <option value="beginner">مقدماتی</option>
                  <option value="intermediate">متوسط</option>
                  <option value="advanced">پیشرفته</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  تعداد پرسش‌ها
                </label>
                <select
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
                >
                  <option value={5}>۵ پرسش (سریع)</option>
                  <option value={10}>۱۰ پرسش (استاندارد)</option>
                  <option value={15}>۱۵ پرسش (جامع)</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={startCustomQuiz}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>شروع آزمون موضوعی</span>
            </button>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              سوابق آزمون‌های اخیر
            </h2>
            {recentQuizzes.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                هنوز آزمونی ثبت نشده است. اولین آزمون خود را آغاز کنید.
              </p>
            ) : (
              <div className="space-y-2.5">
                {recentQuizzes.slice(0, 6).map((q, i) => (
                  <div
                    key={q.id || i}
                    className="flex items-center justify-between gap-3 py-2.5 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {q.stageTitle || CATEGORY_LABELS[q.category]}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-nums">
                        {q.correctCount}/{q.totalQuestions} صحیح · {q.durationSeconds} ثانیه
                      </p>
                    </div>
                    <span
                      className={`text-sm font-bold font-mono-nums ${
                        q.scorePercent >= 75
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {q.scorePercent}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {quizPhase === 'running' && activeQuestion && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="space-y-1">
              {activeStage && (
                <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {activeStage.title} · حدنصاب قبولی {activeStage.passThreshold}%
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold font-mono-nums text-slate-800 dark:text-slate-200">
                <span>
                  پرسش {currentIndex + 1} از {questions.length}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  سختی: {TIER_LABELS[activeQuestion.difficultyTier || 1]}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-xs font-normal text-amber-700 dark:text-amber-400">
                  ارزش: {activeQuestion.points || 10} امتیاز
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono-nums text-slate-600 dark:text-slate-300">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{elapsedSec} ثانیه</span>
            </div>
          </div>

          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              {activeQuestion.prompt}
            </h2>
            {activeQuestion.audioMidis && (
              <button
                type="button"
                onClick={() =>
                  activeQuestion.audioMode === 'chord'
                    ? audioEngine.playChord(activeQuestion.audioMidis!, 1.2)
                    : audioEngine.playSequence(activeQuestion.audioMidis!, 0.44)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>پخش صوت سوال</span>
              </button>
            )}
          </div>

          {activeQuestion.staffMidis &&
            (activeQuestion.clef === 'treble' || activeQuestion.clef === 'bass') && (
              <StaffCanvas
                notes={activeQuestion.staffMidis.map((m) => ({ midi: m, state: 'default' }))}
                clef={activeQuestion.clef}
                mode={activeQuestion.audioMode === 'chord' ? 'chord' : 'melody'}
                showLabels={false}
                notationSystem={notationSystem}
              />
            )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeQuestion.options.map((opt, idx) => {
              const selected = answers[currentIndex] === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [currentIndex]: idx }))}
                  className={`text-right p-4 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-600 text-blue-900 dark:text-blue-200'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              disabled={currentIndex === 0}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
            >
              پرسش قبلی
            </button>

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => i + 1)}
                className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
              >
                پرسش بعدی
              </button>
            ) : (
              <button
                type="button"
                onClick={finishQuiz}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>{saving ? 'در حال تصحیح و ثبت...' : 'پایان و ثبت کارنامه'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {quizPhase === 'review' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
          {(() => {
            const correctCount = questions.filter((q, idx) => answers[idx] === q.correctIndex).length;
            const earnedPoints = questions.reduce(
              (sum, q, idx) => sum + (answers[idx] === q.correctIndex ? q.points || 10 : 0),
              0
            );
            const maxPoints = questions.reduce((sum, q) => sum + (q.points || 10), 0);
            const pct = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;
            const threshold = activeStage ? activeStage.passThreshold : 70;
            const isPassed = pct >= threshold;

            return (
              <div className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-6">
                <div
                  className={`p-4 rounded-xl border ${
                    isPassed
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  <p className="text-sm font-bold">
                    {activeStage
                      ? isPassed
                        ? `تبریک! ${activeStage.title} با موفقیت گذرانده شد${
                            activeStage.stageNumber < EXAM_STAGES.length
                              ? ` و مرحله ${activeStage.stageNumber + 1} باز شد.`
                              : ' و تمام مراحل آزمون با موفقیت تکمیل شد!'
                          }`
                        : `نمره شما (${pct}%) به حدنصاب قبولی این مرحله (${threshold}%) نرسید. نقاط ضعف خود را مرور کنید و مجدداً آزمون دهید.`
                      : isPassed
                        ? `عملکرد عالی! نمره نهایی: ${pct}%`
                        : `نمره شما ${pct}% است. برای تثبیت مباحث تمرین بیشتری انجام دهید.`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {activeStage ? activeStage.title : 'نتیجه آزمون موضوعی'}
                    </p>
                    <h2 className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-50 mt-1">
                      نمره وزنی: {pct}% ({earnedPoints} از {maxPoints} امتیاز)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono-nums">
                      پاسخ صحیح: {correctCount} از {questions.length} · زمان: {elapsedSec} ثانیه · حدنصاب: {threshold}%
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setQuizPhase('setup')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>بازگشت به مراحل آزمون</span>
                  </button>
                </div>
              </div>
            );
          })()}

          <div className="space-y-4">
            {questions.map((q, idx) => {
              const userChoice = answers[idx];
              const ok = userChoice === q.correctIndex;
              return (
                <div
                  key={q.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {idx + 1}. {q.prompt}{' '}
                      <span className="text-xs font-mono-nums text-slate-400 font-normal">
                        ({q.points || 10} امتیاز)
                      </span>
                    </p>
                    {ok ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>صحیح (+{q.points || 10})</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                        <XCircle className="w-4 h-4" />
                        <span>نادرست</span>
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <p>
                      پاسخ شما:{' '}
                      <strong>
                        {userChoice !== undefined ? q.options[userChoice] : 'بدون پاسخ'}
                      </strong>{' '}
                      · پاسخ صحیح:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        {q.options[q.correctIndex]}
                      </strong>
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">{q.explanation}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
