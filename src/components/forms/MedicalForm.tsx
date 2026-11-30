// src/components/forms/MedicalForm.tsx
import React, { useState, useEffect } from 'react';
import { HeartPulse, ShieldCheck, AlertCircle, Lock, Droplet, Phone, User, FileText, CheckCircle2 } from 'lucide-react';
import { UserInformation } from '../../types/userInformation';

export interface MedicalFormData {
  chronic_illness: string;
  allergies: string;
  smell_intolerance: string;
  under_medication: string;
  blood_type: string;
  emergency_medical_contact_name: string;
  emergency_medical_contact_phone: string;
  emergency_medical_contact_relation: string;
  medical_notes: string;
}

interface MedicalFormProps {
  initialData: UserInformation;
  onSubmit: (formData: MedicalFormData) => void;
  loading?: boolean;
}

export function MedicalForm({ initialData, onSubmit, loading = false }: MedicalFormProps) {
  const [formData, setFormData] = useState<MedicalFormData>({
    chronic_illness: initialData.chronic_illness || initialData.medical_conditions || '',
    allergies: initialData.allergies || '',
    smell_intolerance: initialData.smell_intolerance || '',
    under_medication: initialData.under_medication || initialData.medications || '',
    blood_type: initialData.blood_type || '',
    emergency_medical_contact_name: initialData.emergency_medical_contact_name || initialData.emergency_contact_name || '',
    emergency_medical_contact_phone: initialData.emergency_medical_contact_phone || initialData.emergency_contact_phone || '',
    emergency_medical_contact_relation: initialData.emergency_medical_contact_relation || initialData.emergency_contact_relationship || '',
    medical_notes: initialData.medical_notes || '',
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Re-sync form state if a different employee is selected
  useEffect(() => {
    setFormData({
      chronic_illness: initialData.chronic_illness || initialData.medical_conditions || '',
      allergies: initialData.allergies || '',
      smell_intolerance: initialData.smell_intolerance || '',
      under_medication: initialData.under_medication || initialData.medications || '',
      blood_type: initialData.blood_type || '',
      emergency_medical_contact_name: initialData.emergency_medical_contact_name || initialData.emergency_contact_name || '',
      emergency_medical_contact_phone: initialData.emergency_medical_contact_phone || initialData.emergency_contact_phone || '',
      emergency_medical_contact_relation: initialData.emergency_medical_contact_relation || initialData.emergency_contact_relationship || '',
      medical_notes: initialData.medical_notes || '',
    });
    setFormErrors({});
  }, [initialData.id]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Minor validation: if fields are completely empty, allow default 'None' or require minimal info
    const errors: Record<string, string> = {};

    if (formData.emergency_medical_contact_phone && !/^[0-9+\s\-().]+$/.test(formData.emergency_medical_contact_phone)) {
      errors.emergency_medical_contact_phone = 'Format de téléphone invalide (chiffres uniquement).';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    // Pass data up to trigger PIN modal
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#110195]/15 bg-gradient-to-r from-[#110195]/[0.05] via-white/80 to-[#FC9905]/[0.05] backdrop-blur-md p-5 sm:p-6 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#110195] to-[#2515B2] text-white shadow-md shadow-indigo-950/20">
            <HeartPulse className="h-6 w-6 text-[#FC9905]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#110195] dark:text-white">
                Medical & Health Information
              </h2>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/60">
                Confidentiel
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Ces renseignements de santé sont strictement confidentiels et protégés par code PIN. Ils permettent à l'entreprise d'assurer la sécurité et l'assistance médicale de l'employé en cas de besoin.
            </p>
          </div>
        </div>
      </div>

      {/* Core Medical Questionnaire (Fields originally from /form) */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-gray-800">
          <HeartPulse className="w-4 h-4 text-[#110195]" />
          <h3 className="text-sm font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
            Questionnaire de Santé Principal
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Chronic Illness */}
          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200">
              Maladies Chroniques / Chronic Illness (ou 'None')
            </label>
            <textarea
              name="chronic_illness"
              value={formData.chronic_illness}
              onChange={handleChange}
              rows={3}
              maxLength={300}
              placeholder="List any chronic illness or 'None'"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] focus:border-transparent outline-none transition-all shadow-xs resize-none placeholder:text-gray-400"
            />
          </div>

          {/* Allergies */}
          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200">
              Allergies connues / Allergies (ou 'None')
            </label>
            <textarea
              name="allergies"
              value={formData.allergies}
              onChange={handleChange}
              rows={3}
              maxLength={300}
              placeholder="List any known allergies or 'None'"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] focus:border-transparent outline-none transition-all shadow-xs resize-none placeholder:text-gray-400"
            />
          </div>

          {/* Smell Intolerance */}
          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200">
              Intolérances aux odeurs / Smell Intolerance (ou 'None')
            </label>
            <textarea
              name="smell_intolerance"
              value={formData.smell_intolerance}
              onChange={handleChange}
              rows={3}
              maxLength={300}
              placeholder="List any smell intolerances or 'None'"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] focus:border-transparent outline-none transition-all shadow-xs resize-none placeholder:text-gray-400"
            />
          </div>

          {/* Under Medication */}
          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200">
              Traitements en cours / Under Medication (ou 'None')
            </label>
            <textarea
              name="under_medication"
              value={formData.under_medication}
              onChange={handleChange}
              rows={3}
              maxLength={300}
              placeholder="Specify medications currently taken or 'None'"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] focus:border-transparent outline-none transition-all shadow-xs resize-none placeholder:text-gray-400"
            />
          </div>
        </div>
      </div>

      {/* Blood Group & Additional Medical Data */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-gray-800">
          <Droplet className="w-4 h-4 text-red-600" />
          <h3 className="text-sm font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
            Groupe Sanguin & Contact d'Urgence Médicale
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {/* Blood Type */}
          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200">
              Groupe Sanguin
            </label>
            <div className="relative">
              <select
                name="blood_type"
                value={formData.blood_type}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] focus:border-transparent outline-none transition-all shadow-xs cursor-pointer"
              >
                <option value="">-- Non spécifié --</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
            </div>
          </div>

          {/* Emergency Medical Contact Name */}
          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200">
              Contact d'Urgence (Nom)
            </label>
            <input
              type="text"
              name="emergency_medical_contact_name"
              value={formData.emergency_medical_contact_name}
              onChange={handleChange}
              placeholder="ex: Marie Dupont"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] focus:border-transparent outline-none transition-all shadow-xs placeholder:text-gray-400"
            />
          </div>

          {/* Emergency Medical Contact Phone */}
          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200">
              Contact d'Urgence (Téléphone)
            </label>
            <input
              type="text"
              name="emergency_medical_contact_phone"
              value={formData.emergency_medical_contact_phone}
              onChange={handleChange}
              placeholder="ex: +509 3700 0000"
              className={`w-full px-3.5 py-2.5 rounded-xl border ${
                formErrors.emergency_medical_contact_phone
                  ? 'border-red-400 focus:ring-red-400'
                  : 'border-gray-300 dark:border-gray-700 focus:ring-[#FC9905]'
              } bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white text-sm focus:border-transparent outline-none transition-all shadow-xs placeholder:text-gray-400`}
            />
            {formErrors.emergency_medical_contact_phone && (
              <p className="text-[11px] text-red-500 font-medium">
                {formErrors.emergency_medical_contact_phone}
              </p>
            )}
          </div>

          {/* Emergency Medical Contact Relation */}
          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200">
              Lien de parenté / Relation
            </label>
            <input
              type="text"
              name="emergency_medical_contact_relation"
              value={formData.emergency_medical_contact_relation}
              onChange={handleChange}
              placeholder="ex: Époux, Mère, Frère"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] focus:border-transparent outline-none transition-all shadow-xs placeholder:text-gray-400"
            />
          </div>
        </div>

        {/* Medical Notes / Physician Details */}
        <div className="space-y-1.5 pt-2">
          <label className="block text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200">
            Notes Médicales Complémentaires (Médecin traitant, consignes spéciales)
          </label>
          <textarea
            name="medical_notes"
            value={formData.medical_notes}
            onChange={handleChange}
            rows={2}
            maxLength={500}
            placeholder="Informations supplémentaires utiles en cas d'intervention médicale..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] focus:border-transparent outline-none transition-all shadow-xs resize-none placeholder:text-gray-400"
          />
        </div>
      </div>

      {/* Submit Section with PIN Note */}
      <div className="pt-4 border-t border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <Lock className="w-4 h-4 text-[#FC9905] shrink-0" />
          <span>La validation par Code PIN est obligatoire pour enregistrer les modifications.</span>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-[#FC9905] to-[#f28e00] hover:from-[#e68a00] hover:to-[#db8200] text-white font-bold text-sm shadow-md shadow-amber-500/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>SUBMIT MEDICAL INFORMATION</span>
        </button>
      </div>
    </form>
  );
}

export default MedicalForm;
