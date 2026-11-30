// src/pages/FormMedical.tsx
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import { userInformationService } from '../services/userInformationService';
import { EmployeeSelector, anonymizeName } from '../components/forms/EmployeeSelector';
import { MedicalForm, MedicalFormData } from '../components/forms/MedicalForm';
import { MedicalPinModal } from '../components/ui/MedicalPinModal';
import { UserInformation } from '../types/userInformation';
import { HeartPulse, CheckCircle2, AlertCircle, RefreshCw, ShieldAlert } from 'lucide-react';

export default function FormMedical() {
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [employeeData, setEmployeeData] = useState<UserInformation | null>(null);
  const [loadingEmployee, setLoadingEmployee] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pendingData, setPendingData] = useState<MedicalFormData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectorKey, setSelectorKey] = useState<number>(0);

  const handleEmployeeSelect = async (id: string, initialSummary: UserInformation) => {
    setSelectedEmployeeId(id);
    setSuccessMessage(null);
    setErrorMessage(null);
    setLoadingEmployee(true);

    try {
      // Fetch the full record from user_information to ensure all medical fields are up-to-date
      const { data, error } = await supabase
        .from('user_information')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        console.error('Error fetching full employee record:', error);
        setEmployeeData(initialSummary);
      } else {
        setEmployeeData(data as UserInformation);
      }
    } catch (err: any) {
      console.error('Fetch exception:', err);
      setEmployeeData(initialSummary);
    } finally {
      setLoadingEmployee(false);
    }
  };

  const handleMedicalSubmit = (formData: MedicalFormData) => {
    setPendingData(formData);
    setShowPinModal(true);
  };

  const handlePinSuccess = async (verifiedPin: string) => {
    setShowPinModal(false);
    if (!selectedEmployeeId || !pendingData) return;

    setSubmitting(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const updated = await userInformationService.updateMedicalInfo(
        selectedEmployeeId,
        pendingData
      );

      const maskedTarget = anonymizeName(updated.first_name, updated.last_name);
      setSuccessMessage(
        `Informations médicales de ${maskedTarget} enregistrées avec succès. Ce dossier est désormais complété.`
      );
      setPendingData(null);
      setSelectedEmployeeId(null);
      setEmployeeData(null);

      // Recharger la liste des employés pour exclure immédiatement celui qui vient d'être complété
      setSelectorKey((k) => k + 1);

      // Scroll smoothly to top of the content
      window.scrollTo({ top: 120, behavior: 'smooth' });
    } catch (err: any) {
      console.error('Error updating medical info:', err);
      setErrorMessage(
        `Erreur lors de la mise à jour: ${err.message || 'Vérifiez les autorisations de la base de données.'}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6FB] dark:bg-[#0B0F19] text-gray-900 dark:text-gray-100 transition-colors duration-200">
      {/* Top Banner & Header */}
      <div className="w-full bg-white dark:bg-[#1E293B] shadow-xs">
        <div className="relative">
          <img
            src="/header.png"
            alt="Oversea ClockIn Application Header"
            className="block h-auto w-full object-contain"
          />
          {/* Dual Brand Accent Line */}
          <div className="flex h-1.5 w-full">
            <div className="w-[65%] bg-[#110195]" />
            <div className="flex-1 bg-[#FC9905]" />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Title & Intro */}
        <div className="bg-white/90 dark:bg-[#1E293B]/90 backdrop-blur-md rounded-3xl border border-gray-200/80 dark:border-gray-700/80 p-6 sm:p-8 shadow-sm mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2B19BF] text-white flex items-center justify-center shadow-md shadow-indigo-950/20">
                  <HeartPulse className="w-6 h-6 text-[#FC9905]" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#110195] dark:text-[#FC9905]">
                    Oversea Staffing Solutions
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
                    Medical Information Form
                  </h1>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 max-w-2xl leading-relaxed">
                Formulaire dédié au recueil et à l'actualisation des données médicales des employés.
                Veuillez d'abord sélectionner l'employé concerné dans la liste ci-dessous.
              </p>
            </div>
          </div>
        </div>

        {/* Alerts / Feedback */}
        <AnimatePresence>
          {successMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-start gap-3 shadow-xs"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold">Mise à jour réussie</p>
                <p className="text-xs mt-0.5">{successMessage}</p>
              </div>
            </motion.div>
          )}

          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 flex items-start gap-3 shadow-xs"
            >
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold">Erreur</p>
                <p className="text-xs mt-0.5">{errorMessage}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* STEP 1: Employee Selection */}
        <div className="bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md rounded-3xl border border-gray-200/80 dark:border-gray-700/80 p-6 sm:p-8 shadow-sm mb-6">
          <EmployeeSelector
            key={selectorKey}
            selectedId={selectedEmployeeId}
            onSelect={handleEmployeeSelect}
          />
        </div>

        {/* STEP 2: Medical Form (Rendered once employee is selected) */}
        {loadingEmployee && (
          <div className="bg-white/90 dark:bg-[#1E293B]/90 backdrop-blur-md rounded-3xl border border-gray-200/80 dark:border-gray-700/80 p-12 text-center shadow-sm">
            <RefreshCw className="w-8 h-8 text-[#110195] dark:text-[#FC9905] animate-spin mx-auto mb-3" />
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              Chargement du dossier médical de l'employé...
            </p>
          </div>
        )}

        {!loadingEmployee && selectedEmployeeId && employeeData && (
          <div className="bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md rounded-3xl border border-gray-200/80 dark:border-gray-700/80 p-6 sm:p-8 shadow-sm mb-12">
            <MedicalForm
              initialData={employeeData}
              onSubmit={handleMedicalSubmit}
              loading={submitting}
            />
          </div>
        )}

        {!loadingEmployee && !selectedEmployeeId && (
          <div className="rounded-3xl border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center bg-white/40 dark:bg-gray-800/40">
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
              Veuillez sélectionner un employé ci-dessus pour afficher et modifier ses informations médicales.
            </p>
          </div>
        )}

        {/* STEP 3: Medical PIN Modal */}
        <MedicalPinModal
          isOpen={showPinModal}
          onClose={() => setShowPinModal(false)}
          onSuccess={handlePinSuccess}
          title="Validation Médicale - Code PIN"
          description={`Veuillez entrer le code PIN pour enregistrer les données médicales de ${anonymizeName(employeeData?.first_name, employeeData?.last_name)}.`}
        />
      </div>
    </div>
  );
}
