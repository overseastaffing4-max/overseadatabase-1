import React, { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, updateDoc, doc, deleteDoc, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { Loader2, Plus, Edit2, Trash2, X, KeyRound, Lock, Key, Check, AlertCircle } from 'lucide-react';
import { ensureDefaultCredentials } from './utils/seedCredentials';
import { MESSAGES } from './utils/messages';
import { getUserFriendlyErrorMessage } from './utils/errorHandler';

export default function AdminCredentials() {
  const [credentials, setCredentials] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ nameUser: '', pinCode: '', role: 'Admin' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Change PIN modal state
  const [isChangePinModalOpen, setIsChangePinModalOpen] = useState(false);
  const [changePinData, setChangePinData] = useState({ oldPin: '', newPin: '', confirmPin: '' });
  const [changePinError, setChangePinError] = useState('');
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    initAndFetch();
  }, []);

  const initAndFetch = async () => {
    await ensureDefaultCredentials();
    fetchCredentials();
  };

  const fetchCredentials = async () => {
    setIsLoading(true);
    try {
      const snap = await getDocs(collection(db, 'credentials'));
      setCredentials(snap.docs.map(d => ({ ...d.data(), id: d.id })));
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenModal = (cred?: any, defaultRole: string = 'Admin') => {
    if (cred && cred.id) {
      setEditingId(cred.id);
      setFormData({ 
        nameUser: cred.nameUser || cred.name || '', 
        pinCode: cred.pinCode || cred.pin || '',
        role: cred.role || 'Admin'
      });
    } else {
      setEditingId(null);
      setFormData({ nameUser: '', pinCode: '', role: defaultRole });
    }
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = async () => {
    if (!deleteConfirmId) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'credentials', deleteConfirmId));
      setDeleteConfirmId(null);
      fetchCredentials();
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingId) {
        // Update both name and role when editing
        await updateDoc(doc(db, 'credentials', editingId), {
          nameUser: formData.nameUser.trim(),
          name: formData.nameUser.trim(),
          role: formData.role || 'Admin',
          updatedAt: new Date().toISOString()
        });
      } else {
        const payload = {
          nameUser: formData.nameUser.trim(),
          name: formData.nameUser.trim(),
          pinCode: formData.pinCode.trim(),
          pin: formData.pinCode.trim(),
          role: formData.role || 'Admin',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await addDoc(collection(db, 'credentials'), payload);
      }
      setIsModalOpen(false);
      fetchCredentials();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePinError('');

    const oldP = changePinData.oldPin.trim();
    const newP = changePinData.newPin.trim();
    const confP = changePinData.confirmPin.trim();

    if (oldP.length !== 6 || newP.length !== 6 || confP.length !== 6) {
      setChangePinError(MESSAGES.VALIDATION.PIN_SIX_DIGITS);
      return;
    }
    if (newP !== confP) {
      setChangePinError(MESSAGES.ERROR.PIN_MISMATCH);
      return;
    }

    setIsChangingPin(true);
    try {
      const credsRef = collection(db, 'credentials');
      const q1 = query(credsRef, where('pinCode', '==', oldP));
      const snap1 = await getDocs(q1);

      let targetId: string | null = null;
      let targetName = 'Admin';

      if (!snap1.empty) {
        targetId = snap1.docs[0].id;
        targetName = snap1.docs[0].data().nameUser || targetName;
      } else {
        const q2 = query(credsRef, where('pin', '==', oldP));
        const snap2 = await getDocs(q2);
        if (!snap2.empty) {
          targetId = snap2.docs[0].id;
          targetName = snap2.docs[0].data().nameUser || targetName;
        }
      }

      if (!targetId) {
        setChangePinError(MESSAGES.ERROR.OLD_PIN_INCORRECT);
        setIsChangingPin(false);
        return;
      }

      await updateDoc(doc(db, 'credentials', targetId), {
        pinCode: newP,
        pin: newP,
        updatedAt: new Date().toISOString()
      });

      setSuccessMessage(`Code PIN de ${targetName} modifié avec succès !`);
      setIsChangePinModalOpen(false);
      setChangePinData({ oldPin: '', newPin: '', confirmPin: '' });
      fetchCredentials();
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err: any) {
      setChangePinError(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.PIN_UPDATE_ERROR));
    } finally {
      setIsChangingPin(false);
    }
  };

  return (
    <div className="space-y-6">
      {successMessage && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-2">
          <Check className="w-5 h-5" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Gestion des Codes PIN</h2>
          <p className="text-gray-500 dark:text-gray-400">Gérez les accès par code PIN pour l'édition et l'administration.</p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => {
              setChangePinData({ oldPin: '', newPin: '', confirmPin: '' });
              setChangePinError('');
              setIsChangePinModalOpen(true);
            }} 
            className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-sm cursor-pointer shadow-sm"
          >
            <KeyRound className="w-4 h-4" /> Changer un PIN
          </button>
          <button 
            onClick={() => handleOpenModal(undefined, 'Admin')} 
            className="bg-[#110195] hover:bg-blue-800 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-sm cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add User
          </button>
          <button 
            onClick={() => handleOpenModal(undefined, 'Member')} 
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-sm cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Member
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" /></div>
      ) : (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
              <tr>
                <th className="px-6 py-3 font-medium">Nom de l'Utilisateur</th>
                <th className="px-6 py-3 font-medium">Rôle</th>
                <th className="px-6 py-3 font-medium">Code PIN</th>
                <th className="px-6 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {credentials.map(c => (
                <tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <td className="px-6 py-4 font-medium">{c.nameUser || c.name}</td>
                  <td className="px-6 py-4 font-semibold text-xs text-blue-600 dark:text-blue-400">{c.role || 'Admin'}</td>
                  <td className="px-6 py-4 font-mono font-semibold">{c.pinCode || c.pin}</td>
                  <td className="px-6 py-4 text-right flex items-center justify-end gap-2">
                    <button onClick={() => handleOpenModal(c)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg dark:text-blue-400 dark:hover:bg-blue-900/30 cursor-pointer" title="Modifier"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => handleDelete(c.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg dark:text-red-400 dark:hover:bg-red-900/30 cursor-pointer" title="Supprimer"><Trash2 className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
              {credentials.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-gray-500">Aucun accès défini.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Change PIN Modal */}
      {isChangePinModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-xl w-full max-w-md p-6 relative">
            <button onClick={() => setIsChangePinModalOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold mb-4 dark:text-white flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-amber-500" />
              Changer de Code PIN
            </h3>
            {changePinError && (
              <div className="p-3 mb-4 rounded-xl bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{changePinError}</span>
              </div>
            )}
            <form onSubmit={handleChangePinSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 dark:text-gray-300">Ancien Code PIN (Actuel) *</label>
                <input required type="text" pattern="[0-9]{6}" maxLength={6} value={changePinData.oldPin} onChange={e => setChangePinData({...changePinData, oldPin: e.target.value.replace(/[^0-9]/g, '')})} placeholder="6 chiffres" className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white font-mono" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 dark:text-gray-300">Nouveau Code PIN *</label>
                <input required type="text" pattern="[0-9]{6}" maxLength={6} value={changePinData.newPin} onChange={e => setChangePinData({...changePinData, newPin: e.target.value.replace(/[^0-9]/g, '')})} placeholder="6 chiffres" className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white font-mono" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 dark:text-gray-300">Confirmer le Nouveau Code PIN *</label>
                <input required type="text" pattern="[0-9]{6}" maxLength={6} value={changePinData.confirmPin} onChange={e => setChangePinData({...changePinData, confirmPin: e.target.value.replace(/[^0-9]/g, '')})} placeholder="6 chiffres identiques" className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white font-mono" />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setIsChangePinModalOpen(false)} className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl">Annuler</button>
                <button type="submit" disabled={isChangingPin || changePinData.oldPin.length !== 6 || changePinData.newPin.length !== 6} className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl flex items-center gap-2 font-bold disabled:opacity-50">
                  {isChangingPin && <Loader2 className="w-4 h-4 animate-spin" />}
                  Modifier le PIN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-xl w-full max-w-md p-6 relative">
            <button onClick={() => setIsModalOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold mb-6 dark:text-white">{editingId ? 'Modifier l\'administrateur' : 'Nouvel administrateur'}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 dark:text-gray-300">Nom de l'utilisateur *</label>
                <input required type="text" value={formData.nameUser} onChange={e => setFormData({...formData, nameUser: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white uppercase" />
              </div>
              {!editingId && (
                <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Code PIN (6 chiffres) *</label>
                  <input required type="text" pattern="[0-9]{6}" maxLength={6} value={formData.pinCode} onChange={e => setFormData({...formData, pinCode: e.target.value.replace(/[^0-9]/g, '')})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white font-mono" />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium mb-1 dark:text-gray-300">Rôle *</label>
                <select 
                  value={formData.role} 
                  onChange={e => setFormData({...formData, role: e.target.value})} 
                  className="w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#110195]"
                >
                  <option value="Member">Member (Add only, no settings, no edits)</option>
                  <option value="Admin">Admin</option>
                  <option value="Super Admin">Super Admin</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl">Annuler</button>
                <button type="submit" disabled={isSubmitting || !formData.nameUser.trim() || (!editingId && formData.pinCode.length !== 6)} className="px-4 py-2 bg-[#110195] text-white rounded-xl flex items-center gap-2 disabled:opacity-50 font-bold">
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? 'Enregistrer' : 'Ajouter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-xl w-full max-w-sm p-6 relative border border-rose-100 dark:border-rose-900/40">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Confirmer la suppression</h3>
                <p className="text-xs text-gray-500">Action irréversible</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
              Êtes-vous sûr de vouloir supprimer cet accès administrateur ?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
