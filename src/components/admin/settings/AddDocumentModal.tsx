// src/components/admin/settings/AddDocumentModal.tsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Upload, FileText, Loader2, AlertCircle } from 'lucide-react';
import { supabase } from '../../../services/supabase';
import { EmployeeSelector } from '../../forms/EmployeeSelector';

interface AddDocumentModalProps {
  isOpen?: boolean;
  onClose: () => void;
  onSuccess: () => void;
  defaultEmployeeId?: string | null;
}

export function AddDocumentModal({
  isOpen = true,
  onClose,
  onSuccess,
  defaultEmployeeId,
}: AddDocumentModalProps) {
  const [employeeId, setEmployeeId] = useState<string | null>(defaultEmployeeId || null);
  const [documentType, setDocumentType] = useState('Autre');
  const [documentName, setDocumentName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileType, setFileType] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Récupération de l'admin connecté
  const [adminId, setAdminId] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string>('');

  useEffect(() => {
    const fetchAdmin = async () => {
      try {
        // 1. Récupérer l'email stocké en session (admin_email ou session oversea_admin_session)
        let email = sessionStorage.getItem('admin_email') || localStorage.getItem('admin_email');
        if (!email) {
          const sessionRaw = sessionStorage.getItem('oversea_admin_session') || localStorage.getItem('oversea_admin_session');
          if (sessionRaw) {
            try {
              const parsed = JSON.parse(sessionRaw);
              email = parsed.email || '';
            } catch {
              // ignore
            }
          }
        }

        if (email) {
          setAdminEmail(email);
          // 2. Récupérer l'UUID depuis la table admins
          const { data, error: adminErr } = await supabase
            .from('admins')
            .select('id')
            .eq('email', email)
            .maybeSingle();

          if (data && data.id) {
            // S'assurer qu'il s'agit bien d'un format UUID valide avant de l'assigner
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.id);
            if (isUuid) {
              setAdminId(data.id);
            }
          }
        }
      } catch (err) {
        console.warn('Impossible de récupérer l’identifiant admin:', err);
      }
    };
    fetchAdmin();
  }, []);

  // Verrouiller le scroll d'arrière-plan et gérer Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setFileType(f.type || '');
      if (!documentName) {
        setDocumentName(f.name);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation uniquement sur les 2 champs obligatoires
    if (!employeeId) {
      setError('Veuillez sélectionner un employé');
      return;
    }
    if (!file) {
      setError('Veuillez sélectionner un fichier');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 1. Upload du fichier dans Supabase Storage (tentative user-documents puis fallback agent-documents)
      const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${employeeId}/${Date.now()}_${cleanFileName}`;

      let uploadBucket = 'user-documents';
      let { error: uploadError } = await supabase.storage
        .from('user-documents')
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        // Fallback vers agent-documents si le premier bucket n'est pas accessible
        const { error: fallbackUploadErr } = await supabase.storage
          .from('agent-documents')
          .upload(filePath, file, { upsert: true });

        if (fallbackUploadErr) {
          throw new Error(`Échec du téléversement du fichier : ${uploadError.message}`);
        }
        uploadBucket = 'agent-documents';
      }

      // 2. Récupérer l'URL publique
      const { data: urlData } = supabase.storage
        .from(uploadBucket)
        .getPublicUrl(filePath);

      const publicUrl = urlData?.publicUrl || filePath;

      // 3. Insérer dans user_documents avec les BONS noms de colonnes et valeurs par défaut
      const insertPayload: Record<string, any> = {
        user_information_id: employeeId,
        document_type: documentType || 'Autre',
        document_name: documentName || file.name || 'Document',
        file_url: publicUrl,
        file_size: file.size || 0,
        file_type: fileType || file.type || 'application/octet-stream',
        issue_date: issueDate || null,
        expiry_date: expiryDate || null,
        is_verified: isVerified || false,
        verified_by: isVerified && adminId ? adminId : null,
        verified_at: isVerified ? new Date().toISOString() : null,
        notes: notes || null,
        uploaded_by: adminId || null,
      };

      const { error: insertError } = await supabase
        .from('user_documents')
        .insert(insertPayload);

      if (insertError) {
        // Si une contrainte ou colonne pose problème (ex: document_url vs file_url ou champ admin non-UUID)
        console.warn('Erreur insertion standard user_documents, tentative d’adaptation:', insertError);

        // Si l'erreur est liée à uploaded_by ou verified_by
        if (insertError.message?.includes('verified_by') || insertError.message?.includes('uploaded_by')) {
          delete insertPayload.verified_by;
          delete insertPayload.uploaded_by;
          const { error: retryErr } = await supabase.from('user_documents').insert(insertPayload);
          if (retryErr) throw retryErr;
        } else {
          throw insertError;
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Erreur upload document:', err);
      setError(err.message || 'Erreur lors de l\'ajout du document');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden">
      {/* Backdrop sombre flouté */}
      <div 
        className="fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Boîte de dialogue modale centrée */}
      <div 
        className="relative w-full max-w-2xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col z-10 animate-in fade-in zoom-in-95 duration-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête fixe */}
        <div className="flex justify-between items-center p-5 sm:p-6 pb-4 border-b border-gray-100 dark:border-gray-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FC9905]/15 flex items-center justify-center text-[#FC9905]">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#110195] dark:text-white">
                Ajouter un document
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                Téléversez un document pour un employé
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 transition-colors cursor-pointer"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulaire complet avec corps défilant et boutons d'action fixes */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
            {/* Dropdown employé avec recherche en direct */}
            <EmployeeSelector
              onSelect={(id) => setEmployeeId(id)}
              selectedId={employeeId}
              required
              anonymized={false}
              filterMedical={false}
              title="1. Sélectionner l'employé"
              subtitle="Recherchez et choisissez l'employé à qui rattacher ce document"
            />

            {/* Type de document - OPTIONNEL */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Type de document <span className="text-gray-400 text-xs">(optionnel - défaut 'Autre')</span>
              </label>
              <select
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="w-full px-4 py-2.5 sm:py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none cursor-pointer text-sm"
              >
                <option value="Autre">Autre</option>
                <option value="Contrat">Contrat</option>
                <option value="Carte d'identité">Carte d'identité</option>
                <option value="Passeport">Passeport</option>
                <option value="Diplôme">Diplôme</option>
                <option value="CV">CV</option>
                <option value="Certificat médical">Certificat médical</option>
                <option value="Fiche de paie">Fiche de paie</option>
                <option value="Permis de conduire">Permis de conduire</option>
              </select>
            </div>

            {/* Nom du document - OPTIONNEL */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Nom du document <span className="text-gray-400 text-xs">(optionnel - défaut : nom du fichier)</span>
              </label>
              <input
                type="text"
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                placeholder="Ex: Contrat_Achely_Chery.pdf (laisser vide pour utiliser le nom du fichier)"
                className="w-full px-4 py-2.5 sm:py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-[#FC9905] outline-none text-sm"
              />
            </div>

            {/* Fichier - OBLIGATOIRE */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Fichier <span className="text-red-500 font-bold">*</span>
              </label>
              <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-200 dark:border-gray-700">
                <Upload className="w-5 h-5 text-gray-400 shrink-0" />
                <input
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.jpg,.jpeg,.png,.docx,.doc"
                  className="w-full text-sm text-gray-700 dark:text-gray-300 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#110195] file:text-white hover:file:bg-[#1a02d4] file:cursor-pointer cursor-pointer"
                />
              </div>
              {file && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                  ✓ {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                </p>
              )}
            </div>

            {/* Dates - OPTIONNEL */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Date d'émission <span className="text-gray-400 text-xs">(optionnel)</span>
                </label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full px-4 py-2.5 sm:py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Date d'expiration <span className="text-gray-400 text-xs">(optionnel)</span>
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full px-4 py-2.5 sm:py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none text-sm"
                />
              </div>
            </div>

            {/* Vérification - OPTIONNEL */}
            <div className="flex items-center gap-3 p-3.5 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-200 dark:border-gray-700">
              <input
                type="checkbox"
                id="isVerified"
                checked={isVerified}
                onChange={(e) => setIsVerified(e.target.checked)}
                className="w-4 h-4 accent-[#FC9905] cursor-pointer"
              />
              <label htmlFor="isVerified" className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                Document vérifié
              </label>
            </div>

            {/* Message informatif si vérifié */}
            {isVerified && (
              <div className="text-sm text-gray-600 dark:text-gray-300 italic p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-900">
                ℹ️ Ce document sera marqué comme vérifié par vous {adminEmail ? `(${adminEmail})` : ''}
              </div>
            )}

            {/* Notes - OPTIONNEL */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Notes <span className="text-gray-400 text-xs">(optionnel)</span>
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Ajoutez des notes si nécessaire..."
                className="w-full px-4 py-2.5 sm:py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-[#FC9905] outline-none resize-none text-sm"
              />
            </div>

            {error && (
              <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-sm text-red-600 dark:text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Boutons d'actions fixes en bas */}
          <div className="p-5 sm:p-6 pt-3.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/60 flex gap-3 shrink-0 rounded-b-3xl">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-3 rounded-xl font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 rounded-xl font-bold text-white bg-[#FC9905] hover:bg-[#e68a00] transition-colors shadow-md shadow-amber-500/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Upload en cours...</span>
                </>
              ) : (
                'Ajouter le document'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default AddDocumentModal;
