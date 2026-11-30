// src/services/auditService.ts
import { supabase } from './supabase';
import { AuditLog, AuditLogAction, AuditFilters, ActionLabelOption } from '../types/audit';

const LOCAL_AUDIT_KEY = 'oversea_audit_logs_backup';
let cachedIp: string | null = null;

/**
 * Récupère l'adresse IP publique de façon asynchrone non-bloquante avec mise en cache
 */
async function getClientIp(): Promise<string> {
  if (cachedIp) return cachedIp;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const res = await fetch('https://api.ipify.org?format=json', { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      if (data && data.ip) {
        cachedIp = data.ip;
        return data.ip;
      }
    }
  } catch {
    // Fallback silencieux
  }
  return '127.0.0.1';
}

function getBrowserUserAgent(): string {
  try {
    return navigator?.userAgent || 'Browser/Client';
  } catch {
    return 'unknown';
  }
}

/**
 * Sauvegarde locale de secours pour assurer la visibilité immédiate en cas de table Supabase absente
 */
function saveLocalLog(logEntry: AuditLog) {
  try {
    const raw = localStorage.getItem(LOCAL_AUDIT_KEY);
    const list: AuditLog[] = raw ? JSON.parse(raw) : [];
    list.unshift(logEntry);
    // Conserver max 200 logs locaux
    if (list.length > 200) list.length = 200;
    localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn('Backup audit log local warning:', e);
  }
}

