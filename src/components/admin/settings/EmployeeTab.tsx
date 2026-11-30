import React, { useState, useEffect } from 'react';
import { User, Search, Filter, Plus, Edit, Trash2, Eye, UserCheck, UserX, X, Mail, Phone, MapPin, FileText, Briefcase, CheckCircle2, Loader2, Link2, AlertTriangle, LogOut } from 'lucide-react';
import { UserInformation } from '../../../types/userInformation';
import { userInformationService } from '../../../services/userInformationService';
import { registerHistoryService } from '../../../services/registerHistoryService';
import { formLinkService } from '../../../services/formLinkService';
import { getRoleBadge } from '../../../utils/roleBadge';
import EmployeeDetailsModal from '../EmployeeDetailsModal';
import EmployeeFormModal from '../EmployeeFormModal';
import RegisterDeleteConfirmModal from '../RegisterDeleteConfirmModal';
import AddDocumentModal from './AddDocumentModal';
import AddProjectModal from './AddProjectModal';
import ProjectPinActionModal from '../project/ProjectPinActionModal';
import ProjectFormModal from '../project/ProjectFormModal';
import { supabase } from '../../../services/supabase';
import { useLanguage } from '../../../LanguageContext';

interface EmployeeTabProps {
  adminEmail?: string;
}

