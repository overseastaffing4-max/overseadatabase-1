// src/utils/messages.ts

/**
 * Dictionnaire centralisé des messages de l'application Oversea ClockIn.
 * Utilisé pour afficher des messages clairs, professionnels et sécurisés (sans jargon technique).
 */
export const MESSAGES = {
  ERROR: {
    // 1. Erreurs génériques & système
    UNKNOWN: 'Une erreur est survenue. Veuillez réessayer.',
    NETWORK: 'Une erreur de connexion est survenue. Veuillez vérifier votre internet et réessayer.',
    NETWORK_LOST: 'Connexion perdue. Vérifiez votre réseau.',
    SERVER: 'Une erreur serveur est survenue. Veuillez réessayer dans quelques instants.',
    VALIDATION: 'Veuillez vérifier les informations saisies.',
    DATA_INVALID: 'Données invalides. Veuillez recharger la page.',
    SAVE: 'La sauvegarde a échoué. Veuillez réessayer.',
    LOADING: 'Le chargement a échoué. Veuillez recharger la page.',
    FETCH: 'Impossible de récupérer les données. Veuillez réessayer.',

    // 2. Authentification & Autorisations
    AUTH: 'Session expirée. Veuillez vous reconnecter.',
    PERMISSION: "Vous n'avez pas les droits nécessaires.",
    INVALID_CREDENTIALS: 'Identifiants admin incorrects.',
    LOGIN_REQUIRED_FIELDS: 'Veuillez renseigner votre email et mot de passe.',
    ACCOUNT_INACTIVE: 'Ce compte est actuellement inactif.',
    ACCESS_DENIED: 'Accès refusé. Veuillez contacter un administrateur.',

    // 3. Base de données & Contraintes
    DUPLICATE_EMAIL: 'Cette adresse email est déjà utilisée.',
    FOREIGN_KEY: "Cette action est impossible car d'autres données y sont liées.",
    TIME_ORDER_INVALID: "Données invalides. Veuillez vérifier les horaires.",

    // 4. Gestion des Agents
    CREATE_AGENT: "La création de l'agent a échoué. Veuillez réessayer.",
    UPDATE_AGENT: 'La mise à jour a échoué. Veuillez réessayer.',
    DELETE_AGENT: 'La suppression de l\'agent a échoué. Veuillez réessayer.',
    LOAD_AGENTS: 'Impossible de charger la liste des agents.',
    AGENT_NAME_REQUIRED: "Veuillez renseigner le nom, le prénom et l'email de l'agent.",
    AT_LEAST_ONE_DAY: 'Veuillez sélectionner au moins un jour ouvré.',

    // 5. Gestion des Administrateurs
    CREATE_ADMIN: 'La création du compte administrateur a échoué. Veuillez réessayer.',
    UPDATE_ADMIN: 'La mise à jour du compte administrateur a échoué. Veuillez réessayer.',
    DELETE_ADMIN: "La suppression de l'administrateur a échoué. Veuillez réessayer.",
    DELETE_SELF_ADMIN: 'Vous ne pouvez pas supprimer votre propre compte administrateur.',
    LOAD_ADMINS: 'Impossible de charger la liste des administrateurs.',
    PASSWORD_TOO_SHORT: 'Le mot de passe doit contenir au moins 8 caractères.',
    PASSWORD_MISMATCH: 'Les deux mots de passe saisis ne correspondent pas.',
    INVALID_EMAIL: 'Veuillez saisir une adresse email valide.',
    UPDATE_PASSWORD: 'Erreur lors de la mise à jour du mot de passe.',

    // 6. Gestion des Corrections
    LOAD_CORRECTIONS: 'Impossible de récupérer les demandes de correction.',
    CORRECTION_NOT_FOUND: 'Demande de correction introuvable.',
    CORRECTION_APPROVE_ERROR: "L'approbation de la correction a échoué. Veuillez réessayer.",
    CORRECTION_REJECT_ERROR: 'Le refus de la correction a échoué. Veuillez réessayer.',
    REJECTION_REASON_REQUIRED: 'Veuillez spécifier le motif du refus (obligatoire).',

    // 7. Paramètres & PIN
    PIN_INCORRECT: 'Code PIN incorrect.',
    OLD_PIN_INCORRECT: "L'ancien code PIN est incorrect.",
    PIN_MISMATCH: 'Les deux codes PIN saisis ne correspondent pas.',
    PIN_LENGTH: 'Le code PIN doit comporter exactement 6 chiffres numériques.',
    PIN_ALREADY_EXISTS: 'Ce code PIN est déjà attribué.',
    PIN_UPDATE_ERROR: 'Erreur lors de la mise à jour du code PIN.',
    PIN_VERIFY_ERROR: 'Erreur lors de la vérification du code PIN.',
    ADMIN_NAME_REQUIRED: 'Veuillez renseigner un nom pour cet administrateur.',
    MAX_ATTEMPTS_REACHED: 'Nombre maximum de tentatives atteint. Veuillez patienter.',
    AUTH_FAILED: 'Identifiants ou code PIN incorrects.',
    SESSION_EXPIRED: 'Session expirée. Veuillez vous reconnecter.',
    DELETE: 'La suppression a échoué. Veuillez réessayer.',
    UPDATE: 'La mise à jour a échoué. Veuillez réessayer.',
    ROLLBACK_ERROR: 'Une erreur est survenue lors de la tentative de retour en arrière.',
    CLEAR_HISTORY_ERROR: "Erreur lors de la suppression de l'historique.",
  },

  SUCCESS: {
    AGENT_CREATED: "L'agent a été créé avec succès.",
    AGENT_UPDATED: "L'agent a été mis à jour avec succès.",
    AGENT_DELETED: "L'agent a été supprimé avec succès.",
    ADMIN_CREATED: 'Compte administrateur créé avec succès.',
    ADMIN_UPDATED: 'Compte administrateur mis à jour avec succès.',
    ADMIN_DELETED: 'Administrateur supprimé avec succès.',
    PASSWORD_UPDATED: 'Mot de passe mis à jour avec succès.',
    PIN_UPDATED: 'Code PIN mis à jour avec succès.',
    CORRECTION_APPROVED: 'Demande de correction approuvée avec succès.',
    CORRECTION_REJECTED: 'Demande de correction refusée.',
    SAVED: 'Enregistrement effectué avec succès.',
    DELETED: 'Suppression effectuée avec succès.',
    HISTORY_CLEARED: "L'historique a été effacé avec succès.",
    ROLLBACK_SUCCESS: 'Restauration effectuée avec succès.',
  },

  VALIDATION: {
    EMAIL_INVALID: 'Veuillez saisir une adresse email valide.',
    PASSWORD_MIN_LENGTH: 'Le mot de passe doit contenir au moins 8 caractères.',
    PASSWORD_MATCH: 'Les mots de passe correspondent.',
    REQUIRED_FIELD: 'Ce champ est obligatoire.',
    SELECT_AT_LEAST_ONE_DAY: 'L\'agent doit avoir au moins un jour travaillé sélectionné.',
    PIN_SIX_DIGITS: 'Le code PIN doit comporter exactement 6 chiffres numériques.',
    PIN_MISMATCH: 'Les deux codes PIN saisis ne correspondent pas.',
  },

  INFO: {
    LOADING: 'Chargement en cours...',
    SAVING: 'Enregistrement...',
    NO_DATA: 'Aucune donnée disponible.',
    NO_PENDING_CORRECTIONS: 'Aucune demande de correction en attente.',
    NO_AGENTS_FOUND: 'Aucun agent trouvé.',
  }
} as const;

export type MessageKey = keyof typeof MESSAGES.ERROR;
