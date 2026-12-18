import { useCallback, useEffect, useState } from 'react';
import { LanguageProvider } from './context/LanguageContext';
import { LandingLoginPage } from './pages/LandingLoginPage';
import { PublicCatalog } from './pages/PublicCatalog';
import { AdminPage } from './pages/AdminPage';
import { SuperAdminPage } from './pages/SuperAdminPage';

type RouteMatch =
  | { kind: 'landing' }
  | { kind: 'admin' }
  | { kind: 'super-admin' }
  | { kind: 'store'; slug: string };

function matchRoute(pathname: string): RouteMatch {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/admin' || clean.startsWith('/admin/')) {
    return { kind: 'admin' };
  }

  if (clean === '/super-admin' || clean.startsWith('/super-admin/')) {
    return { kind: 'super-admin' };
  }

  const storeMatch = clean.match(/^\/s\/([^/]+)$/);
  if (storeMatch) {
    return { kind: 'store', slug: decodeURIComponent(storeMatch[1]) };
  }

  return { kind: 'landing' };
}

export function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (window.location.pathname === to) return;
    window.history.pushState({}, '', to);
    setPathname(to);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const route = matchRoute(pathname);

  return (
    <LanguageProvider>
      {route.kind === 'super-admin' && <SuperAdminPage onNavigate={navigate} />}
      {route.kind === 'admin' && <AdminPage onNavigate={navigate} />}
      {route.kind === 'store' && (
        <PublicCatalog slug={route.slug} onNavigateHome={() => navigate('/')} />
      )}
      {route.kind === 'landing' && <LandingLoginPage onNavigate={navigate} />}
    </LanguageProvider>
  );
}

export default App;
