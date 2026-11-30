import { supabase } from '../lib/supabase';
import { UserInformation } from '../types/userInformation';

export const userInformationService = {
  async getAllUsers(): Promise<UserInformation[]> {
    const { data, error } = await supabase
      .from('user_information')
      .select('*')
      .order('first_name', { ascending: true });
    
    if (error) throw error;
    if (!data || data.length === 0) return [];

    try {
      // Fetch all photo_2 documents in a single query
      const { data: docData } = await supabase
        .from('user_documents')
        .select('user_information_id, file_url')
        .eq('document_type', 'photo_2');
      
      if (docData && docData.length > 0) {
        const photo2Map = new Map<string, string>();
        for (const doc of docData) {
          if (doc.user_information_id && doc.file_url) {
            photo2Map.set(doc.user_information_id, doc.file_url);
          }
        }
        return data.map((u) => ({
          ...u,
          first_name: u.first_name || '',
          last_name: u.last_name || '',
          email: u.email || '',
          status: u.status || 'active',
          photo_2_url: photo2Map.get(u.id) || null,
        }));
      }
    } catch (docErr) {
      console.warn('Could not load secondary photos:', docErr);
    }

    return data.map((u) => ({
      ...u,
      first_name: u.first_name || '',
      last_name: u.last_name || '',
      email: u.email || '',
      status: u.status || 'active',
    }));
  },

  async getUserById(id: string): Promise<UserInformation | null> {
    const { data, error } = await supabase
      .from('user_information')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error && error.code !== 'PGRST116') throw error;
    if (!data) return null;

    try {
      const photo2 = await this.getSecondaryPhoto(id);
      return {
        ...data,
        photo_2_url: photo2 || null,
      };
    } catch {
      return data;
    }
  },

  async createUser(user: Partial<UserInformation>): Promise<UserInformation> {
    const photo2Url = user.photo_2_url;
    const { photo_2_url: _, ...cleanUser } = user;

    const KNOWN_USER_COLUMNS = new Set([
      'first_name',
      'last_name',
      'preferred_name',
      'position',
      'gender',
      'date_of_birth',
      'phone_primary',
      'phone_secondary',
      'email',
      'address_1',
      'address_2',
      'city',
      'country',
      'marital_status',
      'religion',
      'spoken_languages',
      'date_joined_company',
      'blood_type',
      'chronic_illness',
      'allergies',
      'smell_intolerance',
      'under_medication',
      'emergency_contact_name',
      'emergency_contact_phone',
      'emergency_contact_relationship',
      'emergency_contact_2_name',
      'emergency_contact_2_phone',
      'emergency_contact_2_relationship',
      'education_graduated',
      'education_field',
      'additional_details',
      'personal_information',
      'status',
      'notes',
      'national_id',
      'personal_reference_name',
      'personal_reference_phone',
      'academic_training',
      'english_level',
      'computer_level',
      'has_customer_service_experience',
      'work_reference_name',
      'work_reference_phone',
      'role',
      'photo_url',
      'id_url',
      'agent_id'
    ]);

    const sanitized: Record<string, any> = {};
    for (const [key, value] of Object.entries(cleanUser)) {
      if (KNOWN_USER_COLUMNS.has(key) && value !== undefined) {
        sanitized[key] = value;
      }
    }

    if (sanitized.spoken_languages === undefined && (cleanUser as any).languages !== undefined) {
      sanitized.spoken_languages = (cleanUser as any).languages;
    }
    if (sanitized.date_joined_company === undefined && (cleanUser as any).joined_company_date !== undefined) {
      sanitized.date_joined_company = (cleanUser as any).joined_company_date;
    }

    // Default status to 'active' if not provided
    if (!sanitized.status) {
      sanitized.status = 'active';
    }

    const { data, error } = await supabase
      .from('user_information')
      .insert([sanitized])
      .select()
      .single();
    
    if (error) throw error;
    if (photo2Url && data?.id) {
      await this.saveSecondaryPhoto(data.id, photo2Url);
      data.photo_2_url = photo2Url;
    }
    return data;
  },

  async updateUser(id: string, updates: Partial<UserInformation> & Record<string, any>): Promise<UserInformation> {
    if (updates.photo_2_url !== undefined) {
      await this.saveSecondaryPhoto(id, updates.photo_2_url);
    }
    const KNOWN_USER_COLUMNS = new Set([
      'first_name',
      'last_name',
      'preferred_name',
      'position',
      'gender',
      'date_of_birth',
      'phone_primary',
      'phone_secondary',
      'email',
      'address_1',
      'address_2',
      'city',
      'country',
      'marital_status',
      'religion',
      'spoken_languages',
      'date_joined_company',
      'blood_type',
      'chronic_illness',
      'allergies',
      'smell_intolerance',
      'under_medication',
      'emergency_contact_name',
      'emergency_contact_phone',
      'emergency_contact_relationship',
      'emergency_contact_2_name',
      'emergency_contact_2_phone',
      'emergency_contact_2_relationship',
      'education_graduated',
      'education_field',
      'additional_details',
      'personal_information',
      'status',
      'notes',
      'national_id',
      'personal_reference_name',
      'personal_reference_phone',
      'academic_training',
      'english_level',
      'computer_level',
      'has_customer_service_experience',
      'work_reference_name',
      'work_reference_phone',
      'role',
      'photo_url',
      'id_url',
      'agent_id'
    ]);

    const sanitized: Record<string, any> = {};

    // Filter only columns that exist in the database schema
    for (const [key, value] of Object.entries(updates)) {
      if (KNOWN_USER_COLUMNS.has(key)) {
        sanitized[key] = value;
      }
    }

    // Map common aliases/legacy keys if core keys are not already set
    if (sanitized.spoken_languages === undefined && updates.languages !== undefined) {
      sanitized.spoken_languages = updates.languages;
    }
    if (sanitized.date_joined_company === undefined && (updates as any).joined_company_date !== undefined) {
      sanitized.date_joined_company = (updates as any).joined_company_date;
    }
    if (sanitized.chronic_illness === undefined && updates.medical_conditions !== undefined) {
      sanitized.chronic_illness = updates.medical_conditions;
    }
    if (sanitized.under_medication === undefined && updates.medications !== undefined) {
      sanitized.under_medication = updates.medications;
    }

    // Map emergency medical contact fields into emergency_contact columns if not already filled
    if (!sanitized.emergency_contact_name && updates.emergency_medical_contact_name) {
      sanitized.emergency_contact_name = updates.emergency_medical_contact_name;
    }
    if (!sanitized.emergency_contact_phone && updates.emergency_medical_contact_phone) {
      sanitized.emergency_contact_phone = updates.emergency_medical_contact_phone;
    }
    if (!sanitized.emergency_contact_relationship && updates.emergency_medical_contact_relation) {
      sanitized.emergency_contact_relationship = updates.emergency_medical_contact_relation;
    }

    // Map medical_notes into notes if notes is empty
    if (!sanitized.notes && updates.medical_notes) {
      sanitized.notes = updates.medical_notes;
    }

    const { data, error } = await supabase
      .from('user_information')
      .update(sanitized)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async updateMedicalInfo(
    employeeId: string,
    medicalData: Partial<UserInformation> & Record<string, any>
  ): Promise<UserInformation> {
    // Ensure both legacy and standardized fields are provided for compatibility
    const payload: Record<string, any> = {
      ...medicalData,
      last_medical_update: new Date().toISOString(),
    };

    // If chronic_illness provided, synchronize with medical_conditions and vice versa
    if (payload.chronic_illness && !payload.medical_conditions) {
      payload.medical_conditions = payload.chronic_illness;
    } else if (payload.medical_conditions && !payload.chronic_illness) {
      payload.chronic_illness = payload.medical_conditions;
    }

    // If under_medication provided, synchronize with medications and vice versa
    if (payload.under_medication && !payload.medications) {
      payload.medications = payload.under_medication;
    } else if (payload.medications && !payload.under_medication) {
      payload.under_medication = payload.medications;
    }

    const { data, error } = await supabase
      .from('user_information')
      .update(payload)
      .eq('id', employeeId)
      .select()
      .single();

    if (error) {
      // In case optional columns don't exist yet in the database schema, fallback to known core columns
      console.warn('Update with extended medical columns failed, trying fallback to core columns:', error.message);
      const corePayload: Record<string, any> = {
        chronic_illness: payload.chronic_illness || null,
        allergies: payload.allergies || null,
        smell_intolerance: payload.smell_intolerance || null,
        under_medication: payload.under_medication || null,
        blood_type: payload.blood_type || null,
      };

      const { data: fallbackData, error: fallbackError } = await supabase
        .from('user_information')
        .update(corePayload)
        .eq('id', employeeId)
        .select()
        .single();

      if (fallbackError) throw fallbackError;
      return fallbackData;
    }

    return data;
  },

  async deleteUser(id: string): Promise<void> {
    const { error } = await supabase
      .from('user_information')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
  },

  async getStats(): Promise<{ total: number; active: number; inactive: number; candidate: number; selected: number; fired: number }> {
    const { data, error } = await supabase
      .from('user_information')
      .select('status');
      
    if (error) throw error;
    
    const stats = { total: 0, active: 0, inactive: 0, candidate: 0, selected: 0, fired: 0 };
    if (data) {
      stats.total = data.length;
      stats.active = data.filter(u => u.status === 'active').length;
      stats.inactive = data.filter(u => u.status === 'inactive' || u.status === 'terminated').length;
      stats.candidate = data.filter(u => u.status === 'candidate').length;
      stats.selected = data.filter(u => u.status === 'selected').length;
      stats.fired = data.filter(u => u.status === 'fired').length;
    }
    return stats;
  },
  
  /**
   * Upload an employee photo into Supabase Storage bucket 'user-documents'.
   * Renames the file with the employee's name for easy identification.
   * e.g. "photos/JEAN_PIERRE_photo_1740000000.jpg"
   */
  async uploadPhoto(
    userIdentifierOrName: string,
    file: File,
    employeeFullName?: string
  ): Promise<string> {
    const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const cleanExt = rawExt === 'jpeg' ? 'jpg' : rawExt;

    // Use employeeFullName if provided, otherwise userIdentifierOrName
    const nameToUse = (employeeFullName || userIdentifierOrName || 'EMPLOYEE').trim();

    // Clean and normalize name: remove accents, replace spaces/symbols by underscores
    const normalizedName = nameToUse
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // remove accents (é, è, ç...)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');

    const safeName = normalizedName || 'EMPLOYEE';
    const timestamp = Date.now();
    const fileName = `photos/${safeName}_photo_${timestamp}.${cleanExt}`;

    // Create renamed file instance
    const renamedFile = new File([file], `${safeName}_photo_${timestamp}.${cleanExt}`, {
      type: file.type || `image/${cleanExt}`,
    });

    // Upload to user-documents bucket in Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('user-documents')
      .upload(fileName, renamedFile, {
        cacheControl: '3600',
        upsert: true,
      });

    if (uploadError) {
      console.warn('Upload to user-documents failed, trying fallback to user-photos:', uploadError.message);
      const { error: fallbackError } = await supabase.storage
        .from('user-photos')
        .upload(fileName, renamedFile, { cacheControl: '3600', upsert: true });

      if (fallbackError) {
        throw new Error(uploadError.message || fallbackError.message || 'Erreur lors du téléchargement de la photo');
      }

      const { data: fallbackData } = supabase.storage
        .from('user-photos')
        .getPublicUrl(fileName);

      return fallbackData.publicUrl;
    }

    const { data } = supabase.storage
      .from('user-documents')
      .getPublicUrl(fileName);

    return data.publicUrl;
  },

  /**
   * Upload an employee's secondary photo into Supabase Storage and persist in user_documents table.
   */
  async uploadSecondaryPhoto(
    employeeId: string,
    file: File,
    employeeFullName?: string
  ): Promise<string> {
    const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const cleanExt = rawExt === 'jpeg' ? 'jpg' : rawExt;

    const nameToUse = (employeeFullName || employeeId || 'EMPLOYEE').trim();
    const safeName = nameToUse
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '') || 'EMPLOYEE';

    const timestamp = Date.now();
    const fileName = `photos/${safeName}_photo2_${timestamp}.${cleanExt}`;

    const renamedFile = new File([file], `${safeName}_photo2_${timestamp}.${cleanExt}`, {
      type: file.type || `image/${cleanExt}`,
    });

    // Upload to user-documents storage bucket
    const { error: uploadError } = await supabase.storage
      .from('user-documents')
      .upload(fileName, renamedFile, { cacheControl: '3600', upsert: true });

    let publicUrl = '';
    if (uploadError) {
      console.warn('Upload photo 2 to user-documents failed, trying fallback to user-photos:', uploadError.message);
      const { error: fallbackError } = await supabase.storage
        .from('user-photos')
        .upload(fileName, renamedFile, { cacheControl: '3600', upsert: true });
      if (fallbackError) {
        throw new Error(uploadError.message || fallbackError.message || 'Erreur lors du téléchargement de la deuxième photo');
      }
      const { data: fallbackData } = supabase.storage.from('user-photos').getPublicUrl(fileName);
      publicUrl = fallbackData.publicUrl;
    } else {
      const { data } = supabase.storage.from('user-documents').getPublicUrl(fileName);
      publicUrl = data.publicUrl;
    }

    // Persist into user_documents table with document_type = 'photo_2'
    if (employeeId && !employeeId.startsWith('new-')) {
      await this.saveSecondaryPhoto(employeeId, publicUrl, file.size, file.type);
    }

    return publicUrl;
  },

  /**
   * Upload ID card photo to 'user-documents' bucket under 'id/' folder
   * and update user_information.id_url
   */
  async uploadIdCard(
    employeeId: string,
    file: File | Blob,
    employeeName?: string
  ): Promise<string> {
    const rawExt = file instanceof File ? (file.name.split('.').pop() || 'jpg') : 'jpg';
    const cleanExt = rawExt.toLowerCase() === 'jpeg' ? 'jpg' : rawExt.toLowerCase();

    const safeName = (employeeName || employeeId)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '') || 'EMPLOYEE';

    const timestamp = Date.now();
    const fileName = `id/ID_${safeName}_${timestamp}.${cleanExt}`;

    const renamedFile = new File([file], `ID_${safeName}_${timestamp}.${cleanExt}`, {
      type: file.type || `image/${cleanExt === 'jpg' ? 'jpeg' : cleanExt}`,
    });

    let publicUrl = '';

    // Attempt Supabase Storage Upload with graceful error catching
    try {
      const { error: uploadError } = await supabase.storage
        .from('user-documents')
        .upload(fileName, renamedFile, {
          cacheControl: '3600',
          upsert: true,
          contentType: renamedFile.type,
        });

      if (!uploadError) {
        const { data } = supabase.storage.from('user-documents').getPublicUrl(fileName);
        publicUrl = data.publicUrl;
      } else {
        console.warn('Upload ID to user-documents/id failed, trying agent-documents fallback:', uploadError.message);
        const { error: fallbackError } = await supabase.storage
          .from('agent-documents')
          .upload(fileName, renamedFile, {
            cacheControl: '3600',
            upsert: true,
            contentType: renamedFile.type,
          });

        if (!fallbackError) {
          const { data: fallbackData } = supabase.storage.from('agent-documents').getPublicUrl(fileName);
          publicUrl = fallbackData.publicUrl;
        }
      }
    } catch (netErr) {
      console.warn('Supabase storage upload threw network/fetch error, falling back to Data URL:', netErr);
    }

    // Fallback: If storage upload failed or threw 'Failed to fetch', generate Base64 Data URL
    if (!publicUrl) {
      publicUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    }

    // Automatically update id_url in user_information if employee exists
    if (employeeId && !employeeId.startsWith('new-')) {
      try {
        await this.updateUser(employeeId, { id_url: publicUrl });
      } catch (err) {
        console.warn('Could not update id_url directly in user_information:', err);
      }
    }

    return publicUrl;
  },

  /**
   * Fetch the secondary photo URL for an employee from user_documents table.
   */
  async getSecondaryPhoto(employeeId: string): Promise<string | null> {
    if (!employeeId) return null;
    try {
      const { data } = await supabase
        .from('user_documents')
        .select('file_url')
        .eq('user_information_id', employeeId)
        .eq('document_type', 'photo_2')
        .order('uploaded_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      return data?.file_url || null;
    } catch (err) {
      console.warn('Error fetching secondary photo from user_documents:', err);
      return null;
    }
  },

  /**
   * Save, update, or remove the secondary photo URL in user_documents table.
   */
  async saveSecondaryPhoto(
    employeeId: string,
    url: string | null,
    fileSize?: number,
    fileType?: string
  ): Promise<void> {
    if (!employeeId || employeeId.startsWith('new-')) return;
    try {
      if (!url) {
        // Delete secondary photo if cleared
        await supabase
          .from('user_documents')
          .delete()
          .eq('user_information_id', employeeId)
          .eq('document_type', 'photo_2');
        return;
      }

      // Check if existing record
      const { data: existing } = await supabase
        .from('user_documents')
        .select('id')
        .eq('user_information_id', employeeId)
        .eq('document_type', 'photo_2')
        .maybeSingle();

      if (existing) {
        await supabase
          .from('user_documents')
          .update({
            file_url: url,
            document_name: 'Deuxième Photo (Photo 2)',
            file_size: fileSize || null,
            file_type: fileType || 'image/jpeg',
            uploaded_at: new Date().toISOString()
          })
          .eq('id', existing.id);
      } else {
        await supabase
          .from('user_documents')
          .insert({
            user_information_id: employeeId,
            document_type: 'photo_2',
            document_name: 'Deuxième Photo (Photo 2)',
            file_url: url,
            file_size: fileSize || null,
            file_type: fileType || 'image/jpeg',
            uploaded_at: new Date().toISOString()
          });
      }
    } catch (err) {
      console.warn('Error saving secondary photo to user_documents:', err);
    }
  },

  /**
   * Resolve an employee from a URL slug/parameter such as:
   * - "Nom=Prenom" (e.g. StHubert=LenzKervens)
   * - "nom-prenom", "nom_prenom", "nom prenom"
   * - employee UUID or email
   */
  async getEmployeeByIdentifier(identifier: string): Promise<UserInformation | null> {
    if (!identifier) return null;

    // 1. Clean input: decode multiple times if needed, trim slashes and query strings
    let raw = identifier;
    try {
      raw = decodeURIComponent(raw);
    } catch {}
    try {
      raw = decodeURIComponent(raw);
    } catch {}

    // Remove trailing slashes, whitespace, and query parameters
    raw = raw.replace(/[/?&#]+$/, '').trim();

    // 2. If it's a UUID, fetch by ID directly
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidRegex.test(raw)) {
      try {
        const byId = await this.getUserById(raw);
        if (byId) return byId;
      } catch {}
    }

    // 3. Fetch all users
    let allUsers: UserInformation[] = [];
    try {
      allUsers = await this.getAllUsers();
    } catch (e) {
      console.error('Erreur chargement utilisateurs pour lookup:', e);
      return null;
    }

    if (!allUsers || allUsers.length === 0) return null;

    const normalize = (str: string) =>
      (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();

    const strip = (str: string) => normalize(str).replace(/[\s\-_+=/\\:;,.]+/g, '');

    const normalizedRaw = normalize(raw);
    const strippedRaw = strip(raw);

    // Strategy 1: Split by '=' (e.g. "StHubert=LenzKervens" or "Chery=Achelie")
    if (raw.includes('=')) {
      const parts = raw.split('=');
      const p1 = strip(parts[0] || '');
      const p2 = strip(parts.slice(1).join('') || '');

      // Priority 1A: Exact match last_name === p1 AND first_name === p2
      const exact1 = allUsers.find(
        (u) => strip(u.last_name || '') === p1 && strip(u.first_name || '') === p2
      );
      if (exact1) return exact1;

      // Priority 1B: Inverted exact match first_name === p1 AND last_name === p2
      const exact2 = allUsers.find(
        (u) => strip(u.first_name || '') === p1 && strip(u.last_name || '') === p2
      );
      if (exact2) return exact2;

      // Priority 1C: Inclusion match
      const incMatch = allUsers.find((u) => {
        const last = strip(u.last_name || '');
        const first = strip(u.first_name || '');
        return (
          (last.includes(p1) && first.includes(p2)) ||
          (first.includes(p1) && last.includes(p2))
        );
      });
      if (incMatch) return incMatch;
    }

    // Strategy 2: Exact combined concatenated name
    const combined1 = allUsers.find((u) => {
      const f1 = strip(u.last_name || '') + strip(u.first_name || '');
      return f1 === strippedRaw;
    });
    if (combined1) return combined1;

    const combined2 = allUsers.find((u) => {
      const f2 = strip(u.first_name || '') + strip(u.last_name || '');
      return f2 === strippedRaw;
    });
    if (combined2) return combined2;

    // Strategy 3: Token-based match (splitting by space, hyphen, or underscore)
    const tokens = normalizedRaw.split(/[\s\-_+=/\\:;,.]+/).filter(Boolean);
    if (tokens.length >= 2) {
      const t1 = strip(tokens[0] || '');
      const t2 = strip(tokens.slice(1).join('') || '');

      const tokenMatch = allUsers.find((u) => {
        const last = strip(u.last_name || '');
        const first = strip(u.first_name || '');
        return (
          (last === t1 && first === t2) ||
          (first === t1 && last === t2) ||
          (last.includes(t1) && first.includes(t2)) ||
          (first.includes(t1) && last.includes(t2))
        );
      });
      if (tokenMatch) return tokenMatch;
    }

    // Strategy 4: Email, National ID or Single Match
    const altMatch = allUsers.find((u) => {
      const email = normalize(u.email || '');
      const last = strip(u.last_name || '');
      const first = strip(u.first_name || '');
      const natId = strip(u.national_id || '');

      return (
        (email && email === normalizedRaw) ||
        (natId && natId === strippedRaw) ||
        last === strippedRaw ||
        first === strippedRaw
      );
    });
    if (altMatch) return altMatch;

    return null;
  }
};
