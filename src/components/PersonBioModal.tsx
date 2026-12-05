import { Cake, Eraser, Pencil, X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n/useI18n';
import type { Person } from '../types/models';
import { formatBirthday, formatDaysRemaining, getDaysUntilBirthday } from '../utils/date';
import { PersonAvatar } from './PersonAvatar';

interface PersonBioModalProps {
  isOpen: boolean;
  person: Person | null;
  onClose: () => void;
  onEdit: (person: Person) => void;
  onRequestClearData?: (person: Person) => void;
}

export function PersonBioModal({
  isOpen,
  person,
  onClose,
  onEdit,
  onRequestClearData,
}: PersonBioModalProps) {
  const { language, t } = useI18n();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !person) return null;

  const daysUntil = getDaysUntilBirthday(person.birthday);

  return createPortal(
    <div
      className="fixed inset-0 z-[850] flex items-center justify-center bg-ks-overlay p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="person-bio-title"
        className="w-full max-w-[460px] rounded-[8px] border border-ks-border bg-ks-surface"
      >
        <div className="flex items-center justify-between border-b border-ks-border px-5 py-4">
          <div className="flex items-center gap-3">
            <PersonAvatar
              name={person.name}
              color={person.avatarColor}
              image={person.avatarImage}
              size="md"
            />
            <div>
              <h2 id="person-bio-title" className="text-[16px] font-semibold text-ks-text">
                {person.name}
              </h2>
              {person.birthday && (
                <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ks-muted">
                  <Cake className="h-3.5 w-3.5 text-ks-accent-fg" />
                  <span>{formatBirthday(person.birthday, true, language)}</span>
                  {daysUntil !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] tabular-nums text-ks-muted">
                        {formatDaysRemaining(daysUntil, language)}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          {person.bioNote && (
            <div>
              <div className="mb-1 text-[11px] font-medium text-ks-subtle">
                {t('personBioModal.noteHeading')}
              </div>
              <p className="text-[13px] leading-relaxed text-ks-text-2">{person.bioNote}</p>
            </div>
          )}

          <div>
            <div className="mb-2 text-[11px] font-medium text-ks-subtle">
              {t('personBioModal.quickFactsHeading')}
            </div>
            {person.quickInfo.length === 0 ? (
              <p className="text-[13px] text-ks-subtle">
                {t('personBioModal.quickFactsEmpty')}
              </p>
            ) : (
              <dl className="divide-y divide-ks-border rounded-[6px] border border-ks-border bg-ks-chrome">
                {person.quickInfo.map((fact) => (
                  <div
                    key={fact.id}
                    className="flex items-baseline justify-between gap-4 px-3.5 py-2 text-[13px]"
                  >
                    <dt className="shrink-0 text-ks-muted">{fact.label}</dt>
                    <dd className="text-right font-medium text-ks-text">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-b-[8px] border-t border-ks-border bg-ks-chrome px-5 py-3">
          <div>
            {onRequestClearData && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestClearData(person);
                }}
                className="flex h-8 items-center gap-1.5 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3 text-[12px] font-medium text-ks-muted transition-colors duration-[170ms] hover:border-red-500/40 hover:text-red-500 dark:hover:text-red-400"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>{t('personBioModal.clearDataButton')}</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3.5 text-[13px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3"
            >
              {t('common.close')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(person);
              }}
              className="flex h-8 items-center gap-1.5 rounded-[6px] bg-ks-accent px-3.5 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{t('personBioModal.editProfile')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
