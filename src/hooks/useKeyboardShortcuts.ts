import { useEffect } from 'react';

export interface ShortcutBinding {
  /** Physical KeyboardEvent.code (layout-independent, e.g. 'KeyK', 'KeyB', 'Escape') */
  code: string;
  ctrlOrMeta?: boolean;
  shift?: boolean;
  alt?: boolean;
  allowInInput?: boolean;
  enabled?: boolean;
  handler: (event: KeyboardEvent) => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    target.isContentEditable
  );
}

/**
 * Registers layout-independent keyboard shortcuts matched strictly by `e.code`
 * so shortcuts work identically on Ukrainian and English keyboard layouts.
 */
export function useKeyboardShortcuts(bindings: ShortcutBinding[]): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const hasModifier = event.ctrlKey || event.metaKey;

      for (const binding of bindings) {
        if (binding.enabled === false) continue;
        if (event.code !== binding.code) continue;

        const expectsCtrl = Boolean(binding.ctrlOrMeta);
        if (expectsCtrl !== hasModifier) continue;

        const expectsShift = Boolean(binding.shift);
        if (expectsShift !== event.shiftKey) continue;

        const expectsAlt = Boolean(binding.alt);
        if (expectsAlt !== event.altKey) continue;

        if (!binding.allowInInput && !expectsCtrl && isEditableTarget(event.target)) {
          continue;
        }

        event.preventDefault();
        binding.handler(event);
        return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bindings]);
}
