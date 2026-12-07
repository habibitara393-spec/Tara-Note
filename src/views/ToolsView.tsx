import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Disc,
  Drum,
  Eye,
  Gauge,
  Mic,
  Music,
  Pause,
  Play,
  Radio,
  Volume2,
} from 'lucide-react';
import { useMetronomeController } from '../music/useMetronome';
import { MetronomeTool } from '../components/tools/MetronomeTool';
import { AccompanimentTool } from '../components/tools/AccompanimentTool';
import { PracticeWithSongTool } from '../components/tools/PracticeWithSongTool';
import { TunerTool } from '../components/tools/TunerTool';
import { RecorderTool } from '../components/tools/RecorderTool';
import { RhythmTrainerTool } from '../components/tools/RhythmTrainerTool';
import { SightReadingTool } from '../components/tools/SightReadingTool';
import { SolfegeTool } from '../components/tools/SolfegeTool';
import { saveToolStats } from '../services/recordingsDb';
import type { PracticeSessionRecord, ToolId, UserProfile } from '../types/music';

interface ToolsViewProps {
  profile: UserProfile;
  onSaveSession: (
    session: Omit<PracticeSessionRecord, 'id' | 'uid' | 'createdAt' | 'createdAtMs'>
  ) => Promise<void>;
}

interface ToolCatalogItem {
  id: ToolId;
  category: 'practice' | 'learning';
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  accentClass: string;
}

const TOOL_ITEMS: ToolCatalogItem[] = [
  // Category 1: Practice Tools
  {
    id: 'metronome',
    category: 'practice',
    title: 'مترونوم',
    subtitle: 'تنظیم دقیق ضرب (۲۰ تا ۳۰۰ BPM)، انتخاب میزان و تأکید ضرب اول',
    icon: Activity,
    accentClass: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400',
  },
  {
    id: 'accompaniment',
    category: 'practice',
    title: 'همنوازی',
    subtitle: 'همراهی ریتمیک و آکوردی منظم با الگوهای متنوع هماهنگ با مترونوم',
    icon: Drum,
    accentClass: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'practice_song',
    category: 'practice',
    title: 'تمرین با آهنگ',
    subtitle: 'پخش نمونه‌های داخلی یا فایل صوتی دستگاه با تکرار بازه A–B و کنترل سرعت',
    icon: Disc,
    accentClass: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'tuner',
    category: 'practice',
    title: 'تیونر',
    subtitle: 'کوک دقیق ساز با میکروفون واقعی، عقربه سنت و تنظیم مرجع A4 روی ۴۴۰ هرتز',
    icon: Gauge,
    accentClass: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400',
  },
  {
    id: 'recorder',
    category: 'practice',
    title: 'خودت را بشنو',
    subtitle: 'ضبط صدای نوازندگی و خوانندگی، پخش فوری، ذخیره و مدیریت فایل‌ها',
    icon: Mic,
    accentClass: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400',
  },
  // Category 2: Learning Tools
  {
    id: 'rhythm_trainer',
    category: 'learning',
    title: 'ضرب‌آموز',
    subtitle: 'آموزش کشش نت‌ها، اجرای ریتم با مترونوم، تشخیص ضرب و سنجش دقت زمانی',
    icon: Radio,
    accentClass: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400',
  },
  {
    id: 'sight_reading',
    category: 'learning',
    title: 'دشیفر',
    subtitle: 'تمرین ترکیب نت‌خوانی و ریتم‌خوانی با کلیدهای مختلف و سنجش سرعت',
    icon: Eye,
    accentClass: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400',
  },
  {
    id: 'solfege',
    category: 'learning',
    title: 'سلفژ',
    subtitle: 'خواندن نت‌ها با میکروفون واقعی، مقایسه زیر و بمی و آموزش فواصل موسیقی',
    icon: Music,
    accentClass: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400',
  },
];

