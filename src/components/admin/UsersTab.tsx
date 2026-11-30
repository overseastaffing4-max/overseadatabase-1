// src/components/admin/UsersTab.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Agent } from '../../services/agentService';
import { adminService } from '../../services/adminService';
import { auditService } from '../../services/auditService';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { AgentFormData } from '../../types/admin';
import UserEditModal from './UserEditModal';
import { EditPasswordModal } from './EditPasswordModal';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { supabase } from '../../lib/supabase';
import { 
  Users, UserPlus, Search, Edit3, Trash2, CheckCircle2, 
  XCircle, Clock, Calendar, Shield, Loader2, AlertCircle, 
  RotateCw, FilterX, Check, AlertTriangle, ChevronRight, Sparkles,
  Eye, EyeOff, Lock, ChevronUp, ChevronDown, ArrowUpDown
} from 'lucide-react';

const HighlightMatch = ({ text, query }: { text: string | null | undefined; query: string }) => {
  const val = text !== null && text !== undefined ? String(text) : '';
  if (!val) return null;
  if (!query || !query.trim()) return <>{val}</>;
  const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = val.split(new RegExp(`(${escapeRegExp(query.trim())})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        (part || '').toLowerCase() === (query || '').trim().toLowerCase() ? (
          <mark key={i} className="search-highlight-match rounded-sm bg-yellow-300 dark:bg-yellow-500/80 px-0.5 text-gray-900 dark:text-white font-bold transition-all duration-200 inline-block">
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
};

export default function UsersTab() {
  const { admin } = useAdminAuth();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [roleFilter, setRoleFilter] = useState('all');
  
  // Sort and Search Nav
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(null);
  const [selectedSearchIndex, setSelectedSearchIndex] = useState(0);

  // Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Password Edit State
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [editingPasswordAgent, setEditingPasswordAgent] = useState<Agent | null>(null);

  const toggleShowPassword = (agentId: string) => {
    setShowPasswords(prev => ({ ...prev, [agentId]: !prev[agentId] }));
  };

  const handleEditPassword = async (newPassword: string) => {
    if (!editingPasswordAgent) return;
    
    try {
      // Create server endpoint for updating auth password to avoid exposing service role key in client bundle
      const response = await fetch('/api/admin/update-user-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          agentId: editingPasswordAgent.id,
          newPassword
        })
      });

      if (!response.ok) {
         const errorData = await response.json().catch(() => ({}));
         throw new Error(errorData.error || 'Failed to update auth password');
      }

      // 2. Mettre à jour dans agents.password
      const { error: updateError } = await supabase
        .from('agents')
        .update({ password: newPassword })
        .eq('id', editingPasswordAgent.id);
        
      if (updateError) throw updateError;
      
      // Log audit
      await auditService.logUpdateAgent(admin?.email || '', editingPasswordAgent.id, {
        password: { old: '***', new: '***' } // Don't log actual password
      }, {
        nom: editingPasswordAgent.nom,
        prenom: editingPasswordAgent.prenom,
        email: editingPasswordAgent.email
      });

      // 3. Rafraîchir la liste
      fetchAgents();
      setEditingPasswordAgent(null);
      showToast('Mot de passe modifié avec succès', 'success');
    } catch (err: any) {
      console.error('Erreur modification mot de passe:', err);
      showToast(err.message || 'Erreur lors de la modification', 'error');
    }
  };

  // Delete Confirmation Modal State
  const [deletingAgent, setDeletingAgent] = useState<Agent | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast notifications
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchAgents = async (isRef = false) => {
    if (isRef) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await adminService.getAllAgents(true);
      setAgents(data);
    } catch (err: any) {
      showToast(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.LOAD_AGENTS), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAgents();
  }, []);

  // Filtered and Sorted Agents
  const filteredAgents = useMemo(() => {
    let result = agents.filter(agent => {
      const q = searchQuery.toLowerCase();
      const agentRoleNorm = agent.role?.toLowerCase() === 'manager' ? 'staff' : (agent.role?.toLowerCase() || 'agent');
      const matchesSearch = 
        agent.nom?.toLowerCase().includes(q) ||
        agent.prenom?.toLowerCase().includes(q) ||
        agent.email?.toLowerCase().includes(q) ||
        agentRoleNorm.includes(q);

      const matchesStatus = 
        statusFilter === 'all' ||
        (statusFilter === 'active' && agent.actif) ||
        (statusFilter === 'inactive' && !agent.actif);

      const matchesRole = 
        roleFilter === 'all' || 
        agentRoleNorm === roleFilter.toLowerCase() ||
        (roleFilter.toLowerCase() === 'staff' && agent.role?.toLowerCase() === 'manager');

      return matchesSearch && matchesStatus && matchesRole;
    });

    if (sortOrder) {
      result = result.sort((a, b) => {
        const nameA = `${a.prenom || ''} ${a.nom || ''}`.toLowerCase();
        const nameB = `${b.prenom || ''} ${b.nom || ''}`.toLowerCase();
        if (nameA < nameB) return sortOrder === 'asc' ? -1 : 1;
        if (nameA > nameB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [agents, searchQuery, statusFilter, roleFilter, sortOrder]);

  const navigateMatch = (direction: 'next' | 'prev') => {
    if (filteredAgents.length === 0) return;
    if (direction === 'next') {
      setSelectedSearchIndex(prev => (prev + 1 >= filteredAgents.length ? 0 : prev + 1));
    } else {
      setSelectedSearchIndex(prev => (prev - 1 < 0 ? filteredAgents.length - 1 : prev - 1));
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      navigateMatch(e.key === 'ArrowDown' ? 'next' : 'prev');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      navigateMatch(e.shiftKey ? 'prev' : 'next');
    }
  };

  useEffect(() => {
    if (searchQuery && filteredAgents[selectedSearchIndex]) {
      const el = document.getElementById(`agent-row-${filteredAgents[selectedSearchIndex].id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [selectedSearchIndex, searchQuery]);

  useEffect(() => {
    // Reset index when search changes
    setSelectedSearchIndex(0);
  }, [searchQuery, statusFilter, roleFilter]);

  // Statistics
  const totalCount = agents.length;
  const activeAgentCount = agents.filter(a => a.actif && (!a.role || a.role.toLowerCase() === 'agent')).length;
  const activeStaffCount = agents.filter(a => a.actif && (a.role?.toLowerCase() === 'manager' || a.role?.toLowerCase() === 'staff')).length;
  const inactiveAgentCount = agents.filter(a => !a.actif && (!a.role || a.role.toLowerCase() === 'agent')).length;
  const inactiveStaffCount = agents.filter(a => !a.actif && (a.role?.toLowerCase() === 'manager' || a.role?.toLowerCase() === 'staff')).length;

  // Actions
  const handleOpenCreate = () => {
    setSelectedAgent(null);
    setIsEditModalOpen(true);
  };

  const handleOpenEdit = (agent: Agent) => {
    setSelectedAgent(agent);
    setIsEditModalOpen(true);
  };

  const handleSaveAgent = async (formData: AgentFormData) => {
    setIsSubmitting(true);
    const currentEmail = admin?.email || '';
    
    try {
      if (formData.id) {
        // Detect if it's a status toggle only or full update
        const isToggleStatus = selectedAgent && selectedAgent.actif !== formData.actif;
        
        await adminService.updateAgent(formData.id, formData);
        
        if (isToggleStatus) {
           await auditService.logToggleAgentStatus(currentEmail, formData.id, formData.actif ?? true, {
             nom: formData.nom,
             prenom: formData.prenom,
             email: formData.email
           });
        }
        
        // Log general update
        const diffChanges: Record<string, any> = {};
        if (selectedAgent) {
          Object.keys(formData).forEach((key) => {
            const formDataKey = key as keyof AgentFormData;
            const oldValue = selectedAgent[formDataKey as keyof Agent];
            const newValue = formData[formDataKey];
            
            // Basic inequality check, JSON stringify for arrays (like jours_travailles)
            if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
              diffChanges[key] = {
                old: oldValue,
                new: newValue
              };
            }
          });
        } else {
          Object.assign(diffChanges, formData);
        }

        await auditService.logUpdateAgent(currentEmail, formData.id, diffChanges, {
          nom: formData.nom,
          prenom: formData.prenom,
          email: formData.email
        });

        showToast(`L'agent ${formData.prenom} ${formData.nom} a été mis à jour avec succès.`);
      } else {
        const newAgentId = await adminService.createAgent(formData);
        
        await auditService.logCreateAgent(currentEmail, {
          id: newAgentId?.id || '',
          nom: formData.nom,
          prenom: formData.prenom,
          email: formData.email,
          role: formData.role,
          heure_debut: formData.heure_debut,
          heure_fin: formData.heure_fin,
          jours_travailles: formData.jours_travailles
        });

        showToast(`L'agent ${formData.prenom} ${formData.nom} a été créé avec succès.`);
      }
      setIsEditModalOpen(false);
      fetchAgents(true);
    } catch (err: any) {
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingAgent) return;
    setIsDeleting(true);
    const currentEmail = admin?.email || '';
    
    try {
      await adminService.deleteAgent(deletingAgent.id);
      
      await auditService.logDeleteAgent(currentEmail, deletingAgent.id, {
        nom: deletingAgent.nom,
        prenom: deletingAgent.prenom,
        email: deletingAgent.email
      });
      
      showToast(`L'agent ${deletingAgent.prenom} ${deletingAgent.nom} a été supprimé.`);
      setDeletingAgent(null);
      fetchAgents(true);
    } catch (err: any) {
      showToast(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.DELETE_AGENT), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-6 right-6 z-[120] px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-3 text-sm font-semibold ${
              toast.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800'
                : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-200 dark:border-red-800'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header & Quick Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2.5">
            <Users className="w-7 h-7 text-[#110195] dark:text-[#FC9905]" />
            <span>Gestion des Utilisateurs & Agents</span>
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Gérez les comptes d'agents, leurs rôles, leurs horaires contractuels et leurs jours de travail
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fetchAgents(true)}
            disabled={refreshing}
            className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            title="Actualiser la liste"
          >
            <RotateCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#FC9905]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#110195] to-[#1e0fb0] hover:from-[#0d017a] hover:to-[#170a94] text-white text-sm font-bold rounded-xl shadow-md transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#FC9905]" />
            <span>+ Add </span>
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div 
          onClick={() => { setStatusFilter('all'); setRoleFilter('all'); }}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'all' && roleFilter === 'all'
              ? 'bg-blue-50/80 border-blue-200 dark:bg-blue-950/40 dark:border-blue-800 shadow-sm'
              : 'bg-white dark:bg-[#1E293B] border-gray-100 dark:border-gray-800 hover:border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Total</span>
            <span className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-[#110195] dark:text-blue-300 flex items-center justify-center font-bold text-xs">
              <Users className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">{totalCount}</p>
        </div>

        <div 
          onClick={() => { setStatusFilter('active'); setRoleFilter('agent'); }}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'active' && roleFilter === 'agent'
              ? 'bg-emerald-50/80 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800 shadow-sm'
              : 'bg-white dark:bg-[#1E293B] border-gray-100 dark:border-gray-800 hover:border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Agent Actif</span>
            <span className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300 flex items-center justify-center font-bold text-xs">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">{activeAgentCount}</p>
        </div>

        <div 
          onClick={() => { setStatusFilter('active'); setRoleFilter('staff'); }}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'active' && roleFilter === 'staff'
              ? 'bg-emerald-50/80 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800 shadow-sm'
              : 'bg-white dark:bg-[#1E293B] border-gray-100 dark:border-gray-800 hover:border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Staff Actif</span>
            <span className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300 flex items-center justify-center font-bold text-xs">
              <Shield className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">{activeStaffCount}</p>
        </div>

        <div 
          onClick={() => { setStatusFilter('inactive'); setRoleFilter('agent'); }}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'inactive' && roleFilter === 'agent'
              ? 'bg-gray-100 border-gray-300 dark:bg-gray-800 dark:border-gray-700 shadow-sm'
              : 'bg-white dark:bg-[#1E293B] border-gray-100 dark:border-gray-800 hover:border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Agent Inactif</span>
            <span className="w-7 h-7 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 flex items-center justify-center font-bold text-xs">
              <XCircle className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-gray-600 dark:text-gray-400 mt-1">{inactiveAgentCount}</p>
        </div>

        <div 
          onClick={() => { setStatusFilter('inactive'); setRoleFilter('staff'); }}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'inactive' && roleFilter === 'staff'
              ? 'bg-gray-100 border-gray-300 dark:bg-gray-800 dark:border-gray-700 shadow-sm'
              : 'bg-white dark:bg-[#1E293B] border-gray-100 dark:border-gray-800 hover:border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Staff Inactif</span>
            <span className="w-7 h-7 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 flex items-center justify-center font-bold text-xs">
              <Shield className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-gray-600 dark:text-gray-400 mt-1">{inactiveStaffCount}</p>
        </div>
      </div>

      {/* Search & Filtering Toolbar */}
      <div className="bg-white dark:bg-[#1E293B] p-4 rounded-2xl border border-gray-100 dark:border-gray-800 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Rechercher par nom, prénom, email ou rôle..."
            className="w-full pl-10 pr-24 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-[#110195] outline-none"
          />
          {searchQuery && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">
                {filteredAgents.length > 0 ? `${selectedSearchIndex + 1}/${filteredAgents.length}` : '0/0'}
              </span>
              <div className="flex flex-col border-l border-gray-200 dark:border-gray-700 pl-2">
                <button onClick={() => navigateMatch('prev')} className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400"><ChevronUp className="w-3 h-3" /></button>
                <button onClick={() => navigateMatch('next')} className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400"><ChevronDown className="w-3 h-3" /></button>
              </div>
              <div className="w-px h-4 bg-gray-200 dark:bg-gray-700 mx-1"></div>
              <button
                onClick={() => setSearchQuery('')}
                className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                <FilterX className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-300 focus:ring-2 focus:ring-[#110195] outline-none capitalize"
          >
            <option value="all">Tous les rôles</option>
            <option value="agent">Agent</option>
            <option value="staff">Staff</option>
          </select>

          {(searchQuery || statusFilter !== 'all' || roleFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setRoleFilter('all');
              }}
              className="p-2.5 text-red-500 bg-red-50 dark:bg-red-950/30 rounded-xl border border-red-200 dark:border-red-900 hover:bg-red-100 transition-colors"
              title="Réinitialiser les filtres"
            >
              <FilterX className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Agents Table / List */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <Loader2 className="w-10 h-10 animate-spin text-[#FC9905] mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">Chargement des utilisateurs...</p>
          </div>
        ) : filteredAgents.length === 0 ? (
          <div className="py-16 text-center text-gray-500 dark:text-gray-400">
            <Users className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-base font-semibold">Aucun agent trouvé</p>
            <p className="text-xs text-gray-400 mt-1">Modifiez vos critères de recherche ou ajoutez un nouvel agent.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 dark:bg-gray-900/60 text-gray-500 dark:text-gray-400 text-xs uppercase font-bold tracking-wider border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="px-5 py-4 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800/80 transition-colors" onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}>
                    <div className="flex items-center gap-1.5">
                      <span>Agent</span>
                      <ArrowUpDown className={`w-3.5 h-3.5 ${sortOrder ? 'text-[#FC9905]' : 'text-gray-400'}`} />
                    </div>
                  </th>
                  <th className="px-5 py-4">Rôle</th>
                  <th className="px-5 py-4">Mot de passe</th>
                  <th className="px-5 py-4">Horaires Cibles</th>
                  <th className="px-5 py-4">Jours Travaillés</th>
                  <th className="px-5 py-4 text-center">Statut</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/60">
                {filteredAgents.map((agent, index) => (
                  <tr 
                    key={agent.id}
                    id={`agent-row-${agent.id}`}
                    className={`transition-colors group ${
                      searchQuery && selectedSearchIndex === index 
                        ? 'bg-amber-100/70 dark:bg-amber-900/40 ring-2 ring-inset ring-[#FC9905]' 
                        : 'hover:bg-gray-50/70 dark:hover:bg-gray-800/40'
                    }`}
                  >
                    {/* Agent Info */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#110195] to-[#2A17B8] text-white font-bold flex items-center justify-center text-sm shadow-sm shrink-0">
                          {agent.prenom?.[0]?.toUpperCase()}{agent.nom?.[0]?.toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-gray-900 dark:text-white">
                            <HighlightMatch text={`${agent.prenom} ${agent.nom}`} query={searchQuery} />
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                            <HighlightMatch text={agent.email} query={searchQuery} />
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Role */}
                    <td className="px-5 py-4">
                      {(() => {
                        const isStaff = agent.role?.toLowerCase() === 'manager' || agent.role?.toLowerCase() === 'staff';
                        const displayRole = isStaff ? 'Staff' : (agent.role || 'Agent');
                        return (
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold capitalize border ${
                            isStaff
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                              : 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                          }`}>
                            <Shield className={`w-3 h-3 ${isStaff ? 'text-blue-500' : 'text-amber-500'}`} />
                            <HighlightMatch text={displayRole} query={searchQuery} />
                          </span>
                        );
                      })()}
                    </td>

                    {/* Password */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center bg-gray-100 dark:bg-gray-800/70 px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700">
                          <Lock className="w-3.5 h-3.5 text-gray-400 mr-2" />
                          <span className="font-mono text-xs text-gray-700 dark:text-gray-300 tracking-wider">
                            {showPasswords[agent.id] ? (agent.password || 'Non défini') : '••••••••'}
                          </span>
                        </div>
                        <button
                          onClick={() => toggleShowPassword(agent.id)}
                          className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                          title={showPasswords[agent.id] ? "Masquer" : "Afficher"}
                        >
                          {showPasswords[agent.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => setEditingPasswordAgent(agent)}
                          className="p-1.5 text-[#FC9905] hover:text-[#e68a00] hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-lg transition-colors"
                          title="Modifier le mot de passe"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>

                    {/* Assigned Schedule */}
                    <td className="px-5 py-4">
                      <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800/70 px-2.5 py-1 rounded-lg">
                        <Clock className="w-3.5 h-3.5 text-gray-400" />
                        <span>{agent.heure_debut?.substring(0, 5) || '08:00'} — {agent.heure_fin?.substring(0, 5) || '17:00'}</span>
                      </div>
                    </td>

                    {/* Assigned Days */}
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {agent.jours_travailles && agent.jours_travailles.length > 0 ? (
                          agent.jours_travailles.map((day) => (
                            <span 
                              key={day} 
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 capitalize border border-amber-200 dark:border-amber-900"
                            >
                              {day.substring(0, 3)}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-gray-400">Lun-Ven</span>
                        )}
                      </div>
                    </td>

                    {/* Statut (Actif / Inactif) */}
                    <td className="px-5 py-4 text-center">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                        agent.actif
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                      }`}>
                        <span className={`w-2 h-2 rounded-full ${agent.actif ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'}`} />
                        {agent.actif ? 'Actif' : 'Inactif'}
                      </span>
                    </td>

                    {/* Actions: Edit & Delete */}
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(agent)}
                          className="p-2 rounded-xl text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
                          title="Modifier l'agent"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingAgent(agent)}
                          className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                          title="Supprimer l'agent"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit / Create Agent Modal */}
      <UserEditModal
        isOpen={isEditModalOpen}
        agent={selectedAgent}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveAgent}
        isLoading={isSubmitting}
      />

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deletingAgent && (
          <div 
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isDeleting) {
                setDeletingAgent(null);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-[#1E293B] rounded-3xl shadow-2xl w-full max-w-md border border-gray-100 dark:border-gray-800 p-6 relative overflow-hidden text-left"
            >
              <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center mb-4">
                <AlertTriangle className="w-6 h-6" />
              </div>

              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                Supprimer cet agent ?
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                Êtes-vous sûr de vouloir supprimer définitivement <strong className="text-gray-800 dark:text-gray-200">{deletingAgent.prenom} {deletingAgent.nom}</strong> ({deletingAgent.email}) ?
                Cette action supprimera également ses configurations de pointage.
              </p>

              <div className="flex items-center justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setDeletingAgent(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold rounded-xl text-sm"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleDeleteConfirm}
                  disabled={isDeleting}
                  className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Suppression...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>Confirmer la suppression</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Password Edit Modal */}
      {editingPasswordAgent && (
        <EditPasswordModal
          agent={editingPasswordAgent}
          onClose={() => setEditingPasswordAgent(null)}
          onConfirm={handleEditPassword}
        />
      )}
    </div>
  );
}
