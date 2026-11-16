import { ENV } from '../config/env';

/**
 * Formats a number to standard currency display based on environment configuration: e.g. Rs. 1,250.00
 */
export const formatCurrency = (
  amount: number | string | undefined | null,
  symbol = ENV.CURRENCY_SYMBOL,
  locale = ENV.CURRENCY_LOCALE
): string => {
  if (amount === undefined || amount === null || isNaN(Number(amount))) {
    return `${symbol}0.00`;
  }
  const numeric = Number(amount);
  return `${symbol}${numeric.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};

/**
 * Formats a number to Sri Lankan Rupee / Default configured currency standard display
 */
export const formatLKR = (amount: number | string | undefined | null): string => {
  return formatCurrency(amount);
};

/**
 * Parses currency string to float
 */
export const parseLKR = (value: string): number => {
  const clean = value.replace(/[^0-9.-]+/g, '');
  return parseFloat(clean) || 0;
};
