import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Layers,
  Play,
  Volume2,
  XCircle,
} from 'lucide-react';
import { CURRICULUM_LESSONS, CurriculumLesson } from '../music/curriculum';
import { audioEngine } from '../music/audioEngine';
import {
  CHORD_TYPES,
  CIRCLE_OF_FIFTHS,
  formatNoteDisplay,
  INTERVALS,
  midiToNoteSpec,
  SCALE_TYPES,
} from '../music/theory';
import { StaffCanvas } from '../components/StaffCanvas';
import { PianoKeyboard } from '../components/PianoKeyboard';
import type { LessonProgressRecord, NotationSystem } from '../types/music';

interface LearnViewProps {
  notationSystem: NotationSystem;
  lessonProgress: LessonProgressRecord[];
  onCompleteLesson: (
    lesson: CurriculumLesson,
    completedSteps: number,
    masteryScore: number,
    markCompleted: boolean
  ) => Promise<void>;
}

export const LearnView: React.FC<LearnViewProps> = ({
  notationSystem,
  lessonProgress,
  onCompleteLesson,
}) => {
  const [subTab, setSubTab] = useState<'lessons' | 'theory_lab'>('lessons');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(CURRICULUM_LESSONS[0].id);
  const [levelFilter, setLevelFilter] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');
  const [checkAnswers, setCheckAnswers] = useState<Record<number, number>>({});
  const [savingLesson, setSavingLesson] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Theory Lab States
  const [scaleRootMidi, setScaleRootMidi] = useState<number>(60);
  const [selectedScaleId, setSelectedScaleId] = useState<string>('major');
  const [chordRootMidi, setChordRootMidi] = useState<number>(60);
  const [selectedChordId, setSelectedChordId] = useState<string>('major');
  const [selectedFifthIndex, setSelectedFifthIndex] = useState<number>(0);

  const filteredLessons = useMemo(() => {
    if (levelFilter === 'all') return CURRICULUM_LESSONS;
    return CURRICULUM_LESSONS.filter((l) => l.level === levelFilter);
  }, [levelFilter]);

  const activeLesson = useMemo(() => {
    return CURRICULUM_LESSONS.find((l) => l.id === selectedLessonId) || CURRICULUM_LESSONS[0];
  }, [selectedLessonId]);

  const activeProgress = useMemo(
    () => lessonProgress.find((p) => p.lessonId === activeLesson.id),
    [lessonProgress, activeLesson.id]
  );

  const handleSelectLesson = (id: string) => {
    setSelectedLessonId(id);
    setCheckAnswers({});
    setStatusMessage(null);
  };

  const handleAnswerCheck = (qIdx: number, optionIdx: number) => {
    setCheckAnswers((prev) => ({ ...prev, [qIdx]: optionIdx }));
  };

  const handleSaveLessonProgress = async () => {
    setSavingLesson(true);
    setStatusMessage(null);
    try {
      const totalChecks = activeLesson.checks.length;
      let correctCount = 0;
      activeLesson.checks.forEach((chk, idx) => {
        if (checkAnswers[idx] === chk.correctIndex) correctCount++;
      });
      const answeredCount = Object.keys(checkAnswers).length;
      const score = totalChecks > 0 ? Math.round((correctCount / totalChecks) * 100) : 100;
      const allCorrect = correctCount === totalChecks;

      await onCompleteLesson(
        activeLesson,
        Math.max(1, answeredCount),
        score,
        allCorrect || answeredCount === totalChecks
      );
      setStatusMessage(
        allCorrect
          ? 'درس با نمره کامل تکمیل و در پرونده شما ذخیره شد.'
          : `پیشرفت درس با دقت ${score}% ذخیره شد.`
      );
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'خطا در ذخیره پیشرفت درس');
    } finally {
      setSavingLesson(false);
    }
  };

  // Computed Theory Lab arrays
  const activeScale = SCALE_TYPES.find((s) => s.id === selectedScaleId) || SCALE_TYPES[0];
  const scaleMidis = useMemo(
    () => activeScale.steps.map((step) => scaleRootMidi + step),
    [activeScale, scaleRootMidi]
  );

  const activeChord = CHORD_TYPES.find((c) => c.id === selectedChordId) || CHORD_TYPES[0];
  const chordMidis = useMemo(
    () => activeChord.intervals.map((i) => chordRootMidi + i),
    [activeChord, chordRootMidi]
  );

  const activeFifthNode = CIRCLE_OF_FIFTHS[selectedFifthIndex];

  return (
    <div className="space-y-6">
      {/* Header & Sub-mode switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            آموزش گام‌به‌گام و آزمایشگاه تئوری موسیقی
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            از الفبای نت‌خوانی تا هارمونی پیشرفته همراه با پخش زنده صدا و آزمونک درک مطلب
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSubTab('lessons')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'lessons'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            دروس ساختاریافته ({CURRICULUM_LESSONS.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('theory_lab')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'theory_lab'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            آزمایشگاه گام، آکورد و دایره پنجم‌ها
          </button>
        </div>
      </div>

      {subTab === 'lessons' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Curriculum Sidebar */}
          <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                فهرست دروس
              </h2>
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as typeof levelFilter)}
                className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200"
                aria-label="فیلتر سطح دروس"
              >
                <option value="all">همه سطوح</option>
                <option value="beginner">مقدماتی</option>
                <option value="intermediate">متوسط</option>
                <option value="advanced">پیشرفته</option>
              </select>
            </div>

            <div className="space-y-2">
              {filteredLessons.map((lesson) => {
                const prog = lessonProgress.find((p) => p.lessonId === lesson.id);
                const isSelected = lesson.id === activeLesson.id;
                const isDone = prog?.status === 'completed';

                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => handleSelectLesson(lesson.id)}
                    className={`w-full text-right p-3.5 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-500 text-slate-900 dark:text-slate-50'
                        : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        درس {lesson.order} ·{' '}
                        {lesson.level === 'beginner'
                          ? 'مقدماتی'
                          : lesson.level === 'intermediate'
                            ? 'متوسط'
                            : 'پیشرفته'}
                      </span>
                      {isDone && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lesson.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lesson.durationMinutes} دقیقه · {lesson.checks.length} پرسش ارزیابی
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Lesson Content Stage */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{activeLesson.moduleTitle}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeLesson.durationMinutes} دقیقه مطالعه</span>
                  {activeProgress && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        وضعیت: {activeProgress.status === 'completed' ? 'تکمیل‌شده' : 'در حال مطالعه'} ({activeProgress.masteryScore}%)
                      </span>
                    </>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">
                  {activeLesson.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeLesson.summary}
                </p>
              </div>
            </div>

            {/* Structured Sections */}
            <div className="space-y-6">
              {activeLesson.sections.map((sec, idx) => (
                <div key={idx} className="space-y-2.5">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {idx + 1}. {sec.heading}
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-7">
                    {sec.body}
                  </p>
                  <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-lg p-3.5 text-xs text-slate-700 dark:text-slate-200">
                    <span className="font-bold text-blue-700 dark:text-blue-400 ml-1.5">نکته کلیدی:</span>
                    {sec.keyTakeaway}
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive Audio + Staff Demonstrations */}
            <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  نمونه‌های صوتی و نمایش روی خط حامل
                </h3>
              </div>

              <div className="space-y-4">
                {activeLesson.demos.map((demo, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {demo.label}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          demo.mode === 'chord'
                            ? audioEngine.playChord(demo.midis, 1.3, false)
                            : audioEngine.playSequence(demo.midis, 0.42, 0.55)
                        }
                        className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>پخش نمونه صوتی</span>
                      </button>
                    </div>
                    <StaffCanvas
                      notes={demo.midis.map((m) => ({ midi: m, state: 'target' }))}
                      clef={demo.clef}
                      mode={demo.mode}
                      showLabels={true}
                      notationSystem={notationSystem}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Comprehension Checks */}
            <div className="space-y-5 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  سنجش درک مطلب درس
                </h3>
              </div>

              <div className="space-y-5">
                {activeLesson.checks.map((chk, qIdx) => {
                  const chosen = checkAnswers[qIdx];
                  const answered = chosen !== undefined;
                  const isCorrect = chosen === chk.correctIndex;

                  return (
                    <div
                      key={qIdx}
                      className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          پرسش {qIdx + 1}: {chk.prompt}
                        </p>
                        {chk.audioMidis && (
                          <button
                            type="button"
                            onClick={() =>
                              chk.audioMode === 'chord'
                                ? audioEngine.playChord(chk.audioMidis!, 1.2)
                                : audioEngine.playSequence(chk.audioMidis!, 0.45)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>شنیدن صدا</span>
                          </button>
                        )}
                      </div>

                      {chk.staffMidis && chk.clef && (
                        <StaffCanvas
                          notes={chk.staffMidis.map((m) => ({ midi: m, state: 'default' }))}
                          clef={chk.clef}
                          showLabels={false}
                        />
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {chk.options.map((opt, optIdx) => {
                          const selected = chosen === optIdx;
                          let cls =
                            'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-blue-400';
                          if (answered) {
                            if (optIdx === chk.correctIndex) {
                              cls =
                                'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200';
                            } else if (selected && !isCorrect) {
                              cls =
                                'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200';
                            }
                          }
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() => handleAnswerCheck(qIdx, optIdx)}
                              className={`text-right px-3.5 py-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {answered && (
                        <div
                          className={`flex items-start gap-2 text-xs p-3 rounded-lg ${
                            isCorrect
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                          }`}
                        >
                          {isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          )}
                          <span>{chk.explanation}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {statusMessage && (
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg px-4 py-3">
                  {statusMessage}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSaveLessonProgress}
                  disabled={savingLesson}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{savingLesson ? 'در حال ثبت...' : 'ثبت تکمیل و ذخیره نمره درس'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Interactive Music Theory Sandbox */
        <div className="space-y-6">
          {/* Scale Explorer */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Layers className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    کاوشگر تعاملی گام‌ها (Scale Explorer)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    الگو: {activeScale.formulaLabel}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={scaleRootMidi}
                  onChange={(e) => setScaleRootMidi(Number(e.target.value))}
                  className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-200"
                  aria-label="نت پایه گام"
                >
                  {[60, 62, 64, 65, 67, 69, 71].map((m) => (
                    <option key={m} value={m}>
                      پایه: {formatNoteDisplay(midiToNoteSpec(m), notationSystem)}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedScaleId}
                  onChange={(e) => setSelectedScaleId(e.target.value)}
                  className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-200"
                  aria-label="نوع گام"
                >
                  {SCALE_TYPES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.persianName}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => audioEngine.playSequence(scaleMidis, 0.34, 0.45)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>پخش گام</span>
                </button>
              </div>
            </div>

            <StaffCanvas
              notes={scaleMidis.map((m) => ({ midi: m, state: 'target' }))}
              clef="treble"
              mode="melody"
              showLabels={true}
              notationSystem={notationSystem}
            />

            <PianoKeyboard
              startMidi={48}
              endMidi={79}
              highlightedMidis={Object.fromEntries(scaleMidis.map((m) => [m, 'target']))}
              notationSystem={notationSystem}
              enableKeyboardShortcuts={false}
            />
          </section>

          {/* Circle of Fifths + Chord Builder Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Circle of Fifths */}
            <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Compass className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    دایره پنجم‌ها (Circle of Fifths)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    برای شنیدن آکورد و مشاهده سرکلید روی هر تونالیته کلیک کنید
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {CIRCLE_OF_FIFTHS.map((node, idx) => {
                  const selected = idx === selectedFifthIndex;
                  return (
                    <button
                      key={node.majorKey}
                      type="button"
                      onClick={() => {
                        setSelectedFifthIndex(idx);
                        audioEngine.playChord([node.rootMidi, node.rootMidi + 4, node.rootMidi + 7], 1.1);
                      }}
                      className={`p-3 rounded-lg border text-center transition-colors cursor-pointer ${
                        selected
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:border-blue-400'
                      }`}
                    >
                      <div className="text-sm font-bold font-mono-nums" dir="ltr">
                        {node.majorKey} / {node.minorKey}
                      </div>
                      <div className={`text-[11px] mt-0.5 ${selected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                        {node.persianMajor}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg p-4 text-xs space-y-1">
                <p className="font-bold text-slate-900 dark:text-slate-100">
                  گام ماژور: {activeFifthNode.persianMajor} ({activeFifthNode.majorKey}) · مینور نسبی: {activeFifthNode.minorKey}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  سرکلید: {activeFifthNode.signatureLabel}
                </p>
              </div>
            </section>

            {/* Chord Builder */}
            <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    سازنده و شنونده آکوردها (Chord Builder)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeChord.persianName} · {activeChord.mood}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => audioEngine.playChord(chordMidis, 1.2, false)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                  >
                    پخش هم‌زمان
                  </button>
                  <button
                    type="button"
                    onClick={() => audioEngine.playChord(chordMidis, 1.2, true)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    آرپژ
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={chordRootMidi}
                  onChange={(e) => setChordRootMidi(Number(e.target.value))}
                  className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-200"
                  aria-label="پایه آکورد"
                >
                  {[60, 62, 64, 65, 67, 69, 71].map((m) => (
                    <option key={m} value={m}>
                      پایه: {formatNoteDisplay(midiToNoteSpec(m), notationSystem)}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedChordId}
                  onChange={(e) => setSelectedChordId(e.target.value)}
                  className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-200"
                  aria-label="کیفیت آکورد"
                >
                  {CHORD_TYPES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.persianName} ({c.englishName})
                    </option>
                  ))}
                </select>
              </div>

              <StaffCanvas
                notes={chordMidis.map((m) => ({ midi: m, state: 'target' }))}
                clef="treble"
                mode="chord"
                showLabels={true}
                notationSystem={notationSystem}
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {INTERVALS.slice(0, 6).map((intv) => (
                  <button
                    key={intv.code}
                    type="button"
                    onClick={() => audioEngine.playSequence([60, 60 + intv.semitones], 0.38)}
                    className="text-right px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs hover:border-blue-400 cursor-pointer"
                  >
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                      {intv.persianName}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-nums">
                      {intv.semitones} نیم‌پرده
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
