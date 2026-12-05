import { Calendar, LayoutGrid, Trophy } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CategoryModal } from './components/CategoryModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ImageLightbox } from './components/ImageLightbox';
import { ItemModal } from './components/ItemModal';
import { PersonBioModal } from './components/PersonBioModal';
import { PersonModal } from './components/PersonModal';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { ToastContainer } from './components/ToastContainer';
import { TopRowModal } from './components/TopRowModal';
import { useKeepsakeStore } from './hooks/useKeepsakeStore';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useReminders } from './hooks/useReminders';
import { useUpdater } from './hooks/useUpdater';
import { I18nProvider, useI18n } from './i18n/useI18n';
import type {
  CalendarEvent,
  Category,
  Item,
  ItemImage,
  Person,
  Tag,
  TopTierRow,
  ViewMode,
  WorkspaceSection,
} from './types/models';
import { parseIsoDate, todayIsoDate } from './utils/date';
import type { CalendarDisplayEvent } from './utils/reminders';
import { CalendarView } from './views/CalendarView';
import { CanvasView, type OwnedFilterMode } from './views/CanvasView';
import { DateDetailView, type DateDetailDraft } from './views/DateDetailView';
import { PersonPickerView } from './views/PersonPickerView';
import { TopsView } from './views/TopsView';

type PendingConfirm =
  | { type: 'delete-person'; person: Person }
  | { type: 'clear-person-data'; person: Person }
  | { type: 'delete-category'; category: Category }
  | { type: 'clear-category'; category: Category }
  | { type: 'delete-tag'; tag: Tag }
  | { type: 'delete-item'; item: Item }
  | { type: 'delete-top-row'; row: TopTierRow }
  | { type: 'delete-calendar-event'; event: CalendarEvent }
  | { type: 'reset-demo' }
  | null;

interface LightboxState {
  open: boolean;
  images: ItemImage[];
  initialIndex: number;
  title?: string;
  sourceItem?: Item | null;
}

export default function App() {
  const store = useKeepsakeStore();

  return (
    <I18nProvider language={store.settings.language}>
      <AppWorkspace store={store} />
    </I18nProvider>
  );
}

