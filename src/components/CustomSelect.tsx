import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n/useI18n';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  indented?: boolean;
  disabled?: boolean;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  className?: string;
}

interface MenuCoords {
  top: number;
  left: number;
  width: number;
  openUpward: boolean;
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  id,
  ariaLabel,
  className = '',
}: CustomSelectProps) {
  const { t } = useI18n();
  const effectivePlaceholder = placeholder ?? t('common.selectOption');
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const updatePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const estimatedHeight = Math.min(options.length * 36 + 12, 260);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setCoords({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: rect.width,
      openUpward,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    setHighlightedIndex(idx >= 0 ? idx : options.findIndex((o) => !o.disabled));
  }, [open, options.length, value]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const onScrollOrResize = () => updatePosition();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => {
          for (let offset = 1; offset <= options.length; offset++) {
            const next = (prev + offset) % options.length;
            if (!options[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => {
          for (let offset = 1; offset <= options.length; offset++) {
            const next = (prev - offset + options.length) % options.length;
            if (!options[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        const opt = options[highlightedIndex];
        if (opt && !opt.disabled) {
          onChange(opt.value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, options, highlightedIndex, onChange]);

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`flex h-9 w-full items-center justify-between gap-2 rounded-[6px] border px-3 text-left text-[13px] transition-colors duration-[170ms] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ks-accent ${
          disabled
            ? 'cursor-not-allowed border-ks-border bg-ks-surface/60 text-ks-subtle'
            : open
            ? 'border-ks-accent/60 bg-ks-surface-2 text-ks-text'
            : 'border-ks-border bg-ks-surface text-ks-text hover:border-ks-border-strong hover:bg-ks-surface-2'
        } ${className}`}
      >
        <span className={`truncate ${selectedOption ? 'text-ks-text' : 'text-ks-subtle'}`}>
          {selectedOption ? selectedOption.label : effectivePlaceholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-ks-muted transition-transform duration-[170ms] ${
            open ? 'rotate-180 text-ks-accent-fg' : ''
          }`}
        />
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: `${coords.top}px`,
              width: `${coords.width}px`,
              transform: coords.openUpward ? 'translateY(-100%)' : undefined,
              zIndex: 1000,
            }}
            className="max-h-64 overflow-y-auto rounded-[6px] border border-ks-border-strong bg-ks-surface p-1"
          >
            {options.length === 0 ? (
              <div className="px-2.5 py-2 text-[12px] text-ks-subtle">
                {t('common.noOptions')}
              </div>
            ) : (
              options.map((opt, index) => {
                const isSelected = opt.value === value;
                const isHighlighted = index === highlightedIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => {
                      if (opt.disabled) return;
                      onChange(opt.value);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-[4px] py-1.5 pr-2.5 text-left text-[13px] transition-colors duration-[120ms] ${
                      opt.indented ? 'pl-6' : 'pl-2.5'
                    } ${
                      opt.disabled
                        ? 'cursor-not-allowed text-ks-faint'
                        : isSelected
                        ? 'bg-ks-accent-soft text-ks-text'
                        : isHighlighted
                        ? 'bg-ks-surface-3 text-ks-text'
                        : 'text-ks-text-2'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      <span className="truncate">{opt.label}</span>
                      {opt.hint && (
                        <span className="truncate text-[11px] text-ks-subtle">{opt.hint}</span>
                      )}
                    </span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-ks-accent-fg" />}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </>
  );
}