export const ToolsView: React.FC<ToolsViewProps> = ({ profile, onSaveSession }) => {
  const [activeToolId, setActiveToolId] = useState<ToolId | null>(null);
  const metronome = useMetronomeController(90);

  const activeTool = activeToolId
    ? TOOL_ITEMS.find((t) => t.id === activeToolId) || null
    : null;

  const openTool = (id: ToolId) => {
    setActiveToolId(id);
    saveToolStats({ lastUsedTool: id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onAndroidBack = (e: Event) => {
      if (activeToolId !== null) {
        e.preventDefault();
        setActiveToolId(null);
      }
    };
    window.addEventListener('tara:android-back', onAndroidBack);
    return () => window.removeEventListener('tara:android-back', onAndroidBack);
  }, [activeToolId]);

  const practiceTools = TOOL_ITEMS.filter((t) => t.category === 'practice');
  const learningTools = TOOL_ITEMS.filter((t) => t.category === 'learning');

  return (
    <div className="space-y-6">
      {/* Persistent Simultaneous Background Metronome Control Strip when active */}
      {metronome.isPlaying && activeToolId !== 'metronome' && (
        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs font-semibold text-blue-800 dark:text-blue-200">
            <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>
              مترونوم در پس‌زمینه فعال است ·{' '}
              <span className="tabular-nums">
                {metronome.bpm} BPM ({metronome.timeSignature})
              </span>
              {metronome.currentBeat >= 0 && (
                <span className="tabular-nums">
                  {' '}
                  · ضرب {metronome.currentBeat + 1} از {metronome.beatsPerBar}
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openTool('metronome')}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer"
            >
              تنظیمات مترونوم
            </button>
            <button
              type="button"
              onClick={metronome.toggle}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
            >
              {metronome.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>توقف</span>
            </button>
          </div>
        </div>
      )}

      {/* Hub Page OR Dedicated Active Tool View */}
      {!activeTool ? (
        <div className="space-y-8">
          {/* Main Hub Title */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
                ابزار
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                مجموعه کامل ابزارهای تخصصی تمرین نوازندگی، صدابرداری، کوک ساز، ریتم و سلفژ در TARA NOTE
              </p>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              ۸ ابزار فعال · کوک مرجع A4 = {profile.referencePitchHz} Hz
            </div>
          </div>

          {/* Category 1: ابزارهای تمرین */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                ابزارهای تمرین
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                ۵ ابزار کاربردی
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {practiceTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => openTool(tool.id)}
                    className="group text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer flex items-start gap-4 min-h-[108px]"
                  >
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tool.accentClass}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="min-w-0 space-y-1 flex-1">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {tool.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {tool.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Category 2: یادگیری */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                یادگیری
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                ۳ ابزار آموزشی و ارزیابی
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {learningTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => openTool(tool.id)}
                    className="group text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer flex items-start gap-4 min-h-[108px]"
                  >
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tool.accentClass}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="min-w-0 space-y-1 flex-1">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {tool.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {tool.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Active Tool Header + Back Navigation */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => setActiveToolId(null)}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
                <span>بازگشت به ابزارها</span>
              </button>

              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeTool.category === 'practice' ? 'ابزارهای تمرین' : 'ابزارهای یادگیری'}
                </p>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 truncate">
                  {activeTool.title}
                </h1>
              </div>
            </div>

            {/* Quick Tool Switcher Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
              {TOOL_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openTool(item.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    item.id === activeTool.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {item.title}
                </button>
              ))}
            </div>
          </div>

          {/* Dedicated Tool Body */}
          {activeTool.id === 'metronome' && <MetronomeTool metronome={metronome} />}
          {activeTool.id === 'accompaniment' && <AccompanimentTool metronome={metronome} />}
          {activeTool.id === 'practice_song' && <PracticeWithSongTool metronome={metronome} />}
          {activeTool.id === 'tuner' && (
            <TunerTool
              defaultInstrument={profile.instrument}
              defaultReferenceHz={profile.referencePitchHz || 440}
            />
          )}
          {activeTool.id === 'recorder' && <RecorderTool defaultInstrument={profile.instrument} />}
          {activeTool.id === 'rhythm_trainer' && (
            <RhythmTrainerTool metronome={metronome} onSaveSession={onSaveSession} />
          )}
          {activeTool.id === 'sight_reading' && (
            <SightReadingTool
              defaultClef={profile.preferredClef}
              notationSystem={profile.notationSystem}
              referencePitchHz={profile.referencePitchHz || 440}
              metronome={metronome}
              onSaveSession={onSaveSession}
            />
          )}
          {activeTool.id === 'solfege' && (
            <SolfegeTool
              notationSystem={profile.notationSystem}
              referencePitchHz={profile.referencePitchHz || 440}
              onSaveSession={onSaveSession}
            />
          )}
        </div>
      )}
    </div>
  );
};
