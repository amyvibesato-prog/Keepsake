export interface TextSegment {
  type: 'text' | 'link';
  value: string;
  href?: string;
}

const URL_REGEX = /https?:\/\/[^\s<>"'`]+/gi;
const TRAILING_PUNCT_REGEX = /[.,;:!?)]+$/;

/**
 * Splits a text string into plain text and safe http(s) link segments.
 */
export function parseTextWithUrls(text: string): TextSegment[] {
  if (!text) return [];
  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(URL_REGEX)) {
    const start = match.index ?? 0;
    let rawUrl = match[0];

    // Strip common trailing punctuation from matched URL
    const punctMatch = rawUrl.match(TRAILING_PUNCT_REGEX);
    if (punctMatch) {
      rawUrl = rawUrl.slice(0, rawUrl.length - punctMatch[0].length);
    }

    if (start > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, start) });
    }

    const safeHref = normalizeExternalUrl(rawUrl);
    if (safeHref) {
      segments.push({ type: 'link', value: rawUrl, href: safeHref });
    } else {
      segments.push({ type: 'text', value: rawUrl });
    }

    lastIndex = start + rawUrl.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}

/**
 * Validates and normalizes an external URL, allowing only http: and https:.
 */
export function normalizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function getDisplayHost(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
