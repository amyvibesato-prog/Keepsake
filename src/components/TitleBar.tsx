import { Download, Loader2, RefreshCw } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import type { UpdaterState } from '../types/updater';

interface TitleBarProps {
  updaterState: UpdaterState;
  activePersonName?: string;
  onCheckForUpdates: () => void;
  onDownloadUpdate: () => void;
  onInstallUpdate: () => void;
  onOpenSettings: () => void;
}

export function TitleBar({
  updaterState,
  activePersonName,
  onCheckForUpdates,
  onDownloadUpdate,
  onInstallUpdate,
  onOpenSettings,
}: TitleBarProps) {
  const { t } = useI18n();
  const { status, currentVersion, availableVersion, progressPercent } = updaterState;

  const handleVersionClick = () => {
    if (
      status === 'idle' ||
      status === 'not-available' ||
      status === 'error' ||
      status === 'unsupported'
    ) {
      onCheckForUpdates();
    } else {
      onOpenSettings();
    }
  };

  return (
    <header className="flex h-8 shrink-0 select-none items-center justify-between gap-3 border-b border-ks-border bg-ks-chrome px-3">
      {/* Left: Brand, Clickable Version Pill & Dynamic Update Control */}
      <div className="flex min-w-0 items-center gap-2">
        <span className="whitespace-nowrap font-mono text-[11px] font-medium tracking-tight text-ks-text">
          Keepsake
        </span>

        <button
          type="button"
          onClick={handleVersionClick}
          title={
            status === 'idle' || status === 'not-available'
              ? t('titleBar.versionCheckTitle')
              : t('titleBar.versionOpenSettingsTitle')
          }
          className="flex h-5 shrink-0 items-center rounded-[4px] border border-ks-border bg-ks-surface px-1.5 font-mono text-[10px] tabular-nums text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text"
        >
          {currentVersion}v
        </button>

        {status === 'checking' && (
          <span className="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-ks-muted">
            <Loader2 className="h-3 w-3 animate-spin text-ks-accent-fg" />
            <span className="hidden sm:inline">{t('titleBar.checking')}</span>
          </span>
        )}

        {status === 'available' && (
          <button
            type="button"
            onClick={onDownloadUpdate}
            className="flex h-5 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[4px] bg-ks-accent px-2 text-[10px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
          >
            <Download className="h-3 w-3 shrink-0" />
            <span>{t('titleBar.downloadUpdate')}</span>
            {availableVersion && (
              <span className="font-mono tabular-nums opacity-85">v{availableVersion}</span>
            )}
          </button>
        )}

        {status === 'downloading' && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-5 shrink-0 items-center gap-2 whitespace-nowrap rounded-[4px] border border-ks-accent-border bg-ks-accent-soft px-2 font-mono text-[10px] tabular-nums text-ks-accent-fg"
          >
            <span>
              {t('titleBar.downloading', { percent: Math.round(progressPercent ?? 0) })}
            </span>
            <span className="hidden h-1 w-12 overflow-hidden rounded-full bg-ks-border sm:block">
              <span
                className="block h-full bg-ks-accent transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.max(0, progressPercent ?? 0))}%` }}
              />
            </span>
          </button>
        )}

        {status === 'downloaded' && (
          <button
            type="button"
            onClick={onInstallUpdate}
            className="flex h-5 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[4px] bg-ks-accent px-2 text-[10px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
          >
            <RefreshCw className="h-3 w-3 shrink-0" />
            <span>{t('titleBar.restartAndInstall')}</span>
          </button>
        )}

        {status === 'not-available' && (
          <span className="hidden whitespace-nowrap text-[11px] text-ks-subtle sm:inline">
            {t('titleBar.upToDate')}
          </span>
        )}

        {(status === 'error' || status === 'unsupported') && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="hidden whitespace-nowrap text-[11px] text-ks-muted transition-colors duration-[170ms] hover:text-ks-text sm:inline"
          >
            {status === 'unsupported' ? t('titleBar.electronOnly') : t('titleBar.updateError')}
          </button>
        )}
      </div>

      {/* Right: Quiet active person context only (storage status lives strictly in SettingsModal) */}
      <div className="flex min-w-0 items-center">
        {activePersonName && (
          <span className="max-w-[180px] truncate text-[11px] text-ks-subtle">
            {activePersonName}
          </span>
        )}
      </div>
    </header>
  );
}
