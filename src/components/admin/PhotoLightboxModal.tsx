// src/components/admin/PhotoLightboxModal.tsx
import React, { useEffect, useState } from 'react';
import { X, Download, ZoomIn, Loader2 } from 'lucide-react';
import { getCroppedPortraitBlob } from '../../utils/photoCrop';

interface PhotoLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  title?: string;
  downloadFileName?: string;
}

export default function PhotoLightboxModal({
  isOpen,
  onClose,
  imageUrl,
  title = 'Photo de l’employé',
  downloadFileName = 'photo_employee.jpg',
}: PhotoLightboxModalProps) {
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !imageUrl) return null;

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setDownloading(true);
    try {
      const isIdCard =
        downloadFileName.toLowerCase().includes('id') ||
        title.toLowerCase().includes('identité') ||
        title.toLowerCase().includes('cin') ||
        title.toLowerCase().includes('nif');

      let blob: Blob | null = null;
      if (!isIdCard) {
        blob = await getCroppedPortraitBlob(imageUrl, 0.8, 800, 1000);
      }

      if (!blob) {
        const res = await fetch(imageUrl);
        if (res.ok) {
          blob = await res.blob();
        }
      }

      if (blob) {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = downloadFileName.endsWith('.jpg') || downloadFileName.endsWith('.png') || downloadFileName.endsWith('.jpeg')
          ? downloadFileName
          : `${downloadFileName}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } else {
        const link = document.createElement('a');
        link.href = imageUrl;
        link.target = '_blank';
        link.download = downloadFileName;
        link.click();
      }
    } catch (err) {
      console.warn('Direct blob download failed, falling back to window.open', err);
      const link = document.createElement('a');
      link.href = imageUrl;
      link.target = '_blank';
      link.download = downloadFileName;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative max-w-2xl w-full bg-white dark:bg-gray-900 rounded-3xl overflow-hidden shadow-2xl border border-white/20 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/80">
          <div className="flex items-center gap-2">
            <ZoomIn className="w-5 h-5 text-[#FC9905]" />
            <h3 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white truncate">
              {title}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#110195] hover:bg-blue-900 text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
              title="Télécharger la photo"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#FC9905]" />
              )}
              <span>{downloading ? 'Téléchargement...' : 'Télécharger'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-200 dark:hover:bg-gray-800 transition-all cursor-pointer"
              title="Fermer (Échap)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Image Container */}
        <div className="relative flex-1 flex items-center justify-center p-4 sm:p-6 bg-gray-950 overflow-auto">
          <img
            src={imageUrl}
            alt={title}
            className="max-h-[65vh] max-w-full object-contain rounded-xl shadow-lg border border-white/10 select-none"
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-500 bg-gray-50 dark:bg-gray-900">
          <span>Cliquez en dehors de l'image ou sur la croix pour fermer</span>
          <button
            type="button"
            onClick={handleDownload}
            className="text-[#110195] dark:text-[#FC9905] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Enregistrer le fichier</span>
          </button>
        </div>
      </div>
    </div>
  );
}
