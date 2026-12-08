'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from '@phosphor-icons/react';

type Theme = 'light' | 'dark';

function readTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTheme(readTheme());
    setMounted(true);

    const sync = () => setTheme(readTheme());

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== 'stipend-theme') return;

      const next: Theme = event.newValue === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      document.documentElement.style.colorScheme = next;
      setTheme(next);
    };

    window.addEventListener('stipend-theme-change', sync);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('stipend-theme-change', sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const isDark = mounted && theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';

    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.style.colorScheme = next;

    try {
      localStorage.setItem('stipend-theme', next);
    } catch {
      // Storage can be blocked; the in-memory theme still applies for this session.
    }

    setTheme(next);
    window.dispatchEvent(new Event('stipend-theme-change'));
  };

  return (
    <button
      type="button"
      className={className ? `theme-toggle ${className}` : 'theme-toggle'}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      onClick={toggle}
    >
      {isDark ? (
        <Sun size={18} weight="regular" aria-hidden="true" />
      ) : (
        <Moon size={18} weight="regular" aria-hidden="true" />
      )}
    </button>
  );
}
