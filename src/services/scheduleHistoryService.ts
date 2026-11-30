// src/services/scheduleHistoryService.ts
import { collection, onSnapshot, addDoc, getDocs, query, orderBy, doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Agent } from './agentService';

export interface AgentScheduleHistoryRecord {
  id?: string;
  agent_id: string;
  effective_from: string; // 'YYYY-MM-DD'
  heure_debut: string;    // 'HH:MM'
  heure_fin: string;      // 'HH:MM'
  jours_travailles: string[]; // ['lundi', 'mardi', ...]
  created_at: string;
}

export interface EffectiveSchedule {
  heure_debut: string;
  heure_fin: string;
  jours_travailles: string[];
}

const STORAGE_KEY = 'oversea_agent_schedule_history_cache';

// In-memory cache for ultra-fast, synchronous evaluations during render
let historyCache: AgentScheduleHistoryRecord[] = [];
let isInitialized = false;
let unsubscribeSnapshot: (() => void) | null = null;

/**
 * Format Date to YYYY-MM-DD
 */
export const formatDateToYYYYMMDD = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Normalize time to HH:MM
 */
export const normalizeTime = (timeStr?: string | null, defaultVal: string = '08:00'): string => {
  if (!timeStr) return defaultVal;
  const clean = timeStr.trim();
  if (clean.length >= 5) return clean.substring(0, 5);
  return clean;
};

/**
 * Normalize working days list
 */
export const normalizeDays = (days?: string[] | null): string[] => {
  if (Array.isArray(days) && days.length > 0) {
    return days.map(d => String(d).toLowerCase().trim());
  }
  return ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'];
};

/**
 * Load initial data from localStorage
 */
const loadFromStorage = (): AgentScheduleHistoryRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to load schedule history from localStorage:', e);
  }
  return [];
};

/**
 * Save data to localStorage
 */
