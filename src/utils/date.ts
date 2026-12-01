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
  if (isNaN(d.getTime())) return '-';
  try {
    return d.toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone
    });
  } catch {
    return '-';
  }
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
  if (isNaN(d.getTime())) return '-';
  try {
    return d.toLocaleString(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone
    });
  } catch {
    return '-';
  }
};

/**
 * Formats a Date object to YYYY-MM-DD in local time without UTC offset drift
 */
export const formatLocalDate = (date: Date = new Date()): string => {
  if (isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Calculates accurate age in full years from a date of birth compared to the current date/year
 */
export const calculateAge = (birthday: string | Date | undefined | null): number | null => {
  if (!birthday) return null;
  const birthDate = new Date(birthday);
  if (isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
};
