import {
  CHORD_TYPES,
  formatNoteDisplay,
  INTERVALS,
  midiToNoteSpec,
  NATURAL_BASS_MIDI,
  NATURAL_TREBLE_MIDI,
} from './theory';
import type { NotationSystem, QuizCategory, SkillLevel } from '../types/music';

export interface LessonDemo {
  label: string;
  clef: 'treble' | 'bass';
  midis: number[];
  mode: 'melody' | 'chord';
}

export interface LessonCheckQuestion {
  prompt: string;
  clef?: 'treble' | 'bass';
  staffMidis?: number[];
  audioMidis?: number[];
  audioMode?: 'melody' | 'chord';
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CurriculumLesson {
  id: string;
  moduleId: string;
  moduleTitle: string;
  order: number;
  level: SkillLevel;
  title: string;
  summary: string;
  durationMinutes: number;
  sections: Array<{
    heading: string;
    body: string;
    keyTakeaway: string;
  }>;
  demos: LessonDemo[];
  checks: LessonCheckQuestion[];
}

export const CURRICULUM_LESSONS: CurriculumLesson[] = [
  {
    id: 'lesson_01_staff_treble',
    moduleId: 'mod_foundations',
    moduleTitle: 'فصل اول: الفبای خط حامل',
    order: 1,
    level: 'beginner',
    title: 'خطوط حامل و کلید سُل (Treble Clef)',
    summary: 'آشنایی با ۵ خط و ۴ فضای حامل، جایگاه نت سل (G4) و خواندن نت‌های پایه از دو وسط تا فای بالا.',
    durationMinutes: 10,
    sections: [
      {
        heading: 'ساختار پنج خط حامل',
        body: 'خط حامل موسیقی از ۵ خط افقی موازی و ۴ فضای بین آن‌ها تشکیل شده است که همیشه از پایین به بالا شماره‌گذاری می‌شوند (خط اول پایین‌ترین خط و خط پنجم بالاترین خط است). هر چه نت بالاتر قرار بگیرد، صدای آن زیرتر (فرکانس بیشتر) است.',
        keyTakeaway: 'ترتیب نت‌ها روی خطوط و فضاها پله‌به‌پله است: خط، فضا، خط، فضا.',
      },
      {
        heading: 'کلید سل (G Clef) چه می‌کند؟',
        body: 'کلید سل در ابتدای خط حامل قرار می‌گیرد و حلقه مرکزی آن دور خط دوم می‌چرخد. این یعنی هر نتی که روی خط دوم نوشته شود «سل ۴» (G4 = 392Hz) است. از روی این نقطه مرجع، بقیه نت‌ها را بالا یا پایین می‌شماریم.',
        keyTakeaway: 'خطوط کلید سل از پایین به بالا: می (E4)، سل (G4)، سی (B4)، ر (D5)، فا (F5). فضاها: فا، لا، دو، می.',
      },
      {
        heading: 'دو وسط (Middle C / C4) و خطوط اضافه',
        body: 'وقتی نتی زیر خط اول (می) قرار می‌گیرد، روی فضای زیر خط اول «ر» (D4) و سپس روی یک خط کوتاه اضافه در پایین «دو وسط» (C4 = 261.6Hz) نوشته می‌شود.',
        keyTakeaway: 'دو وسط روی اولین خط اضافه پایین کلید سل قرار دارد.',
      },
    ],
    demos: [
      { label: 'پنج نت روی خطوط کلید سل (E4-G4-B4-D5-F5)', clef: 'treble', midis: [64, 67, 71, 74, 77], mode: 'melody' },
      { label: 'چهار نت فضاهای کلید سل (F4-A4-C5-E5)', clef: 'treble', midis: [65, 69, 72, 76], mode: 'melody' },
      { label: 'گام دو ماژور از دو وسط تا دو بالا', clef: 'treble', midis: [60, 62, 64, 65, 67, 69, 71, 72], mode: 'melody' },
    ],
    checks: [
      {
        prompt: 'نت قرار گرفته روی خط دوم کلید سل کدام نت است؟',
        clef: 'treble',
        staffMidis: [67],
        options: ['می (E4)', 'سل (G4)', 'لا (A4)', 'دو (C5)'],
        correctIndex: 1,
        explanation: 'حلقه کلید سل دور خط دوم می‌چرخد و نام آن خط را سل (G4) تعیین می‌کند.',
      },
      {
        prompt: 'این نت در کدام فضا قرار دارد و نام آن چیست؟',
        clef: 'treble',
        staffMidis: [72],
        options: ['دو (C5) در فضای سوم', 'لا (A4) در فضای دوم', 'فا (F4) در فضای اول', 'ر (D5) روی خط چهارم'],
        correctIndex: 0,
        explanation: 'فضاهای کلید سل از پایین به بالا عبارتند از: فا (۱)، لا (۲)، دو (۳)، می (۴).',
      },
      {
        prompt: 'نت دو وسط (C4) در کلید سل کجا نوشته می‌شود؟',
        clef: 'treble',
        staffMidis: [60],
        options: ['روی خط اول', 'در فضای اول', 'روی اولین خط اضافه پایین حامل', 'روی خط سوم'],
        correctIndex: 2,
        explanation: 'دو وسط یک پله پایین‌تر از ر (فضای زیر خط اول) و روی اولین خط اضافه پایین قرار می‌گیرد.',
      },
    ],
  },
  {
    id: 'lesson_02_bass_grand',
    moduleId: 'mod_foundations',
    moduleTitle: 'فصل اول: الفبای خط حامل',
    order: 2,
    level: 'beginner',
    title: 'کلید فا (Bass Clef) و پیوند دو خط حامل',
    summary: 'خواندن نت‌های بم دست چپ پیانو، سازهای باس و آواز بم با کلید فا روی خط چهارم.',
    durationMinutes: 12,
    sections: [
      {
        heading: 'کلید فا روی خط چهارم (F Clef)',
        body: 'کلید فا برای صداهای بم طراحی شده است. دو نقطه این کلید خط چهارم را در بر می‌گیرند و آن را به نت «فا ۳» (F3) تبدیل می‌کنند. تمام نت‌های کلید فا یک اکتاو و اندی پایین‌تر از جایگاه مشابه در کلید سل هستند.',
        keyTakeaway: 'خطوط کلید فا از پایین به بالا: سل (G2)، سی (B2)، ر (D3)، فا (F3)، لا (A3).',
      },
      {
        heading: 'ارتباط کلید فا و کلید سل (Grand Staff)',
        body: 'در پارتیتور پیانو، خط حامل بالا (کلید سل) و پایین (کلید فا) توسط یک آکولاد به هم وصل می‌شوند. نت «دو وسط» (C4) دقیقاً پل ارتباطی بین این دو است: یک خط اضافه پایین کلید سل و یک خط اضافه بالای کلید فا!',
        keyTakeaway: 'فضاهای کلید فا از پایین به بالا: لا (A2)، دو (C3)، می (E3)، سل (G3).',
      },
    ],
    demos: [
      { label: 'خطوط کلید فا (G2-B2-D3-F3-A3)', clef: 'bass', midis: [43, 47, 50, 53, 57], mode: 'melody' },
      { label: 'از دو بم تا دو وسط در کلید فا (C3 تا C4)', clef: 'bass', midis: [48, 50, 52, 53, 55, 57, 59, 60], mode: 'melody' },
    ],
    checks: [
      {
        prompt: 'دو نقطه کلید فا کدام خط را مشخص می‌کنند؟',
        clef: 'bass',
        staffMidis: [53],
        options: ['خط دوم (سل)', 'خط چهارم (فا ۳)', 'خط سوم (ر ۳)', 'خط پنجم (لا ۳)'],
        correctIndex: 1,
        explanation: 'دو نقطه کلید فا در بالا و پایین خط چهارم قرار می‌گیرند و نت F3 را نشان می‌دهند.',
      },
      {
        prompt: 'نت نمایش داده‌شده در کلید فا چیست؟',
        clef: 'bass',
        staffMidis: [48],
        options: ['دو (C3) در فضای دوم', 'می (E3) در فضای سوم', 'سل (G2) روی خط اول', 'دو وسط (C4)'],
        correctIndex: 0,
        explanation: 'فضای دوم از پایین در کلید فا نت دو ۳ (C3) است.',
      },
    ],
  },
  {
    id: 'lesson_03_rhythm_meters',
    moduleId: 'mod_rhythm',
    moduleTitle: 'فصل دوم: دیرند و ریتم',
    order: 3,
    level: 'beginner',
    title: 'دیرند نت‌ها، سکوت‌ها و میزان‌نما (Time Signatures)',
    summary: 'درک ریاضی کشش زمانی نت گرد، سفید، سیاه، چنگ و نحوه شمارش میزان‌های ۴/۴ و ۳/۴.',
    durationMinutes: 12,
    sections: [
      {
        heading: 'سلسله‌مراتب کشش نت‌ها',
        body: 'در میزان‌نمای ۴/۴، نت گرد (Whole) ۴ ضرب کامل کشش دارد. نت سفید (Half) ۲ ضرب، نت سیاه (Quarter) ۱ ضرب، نت چنگ (Eighth) نیم ضرب و نت دولاچنگ یک‌چهارم ضرب است. هر نت دقیقاً نصف نت قبلی خود کشیده می‌شود.',
        keyTakeaway: '۱ گرد = ۲ سفید = ۴ سیاه = ۸ چنگ = ۱۶ دولاچنگ.',
      },
      {
        heading: 'نقطه (Dot) و میزان‌نما',
        body: 'نقطه‌ای که سمت راست نت قرار می‌گیرد، نصف ارزش زمانی آن نت را به خودش اضافه می‌کند (مثلاً سفید نقطه‌دار = ۲ + ۱ = ۳ ضرب). در میزان‌نما، عدد بالا تعداد ضرب در هر میزان و عدد پایین نوع نت واحد هر ضرب را نشان می‌دهد (۴ یعنی نت سیاه).',
        keyTakeaway: 'میزان‌نمای ۳/۴ یعنی در هر میزان معادل ۳ نت سیاه زمان داریم.',
      },
    ],
    demos: [
      { label: 'شنیدن ۴ ضرب سیاه در ریتم یکنواخت', clef: 'treble', midis: [60, 60, 60, 60], mode: 'melody' },
    ],
    checks: [
      {
        prompt: 'در میزان ۴/۴، یک نت سفید نقطه‌دار چند ضرب کشش دارد؟',
        options: ['۲ ضرب', '۳ ضرب', '۴ ضرب', '۱.۵ ضرب'],
        correctIndex: 1,
        explanation: 'نت سفید ۲ ضرب است و نقطه نصف آن (۱ ضرب) را اضافه می‌کند؛ مجموعاً ۳ ضرب.',
      },
      {
        prompt: 'در میزان‌نمای ۳/۴ چند نت چنگ یک میزان کامل را پر می‌کنند؟',
        options: ['۳ چنگ', '۴ چنگ', '۶ چنگ', '۸ چنگ'],
        correctIndex: 2,
        explanation: 'هر ضرب سیاه برابر ۲ چنگ است؛ پس ۳ ضرب برابر ۶ نت چنگ می‌شود.',
      },
    ],
  },
  {
    id: 'lesson_04_accidentals',
    moduleId: 'mod_foundations',
    moduleTitle: 'فصل اول: الفبای خط حامل',
    order: 4,
    level: 'beginner',
    title: 'علامت‌های تغییر دهنده: دیز (♯)، بمل (♭) و بکار (♮)',
    summary: 'آشنایی با نیم‌پرده‌ها، کلیدهای سیاه پیانو و اثر علامت عرضی در طول یک میزان.',
    durationMinutes: 10,
    sections: [
      {
        heading: 'نیم‌پرده و علامت‌های دیز و بمل',
        body: 'کوچک‌ترین فاصله در موسیقی کلاسیک غربی «نیم‌پرده» (Semitone) است. علامت دیز (♯) نت را یک نیم‌پرده زیرتر (سمت راست پیانو) و علامت بمل (♭) نت را یک نیم‌پرده بم‌تر (سمت چپ پیانو) می‌کند.',
        keyTakeaway: 'F♯ و G♭ روی یک کلید فیزیکی قرار دارند که به این حالت «انارمونیک» (هم‌صدا) می‌گویند.',
      },
      {
        heading: 'بکار (♮) و قانون میزان',
        body: 'علامت عرضی (Accidental) که وسط میزان جلوی یک نت می‌آید، فقط تا پایان همان میزان و برای همان ارتفاع صدا معتبر است و خط میزان اثر آن را خنثی می‌کند. علامت بکار (♮) اثر دیز یا بمل قبلی را فوراً لغو می‌کند.',
        keyTakeaway: 'خط میزان تمام علامت‌های تغییر دهنده عرضی را ریست می‌کند.',
      },
    ],
    demos: [
      { label: 'مقایسه فا (F4) و فا دیز (F♯4)', clef: 'treble', midis: [65, 66], mode: 'melody' },
      { label: 'حرکت کروماتیک نیم‌پرده به نیم‌پرده', clef: 'treble', midis: [60, 61, 62, 63, 64], mode: 'melody' },
    ],
    checks: [
      {
        prompt: 'اگر نت می (E4) دارای علامت بمل (♭) شود، صدا چه تغییری می‌کند؟',
        clef: 'treble',
        staffMidis: [63],
        options: ['یک نیم‌پرده زیرتر می‌شود', 'یک نیم‌پرده بم‌تر می‌شود', 'یک پرده کامل بم‌تر می‌شود', 'تغییری نمی‌کند'],
        correctIndex: 1,
        explanation: 'علامت بمل همواره ارتفاع نت را یک نیم‌پرده کاهش (بم‌تر) می‌دهد.',
      },
      {
        prompt: 'تأثیر یک علامت دیز عرضی تا کجا ادامه دارد؟',
        options: ['تا پایان قطعه', 'فقط برای همان یک نت', 'تا پایان همان میزان', 'تا کلید بعدی'],
        correctIndex: 2,
        explanation: 'علامت عرضی روی همان خط یا فضا تا پایان همان میزان باقی می‌ماند.',
      },
    ],
  },
  {
    id: 'lesson_05_scales',
    moduleId: 'mod_harmony',
    moduleTitle: 'فصل سوم: گام‌ها و دایره پنجم‌ها',
    order: 5,
    level: 'intermediate',
    title: 'ساختار گام ماژور و مینور و سرکلیدها',
    summary: 'فرمول پرده و نیم‌پرده گام ماژور، مینور تئوریک، مینور هارمونیک و درک گام‌های هم‌نام و نسبی.',
    durationMinutes: 15,
    sections: [
      {
        heading: 'فرمول طلایی گام ماژور',
        body: 'هر گام ماژور از الگوی ثابت فواصل «پرده - پرده - نیم‌پرده - پرده - پرده - پرده - نیم‌پرده» (W-W-H-W-W-W-H) پیروی می‌کند. بین نت‌های می-فا (E-F) و سی-دو (B-C) به‌طور طبیعی نیم‌پرده وجود دارد؛ به همین دلیل گام دو ماژور نیازی به دیز یا بمل ندارد.',
        keyTakeaway: 'در هر گام ماژور، نیم‌پرده‌ها بین درجات ۳-۴ و ۷-۸ هستند.',
      },
      {
        heading: 'گام مینور نسبی (Relative Minor)',
        body: 'هر گام ماژور یک گام مینور نسبی دارد که سرکلید دقیقاً یکسانی با آن دارد و از درجه ششم گام ماژور (یا ۳ نیم‌پرده پایین‌تر) شروع می‌شود. برای مثال، مینور نسبی دو ماژور، «لا مینور» (A Minor) است.',
        keyTakeaway: 'در مینور هارمونیک، درجه هفتم یک نیم‌پرده بالا می‌رود تا نت محسوس بسازد.',
      },
    ],
    demos: [
      { label: 'گام سل ماژور (دارای F♯)', clef: 'treble', midis: [67, 69, 71, 72, 74, 76, 78, 79], mode: 'melody' },
      { label: 'گام لا مینور هارمونیک (با G♯)', clef: 'treble', midis: [57, 59, 60, 62, 64, 65, 68, 69], mode: 'melody' },
    ],
    checks: [
      {
        prompt: 'در گام سل ماژور، برای حفظ الگوی گام ماژور کدام نت باید دیز شود؟',
        options: ['دو دیز (C♯)', 'فا دیز (F♯)', 'سل دیز (G♯)', 'ر دیز (D♯)'],
        correctIndex: 1,
        explanation: 'درجه هفتم گام سل ماژور نت فا است که برای ایجاد نیم‌پرده با سل (درجه ۸) باید F♯ شود.',
      },
      {
        prompt: 'مینور نسبی گام دو ماژور کدام است؟',
        options: ['دو مینور', 'می مینور', 'لا مینور', 'ر مینور'],
        correctIndex: 2,
        explanation: 'درجه ششم گام دو ماژور نت لا (A) است؛ بنابراین لا مینور و دو ماژور هر دو بدون دیز و بمل هستند.',
      },
    ],
  },
  {
    id: 'lesson_06_intervals',
    moduleId: 'mod_harmony',
    moduleTitle: 'فصل سوم: گام‌ها و دایره پنجم‌ها',
    order: 6,
    level: 'intermediate',
    title: 'فواصل موسیقی (Intervals) و تشخیص شنیداری آن‌ها',
    summary: 'شناخت دقیق فاصله‌های درست، بزرگ، کوچک، افزوده و کاسته از دوم کوچک تا اکتاو.',
    durationMinutes: 15,
    sections: [
      {
        heading: 'تعداد حروف و کیفیت فاصله',
        body: 'نام عددی فاصله با شمارش نام نت‌ها (از مبدا تا مقصد به‌صورت فراگیر) به‌دست می‌آید (مثلاً دو تا می = ۳ نت = فاصله سوم). اما کیفیت فاصله (درست، بزرگ، کوچک، افزوده، کاسته) با شمارش دقیق تعداد نیم‌پرده‌ها مشخص می‌شود.',
        keyTakeaway: 'سوم بزرگ = ۴ نیم‌پرده؛ سوم کوچک = ۳ نیم‌پرده؛ پنجم درست = ۷ نیم‌پرده.',
      },
      {
        heading: 'مطبوعیت (Consonance) و نامطبوعیت (Dissonance)',
        body: 'فاصله‌های یکم، چهارم درست، پنجم درست و اکتاو «مطبوع کامل» هستند. سوم‌ها و ششم‌های بزرگ و کوچک «مطبوع ناکامل» و گرم هستند. دوم‌ها، هفتم‌ها و ترایتون (۶ نیم‌پرده) ایجاد کشش و تنش می‌کنند.',
        keyTakeaway: 'فاصله چهارم درست ۵ نیم‌پرده و پنجم درست ۷ نیم‌پرده دارد.',
      },
    ],
    demos: [
      { label: 'فاصله سوم بزرگ (C4 تا E4) و سوم کوچک (C4 تا E♭4)', clef: 'treble', midis: [60, 64], mode: 'melody' },
      { label: 'فاصله پنجم درست هارمونیک (C4 + G4)', clef: 'treble', midis: [60, 67], mode: 'chord' },
    ],
    checks: [
      {
        prompt: 'فاصله شنیده‌شده (C4 به G4) چند نیم‌پرده دارد و چه نام دارد؟',
        audioMidis: [60, 67],
        audioMode: 'melody',
        options: ['۵ نیم‌پرده · چهارم درست', '۷ نیم‌پرده · پنجم درست', '۴ نیم‌پرده · سوم بزرگ', '۱۲ نیم‌پرده · اکتاو'],
        correctIndex: 1,
        explanation: 'از C4 تا G4 دقیقاً ۷ نیم‌پرده فاصله است که فاصله پنجم درست (P5) را می‌سازد.',
      },
      {
        prompt: 'فاصله سوم کوچک چند نیم‌پرده است؟',
        options: ['۲ نیم‌پرده', '۳ نیم‌پرده', '۴ نیم‌پرده', '۵ نیم‌پرده'],
        correctIndex: 1,
        explanation: 'سوم کوچک (مانند A تا C یا C تا E♭) دارای ۳ نیم‌پرده است.',
      },
    ],
  },
  {
    id: 'lesson_07_chords_harmony',
    moduleId: 'mod_advanced',
    moduleTitle: 'فصل چهارم: آکوردها و هارمونی پیشرفته',
    order: 7,
    level: 'advanced',
    title: 'آکوردهای سه‌صدایی، معکوس‌ها و آکوردهای هفتم',
    summary: 'ساخت آکوردهای ماژور، مینور، کاسته، افزوده، هفتم نمایان (G7) و توالی کادانس‌ها.',
    durationMinutes: 18,
    sections: [
      {
        heading: 'ساختار آکوردهای سه‌صدایی (Triads)',
        body: 'آکورد سه‌صدایی از روی هم قرار گرفتن دو فاصله سوم ساخته می‌شود: پایه (Root)، سوم (Third) و پنجم (Fifth). آکورد ماژور از ترکیب [سوم بزرگ + سوم کوچک] (۰-۴-۷) و آکورد مینور از [سوم کوچک + سوم بزرگ] (۰-۳-۷) تشکیل می‌شود.',
        keyTakeaway: 'تغییر یک نیم‌پرده روی نت سوم، آکورد را از ماژور به مینور تبدیل می‌کند.',
      },
      {
        heading: 'آکورد هفتم نمایان (Dominant 7th) و حل تنش',
        body: 'اگر روی آکورد ماژور درجه پنجم گام (مثلاً G در گام دو ماژور) یک سوم کوچک دیگر اضافه کنیم (نت F)، آکورد G7 ساخته می‌شود (۰-۴-۷-۱۰). این آکورد به دلیل داشتن فاصله ترایتون بین B و F میل شدیدی به حل شدن روی آکورد تونیک (C Major) دارد.',
        keyTakeaway: 'توالی V7 → I (کادانس کامل) قوی‌ترین حس پایان در موسیقی کلاسیک و پاپ است.',
      },
    ],
    demos: [
      { label: 'آکورد دو ماژور (C-E-G)', clef: 'treble', midis: [60, 64, 67], mode: 'chord' },
      { label: 'آکورد دو مینور (C-E♭-G)', clef: 'treble', midis: [60, 63, 67], mode: 'chord' },
      { label: 'آکورد هفتم نمایان G7 و حل به C', clef: 'treble', midis: [55, 59, 62, 65], mode: 'chord' },
    ],
    checks: [
      {
        prompt: 'فرمول نیم‌پرده‌ای آکورد سه‌صدایی ماژور نسبت به نت پایه کدام است؟',
        audioMidis: [60, 64, 67],
        audioMode: 'chord',
        options: ['۰ - ۳ - ۷', '۰ - ۴ - ۷', '۰ - ۳ - ۶', '۰ - ۴ - ۸'],
        correctIndex: 1,
        explanation: 'آکورد ماژور شامل پایه (۰)، سوم بزرگ (۴ نیم‌پرده) و پنجم درست (۷ نیم‌پرده) است.',
      },
      {
        prompt: 'کدام فاصله در آکورد هفتم نمایان (Dominant 7th) بیشترین کشش برای حل‌شدن را ایجاد می‌کند؟',
        options: ['پنجم درست', 'اکتاو', 'ترایتون بین سوم و هفتم', 'سوم بزرگ'],
        correctIndex: 2,
        explanation: 'فاصله ۶ نیم‌پرده‌ای (ترایتون) بین سوم آکورد (B) و هفتم کوچک (F) تنش اصلی V7 است.',
      },
    ],
  },
];

export interface QuizQuestionItem {
  id: string;
  signature?: string;
  difficultyTier?: 1 | 2 | 3;
  points?: number;
  topicKey: string;
  topicLabel: string;
  itemType: 'note' | 'interval' | 'chord' | 'rhythm' | 'theory';
  clef: 'treble' | 'bass' | 'rhythm' | 'theory';
  prompt: string;
  staffMidis?: number[];
  audioMidis?: number[];
  audioMode?: 'melody' | 'chord';
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ExamStageConfig {
  stageNumber: number;
  title: string;
  subtitle: string;
  level: SkillLevel;
  questionCount: number;
  passThreshold: number;
  basePointsPerQuestion: number;
  topics: string[];
}

export const EXAM_STAGES: ExamStageConfig[] = [
  {
    stageNumber: 1,
    title: 'مرحله ۱: مبانی خط حامل و نت‌خوانی پایه',
    subtitle: 'کلید سُل و فا، نت‌های روی خطوط و بین خطوط، دیرندهای پایه و میزان ساده',
    level: 'beginner',
    questionCount: 8,
    passThreshold: 70,
    basePointsPerQuestion: 10,
    topics: ['خطوط و فضاهای حامل', 'دو وسط (C4)', 'نت سفید و سیاه', 'میزان ۴/۴ و ۳/۴'],
  },
  {
    stageNumber: 2,
    title: 'مرحله ۲: تسلط بر دو کلید و علائم تغییر دهنده',
    subtitle: 'نت‌خوانی کلید فا و سُل، خطوط اضافه، دیز (♯)، بمل (♭)، بکار و انارمونیک',
    level: 'beginner',
    questionCount: 10,
    passThreshold: 75,
    basePointsPerQuestion: 12,
    topics: ['کلید فا (Bass Clef)', 'خطوط اضافه', 'دیز، بمل و بکار', 'نت‌های نقطه‌دار'],
  },
  {
    stageNumber: 3,
    title: 'مرحله ۳: ریتم پیشرفته و فواصل پایه',
    subtitle: 'تشخیص فواصل ملودیک و روی خط حامل، میزان ترکیبی ۶/۸ و شمارش سنکوپ',
    level: 'intermediate',
    questionCount: 10,
    passThreshold: 75,
    basePointsPerQuestion: 15,
    topics: ['سوم بزرگ و کوچک', 'چهارم و پنجم درست', 'میزان ۶/۸ و ۲/۴', 'سنکوپ و تریوله'],
  },
  {
    stageNumber: 4,
    title: 'مرحله ۴: گام‌ها، سرکلیدها و دایره پنجم‌ها',
    subtitle: 'ساختار گام ماژور و مینور (طبیعی و هارمونیک)، مینور نسبی و سرکلید تمام گام‌ها',
    level: 'intermediate',
    questionCount: 12,
    passThreshold: 75,
    basePointsPerQuestion: 18,
    topics: ['فرمول گام ماژور', 'مینور هارمونیک', 'سرکلید دیز و بمل', 'دایره پنجم‌ها'],
  },
  {
    stageNumber: 5,
    title: 'مرحله ۵: تربیت شنوایی و آکوردشناسی حرفه‌ای',
    subtitle: 'فواصل دوازده‌گانه (از جمله ترایتون و هفتم‌ها) و آکوردهای سه‌صدایی و هفتم',
    level: 'advanced',
    questionCount: 12,
    passThreshold: 80,
    basePointsPerQuestion: 22,
    topics: ['فواصل نامطبوع و ترایتون', 'ماژور و مینور و کاسته', 'افزوده و معکوس‌ها', 'آکورد هفتم نمایان'],
  },
  {
    stageNumber: 6,
    title: 'مرحله ۶: ارزیابی جامع هارمونی، آکوستیک و تئوری پیشرفته',
    subtitle: 'کادانس‌ها، درجات هارمونیک، دینامیک و تمپو، آکوستیک و فواصل ربع‌پرده ایرانی',
    level: 'advanced',
    questionCount: 15,
    passThreshold: 80,
    basePointsPerQuestion: 25,
    topics: ['کادانس کامل و فریبنده', 'درجات هارمونیک گام', 'علائم بیان و تمپو', 'کوک و موسیقی دستگاهی'],
  },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface CuratedQuestionTemplate {
  signature: string;
  minStage: number;
  maxStage: number;
  tier: 1 | 2 | 3;
  topicKey: string;
  topicLabel: string;
  itemType: 'rhythm' | 'theory';
  clef: 'rhythm' | 'theory';
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

const CURATED_EXAM_BANK: CuratedQuestionTemplate[] = [
  // Stage 1-2 Foundations
  {
    signature: 'cur_staff_lines_count',
    minStage: 1,
    maxStage: 2,
    tier: 1,
    topicKey: 'staff_structure',
    topicLabel: 'ساختار خط حامل',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'در خط حامل استاندارد موسیقی، خطوط و فضاها چگونه شماره‌گذاری می‌شوند؟',
    options: ['از پایین به بالا (۵ خط و ۴ فضا)', 'از بالا به پایین (۵ خط و ۴ فضا)', 'از وسط به طرفین', 'از چپ به راست'],
    correctAnswer: 'از پایین به بالا (۵ خط و ۴ فضا)',
    explanation: 'خط اول همیشه پایین‌ترین خط حامل است و خطوط تا خط پنجم به سمت بالا شمرده می‌شوند.',
  },
  {
    signature: 'cur_treble_anchor',
    minStage: 1,
    maxStage: 2,
    tier: 1,
    topicKey: 'treble_clef_g4',
    topicLabel: 'کلید سل (G4)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'حلقه مرکزی کلید سُل روی کدام خط حامل قرار می‌گیرد و چه نتی را تعریف می‌کند؟',
    options: ['خط دوم · نت سل ۴ (G4)', 'خط اول · نت می ۴ (E4)', 'خط سوم · نت سی ۴ (B4)', 'خط چهارم · نت ر ۵ (D5)'],
    correctAnswer: 'خط دوم · نت سل ۴ (G4)',
    explanation: 'کلید سل (G Clef) دور خط دوم می‌چرخد و ارتفاع این خط را نت سل ۴ تعیین می‌کند.',
  },
  {
    signature: 'cur_bass_anchor',
    minStage: 1,
    maxStage: 3,
    tier: 2,
    topicKey: 'bass_clef_f3',
    topicLabel: 'کلید فا (F3)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'دو نقطه در کلید فا (Bass Clef) کدام خط حامل را در بر می‌گیرند؟',
    options: ['خط چهارم · نت فا ۳ (F3)', 'خط دوم · نت سی ۲ (B2)', 'خط سوم · نت ر ۳ (D3)', 'خط پنجم · نت لا ۳ (A3)'],
    correctAnswer: 'خط چهارم · نت فا ۳ (F3)',
    explanation: 'کلید فا (F Clef) با دو نقطه در بالا و پایین خط چهارم، جایگاه نت F3 را مشخص می‌کند.',
  },
  {
    signature: 'cur_middle_c_bridge',
    minStage: 1,
    maxStage: 3,
    tier: 2,
    topicKey: 'middle_c',
    topicLabel: 'دو وسط (C4)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'جایگاه نت «دو وسط» (C4) در سیستم دو خط حامل (Grand Staff) چگونه است؟',
    options: [
      'یک خط اضافه پایین کلید سل و یک خط اضافه بالای کلید فا',
      'روی خط اول کلید سل و خط پنجم کلید فا',
      'در فضای اول کلید سل',
      'روی خط سوم کلید فا',
    ],
    correctAnswer: 'یک خط اضافه پایین کلید سل و یک خط اضافه بالای کلید فا',
    explanation: 'دو وسط دقیقاً پل بین کلید فا و کلید سل است و روی اولین خط اضافه بین این دو قرار می‌گیرد.',
  },
  {
    signature: 'cur_time_sig_4_4',
    minStage: 1,
    maxStage: 3,
    tier: 1,
    topicKey: 'time_sig_4_4',
    topicLabel: 'میزان‌نمای ۴/۴ و کشش نت',
    itemType: 'rhythm',
    clef: 'rhythm',
    prompt: 'در میزان ۴/۴، مجموع کشش دو نت چنگ و یک نت سفید چند ضرب است؟',
    options: ['۳ ضرب', '۲ ضرب', '۴ ضرب', '۲.۵ ضرب'],
    correctAnswer: '۳ ضرب',
    explanation: 'دو نت چنگ معادل ۱ ضرب و یک نت سفید معادل ۲ ضرب است؛ مجموعاً ۳ ضرب.',
  },
  {
    signature: 'cur_whole_to_eighths',
    minStage: 1,
    maxStage: 2,
    tier: 2,
    topicKey: 'note_values_ratio',
    topicLabel: 'نسبت دیرند نت‌ها',
    itemType: 'rhythm',
    clef: 'rhythm',
    prompt: 'کشش زمانی یک نت گرد (Whole Note) معادل چند نت چنگ (Eighth Note) است؟',
    options: ['۸ نت چنگ', '۴ نت چنگ', '۶ نت چنگ', '۱۶ نت چنگ'],
    correctAnswer: '۸ نت چنگ',
    explanation: 'نت گرد ۴ ضرب سیاه است و هر سیاه برابر ۲ چنگ است؛ پس ۱ گرد = ۸ چنگ.',
  },
  {
    signature: 'cur_rest_half_whole',
    minStage: 2,
    maxStage: 4,
    tier: 2,
    topicKey: 'music_rests',
    topicLabel: 'سکوت سفید و گرد',
    itemType: 'rhythm',
    clef: 'rhythm',
    prompt: 'تفاوت بصری سکوت گرد و سکوت سفید روی خط حامل چیست؟',
    options: [
      'سکوت گرد از زیر خط چهارم آویزان و سکوت سفید روی خط سوم قرار می‌گیرد',
      'سکوت گرد روی خط اول و سکوت سفید روی خط پنجم است',
      'هر دو شکل یکسانی دارند و فقط با عدد متمایز می‌شوند',
      'سکوت سفید زیر خط دوم آویزان می‌شود',
    ],
    correctAnswer: 'سکوت گرد از زیر خط چهارم آویزان و سکوت سفید روی خط سوم قرار می‌گیرد',
    explanation: 'سکوت گرد سنگین‌تر است و زیر خط چهارم آویزان می‌شود؛ سکوت سفید روی خط سوم می‌نشیند.',
  },
  {
    signature: 'cur_dotted_quarter',
    minStage: 2,
    maxStage: 4,
    tier: 2,
    topicKey: 'dotted_quarter',
    topicLabel: 'نت سیاه نقطه‌دار',
    itemType: 'rhythm',
    clef: 'rhythm',
    prompt: 'کشش یک نت سیاه نقطه‌دار برابر با چند نت چنگ است؟',
    options: ['۳ چنگ', '۲ چنگ', '۴ چنگ', '۱.۵ چنگ'],
    correctAnswer: '۳ چنگ',
    explanation: 'نت سیاه ۲ چنگ است و نقطه نصف ارزش آن (۱ چنگ) را اضافه می‌کند؛ مجموع ۳ چنگ.',
  },
  {
    signature: 'cur_accidental_measure',
    minStage: 2,
    maxStage: 4,
    tier: 2,
    topicKey: 'accidental_rule',
    topicLabel: 'قانون علامت عرضی در میزان',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'اگر وسط میزان جلوی یک نت علامت دیز (♯) بیاید، تأثیر آن تا کجا باقی می‌ماند؟',
    options: [
      'برای همان نت و هم‌ارتفاع آن تا پایان همان میزان',
      'فقط برای همان یک نت و نت بعدی خنثی است',
      'تا پایان کل قطعه موسیقی',
      'در تمام اکتاوها تا پایان خط',
    ],
    correctAnswer: 'برای همان نت و هم‌ارتفاع آن تا پایان همان میزان',
    explanation: 'علامت عرضی فقط تا خط میزان بعدی و در همان اکتاو معتبر است و پس از خط میزان خنثی می‌شود.',
  },
  {
    signature: 'cur_enharmonic_fsharp',
    minStage: 2,
    maxStage: 4,
    tier: 3,
    topicKey: 'enharmonic',
    topicLabel: 'نت‌های انارمونیک (هم‌صدا)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'نت هم‌صدای (انارمونیک) «فا دیز» (F♯) روی پیانو کدام است؟',
    options: ['سل بمل (G♭)', 'می بمل (E♭)', 'فا بمل (F♭)', 'سل دیز (G♯)'],
    correctAnswer: 'سل بمل (G♭)',
    explanation: 'فا دیز یک نیم‌پرده بالاتر از فا و سل بمل یک نیم‌پرده پایین‌تر از سل است؛ هر دو روی یک کلید قرار دارند.',
  },
  // Stage 3-4 Rhythm, Intervals, Scales
  {
    signature: 'cur_compound_6_8',
    minStage: 3,
    maxStage: 5,
    tier: 2,
    topicKey: 'compound_6_8',
    topicLabel: 'میزان ترکیبی ۶/۸',
    itemType: 'rhythm',
    clef: 'rhythm',
    prompt: 'میزان‌نمای ۶/۸ جزو کدام دسته از میزان‌هاست و ضرب اصلی آن کدام است؟',
    options: [
      'دوتایی ترکیبی · هر ضرب معادل یک سیاه نقطه‌دار',
      'ششتایی ساده · هر ضرب معادل یک سیاه',
      'سه‌تایی ساده · هر ضرب معادل یک سفید',
      'چهارضربی لنگ · هر ضرب معادل یک چنگ',
    ],
    correctAnswer: 'دوتایی ترکیبی · هر ضرب معادل یک سیاه نقطه‌دار',
    explanation: 'در ۶/۸ شش چنگ به دو گروه سه‌تایی تقسیم می‌شوند که هر گروه معادل یک سیاه نقطه‌دار (۳ چنگ) است.',
  },
  {
    signature: 'cur_triplet_meaning',
    minStage: 3,
    maxStage: 5,
    tier: 3,
    topicKey: 'triplet_rhythm',
    topicLabel: 'تریوله (سه بر دو)',
    itemType: 'rhythm',
    clef: 'rhythm',
    prompt: 'یک تریوله چنگ (۳ چنگ با نشان ۳) در میزان ۴/۴ جای چه مقدار زمان را می‌گیرد؟',
    options: ['یک ضرب (معادل ۲ چنگ یا ۱ سیاه)', 'یک‌ونیم ضرب', 'دو ضرب کامل', 'نیم ضرب'],
    correctAnswer: 'یک ضرب (معادل ۲ چنگ یا ۱ سیاه)',
    explanation: 'تریوله یعنی تقسیم زمانی که معمولاً به ۲ بخش تقسیم می‌شود (یک سیاه = ۲ چنگ) به ۳ بخش مساوی.',
  },
  {
    signature: 'cur_syncopation_def',
    minStage: 3,
    maxStage: 6,
    tier: 3,
    topicKey: 'syncopation',
    topicLabel: 'سنکوپ (Syncopation)',
    itemType: 'rhythm',
    clef: 'rhythm',
    prompt: 'مفهوم «سنکوپ» (ضدضرب) در ریتم موسیقی چیست؟',
    options: [
      'تاکید و کشش روی بخش ضعیف ضرب و ادامه آن به بخش قوی بعدی',
      'افزایش ناگهانی سرعت قطعه تا دو برابر',
      'سکوت کامل در ابتدای هر میزان',
      'تکرار منظم ضرب اول میزان با نت گرد',
    ],
    correctAnswer: 'تاکید و کشش روی بخش ضعیف ضرب و ادامه آن به بخش قوی بعدی',
    explanation: 'سنکوپ با جابه‌جایی تکیه از ضرب قوی به ضرب ضعیف یا بین‌ضرب، حس حرکت و کشش ریتمیک ایجاد می‌کند.',
  },
  {
    signature: 'cur_major_scale_formula',
    minStage: 3,
    maxStage: 5,
    tier: 1,
    topicKey: 'major_formula',
    topicLabel: 'الگوی گام ماژور',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'نیم‌پرده‌های طبیعی در هر گام ماژور بین کدام درجات گام قرار دارند؟',
    options: ['درجات ۳-۴ و ۷-۸', 'درجات ۱-۲ و ۵-۶', 'درجات ۲-۳ و ۶-۷', 'درجات ۴-۵ و ۶-۷'],
    correctAnswer: 'درجات ۳-۴ و ۷-۸',
    explanation: 'الگوی گام ماژور (W-W-H-W-W-W-H) همواره نیم‌پرده‌ها را بین درجات ۳ به ۴ و ۷ به ۸ قرار می‌دهد.',
  },
  {
    signature: 'cur_harmonic_minor_rule',
    minStage: 4,
    maxStage: 6,
    tier: 2,
    topicKey: 'harmonic_minor',
    topicLabel: 'گام مینور هارمونیک',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'گام مینور هارمونیک چه تفاوتی با مینور تئوریک (طبیعی) دارد؟',
    options: [
      'درجه هفتم یک نیم‌پرده بالا می‌رود (ایجاد فاصله ۱.۵ پرده بین ۶ و ۷)',
      'درجه ششم و هفتم هر دو نیم‌پرده پایین می‌آیند',
      'درجه سوم یک نیم‌پرده بالا می‌رود',
      'درجه چهارم نیم‌پرده بالا می‌رود',
    ],
    correctAnswer: 'درجه هفتم یک نیم‌پرده بالا می‌رود (ایجاد فاصله ۱.۵ پرده بین ۶ و ۷)',
    explanation: 'بالا بردن درجه هفتم در مینور هارمونیک نت محسوس (Leading Tone) می‌سازد و آکورد پنجم را ماژور می‌کند.',
  },
  {
    signature: 'cur_melodic_minor_rule',
    minStage: 4,
    maxStage: 6,
    tier: 3,
    topicKey: 'melodic_minor',
    topicLabel: 'گام مینور ملودیک',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'در گام مینور ملودیک کلاسیک، هنگام بالارفتن (صعودی) کدام درجات تغییر می‌کنند؟',
    options: [
      'درجات ششم و هفتم هر دو نیم‌پرده بالا می‌روند',
      'فقط درجه هفتم نیم‌پرده پایین می‌آید',
      'درجات دوم و سوم نیم‌پرده بالا می‌روند',
      'هیچ درجه‌ای تغییر نمی‌کند',
    ],
    correctAnswer: 'درجات ششم و هفتم هر دو نیم‌پرده بالا می‌روند',
    explanation: 'در مینور ملودیک صعودی درجات ۶ و ۷ بالا می‌روند تا فاصله ۱.۵ پرده‌ای حذف شود و در مسیر نزولی به مینور طبیعی برمی‌گردد.',
  },
  {
    signature: 'cur_order_of_sharps',
    minStage: 4,
    maxStage: 6,
    tier: 2,
    topicKey: 'order_of_sharps',
    topicLabel: 'ترتیب دیزها در سرکلید',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'ترتیب صحیح ورود علامت‌های دیز (♯) در سرکلید گام‌ها کدام است؟',
    options: ['F - C - G - D - A - E - B', 'B - E - A - D - G - C - F', 'C - G - D - A - E - B - F', 'F - B - E - A - D - G - C'],
    correctAnswer: 'F - C - G - D - A - E - B',
    explanation: 'دیزها به ترتیب پنجم درست بالا می‌روند: فا، دو، سل، ر، لا، می، سی (برعکس ترتیب بمل‌ها).',
  },
  {
    signature: 'cur_order_of_flats',
    minStage: 4,
    maxStage: 6,
    tier: 2,
    topicKey: 'order_of_flats',
    topicLabel: 'ترتیب بمل‌ها در سرکلید',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'ترتیب صحیح ورود علامت‌های بمل (♭) در سرکلید کدام است؟',
    options: ['B - E - A - D - G - C - F', 'F - C - G - D - A - E - B', 'E - B - A - D - G - C - F', 'A - D - G - C - F - B - E'],
    correctAnswer: 'B - E - A - D - G - C - F',
    explanation: 'بمل‌ها از سی بمل شروع شده و با فاصله چهارم درست بالا می‌روند: سی، می، لا، ر، سل، دو، فا.',
  },
  // Stage 5-6 Advanced Harmony, Cadences, Acoustics, Iranian Intervals
  {
    signature: 'cur_tritone_interval',
    minStage: 5,
    maxStage: 6,
    tier: 2,
    topicKey: 'tritone',
    topicLabel: 'فاصله ترایتون (TT)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'فاصله «ترایتون» (چهارم افزوده / پنجم کاسته) شامل چند پرده یا نیم‌پرده است؟',
    options: ['۳ پرده کامل (۶ نیم‌پرده)', '۲.۵ پرده (۵ نیم‌پرده)', '۳.۵ پرده (۷ نیم‌پرده)', '۴ پرده (۸ نیم‌پرده)'],
    correctAnswer: '۳ پرده کامل (۶ نیم‌پرده)',
    explanation: 'ترایتون دقیقاً اکتاو را به دو نیمه مساوی (۶ نیم‌پرده = ۳ پرده) تقسیم می‌کند و تنش اصلی آکورد V7 است.',
  },
  {
    signature: 'cur_chord_first_inversion',
    minStage: 5,
    maxStage: 6,
    tier: 2,
    topicKey: 'chord_inversion_1',
    topicLabel: 'معکوس اول آکورد سه‌صدایی',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'در معکوس اول (First Inversion) یک آکورد سه‌صدایی (مانند C/E)، کدام نت در باس (پایین‌ترین صدا) قرار می‌گیرد؟',
    options: ['سوم آکورد', 'پنجم آکورد', 'پایه آکورد', 'هفتم آکورد'],
    correctAnswer: 'سوم آکورد',
    explanation: 'در حالت پایه نت اول، در معکوس اول نت سوم (E در C/E) و در معکوس دوم نت پنجم در باس قرار می‌گیرد.',
  },
  {
    signature: 'cur_dom7_resolution',
    minStage: 5,
    maxStage: 6,
    tier: 2,
    topicKey: 'dom7_cadence',
    topicLabel: 'حل آکورد هفتم نمایان (V7)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'آکورد هفتم نمایان G7 در گام دو ماژور به‌طور طبیعی به کدام آکورد حل می‌شود؟',
    options: ['دو ماژور (C Major - I)', 'فا ماژور (F Major - IV)', 'ر مینور (Dm - ii)', 'لا ماژور (A Major)'],
    correctAnswer: 'دو ماژور (C Major - I)',
    explanation: 'نت B (سوم G7) به C و نت F (هفتم G7) به E حل می‌شوند تا کادانس کامل V7 → I شکل بگیرد.',
  },
  {
    signature: 'cur_deceptive_cadence',
    minStage: 5,
    maxStage: 6,
    tier: 3,
    topicKey: 'deceptive_cadence',
    topicLabel: 'کادانس فریبنده (Deceptive Cadence)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'کادانس فریبنده (Deceptive Cadence) به چه توالی آکوردی گفته می‌شود؟',
    options: ['V به vi (دومینانت به ساب‌مدیانت)', 'IV به I (کادانس پلاگال)', 'I به V (نیمه‌کادانس)', 'V به I (کادانس کامل)'],
    correctAnswer: 'V به vi (دومینانت به ساب‌مدیانت)',
    explanation: 'وقتی شنونده انتظار حل شدن آکورد V روی تونیک (I) را دارد اما قطعه به درجه ششم (vi) می‌رود، کادانس فریبنده رخ می‌دهد.',
  },
  {
    signature: 'cur_scale_degrees_names',
    minStage: 5,
    maxStage: 6,
    tier: 3,
    topicKey: 'scale_degrees',
    topicLabel: 'درجات هارمونیک گام',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'درجه چهارم و پنجم گام در هارمونی کلاسیک به ترتیب چه نام دارند؟',
    options: ['ساب‌دومینانت (IV) و دومینانت (V)', 'مدیانت (III) و تونیک (I)', 'سوپرتونیک (II) و محسوس (VII)', 'دومینانت (V) و ساب‌مدیانت (VI)'],
    correctAnswer: 'ساب‌دومینانت (IV) و دومینانت (V)',
    explanation: 'درجه اول تونیک، چهارم ساب‌دومینانت و پنجم دومینانت است که سه پایه اصلی هارمونی تنال هستند.',
  },
  {
    signature: 'cur_dynamics_order',
    minStage: 5,
    maxStage: 6,
    tier: 1,
    topicKey: 'dynamics_symbols',
    topicLabel: 'علائم شدت صدا (دینامیک)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'ترتیب صحیح علامت‌های شدت صدا از کمترین (بسیار ملایم) به بیشترین (بسیار قوی) کدام است؟',
    options: ['pp < p < mp < mf < f < ff', 'p < pp < mf < mp < ff < f', 'ff < f < mf < p < pp', 'mp < p < mf < ff < f'],
    correctAnswer: 'pp < p < mp < mf < f < ff',
    explanation: 'پیانیسیمو (pp)، پیانو (p)، متز پیانو (mp)، متز فورته (mf)، فورته (f) و فورتیسیمو (ff).',
  },
  {
    signature: 'cur_tempo_terms',
    minStage: 5,
    maxStage: 6,
    tier: 2,
    topicKey: 'tempo_markings',
    topicLabel: 'اصطلاحات سرعت (تمپو)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'کدام اصطلاح ایتالیایی سرعت متوسط و آرامِ قدم‌زدن (حدود ۷۶ تا ۱۰۸ BPM) را نشان می‌دهد؟',
    options: ['آندانته (Andante)', 'پرستو (Presto)', 'لارگو (Largo)', 'آلگرو (Allegro)'],
    correctAnswer: 'آندانته (Andante)',
    explanation: 'آندانته به معنای «با گام‌های آرام» سرعت متوسط است؛ لارگو بسیار کند و آلگرو/پرستو تند هستند.',
  },
  {
    signature: 'cur_a4_iso_standard',
    minStage: 4,
    maxStage: 6,
    tier: 1,
    topicKey: 'a4_standard',
    topicLabel: 'فرکانس استاندارد کوک A4',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'استاندارد بین‌المللی ISO 16 برای نت لا بالای دو وسط (A4) چند هرتز و نسبت اکتاو بالایی آن چیست؟',
    options: ['۴۴۰ هرتز و اکتاو بالایی ۸۸۰ هرتز (نسبت ۲ به ۱)', '۴۴۰ هرتز و اکتاو بالایی ۶۶۰ هرتز', '۴۱۵ هرتز و اکتاو بالایی ۸۳۰ هرتز', '۴۳۲ هرتز و اکتاو بالایی ۵۴۰ هرتز'],
    correctAnswer: '۴۴۰ هرتز و اکتاو بالایی ۸۸۰ هرتز (نسبت ۲ به ۱)',
    explanation: 'هر اکتاو دقیقاً فرکانس را دو برابر می‌کند؛ بنابراین یک اکتاو بالای A4 (440Hz)، نت A5 با فرکانس 880Hz است.',
  },
  {
    signature: 'cur_iranian_quarter_tone',
    minStage: 6,
    maxStage: 6,
    tier: 3,
    topicKey: 'iranian_koron_sori',
    topicLabel: 'علائم کُرن و سُری در موسیقی ایرانی',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'در تئوری موسیقی ردیف‌دستگاهی ایران، علائم «کُرن» و «سُری» چه تغییری در ارتفاع نت ایجاد می‌کنند؟',
    options: [
      'کرن حدود یک ربع‌پرده بم‌تر و سری حدود یک ربع‌پرده زیرتر می‌کند',
      'هر دو نت را یک پرده کامل جابه‌جا می‌کنند',
      'کرن یک نیم‌پرده زیرتر و سری یک نیم‌پرده بم‌تر می‌کند',
      'فقط مدت‌زمان کشش نت را تغییر می‌دهند',
    ],
    correctAnswer: 'کرن حدود یک ربع‌پرده بم‌تر و سری حدود یک ربع‌پرده زیرتر می‌کند',
    explanation: 'در ابداع علینقی وزیری، کرن (ربع‌پرده بم) و سری (ربع‌پرده زیر) برای ثبت دقیق فواصل موسیقی ایرانی به‌کار می‌روند.',
  },
  {
    signature: 'cur_harmonic_overtone',
    minStage: 6,
    maxStage: 6,
    tier: 3,
    topicKey: 'harmonic_series',
    topicLabel: 'سری هارمونیک و طنین ساز',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'در سری هارمونیک یک سیم مرتعش با بسامد پایه f، فرکانس هارمونیک دوم و سوم کدام است؟',
    options: ['2f (اکتاو) و 3f (پنجم درست بالای اکتاو)', '1.5f و 2f', '2f و 4f', '1.25f و 1.5f'],
    correctAnswer: '2f (اکتاو) و 3f (پنجم درست بالای اکتاو)',
    explanation: 'نسبت فرکانس هارمونیک‌ها مضارب صحیح 1f, 2f, 3f, 4f... است که رنگ صوتی (Timbre) هر ساز را می‌سازد.',
  },
  {
    signature: 'cur_plagal_cadence',
    minStage: 6,
    maxStage: 6,
    tier: 2,
    topicKey: 'plagal_cadence',
    topicLabel: 'کادانس پلاگال (IV → I)',
    itemType: 'theory',
    clef: 'theory',
    prompt: 'توالی آکوردهای IV به I در پایان قطعات کُرال چه نام دارد؟',
    options: ['کادانس پلاگال (Plagal / Amen Cadence)', 'کادانس نیمه‌تمام (Half Cadence)', 'کادانس فریبنده', 'کادانس فریژین'],
    correctAnswer: 'کادانس پلاگال (Plagal / Amen Cadence)',
    explanation: 'حرکت از آکورد ساب‌دومینانت (IV) به تونیک (I) به کادانس پلاگال یا آمین معروف است.',
  },
];

function buildProceduralNoteQuestion(
  idx: number,
  clefMode: 'treble' | 'bass' | 'both',
  includeAccidentals: boolean,
  notationSystem: NotationSystem,
  tier: 1 | 2 | 3,
  points: number
): QuizQuestionItem {
  const clef: 'treble' | 'bass' =
    clefMode === 'both' ? (idx % 2 === 0 ? 'treble' : 'bass') : clefMode;
  const naturalList = clef === 'treble' ? NATURAL_TREBLE_MIDI : NATURAL_BASS_MIDI;
  const chromaticTreble = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 74, 76, 77];
  const midiList = includeAccidentals && clef === 'treble' ? chromaticTreble : naturalList;

  const targetMidi = midiList[Math.floor(Math.random() * midiList.length)];
  const targetSpec = midiToNoteSpec(targetMidi);
  const correctLabel = formatNoteDisplay(targetSpec, notationSystem);

  const distractors = shuffle(
    midiList
      .filter((m) => m !== targetMidi)
      .map((m) => formatNoteDisplay(midiToNoteSpec(m), notationSystem))
  )
    .filter((v, i, a) => v !== correctLabel && a.indexOf(v) === i)
    .slice(0, 3);

  const options = shuffle([correctLabel, ...distractors]);
  return {
    id: `q_note_${Date.now()}_${idx}_${targetMidi}`,
    signature: `note_${clef}_${targetSpec.key}`,
    difficultyTier: tier,
    points,
    topicKey: targetSpec.key,
    topicLabel: `نت ${correctLabel} (${clef === 'treble' ? 'کلید سل' : 'کلید فا'})`,
    itemType: 'note',
    clef,
    prompt: `نت نمایش داده‌شده روی خط حامل (${clef === 'treble' ? 'کلید سل' : 'کلید فا'}) کدام است؟`,
    staffMidis: [targetMidi],
    audioMidis: [targetMidi],
    audioMode: 'melody',
    options,
    correctIndex: options.indexOf(correctLabel),
    explanation: `نت ${correctLabel} با فرکانس ${Math.round(targetSpec.frequencyHz)}Hz روی خط حامل ${clef === 'treble' ? 'سل' : 'فا'}.`,
  };
}

function buildProceduralIntervalQuestion(
  idx: number,
  semitoneFilter: number[],
  tier: 1 | 2 | 3,
  points: number
): QuizQuestionItem {
  const allowedIntervals = INTERVALS.filter((i) => semitoneFilter.includes(i.semitones));
  const target = allowedIntervals[Math.floor(Math.random() * allowedIntervals.length)];
  const rootMidi = 58 + Math.floor(Math.random() * 9);
  const topMidi = rootMidi + target.semitones;
  const rootSpec = midiToNoteSpec(rootMidi);

  const distractors = shuffle(
    INTERVALS.filter((i) => i.code !== target.code).map((i) => i.persianName)
  ).slice(0, 3);
  const options = shuffle([target.persianName, ...distractors]);

  return {
    id: `q_int_${Date.now()}_${idx}_${target.code}`,
    signature: `int_${target.code}_${rootSpec.baseLetter}`,
    difficultyTier: tier,
    points,
    topicKey: target.code,
    topicLabel: `فاصله ${target.persianName} (${target.code})`,
    itemType: 'interval',
    clef: 'treble',
    prompt: 'فاصله موسیقایی بین این دو نت را بشنوید یا روی خط حامل بخوانید و نوع آن را تشخیص دهید:',
    staffMidis: [rootMidi, topMidi],
    audioMidis: [rootMidi, topMidi],
    audioMode: 'melody',
    options,
    correctIndex: options.indexOf(target.persianName),
    explanation: `این فاصله ${target.persianName} (${target.englishName}) معادل ${target.semitones} نیم‌پرده (${target.quality}) است.`,
  };
}

function buildProceduralChordQuestion(
  idx: number,
  allowedIds: string[],
  tier: 1 | 2 | 3,
  points: number
): QuizQuestionItem {
  const allowedChords = CHORD_TYPES.filter((c) => allowedIds.includes(c.id));
  const target = allowedChords[Math.floor(Math.random() * allowedChords.length)];
  const rootMidi = 58 + Math.floor(Math.random() * 8);
  const rootSpec = midiToNoteSpec(rootMidi);
  const midis = target.intervals.map((i) => rootMidi + i);

  const distractors = shuffle(
    CHORD_TYPES.filter((c) => c.id !== target.id).map((c) => c.persianName)
  ).slice(0, 3);
  const options = shuffle([target.persianName, ...distractors]);

  return {
    id: `q_chord_${Date.now()}_${idx}_${target.id}`,
    signature: `chord_${target.id}_${rootSpec.baseLetter}`,
    difficultyTier: tier,
    points,
    topicKey: target.id,
    topicLabel: target.persianName,
    itemType: 'chord',
    clef: 'treble',
    prompt: 'کیفیت آکورد پخش‌شده و نمایش‌داده‌شده را تشخیص دهید:',
    staffMidis: midis,
    audioMidis: midis,
    audioMode: 'chord',
    options,
    correctIndex: options.indexOf(target.persianName),
    explanation: `${target.persianName} با ساختار نیم‌پرده‌ای [${target.intervals.join(', ')}] و حالت صوتی ${target.mood}.`,
  };
}

function buildKeySignatureQuestion(
  idx: number,
  tier: 1 | 2 | 3,
  points: number
): QuizQuestionItem {
  const keyNodes = [
    { major: 'دو ماژور (C)', minor: 'لا مینور (Am)', sig: 'بدون دیز و بمل' },
    { major: 'سل ماژور (G)', minor: 'می مینور (Em)', sig: '۱ دیز (F♯)' },
    { major: 'ر ماژور (D)', minor: 'سی مینور (Bm)', sig: '۲ دیز (F♯, C♯)' },
    { major: 'لا ماژور (A)', minor: 'فا دیز مینور (F♯m)', sig: '۳ دیز (F♯, C♯, G♯)' },
    { major: 'می ماژور (E)', minor: 'دو دیز مینور (C♯m)', sig: '۴ دیز (F♯, C♯, G♯, D♯)' },
    { major: 'فا ماژور (F)', minor: 'ر مینور (Dm)', sig: '۱ بمل (B♭)' },
    { major: 'سی بمل ماژور (B♭)', minor: 'سل مینور (Gm)', sig: '۲ بمل (B♭, E♭)' },
    { major: 'می بمل ماژور (E♭)', minor: 'دو مینور (Cm)', sig: '۳ بمل (B♭, E♭, A♭)' },
    { major: 'لا بمل ماژور (A♭)', minor: 'فا مینور (Fm)', sig: '۴ بمل (B♭, E♭, A♭, D♭)' },
  ];
  const target = keyNodes[Math.floor(Math.random() * keyNodes.length)];
  const askRelative = idx % 2 === 1;

  if (askRelative) {
    const distractors = shuffle(
      keyNodes.filter((k) => k.minor !== target.minor).map((k) => k.minor)
    ).slice(0, 3);
    const options = shuffle([target.minor, ...distractors]);
    return {
      id: `q_keysig_rel_${Date.now()}_${idx}`,
      signature: `keysig_rel_${target.major}`,
      difficultyTier: tier,
      points,
      topicKey: `rel_${target.major}`,
      topicLabel: `مینور نسبی ${target.major}`,
      itemType: 'theory',
      clef: 'theory',
      prompt: `گام مینور نسبیِ ${target.major} که سرکلید یکسانی (${target.sig}) با آن دارد کدام است؟`,
      options,
      correctIndex: options.indexOf(target.minor),
      explanation: `درجه ششم گام ${target.major} برابر با گام ${target.minor} است و هر دو دارای ${target.sig} هستند.`,
    };
  }

  const distractors = shuffle(
    keyNodes.filter((k) => k.sig !== target.sig).map((k) => k.sig)
  ).slice(0, 3);
  const options = shuffle([target.sig, ...distractors]);
  return {
    id: `q_keysig_${Date.now()}_${idx}`,
    signature: `keysig_${target.major}`,
    difficultyTier: tier,
    points,
    topicKey: `keysig_${target.major}`,
    topicLabel: `سرکلید ${target.major}`,
    itemType: 'theory',
    clef: 'theory',
    prompt: `گام ${target.major} در سرکلید خود دارای کدام علامت‌هاست؟`,
    options,
    correctIndex: options.indexOf(target.sig),
    explanation: `بر اساس دایره پنجم‌ها، گام ${target.major} دارای ${target.sig} است.`,
  };
}

export function generateStageExamQuestions(
  stageNumber: number,
  notationSystem: NotationSystem,
  excludeSignatures: string[] = []
): QuizQuestionItem[] {
  const stage = EXAM_STAGES.find((s) => s.stageNumber === stageNumber) || EXAM_STAGES[0];
  const seen = new Set(excludeSignatures);
  const candidates: QuizQuestionItem[] = [];

  const tierPoints = (tier: 1 | 2 | 3) => {
    const mult = tier === 1 ? 1 : tier === 2 ? 1.25 : 1.5;
    return Math.round(stage.basePointsPerQuestion * mult);
  };

  // Add eligible curated bank questions
  const curatedMatches = shuffle(
    CURATED_EXAM_BANK.filter(
      (q) => stage.stageNumber >= q.minStage && stage.stageNumber <= q.maxStage
    )
  );
  for (const tpl of curatedMatches) {
    const opts = shuffle([...tpl.options]);
    candidates.push({
      id: `stage_${stage.stageNumber}_${tpl.signature}_${Math.random().toString(36).slice(2, 6)}`,
      signature: tpl.signature,
      difficultyTier: tpl.tier,
      points: tierPoints(tpl.tier),
      topicKey: tpl.topicKey,
      topicLabel: tpl.topicLabel,
      itemType: tpl.itemType,
      clef: tpl.clef,
      prompt: tpl.prompt,
      options: opts,
      correctIndex: opts.indexOf(tpl.correctAnswer),
      explanation: tpl.explanation,
    });
  }

  // Generate abundant stage-appropriate procedural questions so repeats are avoided
  for (let i = 0; i < 18; i++) {
    if (stage.stageNumber === 1) {
      candidates.push(
        buildProceduralNoteQuestion(i, 'treble', false, notationSystem, i % 2 === 0 ? 1 : 2, tierPoints(i % 2 === 0 ? 1 : 2))
      );
    } else if (stage.stageNumber === 2) {
      candidates.push(
        buildProceduralNoteQuestion(i, i % 3 === 0 ? 'treble' : 'bass', i % 4 === 0, notationSystem, i % 3 === 0 ? 3 : 2, tierPoints(i % 3 === 0 ? 3 : 2))
      );
    } else if (stage.stageNumber === 3) {
      if (i % 2 === 0) {
        candidates.push(buildProceduralIntervalQuestion(i, [2, 3, 4, 5, 7, 12], 2, tierPoints(2)));
      } else {
        candidates.push(buildProceduralNoteQuestion(i, 'both', true, notationSystem, 1, tierPoints(1)));
      }
    } else if (stage.stageNumber === 4) {
      if (i % 2 === 0) {
        candidates.push(buildKeySignatureQuestion(i, i % 4 === 0 ? 3 : 2, tierPoints(i % 4 === 0 ? 3 : 2)));
      } else {
        candidates.push(buildProceduralIntervalQuestion(i, [1, 2, 3, 4, 5, 7, 8, 9, 12], 2, tierPoints(2)));
      }
    } else if (stage.stageNumber === 5) {
      if (i % 2 === 0) {
        candidates.push(buildProceduralChordQuestion(i, ['major', 'minor', 'diminished', 'augmented', 'dom7', 'maj7'], i % 4 === 0 ? 3 : 2, tierPoints(i % 4 === 0 ? 3 : 2)));
      } else {
        candidates.push(buildProceduralIntervalQuestion(i, [1, 3, 4, 6, 7, 8, 9, 10, 11, 12], 3, tierPoints(3)));
      }
    } else {
      // Stage 6 comprehensive advanced mix
      const mod = i % 4;
      if (mod === 0) {
        candidates.push(buildProceduralChordQuestion(i, ['diminished', 'augmented', 'dom7', 'maj7'], 3, tierPoints(3)));
      } else if (mod === 1) {
        candidates.push(buildProceduralIntervalQuestion(i, [1, 6, 8, 9, 10, 11], 3, tierPoints(3)));
      } else if (mod === 2) {
        candidates.push(buildKeySignatureQuestion(i, 2, tierPoints(2)));
      } else {
        candidates.push(buildProceduralNoteQuestion(i, 'both', true, notationSystem, 2, tierPoints(2)));
      }
    }
  }

  // Deduplicate by signature within this batch, prioritizing unseen signatures first
  const uniqueMap = new Map<string, QuizQuestionItem>();
  for (const item of shuffle(candidates)) {
    const sig = item.signature || item.id;
    if (!uniqueMap.has(sig)) {
      uniqueMap.set(sig, item);
    }
  }
  const uniqueList = Array.from(uniqueMap.values());
  const fresh = uniqueList.filter((q) => !seen.has(q.signature || q.id));
  const fallback = uniqueList.filter((q) => seen.has(q.signature || q.id));
  const selected = [...fresh, ...fallback].slice(0, stage.questionCount);

  // Order progressively from easier tier (1) -> core (2) -> hardest (3) within the exam
  return selected.sort((a, b) => (a.difficultyTier || 1) - (b.difficultyTier || 1));
}

export function generateQuizQuestions(
  category: QuizCategory,
  level: SkillLevel,
  notationSystem: NotationSystem,
  count = 10
): QuizQuestionItem[] {
  const pool: QuizQuestionItem[] = [];

  const theoryBank: QuizQuestionItem[] = CURATED_EXAM_BANK.slice(0, 10).map((tpl, i) => {
    const opts = shuffle([...tpl.options]);
    return {
      id: `q_th_${i}`,
      signature: tpl.signature,
      difficultyTier: tpl.tier,
      points: 10,
      topicKey: tpl.topicKey,
      topicLabel: tpl.topicLabel,
      itemType: tpl.itemType,
      clef: tpl.clef,
      prompt: tpl.prompt,
      options: opts,
      correctIndex: opts.indexOf(tpl.correctAnswer),
      explanation: tpl.explanation,
    };
  });

  for (let i = 0; i < count; i++) {
    if (category === 'notes') {
      pool.push(buildProceduralNoteQuestion(i, level === 'beginner' ? 'treble' : 'both', level === 'advanced', notationSystem, 1, 10));
    } else if (category === 'intervals') {
      const sems =
        level === 'beginner'
          ? [2, 3, 4, 5, 7, 12]
          : level === 'intermediate'
            ? [1, 2, 3, 4, 5, 7, 8, 9, 12]
            : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
      pool.push(buildProceduralIntervalQuestion(i, sems, 2, 12));
    } else if (category === 'chords') {
      const ids =
        level === 'beginner'
          ? ['major', 'minor']
          : level === 'intermediate'
            ? ['major', 'minor', 'diminished', 'augmented']
            : ['major', 'minor', 'diminished', 'augmented', 'dom7', 'maj7'];
      pool.push(buildProceduralChordQuestion(i, ids, 2, 15));
    } else if (category === 'rhythm' || category === 'theory') {
      pool.push({ ...theoryBank[i % theoryBank.length], id: `q_${category}_${i}` });
    } else {
      const mod = i % 4;
      if (mod === 0) pool.push(buildProceduralNoteQuestion(i, level === 'beginner' ? 'treble' : 'both', level === 'advanced', notationSystem, 1, 10));
      else if (mod === 1) pool.push(buildProceduralIntervalQuestion(i, [2, 3, 4, 5, 7, 12], 2, 12));
      else if (mod === 2) pool.push(buildProceduralChordQuestion(i, ['major', 'minor', 'diminished', 'dom7'], 2, 15));
      else pool.push({ ...theoryBank[i % theoryBank.length], id: `q_comp_${i}` });
    }
  }

  return pool;
}
