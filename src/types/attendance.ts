import { Agent } from '../services/agentService';

export interface CellCorrectionDetails {
  created_at?: string;
  heure_originale?: string | null;
  heure_souhaitee?: string | null;
  motif?: string;
}

export interface DayAttendance {
  clockInTime: string | null;  // Timestamp réel ou correction approuvée
  clockOutTime: string | null; // Timestamp réel ou correction approuvée
  isWorkingDay: boolean;
  isCorrectionIn: boolean; // Si l'IN vient d'une correction
  isCorrectionOut: boolean; // Si le OUT vient d'une correction
  targetStart?: string; // Heure de début effective pour ce jour (historique)
  targetEnd?: string;   // Heure de fin effective pour ce jour (historique)
  heureDebut?: string;
  heureFin?: string;
  correctionInDetails?: CellCorrectionDetails;
  correctionOutDetails?: CellCorrectionDetails;
}

export interface AttendanceData {
  agent: Agent;
  days: {
    [dateStr: string]: DayAttendance;
  };
}
