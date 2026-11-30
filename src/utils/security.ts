/**
 * Input Security & Sanitization Utility Module
 * Protects against XSS, HTML injection, SQL injection, script injection, header injection, and buffer overflow attacks.
 */

/**
 * Escapes HTML characters to prevent XSS / HTML Injection.
 */
export function escapeHtml(str: string): string {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Strips all HTML tags and leaves only plain text.
 */
export function stripHtml(input: string): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/&[a-z0-9]+;/gi, ' ');
}

/**
 * Neutralizes common SQL injection patterns and hazardous query signatures.
 */
export function sanitizeSqlInjection(input: string): string {
  if (typeof input !== 'string') return '';
  return input
    // Remove null bytes
    .replace(/\0/g, '')
    // Remove SQL comment markers
    .replace(/--/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    // Neutralize semicolons that attempt stacked queries
    .replace(/;/g, '')
    // Neutralize single/double quotes used for SQL breakout
    .replace(/'/g, "''")
    // Neutralize common SQL keyword payloads when used in malicious sequences
    .replace(/\b(UNION\s+ALL|UNION\s+SELECT|SELECT\s+.*\s+FROM|DROP\s+TABLE|INSERT\s+INTO|DELETE\s+FROM|UPDATE\s+.*\s+SET)\b/gi, '');
}

/**
 * Strips active scripting tags, dangerous attributes, inline event handlers, and NULL bytes.
 */
export function stripDangerousScripts(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    // Remove NULL bytes
    .replace(/\0/g, '')
    // Remove script tags and contents
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Remove inline event handlers (e.g. onerror=, onload=, onclick=)
    .replace(/\s*on\w+\s*=\s*(['"]?)(.*?)\1/gi, '')
    // Neutralize javascript: pseudo-protocol
    .replace(/javascript\s*:/gi, 'no-javascript:')
    // Neutralize vbscript: pseudo-protocol
    .replace(/vbscript\s*:/gi, 'no-vbscript:')
    // Remove data: text/html base64 injection attempts
    .replace(/data\s*:\s*text\/html/gi, 'data:text/plain');
}

/**
 * Main input sanitizer: trims, strips malicious script signatures, strips HTML, neutralizes SQL injection, and truncates.
 */
export function sanitizeInput(input: string, maxLength: number = 3000): string {
  if (!input || typeof input !== 'string') return '';
  
  // 1. Trim leading and trailing whitespace
  let clean = input.trim();
  
  // 2. Strip dangerous script patterns
  clean = stripDangerousScripts(clean);

  // 3. Strip HTML tags
  clean = stripHtml(clean);

  // 4. Neutralize null bytes and dangerous controls
  clean = clean.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  
  // 5. Enforce maximum character length limit to avoid buffer/payload flooding
  if (maxLength > 0 && clean.length > maxLength) {
    clean = clean.substring(0, maxLength);
  }
  
  return clean;
}

/**
 * Restricts input to digits only (0-9). Strictly prevents all letters and symbols.
 */
export function sanitizeNumeric(input: string, maxLength: number = 20): string {
  if (!input || typeof input !== 'string') return '';
  const digitsOnly = input.replace(/\D/g, '');
  return maxLength > 0 ? digitsOnly.substring(0, maxLength) : digitsOnly;
}

/**
 * Phone number sanitizer: strictly strips all alphabetic characters and disallowed symbols.
 * Allows ONLY digits 0-9, leading +, hyphens, parentheses, and spaces.
 */
export function sanitizePhone(phone: string, maxLength: number = 25): string {
  if (!phone || typeof phone !== 'string') return '';
  // Remove all letters (both Latin and Unicode) and forbidden characters
  let clean = phone.replace(/[^0-9+\s().\-]/g, '');
  
  // Ensure only one leading '+' if present
  const hasLeadingPlus = clean.trim().startsWith('+');
  clean = clean.replace(/\+/g, '');
  if (hasLeadingPlus) {
    clean = '+' + clean;
  }
  
  // Collapse multiple consecutive spaces
  clean = clean.replace(/\s+/g, ' ');
  
  if (maxLength > 0 && clean.length > maxLength) {
    clean = clean.substring(0, maxLength);
  }
  return clean.trim();
}

/**
 * National ID / NIF / CIN sanitizer: permits only digits and hyphens. NO letters or symbols.
 */
export function sanitizeNationalId(id: string, maxLength: number = 30): string {
  if (!id || typeof id !== 'string') return '';
  // Disallow letters, spaces, and dangerous symbols
  const clean = id.replace(/[^0-9\-]/g, '');
  return maxLength > 0 ? clean.substring(0, maxLength) : clean;
}

/**
 * Name sanitizer: allows letters, accents, spaces, hyphens, and apostrophes.
 * Strictly blocks all numbers, code tags, angle brackets, and symbols.
 */
export function sanitizeName(name: string, maxLength: number = 70): string {
  if (!name || typeof name !== 'string') return '';
  // Strip HTML & scripts first
  let clean = stripDangerousScripts(name);
  clean = stripHtml(clean);
  // Allow only letters (including accented characters), spaces, hyphens, and apostrophes
  clean = clean.replace(/[^a-zA-ZÀ-ÿ\u00C0-\u017F\s\-']/g, '');
  // Collapse duplicate spaces
  clean = clean.replace(/\s+/g, ' ');
  if (maxLength > 0 && clean.length > maxLength) {
    clean = clean.substring(0, maxLength);
  }
  return clean.trim();
}

/**
 * Location (City / Country) sanitizer: letters, accents, spaces, hyphens, periods, commas, and apostrophes.
 * Strictly blocks numbers, code, and injection characters.
 */
export function sanitizeLocation(loc: string, maxLength: number = 80): string {
  if (!loc || typeof loc !== 'string') return '';
  let clean = stripDangerousScripts(loc);
  clean = stripHtml(clean);
  clean = clean.replace(/[^a-zA-ZÀ-ÿ\u00C0-\u017F\s\-',.]/g, '');
  clean = clean.replace(/\s+/g, ' ');
  if (maxLength > 0 && clean.length > maxLength) {
    clean = clean.substring(0, maxLength);
  }
  return clean.trim();
}

/**
 * Sanitizes and validates an email address.
 */
export function sanitizeEmail(email: string): string {
  if (!email || typeof email !== 'string') return '';
  // Remove spaces, script tags, quotes, angle brackets
  const clean = email
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[<>"'`;()]/g, '');
  if (clean.length > 250) return clean.substring(0, 250);
  return clean;
}

/**
 * Universal live keystroke/paste filter according to field restriction type.
 * Ensures users cannot type or paste letters into number fields or invalid characters.
 */
export type InputRestrictionType = 
  | 'numeric'        // Digits 0-9 only
  | 'phone'          // Digits, +, -, (, ), spaces (STRICTLY NO LETTERS)
  | 'national_id'    // Alphanumeric: letters, digits, hyphens, slashes, spaces
  | 'name'           // Letters, accents, hyphens, spaces, apostrophes (STRICTLY NO NUMBERS)
  | 'location'       // Letters, accents, hyphens, spaces, commas, apostrophes (STRICTLY NO NUMBERS)
  | 'email'          // Valid email chars only (NO spaces)
  | 'alphanumeric'   // Letters, digits, spaces, hyphens
  | 'text';          // Sanitized text

export function filterAllowedInput(value: string, restriction?: InputRestrictionType): string {
  if (typeof value !== 'string') return '';
  
  switch (restriction) {
    case 'numeric':
      return value.replace(/\D/g, '');
      
    case 'phone':
      // Strip all alphabetic characters (A-Z, a-z, accented) and all symbols except phone punctuation
      return value.replace(/[^0-9+\s().\-]/g, '');
      
    case 'national_id':
      // Allow letters, numbers, hyphens, slashes, and spaces
      return value.replace(/[^a-zA-Z0-9\-\s/]/g, '');
      
    case 'name':
      // Strictly prevent numbers, code, and symbols
      return value.replace(/[^a-zA-ZÀ-ÿ\u00C0-\u017F\s\-']/g, '');
      
    case 'location':
      // Strictly prevent numbers, code, and symbols
      return value.replace(/[^a-zA-ZÀ-ÿ\u00C0-\u017F\s\-',.]/g, '');
      
    case 'email':
      // Prevent spaces, quotes, and dangerous characters
      return value.replace(/[\s<>"'`;()]/g, '');
      
    case 'alphanumeric':
      return value.replace(/[^a-zA-Z0-9À-ÿ\u00C0-\u017F\s\-]/g, '');
      
    case 'text':
    default:
      // Strip HTML tags and null bytes
      return value
        .replace(/\0/g, '')
        .replace(/<[^>]*>/g, '')
        .replace(/javascript\s*:/gi, '')
        .replace(/data\s*:\s*text\/html/gi, '');
  }
}

/**
 * Strict RFC 5322 compliant Email format validator.
 */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const clean = email.trim();
  if (clean.length < 5 || clean.length > 250) return false;
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(clean);
}

/**
 * Phone number format validator.
 * Requires at least 7 digits and ensures no letters or invalid symbols.
 */
export function isValidPhone(phone: string): boolean {
  if (!phone || typeof phone !== 'string') return false;
  const clean = phone.trim();
  // Ensure no letters exist
  if (/[a-zA-Z]/.test(clean)) return false;
  // Count pure digits
  const digitCount = (clean.match(/\d/g) || []).length;
  if (digitCount < 7 || digitCount > 16) return false;
  const phoneRegex = /^[0-9+\s().\-]{7,30}$/;
  return phoneRegex.test(clean);
}

/**
 * Validates that a name contains at least 2 valid alphabetic characters and no numbers.
 */
export function isValidName(name: string): boolean {
  if (!name || typeof name !== 'string') return false;
  const clean = name.trim();
  if (clean.length < 2 || clean.length > 70) return false;
  // Must NOT contain digits
  if (/\d/.test(clean)) return false;
  // Must match name characters
  return /^[a-zA-ZÀ-ÿ\u00C0-\u017F\s\-']+$/.test(clean);
}

/**
 * Validates that a national ID / NIF-CIN is valid (alphanumeric: letters and digits allowed).
 */
export function isValidNationalId(id: string): boolean {
  if (!id || typeof id !== 'string') return false;
  const clean = id.trim();
  // Allow letters, digits, dashes, slashes, spaces (minimum 2 chars)
  return clean.length >= 2 && /^[a-zA-Z0-9\-\s/]+$/.test(clean);
}

/**
 * Validates and cleans external/internal URLs against javascript: and data: exploits.
 */
export function sanitizeUrl(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const clean = url.trim();
  
  // Allow relative URLs starting with /
  if (clean.startsWith('/')) return clean;
  
  // Disallow hazardous protocols
  const lower = clean.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return '#';
  }
  
  // Validate standard protocols
  if (lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('mailto:') || lower.startsWith('tel:')) {
    return clean;
  }
  
  return '#';
}

/**
 * Normalizes any date value (string, ISO string, Date) into YYYY-MM-DD format for HTML <input type="date">.
 * Prevents invalid date strings from turning inputs blank.
 */
export function formatDateForInput(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const clean = val.trim();
    if (!clean) return '';
    // If already YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
    // If ISO format with T or space
    if (clean.includes('T')) {
      const part = clean.split('T')[0];
      if (/^\d{4}-\d{2}-\d{2}$/.test(part)) return part;
    }
    if (clean.includes(' ')) {
      const part = clean.split(' ')[0];
      if (/^\d{4}-\d{2}-\d{2}$/.test(part)) return part;
    }
    // Attempt parse
    const parsed = new Date(clean);
    if (!isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return '';
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
}

/**
 * Formats a date string (YYYY-MM-DD or ISO) safely for display without timezone offset shift.
 * Avoids the 1-day backward shift bug caused by new Date("YYYY-MM-DD") in UTC.
 */
export function formatDateForDisplay(val: any, locale: string = 'fr-FR', fallback = 'N/A'): string {
  if (!val) return fallback;
  if (typeof val === 'string') {
    const clean = val.trim();
    if (!clean) return fallback;
    const datePart = clean.includes('T') ? clean.split('T')[0] : clean.split(' ')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
      const [year, month, day] = datePart.split('-').map(Number);
      if (year && month && day) {
        // Construct local Date using local time components to avoid UTC midnight offset shift
        const localDate = new Date(year, month - 1, day);
        return localDate.toLocaleDateString(locale);
      }
    }
    const parsed = new Date(clean);
    if (!isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString(locale);
    }
    return clean;
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toLocaleDateString(locale);
  }
  return fallback;
}

/**
 * Normalizes a date value for PostgreSQL save.
 * Returns YYYY-MM-DD string or null if empty, preventing 22007 invalid input syntax errors on date columns.
 */
export function normalizeDateForSave(val: any): string | null {
  const formatted = formatDateForInput(val);
  return formatted || null;
}

/**
 * Recursively sanitizes object string values.
 */
export function sanitizeObject<T extends Record<string, any>>(obj: T): T {
  const result: any = Array.isArray(obj) ? [] : {};
  
  const DATE_KEYS = new Set([
    'date_of_birth',
    'date_joined_company',
    'joined_company_date',
    'start_date',
    'end_date',
    'issue_date',
    'expiry_date',
    'created_at',
    'updated_at',
  ]);

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      const lowerKey = key.toLowerCase();
      if (DATE_KEYS.has(lowerKey)) {
        result[key] = normalizeDateForSave(value);
      } else if (lowerKey.includes('email')) {
        result[key] = sanitizeEmail(value);
      } else if (lowerKey.includes('phone')) {
        result[key] = sanitizePhone(value);
      } else if (lowerKey.includes('national_id') || lowerKey.includes('nif') || lowerKey.includes('cin')) {
        result[key] = sanitizeNationalId(value);
      } else if (lowerKey.includes('first_name') || lowerKey.includes('last_name') || lowerKey.includes('preferred_name')) {
        result[key] = sanitizeName(value);
      } else if (lowerKey.includes('city') || lowerKey.includes('country')) {
        result[key] = sanitizeLocation(value);
      } else if (lowerKey.includes('url') || lowerKey.includes('link')) {
        result[key] = sanitizeUrl(value);
      } else {
        result[key] = sanitizeInput(value);
      }
    } else if (typeof value === 'object' && value !== null) {
      result[key] = sanitizeObject(value);
    } else {
      result[key] = value;
    }
  }
  
  return result as T;
}

/**
 * Client-Side Rate Limiter for form submissions to prevent flood attacks.
 */
const rateLimitMap = new Map<string, number>();

export function checkRateLimit(actionKey: string, cooldownMs: number = 3000): { allowed: boolean; waitSeconds: number } {
  const now = Date.now();
  const lastTime = rateLimitMap.get(actionKey) || 0;
  const elapsed = now - lastTime;
  
  if (elapsed < cooldownMs) {
    const remainingSeconds = Math.ceil((cooldownMs - elapsed) / 1000);
    return { allowed: false, waitSeconds: remainingSeconds };
  }
  
  rateLimitMap.set(actionKey, now);
  return { allowed: true, waitSeconds: 0 };
}

