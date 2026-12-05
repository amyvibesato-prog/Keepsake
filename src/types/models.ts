import type { AppLanguage } from '../i18n/types';
export type { AppLanguage } from '../i18n/types';

export interface QuickInfoItem {
  id: string;
  label: string;
  value: string;
}

export interface Person {
  id: string;
  name: string;
  birthday?: string; // ISO YYYY-MM-DD
  avatarColor: string;
  avatarImage?: string; // Data URL
  quickInfo: QuickInfoItem[];
  bioNote?: string;
  createdAt: number;
  updatedAt: number;
}

export type CategoryTemplate = 'standard' | 'tops';

export interface Category {
  id: string;
  personId: string;
  name: string;
  parentId: string | null;
  template: CategoryTemplate;
  pinned: boolean;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface Tag {
  id: string;
  personId: string;
  name: string;
  color: string; // Hex color
  createdAt: number;
}

export interface ItemImage {
  id: string;
  dataUrl: string;
  description?: string;
}

export interface ItemLink {
  id: string;
  url: string;
  label?: string;
}

export interface Item {
  id: string;
  personId: string;
  categoryId: string; // Empty string '' means uncategorized (visible in "Усе")
  title: string;
  note: string;
  /** Legacy Stage 1 field preserved for backward compatibility */
  imageDataUrl?: string;
  images: ItemImage[];
  links: ItemLink[];
  /** 0..5 (❤️ how much the person likes it) */
  loveLevel: number;
  /** 0..5 (🔥 how relevant/urgent right now) */
  fireLevel: number;
  /** 💔 dislikes / taboo */
  isTaboo: boolean;
  /** 🤍 interesting / under consideration */
  isMaybe: boolean;
  /** Estimated price, e.g. "1 450 ₴" */
  price?: string;
  /** Вже є / Подаровано ✓ */
  isOwned: boolean;
  /** ISO YYYY-MM-DD */
  mentionedDate: string;
  tagIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface TopTierRow {
  id: string;
  personId: string;
  /** null for global "Топи бажань" board, or category ID for template === 'tops' */
  categoryId: string | null;
  title: string;
  color: string; // Hex accent color
  order: number;
  itemIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CalendarEvent {
  id: string;
  personId: string;
  /** ISO YYYY-MM-DD */
  date: string;
  title: string;
  description: string;
  /** 1..5 gold stars ⭐ */
  importance: number;
  locationName?: string;
  locationUrl?: string;
  repeatYearly: boolean;
  /** Days before event to remind, e.g. [7, 3, 2, 1] (0 = on the day) */
  reminderDays: number[];
  images: ItemImage[];
  tagIds: string[];
  linkedItemIds: string[];
  /** Marks a saved event that enriches Person.birthday without duplicating it */
  isBirthdayLinked?: boolean;
  createdAt: number;
  updatedAt: number;
}

export const DEFAULT_REMINDER_DAYS: number[] = [7, 3, 2, 1];
export const ALL_REMINDER_DAY_OPTIONS: number[] = [7, 3, 2, 1, 0];

export type ViewMode = 'card' | 'image-only' | 'title-only';

export type WorkspaceSection = 'canvas' | 'tops' | 'calendar';

export type StorageMode = 'indexeddb' | 'filesystem';

export type ThemeMode = 'dark' | 'light';

export interface AccentPreset {
  id: string;
  name: string;
  color: string; // Hex #RRGGBB
}

export interface AppSettings {
  sidebarCollapsed: boolean;
  defaultViewMode: ViewMode;
  activeStorage: StorageMode;
  remindersEnabled: boolean;
  themeMode: ThemeMode;
  accentColor: string;
  savedAccentPresets: AccentPreset[];
  language: AppLanguage;
  seeded: boolean;
}

export interface KeepsakeDatabaseSnapshot {
  version: number;
  exportedAt: number;
  people: Person[];
  categories: Category[];
  tags: Tag[];
  items: Item[];
  topRows: TopTierRow[];
  calendarEvents: CalendarEvent[];
  settings: AppSettings;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'error';
  message: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  sidebarCollapsed: false,
  defaultViewMode: 'card',
  activeStorage: 'indexeddb',
  remindersEnabled: true,
  themeMode: 'dark',
  accentColor: '#84CC16',
  savedAccentPresets: [],
  language: 'uk',
  seeded: false,
};

export const AVATAR_PALETTE: string[] = [
  '#84CC16',
  '#22C55E',
  '#14B8A6',
  '#38BDF8',
  '#F59E0B',
  '#F97316',
  '#F43F5E',
  '#A1A1AA',
];

export const TAG_COLOR_PALETTE: string[] = [
  '#84CC16',
  '#22C55E',
  '#14B8A6',
  '#38BDF8',
  '#6366F1',
  '#A855F7',
  '#EC4899',
  '#F43F5E',
  '#F97316',
  '#F59E0B',
  '#A1A1AA',
];

export const TIER_COLOR_PALETTE: string[] = [
  '#F97316',
  '#EF4444',
  '#F59E0B',
  '#84CC16',
  '#22C55E',
  '#14B8A6',
  '#38BDF8',
  '#6366F1',
  '#A855F7',
  '#EC4899',
  '#A1A1AA',
];

function timestampToIsoDate(ts: number): string {
  const d = new Date(ts);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function clampReaction(val: unknown): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : 0;
  return Math.max(0, Math.min(5, n));
}

/**
 * Normalizes Stage 1 or partial persisted records into a full Stage 2 Item
 * without losing legacy `imageDataUrl` thumbnails.
 */
export function normalizeItem(
  raw: Partial<Item> & Pick<Item, 'id' | 'personId' | 'title'>
): Item {
  const createdAt = typeof raw.createdAt === 'number' ? raw.createdAt : Date.now();
  const updatedAt = typeof raw.updatedAt === 'number' ? raw.updatedAt : createdAt;

  let images: ItemImage[];
  if (Array.isArray(raw.images)) {
    images = raw.images.filter((img) => img && typeof img.dataUrl === 'string');
  } else if (raw.imageDataUrl) {
    images = [{ id: `legacy_img_${raw.id}`, dataUrl: raw.imageDataUrl }];
  } else {
    images = [];
  }

  const isTaboo = Boolean(raw.isTaboo);

  return {
    id: raw.id,
    personId: raw.personId,
    categoryId: typeof raw.categoryId === 'string' ? raw.categoryId : '',
    title: raw.title,
    note: typeof raw.note === 'string' ? raw.note : '',
    imageDataUrl: images[0]?.dataUrl ?? raw.imageDataUrl,
    images,
    links: Array.isArray(raw.links)
      ? raw.links.filter((l) => l && typeof l.url === 'string' && l.url.trim().length > 0)
      : [],
    loveLevel: isTaboo ? 0 : clampReaction(raw.loveLevel),
    fireLevel: isTaboo ? 0 : clampReaction(raw.fireLevel),
    isTaboo,
    isMaybe: isTaboo ? false : Boolean(raw.isMaybe),
    price: typeof raw.price === 'string' && raw.price.trim() ? raw.price.trim() : undefined,
    isOwned: Boolean(raw.isOwned),
    mentionedDate:
      typeof raw.mentionedDate === 'string' && raw.mentionedDate.trim()
        ? raw.mentionedDate.trim()
        : timestampToIsoDate(createdAt),
    tagIds: Array.isArray(raw.tagIds)
      ? raw.tagIds.filter((id) => typeof id === 'string')
      : [],
    createdAt,
    updatedAt,
  };
}

function clampImportance(val: unknown): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : 3;
  return Math.max(1, Math.min(5, n));
}

export function normalizeCalendarEvent(
  raw: Partial<CalendarEvent> & Pick<CalendarEvent, 'id' | 'personId' | 'date' | 'title'>
): CalendarEvent {
  const createdAt = typeof raw.createdAt === 'number' ? raw.createdAt : Date.now();
  const updatedAt = typeof raw.updatedAt === 'number' ? raw.updatedAt : createdAt;

  const reminderDays = Array.isArray(raw.reminderDays)
    ? Array.from(
        new Set(
          raw.reminderDays.filter(
            (d) => typeof d === 'number' && Number.isFinite(d) && d >= 0 && d <= 30
          )
        )
      ).sort((a, b) => b - a)
    : [...DEFAULT_REMINDER_DAYS];

  return {
    id: raw.id,
    personId: raw.personId,
    date: raw.date.trim() || timestampToIsoDate(createdAt),
    title: raw.title.trim(),
    description: typeof raw.description === 'string' ? raw.description : '',
    importance: clampImportance(raw.importance),
    locationName:
      typeof raw.locationName === 'string' && raw.locationName.trim()
        ? raw.locationName.trim()
        : undefined,
    locationUrl:
      typeof raw.locationUrl === 'string' && raw.locationUrl.trim()
        ? raw.locationUrl.trim()
        : undefined,
    repeatYearly: Boolean(raw.repeatYearly),
    reminderDays,
    images: Array.isArray(raw.images)
      ? raw.images.filter((img) => img && typeof img.dataUrl === 'string')
      : [],
    tagIds: Array.isArray(raw.tagIds)
      ? raw.tagIds.filter((id) => typeof id === 'string')
      : [],
    linkedItemIds: Array.isArray(raw.linkedItemIds)
      ? Array.from(new Set(raw.linkedItemIds.filter((id) => typeof id === 'string')))
      : [],
    isBirthdayLinked: Boolean(raw.isBirthdayLinked),
    createdAt,
    updatedAt,
  };
}
