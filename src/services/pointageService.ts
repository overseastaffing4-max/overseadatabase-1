// src/services/pointageService.ts
import { supabase } from '../lib/supabase';
import { CorrectionRequest } from '../types/admin';
import { MESSAGES } from '../utils/messages';
import { createSafeError, logError } from '../utils/errorHandler';

export interface Pointage {
  id: string | number;
  agent_id: string;
  date: string;
  clock_in_time: string | null;
  clock_out_time: string | null;
}

export interface Correction {
  id: string | number;
  agent_id: string;
  date: string;
  type: 'IN' | 'OUT';
  heure_souhaitee: string | null;
  heure_originale?: string | null;
  statut: string;
  motif?: string;
  raison?: string;
  commentaire_admin?: string;
  created_at?: string;
}

export const pointageService = {
  /**
   * Récupère les pointages dans une plage de dates
   */
  async getPointagesByDateRange(startDate: string, endDate: string): Promise<Pointage[]> {
    try {
      const { data, error } = await supabase
        .from('pointages')
        .select('id, agent_id, date, clock_in_time, clock_out_time')
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: true });

      if (error) {
        console.error('Erreur getPointagesByDateRange:', error);
        throw error;
      }

      if (!data || data.length === 0) {
        return [];
      }

      return data.map((row: any) => ({
        id: row.id,
        agent_id: row.agent_id,
        date: row.date,
        clock_in_time: row.clock_in_time ? extractTime(row.clock_in_time) : null,
        clock_out_time: row.clock_out_time ? extractTime(row.clock_out_time) : null,
      }));
    } catch (err) {
      console.error('Erreur getPointagesByDateRange:', err);
      return [];
    }
  },

  /**
   * Récupère les corrections approuvées pour affichage dans la feuille d'émargement
   */
  async getApprovedCorrectionsByDateRange(startDate: string, endDate: string): Promise<Correction[]> {
    try {
      const { data, error } = await supabase
        .from('corrections')
        .select('*')
        .eq('statut', 'APPROUVEE')
        .gte('date', startDate)
        .lte('date', endDate);

      if (error) {
        console.warn('Erreur corrections (non bloquante):', error);
        return [];
      }

      if (!data || data.length === 0) return [];

      const agentIds = Array.from(new Set(data.map(c => c.agent_id).filter(Boolean)));
      const dates = Array.from(new Set(data.map(c => c.date).filter(Boolean)));

      let pointagesMap: Record<string, any> = {};
      if (agentIds.length > 0 && dates.length > 0) {
        const { data: pointagesData } = await supabase
          .from('pointages')
          .select('agent_id, date, clock_in_time, clock_out_time')
          .in('agent_id', agentIds)
          .in('date', dates);

        if (pointagesData) {
          pointagesData.forEach((p: any) => {
            pointagesMap[`${p.agent_id}_${p.date}`] = p;
          });
        }
      }

      return data.map((row: any) => {
        const isOut = (row.type?.toUpperCase() === 'OUT' || row.type?.toUpperCase() === 'DEPART');
        const pointage = pointagesMap[`${row.agent_id}_${row.date}`];

        let heureOriginale: string | null = null;
        if (row.heure_originale) {
          heureOriginale = extractTime(row.heure_originale);
        } else {
          const commentMatch = (row.commentaire_manager || row.commentaire_admin || '')
            .match(/\[Heure originale:\s*([^\]]+)\]/);

          if (commentMatch && commentMatch[1]) {
            heureOriginale = commentMatch[1].trim() === '—' ? null : commentMatch[1].trim();
          } else if (pointage) {
            const rawTime = isOut ? pointage.clock_out_time : pointage.clock_in_time;
            heureOriginale = rawTime ? extractTime(rawTime) : null;
          }
        }

        return {
          id: row.id,
          agent_id: row.agent_id,
          date: row.date,
          type: isOut ? 'OUT' : 'IN',
          heure_souhaitee: row.heure_souhaitee ? extractTime(row.heure_souhaitee) : null,
          heure_originale: heureOriginale,
          statut: row.statut || 'APPROUVEE',
          motif: row.motif || row.raison || '',
          commentaire_admin: row.commentaire_manager || row.commentaire_admin,
          created_at: row.created_at,
        };
      });
    } catch (err) {
      console.warn('Erreur corrections:', err);
      return [];
    }
  },

  /**
   * Récupère toutes les demandes de correction en attente avec les détails des agents
   */
  async getPendingCorrections(): Promise<CorrectionRequest[]> {
    try {
      // 1. Récupérer les corrections EN_ATTENTE
      const { data: correctionsData, error: corrError } = await supabase
        .from('corrections')
        .select('*')
        .in('statut', ['EN_ATTENTE', 'en_attente', 'En attente', 'PENDING', 'pending'])
        .order('date', { ascending: false });

      if (corrError) {
        console.warn('Erreur getPendingCorrections query:', corrError);
        return [];
      }

      if (!correctionsData || correctionsData.length === 0) {
        return [];
      }

      // 2. Récupérer les agents correspondants pour afficher leur nom/prénom/email
      const agentIds = Array.from(new Set(correctionsData.map(c => c.agent_id).filter(Boolean)));
      const dates = Array.from(new Set(correctionsData.map(c => c.date).filter(Boolean)));
      let agentsMap: Record<string, any> = {};

      if (agentIds.length > 0) {
        const { data: agentsData } = await supabase
          .from('agents')
          .select('id, nom, prenom, email, role')
          .in('id', agentIds);

        if (agentsData) {
          agentsMap = agentsData.reduce((acc, ag) => {
            acc[ag.id] = ag;
            return acc;
          }, {} as Record<string, any>);
        }
      }

      // 3. Joindre la table pointages sur agent_id et date
      let pointagesMap: Record<string, any> = {};
      if (agentIds.length > 0 && dates.length > 0) {
        const { data: pointagesData } = await supabase
          .from('pointages')
          .select('agent_id, date, clock_in_time, clock_out_time')
          .in('agent_id', agentIds)
          .in('date', dates);

        if (pointagesData) {
          pointagesData.forEach((p: any) => {
            pointagesMap[`${p.agent_id}_${p.date}`] = p;
          });
        }
      }

      return correctionsData.map((row: any) => {
        const agent = agentsMap[row.agent_id] || {};
        const isOut = (row.type?.toUpperCase() === 'OUT' || row.type?.toUpperCase() === 'DEPART');
        const pointage = pointagesMap[`${row.agent_id}_${row.date}`];

        let heureOriginale: string | null = null;
        if (row.heure_originale) {
          heureOriginale = extractTime(row.heure_originale);
        } else {
          const commentMatch = (row.commentaire_manager || row.commentaire_admin || '')
            .match(/\[Heure originale:\s*([^\]]+)\]/);

          if (commentMatch && commentMatch[1]) {
            heureOriginale = commentMatch[1].trim() === '—' ? null : commentMatch[1].trim();
          } else if (pointage) {
            const rawTime = isOut ? pointage.clock_out_time : pointage.clock_in_time;
            heureOriginale = rawTime ? extractTime(rawTime) : null;
          }
        }

        return {
          id: row.id,
          agent_id: row.agent_id,
          agent_nom: agent.nom || 'Agent',
          agent_prenom: agent.prenom || '',
          agent_email: agent.email || '',
          agent_role: agent.role || 'agent',
          date: row.date,
          type: isOut ? 'OUT' : 'IN',
          heure_souhaitee: row.heure_souhaitee ? extractTime(row.heure_souhaitee) : null,
          heure_originale: heureOriginale,
          motif: row.motif || row.raison || 'Non spécifié',
          statut: 'EN_ATTENTE',
          commentaire_admin: row.commentaire_manager || row.commentaire_admin,
          created_at: row.created_at,
        };
      });
    } catch (err) {
      console.error('Erreur getPendingCorrections:', err);
      return [];
    }
  },

  /**
   * Récupère TOUTES les corrections (En attente, Approuvées, Rejetées)
   * avec jointure sur pointages (agent_id et date) pour l'heure originale
   */
  async getAllCorrections(): Promise<CorrectionRequest[]> {
    try {
      const { data: correctionsData, error: corrError } = await supabase
        .from('corrections')
        .select('*')
        .order('created_at', { ascending: false });

      if (corrError) {
        console.warn('Erreur getAllCorrections:', corrError);
        return [];
      }

      if (!correctionsData || correctionsData.length === 0) {
        return [];
      }

      const agentIds = Array.from(new Set(correctionsData.map(c => c.agent_id).filter(Boolean)));
      const dates = Array.from(new Set(correctionsData.map(c => c.date).filter(Boolean)));
      let agentsMap: Record<string, any> = {};

      if (agentIds.length > 0) {
        const { data: agentsData } = await supabase
          .from('agents')
          .select('id, nom, prenom, email, role')
          .in('id', agentIds);

        if (agentsData) {
          agentsMap = agentsData.reduce((acc, ag) => {
            acc[ag.id] = ag;
            return acc;
          }, {} as Record<string, any>);
        }
      }

      // Joindre la table pointages sur agent_id et date pour récupérer l'heure originale
      let pointagesMap: Record<string, any> = {};
      if (agentIds.length > 0 && dates.length > 0) {
        const { data: pointagesData, error: ptError } = await supabase
          .from('pointages')
          .select('agent_id, date, clock_in_time, clock_out_time')
          .in('agent_id', agentIds)
          .in('date', dates);

        if (pointagesData && !ptError) {
          pointagesData.forEach((p: any) => {
            pointagesMap[`${p.agent_id}_${p.date}`] = p;
          });
        }
      }

      return correctionsData.map((row: any) => {
        const agent = agentsMap[row.agent_id] || {};
        let normalizedStatut: 'EN_ATTENTE' | 'APPROUVEE' | 'REJETEE' = 'EN_ATTENTE';
        const rawStat = (row.statut || '').toUpperCase();
        if (rawStat.includes('APPROUV') || rawStat.includes('ACCEPT')) {
          normalizedStatut = 'APPROUVEE';
        } else if (rawStat.includes('REFUS') || rawStat.includes('REJET')) {
          normalizedStatut = 'REJETEE';
        }

        const isOut = (row.type?.toUpperCase() === 'OUT' || row.type?.toUpperCase() === 'DEPART');
        const pointage = pointagesMap[`${row.agent_id}_${row.date}`];

        let heureOriginale: string | null = null;
        if (row.heure_originale) {
          heureOriginale = extractTime(row.heure_originale);
        } else {
          const commentMatch = (row.commentaire_manager || row.commentaire_admin || '')
            .match(/\[Heure originale:\s*([^\]]+)\]/);

          if (commentMatch && commentMatch[1]) {
            heureOriginale = commentMatch[1].trim() === '—' ? null : commentMatch[1].trim();
          } else if (pointage) {
            const rawTime = isOut ? pointage.clock_out_time : pointage.clock_in_time;
            heureOriginale = rawTime ? extractTime(rawTime) : null;
          }
        }

        return {
          id: row.id,
          agent_id: row.agent_id,
          agent_nom: agent.nom || 'Agent',
          agent_prenom: agent.prenom || '',
          agent_email: agent.email || '',
          agent_role: (agent.role?.toLowerCase() === 'manager' ? 'staff' : (agent.role || 'agent')),
          date: row.date,
          type: isOut ? 'OUT' : 'IN',
          heure_souhaitee: row.heure_souhaitee ? extractTime(row.heure_souhaitee) : null,
          heure_originale: heureOriginale,
          motif: row.motif || row.raison || 'Non spécifié',
          statut: normalizedStatut,
          commentaire_admin: row.commentaire_manager || row.commentaire_admin,
          created_at: row.created_at,
        };
      });
    } catch (err) {
      console.error('Erreur getAllCorrections:', err);
      return [];
    }
  },

  /**
   * Crée une demande de correction en enregistrant l'heure originale actuelle du pointage
   */
  async createCorrection(params: {
    agent_id: string;
    date: string;
    type: 'IN' | 'OUT';
    heure_souhaitee: string;
    raison: string;
  }): Promise<any> {
    const { agent_id, date, type, heure_souhaitee, raison } = params;

    // 1. Récupérer le pointage du jour pour obtenir l'heure originale
    const { data: pointage } = await supabase
      .from('pointages')
      .select('clock_in_time, clock_out_time')
      .eq('agent_id', agent_id)
      .eq('date', date)
      .maybeSingle();

    // 2. Déterminer l'heure originale selon le type (IN ou OUT)
    const rawTime = type === 'IN' ? pointage?.clock_in_time : pointage?.clock_out_time;
    const heureOriginale = rawTime ? extractTime(rawTime) : null;

    // 3. Insérer la correction avec heure_originale (format TIME HH:MM)
    const formattedHeureSouhaitee = extractTime(heure_souhaitee) || heure_souhaitee;
    const { data, error } = await supabase
      .from('corrections')
      .insert({
        agent_id,
        date,
        type,
        heure_souhaitee: formattedHeureSouhaitee,
        raison: raison.trim(),
        motif: raison.trim(),
        statut: 'EN_ATTENTE',
        heure_originale: heureOriginale,
      })
      .select()
      .single();

    if (error) {
      logError('createCorrection', error);
      throw createSafeError(error, MESSAGES.ERROR.SAVE);
    }

    return data;
  },

  /**
   * Approuve une demande de correction et met à jour le pointage associé
   */
  async approveCorrection(correctionId: string | number, adminComment?: string): Promise<boolean> {
    try {
      // 1. Récupérer les détails de la correction
      const { data: corr, error: getErr } = await supabase
        .from('corrections')
        .select('*')
        .eq('id', correctionId)
        .single();

      if (getErr || !corr) {
        throw new Error(MESSAGES.ERROR.CORRECTION_NOT_FOUND);
      }

      const isTypeIn = (corr.type?.toUpperCase() === 'IN' || corr.type?.toUpperCase() === 'ENTREE' || corr.type?.toUpperCase() === 'DEBUT');

      // 2. Vérifier si un pointage existe déjà pour cet agent à cette date et capturer l'heure originale
      const { data: existingPointages } = await supabase
        .from('pointages')
        .select('*')
        .eq('agent_id', corr.agent_id)
        .eq('date', corr.date)
        .limit(1);

      const existingPt = existingPointages && existingPointages.length > 0 ? existingPointages[0] : null;
      const origRawTime = existingPt ? (isTypeIn ? existingPt.clock_in_time : existingPt.clock_out_time) : null;
      const origTimeFormatted = origRawTime ? (extractTime(origRawTime) || '—') : '—';

      const baseComment = adminComment || 'Correction approuvée par l\'administrateur';
      const commentWithOriginal = `[Heure originale: ${origTimeFormatted}] ${baseComment}`;

      // 3. Mettre à jour le statut dans la table 'corrections'
      // NOTE: heure_originale reste intacte dans 'corrections'
      const updateCorrPayload: any = {
        statut: 'APPROUVEE',
        commentaire_manager: commentWithOriginal,
        traite_le: new Date().toISOString()
      };
      if (!corr.heure_originale && origTimeFormatted && origTimeFormatted !== '—') {
        updateCorrPayload.heure_originale = origTimeFormatted;
      }

      const { error: updateCorrErr } = await supabase
        .from('corrections')
        .update(updateCorrPayload)
        .eq('id', correctionId);

      if (updateCorrErr) {
        logError('update correction statut', updateCorrErr);
        throw createSafeError(updateCorrErr, MESSAGES.ERROR.CORRECTION_APPROVE_ERROR);
      }

      // 4. Mettre à jour (ou insérer) le pointage dans la table 'pointages'
      let timeVal = null;
      if (corr.heure_souhaitee) {
        let baseTime = corr.heure_souhaitee.length === 5 ? `${corr.heure_souhaitee}:00` : corr.heure_souhaitee;
        if (baseTime.includes('T')) {
          timeVal = baseTime;
        } else {
          timeVal = new Date(`${corr.date}T${baseTime}`).toISOString();
        }
      }

      if (existingPointages && existingPointages.length > 0) {
        const pId = existingPointages[0].id;
        const updatePayload: any = {};
        if (isTypeIn) {
          updatePayload.clock_in_time = timeVal;
        } else {
          updatePayload.clock_out_time = timeVal;
        }

        const { error: pUpdateErr } = await supabase
          .from('pointages')
          .update(updatePayload)
          .eq('id', pId);

        if (pUpdateErr) {
          logError('update pointages', pUpdateErr);
          throw createSafeError(pUpdateErr, MESSAGES.ERROR.SAVE);
        }
      } else {
        // Insérer une nouvelle ligne de pointage
        const insertPayload: any = {
          agent_id: corr.agent_id,
          date: corr.date,
          clock_in_time: isTypeIn ? timeVal : null,
          clock_out_time: !isTypeIn ? timeVal : null,
        };

        const { error: pInsertErr } = await supabase
          .from('pointages')
          .insert([insertPayload]);

        if (pInsertErr) {
          logError('insert pointages', pInsertErr);
          throw createSafeError(pInsertErr, MESSAGES.ERROR.SAVE);
        }
      }

      return true;
    } catch (err) {
      logError('approveCorrection', err);
      throw createSafeError(err, MESSAGES.ERROR.CORRECTION_APPROVE_ERROR);
    }
  },

  /**
   * Rejette une demande de correction avec un motif obligatoire
   */
  async rejectCorrection(correctionId: string | number, reason: string): Promise<boolean> {
    if (!reason || !reason.trim()) {
      throw new Error(MESSAGES.ERROR.REJECTION_REASON_REQUIRED);
    }

    try {
      const { error } = await supabase
        .from('corrections')
        .update({
          statut: 'REJETEE',
          commentaire_manager: reason.trim(),
          traite_le: new Date().toISOString()
        })
        .eq('id', correctionId);

      if (error) {
        logError('rejectCorrection update', error);
        throw createSafeError(error, MESSAGES.ERROR.CORRECTION_REJECT_ERROR);
      }

      return true;
    } catch (err) {
      logError('rejectCorrection', err);
      throw createSafeError(err, MESSAGES.ERROR.CORRECTION_REJECT_ERROR);
    }
  }
};

/**
 * Extrait l'heure au format HH:MM en HEURE LOCALE depuis un timestamp (ISO/SQL), ou une heure brute (HH:MM:SS)
 */
export function extractTime(value: string | null | undefined): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // 1. Timestamp complet avec date (ISO avec 'T' ou format SQL avec tiret et deux-points)
  if (trimmed.includes('T') || (trimmed.includes('-') && trimmed.includes(':'))) {
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const h = String(d.getHours()).padStart(2, '0');
      const m = String(d.getMinutes()).padStart(2, '0');
      return `${h}:${m}`;
    }
  }

  // 2. Heure brute au format HH:MM:SS ou HH:MM
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?/);
  if (match) {
    const h = match[1].padStart(2, '0');
    const m = match[2];
    return `${h}:${m}`;
  }

  return trimmed.substring(0, 5);
}
