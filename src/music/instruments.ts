import type { InstrumentType } from '../types/music';

export interface InstrumentOption {
  id: InstrumentType;
  label: string;
  origin: 'iranian' | 'global' | 'general';
}

export interface InstrumentGroup {
  groupLabel: string;
  items: InstrumentOption[];
}

export const INSTRUMENT_GROUPS: InstrumentGroup[] = [
  {
    groupLabel: 'سازهای موسیقی ایرانی',
    items: [
      { id: 'tar', label: 'تار', origin: 'iranian' },
      { id: 'setar', label: 'سه‌تار', origin: 'iranian' },
      { id: 'santoor', label: 'سنتور', origin: 'iranian' },
      { id: 'kamancheh', label: 'کمانچه', origin: 'iranian' },
      { id: 'ney', label: 'نی', origin: 'iranian' },
      { id: 'oud', label: 'عود (بربط)', origin: 'iranian' },
      { id: 'qanun', label: 'قانون', origin: 'iranian' },
      { id: 'tonbak', label: 'تنبک', origin: 'iranian' },
      { id: 'daf', label: 'دف', origin: 'iranian' },
      { id: 'dotar', label: 'دوتار', origin: 'iranian' },
      { id: 'tanbur', label: 'تنبور', origin: 'iranian' },
      { id: 'gheychak', label: 'قیچک', origin: 'iranian' },
    ],
  },
  {
    groupLabel: 'سازهای کلاویه‌ای و زهی جهانی',
    items: [
      { id: 'piano', label: 'پیانو / کیبورد', origin: 'global' },
      { id: 'guitar', label: 'گیتار (کلاسیک / آکوستیک / الکتریک)', origin: 'global' },
      { id: 'violin', label: 'ویولن', origin: 'global' },
      { id: 'viola', label: 'ویولا', origin: 'global' },
      { id: 'cello', label: 'ویولنسل (چلو)', origin: 'global' },
      { id: 'double_bass', label: 'کنترباس', origin: 'global' },
      { id: 'harp', label: 'چنگ (هارپ)', origin: 'global' },
      { id: 'accordion', label: 'آکاردئون', origin: 'global' },
    ],
  },
  {
    groupLabel: 'سازهای بادی، کوبه‌ای و آواز',
    items: [
      { id: 'flute', label: 'فلوت کلیددار / ریکوردر', origin: 'global' },
      { id: 'clarinet', label: 'کلارینت', origin: 'global' },
      { id: 'saxophone', label: 'ساکسوفون', origin: 'global' },
      { id: 'trumpet', label: 'ترومپت', origin: 'global' },
      { id: 'drums', label: 'درامز و سازهای کوبه‌ای', origin: 'global' },
      { id: 'vocal', label: 'آواز (سنتی / کلاسیک) و سلفژ', origin: 'general' },
      { id: 'general', label: 'تئوری عمومی موسیقی', origin: 'general' },
    ],
  },
];

export const ALL_INSTRUMENT_IDS: InstrumentType[] = [
  ...INSTRUMENT_GROUPS.flatMap((g) => g.items.map((i) => i.id)),
  'wind',
];

const LABEL_MAP: Record<InstrumentType, string> = {
  tar: 'تار',
  setar: 'سه‌تار',
  santoor: 'سنتور',
  kamancheh: 'کمانچه',
  ney: 'نی',
  oud: 'عود (بربط)',
  qanun: 'قانون',
  tonbak: 'تنبک',
  daf: 'دف',
  dotar: 'دوتار',
  tanbur: 'تنبور',
  gheychak: 'قیچک',
  piano: 'پیانو / کیبورد',
  guitar: 'گیتار (کلاسیک / آکوستیک / الکتریک)',
  violin: 'ویولن',
  viola: 'ویولا',
  cello: 'ویولنسل (چلو)',
  double_bass: 'کنترباس',
  harp: 'چنگ (هارپ)',
  accordion: 'آکاردئون',
  flute: 'فلوت کلیددار / ریکوردر',
  clarinet: 'کلارینت',
  saxophone: 'ساکسوفون',
  trumpet: 'ترومپت',
  drums: 'درامز و سازهای کوبه‌ای',
  vocal: 'آواز (سنتی / کلاسیک) و سلفژ',
  wind: 'سازهای بادی (فلوت / کلارینت)',
  general: 'تئوری عمومی موسیقی',
};

export function getInstrumentLabel(instrument: InstrumentType): string {
  return LABEL_MAP[instrument] || 'تئوری عمومی موسیقی';
}
