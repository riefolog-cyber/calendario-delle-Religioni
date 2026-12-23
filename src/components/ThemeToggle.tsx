import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';

export function ThemeToggle({ className }: { className?: string }) {
  const { effectiveTheme, toggleTheme } = useTheme();
  const isDark = effectiveTheme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isDark}
      aria-label={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
      title={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border border-hairline bg-surface hover:bg-surface-hover text-ink-secondary hover:text-ink text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        className
      )}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-ochre shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{isDark ? 'Chiaro' : 'Scuro'}</span>
    </button>
  );
}
