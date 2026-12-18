import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Smartphone,
  Store,
  Tag,
  User,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../lib/api';
import { LanguageToggle } from '../components/LanguageToggle';
import { BrandLogoLink } from '../components/BrandLogoLink';
import type { AdminUser } from '../types';

interface LandingLoginPageProps {
  onNavigate: (path: string) => void;
}

export function LandingLoginPage({ onNavigate }: LandingLoginPageProps) {
  const { t } = useLanguage();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = t.appTitle;
  }, [t.appTitle]);

  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then((res) => {
        if (!active) return;
        if (res.authenticated && res.admin) {
          setCurrentUser(res.admin);
        }
      })
      .catch(() => {
        // Not signed in
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const routeForRole = (user: AdminUser) =>
    user.role === 'super_admin' ? '/super-admin' : '/admin';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(username, password);
      onNavigate(routeForRole(res.admin));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setCurrentUser(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-slate-50 via-white to-emerald-50/40">
      {/* Top Bar */}
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs sm:h-9 sm:w-9 sm:rounded-xl">
              <Store className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <span className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
              {t.appTitle}
            </span>
          </div>
          <LanguageToggle compact />
        </div>
      </header>

      {/* Main Split Section */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-3 py-6 sm:px-6 sm:py-10 lg:py-16">
        <div className="grid w-full grid-cols-1 items-center gap-6 sm:gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left / Start: Value Proposition */}
          <div className="min-w-0 space-y-4 sm:space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200/80 sm:px-3.5 sm:text-xs">
              <Store className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>{t.landingBadge}</span>
            </span>

            <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              {t.landingHeadline}
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              {t.landingSubtitle}
            </p>

            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3 sm:gap-3.5 sm:pt-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 shadow-2xs sm:p-4">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 sm:mb-2.5 sm:h-9 sm:w-9">
                  <Link2 className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">
                  {t.featureShareTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {t.featureShareDesc}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 shadow-2xs sm:p-4">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 sm:mb-2.5 sm:h-9 sm:w-9">
                  <Tag className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">
                  {t.featurePricingTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {t.featurePricingDesc}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 shadow-2xs sm:p-4">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 sm:mb-2.5 sm:h-9 sm:w-9">
                  <Smartphone className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">
                  {t.featureControlTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {t.featureControlDesc}
                </p>
              </div>
            </div>
          </div>

          {/* Right / End: Unified Login Card */}
          <div className="min-w-0 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xl shadow-slate-200/50 sm:rounded-3xl sm:p-8">
              <div className="mb-6 flex flex-col items-center text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
                  <Lock className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {t.loginCardTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {t.loginCardSubtitle}
                </p>
              </div>

              {checkingAuth ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  {t.loading}
                </div>
              ) : currentUser ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-center">
                    <p className="text-sm font-bold text-emerald-950">
                      {t.signedInAs(currentUser.username)}
                    </p>
                    {currentUser.storeName && (
                      <p className="mt-0.5 text-xs text-emerald-700">
                        {currentUser.storeName}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate(routeForRole(currentUser))}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    <span>{t.continueToDashboard}</span>
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{t.switchAccount}</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {error}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="landing-username"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      {t.accountName}
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="landing-username"
                        type="text"
                        required
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={t.accountNamePlaceholder}
                        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 ps-10 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="landing-password"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      {t.password}
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="landing-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t.passwordPlaceholder}
                        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 ps-10 pe-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        tabIndex={-1}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="mt-2 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-50"
                  >
                    {loading ? t.signingIn : t.signIn}
                  </button>

                  <p className="pt-1 text-center text-[11px] text-slate-400">
                    {t.needAccountNote}
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200/60 bg-white/60">
        <BrandLogoLink />
      </footer>
    </div>
  );
}
