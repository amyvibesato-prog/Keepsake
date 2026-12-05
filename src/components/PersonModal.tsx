import { Plus, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PersonInput } from '../hooks/useKeepsakeStore';
import { AVATAR_PALETTE, type Person, type QuickInfoItem } from '../types/models';
import { generateId } from '../utils/id';
import { fileToDataUrl } from '../utils/image';
import { PersonAvatar } from './PersonAvatar';

interface PersonModalProps {
  isOpen: boolean;
  person?: Person | null;
  onClose: () => void;
  onSave: (input: PersonInput) => Promise<void> | void;
  onError?: (msg: string) => void;
}

const QUICK_INFO_PRESETS = [
  { label: 'Каблучка', placeholder: '16.5' },
  { label: 'Одяг', placeholder: 'S / M' },
  { label: 'Взуття', placeholder: '38' },
  { label: 'Кава', placeholder: 'Флет-вайт' },
  { label: 'Квіти', placeholder: 'Півонії' },
  { label: 'Алергія', placeholder: 'Горіхи' },
];

export function PersonModal({
  isOpen,
  person,
  onClose,
  onSave,
  onError,
}: PersonModalProps) {
  const [name, setName] = useState('');
  const [birthday, setBirthday] = useState('');
  const [avatarColor, setAvatarColor] = useState(AVATAR_PALETTE[0]);
  const [avatarImage, setAvatarImage] = useState<string | undefined>(undefined);
  const [bioNote, setBioNote] = useState('');
  const [quickInfo, setQuickInfo] = useState<QuickInfoItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (person) {
      setName(person.name);
      setBirthday(person.birthday ?? '');
      setAvatarColor(person.avatarColor);
      setAvatarImage(person.avatarImage);
      setBioNote(person.bioNote ?? '');
      setQuickInfo(person.quickInfo.map((q) => ({ ...q })));
    } else {
      setName('');
      setBirthday('');
      setAvatarColor(AVATAR_PALETTE[0]);
      setAvatarImage(undefined);
      setBioNote('');
      setQuickInfo([]);
    }
    const timer = window.setTimeout(() => nameInputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [isOpen, person]);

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

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      setAvatarImage(dataUrl);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Не вдалося завантажити фото.');
    } finally {
      e.target.value = '';
    }
  };

  const addQuickInfoRow = (presetLabel = '') => {
    setQuickInfo((prev) => [...prev, { id: generateId('qi'), label: presetLabel, value: '' }]);
  };

  const updateQuickInfo = (id: string, field: 'label' | 'value', val: string) => {
    setQuickInfo((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: val } : row))
    );
  };

  const removeQuickInfo = (id: string) => {
    setQuickInfo((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      await onSave({
        id: person?.id,
        name: name.trim(),
        birthday: birthday || undefined,
        avatarColor,
        avatarImage,
        quickInfo,
        bioNote,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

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
        aria-labelledby="person-modal-title"
        className="flex max-h-[90vh] w-full max-w-[540px] flex-col rounded-[8px] border border-ks-border bg-ks-surface"
      >
        <div className="flex items-center justify-between border-b border-ks-border px-5 py-4">
          <h2 id="person-modal-title" className="text-[15px] font-semibold text-ks-text">
            {person ? 'Редагувати профіль' : 'Нова людина'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {/* Avatar + Name row */}
            <div className="flex items-start gap-4">
              <div className="flex flex-col items-center gap-2">
                <PersonAvatar
                  name={name || 'Нова'}
                  color={avatarColor}
                  image={avatarImage}
                  size="lg"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-6 items-center gap-1 rounded-[4px] border border-ks-border bg-ks-surface-2 px-2 text-[11px] text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:text-ks-text"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Фото</span>
                  </button>
                  {avatarImage && (
                    <button
                      type="button"
                      onClick={() => setAvatarImage(undefined)}
                      title="Прибрати фото"
                      className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-ks-border bg-ks-surface-2 text-ks-muted transition-colors duration-[170ms] hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div>
                  <label
                    htmlFor="person-name-input"
                    className="mb-1.5 block text-[12px] font-medium text-ks-muted"
                  >
                    Ім’я <span className="text-ks-accent-fg">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    id="person-name-input"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Наприклад, Олександр або Мама"
                    className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 text-[13px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="person-birthday-input"
                    className="mb-1.5 block text-[12px] font-medium text-ks-muted"
                  >
                    День народження (необов’язково)
                  </label>
                  <input
                    id="person-birthday-input"
                    type="date"
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 font-mono text-[12px] text-ks-text focus:border-ks-accent focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Avatar color swatches */}
            {!avatarImage && (
              <div>
                <div className="mb-2 text-[12px] font-medium text-ks-muted">Колір аватара</div>
                <div className="flex flex-wrap items-center gap-2">
                  {AVATAR_PALETTE.map((hex) => {
                    const selected = avatarColor === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAvatarColor(hex)}
                        aria-label={`Обрати колір ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`h-6 w-6 rounded-[4px] transition-transform duration-[170ms] ${
                          selected
                            ? 'scale-110 ring-2 ring-ks-text ring-offset-2 ring-offset-ks-surface'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Info Chips / Key-Value list */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-medium text-ks-muted">
                  Швидкі факти (розміри, алергії, кава, квіти)
                </span>
                <button
                  type="button"
                  onClick={() => addQuickInfoRow()}
                  className="flex h-6 items-center gap-1 rounded-[4px] border border-ks-border bg-ks-surface-2 px-2 text-[11px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3"
                >
                  <Plus className="h-3 w-3 text-ks-accent-fg" />
                  <span>Додати рядок</span>
                </button>
              </div>

              {/* Quick preset buttons */}
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {QUICK_INFO_PRESETS.filter(
                  (preset) => !quickInfo.some((q) => q.label.toLowerCase() === preset.label.toLowerCase())
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => addQuickInfoRow(preset.label)}
                    className="rounded-[4px] border border-ks-border bg-ks-chrome px-2 py-1 text-[11px] text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:text-ks-text"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>

              {quickInfo.length === 0 ? (
                <div className="rounded-[6px] border border-dashed border-ks-border bg-ks-chrome/60 px-3 py-3 text-[12px] text-ks-subtle">
                  Натисніть на швидку підказку вище або додайте власний факт, щоб тримати розміри та дрібниці під рукою.
                </div>
              ) : (
                <div className="space-y-2">
                  {quickInfo.map((row) => (
                    <div key={row.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={row.label}
                        onChange={(e) => updateQuickInfo(row.id, 'label', e.target.value)}
                        placeholder="Параметр (напр. Каблучка)"
                        className="h-8 w-[40%] rounded-[6px] border border-ks-border bg-ks-chrome px-2.5 text-[12px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.value}
                        onChange={(e) => updateQuickInfo(row.id, 'value', e.target.value)}
                        placeholder="Значення (напр. 16.5)"
                        className="h-8 flex-1 rounded-[6px] border border-ks-border bg-ks-chrome px-2.5 text-[12px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeQuickInfo(row.id)}
                        aria-label="Видалити факт"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-ks-border bg-ks-surface-2 text-ks-muted transition-colors duration-[170ms] hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bio note */}
            <div>
              <label
                htmlFor="person-bio-input"
                className="mb-1.5 block text-[12px] font-medium text-ks-muted"
              >
                Коротка нотатка про людину
              </label>
              <textarea
                id="person-bio-input"
                rows={3}
                value={bioNote}
                onChange={(e) => setBioNote(e.target.value)}
                placeholder="Що цінує, що згадувала нещодавно, важливі деталі..."
                className="w-full resize-none rounded-[6px] border border-ks-border bg-ks-chrome px-3 py-2 text-[13px] leading-relaxed text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 rounded-b-[8px] border-t border-ks-border bg-ks-chrome px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3.5 text-[13px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={!name.trim() || isSaving}
              className="h-8 rounded-[6px] bg-ks-accent px-4 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {person ? 'Зберегти зміни' : 'Створити профіль'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
