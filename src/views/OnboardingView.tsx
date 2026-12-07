import React, { useRef, useState } from 'react';
import { ArrowLeft, Camera, Moon, Sun } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { INSTRUMENT_GROUPS } from '../music/instruments';
import { DEFAULT_AVATAR_URL, processAvatarFileToDataUrl } from '../utils/avatarImage';
import type {
  ClefType,
  InstrumentType,
  NotationSystem,
  SkillLevel,
  ThemeMode,
  UserProfile,
} from '../types/music';

interface OnboardingViewProps {
  initialProfile: UserProfile;
  onComplete: (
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
  ) => void;
  onToggleTheme: (theme: ThemeMode) => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  initialProfile,
  onComplete,
  onToggleTheme,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(initialProfile.avatarDataUrl);
  const [instrument, setInstrument] = useState<InstrumentType>(initialProfile.instrument);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>(initialProfile.skillLevel);
  const [preferredClef, setPreferredClef] = useState<ClefType>(initialProfile.preferredClef);
  const [notationSystem, setNotationSystem] = useState<NotationSystem>(initialProfile.notationSystem);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(initialProfile.dailyGoalMinutes);
  const [referencePitchHz, setReferencePitchHz] = useState<number>(initialProfile.referencePitchHz);
  const [theme, setTheme] = useState<ThemeMode>(initialProfile.theme);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const processed = await processAvatarFileToDataUrl(file);
      setAvatarDataUrl(processed);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'بارگذاری تصویر ناموفق بود.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = displayName.trim();
    if (cleanedName.length < 2) {
      setErrorMsg('لطفاً نام هنرجو (حداقل ۲ حرف) را وارد کنید تا مشخصات ثبت شود.');
      return;
    }
    setErrorMsg(null);
    onComplete({
      displayName: cleanedName.slice(0, 80),
      avatarDataUrl,
      instrument,
      skillLevel,
      preferredClef,
      notationSystem,
      dailyGoalMinutes: Math.max(5, Math.min(240, Math.round(dailyGoalMinutes || 20))),
      referencePitchHz: Math.max(415, Math.min(466, Math.round(referencePitchHz || 440))),
      theme,
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Entry Page Top Header with TN Logo & TARA NOTE Wordmark */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0" dir="ltr">
            <BrandLogo className="w-10 h-10 shrink-0" />
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
              TARA NOTE
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = theme === 'dark' ? 'light' : 'dark';
              setTheme(next);
              onToggleTheme(next);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'dark' ? 'حالت روز' : 'حالت شب'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Conservatory Visual Side Panel */}
          <div className="lg:col-span-4 relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[240px] flex flex-col justify-end">
            <img
              src="/src/assets/images/hero_conservatory_studio_1795448707148.jpg"
              alt="محیط آموزش موسیقی و پیانو TARA NOTE"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="relative z-10 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-transparent p-6 space-y-2.5">
              <p className="text-xs text-slate-300">آکادمی جامع آموزش موسیقی</p>
              <h2 className="text-xl font-bold text-white leading-snug">
                تنظیم مسیر یادگیری اختصاصی شما
              </h2>
              <p className="text-xs text-slate-200 leading-relaxed">
                با تکمیل این فرم، ساز تخصصی (ایرانی یا جهانی)، خط حامل، سیستم نام‌گذاری نت‌ها، فرکانس مرجع و سطح تمرین‌ها متناسب با شما تنظیم می‌شود.
              </p>
            </div>
          </div>

          {/* Mandatory First-Entry Specifications Form */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="space-y-1">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">
                  فرم مشخصات اولیه هنرجو
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  پیش از ورود به محیط اصلی برنامه، مشخصات آموزشی و ساز خود را تکمیل و ثبت کنید.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src={avatarDataUrl || DEFAULT_AVATAR_URL}
                  alt="تصویر پروفایل هنرجو"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>انتخاب تصویر</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-displayName"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  نام هنرجو <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <input
                  id="onboarding-displayName"
                  type="text"
                  required
                  maxLength={80}
                  placeholder="نام و نام خانوادگی یا نام هنرجو"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-instrument"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  ساز تخصصی (ایرانی و جهانی)
                </label>
                <select
                  id="onboarding-instrument"
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value as InstrumentType)}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
                >
                  {INSTRUMENT_GROUPS.map((group) => (
                    <optgroup key={group.groupLabel} label={group.groupLabel}>
                      {group.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-skillLevel"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  سطح فعلی
                </label>
                <select
                  id="onboarding-skillLevel"
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
                >
                  <option value="beginner">مقدماتی (شروع از صفر)</option>
                  <option value="intermediate">متوسط</option>
                  <option value="advanced">پیشرفته</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-clef"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  کلید پیش‌فرض نت‌خوانی
                </label>
                <select
                  id="onboarding-clef"
                  value={preferredClef}
                  onChange={(e) => setPreferredClef(e.target.value as ClefType)}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
                >
                  <option value="treble">کلید سُل (Treble Clef)</option>
                  <option value="bass">کلید فا (Bass Clef)</option>
                  <option value="grand">دو خط حامل (Grand Staff)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-notation"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  سیستم نام‌گذاری نت‌ها
                </label>
                <select
                  id="onboarding-notation"
                  value={notationSystem}
                  onChange={(e) => setNotationSystem(e.target.value as NotationSystem)}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
                >
                  <option value="both">ترکیبی (دو · C4)</option>
                  <option value="solfege">سلفژ هجایی (دو، ر، می، فا...)</option>
                  <option value="letter">الفبای بین‌المللی (C, D, E, F...)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-goal"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  هدف تمرین روزانه (دقیقه): <span className="font-mono-nums">{dailyGoalMinutes}</span>
                </label>
                <input
                  id="onboarding-goal"
                  type="number"
                  min={5}
                  max={240}
                  value={dailyGoalMinutes}
                  onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                  className="w-full text-sm font-mono-nums bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="onboarding-pitch"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  فرکانس مرجع نت A4 (هرتز): <span className="font-mono-nums">{referencePitchHz} Hz</span>
                </label>
                <input
                  id="onboarding-pitch"
                  type="range"
                  min={415}
                  max={466}
                  step={1}
                  value={referencePitchHz}
                  onChange={(e) => setReferencePitchHz(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
                <div className="flex justify-between text-[11px] font-mono-nums text-slate-500 dark:text-slate-400" dir="ltr">
                  <span>415 Hz (Baroque)</span>
                  <span>440 Hz (ISO Standard)</span>
                  <span>442–444 Hz (Orchestral)</span>
                </div>
              </div>
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg px-4 py-3"
              >
                {errorMsg}
              </p>
            )}

            <div className="pt-1 flex items-center justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <span>ثبت مشخصات و ورود به برنامه</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};
