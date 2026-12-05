import { ArrowRight, Cake, Pencil, Plus, Settings, Trash2, Users } from 'lucide-react';
import { PersonAvatar } from '../components/PersonAvatar';
import { useI18n } from '../i18n/useI18n';
import type { Person } from '../types/models';
import { formatBirthday, pluralizeByLang } from '../utils/date';

interface PersonPickerViewProps {
  people: Person[];
  countsByPerson: Record<string, { categories: number; items: number }>;
  onSelectPerson: (personId: string) => void;
  onAddPerson: () => void;
  onEditPerson: (person: Person) => void;
  onRequestDeletePerson: (person: Person) => void;
  onOpenSettings: () => void;
}

export function PersonPickerView({
  people,
  countsByPerson,
  onSelectPerson,
  onAddPerson,
  onEditPerson,
  onRequestDeletePerson,
  onOpenSettings,
}: PersonPickerViewProps) {
  const { language, t } = useI18n();

  return (
    <main className="flex-1 overflow-y-auto bg-ks-bg">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col px-6 py-10 md:px-10 md:py-14">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ks-border pb-6">
          <div>
            <h1 className="text-[26px] font-semibold tracking-tight text-ks-text">
              {t('personPicker.title')}
            </h1>
            <p className="mt-1.5 text-[14px] text-ks-muted">
              {t('personPicker.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex h-9 items-center gap-2 rounded-[6px] border border-ks-border bg-ks-surface px-3 text-[13px] font-medium text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text"
            >
              <Settings className="h-4 w-4" />
              <span className="whitespace-nowrap">{t('personPicker.settings')}</span>
            </button>
            <button
              type="button"
              onClick={onAddPerson}
              className="flex h-9 items-center gap-1.5 rounded-[6px] bg-ks-accent px-4 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span className="whitespace-nowrap">{t('personPicker.addPerson')}</span>
            </button>
          </div>
        </div>

        {/* Profiles Grid or Empty State */}
        {people.length === 0 ? (
          <div className="mt-12 flex flex-col items-center justify-center rounded-[8px] border border-dashed border-ks-border bg-ks-surface/50 px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-[8px] border border-ks-border bg-ks-surface-2 text-ks-muted">
              <Users className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-[16px] font-semibold text-ks-text">
              {t('personPicker.emptyTitle')}
            </h2>
            <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-ks-muted">
              {t('personPicker.emptyDescription')}
            </p>
            <button
              type="button"
              onClick={onAddPerson}
              className="mt-5 flex h-9 items-center gap-1.5 rounded-[6px] bg-ks-accent px-4 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>{t('personPicker.addPerson')}</span>
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {people.map((person) => {
              const counts = countsByPerson[person.id] ?? { categories: 0, items: 0 };
              return (
                <div
                  key={person.id}
                  className="group relative flex flex-col rounded-[8px] border border-ks-border bg-ks-surface transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2"
                >
                  {/* Main clickable body */}
                  <button
                    type="button"
                    onClick={() => onSelectPerson(person.id)}
                    className="flex flex-1 flex-col p-5 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ks-accent rounded-t-[8px]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <PersonAvatar
                          name={person.name}
                          color={person.avatarColor}
                          image={person.avatarImage}
                          size="md"
                        />
                        <div className="min-w-0">
                          <h2 className="truncate text-[16px] font-semibold text-ks-text transition-colors duration-[170ms] group-hover:text-ks-accent-fg">
                            {person.name}
                          </h2>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-ks-muted">
                            <span className="font-mono tabular-nums">
                              {counts.items}{' '}
                              {pluralizeByLang(
                                counts.items,
                                language,
                                t('common.itemSingular'),
                                t('common.itemFew'),
                                t('common.itemMany')
                              )}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {counts.categories}{' '}
                              {pluralizeByLang(
                                counts.categories,
                                language,
                                t('common.categorySingular'),
                                t('common.categoryFew'),
                                t('common.categoryMany')
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {person.birthday && (
                      <div className="mt-4 flex items-center gap-1.5 text-[12px] text-ks-muted">
                        <Cake className="h-3.5 w-3.5 shrink-0 text-ks-accent-fg" />
                        <span>
                          {t('personPicker.birthdayLabel', {
                            date: formatBirthday(person.birthday, false, language),
                          })}
                        </span>
                      </div>
                    )}

                    {/* Quick facts as clean key-value rows (zero pill clutter) */}
                    {person.quickInfo.length > 0 && (
                      <dl className="mt-4 space-y-1.5 border-t border-ks-border pt-3.5 text-[12px]">
                        {person.quickInfo.slice(0, 4).map((fact) => (
                          <div key={fact.id} className="flex items-baseline justify-between gap-3">
                            <dt className="shrink-0 text-ks-subtle">{fact.label}</dt>
                            <dd className="truncate text-right text-ks-text-2">{fact.value}</dd>
                          </div>
                        ))}
                        {person.quickInfo.length > 4 && (
                          <div className="pt-0.5 font-mono text-[11px] text-ks-subtle">
                            {t('common.moreCount', { count: person.quickInfo.length - 4 })}
                          </div>
                        )}
                      </dl>
                    )}

                    {person.quickInfo.length === 0 && person.bioNote && (
                      <p className="mt-4 line-clamp-2 border-t border-ks-border pt-3.5 text-[12px] leading-relaxed text-ks-muted">
                        {person.bioNote}
                      </p>
                    )}
                  </button>

                  {/* Footer action bar */}
                  <div className="flex items-center justify-between border-t border-ks-border bg-ks-chrome/80 px-4 py-2.5 rounded-b-[8px]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditPerson(person)}
                        title={t('personPicker.editProfileTitle')}
                        aria-label={t('personPicker.editPersonAria', { name: person.name })}
                        className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeletePerson(person)}
                        title={t('personPicker.deleteProfileTitle')}
                        aria-label={t('personPicker.deletePersonAria', { name: person.name })}
                        className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectPerson(person.id)}
                      className="flex items-center gap-1.5 text-[12px] font-medium text-ks-muted transition-colors duration-[170ms] group-hover:text-ks-accent-fg"
                    >
                      <span>{t('personPicker.openWorkspace')}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-[170ms] group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Add Person Quick Card */}
            <button
              type="button"
              onClick={onAddPerson}
              className="flex min-h-[210px] flex-col items-center justify-center gap-2.5 rounded-[8px] border border-dashed border-ks-border bg-ks-chrome/40 p-6 text-ks-muted transition-colors duration-[170ms] hover:border-ks-accent-border hover:bg-ks-surface hover:text-ks-text"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-ks-border bg-ks-surface-2 text-ks-accent-fg">
                <Plus className="h-5 w-5" />
              </div>
              <span className="text-[13px] font-medium">{t('personPicker.addNewPersonCard')}</span>
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
