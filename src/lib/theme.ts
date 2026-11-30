import { useEffect } from 'react';

/** Applies dark / light / system theme to <html> and tells the window frame to match. */
export function useTheme(theme: 'dark' | 'light' | 'system') {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const resolved = theme === 'system' ? (mq.matches ? 'light' : 'dark') : theme;
      document.documentElement.dataset.theme = resolved;
      window.kova.setTheme(resolved);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}
