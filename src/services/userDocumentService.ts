import { supabase } from '../lib/supabase';
import { UserDocument } from '../types/userInformation';

export const userDocumentService = {
  async getDocumentsByUserId(userId: string): Promise<UserDocument[]> {
    const { data, error } = await supabase
      .from('user_documents')
      .select('*')
      .eq('user_information_id', userId);
    
    if (error) throw error;
    return data || [];
  },

  async uploadDocument(userId: string, file: File): Promise<UserDocument> {
    const fileExt = file.name.split('.').pop();
    const fileName = `${userId}/${Math.random()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('user-documents')
      .upload(fileName, file);

    if (uploadError) throw uploadError;

    // Use signed URL for private bucket, or public URL if bucket is public.
    // Assuming private bucket as per user instruction. 
    // We will store the path in DB and generate signed URL on demand for viewing,
    // or just store the path as document_url for simplicity.
    
    const { data, error: dbError } = await supabase
      .from('user_documents')
      .insert([{
        user_information_id: userId,
        document_name: file.name,
        document_url: fileName, // Store the path
      }])
      .select()
      .single();

    if (dbError) throw dbError;
    return data;
  },

  async deleteDocument(id: string, filePath: string): Promise<void> {
    const { error: storageError } = await supabase.storage
      .from('user-documents')
      .remove([filePath]);
      
    if (storageError) throw storageError;

    const { error: dbError } = await supabase
      .from('user_documents')
      .delete()
      .eq('id', id);
      
    if (dbError) throw dbError;
  },

  async getDownloadUrl(filePath: string): Promise<string> {
    if (!filePath) return '';

    // If it's already a full HTTP/HTTPS URL
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
      return filePath;
    }

    // Determine candidate buckets: try user-documents then agent-documents
    const buckets = ['user-documents', 'agent-documents'];
    for (const bucket of buckets) {
      try {
        const { data, error } = await supabase.storage
          .from(bucket)
          .createSignedUrl(filePath, 3600); // 1 hour

        if (!error && data?.signedUrl) {
          return data.signedUrl;
        }
      } catch {
        // try next bucket
      }

      // Also try getting publicUrl
      try {
        const { data: pubData } = supabase.storage
          .from(bucket)
          .getPublicUrl(filePath);

        if (pubData?.publicUrl) {
          return pubData.publicUrl;
        }
      } catch {
        // continue
      }
    }

    return filePath;
  }
};
