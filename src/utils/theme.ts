import type { ThemeMode } from '../types/models';

export const DEFAULT_ACCENT_COLOR = '#84CC16';

export const BUILTIN_ACCENT_PRESETS: { id: string; name: string; color: string }[] = [
  { id: 'preset_lime', name: 'Лайм', color: '#84CC16' },
  { id: 'preset_coral', name: 'Корал', color: '#F43F5E' },
  { id: 'preset_sky', name: 'Небо', color: '#38BDF8' },
  { id: 'preset_amber', name: 'Бурштин', color: '#F59E0B' },
  { id: 'preset_emerald', name: 'Смарагд', color: '#10B981' },
];

const THEME_CACHE_KEY = 'keepsake_theme_cache_v1';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface ComputedAccentPalette {
  accent: string;
  accentHover: string;
  accentText: string;
  accentFg: string;
  accentSoft: string;
  accentBorder: string;
}

/**
 * Normalizes a HEX color string (`#RGB`, `RGB`, `#RRGGBB`, `RRGGBB`)
 * into uppercase `#RRGGBB`. Returns `null` if invalid.
 */
export function normalizeHexColor(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHexColor(hex) ?? DEFAULT_ACCENT_COLOR;
  const num = parseInt(normalized.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixRgb(base: RgbColor, target: RgbColor, amount: number): RgbColor {
  return {
    r: base.r + (target.r - base.r) * amount,
    g: base.g + (target.g - base.g) * amount,
    b: base.b + (target.b - base.b) * amount,
  };
}

/**
 * WCAG 2.1 relative luminance (0 = black, 1 = white).
 */
function relativeLuminance({ r, g, b }: RgbColor): number {
  const toLinear = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(lumA: number, lumB: number): number {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Computes a complete accent palette from any HEX color with WCAG-readable
 * text on solid accent buttons (`accentText`) and crisp foreground text/icon
 * contrast on the active theme canvas (`accentFg`).
 */
export function computeAccentPalette(
  rawHex: string,
  themeMode: ThemeMode = 'dark'
): ComputedAccentPalette {
  const accent = normalizeHexColor(rawHex) ?? DEFAULT_ACCENT_COLOR;
  const rgb = hexToRgb(accent);
  const lum = relativeLuminance(rgb);

  // Choose dark or white button text based on higher WCAG contrast ratio
  const contrastWithDark = contrastRatio(lum, relativeLuminance({ r: 9, g: 9, b: 11 }));
  const contrastWithWhite = contrastRatio(lum, 1);
  const accentText = contrastWithDark >= contrastWithWhite ? '#09090B' : '#FFFFFF';

  // Hover state: slightly brighter in dark mode, slightly deeper in light mode
  const accentHover =
    accent === DEFAULT_ACCENT_COLOR
      ? themeMode === 'dark'
        ? '#9BE028'
        : '#65A30D'
      : themeMode === 'dark'
        ? rgbToHex(
            lum > 0.75
              ? mixRgb(rgb, { r: 9, g: 9, b: 11 }, 0.12)
              : mixRgb(rgb, { r: 255, g: 255, b: 255 }, 0.16)
          )
        : rgbToHex(
            lum < 0.15
              ? mixRgb(rgb, { r: 255, g: 255, b: 255 }, 0.16)
              : mixRgb(rgb, { r: 9, g: 9, b: 11 }, 0.12)
          );

  // Foreground accent for text/icons on surface backgrounds
  let accentFg = accent;
  if (themeMode === 'light') {
    let candidate = rgb;
    for (let i = 0; i < 12; i++) {
      const cLum = relativeLuminance(candidate);
      if (contrastRatio(cLum, 1) >= 4.5) break;
      candidate = mixRgb(candidate, { r: 9, g: 9, b: 11 }, 0.16);
    }
    accentFg = rgbToHex(candidate);
  } else {
    let candidate = rgb;
    const darkSurfaceLum = relativeLuminance({ r: 18, g: 18, b: 21 });
    for (let i = 0; i < 10; i++) {
      const cLum = relativeLuminance(candidate);
      if (contrastRatio(cLum, darkSurfaceLum) >= 4.5) break;
      candidate = mixRgb(candidate, { r: 255, g: 255, b: 255 }, 0.18);
    }
    accentFg = rgbToHex(candidate);
  }

  const softAlpha = themeMode === 'dark' ? 0.13 : 0.12;
  const borderAlpha = themeMode === 'dark' ? 0.42 : 0.45;

  return {
    accent,
    accentHover,
    accentText,
    accentFg,
    accentSoft: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${softAlpha})`,
    accentBorder: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${borderAlpha})`,
  };
}

/**
 * Applies `data-theme`, `.dark` class, and computed `--ks-accent*` CSS variables
 * onto `document.documentElement`.
 */
export function applyThemeAndAccent(themeMode: ThemeMode, accentHex: string): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const palette = computeAccentPalette(accentHex, themeMode);

  root.dataset.theme = themeMode;
  root.classList.toggle('dark', themeMode === 'dark');

  root.style.setProperty('--ks-accent', palette.accent);
  root.style.setProperty('--ks-accent-hover', palette.accentHover);
  root.style.setProperty('--ks-accent-text', palette.accentText);
  root.style.setProperty('--ks-accent-fg', palette.accentFg);
  root.style.setProperty('--ks-accent-soft', palette.accentSoft);
  root.style.setProperty('--ks-accent-border', palette.accentBorder);

  try {
    localStorage.setItem(
      THEME_CACHE_KEY,
      JSON.stringify({ themeMode, accentColor: palette.accent })
    );
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

/**
 * Applies cached theme immediately before IndexedDB hydration completes
 * to prevent a dark/light flash on reload.
 */
export function applyCachedThemeEarly(): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(THEME_CACHE_KEY);
    if (!raw) {
      applyThemeAndAccent('dark', DEFAULT_ACCENT_COLOR);
      return;
    }
    const parsed = JSON.parse(raw) as { themeMode?: ThemeMode; accentColor?: string };
    const mode: ThemeMode = parsed.themeMode === 'light' ? 'light' : 'dark';
    const accent = normalizeHexColor(parsed.accentColor ?? '') ?? DEFAULT_ACCENT_COLOR;
    applyThemeAndAccent(mode, accent);
  } catch {
    applyThemeAndAccent('dark', DEFAULT_ACCENT_COLOR);
  }
}
