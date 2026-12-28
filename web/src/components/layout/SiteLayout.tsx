import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { isDemoMode } from '../../lib/supabase';
import { SiteHeader } from './SiteHeader';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function SiteLayout() {
  return (
    <div className="d-flex flex-column min-vh-100">
      <ScrollToTop />
      <SiteHeader />
      {isDemoMode && (
        <div className="demo-banner text-center small py-1">
          Modo demonstração: Supabase não configurado, usando o catálogo local (sem login nem admin).
        </div>
      )}
      <main className="container py-4 flex-grow-1">
        <Outlet />
      </main>
      <footer className="site-footer py-3">
        <div className="container small text-secondary d-flex flex-wrap justify-content-between gap-2">
          <span>VoiceTabs: cifras no tom da sua voz.</span>
          <span>As letras pertencem aos seus autores; os vídeos são exibidos pelo player oficial do YouTube.</span>
        </div>
      </footer>
    </div>
  );
}
