import { describe, expect, it } from 'vitest';
import { formatLocalTime, parseTimeZone, resolveTimeZone } from './timezone.ts';

describe('timezone helpers', () => {
  it('validates IANA timezone strings and rejects invalid values', () => {
    expect(parseTimeZone('Asia/Shanghai')).toBe('Asia/Shanghai');
    expect(parseTimeZone('America/Los_Angeles')).toBe('America/Los_Angeles');
    expect(parseTimeZone('UTC')).toBe('UTC');
    expect(parseTimeZone('  Europe/London  ')).toBe('Europe/London');
    expect(parseTimeZone('')).toBeNull();
    expect(parseTimeZone(undefined)).toBeNull();
    expect(parseTimeZone('Mars/Olympus_Mons')).toBeNull();
    expect(parseTimeZone('Asia/Shanghai; path=/')).toBeNull();
  });

  it('prefers cookie over Cloudflare cf.timezone and falls back to UTC', () => {
    expect(resolveTimeZone('Asia/Tokyo', 'America/New_York')).toBe('Asia/Tokyo');
    expect(resolveTimeZone(undefined, 'Asia/Shanghai')).toBe('Asia/Shanghai');
    expect(resolveTimeZone('Invalid/Zone', 'Europe/Berlin')).toBe('Europe/Berlin');
    expect(resolveTimeZone(undefined, undefined)).toBe('UTC');
    expect(resolveTimeZone('bad', 123)).toBe('UTC');
  });

  it('formats local timestamps with UTC suffix only for UTC', () => {
    const iso = '2026-12-14T11:30:00.000Z';
    const shanghai = formatLocalTime(iso, 'Asia/Shanghai');
    const utc = formatLocalTime(iso, 'UTC');
    const shanghaiDate = formatLocalTime(iso, 'Asia/Shanghai', true);

    expect(shanghai).toContain('Dec 14, 2026');
    expect(shanghai).toContain('7:30');
    expect(shanghai).not.toContain('UTC');

    expect(utc).toContain('11:30');
    expect(utc.endsWith(' UTC')).toBe(true);

    expect(shanghaiDate).toBe('Dec 14, 2026');
  });
});
