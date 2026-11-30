import { supabase } from '../lib/supabase';
import { projectHistoryService } from '../services/projectHistoryService';
import { projectService } from '../services/projectService';
import { MESSAGES } from './messages';
import { getUserFriendlyErrorMessage } from './errorHandler';

export interface ProjectLike {
  id?: string;
  companyName?: string;
  clientAccount?: string;
  agentName?: string;
  scheduleType?: 'Production' | 'Training' | string;
  productionSchedule?: string;
  trainingSchedule?: string;
  workSchedule?: string;
  dayOff?: string | string[];
  weeklyHours?: string;
  employmentType?: string;
  employmentStatus?: string;
  startDate?: any;
  endDate?: any;
  trainingDuration?: string;
  isReplacement?: string;
  replacementName?: string;
  remplacantName?: string;
  languages?: string[];
  shiftType?: string;
  comments?: string;
  equipmentProvided?: string;
  equipmentStatus?: string;
  equipmentCondition?: string;
  isActive?: boolean;
  [key: string]: any;
}

export interface HistoryMeta {
  projectId?: string;
  previousState?: any;
  newState?: any;
  isReverted?: boolean;
}

export const FIELD_LABELS_FR: Record<string, string> = {
  companyName: "Nom de l'entreprise",
  clientAccount: "Compte client",
  agentName: "Nom de l'agent",
  scheduleType: "Type d'horaire",
  productionSchedule: "Horaire de production",
  trainingSchedule: "Horaire de formation",
  workSchedule: "Horaire de travail",
  dayOff: "Jours de repos",
  weeklyHours: "Heures par semaine",
  employmentType: "Type d'emploi",
  employmentStatus: "Statut d'emploi",
  startDate: "Date de début",
  endDate: "Date de fin",
  trainingDuration: "Durée de formation",
  isReplacement: "Remplacement",
  replacementName: "Nom du remplaçant",
  languages: "Langues",
  shiftType: "Type de shift",
  comments: "Commentaires",
  equipmentProvided: "Équipement fourni",
  equipmentStatus: "Statut équipement",
  equipmentCondition: "État équipement",
  isActive: "Statut d'activité"
};

export const normalizeFieldValue = (key: string, val: any): string => {
  if (val === undefined || val === null || val === '') return 'Non spécifié';
  if (key === 'isActive') return val ? 'Actif' : 'Inactif';
  if (key === 'scheduleType') return val === 'Training' || val === 'formation' ? 'Formation (Training)' : 'Production';
  if (key === 'isReplacement') return val === 'Yes' || val === true || val === 'Oui' ? 'Oui' : 'Non';
  if (Array.isArray(val)) {
    if (val.length === 0) return 'Aucun';
    return val.join(', ');
  }
  if (typeof val === 'object' && val?.toDate) {
    return val.toDate().toISOString().split('T')[0];
  }
  return String(val).trim();
};


export interface DiffItem {
  fieldKey: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
}

export function getProjectDiffs(original: ProjectLike | null | undefined, updated: ProjectLike): DiffItem[] {
  if (!original) return [];
  const diffs: DiffItem[] = [];

  const fieldsToCheck = Object.keys(FIELD_LABELS_FR);
  for (const fieldKey of fieldsToCheck) {
    const oldVal = normalizeFieldValue(fieldKey, original[fieldKey]);
    const newVal = normalizeFieldValue(fieldKey, updated[fieldKey]);

    if (oldVal !== newVal) {
      diffs.push({
        fieldKey,
        fieldName: FIELD_LABELS_FR[fieldKey] || fieldKey,
        oldValue: oldVal,
        newValue: newVal
      });
    }
  }

  return diffs;
}

export function computeProjectDiff(original: ProjectLike | null | undefined, updated: ProjectLike): string {
  const projectIdent = updated.companyName || original?.companyName || 'Projet';
  const agentIdent = updated.agentName || original?.agentName || 'Agent';

  if (!original) {
    return `Modification du projet [${projectIdent} - ${agentIdent}]`;
  }

  const diffs = getProjectDiffs(original, updated);

  if (diffs.length === 0) {
    return `[${projectIdent} - ${agentIdent}] Mise à jour enregistrée (aucun champ modifié).`;
  }

  const header = `[${projectIdent} - ${agentIdent}] ${diffs.length} modification${diffs.length > 1 ? 's' : ''} :`;
  const lines = diffs.map(d => `• ${d.fieldName} : "${d.oldValue}" ➔ "${d.newValue}"`);

  return [header, ...lines].join('\n');
}

