// src/hooks/usePendingAlerts.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import { followupService, AlertItem } from '../services/followupService';

const CHECK_INTERVAL_MS = 30 * 1000;

// ============================================================
// 🔊 SIRÈNE GÉNÉRIQUE (contrôlable volume/type)
// ============================================================
class SirenController {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private lfo: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private isPlaying = false;
  private volume: number;
  private oscType: OscillatorType;
  private baseFreq: number;
  private lfoFreq: number;
  private lfoAmplitude: number;

  constructor(config: {
    volume: number;
    oscType?: OscillatorType;
    baseFreq?: number;
    lfoFreq?: number;
    lfoAmplitude?: number;
  }) {
    this.volume = config.volume;
    this.oscType = config.oscType || 'sawtooth';
    this.baseFreq = config.baseFreq || 950;
    this.lfoFreq = config.lfoFreq || 2.2;
    this.lfoAmplitude = config.lfoAmplitude || 450;
  }

  start() {
    if (this.isPlaying) return;
    try {
      const AudioContextClass =
        (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;

      this.ctx = new AudioContextClass();

      this.osc = this.ctx.createOscillator();
      this.osc.type = this.oscType;
      this.osc.frequency.value = this.baseFreq;

      this.gain = this.ctx.createGain();
      this.gain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.gain.gain.linearRampToValueAtTime(this.volume, this.ctx.currentTime + 0.1);

      this.lfo = this.ctx.createOscillator();
      this.lfo.type = 'sine';
      this.lfo.frequency.value = this.lfoFreq;
      this.lfoGain = this.ctx.createGain();
      this.lfoGain.gain.value = this.lfoAmplitude;

      this.lfo.connect(this.lfoGain);
      this.lfoGain.connect(this.osc.frequency);

      this.osc.connect(this.gain);
      this.gain.connect(this.ctx.destination);

      this.osc.start();
      this.lfo.start();
      this.isPlaying = true;

      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (err) {
      console.warn('Sirène non disponible:', err);
    }
  }

  stop() {
    if (!this.isPlaying || !this.ctx) return;
    try {
      if (this.gain && this.ctx) {
        const now = this.ctx.currentTime;
        this.gain.gain.cancelScheduledValues(now);
        this.gain.gain.setValueAtTime(this.gain.gain.value, now);
        this.gain.gain.linearRampToValueAtTime(0, now + 0.08);
      }
      setTimeout(() => {
        try {
          this.osc?.stop();
          this.lfo?.stop();
          this.osc?.disconnect();
          this.lfo?.disconnect();
          this.gain?.disconnect();
          this.lfoGain?.disconnect();
          this.ctx?.close();
        } catch {}
        this.osc = null;
        this.lfo = null;
        this.gain = null;
        this.lfoGain = null;
        this.ctx = null;
        this.isPlaying = false;
      }, 100);
    } catch (err) {
      console.warn('Erreur arrêt sirène:', err);
    }
  }

  isActive() {
    return this.isPlaying;
  }
}

// ============================================================
// 🔊 DEUX SIRÈNES PRÉ-CONFIGURÉES
// ============================================================

// ✅ ASSESSMENT : volume BAS (0.2), bips doux et lents
const assessmentSiren = new SirenController({
  volume: 0.2,           // ⬇️ Volume réduit (avant 0.9)
  oscType: 'sine',       // Son plus doux
  baseFreq: 780,         // Moins aigu
  lfoFreq: 1.0,          // Plus lent
  lfoAmplitude: 150,     // Variation faible (bip simple)
});

// ✅ INTERVIEW : volume MAX (0.95), sirène agressive
const interviewSiren = new SirenController({
  volume: 0.95,          // ⬆️ Volume maximum
  oscType: 'sawtooth',   // Son agressif
  baseFreq: 1100,        // Plus aigu
  lfoFreq: 2.5,          // Rapide
  lfoAmplitude: 500,     // Variation large
});

// ============================================================
// 🗣️ VOIX : "Interview en approche"
// ============================================================
const speakInterviewAlert = () => {
  try {
    if (!('speechSynthesis' in window)) return;
    // Annuler toute lecture en cours
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance('Interview en approche');
    utterance.lang = 'fr-FR';
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Essayez de choisir une voix française si dispo
    const voices = window.speechSynthesis.getVoices();
    const frVoice = voices.find(v => v.lang.startsWith('fr'));
    if (frVoice) utterance.voice = frVoice;

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn('Speech synthesis non disponible:', err);
  }
};

// ============================================================
// HOOK
// ============================================================
export function usePendingAlerts(userId?: string) {
  const [pendingItems, setPendingItems] = useState<AlertItem[]>([]);
  const [showPopup, setShowPopup] = useState(false);
  const soundPlayedRef = useRef(false);
  const voicePlayedRef = useRef(false);

  // ------------------------------------------------------------
  // Décider quelle sirène jouer selon les items
  // ------------------------------------------------------------
  const playAppropriateSound = useCallback((items: AlertItem[]) => {
    const hasInterview = items.some(a => a.type === 'interview');
    const hasAssessment = items.some(a => a.type === 'assessment');

    if (hasInterview) {
      // Priorité : interview (plus fort) + voix
      assessmentSiren.stop();
      if (!interviewSiren.isActive()) {
        interviewSiren.start();
        // Voix une seule fois
        if (!voicePlayedRef.current) {
          speakInterviewAlert();
          voicePlayedRef.current = true;
        }
      }
    } else if (hasAssessment) {
      interviewSiren.stop();
      if (!assessmentSiren.isActive()) {
        assessmentSiren.start();
      }
    } else {
      assessmentSiren.stop();
      interviewSiren.stop();
    }
  }, []);

  // ------------------------------------------------------------
  // Charger les alertes
  // ------------------------------------------------------------
  const fetchAlerts = useCallback(async () => {
    try {
      const alerts = await followupService.getTodayAlerts();
      const dismissed = userId
        ? await followupService.getDismissedAlerts(userId)
        : [];

      const filtered = alerts.filter((a) => !dismissed.includes(a.id));
      setPendingItems(filtered);

      if (filtered.length > 0) {
        setShowPopup(true);
        if (!soundPlayedRef.current) {
          playAppropriateSound(filtered);
          soundPlayedRef.current = true;
        }
      } else {
        setShowPopup(false);
        assessmentSiren.stop();
        interviewSiren.stop();
        soundPlayedRef.current = false;
        voicePlayedRef.current = false;
      }
    } catch (err) {
      console.error('Erreur fetch pending alerts:', err);
    }
  }, [userId, playAppropriateSound]);

  // ------------------------------------------------------------
  // Chargement initial
  // ------------------------------------------------------------
  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  // ------------------------------------------------------------
  // Timer : vérifier toutes les 30s
  // ------------------------------------------------------------
  useEffect(() => {
    const interval = setInterval(async () => {
      if (!userId) return;
      try {
        const alerts = await followupService.getTodayAlerts();
        const dismissed = await followupService.getDismissedAlerts(userId);
        const filtered = alerts.filter((a) => !dismissed.includes(a.id));

        if (filtered.length > 0 && !showPopup) {
          setPendingItems(filtered);
          setShowPopup(true);
          soundPlayedRef.current = false;
          voicePlayedRef.current = false;
          playAppropriateSound(filtered);
          soundPlayedRef.current = true;
        } else {
          setPendingItems(filtered);
          // Si les items changent de type (interview qui apparaît), rejouer
          if (filtered.length > 0 && showPopup) {
            const hasInterviewNow = filtered.some(a => a.type === 'interview');
            if (hasInterviewNow && !interviewSiren.isActive()) {
              playAppropriateSound(filtered);
            }
          }
        }
      } catch (err) {
        console.warn('Erreur timer alerts:', err);
      }
    }, CHECK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [userId, showPopup, playAppropriateSound]);

  // ------------------------------------------------------------
  // Refresh toutes les 5 min
  // ------------------------------------------------------------
  useEffect(() => {
    const interval = setInterval(fetchAlerts, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchAlerts]);

  // ------------------------------------------------------------
  // Nettoyage au démontage
  // ------------------------------------------------------------
  useEffect(() => {
    return () => {
      assessmentSiren.stop();
      interviewSiren.stop();
      try {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch {}
    };
  }, []);

  // ------------------------------------------------------------
  // Fermer le popup
  // ------------------------------------------------------------
  const handleClose = async () => {
    assessmentSiren.stop();
    interviewSiren.stop();
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {}
    setShowPopup(false);
    soundPlayedRef.current = false;
    voicePlayedRef.current = false;

    if (userId && pendingItems.length > 0) {
      for (const item of pendingItems) {
        await followupService.dismissAlert(userId, item.type, item.id);
      }
    }
  };

  // ------------------------------------------------------------
  // Mark as Done
  // ------------------------------------------------------------
  const handleMarkAsDone = () => {
    assessmentSiren.stop();
    interviewSiren.stop();
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {}
    soundPlayedRef.current = false;
    voicePlayedRef.current = false;
    fetchAlerts();
  };

  return {
    pendingItems,
    showPopup,
    handleClose,
    handleMarkAsDone,
    refreshAlerts: fetchAlerts,
  };
}

export default usePendingAlerts;