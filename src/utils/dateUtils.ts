// src/utils/dateUtils.ts
// ============================================================
// UTILITAIRES DE DATES — SAFE LOCAL TIMEZONE
// ============================================================

/**
 * Retourne la date du jour au format YYYY-MM-DD en LOCAL (pas UTC)
 * Ex: si on est le 27 octobre 2026 à 23h, retourne "2026-10-27" (pas "2026-10-28")
 */
export function todayLocal(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parse une date string "YYYY-MM-DD" en Date LOCAL (midnight local)
 * Évite le bug UTC de new Date("2026-10-27")
 */
export function parseLocalDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;
  // Si c'est déjà une date ISO avec timezone (TIMESTAMPTZ), couper à T
  const cleanDate = String(dateStr).split('T')[0].split(' ')[0];
  const parts = cleanDate.split('-');
  if (parts.length !== 3) return null;
  const [year, month, day] = parts.map(Number);
  if (isNaN(year) || isNaN(month) || isNaN(day)) return null;
  // new Date(year, month-1, day) → LOCAL midnight
  return new Date(year, month - 1, day);
}

/**
 * Formate une date string YYYY-MM-DD en "27/10/2026" (FR) SANS bug UTC
 */
export function formatLocalDate(dateStr: string | null | undefined, locale = 'fr-FR'): string {
  const date = parseLocalDate(dateStr);
  if (!date) return '—';
  return date.toLocaleDateString(locale);
}

/**
 * Formate une date string en "27 oct 2026" avec options custom
 */
export function formatLocalDateCustom(
  dateStr: string | null | undefined,
  options: Intl.DateTimeFormatOptions,
  locale = 'fr-FR'
): string {
  const date = parseLocalDate(dateStr);
  if (!date) return '—';
  return date.toLocaleDateString(locale, options);
}

/**
 * Formate un TIMESTAMPTZ (ex: created_at) en local
 * "2026-10-27T14:30:00Z" → "27/10/2026 14:30"
 */
export function formatTimestampLocal(ts: string | null | undefined, locale = 'fr-FR'): string {
  if (!ts) return '—';
  try {
    const date = new Date(ts);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleString(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

/**
 * Extrait "YYYY-MM-DD" d'un timestamp/timestamptz pour utilisation dans input type="date"
 * Attention : pour un timestamptz, on veut la date LOCALE, pas UTC
 */
export function toInputDate(value: string | null | undefined): string {
  if (!value) return '';
  const str = String(value);
  // Cas 1 : déjà "YYYY-MM-DD" pur → retourner tel quel
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  // Cas 2 : timestamptz avec Z ou T → convertir en date locale
  if (str.includes('T') || str.includes('Z') || str.includes('+')) {
    try {
      const d = new Date(str);
      if (isNaN(d.getTime())) return '';
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    } catch {
      return '';
    }
  }
  // Cas 3 : format inconnu → essayer de split
  return str.split('T')[0].split(' ')[0];
}

/**
 * Extrait "HH:MM" d'un time/timestamp
 */
export function toInputTime(value: string | null | undefined): string {
  if (!value) return '';
  const str = String(value);
  // Si c'est "HH:MM:SS" ou "HH:MM" → garder les 5 premiers caractères
  if (/^\d{2}:\d{2}/.test(str)) return str.slice(0, 5);
  return '';
}

/**
 * Construit un Date local à partir de "YYYY-MM-DD" + "HH:MM"
 */
export function buildLocalDateTime(dateStr: string, timeStr: string): Date | null {
  if (!dateStr) return null;
  const cleanDate = dateStr.split('T')[0];
  const cleanTime = timeStr ? timeStr.slice(0, 5) : '00:00';
  const [year, month, day] = cleanDate.split('-').map(Number);
  const [hours, minutes] = cleanTime.split(':').map(Number);
  if ([year, month, day, hours, minutes].some((n) => isNaN(n))) return null;
  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}