export function formatProjectCreationDetails(project: ProjectLike): string {
  const projectIdent = project.companyName || 'Sans nom';
  const agentIdent = project.agentName || 'Sans agent';
  
  const details: string[] = [
    `Création du projet [${projectIdent} - ${agentIdent}] :`,
    `• Compte client : ${normalizeFieldValue('clientAccount', project.clientAccount)}`,
    `• Horaire : ${normalizeFieldValue('workSchedule', project.workSchedule)} (${normalizeFieldValue('weeklyHours', project.weeklyHours)})`,
    `• Jours de repos : ${normalizeFieldValue('dayOff', project.dayOff)}`,
    `• Emploi : ${normalizeFieldValue('employmentType', project.employmentType)} (${normalizeFieldValue('employmentStatus', project.employmentStatus)})`,
    `• Shift : ${normalizeFieldValue('shiftType', project.shiftType)} | Formation : ${normalizeFieldValue('trainingDuration', project.trainingDuration)}`,
    `• Équipement : ${normalizeFieldValue('equipmentProvided', project.equipmentProvided)} (Statut : ${normalizeFieldValue('equipmentStatus', project.equipmentStatus)})`,
    `• Langues : ${normalizeFieldValue('languages', project.languages)}`
  ];

  return details.join('\n');
}

export function formatProjectDeletionDetails(project: ProjectLike): string {
  const projectIdent = project.companyName || 'Sans nom';
  const agentIdent = project.agentName || 'Sans agent';
  const account = normalizeFieldValue('clientAccount', project.clientAccount);
  const status = project.isActive ? 'Actif' : 'Inactif';

  return `Suppression du projet [${projectIdent} - ${agentIdent}] (Compte : ${account}, Statut : ${status}, Horaire : ${project.workSchedule || 'N/A'})`;
}

export async function logHistoryEntry(
  actionText: string, 
  detailsText: string, 
  user: any,
  meta?: HistoryMeta
) {
  try {
    const authorName = user?.nameUser || user?.name || user?.userName || (typeof user === 'string' ? user : 'Collaborateur');

    let actionType = 'update';
    if (actionText === 'AJOUTER NOUVEL LIGNE') actionType = 'create';
    else if (actionText === 'EFFACER NOUVEL LIGNE') actionType = 'delete';
    else if (actionText === 'Téléchargement PDF') actionType = 'export_pdf';

    const cleanPrev = meta?.previousState ? { ...meta.previousState } : null;
    if (cleanPrev) delete cleanPrev.id;

    const cleanNew = meta?.newState ? { ...meta.newState } : null;
    if (cleanNew) delete cleanNew.id;

    await projectHistoryService.log({
      project_id: meta?.projectId || null,
      action_type: actionType,
      action_description: detailsText,
      before_data: cleanPrev,
      after_data: cleanNew,
      performed_by: authorName,
      performed_at: new Date().toISOString(),
    });

    return 'logged_to_supabase';
  } catch (err) {
    console.error('Erreur enregistrement historique:', err);
    return null;
  }
}

/**
 * Reverts a previous project modification, restoring the project back to previousState.
 */
export async function revertHistoryModification(
  historyItem: any,
  user: any
): Promise<{ success: boolean; message: string }> {
  try {
    const projectId = historyItem?.project_id || historyItem?.projectId;
    const previousState = historyItem?.before_data || historyItem?.previousState;

    if (!projectId || !previousState) {
      return { 
        success: false, 
        message: "Impossible d'annuler : les données de sauvegarde de cette modification ne sont pas disponibles." 
      };
    }

    const authorName = user?.nameUser || user?.name || user?.userName || (typeof user === 'string' ? user : 'Collaborateur');

    // 1. Restore project data in Supabase
    await projectService.updateProject(projectId, previousState);

    // 2. Mark this history item as reverted in Supabase
    if (historyItem.id) {
      await supabase
        .from('project_history')
        .update({
          action_description: `${historyItem.action_description || historyItem.details || ''} [ANNULÉ par ${authorName} le ${new Date().toLocaleDateString('fr-FR')}]`,
        })
        .eq('id', historyItem.id);
    }

    // 3. Compute the reverse diff for the log
    const afterData = historyItem?.after_data || historyItem?.newState || {};
    const revertDiff = computeProjectDiff(afterData, previousState);
    const projectName = previousState.companyName || previousState.company_name || 'Projet';
    const agentName = previousState.agentName || previousState.agent_name || 'Agent';

    const rollbackDetails = `[${projectName} - ${agentName}] RETOUR EN ARRIÈRE (Restauration effectuée par ${authorName}) :\n` +
      `• Annulation de la modification du ${new Date(historyItem.performed_at || historyItem.date || Date.now()).toLocaleString('fr-FR')}\n` +
      revertDiff.split('\n').filter(l => l.startsWith('•')).join('\n');

    // 4. Log the revert action in history
    await logHistoryEntry('RETOUR EN ARRIÈRE', rollbackDetails, user, {
      projectId: projectId,
      isReverted: false
    });

    return { 
      success: true, 
      message: `Le projet "${projectName}" a été restauré avec succès à son état antérieur !` 
    };
  } catch (err: any) {
    console.error('Erreur lors du retour en arrière:', err);
    return { 
      success: false, 
      message: getUserFriendlyErrorMessage(err, MESSAGES.ERROR.ROLLBACK_ERROR) 
    };
  }
}
