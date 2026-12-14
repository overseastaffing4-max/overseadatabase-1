// src/services/documentService.ts
import { supabase } from '../lib/supabase';
import { UserDocument } from '../types/userInformation';

export interface AddDocumentData {
  document_type: string;
  document_name: string;
  file_url: string;
  file_size?: number;
  file_type?: string;
  issue_date?: string | null;
  expiry_date?: string | null;
  is_verified?: boolean;
  verified_by?: string | null;
  verified_at?: string | null;
  notes?: string | null;
}

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
  'application/msword', // doc
];

const ALLOWED_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'docx', 'doc'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const documentService = {
  /**
   * Upload a file to Supabase Storage bucket ('agent-documents' with fallback to 'user-documents')
   */
  async uploadDocument(file: File, employeeId: string): Promise<{ publicUrl: string; filePath: string }> {
    if (!file) {
      throw new Error('Veuillez sélectionner un fichier.');
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new Error(`Le fichier dépasse la taille maximale autorisée de 10 MB (${(file.size / (1024 * 1024)).toFixed(2)} MB).`);
    }

    const fileExt = (file.name.split('.').pop() || '').toLowerCase();
    const isExtensionAllowed = ALLOWED_EXTENSIONS.includes(fileExt);
    const isMimeAllowed = ALLOWED_MIME_TYPES.includes(file.type);

    if (!isExtensionAllowed && !isMimeAllowed) {
      throw new Error('Format de fichier non supporté. Formats acceptés : PDF, JPG, PNG, DOCX.');
    }

    // Clean filename
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `${employeeId}/${Date.now()}_${cleanFileName}`;

    // Bucket strategy: try 'agent-documents' first, then 'user-documents'
    const bucketsToTry = ['agent-documents', 'user-documents'];
    let lastError: any = null;
    let successfulBucket: string | null = null;

    for (const bucketName of bucketsToTry) {
      try {
        const { error: uploadError } = await supabase.storage
          .from(bucketName)
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: true,
          });

        if (!uploadError) {
          successfulBucket = bucketName;
          break;
        } else {
          lastError = uploadError;
          console.warn(`Tentative d'upload sur le bucket "${bucketName}" échouée:`, uploadError.message);
        }
      } catch (err) {
        lastError = err;
      }
    }

    if (!successfulBucket) {
      throw new Error(
        lastError?.message ||
        'Impossible de téléverser le document vers le stockage Supabase. Veuillez vérifier que le bucket de stockage est accessible.'
      );
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(successfulBucket)
      .getPublicUrl(filePath);

    return {
      publicUrl: urlData.publicUrl,
      filePath,
    };
  },

  /**
   * Insert document record into user_documents table
   */
  async addDocument(employeeId: string, documentData: AddDocumentData): Promise<UserDocument> {
    if (!employeeId) {
      throw new Error('Identifiant employé requis.');
    }
    if (!documentData.document_name) {
      throw new Error('Nom du document requis.');
    }

    // Payload includes both document_url & file_url for compatibility
    const payload: Record<string, any> = {
      user_information_id: employeeId,
      document_name: documentData.document_name,
      document_url: documentData.file_url,
      file_url: documentData.file_url,
      document_type: documentData.document_type || 'Autre',
      file_type: documentData.file_type || null,
      file_size: documentData.file_size || null,
      issue_date: documentData.issue_date || null,
      expiry_date: documentData.expiry_date || null,
      is_verified: !!documentData.is_verified,
      verified_by: documentData.is_verified ? documentData.verified_by || null : null,
      verified_at: documentData.is_verified ? documentData.verified_at || new Date().toISOString() : null,
      notes: documentData.notes || null,
    };

    const { data, error } = await supabase
      .from('user_documents')
      .insert([payload])
      .select()
      .single();

    if (error) {
      // If error mentions unknown columns, retry with basic legacy columns
      console.warn('Erreur insertion complète user_documents, tentative avec colonnes minimales:', error.message);
      const fallbackPayload = {
        user_information_id: employeeId,
        document_name: documentData.document_name,
        document_url: documentData.file_url,
      };
      const { data: fallbackData, error: fallbackError } = await supabase
        .from('user_documents')
        .insert([fallbackPayload])
        .select()
        .single();

      if (fallbackError) {
        throw fallbackError;
      }
      return fallbackData;
    }

    return data;
  },

  /**
   * Retrieve documents by employee ID
   */
  async getDocumentsByUserId(userId: string): Promise<UserDocument[]> {
    const { data, error } = await supabase
      .from('user_documents')
      .select('*')
      .eq('user_information_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Update an existing document record in user_documents table
   */
  async updateDocument(id: string, updates: Partial<AddDocumentData>): Promise<UserDocument> {
    const payload: Record<string, any> = {};
    if (updates.document_name !== undefined) payload.document_name = updates.document_name;
    if (updates.document_type !== undefined) payload.document_type = updates.document_type;
    if (updates.file_url !== undefined) {
      payload.file_url = updates.file_url;
      payload.document_url = updates.file_url;
    }
    if (updates.file_size !== undefined) payload.file_size = updates.file_size;
    if (updates.file_type !== undefined) payload.file_type = updates.file_type;
    if (updates.issue_date !== undefined) payload.issue_date = updates.issue_date || null;
    if (updates.expiry_date !== undefined) payload.expiry_date = updates.expiry_date || null;
    if (updates.is_verified !== undefined) payload.is_verified = !!updates.is_verified;
    if (updates.notes !== undefined) payload.notes = updates.notes || null;

    const { data, error } = await supabase
      .from('user_documents')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      // Fallback if schema doesn't have newer columns
      const fallbackPayload: Record<string, any> = {};
      if (updates.document_name !== undefined) fallbackPayload.document_name = updates.document_name;
      if (updates.file_url !== undefined) {
        fallbackPayload.file_url = updates.file_url;
        fallbackPayload.document_url = updates.file_url;
      }
      const { data: fallbackData, error: fallbackError } = await supabase
        .from('user_documents')
        .update(fallbackPayload)
        .eq('id', id)
        .select()
        .single();
      if (fallbackError) throw fallbackError;
      return fallbackData;
    }

    return data;
  },

  /**
   * Delete a document
   */
  async deleteDocument(id: string, filePath?: string): Promise<void> {
    if (filePath) {
      for (const bucket of ['agent-documents', 'user-documents']) {
        try {
          await supabase.storage.from(bucket).remove([filePath]);
        } catch {
          // Continue
        }
      }
    }

    const { error } = await supabase
      .from('user_documents')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },
};

export default documentService;
