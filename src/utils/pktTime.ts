import type { Timestamp } from 'firebase/firestore';

const PKT_TIMEZONE = 'Asia/Karachi';

export function toDate(value?: Timestamp | Date | number | null): Date {
  if (!value) return new Date();
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  if (typeof value.toDate === 'function') return value.toDate();
  return new Date();
}

export function formatPktDate(value?: Timestamp | Date | null): string {
  const date = toDate(value);
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: PKT_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatPktTime(value?: Timestamp | Date | null): string {
  const date = toDate(value);
  const formatted = new Intl.DateTimeFormat('en-PK', {
    timeZone: PKT_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${formatted} PKT`;
}

export function formatPktDateTime(value?: Timestamp | Date | null): string {
  const date = toDate(value);
  const formatted = new Intl.DateTimeFormat('en-PK', {
    timeZone: PKT_TIMEZONE,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${formatted} PKT`;
}

export function formatCountdown(targetValue?: Timestamp | Date | null, nowMs = Date.now()): string {
  const targetMs = toDate(targetValue).getTime();
  const diff = targetMs - nowMs;
  if (diff <= 0) return '00:00:00';

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (days > 0) return `${days}d ${hh}h ${mm}m`;
  return `${hh}:${mm}:${ss}`;
}

export function formatPktInputDefault(offsetMinutes: number): string {
  const target = new Date(Date.now() + offsetMinutes * 60_000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PKT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(target);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}

export function parsePktDateTimeInput(value: string): Date {
  const trimmed = value.trim();
  if (!trimmed) return new Date(NaN);
  const normalized = trimmed.length === 16 ? `${trimmed}:00+05:00` : `${trimmed}+05:00`;
  return new Date(normalized);
}

