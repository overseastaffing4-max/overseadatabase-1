// src/utils/errorHandler.ts
import { MESSAGES } from './messages';

/**
 * Mots-clés ou patterns techniques à bannir impérativement de l'interface utilisateur.
 */
const TECHNICAL_TERMS = [
  'error code',
  'code 23',
  'code 42',
  'pgrst',
  'postgres',
  'sql',
  'select',
  'insert',
  'update',
  'delete',
  'violates',
  'constraint',
  'foreign key',
  'unique key',
  'check constraint',
  'column',
  'relation',
  'table',
  'schema',
  'uuid',
  'null value',
  'failed to fetch',
  'networkerror',
  'net::err',
  'jwt',
  'bearer',
  'apikey',
  'supabase',
  'stack trace',
  'unhandled',
  'syntaxerror',
  'typeerror'
];

/**
 * Vérifie si un message contient des termes techniques ou de base de données.
 */
export function isTechnicalMessage(msg: string): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return TECHNICAL_TERMS.some(term => lower.includes(term));
}

/**
 * Transforme n'importe quelle erreur système / réseau / base de données
 * en un message générique, clair et compréhensible pour l'utilisateur final.
 *
 * En mode développement, loggue l'erreur complète dans la console tout en
 * garantissant que l'interface utilisateur ne divulgue aucun détail sensible.
 *
 * @param error L'erreur interceptée (Error, string, PostgrestError, SupabaseError, etc.)
 * @param fallbackMessage Message de secours optionnel (défaut: MESSAGES.ERROR.UNKNOWN)
 * @returns Un message utilisateur propre et sécurisé
 */
