import { ENV } from '../config/env';

/**
 * Formats ISO date string to configured timezone readable date
 */
export const formatDate = (
  dateString: string | Date | undefined | null,
  locale = ENV.DATE_LOCALE,
  timeZone = ENV.DEFAULT_TIMEZONE
): string => {
  if (!dateString) return '-';
  const d = new Date(dateString);
  return d.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone
  });
};

/**
 * Formats ISO date string to readable Date and Time
 */
export const formatDateTime = (
  dateString: string | Date | undefined | null,
  locale = ENV.DATE_LOCALE,
  timeZone = ENV.DEFAULT_TIMEZONE
): string => {
  if (!dateString) return '-';
  const d = new Date(dateString);
  return d.toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone
  });
};
