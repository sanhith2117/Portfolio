import { useCallback, useEffect, useState } from 'react';
import { PORTFOLIO_CONFIG } from '../config/portfolio';

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'project'; slug: string }
  | { kind: 'not-found'; path: string };

function parseLocation(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') {
    return { kind: 'home' };
  }
  if (clean.startsWith('/projects/')) {
    const slug = decodeURIComponent(clean.slice('/projects/'.length));
    const exists = PORTFOLIO_CONFIG.projects.some((p) => p.slug === slug);
    if (exists) {
      return { kind: 'project', slug };
    }
  }
  return { kind: 'not-found', path: clean };
}

export function useAppRoute() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseLocation(typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseLocation(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname !== to) {
      window.history.pushState(null, '', to);
    }
    setRoute(parseLocation(to));
  }, []);

  return { route, navigate };
}
