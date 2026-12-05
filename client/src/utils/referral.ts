/**
 * Normalizes a phone string into its last 10 digits if at least 10 digits exist.
 */
export function normalizePhone10(rawValue?: string | null): string {
  if (!rawValue) return '';
  const digits = String(rawValue).replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

/**
 * Resolves the user's Referral ID (10-digit mobile number preferred, never leaking VT Member IDs if phone exists).
 */
export function getUserReferralId(user?: {
  referral_id?: string | null;
  phone?: string | null;
  employee_id?: string | null;
} | null, fallback = '9511450719'): string {
  if (!user) return fallback;
  const phone10 = normalizePhone10(user.phone);
  if (phone10) return phone10;
  const stored = typeof user.referral_id === 'string' ? user.referral_id.trim() : '';
  const storedPhone10 = normalizePhone10(stored);
  if (storedPhone10) return storedPhone10;
  if (stored && !/^VT\d+/i.test(stored)) return stored;
  return fallback;
}

/**
 * Masks a mobile number or Referral ID in `91*****3534` format
 * (first 2 characters + ***** + last 4 digits) for indirect downline privacy.
 */
export function maskPhoneOrReferral(rawValue?: string | null): string {
  if (!rawValue) return '-';
  const str = String(rawValue).trim();
  if (!str || str === '-') return '-';
  const digits = str.replace(/\D/g, '');
  if (digits.length >= 6) {
    const clean = digits.length >= 10 ? digits.slice(-10) : digits;
    return `${clean.slice(0, 2)}${'*'.repeat(Math.max(5, clean.length - 6))}${clean.slice(-4)}`;
  }
  if (str.length >= 4) {
    return `${str.slice(0, 2)}*****${str.slice(-2)}`;
  }
  return '*****';
}

