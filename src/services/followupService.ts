// src/services/followupService.ts
import { supabase } from './supabase';
import { followupHistoryService } from './followupHistoryService';
import { todayLocal, buildLocalDateTime } from '../utils/dateUtils';

// ============================================================
// TYPES
// ============================================================

export interface Followup {
  id: string;
  person_name: string | null;
  user_name: string | null;
  organization_name: string;
  status: 'in_progress' | 'completed' | 'rejected' | 'not_qualified';
  priority?: 'low' | 'medium' | 'high';
  completed_yes_no: boolean;
  notes: string | null;
  comment?: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  creator_email?: string | null;
  delete_pending?: boolean;
  delete_requested_by?: string | null;
  delete_requested_at?: string | null;
}

export interface FollowupWithStats extends Followup {
  messages_count: number;
  assessments_count: number;
  assessments_done: number;
  assessments_upcoming: number;
  assessments_not_completed: number;
  interviews_count: number;
  interviews_done: number;
  interviews_upcoming: number;
  interviews_not_completed: number;
  emails_count: number;
}

export interface Message {
  id: string;
  followup_id: string;
  message: string | null;
  message_date: string | null;
  message_type: 'received' | 'sent';
  created_at: string;
  created_by: string | null;
}

export interface Assessment {
  id: string;
  followup_id: string;
  assessment_date: string | null;
  assessment_time?: string | null;
  assessment_deadline?: string | null;
  assessment_person?: string | null;
  assessment_link: string | null;
  assessment_comment: string | null;
  assessment_score: number | null;
  assessment_status: 'upcoming' | 'done' | 'not_completed';
  alert_enabled: boolean;
  created_at: string;
  created_by: string | null;
}

export interface Interview {
  id: string;
  followup_id: string;
  interview_date: string | null;
  interview_time: string | null;
  interview_person?: string | null;
  has_link?: boolean;
  has_phone?: boolean;
  interview_link: string | null;
  interview_phone?: string | null;
  phone_status?: 'dismissed' | 'didnt_call' | 'call_completed' | null;
  phone_comment?: string | null;
  interview_comment: string | null;
  interview_score: number | null;
  interview_status: 'upcoming' | 'done' | 'not_completed';
  alert_enabled: boolean;
  created_at: string;
  created_by: string | null;
}

export interface Email {
  id: string;
  followup_id: string;
  name: string | null;
  content: string | null;
  email_address: string | null;
  email_date: string | null;
  username: string | null;
  created_at: string;
  created_by: string | null;
}

export interface FollowupStats {
  total: number;
  inProgress: number;
  completed: number;
  rejected: number;
  upcomingToday: number;
  interviewsToday: number;
  assessmentsToday: number;
  notQualifiedCount: number;
  avgScore: number;
}

export interface AlertItem {
  id: string;
  type: 'assessment' | 'interview';
  followup_id: string;
  organization_name: string;
  person_name: string;
  scheduled_date: string;
  scheduled_time: string | null;
  link: string | null;
}

export interface FollowupTaskItem {
  id: string;
  type: 'assessment' | 'interview';
  followup_id: string;
  organization_name: string;
  person_name?: string;
  user_name?: string;
  date: string;
  time?: string | null;
  link?: string | null;
  isToday: boolean;
  fullObject?: Assessment | Interview;
}

// ============================================================
// SERVICE
// ============================================================

