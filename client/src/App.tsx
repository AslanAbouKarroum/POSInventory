import { useEffect, useState } from 'react';
import { LanguageProvider } from './context/LanguageContext';
import { PublicCatalog } from './pages/PublicCatalog';
import { AdminPage } from './pages/AdminPage';

function isAdminPath(pathname: string) {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: string) => {
    if (window.location.pathname === to) return;
    window.history.pushState({}, '', to);
    setPathname(to);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <LanguageProvider>
      {isAdminPath(pathname) ? (
        <AdminPage onNavigateCatalog={() => navigate('/')} />
      ) : (
        <PublicCatalog onNavigateAdmin={() => navigate('/admin')} />
      )}
    </LanguageProvider>
  );
}

export default App;
