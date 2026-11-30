// src/hooks/useCameraPermission.ts
import { useState, useEffect, useCallback } from 'react';

export type CameraPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

export function useCameraPermission(language: string = 'EN') {
  const isFR = language === 'FR';
  const [permissionState, setPermissionState] = useState<CameraPermissionState>('prompt');
  const [isRequesting, setIsRequesting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Check initial permission status if Permissions API is supported
  const checkPermission = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermissionState('unsupported');
      return 'unsupported';
    }

    try {
      if (navigator.permissions && navigator.permissions.query) {
        // Query camera permission
        const status = await navigator.permissions.query({ name: 'camera' as any });
        setPermissionState(status.state as CameraPermissionState);

        status.onchange = () => {
          setPermissionState(status.state as CameraPermissionState);
        };
        return status.state as CameraPermissionState;
      }
    } catch {
      // Some browsers (e.g. Firefox or Safari) don't support { name: 'camera' } in permissions.query
    }

    return 'prompt';
  }, []);

  useEffect(() => {
    checkPermission();
  }, [checkPermission]);

  // Cleanly stop any active stream tracks
  const stopStream = useCallback((stream: MediaStream | null) => {
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
    }
  }, []);

  // Directly request permission via getUserMedia
  const requestPermission = useCallback(async (): Promise<MediaStream | null> => {
    setIsRequesting(true);
    setErrorMessage(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermissionState('unsupported');
      setErrorMessage(
        isFR
          ? "La caméra n'est pas prise en charge par ce navigateur."
          : 'Live camera is not supported on this browser.'
      );
      setIsRequesting(false);
      return null;
    }

    try {
      // Direct user gesture camera request with fallback if high-res constraint fails
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920, min: 640 },
            height: { ideal: 1080, min: 480 },
          },
          audio: false,
        });
      } catch (err: any) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          throw err;
        }
        // Fallback to basic video constraints
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      setPermissionState('granted');
      setIsRequesting(false);
      return stream;
    } catch (err: any) {
      console.warn('Camera request error:', err);
      let state: CameraPermissionState = 'denied';
      let msg = isFR
        ? "Accès à la caméra refusé ou non disponible."
        : 'Camera access denied or unavailable.';

      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        state = 'denied';
        msg = isFR
          ? "La permission d'accéder à la caméra a été refusée. Cliquez sur l'icône de cadenas/caméra dans la barre d'adresse pour réinitialiser l'autorisation ou utilisez la caméra de l'appareil."
          : 'Camera permission was denied in browser settings. Click the lock/camera icon in your address bar to allow camera access or use the direct device camera.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        state = 'denied';
        msg = isFR
          ? "Aucun périphérique caméra n'a été détecté sur cet appareil."
          : 'No camera hardware found on this device.';
      }

      setPermissionState(state);
      setErrorMessage(msg);
      setIsRequesting(false);
      return null;
    }
  }, [isFR]);

  return {
    permissionState,
    isRequesting,
    errorMessage,
    checkPermission,
    requestPermission,
    stopStream,
  };
}
