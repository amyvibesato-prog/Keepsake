import { Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CategoryInput } from '../hooks/useKeepsakeStore';
import { useI18n } from '../i18n/useI18n';
import type { Category, CategoryTemplate } from '../types/models';
import { CustomSelect, type SelectOption } from './CustomSelect';

interface CategoryModalProps {
  isOpen: boolean;
  category?: Category | null;
  defaultParentId?: string | null;
  allCategories: Category[];
  onClose: () => void;
  onSave: (input: CategoryInput) => Promise<void> | void;
  onRequestDelete?: (category: Category) => void;
}

export function CategoryModal({
  isOpen,
  category,
  defaultParentId = null,
  allCategories,
  onClose,
  onSave,
  onRequestDelete,
}: CategoryModalProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<string>('');
  const [template, setTemplate] = useState<CategoryTemplate>('standard');
  const [pinned, setPinned] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const templateOptions: SelectOption[] = useMemo(
    () => [
      {
        value: 'standard',
        label: t('categoryModal.templateStandardLabel'),
        hint: t('categoryModal.templateStandardHint'),
      },
      {
        value: 'tops',
        label: t('categoryModal.templateTopsLabel'),
        hint: t('categoryModal.templateTopsHint'),
      },
    ],
    [t]
  );

  const hasChildren = useMemo(
    () => (category ? allCategories.some((c) => c.parentId === category.id) : false),
    [allCategories, category]
  );

  const parentOptions: SelectOption[] = useMemo(() => {
    const topLevel = allCategories.filter(
      (c) => c.parentId === null && c.id !== category?.id
    );
    return [
      { value: '', label: t('categoryModal.noParentOption') },
      ...topLevel.map((c) => ({
        value: c.id,
        label: c.name,
      })),
    ];
  }, [allCategories, category, t]);

  useEffect(() => {
    if (!isOpen) return;
    if (category) {
      setName(category.name);
      setParentId(category.parentId ?? '');
      setTemplate(category.template);
      setPinned(category.pinned);
    } else {
      setName('');
      setParentId(defaultParentId ?? '');
      setTemplate('standard');
      setPinned(false);
    }
    const timer = window.setTimeout(() => nameInputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [isOpen, category, defaultParentId]);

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

  const isSubcategory = parentId !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      await onSave({
        id: category?.id,
        name: name.trim(),
        parentId: parentId || null,
        template,
        pinned: isSubcategory ? false : pinned,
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
        aria-labelledby="category-modal-title"
        className="w-full max-w-[440px] rounded-[8px] border border-ks-border bg-ks-surface"
      >
        <div className="flex items-center justify-between border-b border-ks-border px-5 py-4">
          <h2 id="category-modal-title" className="text-[15px] font-semibold text-ks-text">
            {category
              ? t('categoryModal.editTitle')
              : defaultParentId
              ? t('categoryModal.newSubcategoryTitle')
              : t('categoryModal.newCategoryTitle')}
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

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 px-5 py-5">
            <div>
              <label
                htmlFor="category-name-input"
                className="mb-1.5 block text-[12px] font-medium text-ks-muted"
              >
                {t('categoryModal.nameLabel')} <span className="text-ks-accent-fg">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="category-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('categoryModal.namePlaceholder')}
                className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 text-[13px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="category-parent-select"
                className="mb-1.5 block text-[12px] font-medium text-ks-muted"
              >
                {t('categoryModal.parentLabel')}
              </label>
              <CustomSelect
                id="category-parent-select"
                value={parentId}
                onChange={setParentId}
                options={parentOptions}
                disabled={hasChildren}
              />
              {hasChildren && (
                <p className="mt-1 text-[11px] text-ks-subtle">
                  {t('categoryModal.cannotNestHint')}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="category-template-select"
                className="mb-1.5 block text-[12px] font-medium text-ks-muted"
              >
                {t('categoryModal.templateLabel')}
              </label>
              <CustomSelect
                id="category-template-select"
                value={template}
                onChange={(val) => setTemplate(val as CategoryTemplate)}
                options={templateOptions}
              />
            </div>

            {!isSubcategory && (
              <div className="flex items-center justify-between rounded-[6px] border border-ks-border bg-ks-chrome px-3.5 py-2.5">
                <div>
                  <div className="text-[13px] font-medium text-ks-text">
                    {t('categoryModal.pinInSidebarTitle')}
                  </div>
                  <div className="text-[11px] text-ks-subtle">
                    {t('categoryModal.pinInSidebarHint')}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pinned}
                  onClick={() => setPinned((prev) => !prev)}
                  className={`relative h-5 w-9 rounded-full border transition-colors duration-[170ms] ${
                    pinned
                      ? 'border-ks-accent bg-ks-accent'
                      : 'border-ks-border-strong bg-ks-surface-2'
                  }`}
                >
                  <span
                    className={`block h-3.5 w-3.5 rounded-full transition-transform duration-[170ms] ${
                      pinned
                        ? 'translate-x-[17px] bg-ks-bg'
                        : 'translate-x-[2px] bg-ks-muted'
                    }`}
                  />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-b-[8px] border-t border-ks-border bg-ks-chrome px-5 py-3">
            <div>
              {category && onRequestDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestDelete(category);
                  }}
                  className="flex h-8 items-center gap-1.5 rounded-[6px] border border-transparent px-2.5 text-[12px] font-medium text-red-600 transition-colors duration-[170ms] hover:border-red-500/30 hover:bg-red-500/10 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('common.delete')}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3.5 text-[13px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={!name.trim() || isSaving}
                className="h-8 rounded-[6px] bg-ks-accent px-4 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {category ? t('common.save') : t('common.create')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
