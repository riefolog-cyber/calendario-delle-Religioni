import { useEffect } from 'react';

let openModalCount = 0;
let savedBodyOverflow = '';

/**
 * Shared modal lifecycle hook:
 * - Reference-counted body scroll lock (safe during AnimatePresence transitions)
 * - Escape key to close (optional when modal provides custom key handler)
 */
export function useModalBehavior(onClose: () => void, handleEscape = true): void {
  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (openModalCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    openModalCount += 1;

    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
      if (previouslyFocused && document.contains(previouslyFocused)) {
        window.requestAnimationFrame(() => {
          try {
            previouslyFocused.focus();
          } catch {
            // Ignore focus error if element became unfocusable
          }
        });
      }
    };
  }, []);

  useEffect(() => {
    if (!handleEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, handleEscape]);
}