export const followupService = {

  // ==========================================================
  // FOLLOWUPS - CRUD
  // ==========================================================

  async getAllFollowupsWithStats(): Promise<FollowupWithStats[]> {
    const { data: followups, error } = await supabase
      .from('organization_followups')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Erreur getAllFollowupsWithStats:', error);
      throw error;
    }

    if (!followups) return [];

    const followupsWithStats = await Promise.all(
      followups.map(async (f) => {
        const [messagesRes, assessmentsRes, interviewsRes, emailsRes] = await Promise.all([
          supabase.from('organization_messages').select('id', { count: 'exact', head: true }).eq('followup_id', f.id),
          supabase.from('organization_assessments').select('id, assessment_status').eq('followup_id', f.id),
          supabase.from('organization_interviews').select('id, interview_status').eq('followup_id', f.id),
          supabase.from('organization_emails').select('id', { count: 'exact', head: true }).eq('followup_id', f.id),
        ]);

        const assessments = assessmentsRes.data || [];
        const interviews = interviewsRes.data || [];

        return {
          ...f,
          messages_count: messagesRes.count || 0,
          assessments_count: assessments.length,
          assessments_done: assessments.filter(a => a.assessment_status === 'done').length,
          assessments_upcoming: assessments.filter(a => a.assessment_status === 'upcoming').length,
          assessments_not_completed: assessments.filter(a => a.assessment_status === 'not_completed').length,
          interviews_count: interviews.length,
          interviews_done: interviews.filter(i => i.interview_status === 'done').length,
          interviews_upcoming: interviews.filter(i => i.interview_status === 'upcoming').length,
          interviews_not_completed: interviews.filter(i => i.interview_status === 'not_completed').length,
          emails_count: emailsRes.count || 0,
        };
      })
    );

    return followupsWithStats;
  },

  async getFollowupById(id: string): Promise<Followup | null> {
    const { data, error } = await supabase
      .from('organization_followups')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return data;
  },

  async createFollowup(data: Partial<Followup>, adminEmail?: string): Promise<Followup> {
    const authorEmail = (adminEmail || (data as any).creator_email || data.created_by || '').toLowerCase().trim() || null;
    const { data: created, error } = await supabase
      .from('organization_followups')
      .insert({
        organization_name: data.organization_name || 'Untitled',
        person_name: data.person_name || null,
        user_name: data.user_name || null,
        status: data.status || 'in_progress',
        priority: data.priority || 'medium',
        completed_yes_no: data.completed_yes_no || false,
        notes: data.notes || null,
        comment: data.comment || null,
        // ✅ FIX : created_by est UUID, on n'y met JAMAIS un email
        created_by: null,
        creator_email: authorEmail,
      })
      .select()
      .single();

    if (error) throw error;

    try {
      await followupHistoryService.logAction({
        action_type: 'followup_create',
        action_description: `Création du follow-up pour ${created.organization_name}`,
        followup_id: created.id,
        organization_name: created.organization_name,
        person_name: created.person_name,
        user_name: created.user_name,
        admin_email: authorEmail,
      });
    } catch (e) {
      console.warn('Erreur log historique createFollowup:', e);
    }

    return created;
  },

  async updateFollowup(id: string, data: Partial<Followup>, adminEmail?: string): Promise<Followup> {
    // ✅ FIX : exclure created_by du payload d'update
    const { created_by: _ignored, ...safeData } = data as any;

    const { data: updated, error } = await supabase
      .from('organization_followups')
      .update({ ...safeData, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    try {
      await followupHistoryService.logAction({
        action_type: 'followup_update',
        action_description: `Modification des informations de ${updated.organization_name}`,
        followup_id: updated.id,
        organization_name: updated.organization_name,
        person_name: updated.person_name,
        user_name: updated.user_name,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique updateFollowup:', e);
    }

    return updated;
  },

  async deleteFollowup(id: string, adminEmail?: string): Promise<void> {
    let existing: Followup | null = null;
    try {
      existing = await this.getFollowupById(id);
    } catch {}

    const { error } = await supabase
      .from('organization_followups')
      .delete()
      .eq('id', id);

    if (error) throw error;

    try {
      await followupHistoryService.logAction({
        action_type: 'followup_delete',
        action_description: `Suppression du follow-up ${existing?.organization_name || id}`,
        followup_id: id,
        organization_name: existing?.organization_name || null,
        person_name: existing?.person_name || null,
        user_name: existing?.user_name || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique deleteFollowup:', e);
    }
  },

  async requestDeleteFollowup(id: string, requestedBy: string): Promise<void> {
    const cleanEmail = (requestedBy || '').toLowerCase().trim();
    const { error } = await supabase
      .from('organization_followups')
      .update({
        delete_pending: true,
        delete_requested_by: cleanEmail,
        delete_requested_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw error;

    try {
      const followup = await this.getFollowupById(id);
      await followupHistoryService.logAction({
        action_type: 'followup_delete_request',
        action_description: `Demande de suppression du follow-up ${followup?.organization_name || id} par ${cleanEmail}`,
        followup_id: id,
        organization_name: followup?.organization_name || null,
        admin_email: cleanEmail,
      });
    } catch (e) { console.warn('Erreur log:', e); }
  },

  async rejectDeleteFollowup(id: string): Promise<void> {
    const { error } = await supabase
      .from('organization_followups')
      .update({
        delete_pending: false,
        delete_requested_by: null,
        delete_requested_at: null,
      })
      .eq('id', id);
    if (error) throw error;
  },

  // ==========================================================
  // MESSAGES
  // ==========================================================

  async getMessages(followupId: string): Promise<Message[]> {
    const { data, error } = await supabase
      .from('organization_messages')
      .select('*')
      .eq('followup_id', followupId)
      .order('message_date', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async createMessage(data: Partial<Message>): Promise<Message> {
    const { data: created, error } = await supabase
      .from('organization_messages')
      .insert({
        followup_id: data.followup_id,
        message: data.message || null,
        message_date: data.message_date || todayLocal(),
        message_type: data.message_type || 'received',
        created_by: null,  // ✅ FIX
      })
      .select()
      .single();

    if (error) throw error;

    try {
      const followup = data.followup_id ? await this.getFollowupById(data.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_message',
        action_description: `Nouveau message (${created.message_type}) ajouté pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: created.followup_id,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: null,
      });
    } catch (e) {
      console.warn('Erreur log historique createMessage:', e);
    }

    return created;
  },

  async deleteMessage(id: string): Promise<void> {
    const { error } = await supabase
      .from('organization_messages')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  // ==========================================================
  // ASSESSMENTS
  // ==========================================================

  async getAssessments(followupId: string): Promise<Assessment[]> {
    const { data, error } = await supabase
      .from('organization_assessments')
      .select('*')
      .eq('followup_id', followupId)
      .order('assessment_date', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async createAssessment(data: Partial<Assessment>, adminEmail?: string): Promise<Assessment> {
    const authorEmail = adminEmail || null;
    const insertPayload: any = {
      followup_id: data.followup_id,
      assessment_date: data.assessment_date || null,
      assessment_time: data.assessment_time || null,
      assessment_person: data.assessment_person || null,
      assessment_link: data.assessment_link || null,
      assessment_comment: data.assessment_comment || null,
      assessment_score: data.assessment_score || null,
      assessment_status: data.assessment_status || 'upcoming',
      alert_enabled: data.alert_enabled !== undefined ? data.alert_enabled : true,
      // ✅ FIX : created_by reste null (UUID)
      created_by: null,
    };
    if (data.assessment_deadline !== undefined) {
      insertPayload.assessment_deadline = data.assessment_deadline;
    }

    const { data: created, error } = await supabase
      .from('organization_assessments')
      .insert(insertPayload)
      .select()
      .single();

    if (error) throw error;

    try {
      const followup = data.followup_id ? await this.getFollowupById(data.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_assessment',
        action_description: `Planification d'un assessment pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: created.followup_id,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: authorEmail,
      });
    } catch (e) {
      console.warn('Erreur log historique createAssessment:', e);
    }

    return created;
  },

  async updateAssessment(id: string, data: Partial<Assessment>, adminEmail?: string): Promise<Assessment> {
    // ✅ FIX : exclure created_by du payload d'update
    const { created_by: _ignored, ...safeData } = data as any;

    const { data: updated, error } = await supabase
      .from('organization_assessments')
      .update(safeData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    try {
      const followup = updated.followup_id ? await this.getFollowupById(updated.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_assessment',
        action_description: `Mise à jour de l'assessment pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: updated.followup_id,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique updateAssessment:', e);
    }

    return updated;
  },

  async markAssessmentAsDone(id: string, comment: string, score: number | null, adminEmail?: string): Promise<void> {
    const { error } = await supabase
      .from('organization_assessments')
      .update({ assessment_status: 'done', assessment_comment: comment, assessment_score: score })
      .eq('id', id);

    if (error) throw error;

    try {
      const { data: existing } = await supabase.from('organization_assessments').select('*').eq('id', id).single();
      const followup = existing?.followup_id ? await this.getFollowupById(existing.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_mark_done',
        action_description: `Assessment marqué comme Done (${score !== null ? `${score}/10` : 'sans note'}) pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: existing?.followup_id || null,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique markAssessmentAsDone:', e);
    }
  },

  async deleteAssessment(id: string, adminEmail?: string): Promise<void> {
    let existing: any = null;
    try {
      const { data } = await supabase.from('organization_assessments').select('*').eq('id', id).single();
      existing = data;
    } catch {}

    const { error } = await supabase
      .from('organization_assessments')
      .delete()
      .eq('id', id);

    if (error) throw error;

    try {
      const followup = existing?.followup_id ? await this.getFollowupById(existing.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_delete',
        action_description: `Suppression d'un assessment pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: existing?.followup_id || null,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique deleteAssessment:', e);
    }
  },

  // ==========================================================
  // INTERVIEWS
  // ==========================================================

  async getInterviews(followupId: string): Promise<Interview[]> {
    const { data, error } = await supabase
      .from('organization_interviews')
      .select('*')
      .eq('followup_id', followupId)
      .order('interview_date', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async createInterview(data: Partial<Interview>, adminEmail?: string): Promise<Interview> {
    const authorEmail = adminEmail || null;
    const { data: created, error } = await supabase
      .from('organization_interviews')
      .insert({
        followup_id: data.followup_id,
        interview_date: data.interview_date || null,
        interview_time: data.interview_time || null,
        interview_person: data.interview_person || null,
        has_link: data.has_link !== undefined ? data.has_link : true,
        has_phone: data.has_phone !== undefined ? data.has_phone : false,
        interview_link: data.interview_link || null,
        interview_phone: data.interview_phone || null,
        phone_status: data.phone_status || null,
        phone_comment: data.phone_comment || null,
        interview_comment: data.interview_comment || null,
        interview_score: data.interview_score || null,
        interview_status: data.interview_status || 'upcoming',
        alert_enabled: data.alert_enabled !== undefined ? data.alert_enabled : true,
        // ✅ FIX : created_by reste null (UUID)
        created_by: null,
      })
      .select()
      .single();

    if (error) throw error;

    try {
      const followup = data.followup_id ? await this.getFollowupById(data.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_interview',
        action_description: `Planification d'une interview pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: created.followup_id,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: authorEmail,
      });
    } catch (e) {
      console.warn('Erreur log historique createInterview:', e);
    }

    return created;
  },

  async updateInterview(id: string, data: Partial<Interview>, adminEmail?: string): Promise<Interview> {
    // ✅ FIX : exclure created_by du payload d'update
    const { created_by: _ignored, ...safeData } = data as any;

    const { data: updated, error } = await supabase
      .from('organization_interviews')
      .update(safeData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    try {
      const followup = updated.followup_id ? await this.getFollowupById(updated.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_interview',
        action_description: `Mise à jour de l'interview pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: updated.followup_id,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique updateInterview:', e);
    }

    return updated;
  },

  async markInterviewAsDone(id: string, comment: string, score: number | null, adminEmail?: string): Promise<void> {
    const { error } = await supabase
      .from('organization_interviews')
      .update({ interview_status: 'done', interview_comment: comment, interview_score: score })
      .eq('id', id);

    if (error) throw error;

    try {
      const { data: existing } = await supabase.from('organization_interviews').select('*').eq('id', id).single();
      const followup = existing?.followup_id ? await this.getFollowupById(existing.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_mark_done',
        action_description: `Interview marquée comme Done (${score !== null ? `${score}/10` : 'sans note'}) pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: existing?.followup_id || null,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique markInterviewAsDone:', e);
    }
  },

  async markAsDone(
    type: 'assessment' | 'interview',
    id: string,
    comment: string,
    score: number | null,
    adminEmail?: string
  ): Promise<void> {
    if (type === 'assessment') {
      return this.markAssessmentAsDone(id, comment, score, adminEmail);
    } else {
      return this.markInterviewAsDone(id, comment, score, adminEmail);
    }
  },

  async deleteInterview(id: string, adminEmail?: string): Promise<void> {
    let existing: any = null;
    try {
      const { data } = await supabase.from('organization_interviews').select('*').eq('id', id).single();
      existing = data;
    } catch {}

    const { error } = await supabase
      .from('organization_interviews')
      .delete()
      .eq('id', id);

    if (error) throw error;

    try {
      const followup = existing?.followup_id ? await this.getFollowupById(existing.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_delete',
        action_description: `Suppression d'une interview pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: existing?.followup_id || null,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique deleteInterview:', e);
    }
  },

  // ==========================================================
  // EMAILS
  // ==========================================================

  async getEmails(followupId: string): Promise<Email[]> {
    const { data, error } = await supabase
      .from('organization_emails')
      .select('*')
      .eq('followup_id', followupId)
      .order('email_date', { ascending: false, nullsFirst: false });

    if (error) throw error;
    return data || [];
  },

  async createEmail(data: Partial<Email>, adminEmail?: string): Promise<Email> {
    const authorEmail = adminEmail || null;
    const { data: created, error } = await supabase
      .from('organization_emails')
      .insert({
        followup_id: data.followup_id,
        name: data.name || null,
        content: data.content || null,
        email_address: data.email_address || null,
        email_date: data.email_date || null,
        username: data.username || null,
        created_by: authorEmail,
      })
      .select()
      .single();

    if (error) throw error;

    try {
      const followup = data.followup_id ? await this.getFollowupById(data.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_email',
        action_description: `Nouvel email "${created.name || 'Sans titre'}" ajouté pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: created.followup_id,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: authorEmail,
      });
    } catch (e) {
      console.warn('Erreur log historique createEmail:', e);
    }

    return created;
  },

  async updateEmail(id: string, data: Partial<Email>, adminEmail?: string): Promise<Email> {
    const { created_by: _ignored, ...safeData } = data as any;

    const { data: updated, error } = await supabase
      .from('organization_emails')
      .update(safeData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    try {
      const followup = updated.followup_id ? await this.getFollowupById(updated.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_email',
        action_description: `Mise à jour de l'email "${updated.name || 'Sans titre'}" pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: updated.followup_id,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique updateEmail:', e);
    }

    return updated;
  },

  async deleteEmail(id: string, adminEmail?: string): Promise<void> {
    let existing: any = null;
    try {
      const { data } = await supabase.from('organization_emails').select('*').eq('id', id).single();
      existing = data;
    } catch {}

    const { error } = await supabase
      .from('organization_emails')
      .delete()
      .eq('id', id);

    if (error) throw error;

    try {
      const followup = existing?.followup_id ? await this.getFollowupById(existing.followup_id) : null;
      await followupHistoryService.logAction({
        action_type: 'followup_email',
        action_description: `Suppression d'un email pour ${followup?.organization_name || 'follow-up'}`,
        followup_id: existing?.followup_id || null,
        organization_name: followup?.organization_name || null,
        person_name: followup?.person_name || null,
        user_name: followup?.user_name || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log historique deleteEmail:', e);
    }
  },

  // ==========================================================
  // STATS
  // ==========================================================

  async getStats(): Promise<FollowupStats> {
    const { data: followups } = await supabase.from('organization_followups').select('status');

    const total = followups?.length || 0;
    const inProgress = followups?.filter(f => f.status === 'in_progress').length || 0;
    const completed = followups?.filter(f => f.status === 'completed').length || 0;
    const rejected = followups?.filter(f => f.status === 'rejected').length || 0;

    const today = todayLocal();

    const { count: assessmentsTodayCount } = await supabase
      .from('organization_assessments')
      .select('*', { count: 'exact', head: true })
      .or(`assessment_deadline.eq.${today},and(assessment_deadline.is.null,assessment_date.eq.${today})`)
      .eq('assessment_status', 'upcoming');

    const { count: interviewsTodayCount } = await supabase
      .from('organization_interviews')
      .select('*', { count: 'exact', head: true })
      .eq('interview_date', today)
      .eq('interview_status', 'upcoming');

    const assessmentsToday = assessmentsTodayCount || 0;
    const interviewsToday = interviewsTodayCount || 0;

    const notQualifiedCount = followups?.filter(f => f.status === 'not_qualified').length || 0;

    const { data: assessments } = await supabase
      .from('organization_assessments')
      .select('assessment_score')
      .not('assessment_score', 'is', null);

    const { data: interviews } = await supabase
      .from('organization_interviews')
      .select('interview_score')
      .not('interview_score', 'is', null);

    const allScores = [
      ...(assessments || []).map(a => a.assessment_score),
      ...(interviews || []).map(i => i.interview_score),
    ].filter(s => s !== null && s !== undefined);

    const avgScore = allScores.length > 0
      ? Math.round((allScores.reduce((a, b) => a + b, 0) / allScores.length) * 10) / 10
      : 0;

    return {
      total,
      inProgress,
      completed,
      rejected,
      upcomingToday: assessmentsToday + interviewsToday,
      interviewsToday,
      assessmentsToday,
      notQualifiedCount,
      avgScore,
    };
  },

  // ==========================================================
  // ALERTES DU JOUR
  // ==========================================================

  async getTodayAlerts(): Promise<AlertItem[]> {
    const today = todayLocal();
    const now = new Date();

    // ✅ ASSESSMENTS : alertes toute la journée (basé sur deadline ou date)
    const { data: assessments } = await supabase
      .from('organization_assessments')
      .select(`id, followup_id, assessment_date, assessment_deadline, assessment_link, organization_followups (organization_name, person_name)`)
      .eq('assessment_status', 'upcoming')
      .eq('alert_enabled', true)
      .or(`assessment_deadline.eq.${today},and(assessment_deadline.is.null,assessment_date.eq.${today})`);

    // ✅ INTERVIEWS : charger toutes celles du jour avec leur heure
    const { data: interviews } = await supabase
      .from('organization_interviews')
      .select(`id, followup_id, interview_date, interview_time, interview_link, organization_followups (organization_name, person_name)`)
      .eq('interview_date', today)
      .eq('interview_status', 'upcoming')
      .eq('alert_enabled', true);

    const items: AlertItem[] = [];

    // Ajouter tous les assessments (pas de filtre horaire)
    (assessments || []).forEach((a: any) => {
      items.push({
        id: a.id,
        type: 'assessment',
        followup_id: a.followup_id,
        organization_name: a.organization_followups?.organization_name || 'N/A',
        person_name: a.organization_followups?.person_name || 'N/A',
        scheduled_date: a.assessment_deadline || a.assessment_date,
        scheduled_time: null,
        link: a.assessment_link,
      });
    });

    // ✅ INTERVIEWS : filtrer par proximité (dans les 10 prochaines minutes)
    const TEN_MINUTES_MS = 10 * 60 * 1000;

    (interviews || []).forEach((i: any) => {
      if (!i.interview_time) return; // Besoin d'une heure précise
      // Construire la date+heure complète de l'interview en local
      const interviewDateTime = buildLocalDateTime(i.interview_date, i.interview_time);
      if (!interviewDateTime) return;
      const diffMs = interviewDateTime.getTime() - now.getTime();

      // Trigger si l'interview est dans les 10 prochaines minutes (pas encore commencée)
      if (diffMs >= 0 && diffMs <= TEN_MINUTES_MS) {
        items.push({
          id: i.id,
          type: 'interview',
          followup_id: i.followup_id,
          organization_name: i.organization_followups?.organization_name || 'N/A',
          person_name: i.organization_followups?.person_name || 'N/A',
          scheduled_date: i.interview_date,
          scheduled_time: i.interview_time,
          link: i.interview_link,
        });
      }
    });

    return items;
  },

  async getUpcomingTasks(): Promise<FollowupTaskItem[]> {
    const today = todayLocal();

    const { data: assessments } = await supabase
      .from('organization_assessments')
      .select(`*, organization_followups (organization_name, person_name, user_name)`)
      .eq('assessment_status', 'upcoming')
      .or(`assessment_deadline.gte.${today},and(assessment_deadline.is.null,assessment_date.gte.${today})`);

    const { data: interviews } = await supabase
      .from('organization_interviews')
      .select(`*, organization_followups (organization_name, person_name, user_name)`)
      .eq('interview_status', 'upcoming')
      .gte('interview_date', today);

    const tasks: FollowupTaskItem[] = [];

    (assessments || []).forEach((a: any) => {
      const d = a.assessment_deadline || a.assessment_date || '';
      const fullAssessment: Assessment = {
        id: a.id,
        followup_id: a.followup_id,
        assessment_date: a.assessment_date,
        assessment_deadline: a.assessment_deadline,
        assessment_link: a.assessment_link,
        assessment_comment: a.assessment_comment,
        assessment_score: a.assessment_score,
        assessment_status: a.assessment_status,
        alert_enabled: a.alert_enabled,
        created_at: a.created_at,
        created_by: a.created_by,
      };
      tasks.push({
        id: a.id,
        type: 'assessment',
        followup_id: a.followup_id,
        organization_name: a.organization_followups?.organization_name || 'Organization',
        person_name: a.organization_followups?.person_name || undefined,
        user_name: a.organization_followups?.user_name || undefined,
        date: d,
        time: null,
        link: a.assessment_link,
        isToday: d === today,
        fullObject: fullAssessment,
      });
    });

    (interviews || []).forEach((i: any) => {
      const d = i.interview_date || '';
      const fullInterview: Interview = {
        id: i.id,
        followup_id: i.followup_id,
        interview_date: i.interview_date,
        interview_time: i.interview_time,
        interview_link: i.interview_link,
        interview_comment: i.interview_comment,
        interview_score: i.interview_score,
        interview_status: i.interview_status,
        alert_enabled: i.alert_enabled,
        created_at: i.created_at,
        created_by: i.created_by,
      };
      tasks.push({
        id: i.id,
        type: 'interview',
        followup_id: i.followup_id,
        organization_name: i.organization_followups?.organization_name || 'Organization',
        person_name: i.organization_followups?.person_name || undefined,
        user_name: i.organization_followups?.user_name || undefined,
        date: d,
        time: i.interview_time || null,
        link: i.interview_link,
        isToday: d === today,
        fullObject: fullInterview,
      });
    });

    tasks.sort((a, b) => {
      if (a.isToday && !b.isToday) return -1;
      if (!a.isToday && b.isToday) return 1;
      return (a.date || '').localeCompare(b.date || '');
    });

    return tasks;
  },

  async getOverdueTasks(): Promise<FollowupTaskItem[]> {
    const today = todayLocal();

    const { data: assessments, error: errA } = await supabase
      .from('organization_assessments')
      .select(`*, organization_followups (organization_name, person_name, user_name)`)
      .eq('assessment_status', 'upcoming')
      .or(`assessment_deadline.lt.${today},and(assessment_deadline.is.null,assessment_date.lt.${today})`);

    const { data: interviews, error: errI } = await supabase
      .from('organization_interviews')
      .select(`*, organization_followups (organization_name, person_name, user_name)`)
      .eq('interview_status', 'upcoming')
      .lt('interview_date', today);

    if (errA) console.warn('Error fetching overdue assessments:', errA);
    if (errI) console.warn('Error fetching overdue interviews:', errI);

    const tasks: FollowupTaskItem[] = [];

    (assessments || []).forEach((a: any) => {
      const d = a.assessment_deadline || a.assessment_date || '';
      const fullAssessment: Assessment = {
        id: a.id,
        followup_id: a.followup_id,
        assessment_date: a.assessment_date,
        assessment_deadline: a.assessment_deadline,
        assessment_time: a.assessment_time,
        assessment_link: a.assessment_link,
        assessment_comment: a.assessment_comment,
        assessment_score: a.assessment_score,
        assessment_status: a.assessment_status,
        alert_enabled: a.alert_enabled,
        created_at: a.created_at,
        created_by: a.created_by,
      };
      tasks.push({
        id: a.id,
        type: 'assessment',
        followup_id: a.followup_id,
        organization_name: a.organization_followups?.organization_name || 'Organization',
        person_name: a.organization_followups?.person_name || undefined,
        user_name: a.organization_followups?.user_name || undefined,
        date: d,
        time: a.assessment_time || null,
        link: a.assessment_link,
        isToday: false,
        fullObject: fullAssessment,
      });
    });

    (interviews || []).forEach((i: any) => {
      const d = i.interview_date || '';
      const fullInterview: Interview = {
        id: i.id,
        followup_id: i.followup_id,
        interview_date: i.interview_date,
        interview_time: i.interview_time,
        interview_link: i.interview_link,
        interview_comment: i.interview_comment,
        interview_score: i.interview_score,
        interview_status: i.interview_status,
        alert_enabled: i.alert_enabled,
        created_at: i.created_at,
        created_by: i.created_by,
      };
      tasks.push({
        id: i.id,
        type: 'interview',
        followup_id: i.followup_id,
        organization_name: i.organization_followups?.organization_name || 'Organization',
        person_name: i.organization_followups?.person_name || undefined,
        user_name: i.organization_followups?.user_name || undefined,
        date: d,
        time: i.interview_time || null,
        link: i.interview_link,
        isToday: false,
        fullObject: fullInterview,
      });
    });

    // Sort by date ascending (oldest overdue first)
    return tasks.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  },

  // ==========================================================
  // DISMISS (filtre 15 min)
  // ==========================================================

  async getDismissedAlerts(userId: string): Promise<string[]> {
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    const { data } = await supabase
      .from('alert_dismissals')
      .select('item_id')
      .eq('user_id', userId)
      .gte('dismissed_at', fifteenMinutesAgo);

    return (data || []).map((d: any) => d.item_id);
  },

  async dismissAlert(userId: string, itemType: string, itemId: string): Promise<void> {
    const { error } = await supabase
      .from('alert_dismissals')
      .upsert({
        user_id: userId,
        item_type: itemType,
        item_id: itemId,
        dismissed_at: new Date().toISOString(),
      }, { onConflict: 'user_id,item_type,item_id' });

    if (error) console.warn('Erreur dismissAlert:', error);
  },
};