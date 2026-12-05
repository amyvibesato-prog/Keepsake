import {
  Calendar,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Settings,
  Trophy,
  Users,
} from 'lucide-react';
import type { TranslationKey } from '../i18n/types';
import { useI18n } from '../i18n/useI18n';
import type { Category, Person, WorkspaceSection } from '../types/models';
import { PersonAvatar } from './PersonAvatar';

interface SidebarProps {
  person: Person;
  collapsed: boolean;
  activeSection: WorkspaceSection;
  pinnedCategories: Category[];
  selectedCategoryId: string | null;
  calendarReminderCount?: number;
  onToggleCollapse: () => void;
  onSelectSection: (section: WorkspaceSection) => void;
  onSelectPinnedCategory: (categoryId: string) => void;
  onOpenPersonBio: () => void;
  onSwitchPerson: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: {
  id: WorkspaceSection;
  labelKey: TranslationKey;
  icon: typeof LayoutGrid;
}[] = [
  { id: 'canvas', labelKey: 'sidebar.canvas', icon: LayoutGrid },
  { id: 'tops', labelKey: 'sidebar.tops', icon: Trophy },
  { id: 'calendar', labelKey: 'sidebar.calendar', icon: Calendar },
];

export function Sidebar({
  person,
  collapsed,
  activeSection,
  pinnedCategories,
  selectedCategoryId,
  calendarReminderCount = 0,
  onToggleCollapse,
  onSelectSection,
  onSelectPinnedCategory,
  onOpenPersonBio,
  onSwitchPerson,
  onOpenSettings,
}: SidebarProps) {
  const { t } = useI18n();

  return (
    <aside
      aria-label={t('sidebar.navAria')}
      className={`flex shrink-0 flex-col border-r border-ks-border bg-ks-chrome transition-[width] duration-[170ms] ${
        collapsed ? 'w-[58px]' : 'w-[228px]'
      }`}
    >
      {/* Top: Active Person Badge + Collapse toggle */}
      <div
        className={`flex h-[52px] shrink-0 items-center border-b border-ks-border ${
          collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3'
        }`}
      >
        {!collapsed && (
          <button
            type="button"
            onClick={onOpenPersonBio}
            title={t('sidebar.openPersonBioTitle')}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[6px] px-1.5 py-1 text-left transition-colors duration-[170ms] hover:bg-ks-surface-2"
          >
            <PersonAvatar
              name={person.name}
              color={person.avatarColor}
              image={person.avatarImage}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-ks-text">
                {person.name}
              </div>
              <div className="truncate text-[11px] text-ks-subtle">
                {person.quickInfo.length > 0
                  ? `${person.quickInfo[0].label}: ${person.quickInfo[0].value}`
                  : t('sidebar.quickReference')}
              </div>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          title={
            collapsed
              ? t('sidebar.expandSidebarTitle')
              : t('sidebar.collapseSidebarTitle')
          }
          aria-label={
            collapsed ? t('sidebar.expandSidebarAria') : t('sidebar.collapseSidebarAria')
          }
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-ks-border bg-ks-surface text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Collapsed Person Quick Avatar trigger */}
      {collapsed && (
        <div className="flex justify-center border-b border-ks-border py-2.5">
          <button
            type="button"
            onClick={onOpenPersonBio}
            title={t('sidebar.collapsedPersonTitle', { name: person.name })}
            className="rounded-[6px] p-0.5 transition-opacity duration-[170ms] hover:opacity-90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ks-accent"
          >
            <PersonAvatar
              name={person.name}
              color={person.avatarColor}
              image={person.avatarImage}
              size="sm"
            />
          </button>
        </div>
      )}

      {/* Main Navigation */}
      <nav className="space-y-1 p-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const label = t(item.labelKey);
          const isActive = activeSection === item.id;
          const showReminderBadge =
            item.id === 'calendar' && calendarReminderCount > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              title={
                collapsed
                  ? showReminderBadge
                    ? `${label} (${calendarReminderCount})`
                    : label
                  : undefined
              }
              className={`relative flex h-9 w-full items-center rounded-[6px] border text-[13px] font-medium transition-colors duration-[170ms] ${
                collapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
              } ${
                isActive
                  ? 'border-ks-accent-border bg-ks-accent-soft text-ks-accent-fg'
                  : 'border-transparent text-ks-muted hover:bg-ks-surface-2 hover:text-ks-text'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate whitespace-nowrap">{label}</span>}
              {showReminderBadge && !collapsed && (
                <span
                  aria-label={t('sidebar.activeRemindersAria', {
                    count: calendarReminderCount,
                  })}
                  className="ml-auto inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-[5px] bg-ks-accent-soft px-1 font-mono text-[10px] font-semibold tabular-nums text-ks-accent-fg"
                >
                  {calendarReminderCount > 9 ? '9+' : calendarReminderCount}
                </span>
              )}
              {showReminderBadge && collapsed && (
                <span
                  aria-label={t('sidebar.activeRemindersAria', {
                    count: calendarReminderCount,
                  })}
                  className="absolute top-1 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-ks-accent px-1 font-mono text-[9px] font-bold tabular-nums text-ks-accent-text"
                >
                  {calendarReminderCount > 9 ? '9+' : calendarReminderCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Pinned categories section */}
      <div className="mt-1 flex-1 overflow-y-auto border-t border-ks-border p-2">
        {!collapsed ? (
          <div className="mb-1.5 flex items-center justify-between px-2.5 pt-1 text-[11px] font-medium text-ks-subtle">
            <span>{t('sidebar.pinnedHeading')}</span>
            <span className="font-mono tabular-nums">{pinnedCategories.length}</span>
          </div>
        ) : (
          <div
            className="mb-1 flex justify-center py-1 text-ks-faint"
            title={t('sidebar.pinnedCategoriesTitle')}
          >
            <Pin className="h-3 w-3" />
          </div>
        )}

        {pinnedCategories.length === 0 ? (
          !collapsed && (
            <div className="px-2.5 py-2 text-[12px] leading-relaxed text-ks-faint">
              {t('sidebar.pinnedEmpty')}
            </div>
          )
        ) : (
          <div className="space-y-0.5">
            {pinnedCategories.map((cat) => {
              const isSelected = activeSection === 'canvas' && selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectPinnedCategory(cat.id)}
                  title={cat.name}
                  className={`flex h-8 w-full items-center rounded-[6px] border text-[12px] transition-colors duration-[170ms] ${
                    collapsed ? 'justify-center px-0' : 'gap-2 px-2.5'
                  } ${
                    isSelected
                      ? 'border-ks-accent-border bg-ks-accent-soft font-medium text-ks-text'
                      : 'border-transparent text-ks-muted hover:bg-ks-surface-2 hover:text-ks-text'
                  }`}
                >
                  <Pin
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isSelected ? 'text-ks-accent-fg' : 'text-ks-subtle'
                    }`}
                  />
                  {!collapsed && <span className="truncate whitespace-nowrap">{cat.name}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom controls: Switch person + Settings */}
      <div className="shrink-0 space-y-1 border-t border-ks-border p-2">
        <button
          type="button"
          onClick={onSwitchPerson}
          title={collapsed ? t('sidebar.switchPerson') : undefined}
          className={`flex h-9 w-full items-center rounded-[6px] border border-transparent text-[13px] font-medium text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-2 hover:text-ks-text ${
            collapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
          }`}
        >
          <Users className="h-4 w-4 shrink-0" />
          {!collapsed && (
            <span className="truncate whitespace-nowrap">{t('sidebar.switchPerson')}</span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title={collapsed ? t('sidebar.settings') : undefined}
          className={`flex h-9 w-full items-center rounded-[6px] border border-transparent text-[13px] font-medium text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-2 hover:text-ks-text ${
            collapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
          }`}
        >
          <Settings className="h-4 w-4 shrink-0" />
          {!collapsed && (
            <span className="truncate whitespace-nowrap">{t('sidebar.settings')}</span>
          )}
        </button>
      </div>
    </aside>
  );
}