function AppWorkspace({ store }: { store: ReturnType<typeof useKeepsakeStore> }) {
  const { language, t } = useI18n();

  // Workspace navigation & filter state (React state — no router paths)
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('canvas');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [expandedParentId, setExpandedParentId] = useState<string | null>(null);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [ownedFilter, setOwnedFilter] = useState<OwnedFilterMode>('all');
  const [tabooOnly, setTabooOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('card');

  // Calendar view state
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [activeDateDetail, setActiveDateDetail] = useState<DateDetailDraft | null>(null);

  const reminders = useReminders(
    store.activeCalendarEvents,
    store.activePerson,
    store.settings.remindersEnabled,
    language
  );

  const updater = useUpdater(store.pushToast, language);

  // Modals state
  const [personModalState, setPersonModalState] = useState<{
    open: boolean;
    person: Person | null;
  }>({ open: false, person: null });
  const [bioModalOpen, setBioModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [categoryModalState, setCategoryModalState] = useState<{
    open: boolean;
    category: Category | null;
    defaultParentId: string | null;
  }>({ open: false, category: null, defaultParentId: null });
  const [itemModalState, setItemModalState] = useState<{
    open: boolean;
    item: Item | null;
  }>({ open: false, item: null });
  const [topRowModalState, setTopRowModalState] = useState<{
    open: boolean;
    row: TopTierRow | null;
    scopeCategoryId: string | null;
  }>({ open: false, row: null, scopeCategoryId: null });
  const [lightboxState, setLightboxState] = useState<LightboxState>({
    open: false,
    images: [],
    initialIndex: 0,
  });
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Sync default view mode when settings finish hydrating
  useEffect(() => {
    setViewMode(store.settings.defaultViewMode);
  }, [store.settings.defaultViewMode]);

  const resetSecondaryFilters = useCallback(() => {
    setSelectedTagIds([]);
    setOwnedFilter('all');
    setTabooOnly(false);
  }, []);

  const handleToggleTagFilter = useCallback((tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  }, []);

  // Reset per-person canvas & calendar state when switching people
  const handleSelectPerson = useCallback(
    (personId: string) => {
      store.setActivePersonId(personId);
      setActiveSection('canvas');
      setSelectedCategoryId(null);
      setExpandedParentId(null);
      setSearchQuery('');
      setSelectedCalendarDate(null);
      setActiveDateDetail(null);
      resetSecondaryFilters();
    },
    [store, resetSecondaryFilters]
  );

  const handleSwitchPerson = useCallback(() => {
    store.setActivePersonId(null);
    setSelectedCategoryId(null);
    setExpandedParentId(null);
    setSearchQuery('');
    setSelectedCalendarDate(null);
    setActiveDateDetail(null);
    resetSecondaryFilters();
  }, [store, resetSecondaryFilters]);

  const handleSelectSection = useCallback((section: WorkspaceSection) => {
    setActiveSection(section);
    if (section === 'calendar') {
      setActiveDateDetail(null);
    }
  }, []);

  const handleOpenCalendarEventDetail = useCallback((displayEvent: CalendarDisplayEvent) => {
    setActiveDateDetail({
      event: displayEvent.sourceEvent,
      initialDate: displayEvent.occurrenceDate,
      isVirtualBirthday: displayEvent.isVirtualBirthday,
    });
  }, []);

  const handleCreateCalendarEvent = useCallback((isoDate?: string) => {
    setActiveDateDetail({
      event: null,
      initialDate: isoDate || todayIsoDate(),
      isVirtualBirthday: false,
    });
  }, []);

  // Category selection with expandable subcategories
  const handleSelectCategory = useCallback(
    (categoryId: string | null) => {
      if (categoryId === null) {
        setSelectedCategoryId(null);
        setExpandedParentId(null);
        return;
      }

      const cat = store.activeCategories.find((c) => c.id === categoryId);
      if (!cat) {
        setSelectedCategoryId(null);
        setExpandedParentId(null);
        return;
      }

      setSelectedCategoryId(cat.id);
      if (cat.parentId === null) {
        const hasChildren = store.activeCategories.some((c) => c.parentId === cat.id);
        setExpandedParentId(hasChildren ? cat.id : null);
      } else {
        setExpandedParentId(cat.parentId);
      }
    },
    [store.activeCategories]
  );

  const handleSelectPinnedCategory = useCallback(
    (categoryId: string) => {
      setActiveSection('canvas');
      handleSelectCategory(categoryId);
    },
    [handleSelectCategory]
  );

  const handleToggleSidebar = useCallback(() => {
    store.updateSettings({ sidebarCollapsed: !store.settings.sidebarCollapsed });
  }, [store]);

  const handleViewModeChange = useCallback(
    (mode: ViewMode) => {
      setViewMode(mode);
      store.updateSettings({ defaultViewMode: mode });
    },
    [store]
  );

  // Layout-independent keyboard shortcuts (strictly e.code)
  const shortcuts = useMemo(
    () => [
      {
        code: 'KeyK',
        ctrlOrMeta: true,
        allowInInput: true,
        enabled: Boolean(store.activePerson) && activeSection === 'canvas',
        handler: () => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        },
      },
      {
        code: 'KeyB',
        ctrlOrMeta: true,
        allowInInput: true,
        enabled: Boolean(store.activePerson),
        handler: () => {
          handleToggleSidebar();
        },
      },
    ],
    [store.activePerson, activeSection, handleToggleSidebar]
  );
  useKeyboardShortcuts(shortcuts);

  // Execute confirmed destructive action
  const handleConfirmAction = useCallback(async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);

    if (action.type === 'delete-person') {
      await store.deletePerson(action.person.id);
    } else if (action.type === 'clear-person-data') {
      await store.clearPersonData(action.person.id);
      setSelectedCategoryId(null);
      setExpandedParentId(null);
      setSearchQuery('');
      setSelectedCalendarDate(null);
      setActiveDateDetail(null);
      resetSecondaryFilters();
    } else if (action.type === 'clear-category') {
      await store.clearCategory(action.category.id);
    } else if (action.type === 'delete-category') {
      if (
        selectedCategoryId === action.category.id ||
        expandedParentId === action.category.id
      ) {
        setSelectedCategoryId(null);
        setExpandedParentId(null);
      }
      await store.deleteCategory(action.category.id);
    } else if (action.type === 'delete-tag') {
      setSelectedTagIds((prev) => prev.filter((id) => id !== action.tag.id));
      await store.deleteTag(action.tag.id);
    } else if (action.type === 'delete-item') {
      await store.deleteItem(action.item.id);
    } else if (action.type === 'delete-top-row') {
      await store.deleteTopRow(action.row.id);
    } else if (action.type === 'delete-calendar-event') {
      await store.deleteCalendarEvent(action.event.id);
      setActiveDateDetail(null);
    } else if (action.type === 'reset-demo') {
      await store.resetDemoData();
      setSelectedCategoryId(null);
      setExpandedParentId(null);
      setSearchQuery('');
      setSelectedCalendarDate(null);
      setActiveDateDetail(null);
      resetSecondaryFilters();
    }
  }, [
    pendingConfirm,
    store,
    selectedCategoryId,
    expandedParentId,
    resetSecondaryFilters,
  ]);

  const confirmDialogProps = useMemo(() => {
    if (!pendingConfirm) return null;
    switch (pendingConfirm.type) {
      case 'delete-person':
        return {
          title: t('confirm.deletePersonTitle', { name: pendingConfirm.person.name }),
          description: t('confirm.deletePersonDesc'),
          confirmLabel: t('confirm.deletePersonConfirm'),
        };
      case 'clear-person-data':
        return {
          title: t('confirm.clearPersonDataTitle', { name: pendingConfirm.person.name }),
          description: t('confirm.clearPersonDataDesc'),
          confirmLabel: t('confirm.clearPersonDataConfirm'),
        };
      case 'clear-category': {
        const hasSubs = store.activeCategories.some(
          (c) => c.parentId === pendingConfirm.category.id
        );
        return {
          title: t('confirm.clearCategoryTitle', { name: pendingConfirm.category.name }),
          description: hasSubs
            ? t('confirm.clearCategoryWithSubsDesc')
            : t('confirm.clearCategoryDesc'),
          confirmLabel: t('confirm.clearCategoryConfirm'),
        };
      }
      case 'delete-category': {
        const hasSubs = store.activeCategories.some(
          (c) => c.parentId === pendingConfirm.category.id
        );
        return {
          title: t('confirm.deleteCategoryTitle', { name: pendingConfirm.category.name }),
          description: hasSubs
            ? t('confirm.deleteCategoryWithSubsDesc')
            : t('confirm.deleteCategoryDesc'),
          confirmLabel: t('confirm.deleteCategoryConfirm'),
        };
      }
      case 'delete-tag':
        return {
          title: t('confirm.deleteTagTitle', { name: pendingConfirm.tag.name }),
          description: t('confirm.deleteTagDesc'),
          confirmLabel: t('confirm.deleteTagConfirm'),
        };
      case 'delete-item':
        return {
          title: t('confirm.deleteItemTitle'),
          description: t('confirm.deleteItemDesc', { title: pendingConfirm.item.title }),
          confirmLabel: t('confirm.deleteItemConfirm'),
        };
      case 'delete-top-row':
        return {
          title: t('confirm.deleteTopRowTitle', { title: pendingConfirm.row.title }),
          description: t('confirm.deleteTopRowDesc'),
          confirmLabel: t('confirm.deleteTopRowConfirm'),
        };
      case 'delete-calendar-event':
        return {
          title: t('confirm.deleteEventTitle', { title: pendingConfirm.event.title }),
          description: t('confirm.deleteEventDesc'),
          confirmLabel: t('confirm.deleteEventConfirm'),
        };
      case 'reset-demo':
        return {
          title: t('confirm.resetDemoTitle'),
          description: t('confirm.resetDemoDesc'),
          confirmLabel: t('confirm.resetDemoConfirm'),
        };
    }
  }, [pendingConfirm, store.activeCategories, t]);

  const pinnedCategories = useMemo(
    () => store.activeCategories.filter((c) => c.pinned && c.parentId === null),
    [store.activeCategories]
  );

  const globalTopRows = useMemo(
    () => store.activeTopRows.filter((r) => r.categoryId === null),
    [store.activeTopRows]
  );

  const activeCategoryObj = useMemo(
    () =>
      selectedCategoryId
        ? store.activeCategories.find((c) => c.id === selectedCategoryId) ?? null
        : null,
    [store.activeCategories, selectedCategoryId]
  );

  const sectionMeta = useMemo(() => {
    if (activeSection === 'tops') return { title: t('sidebar.tops'), icon: Trophy };
    if (activeSection === 'calendar') return { title: t('sidebar.calendar'), icon: Calendar };
    return { title: t('sidebar.canvas'), icon: LayoutGrid };
  }, [activeSection, t]);

  const SectionIcon = sectionMeta.icon;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-ks-bg text-ks-text">
      {/* Slim Desktop TitleBar */}
      <TitleBar
        updaterState={updater.state}
        activePersonName={store.activePerson?.name}
        onCheckForUpdates={() => void updater.checkForUpdates()}
        onDownloadUpdate={() => void updater.downloadUpdate()}
        onInstallUpdate={() => void updater.installUpdate()}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Loading / Storage Error / Main Content */}
      {store.isLoading ? (
        <div className="flex flex-1 items-center justify-center bg-ks-bg">
          <div className="flex items-center gap-2.5 rounded-[6px] border border-ks-border bg-ks-surface px-4 py-2.5 text-[13px] text-ks-muted">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ks-border border-t-ks-accent" />
            <span>{t('common.loadingStorage')}</span>
          </div>
        </div>
      ) : store.error ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md rounded-[8px] border border-red-500/30 bg-ks-surface p-5 text-[13px]">
            <h2 className="font-semibold text-ks-text">{t('common.storageErrorTitle')}</h2>
            <p className="mt-1.5 text-ks-muted">{store.error}</p>
          </div>
        </div>
      ) : !store.activePerson ? (
        /* Entry Screen: Person Picker */
        <PersonPickerView
          people={store.people}
          countsByPerson={store.countsByPerson}
          onSelectPerson={handleSelectPerson}
          onAddPerson={() => setPersonModalState({ open: true, person: null })}
          onEditPerson={(person) => setPersonModalState({ open: true, person })}
          onRequestDeletePerson={(person) =>
            setPendingConfirm({ type: 'delete-person', person })
          }
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : (
        /* Active Person Workspace Shell */
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <Sidebar
            person={store.activePerson}
            collapsed={store.settings.sidebarCollapsed}
            activeSection={activeSection}
            pinnedCategories={pinnedCategories}
            selectedCategoryId={selectedCategoryId}
            calendarReminderCount={reminders.badgeCount}
            onToggleCollapse={handleToggleSidebar}
            onSelectSection={handleSelectSection}
            onSelectPinnedCategory={handleSelectPinnedCategory}
            onOpenPersonBio={() => setBioModalOpen(true)}
            onSwitchPerson={handleSwitchPerson}
            onOpenSettings={() => setSettingsOpen(true)}
          />

          <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-ks-bg">
            {/* Workspace Top Header Bar */}
            <div className="flex h-[52px] shrink-0 items-center justify-between gap-4 border-b border-ks-border bg-ks-chrome px-5">
              {/* Left Breadcrumb */}
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-ks-border bg-ks-surface text-ks-text">
                  <SectionIcon className="h-3.5 w-3.5" />
                </div>
                <div className="flex min-w-0 items-center gap-2 text-[14px]">
                  <span className="whitespace-nowrap font-semibold text-ks-text">
                    {sectionMeta.title}
                  </span>
                  <span className="text-ks-faint" aria-hidden="true">
                    /
                  </span>
                  <span className="truncate text-ks-muted">{store.activePerson.name}</span>
                  {activeSection === 'canvas' && activeCategoryObj && (
                    <>
                      <span className="hidden text-ks-faint sm:inline" aria-hidden="true">
                        /
                      </span>
                      <span className="hidden max-w-[180px] truncate text-ks-accent-fg sm:inline">
                        {activeCategoryObj.name}
                      </span>
                    </>
                  )}
                  {activeSection === 'calendar' && activeDateDetail && (
                    <>
                      <span className="hidden text-ks-faint sm:inline" aria-hidden="true">
                        /
                      </span>
                      <span className="hidden max-w-[220px] truncate text-ks-accent-fg sm:inline">
                        {activeDateDetail.event?.title ??
                          (activeDateDetail.isVirtualBirthday
                            ? t('workspace.birthday')
                            : t('workspace.newEvent'))}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Right Workspace Utility Controls */}
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleSidebar}
                  title={t('workspace.toggleSidebarTitle')}
                  className="hidden h-8 items-center rounded-[6px] border border-ks-border bg-ks-surface px-2.5 font-mono text-[11px] text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text lg:flex"
                >
                  Ctrl+B
                </button>
              </div>
            </div>

            {/* Active Workspace Section */}
            {activeSection === 'canvas' && (
              <CanvasView
                categories={store.activeCategories}
                tags={store.activeTags}
                items={store.activeItems}
                topRows={store.activeTopRows}
                selectedCategoryId={selectedCategoryId}
                expandedParentId={expandedParentId}
                selectedTagIds={selectedTagIds}
                ownedFilter={ownedFilter}
                tabooOnly={tabooOnly}
                searchQuery={searchQuery}
                viewMode={viewMode}
                searchInputRef={searchInputRef}
                onSearchChange={setSearchQuery}
                onViewModeChange={handleViewModeChange}
                onSelectCategory={handleSelectCategory}
                onToggleTagFilter={handleToggleTagFilter}
                onOwnedFilterChange={setOwnedFilter}
                onToggleTabooOnly={() => setTabooOnly((prev) => !prev)}
                onResetFilters={resetSecondaryFilters}
                onAddCategory={(parentId = null) =>
                  setCategoryModalState({
                    open: true,
                    category: null,
                    defaultParentId: parentId,
                  })
                }
                onEditCategory={(category) =>
                  setCategoryModalState({
                    open: true,
                    category,
                    defaultParentId: category.parentId,
                  })
                }
                onTogglePinCategory={store.toggleCategoryPin}
                onRequestClearCategory={(category) =>
                  setPendingConfirm({ type: 'clear-category', category })
                }
                onRequestDeleteCategory={(category) =>
                  setPendingConfirm({ type: 'delete-category', category })
                }
                onAddItem={() => setItemModalState({ open: true, item: null })}
                onOpenItem={(item) => setItemModalState({ open: true, item })}
                onOpenLightbox={(images, index, item) =>
                  setLightboxState({
                    open: true,
                    images,
                    initialIndex: index,
                    title: item.title,
                    sourceItem: item,
                  })
                }
                onToggleItemOwned={store.toggleItemOwned}
                onRequestDeleteItem={(item) =>
                  setPendingConfirm({ type: 'delete-item', item })
                }
                onAddTopRow={(scopeCatId) =>
                  setTopRowModalState({
                    open: true,
                    row: null,
                    scopeCategoryId: scopeCatId,
                  })
                }
                onEditTopRow={(row) =>
                  setTopRowModalState({
                    open: true,
                    row,
                    scopeCategoryId: row.categoryId,
                  })
                }
                onQuickSaveTopRow={async (input) => {
                  await store.saveTopRow(input);
                }}
                onCreateDefaultTopRows={store.createDefaultTopRows}
                onReorderTopRow={store.reorderTopRow}
                onRequestDeleteTopRow={(row) =>
                  setPendingConfirm({ type: 'delete-top-row', row })
                }
                onMoveItemInTops={store.moveItemInTops}
              />
            )}

            {activeSection === 'tops' && (
              <TopsView
                scopeCategoryId={null}
                rows={globalTopRows}
                items={store.activeItems}
                onAddRow={() =>
                  setTopRowModalState({
                    open: true,
                    row: null,
                    scopeCategoryId: null,
                  })
                }
                onEditRow={(row) =>
                  setTopRowModalState({
                    open: true,
                    row,
                    scopeCategoryId: null,
                  })
                }
                onQuickSaveRow={async (input) => {
                  await store.saveTopRow(input);
                }}
                onCreateDefaultRows={() => store.createDefaultTopRows(null)}
                onReorderRow={(rowId, dir) => store.reorderTopRow(rowId, dir, null)}
                onRequestDeleteRow={(row) =>
                  setPendingConfirm({ type: 'delete-top-row', row })
                }
                onMoveItem={(itemId, targetRowId, targetIdx) =>
                  void store.moveItemInTops(itemId, targetRowId, targetIdx, null)
                }
                onAddItem={() => setItemModalState({ open: true, item: null })}
                onOpenItem={(item) => setItemModalState({ open: true, item })}
                onOpenLightbox={(images, index, item) =>
                  setLightboxState({
                    open: true,
                    images,
                    initialIndex: index,
                    title: item.title,
                    sourceItem: item,
                  })
                }
              />
            )}

            {activeSection === 'calendar' &&
              (activeDateDetail ? (
                <DateDetailView
                  person={store.activePerson}
                  draft={activeDateDetail}
                  tags={store.activeTags}
                  items={store.activeItems}
                  isLightboxOpen={lightboxState.open}
                  onBack={() => setActiveDateDetail(null)}
                  onSave={async (input) => {
                    const saved = await store.saveCalendarEvent(input);
                    if (saved) {
                      const targetIso =
                        saved.isBirthdayLinked && activeDateDetail.initialDate
                          ? activeDateDetail.initialDate
                          : saved.date;
                      const parsed = parseIsoDate(targetIso);
                      if (parsed) {
                        setCalendarMonth({ year: parsed.year, month: parsed.month - 1 });
                      }
                      setSelectedCalendarDate(targetIso);
                      setActiveDateDetail(null);
                    }
                    return saved;
                  }}
                  onRequestDelete={(event) =>
                    setPendingConfirm({ type: 'delete-calendar-event', event })
                  }
                  onCreateTag={store.saveTag}
                  onRequestDeleteTag={(tag) =>
                    setPendingConfirm({ type: 'delete-tag', tag })
                  }
                  onOpenItem={(item) => setItemModalState({ open: true, item })}
                  onOpenLightbox={(images, index, title) =>
                    setLightboxState({
                      open: true,
                      images,
                      initialIndex: index,
                      title,
                      sourceItem: null,
                    })
                  }
                  onNotify={store.pushToast}
                />
              ) : (
                <CalendarView
                  person={store.activePerson}
                  events={store.activeCalendarEvents}
                  tags={store.activeTags}
                  items={store.activeItems}
                  upcomingReminders={reminders.upcomingReminders}
                  remindersEnabled={store.settings.remindersEnabled}
                  viewYear={calendarMonth.year}
                  viewMonth={calendarMonth.month}
                  selectedDate={selectedCalendarDate}
                  isLightboxOpen={lightboxState.open}
                  onChangeMonth={(year, month) => setCalendarMonth({ year, month })}
                  onSelectDate={setSelectedCalendarDate}
                  onOpenEventDetail={handleOpenCalendarEventDetail}
                  onCreateEvent={handleCreateCalendarEvent}
                  onOpenLightbox={(images, index, title) =>
                    setLightboxState({
                      open: true,
                      images,
                      initialIndex: index,
                      title,
                      sourceItem: null,
                    })
                  }
                />
              ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <PersonModal
        isOpen={personModalState.open}
        person={personModalState.person}
        onClose={() => setPersonModalState({ open: false, person: null })}
        onSave={async (input) => {
          await store.savePerson(input);
        }}
        onError={(msg) => store.pushToast(msg, 'error')}
      />

      <PersonBioModal
        isOpen={bioModalOpen}
        person={store.activePerson}
        onClose={() => setBioModalOpen(false)}
        onEdit={(person) => setPersonModalState({ open: true, person })}
        onRequestClearData={(person) =>
          setPendingConfirm({ type: 'clear-person-data', person })
        }
      />

      <CategoryModal
        isOpen={categoryModalState.open}
        category={categoryModalState.category}
        defaultParentId={categoryModalState.defaultParentId}
        allCategories={store.activeCategories}
        onClose={() =>
          setCategoryModalState({ open: false, category: null, defaultParentId: null })
        }
        onSave={async (input) => {
          const saved = await store.saveCategory(input);
          if (saved && saved.parentId) {
            setExpandedParentId(saved.parentId);
          }
        }}
        onRequestDelete={(category) =>
          setPendingConfirm({ type: 'delete-category', category })
        }
      />

      <TopRowModal
        isOpen={topRowModalState.open}
        row={topRowModalState.row}
        scopeCategoryId={topRowModalState.scopeCategoryId}
        onClose={() =>
          setTopRowModalState({ open: false, row: null, scopeCategoryId: null })
        }
        onSave={async (input) => {
          await store.saveTopRow(input);
        }}
        onRequestDelete={(row) =>
          setPendingConfirm({ type: 'delete-top-row', row })
        }
      />

      <ItemModal
        isOpen={itemModalState.open}
        item={itemModalState.item}
        defaultCategoryId={activeSection === 'canvas' ? selectedCategoryId : null}
        categories={store.activeCategories}
        tags={store.activeTags}
        isLightboxOpen={lightboxState.open}
        onClose={() => setItemModalState({ open: false, item: null })}
        onSave={async (input) => {
          await store.saveItem(input);
        }}
        onCreateTag={store.saveTag}
        onRequestDeleteTag={(tag) => setPendingConfirm({ type: 'delete-tag', tag })}
        onRequestDelete={(item) => setPendingConfirm({ type: 'delete-item', item })}
        onOpenLightbox={(images, index, title) =>
          setLightboxState({
            open: true,
            images,
            initialIndex: index,
            title,
            sourceItem: null,
          })
        }
        onNotify={store.pushToast}
      />

      <ImageLightbox
        isOpen={lightboxState.open}
        images={lightboxState.images}
        initialIndex={lightboxState.initialIndex}
        itemTitle={lightboxState.title}
        onClose={() =>
          setLightboxState((prev) => ({ ...prev, open: false, sourceItem: null }))
        }
        onEditItem={
          lightboxState.sourceItem
            ? () => {
                const target = lightboxState.sourceItem;
                if (target) setItemModalState({ open: true, item: target });
              }
            : undefined
        }
      />

      <SettingsModal
        isOpen={settingsOpen}
        adapter={store.adapter}
        settings={store.settings}
        notificationPermission={reminders.notificationPermission}
        updaterState={updater.state}
        onUpdateSettings={store.updateSettings}
        onSaveAccentPreset={store.saveAccentPreset}
        onDeleteAccentPreset={store.deleteAccentPreset}
        onTestNotification={async () => {
          const result = await reminders.requestAndTestNotification();
          store.pushToast(result.message, result.type);
        }}
        onCheckForUpdates={async () => {
          await updater.checkForUpdates();
        }}
        onDownloadUpdate={async () => {
          await updater.downloadUpdate();
        }}
        onInstallUpdate={async () => {
          await updater.installUpdate();
        }}
        activePerson={store.activePerson}
        onRequestClearPersonData={(person) =>
          setPendingConfirm({ type: 'clear-person-data', person })
        }
        onRequestResetDemo={() => setPendingConfirm({ type: 'reset-demo' })}
        onClose={() => setSettingsOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(pendingConfirm && confirmDialogProps)}
        title={confirmDialogProps?.title ?? ''}
        description={confirmDialogProps?.description ?? ''}
        confirmLabel={confirmDialogProps?.confirmLabel ?? t('common.confirm')}
        variant="danger"
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingConfirm(null)}
      />

      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
    </div>
  );
}
