/**
 * Extracts normalized 10-digit mobile number if input contains at least 10 digits.
 * Returns empty string if input has fewer than 10 digits.
 */
export function normalizePhone10(rawValue) {
  if (!rawValue) return '';
  const digits = String(rawValue).replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return '';
}

/**
 * Resolves a user's official Referral ID (10-digit mobile number, falling back to employee_id).
 */
export function resolveUserReferralId(user) {
  if (!user) return '';
  const stored = typeof user.referral_id === 'string' ? user.referral_id.trim() : '';
  if (stored) return stored;
  const phone10 = normalizePhone10(user.phone);
  if (phone10) return phone10;
  return user.employee_id || '';
}

/**
 * Finds a registered user by Referral ID (mobile number), normalized 10-digit phone,
 * or Member ID (employee_id).
 */
export function findUserBySponsorInput(db, rawInput) {
  const trimmed = typeof rawInput === 'string' ? rawInput.trim() : '';
  if (!trimmed) return null;

  const upperInput = trimmed.toUpperCase();
  const phone10 = normalizePhone10(trimmed);

  // 1. Direct match by referral_id or employee_id
  const direct = db.prepare(`
    SELECT id, employee_id, name, email, phone, designation, role, status, sponsor_code, referral_id
    FROM users
    WHERE UPPER(TRIM(COALESCE(referral_id, ''))) = ?
       OR UPPER(TRIM(employee_id)) = ?
       OR (? != '' AND (TRIM(phone) = ? OR UPPER(TRIM(COALESCE(referral_id, ''))) = ?))
    LIMIT 1
  `).get(upperInput, upperInput, phone10, trimmed, phone10);

  if (direct) return direct;

  // 2. Normalized 10-digit phone scan across users (handles +91, spaces, dashes, leading 0)
  if (phone10) {
    const allUsers = db.prepare(`
      SELECT id, employee_id, name, email, phone, designation, role, status, sponsor_code, referral_id
      FROM users
    `).all();

    for (const u of allUsers) {
      if (normalizePhone10(u.phone) === phone10 || normalizePhone10(u.referral_id) === phone10) {
        return u;
      }
    }
  }

  return null;
}

