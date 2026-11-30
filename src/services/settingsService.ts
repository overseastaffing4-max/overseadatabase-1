// src/services/settingsService.ts
import { supabase } from '../lib/supabase';
import { SitePins, PinTypeKey } from '../types/registerSettings';
import { registerHistoryService } from './registerHistoryService';

const DEFAULT_PINS: SitePins = {
  register_pin: '1234',
  form_pin: '1234',
};

export const settingsService = {
  /**
   * Fetch current PINs from site table
   */
  async getPins(): Promise<SitePins> {
    try {
      const { data, error } = await supabase
        .from('site')
        .select('register_pin, form_pin')
        .eq('id', 1)
        .maybeSingle();

      if (!error && data) {
        return {
          register_pin: data.register_pin ? String(data.register_pin).trim() : DEFAULT_PINS.register_pin,
          form_pin: data.form_pin ? String(data.form_pin).trim() : DEFAULT_PINS.form_pin,
        };
      }
    } catch (err) {
      console.warn('Erreur lecture PINs depuis Supabase site:', err);
    }

    // Fallback: local storage
    try {
      const cachedRegisterPin = localStorage.getItem('register_pin_cached') || DEFAULT_PINS.register_pin;
      const cachedFormPin = localStorage.getItem('form_pin_cached') || DEFAULT_PINS.form_pin;

      return {
        register_pin: cachedRegisterPin,
        form_pin: cachedFormPin,
      };
    } catch {
      return DEFAULT_PINS;
    }
  },

  /**
   * Update a specific PIN in site table and log action in register_history
   */
  async updatePin(
    pinKey: PinTypeKey,
    newPin: string,
    adminEmail?: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    const cleanPin = newPin.trim();

    if (!cleanPin) {
      return { success: false, error: 'Le code PIN ne peut pas être vide.' };
    }

    if (cleanPin.length < 4) {
      return { success: false, error: 'Le code PIN doit comporter au moins 4 chiffres.' };
    }

    // Cache locally
    localStorage.setItem(`${pinKey}_cached`, cleanPin);
    localStorage.setItem(`${pinKey}_override`, cleanPin);

    let dbSuccess = false;
    let errorMessage = '';

    try {
      const updatePayload: Record<string, string> = {};
      updatePayload[pinKey] = cleanPin;

      const { data, error } = await supabase
        .from('site')
        .update(updatePayload)
        .eq('id', 1)
        .select();

      if (error) {
        errorMessage = error.message;
        console.warn(`Erreur update site.${pinKey}:`, error);
      } else {
        dbSuccess = true;
      }
    } catch (err: any) {
      errorMessage = err.message || 'Erreur réseau';
      console.warn(`Exception update ${pinKey}:`, err);
    }

    // Log the action in register_history
    try {
      const pinLabels: Record<PinTypeKey, string> = {
        register_pin: "Code PIN d'enregistrement employés (Register PIN)",
        form_pin: "Code PIN du formulaire d'inscription (Form PIN)",
      };

      await registerHistoryService.logAction({
        action_type: 'update_pin',
        action_description: `Modification du ${pinLabels[pinKey]}`,
        admin_email: adminEmail || 'admin@overseastaffing.com',
        metadata: {
          pin_type: pinKey,
          length: cleanPin.length,
          saved_in_db: dbSuccess,
        },
      });
    } catch (logErr) {
      console.warn('Erreur log action PIN:', logErr);
    }

    return {
      success: true,
      message: dbSuccess
        ? `Le ${pinKey} a été mis à jour avec succès dans la base de données.`
        : `Le ${pinKey} a été sauvegardé en local. (${errorMessage || 'Mode hors-ligne'})`,
    };
  },
};
