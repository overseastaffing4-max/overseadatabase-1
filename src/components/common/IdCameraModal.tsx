// src/components/common/IdCameraModal.tsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  X,
  RotateCcw,
  Check,
  AlertCircle,
  Upload,
  Loader2,
  RefreshCw,
  Sparkles,
  IdCard,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';

interface IdCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (file: File, previewUrl: string) => void;
  language?: string;
  employeeName?: string;
  initialStream?: MediaStream | null;
  onRequestPermission?: () => Promise<MediaStream | null>;
}

export default function IdCameraModal({
  isOpen,
  onClose,
  onCapture,
  language = 'EN',
  employeeName = 'Employee',
  initialStream = null,
  onRequestPermission,
}: IdCameraModalProps) {
  const isFR = language === 'FR';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState(false);
  const [loadingCamera, setLoadingCamera] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [availableDevices, setAvailableDevices] = useState<MediaDeviceInfo[]>([]);
  const [flashEffect, setFlashEffect] = useState(false);

  // Stop camera stream cleanly
  const stopStream = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      setStream(null);
    }
  }, [stream]);

  // Request & Start camera stream
  const startCamera = useCallback(
    async (explicitUserClick = false) => {
      setLoadingCamera(true);
      setCameraError(null);
      setIsPermissionDenied(false);
      setCapturedImage(null);
      setCapturedBlob(null);

      // Stop any existing stream
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        setStream(null);
      }

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error(
            isFR
              ? "Votre navigateur ne prend pas en charge l'API caméra en direct."
              : 'Your browser does not support live camera access.'
          );
        }

        // List video input devices if supported
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoDevs = devices.filter((d) => d.kind === 'videoinput');
          setAvailableDevices(videoDevs);
        } catch {
          // ignore device listing error
        }

        // Attempt requesting environment (back) camera first
        let mediaStream: MediaStream;
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1920, min: 640 },
              height: { ideal: 1080, min: 480 },
            },
            audio: false,
          });
        } catch (err: any) {
          console.warn('Fallback to basic video constraints:', err);
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        setStream(mediaStream);
        setIsPermissionDenied(false);

        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err: any) {
        console.error('Error starting camera:', err);
        const isDenied =
          err.name === 'NotAllowedError' ||
          err.name === 'PermissionDeniedError' ||
          err.message?.toLowerCase().includes('permission') ||
          err.message?.toLowerCase().includes('denied');

        setIsPermissionDenied(isDenied);

        let msg = isFR
          ? "Impossible d'accéder à la caméra. Cliquez sur 'Demander la permission' ou utilisez la caméra de l'appareil."
          : 'Unable to access camera. Click "Request Camera Permission" or use the direct device camera.';

        if (isDenied) {
          msg = isFR
            ? "L'accès à la caméra a été refusé ou bloqué par le navigateur."
            : 'Camera permission was denied or blocked in browser settings.';
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          msg = isFR
            ? 'Aucune caméra détectée sur cet appareil.'
            : 'No camera detected on this device.';
        }

        setCameraError(msg);
      } finally {
        setLoadingCamera(false);
      }
    },
    [facingMode, isFR, stream]
  );

  // When modal opens: use initialStream if available and active, otherwise start camera
  useEffect(() => {
    if (isOpen) {
      if (initialStream && initialStream.active) {
        setStream(initialStream);
        setCameraError(null);
        setIsPermissionDenied(false);
        if (videoRef.current) {
          videoRef.current.srcObject = initialStream;
          videoRef.current.play().catch(() => {});
        }
      } else {
        startCamera();
      }
    } else {
      stopStream();
      setCapturedImage(null);
      setCapturedBlob(null);
      setCameraError(null);
      setIsPermissionDenied(false);
    }
    return () => {
      stopStream();
    };
  }, [isOpen, initialStream]);

  // Handle direct request permission click from the user
  const handleRequestPermissionClick = async () => {
    if (onRequestPermission) {
      setLoadingCamera(true);
      setCameraError(null);
      try {
        const newStream = await onRequestPermission();
        if (newStream) {
          setStream(newStream);
          setIsPermissionDenied(false);
          setCameraError(null);
          if (videoRef.current) {
            videoRef.current.srcObject = newStream;
            await videoRef.current.play().catch(() => {});
          }
          setLoadingCamera(false);
          return;
        }
      } catch (e) {
        console.warn('Hook request permission error:', e);
      }
      setLoadingCamera(false);
    }
    startCamera(true);
  };

  // Re-attach video stream if element renders
  useEffect(() => {
    if (stream && videoRef.current && !capturedImage) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream, capturedImage]);

  // Flip camera between environment and user
  const handleToggleFacingMode = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Capture snapshot from video
  const handleCaptureSnapshot = () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current || document.createElement('canvas');

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Trigger visual shutter flash
    setFlashEffect(true);
    setTimeout(() => setFlashEffect(false), 200);

    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        setCapturedBlob(blob);
        setCapturedImage(dataUrl);

        // Stop video stream while reviewing
        stopStream();
      },
      'image/jpeg',
      0.92
    );
  };

  // Process selected or captured file
  const processImageFile = (file: File) => {
    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setCameraError(
        isFR
          ? 'Format non supporté. Veuillez sélectionner une image JPG ou PNG.'
          : 'Unsupported format. Please select a JPG or PNG image.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setCapturedImage(dataUrl);
      setCapturedBlob(file);
      setCameraError(null);
      setIsPermissionDenied(false);
      stopStream();
    };
    reader.readAsDataURL(file);
  };

  // Retake photo
  const handleRetake = () => {
    setCapturedImage(null);
    setCapturedBlob(null);
    startCamera(true);
  };

  // Confirm photo and return file
  const handleConfirm = () => {
    if (!capturedBlob || !capturedImage) return;

    const cleanName = employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `ID_${cleanName}_${Date.now()}.jpg`;
    const file = new File([capturedBlob], fileName, { type: 'image/jpeg' });

    onCapture(file, capturedImage);
    stopStream();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-gray-900 border border-gray-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col text-white max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800 bg-gray-950/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#110195] text-[#FC9905] flex items-center justify-center shadow-xs">
              <IdCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-white">
                {isFR ? "Photo de la Pièce d'Identité (NIF / CIN)" : 'National ID / CIN Card Photo'}
              </h3>
              <p className="text-[11px] text-gray-400">
                {isFR
                  ? 'Cadrez votre pièce d’identité dans le repère rectangulaire'
                  : 'Align your ID card inside the rectangular frame'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors cursor-pointer"
            title={isFR ? 'Fermer (Échap)' : 'Close (Esc)'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewport / Camera Body */}
        <div className="relative flex-1 bg-black flex items-center justify-center min-h-[320px] sm:min-h-[420px] overflow-hidden">
          {/* Shutter flash animation */}
          {flashEffect && (
            <div className="absolute inset-0 bg-white z-30 pointer-events-none animate-out fade-out duration-200" />
          )}

          {capturedImage ? (
            /* Review Captured Photo */
            <div className="relative w-full h-full flex items-center justify-center p-4">
              <img
                src={capturedImage}
                alt="Captured ID"
                className="max-h-[50vh] sm:max-h-[60vh] max-w-full rounded-2xl object-contain border-2 border-[#FC9905] shadow-2xl"
              />
              <div className="absolute top-6 left-6 px-3 py-1 rounded-full bg-emerald-500/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-md">
                <Check className="w-3.5 h-3.5" />
                <span>{isFR ? 'Photo capturée' : 'Photo captured'}</span>
              </div>
            </div>
          ) : cameraError || isPermissionDenied ? (
            /* Camera Permission / Error Interface with Direct Action Triggers */
            <div className="p-6 text-center max-w-lg mx-auto space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[#FC9905] mx-auto flex items-center justify-center">
                <ShieldAlert className="w-9 h-9" />
              </div>

              <div>
                <h4 className="text-base sm:text-lg font-bold text-white">
                  {isFR
                    ? 'Autorisation de la Caméra Requise'
                    : 'Camera Permission Required'}
                </h4>
                <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                  {cameraError ||
                    (isFR
                      ? "Votre navigateur nécessite votre accord direct pour activer la caméra. Cliquez sur le bouton ci-dessous pour déclencher la demande d'autorisation."
                      : 'Your browser requires explicit permission to access the camera. Click below to prompt for permission.')}
                </p>
              </div>

              {/* Instructions banner */}
              <div className="p-3.5 rounded-xl bg-gray-800/80 border border-gray-700 text-left text-xs space-y-1.5 text-gray-300">
                <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isFR ? 'Options pour prendre votre photo :' : 'How to take your photo:'}</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-gray-300">
                  <li>
                    {isFR
                      ? "Option 1 : Cliquez sur « Demander la permission » et acceptez l'invite du navigateur."
                      : 'Option 1: Click "Request Camera Permission" and allow access in the browser prompt.'}
                  </li>
                  <li>
                    {isFR
                      ? "Option 2 : Utilisez « Caméra native de l'appareil » pour ouvrir directement l'appareil photo du téléphone/tablette."
                      : 'Option 2: Use "Direct Device Camera" to open your phone/tablet native camera app directly.'}
                  </li>
                  <li>
                    {isFR
                      ? "Option 3 : Cliquez sur « Importer une photo » pour choisir une photo ou un scan déjà enregistré."
                      : 'Option 3: Click "Upload Photo" to select an existing ID picture or scan.'}
                  </li>
                </ul>
              </div>

              {/* Primary Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleRequestPermissionClick}
                  disabled={loadingCamera}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#110195] hover:bg-blue-800 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-900/30 disabled:opacity-50"
                >
                  {loadingCamera ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#FC9905]" />
                  ) : (
                    <RefreshCw className="w-4 h-4 text-[#FC9905]" />
                  )}
                  <span>{isFR ? 'Demander la permission caméra' : 'Request Camera Permission'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#FC9905] hover:bg-[#e08804] text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-500/25"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>{isFR ? 'Caméra native de l’appareil' : 'Direct Device Camera'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full sm:w-auto px-4 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-gray-400" />
                  <span>{isFR ? 'Importer fichier' : 'Upload file'}</span>
                </button>
              </div>
            </div>
          ) : loadingCamera ? (
            /* Loading Stream */
            <div className="flex flex-col items-center gap-3 text-gray-400 p-8">
              <Loader2 className="w-10 h-10 animate-spin text-[#FC9905]" />
              <p className="text-xs font-medium">
                {isFR ? 'Initialisation de la caméra...' : 'Starting camera...'}
              </p>
            </div>
          ) : (
            /* Live Camera Stream with ID Card Framing Guide */
            <div className="relative w-full h-full flex items-center justify-center bg-black">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />

              {/* ID Card Framing Overlay */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-4">
                <div className="relative w-[88%] sm:w-[80%] max-w-[480px] aspect-[1.586/1] border-2 border-dashed border-[#FC9905] rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex flex-col justify-between p-3">
                  {/* Four Corner Marks */}
                  <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-[#FC9905] rounded-tl-lg" />
                  <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-[#FC9905] rounded-tr-lg" />
                  <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-[#FC9905] rounded-bl-lg" />
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-[#FC9905] rounded-br-lg" />

                  {/* ID Guide Label */}
                  <div className="self-center bg-black/60 backdrop-blur-xs px-3 py-1 rounded-full border border-white/20 text-[10px] sm:text-xs font-bold text-white tracking-wide flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-[#FC9905]" />
                    <span>{isFR ? 'Cadre Pièce d’Identité (NIF / CIN)' : 'ID Card Alignment Area'}</span>
                  </div>

                  <div className="self-center bg-black/50 px-2.5 py-0.5 rounded-full text-[9px] text-gray-300">
                    {isFR ? 'Assurez-vous que le texte soit net et lisible' : 'Ensure text is sharp and well lit'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Hidden Canvas for capture rendering */}
          <canvas ref={canvasRef} className="hidden" />

          {/* Hidden Native Camera Input (capture="environment") */}
          <input
            ref={nativeCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) processImageFile(file);
            }}
          />

          {/* Hidden File Picker Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg, image/png, image/jpg"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) processImageFile(file);
            }}
          />
        </div>

        {/* Bottom Controls Bar */}
        <div className="p-4 sm:p-5 border-t border-gray-800 bg-gray-950 flex flex-wrap items-center justify-between gap-3">
          {capturedImage ? (
            /* Controls after capture */
            <>
              <button
                type="button"
                onClick={handleRetake}
                className="px-4 py-2.5 rounded-xl border border-gray-700 hover:bg-gray-800 text-gray-200 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-gray-400" />
                <span>{isFR ? 'Reprendre la photo' : 'Retake photo'}</span>
              </button>

              <button
                type="button"
                onClick={handleConfirm}
                className="px-6 py-2.5 rounded-xl bg-[#FC9905] hover:bg-[#e08804] text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-lg shadow-amber-500/25 active:scale-98"
              >
                <Check className="w-4 h-4 text-white" />
                <span>{isFR ? 'Valider cette photo' : 'Use this photo'}</span>
              </button>
            </>
          ) : (
            /* Live stream controls */
            <>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl border border-gray-800 hover:bg-gray-900 text-gray-300 text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer"
                  title={isFR ? "Ouvrir l'appareil photo du téléphone" : 'Open phone camera'}
                >
                  <Smartphone className="w-3.5 h-3.5 text-[#FC9905]" />
                  <span className="hidden sm:inline">
                    {isFR ? 'Caméra appareil' : 'Device camera'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl border border-gray-800 hover:bg-gray-900 text-gray-300 text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer"
                  title={isFR ? 'Choisir un fichier image depuis l’appareil' : 'Upload photo from device'}
                >
                  <Upload className="w-3.5 h-3.5 text-gray-400" />
                  <span className="hidden sm:inline">
                    {isFR ? 'Importer fichier' : 'Upload file'}
                  </span>
                </button>

                {availableDevices.length > 1 && (
                  <button
                    type="button"
                    onClick={handleToggleFacingMode}
                    className="p-2 rounded-xl border border-gray-800 hover:bg-gray-900 text-gray-300 transition-all cursor-pointer"
                    title={isFR ? 'Basculer la caméra' : 'Switch camera'}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Shutter Capture Button */}
              <div className="flex items-center justify-center flex-1 sm:flex-initial">
                <button
                  type="button"
                  onClick={handleCaptureSnapshot}
                  disabled={loadingCamera || !!cameraError || isPermissionDenied}
                  className="group relative flex items-center justify-center p-3 sm:px-6 sm:py-3 rounded-full bg-gradient-to-r from-[#110195] to-[#FC9905] text-white font-bold text-xs shadow-xl shadow-amber-500/20 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                  title={isFR ? 'Prendre la photo' : 'Capture photo'}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full border-2 border-white flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-white group-hover:scale-125 transition-transform" />
                    </div>
                    <span>{isFR ? 'Prendre la photo' : 'Capture Photo'}</span>
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  stopStream();
                  onClose();
                }}
                className="px-3 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                {isFR ? 'Annuler' : 'Cancel'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
