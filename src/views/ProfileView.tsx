import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  HardDrive,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Upload,
} from 'lucide-react';
import { getInstrumentLabel, INSTRUMENT_GROUPS } from '../music/instruments';
import { DEFAULT_AVATAR_URL, processAvatarFileToDataUrl } from '../utils/avatarImage';
import type {
  ClefType,
  InstrumentType,
  NotationSystem,
  SkillLevel,
  ThemeMode,
  UserProfile,
} from '../types/music';

interface ProfileViewProps {
  profile: UserProfile;
  onSaveSettings: (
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
  onExportBackupJson: () => void;
  onImportBackupJson: (rawJson: string) => { ok: boolean; message: string };
  onResetWorkspace: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  onSaveSettings,
  onToggleTheme,
  onExportBackupJson,
  onImportBackupJson,
  onResetWorkspace,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(profile.avatarDataUrl);
  const [instrument, setInstrument] = useState<InstrumentType>(profile.instrument);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>(profile.skillLevel);
  const [preferredClef, setPreferredClef] = useState<ClefType>(profile.preferredClef);
  const [notationSystem, setNotationSystem] = useState<NotationSystem>(profile.notationSystem);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(profile.dailyGoalMinutes);
  const [referencePitchHz, setReferencePitchHz] = useState<number>(profile.referencePitchHz);
  const [theme, setTheme] = useState<ThemeMode>(profile.theme);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [backupBanner, setBackupBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setAvatarDataUrl(profile.avatarDataUrl);
    setInstrument(profile.instrument);
    setSkillLevel(profile.skillLevel);
    setPreferredClef(profile.preferredClef);
    setNotationSystem(profile.notationSystem);
    setDailyGoalMinutes(profile.dailyGoalMinutes);
    setReferencePitchHz(profile.referencePitchHz);
    setTheme(profile.theme);
  }, [profile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const processed = await processAvatarFileToDataUrl(file);
      setAvatarDataUrl(processed);
      onSaveSettings({
        displayName: displayName.trim() || 'هنرجوی موسیقی',
        avatarDataUrl: processed,
        instrument,
        skillLevel,
        preferredClef,
        notationSystem,
        dailyGoalMinutes,
        referencePitchHz,
        theme,
      });
      setSavedBanner('تصویر پروفایل با موفقیت به‌روزرسانی شد.');
    } catch (err) {
      setBackupBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'بارگذاری تصویر ناموفق بود.',
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedBanner(null);
    onSaveSettings({
      displayName: displayName.trim() || 'هنرجوی موسیقی',
      avatarDataUrl,
      instrument,
      skillLevel,
      preferredClef,
      notationSystem,
      dailyGoalMinutes,
      referencePitchHz,
      theme,
    });
    setSavedBanner('تنظیمات پروفایل و پارامترهای آکوستیک با موفقیت ذخیره شدند.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setBackupBanner({ ok: false, text: 'حجم فایل پشتیبان نباید بیش از ۵ مگابایت باشد.' });
      return;
    }
    try {
      const content = await file.text();
      const result = onImportBackupJson(content);
      setBackupBanner({ ok: result.ok, text: result.message });
    } catch {
      setBackupBanner({ ok: false, text: 'خواندن فایل انتخاب‌شده ناموفق بود.' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
          پروفایل هنرجو و تنظیمات تخصصی
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          شخصی‌سازی ساز، خط حامل، سیستم نام‌گذاری نت‌ها، فرکانس کوک مرجع، تم ظاهری و پشتیبان‌گیری محلی
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-4">
              <img
                src={avatarDataUrl || DEFAULT_AVATAR_URL}
                alt="نشان پروفایل TARA NOTE"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {profile.displayName}
                </h2>
                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium truncate mt-0.5">
                  ساز: {getInstrumentLabel(profile.instrument)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <HardDrive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>ذخیره‌سازی خودکار در مرورگر</span>
                </p>
              </div>
            </div>

            <div>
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
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>تغییر تصویر پروفایل</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-lg p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">امتیاز کل</p>
                <p className="text-lg font-bold font-mono-nums text-slate-900 dark:text-slate-100">
                  {profile.xp} XP
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-lg p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">زنجیره روزانه</p>
                <p className="text-lg font-bold font-mono-nums text-slate-900 dark:text-slate-100">
                  {profile.streakDays} روز
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>بدون نیاز به ثبت‌نام؛ تمام پیشرفت شما روی همین دستگاه ذخیره می‌شود</span>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  type="button"
                  onClick={onExportBackupJson}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>خروجی فایل پشتیبان (JSON)</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>بازیابی از فایل پشتیبان</span>
                </button>

                {!confirmingReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>بازنشانی تاریخچه و پیشرفت</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-2">
                    <p className="text-xs font-medium text-rose-800 dark:text-rose-200 leading-relaxed">
                      آیا مطمئن هستید؟ تمامی دروس تکمیل‌شده، سوابق تمرین و امتیازها پاک می‌شوند.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetWorkspace();
                          setConfirmingReset(false);
                          setBackupBanner({
                            ok: true,
                            text: 'تمامی اطلاعات تمرینی با موفقیت به حالت اولیه بازنشانی شد.',
                          });
                        }}
                        className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                      >
                        تأیید و پاک‌سازی
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingReset(false)}
                        className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {backupBanner && (
                <p
                  className={`text-xs font-medium rounded-lg px-3 py-2 border ${
                    backupBanner.ok
                      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                      : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
                  }`}
                >
                  {backupBanner.text}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <img
              src="/src/assets/images/theory_acoustic_harmony_1795448706798.jpg"
              alt="دیاپازون و دفتر نت موسیقی"
              referrerPolicy="no-referrer"
              className="w-full h-44 object-cover"
            />
            <div className="p-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              تنظیم دقیق فرکانس مرجع (مانند ۴۴۰Hz یا ۴۴۲Hz برای ارکستر سمفونیک و ۴۱۵Hz برای موسیقی باروک) مستقیماً روی سنتز صدا و تیونر میکروفون اعمال می‌شود.
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              پیکربندی آموزشی و آکوستیک
            </h2>

            <button
              type="button"
              onClick={() => {
                const next = theme === 'dark' ? 'light' : 'dark';
                setTheme(next);
                onToggleTheme(next);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              <span>{theme === 'dark' ? 'حالت روز (Light)' : 'حالت شب (Dark)'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                نام هنرجو
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                ساز اصلی (ایرانی و جهانی)
              </label>
              <select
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
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                سطح فعلی
              </label>
              <select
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
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                کلید پیش‌فرض نت‌خوانی
              </label>
              <select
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
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                سیستم نام‌گذاری نت‌ها
              </label>
              <select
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
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                هدف تمرین روزانه (دقیقه): <span className="font-mono-nums">{dailyGoalMinutes}</span>
              </label>
              <input
                type="number"
                min={5}
                max={240}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                className="w-full text-sm font-mono-nums bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                فرکانس مرجع نت A4 (هرتز): <span className="font-mono-nums">{referencePitchHz} Hz</span>
              </label>
              <input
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

          {savedBanner && (
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg px-4 py-3">
              {savedBanner}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>ذخیره تنظیمات</span>
          </button>
        </form>
      </div>
    </div>
  );
};