export function getUserFriendlyErrorMessage(error: any, fallbackMessage?: string): string {
  if (!error) {
    return fallbackMessage || MESSAGES.ERROR.UNKNOWN;
  }

  // Extraction du message brut ou du code d'erreur
  let rawMessage = '';
  let errorCode = '';
  let errorDetails = '';

  if (typeof error === 'string') {
    rawMessage = error;
  } else if (typeof error === 'object') {
    rawMessage = error.message || error.error_description || error.description || '';
    errorCode = String(error.code || error.status || error.statusCode || '');
    errorDetails = String(error.details || error.hint || '');
  }

  const fullText = `${errorCode} ${rawMessage} ${errorDetails}`.toLowerCase().trim();

  // En développement, log console pour diagnostic
  if (import.meta.env.DEV) {
    console.groupCollapsed?.(`%c[Oversea ClockIn Error Handler] ${rawMessage || errorCode || 'Erreur'}`, 'color: #FC9905; font-weight: bold;');
    console.error('Détails techniques:', error);
    console.groupEnd?.();
  }

  // 1. Erreurs réseau & connectivité
  if (
    fullText.includes('failed to fetch') ||
    fullText.includes('network error') ||
    fullText.includes('networkerror') ||
    fullText.includes('net::err') ||
    fullText.includes('offline') ||
    fullText.includes('typeerror: fetch failed') ||
    fullText.includes('err_connection_refused') ||
    fullText.includes('err_name_not_resolved') ||
    fullText.includes('aborterror') ||
    fullText.includes('client network socket disconnected')
  ) {
    return MESSAGES.ERROR.NETWORK;
  }

  // 2. Erreurs de contraintes Check (ex: horaires invalides, check constraint 23514)
  if (
    errorCode === '23514' ||
    fullText.includes('check constraint') ||
    fullText.includes('violates check constraint')
  ) {
    if (fullText.includes('heure') || fullText.includes('time') || fullText.includes('horaire')) {
      return MESSAGES.ERROR.TIME_ORDER_INVALID;
    }
    return MESSAGES.ERROR.VALIDATION;
  }

  // 3. Erreurs d'unicité (ex: email déjà pris, unique constraint 23505)
  if (
    errorCode === '23505' ||
    fullText.includes('duplicate key') ||
    fullText.includes('unique constraint') ||
    fullText.includes('already exists') ||
    fullText.includes('email_unique') ||
    fullText.includes('admins_email_key')
  ) {
    return MESSAGES.ERROR.DUPLICATE_EMAIL;
  }

  // 4. Erreurs de clés étrangères (ex: suppression d'entité liée, 23503)
  if (
    errorCode === '23503' ||
    fullText.includes('foreign key constraint') ||
    fullText.includes('violates foreign key')
  ) {
    return MESSAGES.ERROR.FOREIGN_KEY;
  }

  // 5. Erreurs de syntaxe ou type UUID (22P02, invalid input syntax for type uuid)
  if (
    errorCode === '22p02' ||
    fullText.includes('invalid input syntax') ||
    fullText.includes('type uuid')
  ) {
    return MESSAGES.ERROR.DATA_INVALID;
  }

  // 6. Erreurs de réponse PostgREST (PGRST116: aucune ligne trouvée ou plusieurs)
  if (
    errorCode === 'pgrst116' ||
    fullText.includes('pgrst116') ||
    fullText.includes('json object requested')
  ) {
    return MESSAGES.ERROR.DATA_INVALID;
  }

  // 7. Erreurs de permissions et RLS (42501, permission denied, not authorized)
  if (
    errorCode === '42501' ||
    fullText.includes('permission denied') ||
    fullText.includes('not authorized') ||
    fullText.includes('row-level security') ||
    fullText.includes('forbidden')
  ) {
    return MESSAGES.ERROR.PERMISSION;
  }

  // 8. Erreurs de session et d'authentification (JWT expired, session, token)
  if (
    fullText.includes('jwt') ||
    fullText.includes('token') ||
    fullText.includes('invalid refresh token') ||
    fullText.includes('session expired') ||
    fullText.includes('unauthorized') ||
    errorCode === 'pgrst301'
  ) {
    return MESSAGES.ERROR.AUTH;
  }

  // 9. Erreurs serveur HTTP 5xx
  if (
    errorCode.startsWith('50') ||
    fullText.includes('internal server error') ||
    fullText.includes('bad gateway') ||
    fullText.includes('service unavailable')
  ) {
    return MESSAGES.ERROR.SERVER;
  }

  // 10. Si le message original est déjà un message fonctionnel propre rédigé en français
  // et ne contient aucun mot-clé technique ou de base de données :
  if (rawMessage && !isTechnicalMessage(rawMessage)) {
    // Liste de patterns de messages métier autorisés
    const isCleanBusinessMessage = 
      rawMessage.startsWith('Veuillez ') ||
      rawMessage.startsWith('Le ') ||
      rawMessage.startsWith('La ') ||
      rawMessage.startsWith('Les ') ||
      rawMessage.startsWith('Un ') ||
      rawMessage.startsWith('Une ') ||
      rawMessage.startsWith('Ce ') ||
      rawMessage.startsWith('Cette ') ||
      rawMessage.startsWith('Identifiants ') ||
      rawMessage.startsWith('Mot de passe ') ||
      rawMessage.startsWith('Code PIN ') ||
      rawMessage.startsWith('Accès ') ||
      rawMessage.startsWith('Demande ') ||
      rawMessage.startsWith('Impossible ') ||
      rawMessage.startsWith('Données ') ||
      rawMessage.startsWith('Session ') ||
      rawMessage.startsWith('Action ');

    if (isCleanBusinessMessage) {
      return rawMessage;
    }
  }

  // Fallback sécurisé par défaut
  return fallbackMessage || MESSAGES.ERROR.UNKNOWN;
}

/**
 * Crée une instance d'Error nettoyée avec un message utilisateur sécurisé.
 */
export function createSafeError(error: any, fallbackMessage?: string): Error {
  const safeMsg = getUserFriendlyErrorMessage(error, fallbackMessage);
  return new Error(safeMsg);
}

/**
 * Helper d'enregistrement d'erreur console non polluante en production.
 */
export function logError(context: string, error: any) {
  if (import.meta.env.DEV) {
    console.error(`[Oversea ClockIn] ${context}:`, error);
  }
}
