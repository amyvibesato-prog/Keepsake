import {
  Bell,
  BookmarkPlus,
  Check,
  Download,
  Eraser,
  Globe,
  HardDrive,
  Keyboard,
  Loader2,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { BrowserNotificationPermissionState } from '../hooks/useReminders';
import type { AppLanguage, TranslationKey } from '../i18n/types';
import { useI18n } from '../i18n/useI18n';
import type { StorageAdapter } from '../storage/StorageAdapter';
import type { AppSettings, Person, ThemeMode, ViewMode } from '../types/models';
import type { UpdaterState } from '../types/updater';
import {
  BUILTIN_ACCENT_PRESETS,
  computeAccentPalette,
  DEFAULT_ACCENT_COLOR,
  normalizeHexColor,
} from '../utils/theme';
import { CustomSelect, type SelectOption } from './CustomSelect';

type SettingsTab = 'appearance' | 'general';

interface SettingsModalProps {
  isOpen: boolean;
  adapter: StorageAdapter;
  settings: AppSettings;
  notificationPermission: BrowserNotificationPermissionState;
  updaterState: UpdaterState;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void> | void;
  onSaveAccentPreset: (color: string, name?: string) => Promise<unknown> | void;
  onDeleteAccentPreset: (presetId: string) => Promise<void> | void;
  onTestNotification: () => Promise<void> | void;
  onCheckForUpdates: () => Promise<void> | void;
  onDownloadUpdate: () => Promise<void> | void;
  onInstallUpdate: () => Promise<void> | void;
  activePerson?: Person | null;
  onRequestClearPersonData?: (person: Person) => void;
  onRequestResetDemo: () => void;
  onClose: () => void;
}

const ACCENT_PRESET_LABEL_KEYS: Record<string, TranslationKey> = {
  preset_lime: 'accentPresets.lime',
  preset_coral: 'accentPresets.coral',
  preset_sky: 'accentPresets.sky',
  preset_amber: 'accentPresets.amber',
  preset_emerald: 'accentPresets.emerald',
};

export function SettingsModal({
  isOpen,
  adapter,
  settings,
  notificationPermission,
  updaterState,
  onUpdateSettings,
  onSaveAccentPreset,
  onDeleteAccentPreset,
  onTestNotification,
  onCheckForUpdates,
  onDownloadUpdate,
  onInstallUpdate,
  activePerson,
  onRequestClearPersonData,
  onRequestResetDemo,
  onClose,
}: SettingsModalProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [hexInput, setHexInput] = useState(settings.accentColor);
  const [presetName, setPresetName] = useState('');

  const viewModeOptions: SelectOption[] = useMemo(
    () => [
      { value: 'card', label: t('settings.viewCardOption') },
      { value: 'image-only', label: t('settings.viewImageOnlyOption') },
      { value: 'title-only', label: t('settings.viewTitleOnlyOption') },
    ],
    [t]
  );

  useEffect(() => {
    setHexInput(settings.accentColor.toUpperCase());
  }, [settings.accentColor]);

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

  if (!isOpen) return null;

  const activeAccentNormalized =
    normalizeHexColor(settings.accentColor) ?? DEFAULT_ACCENT_COLOR;
  const parsedHexInput = normalizeHexColor(hexInput);
  const isHexValid = Boolean(parsedHexInput);

  const handleHexChange = (raw: string) => {
    setHexInput(raw);
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      void onUpdateSettings({ accentColor: normalized });
    }
  };

  const handleColorPickerChange = (raw: string) => {
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      setHexInput(normalized);
      void onUpdateSettings({ accentColor: normalized });
    }
  };

  const handleSavePreset = async () => {
    const targetHex = parsedHexInput ?? activeAccentNormalized;
    await onSaveAccentPreset(targetHex, presetName);
    setPresetName('');
  };

  const handleSelectTheme = (mode: ThemeMode) => {
    if (settings.themeMode !== mode) {
      void onUpdateSettings({ themeMode: mode });
    }
  };

  const handleSelectLanguage = (lang: AppLanguage) => {
    if (settings.language !== lang) {
      void onUpdateSettings({ language: lang });
    }
  };

  const storageLabel =
    adapter.id === 'filesystem'
      ? t('settings.storageFileSystemLabel')
      : t('settings.storageIndexedDbLabel');

  const storageDesc =
    adapter.id === 'filesystem'
      ? t('settings.storageFileSystemDesc')
      : t('settings.storageIndexedDbDesc');

  const displayReleaseNotes = updaterState.isWebFallback
    ? t('settings.updaterWebReleaseNotes')
    : updaterState.releaseNotes;

  const displayUpdaterErrorOrNote =
    updaterState.isWebFallback && updaterState.status === 'unsupported'
      ? t('settings.updaterWebUnsupportedMessage')
      : updaterState.errorMessage;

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
        aria-labelledby="settings-modal-title"
        className="flex max-h-[90vh] w-full max-w-[580px] flex-col rounded-[8px] border border-ks-border bg-ks-surface"
      >
        {/* Header + Tabs */}
        <div className="shrink-0 border-b border-ks-border px-5 pt-4 pb-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="settings-modal-title" className="text-[15px] font-semibold text-ks-text">
              {t('settings.title')}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label={t('settings.tabsAria')}
            className="mt-3 flex items-center gap-1 rounded-[6px] border border-ks-border bg-ks-chrome p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'appearance'}
              onClick={() => setActiveTab('appearance')}
              className={`flex h-7 flex-1 items-center justify-center gap-1.5 rounded-[4px] text-[12px] font-medium transition-colors duration-[170ms] ${
                activeTab === 'appearance'
                  ? 'bg-ks-accent-soft text-ks-accent-fg'
                  : 'text-ks-muted hover:text-ks-text'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">{t('settings.tabAppearance')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'general'}
              onClick={() => setActiveTab('general')}
              className={`flex h-7 flex-1 items-center justify-center gap-1.5 rounded-[4px] text-[12px] font-medium transition-colors duration-[170ms] ${
                activeTab === 'general'
                  ? 'bg-ks-accent-soft text-ks-accent-fg'
                  : 'text-ks-muted hover:text-ks-text'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">{t('settings.tabGeneral')}</span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {activeTab === 'appearance' ? (
            <>
              {/* Interface Language Switcher */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[12px] font-medium text-ks-muted">
                    <Globe className="h-3.5 w-3.5" />
                    <span>{t('settings.languageHeading')}</span>
                  </h3>
                  <span className="font-mono text-[11px] uppercase text-ks-subtle">
                    {settings.language}
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-label={t('settings.languageAria')}
                  className="grid grid-cols-2 gap-1 rounded-[6px] border border-ks-border bg-ks-chrome p-1"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={settings.language === 'uk'}
                    onClick={() => handleSelectLanguage('uk')}
                    className={`flex h-8 items-center justify-center gap-2 rounded-[4px] border text-[12px] font-medium transition-colors duration-[170ms] ${
                      settings.language === 'uk'
                        ? 'border-ks-accent-border bg-ks-accent-soft text-ks-accent-fg'
                        : 'border-transparent text-ks-muted hover:bg-ks-surface-2 hover:text-ks-text'
                    }`}
                  >
                    <span>{t('settings.languageUk')}</span>
                    {settings.language === 'uk' && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={settings.language === 'en'}
                    onClick={() => handleSelectLanguage('en')}
                    className={`flex h-8 items-center justify-center gap-2 rounded-[4px] border text-[12px] font-medium transition-colors duration-[170ms] ${
                      settings.language === 'en'
                        ? 'border-ks-accent-border bg-ks-accent-soft text-ks-accent-fg'
                        : 'border-transparent text-ks-muted hover:bg-ks-surface-2 hover:text-ks-text'
                    }`}
                  >
                    <span>{t('settings.languageEn')}</span>
                    {settings.language === 'en' && <Check className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </section>

              {/* Theme Mode Toggle */}
              <section className="space-y-2.5 border-t border-ks-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-medium text-ks-muted">
                    {t('settings.themeHeading')}
                  </h3>
                  <span className="text-[11px] text-ks-subtle">
                    {settings.themeMode === 'dark'
                      ? t('settings.darkPaletteLabel')
                      : t('settings.lightPaletteLabel')}
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-label={t('settings.themeRadioAria')}
                  className="grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={settings.themeMode === 'dark'}
                    onClick={() => handleSelectTheme('dark')}
                    className={`flex items-center justify-between rounded-[6px] border px-3.5 py-2.5 text-left transition-colors duration-[170ms] ${
                      settings.themeMode === 'dark'
                        ? 'border-ks-accent-border bg-ks-accent-soft text-ks-text'
                        : 'border-ks-border bg-ks-chrome text-ks-muted hover:border-ks-border-strong hover:text-ks-text'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Moon
                        className={`h-4 w-4 ${
                          settings.themeMode === 'dark' ? 'text-ks-accent-fg' : 'text-ks-subtle'
                        }`}
                      />
                      <div>
                        <div className="text-[13px] font-medium">{t('settings.themeDark')}</div>
                        <div className="font-mono text-[10px] text-ks-subtle">#09090B</div>
                      </div>
                    </div>
                    {settings.themeMode === 'dark' && (
                      <Check className="h-4 w-4 text-ks-accent-fg" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={settings.themeMode === 'light'}
                    onClick={() => handleSelectTheme('light')}
                    className={`flex items-center justify-between rounded-[6px] border px-3.5 py-2.5 text-left transition-colors duration-[170ms] ${
                      settings.themeMode === 'light'
                        ? 'border-ks-accent-border bg-ks-accent-soft text-ks-text'
                        : 'border-ks-border bg-ks-chrome text-ks-muted hover:border-ks-border-strong hover:text-ks-text'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Sun
                        className={`h-4 w-4 ${
                          settings.themeMode === 'light' ? 'text-ks-accent-fg' : 'text-ks-subtle'
                        }`}
                      />
                      <div>
                        <div className="text-[13px] font-medium">{t('settings.themeLight')}</div>
                        <div className="font-mono text-[10px] text-ks-subtle">#FAFAFA</div>
                      </div>
                    </div>
                    {settings.themeMode === 'light' && (
                      <Check className="h-4 w-4 text-ks-accent-fg" />
                    )}
                  </button>
                </div>
              </section>

              {/* Built-in Accent Presets */}
              <section className="space-y-2.5 border-t border-ks-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-medium text-ks-muted">
                    {t('settings.accentHeading')}
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-ks-subtle">
                    {activeAccentNormalized}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {BUILTIN_ACCENT_PRESETS.map((preset) => {
                    const isSelected = activeAccentNormalized === preset.color.toUpperCase();
                    const swatchPalette = computeAccentPalette(preset.color, settings.themeMode);
                    const presetLabelKey = ACCENT_PRESET_LABEL_KEYS[preset.id];
                    const presetDisplayName = presetLabelKey ? t(presetLabelKey) : preset.name;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => void onUpdateSettings({ accentColor: preset.color })}
                        className={`flex flex-col items-center gap-1.5 rounded-[6px] border px-2 py-2 text-center transition-colors duration-[170ms] ${
                          isSelected
                            ? 'border-ks-accent-border bg-ks-accent-soft text-ks-text'
                            : 'border-ks-border bg-ks-chrome text-ks-muted hover:border-ks-border-strong hover:text-ks-text'
                        }`}
                      >
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-[5px] border border-black/15"
                          style={{ backgroundColor: preset.color }}
                        >
                          {isSelected && (
                            <Check
                              className="h-3.5 w-3.5 stroke-[2.5]"
                              style={{ color: swatchPalette.accentText }}
                            />
                          )}
                        </span>
                        <span className="text-[11px] font-medium">{presetDisplayName}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Custom Color Picker + HEX Input + Save as Template */}
              <section className="space-y-3 border-t border-ks-border pt-4">
                <h3 className="text-[12px] font-medium text-ks-muted">
                  {t('settings.customColorHeading')}
                </h3>

                <div className="space-y-3 rounded-[6px] border border-ks-border bg-ks-chrome p-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label
                      className="relative flex h-9 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[6px] border border-ks-border-strong bg-ks-surface p-0.5"
                      title={t('settings.pickColorTitle')}
                    >
                      <input
                        type="color"
                        aria-label={t('settings.pickColorAria')}
                        value={activeAccentNormalized}
                        onChange={(e) => handleColorPickerChange(e.target.value)}
                        className="ks-color-input h-full w-full"
                      />
                    </label>

                    <div className="min-w-[130px] flex-1">
                      <input
                        type="text"
                        value={hexInput}
                        onChange={(e) => handleHexChange(e.target.value)}
                        placeholder="#84CC16"
                        maxLength={7}
                        aria-label={t('settings.hexInputAria')}
                        className={`h-9 w-full rounded-[6px] border bg-ks-surface px-3 font-mono text-[13px] uppercase text-ks-text placeholder:text-ks-faint focus:outline-none ${
                          isHexValid
                            ? 'border-ks-border focus:border-ks-accent'
                            : 'border-red-500/70 focus:border-red-500'
                        }`}
                      />
                    </div>

                    {/* Live contrast preview CTA */}
                    <span className="inline-flex h-9 shrink-0 items-center rounded-[6px] bg-ks-accent px-3 text-[12px] font-semibold text-ks-accent-text">
                      {t('settings.sampleButton')}
                    </span>
                  </div>

                  {!isHexValid && (
                    <p className="text-[11px] text-red-500 dark:text-red-400">
                      {t('settings.invalidHexError')}
                    </p>
                  )}

                  {/* Save as reusable accent template */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-ks-border pt-3">
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.code === 'Enter') {
                          e.preventDefault();
                          void handleSavePreset();
                        }
                      }}
                      placeholder={t('settings.presetNamePlaceholder', {
                        hex: activeAccentNormalized,
                      })}
                      className="h-8 min-w-[180px] flex-1 rounded-[6px] border border-ks-border bg-ks-surface px-2.5 text-[12px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!isHexValid}
                      onClick={() => void handleSavePreset()}
                      className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-ks-accent-border bg-ks-accent-soft px-3 text-[12px] font-medium text-ks-accent-fg transition-colors duration-[170ms] hover:bg-ks-accent hover:text-ks-accent-text disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      <span>{t('settings.saveAsTemplate')}</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Saved Custom Accent Templates */}
              <section className="space-y-2.5 border-t border-ks-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-medium text-ks-muted">
                    {t('settings.savedTemplatesHeading')}
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-ks-subtle">
                    {settings.savedAccentPresets.length}
                  </span>
                </div>

                {settings.savedAccentPresets.length === 0 ? (
                  <p className="rounded-[6px] border border-dashed border-ks-border bg-ks-chrome px-3.5 py-3 text-[12px] text-ks-subtle">
                    {t('settings.savedTemplatesEmpty')}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {settings.savedAccentPresets.map((preset) => {
                      const isActive =
                        activeAccentNormalized === preset.color.toUpperCase();
                      return (
                        <div
                          key={preset.id}
                          className={`inline-flex items-center rounded-[6px] border transition-colors duration-[170ms] ${
                            isActive
                              ? 'border-ks-accent-border bg-ks-accent-soft text-ks-text'
                              : 'border-ks-border bg-ks-chrome text-ks-text-2 hover:border-ks-border-strong'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateSettings({ accentColor: preset.color })
                            }
                            className="flex h-8 items-center gap-2 pl-2.5 pr-2 text-[12px]"
                          >
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-[3px] border border-black/15"
                              style={{ backgroundColor: preset.color }}
                            />
                            <span className="max-w-[140px] truncate font-medium">
                              {preset.name}
                            </span>
                            {preset.name.toUpperCase() !== preset.color.toUpperCase() && (
                              <span className="font-mono text-[10px] text-ks-subtle">
                                {preset.color}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteAccentPreset(preset.id)}
                            aria-label={t('settings.deleteTemplateAria', { name: preset.name })}
                            title={t('settings.deleteTemplateTitle')}
                            className="flex h-8 w-7 items-center justify-center rounded-r-[5px] text-ks-subtle transition-colors duration-[170ms] hover:text-red-500 dark:hover:text-red-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          ) : (
            <>
              {/* Active storage section */}
              <section className="space-y-2.5">
                <h3 className="text-[12px] font-medium text-ks-muted">
                  {t('settings.storageHeading')}
                </h3>

                <div className="rounded-[6px] border border-ks-accent-border bg-ks-accent-soft p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-ks-text">
                      <HardDrive className="h-4 w-4 text-ks-accent-fg" />
                      <span>{storageLabel}</span>
                    </div>
                    <span className="font-mono text-[11px] font-medium text-ks-accent-fg">
                      {t('settings.storageActive')}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-ks-muted">
                    {storageDesc}
                  </p>
                </div>
              </section>

              {/* Preferences */}
              <section className="space-y-3 border-t border-ks-border pt-4">
                <h3 className="text-[12px] font-medium text-ks-muted">
                  {t('settings.interfaceHeading')}
                </h3>

                <div>
                  <label
                    htmlFor="default-view-select"
                    className="mb-1.5 block text-[12px] text-ks-text-2"
                  >
                    {t('settings.defaultViewModeLabel')}
                  </label>
                  <CustomSelect
                    id="default-view-select"
                    value={settings.defaultViewMode}
                    onChange={(val) => onUpdateSettings({ defaultViewMode: val as ViewMode })}
                    options={viewModeOptions}
                  />
                </div>

                <div className="flex items-center justify-between rounded-[6px] border border-ks-border bg-ks-chrome px-3.5 py-2.5">
                  <div>
                    <div className="text-[13px] font-medium text-ks-text">
                      {t('settings.collapsedSidebarTitle')}
                    </div>
                    <div className="text-[11px] text-ks-subtle">
                      {t('settings.collapsedSidebarHint')}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.sidebarCollapsed}
                    onClick={() =>
                      onUpdateSettings({ sidebarCollapsed: !settings.sidebarCollapsed })
                    }
                    className={`relative h-5 w-9 rounded-full border transition-colors duration-[170ms] ${
                      settings.sidebarCollapsed
                        ? 'border-ks-accent bg-ks-accent'
                        : 'border-ks-border-strong bg-ks-surface-2'
                    }`}
                  >
                    <span
                      className={`block h-3.5 w-3.5 rounded-full transition-transform duration-[170ms] ${
                        settings.sidebarCollapsed
                          ? 'translate-x-[17px] bg-ks-accent-text'
                          : 'translate-x-[2px] bg-ks-muted'
                      }`}
                    />
                  </button>
                </div>
              </section>

              {/* Reminders & Notifications */}
              <section className="space-y-3 border-t border-ks-border pt-4">
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-ks-muted">
                  <Bell className="h-3.5 w-3.5" />
                  <span>{t('settings.remindersHeading')}</span>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-[6px] border border-ks-border bg-ks-chrome px-3.5 py-2.5">
                  <div>
                    <div className="text-[13px] font-medium text-ks-text">
                      {t('settings.enableRemindersTitle')}
                    </div>
                    <div className="text-[11px] text-ks-subtle">
                      {t('settings.enableRemindersHint')}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.remindersEnabled}
                    onClick={() =>
                      onUpdateSettings({ remindersEnabled: !settings.remindersEnabled })
                    }
                    className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors duration-[170ms] ${
                      settings.remindersEnabled
                        ? 'border-ks-accent bg-ks-accent'
                        : 'border-ks-border-strong bg-ks-surface-2'
                    }`}
                  >
                    <span
                      className={`block h-3.5 w-3.5 rounded-full transition-transform duration-[170ms] ${
                        settings.remindersEnabled
                          ? 'translate-x-[17px] bg-ks-accent-text'
                          : 'translate-x-[2px] bg-ks-muted'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ks-border bg-ks-chrome px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-ks-text-2">
                      <span>{t('settings.browserNotificationsTitle')}</span>
                      <span className="font-mono text-[11px] text-ks-subtle">
                        ·{' '}
                        {notificationPermission === 'granted'
                          ? t('settings.permissionGranted')
                          : notificationPermission === 'denied'
                            ? t('settings.permissionDenied')
                            : notificationPermission === 'unsupported'
                              ? t('settings.permissionUnsupported')
                              : t('settings.permissionDefault')}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-ks-subtle">
                      {t('settings.desktopNotificationsHint')}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={
                      !settings.remindersEnabled || notificationPermission === 'unsupported'
                    }
                    onClick={() => void onTestNotification()}
                    className="flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] border border-ks-border bg-ks-surface-2 px-2.5 text-[12px] font-medium text-ks-text-2 transition-colors duration-[170ms] hover:border-ks-accent-border hover:text-ks-accent-fg disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Bell className="h-3 w-3" />
                    <span>{t('settings.testNotificationButton')}</span>
                  </button>
                </div>
              </section>

              {/* GitHub Releases Auto-Updater */}
              <section className="space-y-3 border-t border-ks-border pt-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-ks-muted">
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{t('settings.updaterHeading')}</span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-ks-subtle">
                    {t('settings.currentVersionLabel', {
                      version: updaterState.currentVersion,
                    })}
                  </span>
                </div>

                <div className="rounded-[6px] border border-ks-border bg-ks-chrome p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[13px] font-medium text-ks-text">
                      {updaterState.status === 'idle' && t('settings.updaterIdle')}
                      {updaterState.status === 'checking' && t('settings.updaterChecking')}
                      {updaterState.status === 'available' &&
                        t('settings.updaterAvailable', {
                          version: updaterState.availableVersion ?? '',
                        })}
                      {updaterState.status === 'downloading' &&
                        t('settings.updaterDownloading', {
                          version: updaterState.availableVersion ?? '',
                          percent: Math.round(updaterState.progressPercent ?? 0),
                        })}
                      {updaterState.status === 'downloaded' &&
                        t('settings.updaterDownloaded', {
                          version: updaterState.availableVersion ?? '',
                        })}
                      {updaterState.status === 'not-available' &&
                        t('settings.updaterNotAvailable')}
                      {updaterState.status === 'error' && t('settings.updaterError')}
                      {updaterState.status === 'unsupported' &&
                        t('settings.updaterUnsupported')}
                    </div>

                    <span className="font-mono text-[11px] text-ks-subtle">
                      {updaterState.isWebFallback
                        ? t('settings.updaterWebMode')
                        : t('settings.updaterElectronMode')}
                    </span>
                  </div>

                  {updaterState.status === 'downloading' && (
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-ks-border">
                      <div
                        className="h-full bg-ks-accent transition-[width] duration-150"
                        style={{
                          width: `${Math.min(100, Math.max(0, updaterState.progressPercent ?? 0))}%`,
                        }}
                      />
                    </div>
                  )}

                  {displayReleaseNotes &&
                    (updaterState.status === 'available' ||
                      updaterState.status === 'downloading' ||
                      updaterState.status === 'downloaded') && (
                      <p className="mt-2 text-[12px] leading-relaxed text-ks-muted">
                        {displayReleaseNotes}
                      </p>
                    )}

                  {displayUpdaterErrorOrNote &&
                    (updaterState.status === 'error' ||
                      updaterState.status === 'unsupported') && (
                      <p
                        className={`mt-2 text-[12px] leading-relaxed ${
                          updaterState.status === 'error'
                            ? 'text-red-500 dark:text-red-400'
                            : 'text-ks-muted'
                        }`}
                      >
                        {displayUpdaterErrorOrNote}
                      </p>
                    )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={
                        updaterState.status === 'checking' ||
                        updaterState.status === 'downloading'
                      }
                      onClick={() => void onCheckForUpdates()}
                      className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-ks-border bg-ks-surface-2 px-3 text-[12px] font-medium text-ks-text-2 transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3 hover:text-ks-text disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {updaterState.status === 'checking' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-ks-accent-fg" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5 text-ks-accent-fg" />
                      )}
                      <span>{t('settings.checkUpdatesButton')}</span>
                    </button>

                    {updaterState.status === 'available' && (
                      <button
                        type="button"
                        onClick={() => void onDownloadUpdate()}
                        className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-ks-accent px-3 text-[12px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{t('settings.downloadUpdateButton')}</span>
                      </button>
                    )}

                    {updaterState.status === 'downloaded' && (
                      <button
                        type="button"
                        onClick={() => void onInstallUpdate()}
                        className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-ks-accent px-3 text-[12px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>{t('settings.installUpdateButton')}</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Keyboard shortcuts */}
              <section className="space-y-2.5 border-t border-ks-border pt-4">
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-ks-muted">
                  <Keyboard className="h-3.5 w-3.5" />
                  <span>{t('settings.shortcutsHeading')}</span>
                </div>
                <div className="divide-y divide-ks-border rounded-[6px] border border-ks-border bg-ks-chrome text-[12px]">
                  <div className="flex items-center justify-between px-3.5 py-2">
                    <span className="text-ks-text-2">{t('settings.shortcutFocusSearch')}</span>
                    <kbd className="rounded-[4px] border border-ks-border bg-ks-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ks-muted">
                      Ctrl + K
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2">
                    <span className="text-ks-text-2">{t('settings.shortcutToggleSidebar')}</span>
                    <kbd className="rounded-[4px] border border-ks-border bg-ks-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ks-muted">
                      Ctrl + B
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2">
                    <span className="text-ks-text-2">{t('settings.shortcutCloseModal')}</span>
                    <kbd className="rounded-[4px] border border-ks-border bg-ks-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ks-muted">
                      Esc
                    </kbd>
                  </div>
                </div>
              </section>

              {/* Demo data reset & clear profile */}
              <section className="space-y-2.5 border-t border-ks-border pt-4">
                <h3 className="text-[12px] font-medium text-ks-muted">
                  {t('settings.localDataHeading')}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {activePerson && onRequestClearPersonData && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequestClearPersonData(activePerson);
                      }}
                      className="flex h-8 items-center gap-1.5 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3 text-[12px] font-medium text-ks-muted transition-colors duration-[170ms] hover:border-red-500/40 hover:text-red-500 dark:hover:text-red-400"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      <span>
                        {t('settings.clearPersonDataButton', { name: activePerson.name })}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequestResetDemo();
                    }}
                    className="flex h-8 items-center gap-1.5 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3 text-[12px] font-medium text-ks-muted transition-colors duration-[170ms] hover:border-red-500/40 hover:text-red-500 dark:hover:text-red-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t('settings.resetDemoButton')}</span>
                  </button>
                </div>
              </section>
            </>
          )}
        </div>

        <div className="flex items-center justify-end rounded-b-[8px] border-t border-ks-border bg-ks-chrome px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-[6px] bg-ks-accent px-4 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
          >
            {t('common.done')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
