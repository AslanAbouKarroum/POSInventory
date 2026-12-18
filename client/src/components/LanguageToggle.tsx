import { Languages } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();

  return (
    <button
      type="button"
      onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] sm:gap-1.5 sm:px-3 sm:text-xs"
      aria-label="Switch language"
    >
      <Languages className="h-3.5 w-3.5 text-emerald-700" />
      <span>{lang === 'en' ? (compact ? 'عربي' : 'العربية') : 'English'}</span>
    </button>
  );
}