function getLocalLogs(): AuditLog[] {
  try {
    const raw = localStorage.getItem(LOCAL_AUDIT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export const auditService = {
  /**
   * Enregistre une action d'audit dans Supabase (avec fallback local)
   */
  async log(
    adminEmail: string,
    action: AuditLogAction | string,
    details: Record<string, any> = {},
    ip?: string,
    userAgent?: string
  ): Promise<void> {
    const cleanEmail = (adminEmail || 'admin@overseastaffingsolutions.com').trim().toLowerCase();
    const resolvedIp = ip || (await getClientIp());
    const resolvedUa = userAgent || getBrowserUserAgent();
    const timestamp = new Date().toISOString();

    const newLogItem: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      admin_email: cleanEmail,
      action,
      details,
      ip_address: resolvedIp,
      user_agent: resolvedUa,
      created_at: timestamp,
    };

    // Sauvegarde locale de sécurité
    saveLocalLog(newLogItem);

    // Insertion dans Supabase
    try {
      const { error } = await supabase.from('audit_logs').insert([
        {
          admin_email: cleanEmail,
          action,
          details,
          ip_address: resolvedIp,
          user_agent: resolvedUa,
          created_at: timestamp,
        },
      ]);

      if (error) {
        console.warn('Supabase audit_logs insert non bloquant:', error.message);
      }
    } catch (err) {
      console.warn('Erreur non bloquante audit Supabase:', err);
    }
  },

  /**
   * Helper logs spécifiques
   */
  async logLogin(adminEmail: string, ip?: string, userAgent?: string) {
    return this.log(
      adminEmail,
      'login',
      {
        message: 'Connexion au panneau admin',
        timestamp: new Date().toISOString(),
      },
      ip,
      userAgent
    );
  },

  async logLogout(adminEmail: string) {
    return this.log(adminEmail, 'logout', {
      message: 'Déconnexion du panneau admin',
      timestamp: new Date().toISOString(),
    });
  },

  async logCreateAgent(adminEmail: string, agentData: {
    id?: string;
    nom: string;
    prenom: string;
    email: string;
    role?: string;
    heure_debut?: string;
    heure_fin?: string;
    jours_travailles?: string[];
  }) {
    return this.log(adminEmail, 'create_agent', {
      agent_id: agentData.id,
      agent_nom: agentData.nom,
      agent_prenom: agentData.prenom,
      agent_email: agentData.email,
      agent_role: agentData.role || 'agent',
      heure_debut: agentData.heure_debut,
      heure_fin: agentData.heure_fin,
      jours_travailles: agentData.jours_travailles,
    });
  },

  async logUpdateAgent(
    adminEmail: string,
    agentId: string,
    changes: Record<string, any>,
    agentInfo?: { nom?: string; prenom?: string; email?: string }
  ) {
    return this.log(adminEmail, 'update_agent', {
      agent_id: agentId,
      agent_nom: agentInfo?.nom,
      agent_prenom: agentInfo?.prenom,
      agent_email: agentInfo?.email,
      modified_fields: Object.keys(changes),
      changes,
    });
  },

  async logToggleAgentStatus(
    adminEmail: string,
    agentId: string,
    newStatus: boolean,
    agentInfo?: { nom?: string; prenom?: string; email?: string }
  ) {
    return this.log(adminEmail, 'toggle_agent_status', {
      agent_id: agentId,
      agent_nom: agentInfo?.nom,
      agent_prenom: agentInfo?.prenom,
      agent_email: agentInfo?.email,
      new_status: newStatus ? 'actif' : 'inactif',
      actif: newStatus,
    });
  },

  async logDeleteAgent(
    adminEmail: string,
    agentId: string,
    agentInfo?: { nom?: string; prenom?: string; email?: string }
  ) {
    return this.log(adminEmail, 'delete_agent', {
      agent_id: agentId,
      agent_nom: agentInfo?.nom,
      agent_prenom: agentInfo?.prenom,
      agent_email: agentInfo?.email,
    });
  },

  async logApproveCorrection(
    adminEmail: string,
    correctionId: string | number,
    correctionData?: {
      date?: string;
      agent_nom?: string;
      agent_prenom?: string;
      agent_email?: string;
      type?: string;
      heure_souhaitee?: string | null;
    }
  ) {
    return this.log(adminEmail, 'approve_correction', {
      correction_id: correctionId,
      date: correctionData?.date,
      agent_nom: correctionData?.agent_nom,
      agent_prenom: correctionData?.agent_prenom,
      agent_email: correctionData?.agent_email,
      type: correctionData?.type,
      heure_souhaitee: correctionData?.heure_souhaitee,
    });
  },

  async logRejectCorrection(
    adminEmail: string,
    correctionId: string | number,
    commentaire: string,
    correctionData?: {
      date?: string;
      agent_nom?: string;
      agent_prenom?: string;
      agent_email?: string;
      type?: string;
    }
  ) {
    return this.log(adminEmail, 'reject_correction', {
      correction_id: correctionId,
      motif: commentaire,
      commentaire,
      date: correctionData?.date,
      agent_nom: correctionData?.agent_nom,
      agent_prenom: correctionData?.agent_prenom,
      agent_email: correctionData?.agent_email,
      type: correctionData?.type,
    });
  },

  async logCreateAdmin(adminEmail: string, newAdminEmail: string) {
    return this.log(adminEmail, 'create_admin', {
      new_admin_email: newAdminEmail,
      message: `Création de l'administrateur ${newAdminEmail}`,
    });
  },

  async logUpdateAdminPassword(adminEmail: string, targetAdminEmail: string) {
    return this.log(adminEmail, 'update_admin_password', {
      target_admin_email: targetAdminEmail,
      message: `Modification du mot de passe de l'administrateur ${targetAdminEmail}`,
    });
  },

  async logDeleteAdmin(adminEmail: string, targetAdminEmail: string) {
    return this.log(adminEmail, 'delete_admin', {
      target_admin_email: targetAdminEmail,
      message: `Suppression de l'administrateur ${targetAdminEmail}`,
    });
  },

  /**
   * Récupère les logs avec pagination et filtres
   */
  async getLogs(page: number = 0, limit: number = 20, filters?: Partial<AuditFilters>): Promise<{ logs: AuditLog[]; total: number }> {
    try {
      let query = supabase
        .from('audit_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (filters?.action && filters.action !== 'all') {
        query = query.eq('action', filters.action);
      }
      if (filters?.adminEmail && filters.adminEmail.trim()) {
        query = query.ilike('admin_email', `%${filters.adminEmail.trim()}%`);
      }
      if (filters?.startDate) {
        // Début de journée
        query = query.gte('created_at', `${filters.startDate}T00:00:00`);
      }
      if (filters?.endDate) {
        // Fin de journée
        query = query.lte('created_at', `${filters.endDate}T23:59:59`);
      }

      const fromIndex = page * limit;
      const toIndex = fromIndex + limit - 1;
      query = query.range(fromIndex, toIndex);

      const { data, count, error } = await query;

      if (!error && data && data.length >= 0) {
        let finalData: AuditLog[] = data.map((item: any) => ({
          id: item.id,
          admin_id: item.admin_id,
          admin_email: item.admin_email || 'admin@overseastaffingsolutions.com',
          action: item.action,
          details: item.details || {},
          ip_address: item.ip_address || '127.0.0.1',
          user_agent: item.user_agent || '',
          created_at: item.created_at || new Date().toISOString(),
        }));

        // Si recherche textuelle libre dans les détails
        if (filters?.searchQuery && filters.searchQuery.trim()) {
          const q = filters.searchQuery.toLowerCase().trim();
          finalData = finalData.filter(log => 
            log.admin_email.toLowerCase().includes(q) ||
            log.action.toLowerCase().includes(q) ||
            JSON.stringify(log.details || {}).toLowerCase().includes(q) ||
            (log.ip_address && log.ip_address.includes(q))
          );
        }

        return {
          logs: finalData,
          total: count ?? finalData.length,
        };
      }
    } catch (err) {
      console.warn('Supabase getLogs fallback to local logs:', err);
    }

    // Fallback local en mémoire / localStorage
    const localLogs = getLocalLogs();
    let filtered = [...localLogs];

    if (filters?.action && filters.action !== 'all') {
      filtered = filtered.filter(l => l.action === filters.action);
    }
    if (filters?.adminEmail && filters.adminEmail.trim()) {
      const emailQ = filters.adminEmail.toLowerCase().trim();
      filtered = filtered.filter(l => l.admin_email.toLowerCase().includes(emailQ));
    }
    if (filters?.startDate) {
      const startMs = new Date(`${filters.startDate}T00:00:00`).getTime();
      filtered = filtered.filter(l => new Date(l.created_at).getTime() >= startMs);
    }
    if (filters?.endDate) {
      const endMs = new Date(`${filters.endDate}T23:59:59`).getTime();
      filtered = filtered.filter(l => new Date(l.created_at).getTime() <= endMs);
    }
    if (filters?.searchQuery && filters.searchQuery.trim()) {
      const q = filters.searchQuery.toLowerCase().trim();
      filtered = filtered.filter(log => 
        log.admin_email.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        JSON.stringify(log.details || {}).toLowerCase().includes(q) ||
        (log.ip_address && log.ip_address.includes(q))
      );
    }

    // Trier DESC
    filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const total = filtered.length;
    const startIndex = page * limit;
    const paged = filtered.slice(startIndex, startIndex + limit);

    return {
      logs: paged,
      total,
    };
  },

  /**
   * Retourne la liste des libellés et métadonnées d'actions
   */
  getActionLabels(): ActionLabelOption[] {
    return [
      { value: 'all', label: 'Toutes les actions', badgeBg: 'bg-gray-100 dark:bg-gray-800', badgeText: 'text-gray-700 dark:text-gray-300', iconType: 'all' },
      { value: 'login', label: 'Connexion admin', badgeBg: 'bg-amber-100/80 dark:bg-amber-950/60', badgeText: 'text-amber-800 dark:text-amber-300', iconType: 'login' },
      { value: 'logout', label: 'Déconnexion admin', badgeBg: 'bg-slate-100 dark:bg-slate-800', badgeText: 'text-slate-700 dark:text-slate-300', iconType: 'logout' },
      { value: 'create_agent', label: 'Création agent', badgeBg: 'bg-emerald-100/80 dark:bg-emerald-950/60', badgeText: 'text-emerald-800 dark:text-emerald-300', iconType: 'create' },
      { value: 'update_agent', label: 'Modification agent', badgeBg: 'bg-blue-100/80 dark:bg-blue-950/60', badgeText: 'text-blue-800 dark:text-blue-300', iconType: 'update' },
      { value: 'toggle_agent_status', label: 'Activation/Désactivation agent', badgeBg: 'bg-indigo-100/80 dark:bg-indigo-950/60', badgeText: 'text-indigo-800 dark:text-indigo-300', iconType: 'toggle' },
      { value: 'delete_agent', label: 'Suppression agent', badgeBg: 'bg-rose-100/80 dark:bg-rose-950/60', badgeText: 'text-rose-800 dark:text-rose-300', iconType: 'delete' },
      { value: 'approve_correction', label: 'Approbation correction', badgeBg: 'bg-teal-100/80 dark:bg-teal-950/60', badgeText: 'text-teal-800 dark:text-teal-300', iconType: 'approve' },
      { value: 'reject_correction', label: 'Rejet correction', badgeBg: 'bg-red-100/80 dark:bg-red-950/60', badgeText: 'text-red-800 dark:text-red-300', iconType: 'reject' },
      { value: 'create_admin', label: 'Création admin', badgeBg: 'bg-purple-100/80 dark:bg-purple-950/60', badgeText: 'text-purple-800 dark:text-purple-300', iconType: 'create' },
      { value: 'update_admin_password', label: 'Modification mot de passe admin', badgeBg: 'bg-sky-100/80 dark:bg-sky-950/60', badgeText: 'text-sky-800 dark:text-sky-300', iconType: 'update' },
      { value: 'delete_admin', label: 'Suppression admin', badgeBg: 'bg-rose-100/80 dark:bg-rose-950/60', badgeText: 'text-rose-800 dark:text-rose-300', iconType: 'delete' },
    ];
  },
};