const saveToStorage = (records: AgentScheduleHistoryRecord[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (e) {
    console.warn('Failed to save schedule history to localStorage:', e);
  }
};

// Initialize cache from local storage immediately on file load
historyCache = loadFromStorage();

export const scheduleHistoryService = {
  /**
   * Initialize and listen to Firestore changes in real time
   */
  initScheduleHistory(onUpdate?: () => void): () => void {
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
    }

    try {
      const collRef = collection(db, 'agent_schedule_history');
      const q = query(collRef);

      unsubscribeSnapshot = onSnapshot(
        q,
        (snapshot) => {
          const records: AgentScheduleHistoryRecord[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            records.push({
              id: docSnap.id,
              agent_id: data.agent_id,
              effective_from: data.effective_from,
              heure_debut: normalizeTime(data.heure_debut, '08:00'),
              heure_fin: normalizeTime(data.heure_fin, '17:00'),
              jours_travailles: normalizeDays(data.jours_travailles),
              created_at: data.created_at || new Date().toISOString(),
            });
          });

          historyCache = records;
          saveToStorage(records);
          isInitialized = true;
          if (onUpdate) onUpdate();
        },
        (err) => {
          console.warn('Firestore schedule history listener error (using cache):', err);
        }
      );
    } catch (err) {
      console.warn('Failed to attach Firestore schedule history listener:', err);
    }

    return () => {
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }
    };
  },

  /**
   * Get all schedule records for an agent, sorted by effective_from ASC
   */
  getHistoryForAgent(agentId: string): AgentScheduleHistoryRecord[] {
    return historyCache
      .filter((r) => r.agent_id === agentId)
      .sort((a, b) => a.effective_from.localeCompare(b.effective_from));
  },

  /**
   * Compute the effective schedule for an agent on a specific date (YYYY-MM-DD).
   * 
   * Rule:
   * 1. Finds all schedule history records with effective_from <= dateStr.
   * 2. Returns the latest one among them.
   * 3. If no record has effective_from <= dateStr (e.g. date is in the past before all recorded changes),
   *    returns the earliest baseline record.
   * 4. If no history exists at all, falls back to the agent's current values.
   */
  getEffectiveSchedule(
    agent: Agent | { id: string; heure_debut?: string | null; heure_fin?: string | null; jours_travailles?: string[] | null },
    dateStr: string
  ): EffectiveSchedule {
    const defaultStart = normalizeTime(agent.heure_debut, '08:00');
    const defaultEnd = normalizeTime(agent.heure_fin, '17:00');
    const defaultDays = normalizeDays(agent.jours_travailles);

    const agentRecords = historyCache.filter((r) => r.agent_id === agent.id);

    if (agentRecords.length === 0) {
      return {
        heure_debut: defaultStart,
        heure_fin: defaultEnd,
        jours_travailles: defaultDays,
      };
    }

    // Sort ascending by effective_from, then created_at
    const sorted = [...agentRecords].sort((a, b) => {
      const cmp = a.effective_from.localeCompare(b.effective_from);
      if (cmp !== 0) return cmp;
      return (a.created_at || '').localeCompare(b.created_at || '');
    });

    // Find records where effective_from <= dateStr
    const validRecords = sorted.filter((r) => r.effective_from <= dateStr);

    if (validRecords.length > 0) {
      // The latest valid record is the active one on that date
      const active = validRecords[validRecords.length - 1];
      return {
        heure_debut: active.heure_debut,
        heure_fin: active.heure_fin,
        jours_travailles: active.jours_travailles,
      };
    }

    // If target date is prior to all records, return the earliest record (which represents the baseline prior to change)
    const earliest = sorted[0];
    return {
      heure_debut: earliest.heure_debut,
      heure_fin: earliest.heure_fin,
      jours_travailles: earliest.jours_travailles,
    };
  },

  /**
   * Records a schedule modification.
   * Ensures that past dates prior to `effectiveFrom` retain the previous schedule.
   */
  async recordScheduleChange(
    agent: Agent | { id: string; heure_debut?: string | null; heure_fin?: string | null; jours_travailles?: string[] | null },
    newSchedule: {
      heure_debut?: string;
      heure_fin?: string;
      jours_travailles?: string[];
    },
    effectiveFromDateStr?: string
  ): Promise<void> {
    const todayStr = formatDateToYYYYMMDD(new Date());
    const effectiveFrom = effectiveFromDateStr || todayStr;

    const newStart = normalizeTime(newSchedule.heure_debut, '08:00');
    const newEnd = normalizeTime(newSchedule.heure_fin, '17:00');
    const newDays = normalizeDays(newSchedule.jours_travailles);

    // Get current effective schedule on the change date
    const currentEffective = this.getEffectiveSchedule(agent, effectiveFrom);

    const isStartSame = currentEffective.heure_debut === newStart;
    const isEndSame = currentEffective.heure_fin === newEnd;
    const isDaysSame =
      currentEffective.jours_travailles.length === newDays.length &&
      currentEffective.jours_travailles.every((d) => newDays.includes(d));

    // If nothing changed, do not create redundant entries
    if (isStartSame && isEndSame && isDaysSame) {
      return;
    }

    const agentRecords = historyCache.filter((r) => r.agent_id === agent.id);

    // If this is the first modification recorded for this agent, snapshot the previous baseline
    // starting from the beginning of time (1970-01-01) so all past dates are locked to the old schedule!
    if (agentRecords.length === 0) {
      const baselineRecord: AgentScheduleHistoryRecord = {
        agent_id: agent.id,
        effective_from: '1970-01-01',
        heure_debut: normalizeTime(agent.heure_debut, '08:00'),
        heure_fin: normalizeTime(agent.heure_fin, '17:00'),
        jours_travailles: normalizeDays(agent.jours_travailles),
        created_at: new Date().toISOString(),
      };

      try {
        const docRef = await addDoc(collection(db, 'agent_schedule_history'), baselineRecord);
        baselineRecord.id = docRef.id;
      } catch (err) {
        console.warn('Failed to save baseline schedule in Firestore:', err);
      }

      historyCache.push(baselineRecord);
    }

    // Check if an entry for the exact same effective_from date already exists for this agent
    const existingSameDay = historyCache.find(
      (r) => r.agent_id === agent.id && r.effective_from === effectiveFrom
    );

    if (existingSameDay && existingSameDay.id) {
      // Update the existing entry for today
      existingSameDay.heure_debut = newStart;
      existingSameDay.heure_fin = newEnd;
      existingSameDay.jours_travailles = newDays;
      existingSameDay.created_at = new Date().toISOString();

      try {
        await setDoc(doc(db, 'agent_schedule_history', existingSameDay.id), existingSameDay);
      } catch (err) {
        console.warn('Failed to update same-day schedule in Firestore:', err);
      }
    } else {
      // Create new schedule revision record
      const newRecord: AgentScheduleHistoryRecord = {
        agent_id: agent.id,
        effective_from: effectiveFrom,
        heure_debut: newStart,
        heure_fin: newEnd,
        jours_travailles: newDays,
        created_at: new Date().toISOString(),
      };

      try {
        const docRef = await addDoc(collection(db, 'agent_schedule_history'), newRecord);
        newRecord.id = docRef.id;
      } catch (err) {
        console.warn('Failed to create schedule revision in Firestore:', err);
      }

      historyCache.push(newRecord);
    }

    saveToStorage(historyCache);
  },
};
