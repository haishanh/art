export const TIMEZONE_COOKIE = 'art_tz';
export const DEFAULT_TIMEZONE = 'UTC';

const TIMEZONE_PATTERN = /^[A-Za-z0-9_+\-/]{1,100}$/;

export function parseTimeZone(value: string | undefined | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!TIMEZONE_PATTERN.test(trimmed)) return null;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    return trimmed;
  } catch {
    return null;
  }
}

export function resolveTimeZone(
  cookieValue: string | undefined | null,
  cfTimezone?: unknown
): string {
  return (
    parseTimeZone(cookieValue) ??
    (typeof cfTimezone === 'string' ? parseTimeZone(cfTimezone) : null) ??
    DEFAULT_TIMEZONE
  );
}

export function formatLocalTime(iso: string, timeZone: string, dateOnly = false): string {
  const date = new Date(iso);
  if (dateOnly) {
    return date.toLocaleDateString('en-US', {
      dateStyle: 'medium',
      timeZone
    });
  }
  const formatted = date.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone
  });
  return timeZone === 'UTC' ? `${formatted} UTC` : formatted;
}