export default function EmployeeTab({ adminEmail }: EmployeeTabProps) {
  const { language } = useLanguage();
  const [employees, setEmployees] = useState<UserInformation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');

  // Modals State
  const [selectedEmployee, setSelectedEmployee] = useState<UserInformation | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAddDocumentOpen, setIsAddDocumentOpen] = useState(false);
  const [isAddProjectOpen, setIsAddProjectOpen] = useState(false);

  // New Project Creation Flow States (via AddProjectModal -> PIN -> ProjectFormModal)
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [verifiedUser, setVerifiedUser] = useState<any>(null);

  const [createProjectModal, setCreateProjectModal] = useState<{
    employeeId: string;
    employeeName: string;
  } | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Écouter l'événement custom 'open-project-form-modal'
  useEffect(() => {
    const handleOpenProjectForm = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.employeeId) {
        setCreateProjectModal({
          employeeId: detail.employeeId,
          employeeName: detail.employeeName || '',
        });
      }
    };
    window.addEventListener('open-project-form-modal', handleOpenProjectForm);
    return () => {
      window.removeEventListener('open-project-form-modal', handleOpenProjectForm);
    };
  }, []);

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const data = await userInformationService.getAllUsers();
      setEmployees(data);
    } catch (err) {
      console.warn('Erreur chargement employés:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  // Filter employees
  const filteredEmployees = employees.filter((emp) => {
    const fullName = `${emp.first_name || ''} ${emp.last_name || ''} ${emp.preferred_name || ''}`.toLowerCase();
    const email = (emp.email || '').toLowerCase();
    const phone = (emp.phone_primary || '').toLowerCase();
    const q = searchQuery.toLowerCase().trim();

    const matchesSearch = !q || fullName.includes(q) || email.includes(q) || phone.includes(q);
    const matchesStatus = statusFilter === 'all' || emp.status === statusFilter;
    const matchesRole = roleFilter === 'all' || (emp.role || 'staff').toLowerCase() === roleFilter.toLowerCase();
    const matchesDept = departmentFilter === 'all' || (emp.education_field || emp.city || '').toLowerCase().includes(departmentFilter.toLowerCase());

    return matchesSearch && matchesStatus && matchesRole && matchesDept;
  });

  // Open Handlers
  const handleOpenDetail = (emp: UserInformation) => {
    setSelectedEmployee(emp);
    setIsDetailModalOpen(true);
  };

  const handleOpenEdit = (emp: UserInformation) => {
    setSelectedEmployee(emp);
    setIsEditModalOpen(true);
  };

  const handleOpenAdd = () => {
    setSelectedEmployee(null);
    setIsAddModalOpen(true);
  };

  const handleOpenDelete = (emp: UserInformation) => {
    setSelectedEmployee(emp);
    setIsDeleteModalOpen(true);
  };

  // Save Employee (Add or Edit) via EmployeeFormModal
  const handleSaveEmployee = async (
    data: Partial<UserInformation>,
    photoFile?: File,
    photo2File?: File,
    photo2Url?: string
  ) => {
    let photoUrl = data.photo_url;
    const tempId = data.id || 'new-' + Date.now();
    const empName = `${data.last_name || ''}_${data.first_name || ''}`.trim() || 'EMPLOYEE';

    if (photoFile) {
      photoUrl = await userInformationService.uploadPhoto(tempId, photoFile, empName);
      data.photo_url = photoUrl;
    }

    if (photo2File) {
      const uploadedPhoto2Url = await userInformationService.uploadSecondaryPhoto(tempId, photo2File, empName);
      data.photo_2_url = uploadedPhoto2Url;
    } else if (photo2Url !== undefined) {
      data.photo_2_url = photo2Url || null;
    }

    if (data.id) {
      // Update
      const updated = await userInformationService.updateUser(data.id, data);
      await registerHistoryService.logAction({
        action_type: 'update_employee',
        action_description: `Modification des informations de ${updated.first_name || ''} ${updated.last_name || ''}`,
        employee_id: updated.id,
        employee_name: `${updated.first_name || ''} ${updated.last_name || ''}`,
        employee_email: updated.email,
        admin_email: adminEmail,
      });
    } else {
      // Create
      const created = await userInformationService.createUser(data);
      await registerHistoryService.logAction({
        action_type: 'register_employee',
        action_description: `Création du nouvel employé ${created.first_name || ''} ${created.last_name || ''}`,
        employee_id: created.id,
        employee_name: `${created.first_name || ''} ${created.last_name || ''}`,
        employee_email: created.email,
        admin_email: adminEmail,
      });
    }

    setIsAddModalOpen(false);
    setIsEditModalOpen(false);
    setSelectedEmployee(null);
    await fetchEmployees();
  };

  // Confirm Delete Employee
  const handleDeleteEmployee = async () => {
    if (!selectedEmployee) return;
    setDeleteLoading(true);

    try {
      await userInformationService.deleteUser(selectedEmployee.id);

      await registerHistoryService.logAction({
        action_type: 'delete_employee',
        action_description: `Suppression de l'employé ${selectedEmployee.first_name || ''} ${selectedEmployee.last_name || ''}`,
        employee_id: selectedEmployee.id,
        employee_name: `${selectedEmployee.first_name || ''} ${selectedEmployee.last_name || ''}`,
        employee_email: selectedEmployee.email,
        admin_email: adminEmail,
      });

      setIsDeleteModalOpen(false);
      setSelectedEmployee(null);
      await fetchEmployees();
    } catch (err: any) {
      alert(`Erreur lors de la suppression: ${err.message || 'Erreur réseau'}`);
    } finally {
      setDeleteLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1 w-max"><UserCheck className="w-3 h-3" /> Active</span>;
      case 'inactive':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-900/50 flex items-center gap-1 w-max"><UserX className="w-3 h-3" /> Inactive</span>;
      case 'candidate':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-yellow-400/20 text-yellow-800 dark:text-yellow-300 border border-yellow-500/40 flex items-center gap-1 w-max"><User className="w-3 h-3" /> Candidate</span>;
      case 'selected':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30 flex items-center gap-1 w-max"><UserCheck className="w-3 h-3" /> Selected</span>;
      case 'fired':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/20 text-red-700 dark:text-red-300 border border-red-500/30 flex items-center gap-1 w-max"><UserX className="w-3 h-3" /> Fired</span>;
      case 'terminated':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/20 text-red-700 dark:text-red-300 border border-red-500/30 flex items-center gap-1 w-max"><X className="w-3 h-3" /> Terminated</span>;
      case 'not_eligible_to_rehire':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-gray-500/20 text-gray-700 dark:text-gray-300 border border-gray-500/30 flex items-center gap-1 w-max">
            <AlertTriangle className="w-3 h-3" /> Not Eligible to Rehire
          </span>
        );
      case 'demissionne':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-orange-500/20 text-orange-700 dark:text-orange-300 border border-orange-500/30 flex items-center gap-1 w-max">
            <LogOut className="w-3 h-3" /> Resigned
          </span>
        );
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-gray-500/10 text-gray-700 dark:text-gray-300 border border-gray-500/20">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <User className="w-6 h-6 text-[#FC9905]" />
            <span>
              {language === 'FR' ? 'Gestion des Employés' : 'Employee Management'} ({filteredEmployees.length})
            </span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {language === 'FR'
              ? 'Visualisez, ajoutez et mettez à jour les informations des membres du personnel'
              : 'View, add, and manage personnel member profiles and assignments'}
          </p>
        </div>

        <div className="flex flex-row items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsAddDocumentOpen(true)}
            className="px-3.5 py-2 bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all cursor-pointer whitespace-nowrap"
            title={language === 'FR' ? 'Ajouter un document pour un employé' : 'Add document for employee'}
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>+ {language === 'FR' ? 'Ajouter Document' : 'Add Document'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddProjectOpen(true)}
            className="px-3.5 py-2 bg-[#110195] hover:bg-[#1a02d4] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-indigo-900/20 transition-all cursor-pointer whitespace-nowrap"
            title={language === 'FR' ? 'Ajouter un projet pour un employé' : 'Add project assignment'}
          >
            <Briefcase className="w-4 h-4 shrink-0" />
            <span>+ {language === 'FR' ? 'Ajouter Projet' : 'Add Project'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all cursor-pointer whitespace-nowrap"
            title={language === 'FR' ? 'Ajouter un nouvel employé' : 'Add new employee'}
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{language === 'FR' ? 'Ajouter Employé' : 'Add Employee'}</span>
          </button>
        </div>
      </div>

      {/* Success Toast */}
      {successToast && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-center justify-between gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer text-xs"
          >
            {language === 'FR' ? 'Fermer' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-gray-50 dark:bg-gray-900/60 p-4 rounded-2xl border border-gray-200/80 dark:border-gray-800">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={language === 'FR' ? 'Rechercher par nom, email, téléphone...' : 'Search by name, email, phone...'}
            className="w-full pl-9 pr-24 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
          />
          {searchQuery && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700">
                {filteredEmployees.length}/{employees.length}
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors cursor-pointer"
                title={language === 'FR' ? 'Effacer la recherche' : 'Clear search'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer"
          >
            <option value="all">{language === 'FR' ? 'Tous les rôles' : 'All Roles'}</option>
            <option value="staff">Staff</option>
            <option value="agent">Agent</option>
          </select>
        </div>

        <div className="relative">
          <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer"
          >
            <option value="all">{language === 'FR' ? 'Tous les statuts' : 'All Statuses'}</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="candidate">Candidate</option>
            <option value="selected">Selected</option>
            <option value="fired">Fired</option>
            <option value="terminated">Terminated</option>
            <option value="not_eligible_to_rehire">Not Eligible to Rehire</option>
            <option value="demissionne">Resigned</option>
          </select>
        </div>

        <button
          onClick={() => {
            setSearchQuery('');
            setRoleFilter('all');
            setStatusFilter('all');
            setDepartmentFilter('all');
          }}
          className="py-2 px-3 bg-gray-200/80 hover:bg-gray-300 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
        >
          {language === 'FR' ? 'Réinitialiser filtres' : 'Reset Filters'}
        </button>
      </div>

      {/* Employee Table */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/80 dark:bg-gray-900/80 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                <th className="py-3.5 px-4">{language === 'FR' ? 'Employé' : 'Employee'}</th>
                <th className="py-3.5 px-4">{language === 'FR' ? 'Rôle' : 'Role'}</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">{language === 'FR' ? 'Poste / Intitulé' : 'Position / Title'}</th>
                <th className="py-3.5 px-4">{language === 'FR' ? 'Statut' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#FC9905] mb-2" />
                    <span>{language === 'FR' ? 'Chargement des employés...' : 'Loading employees...'}</span>
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    <User className="w-8 h-8 mx-auto mb-2 text-gray-300 dark:text-gray-600" />
                    <span>{language === 'FR' ? 'Aucun employé ne correspond à vos critères.' : 'No employees match your search criteria.'}</span>
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    className={`transition-colors ${
                      emp.status === 'fired'
                        ? 'bg-red-500/10 hover:bg-red-500/20 dark:bg-red-900/20'
                        : 'hover:bg-gray-50/80 dark:hover:bg-gray-800/50'
                    }`}
                  >
                    {/* Employee Profile */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {emp.photo_url ? (
                          <img
                            src={emp.photo_url}
                            alt={emp.first_name}
                            className="w-10 h-10 rounded-xl object-cover border border-gray-200 dark:border-gray-700 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center font-bold text-sm shrink-0">
                            {emp.first_name?.[0]}{emp.last_name?.[0]}
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-gray-900 dark:text-white text-sm">
                            {emp.first_name} {emp.last_name}
                          </div>
                          {emp.preferred_name && (
                            <div className="text-[11px] text-gray-400">alias: {emp.preferred_name}</div>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Role */}
                    <td className="py-3.5 px-4">
                      {getRoleBadge(emp.role)}
                    </td>

                    {/* Contact */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 text-gray-800 dark:text-gray-200">
                          <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span>{emp.email || '-'}</span>
                        </div>
                        {emp.phone_primary && (
                          <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 text-[11px]">
                            <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span>{emp.phone_primary}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Position */}
                    <td className="py-3.5 px-4 font-medium text-gray-700 dark:text-gray-300">
                      <div>{emp.position || emp.education_field || 'Agent OSS'}</div>
                      {emp.city && (
                        <div className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" />
                          <span>{emp.city}, {emp.country || 'Haiti'}</span>
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      {getStatusBadge(emp.status)}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            const fullUrl = formLinkService.generateFullUrl(emp);
                            navigator.clipboard.writeText(fullUrl);
                            setSuccessToast(`Lien copié: ${fullUrl}`);
                            setTimeout(() => setSuccessToast(null), 3000);
                          }}
                          className="p-1.5 text-gray-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-colors cursor-pointer"
                          title="Copier le lien formulaire complet (https://overseadatabase.netlify.app/completeform/nom=prenom)"
                        >
                          <Link2 className="w-4 h-4 text-[#FC9905]" />
                        </button>

                        <button
                          onClick={() => handleOpenDetail(emp)}
                          className="p-1.5 text-gray-500 hover:text-[#110195] dark:hover:text-[#FC9905] hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
                          title="Voir détails"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleOpenEdit(emp)}
                          className="p-1.5 text-gray-500 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors cursor-pointer"
                          title="Modifier"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => {
                            setSelectedEmployee(emp);
                            setIsAddProjectOpen(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-[#110195] dark:hover:text-[#FC9905] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors cursor-pointer"
                          title="Associer à un projet"
                        >
                          <Briefcase className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleOpenDelete(emp)}
                          className="p-1.5 text-gray-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* OFFICIAL EMPLOYEE DETAILS MODAL */}
      {isDetailModalOpen && selectedEmployee && (
        <EmployeeDetailsModal
          user={selectedEmployee}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedEmployee(null);
          }}
        />
      )}

      {/* OFFICIAL EMPLOYEE FORM MODAL (ADD) */}
      <EmployeeFormModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setSelectedEmployee(null);
        }}
        onSave={handleSaveEmployee}
        title="Add Employee"
      />

      {/* OFFICIAL EMPLOYEE FORM MODAL (EDIT) */}
      <EmployeeFormModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedEmployee(null);
        }}
        onSave={handleSaveEmployee}
        initialData={selectedEmployee}
        title="Edit Employee"
      />

      {/* OFFICIAL REGISTER DELETE CONFIRM MODAL */}
      <RegisterDeleteConfirmModal
        isOpen={isDeleteModalOpen}
        user={selectedEmployee}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setSelectedEmployee(null);
        }}
        onConfirm={handleDeleteEmployee}
        loading={deleteLoading}
      />

      {/* ADD DOCUMENT MODAL */}
      {isAddDocumentOpen && (
        <AddDocumentModal
          isOpen={isAddDocumentOpen}
          onClose={() => setIsAddDocumentOpen(false)}
          onSuccess={() => {
            setSuccessToast('Document téléversé et enregistré avec succès !');
            setTimeout(() => setSuccessToast(null), 5000);
          }}
        />
      )}

      {/* ADD PROJECT MODAL */}
      {isAddProjectOpen && (
        <AddProjectModal
          isOpen={isAddProjectOpen}
          onClose={() => {
            setIsAddProjectOpen(false);
            setSelectedEmployee(null);
          }}
          onSuccess={() => {
            setSuccessToast('Projet assigné et enregistré avec succès !');
            setTimeout(() => setSuccessToast(null), 5000);
            fetchEmployees();
          }}
          employeeId={selectedEmployee?.id}
          employeeName={
            selectedEmployee
              ? `${selectedEmployee.first_name || ''} ${selectedEmployee.last_name || ''}`.trim()
              : undefined
          }
          onCreateNewProject={(empId, empName) => {
            setIsAddProjectOpen(false);
            setCreateProjectModal({ employeeId: empId, employeeName: empName });
            setPinModalOpen(true);
          }}
        />
      )}

      {/* CODE PIN DE SÉCURITÉ POUR CRÉER UN NOUVEAU PROJET */}
      {pinModalOpen && (
        <ProjectPinActionModal
          action="add"
          isFr={language === 'FR'}
          onSuccess={(user) => {
            setVerifiedUser(user);
            setPinModalOpen(false);
            setProjectFormOpen(true);
          }}
          onCancel={() => {
            setPinModalOpen(false);
            setCreateProjectModal(null);
            setSelectedEmployee(null);
          }}
        />
      )}

      {/* FORMULAIRE COMPLET DE PROJET (SHARED AVEC PROJECTDIRECTORY) */}
      {projectFormOpen && (
        <ProjectFormModal
          isOpen={true}
          onClose={() => {
            setProjectFormOpen(false);
            setCreateProjectModal(null);
            setSelectedEmployee(null);
          }}
          onSuccess={() => {
            setProjectFormOpen(false);
            setCreateProjectModal(null);
            setSelectedEmployee(null);
            setSuccessToast(
              language === 'FR'
                ? 'Nouveau projet créé et assigné avec succès !'
                : 'New project created and assigned successfully!'
            );
            setTimeout(() => setSuccessToast(null), 5000);
            fetchEmployees();
          }}
          editingProject={null}
          defaultEmployeeId={createProjectModal?.employeeId || selectedEmployee?.id}
          initialAgentName={createProjectModal?.employeeName}
          verifiedUser={verifiedUser}
          isFr={language === 'FR'}
        />
      )}
    </div>
  );
}
