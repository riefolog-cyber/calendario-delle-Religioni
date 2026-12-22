import React from 'react';
import { Sun, Moon, Laptop } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, effectiveTheme, setTheme } = useTheme();

  return (
    <div
      className={cn(
        'inline-flex items-center p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/90 dark:border-stone-800 transition-colors',
        className
      )}
      role="radiogroup"
      aria-label="Seleziona tema"
    >
      <button
        type="button"
        role="radio"
        aria-checked={theme === 'light'}
        onClick={() => setTheme('light')}
        className={cn(
          'flex items-center justify-center w-8 h-8 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B]',
          theme === 'light'
            ? 'bg-white text-amber-600 shadow-xs ring-1 ring-stone-200/80'
            : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
        )}
        title="Tema chiaro"
        aria-label="Attiva tema chiaro"
      >
        <Sun className="w-4 h-4" />
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={theme === 'dark'}
        onClick={() => setTheme('dark')}
        className={cn(
          'flex items-center justify-center w-8 h-8 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400',
          theme === 'dark'
            ? 'bg-stone-800 text-blue-400 shadow-xs ring-1 ring-stone-700'
            : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
        )}
        title="Tema scuro"
        aria-label="Attiva tema scuro"
      >
        <Moon className="w-4 h-4" />
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={theme === 'system'}
        onClick={() => setTheme('system')}
        className={cn(
          'flex items-center justify-center w-8 h-8 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B]',
          theme === 'system'
            ? 'bg-white dark:bg-stone-800 text-[#1D3B8B] dark:text-blue-400 shadow-xs ring-1 ring-stone-200/80 dark:ring-stone-700'
            : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
        )}
        title={`Tema di sistema (ora ${effectiveTheme === 'dark' ? 'scuro' : 'chiaro'})`}
        aria-label="Segui tema di sistema"
      >
        <Laptop className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
