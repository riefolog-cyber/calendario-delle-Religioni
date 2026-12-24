import { useEffect, useRef, type RefObject } from 'react';

let openModalCount = 0;
let savedBodyOverflow = '';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Shared accessible modal lifecycle hook:
 * - Reference-counted body scroll lock (safe during AnimatePresence transitions)
 * - Focus trap (Tab / Shift+Tab stays inside dialog) + initial focus placement
 * - Focus restoration to trigger element on close
 * - Escape key to close (optional when modal provides custom key handler)
 */
export function useModalBehavior(
  onClose: () => void,
  handleEscape = true
): RefObject<HTMLDivElement | null> {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (openModalCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    openModalCount += 1;

    // Place initial focus inside modal dialog so keyboard users immediately enter it
    const focusTimer = window.requestAnimationFrame(() => {
      const container = dialogRef.current;
      if (!container) return;
      if (!container.contains(document.activeElement)) {
        container.focus({ preventScroll: true });
      }
    });

    const handleTrapTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const container = dialogRef.current;
      if (!container) return;

      const focusables = Array.from(
        container.querySelectorAll(FOCUSABLE_SELECTOR)
      ).filter(
        (el): el is HTMLElement =>
          el instanceof HTMLElement &&
          (el.offsetParent !== null || el === document.activeElement)
      );

      if (focusables.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (e.shiftKey) {
        if (active === first || !container.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !container.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleTrapTab);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', handleTrapTab);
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

  return dialogRef;
}
