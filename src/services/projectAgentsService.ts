import { supabase } from '../lib/supabase';

export interface ProjectAgentLink {
  project_id: string;
  user_information_id: string;
  role: 'agent' | 'replacement';
}

export const projectAgentsService = {
  /**
   * Remplace TOUS les liens d'un projet (delete + insert)
   * Utilisé après create/update d'un projet pour synchroniser
   */
  async syncProjectLinks(
    projectId: string,
    agentId: string | null,
    replacementIds: string[]
  ): Promise<void> {
    try {
      // 1. Supprimer tous les liens existants pour ce projet
      const { error: deleteError } = await supabase
        .from('project_agents')
        .delete()
        .eq('project_id', projectId);

      if (deleteError) throw deleteError;

      // 2. Préparer les nouveaux liens
      const newLinks: ProjectAgentLink[] = [];

      if (agentId) {
        newLinks.push({
          project_id: projectId,
          user_information_id: agentId,
          role: 'agent',
        });
      }

      replacementIds.forEach((repId) => {
        if (repId) {
          newLinks.push({
            project_id: projectId,
            user_information_id: repId,
            role: 'replacement',
          });
        }
      });

      // 3. Insérer les nouveaux liens
      if (newLinks.length > 0) {
        const { error: insertError } = await supabase
          .from('project_agents')
          .insert(newLinks);

        if (insertError) throw insertError;
      }
    } catch (err) {
      console.error('Error syncing project_agents:', err);
      throw err;
    }
  },

  /**
   * Récupère les liens d'un projet
   */
  async getProjectLinks(projectId: string): Promise<ProjectAgentLink[]> {
    const { data, error } = await supabase
      .from('project_agents')
      .select('project_id, user_information_id, role')
      .eq('project_id', projectId);

    if (error) throw error;
    return data || [];
  },
};
