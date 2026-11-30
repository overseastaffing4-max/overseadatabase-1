import { JobApplicationData } from '../types/jobApplication';

export const submitApplication = async (data: JobApplicationData, pin: string) => {
  try {
    // Basic mapping of complex arrays to a format the DB expects
    const payload = {
      ...data,
      city: data.city ? data.city.trim() : null,
      country: data.country ? data.country.trim() : null,
      academic_training: Array.isArray(data.academic_training) && data.academic_training.length > 0
        ? data.academic_training.join(', ')
        : (typeof data.academic_training === 'string' && data.academic_training) || null,
      english_level: Array.isArray(data.english_level) && data.english_level.length > 0
        ? data.english_level.join(', ')
        : (typeof data.english_level === 'string' && data.english_level) || null,
      computer_level: Array.isArray(data.computer_level) && data.computer_level.length > 0
        ? data.computer_level.join(', ')
        : (typeof data.computer_level === 'string' && data.computer_level) || null,
      has_customer_service_experience: data.has_customer_service_experience === 'YES',
      education_graduated: data.education_graduated === 'Yes' || data.education_graduated === 'yes',
      status: 'candidate',
      photo_url: data.photo_url || null,
      id_url: data.id_url || null,
      emergency_contact_2_name: data.emergency_contact_2_name?.trim() || null,
      emergency_contact_2_phone: data.emergency_contact_2_phone?.trim() || null,
      emergency_contact_2_relationship: data.emergency_contact_2_relationship?.trim() || null,
    };
    
    // We insert to user_information table via our secure server API endpoint with mandatory PIN validation
    const response = await fetch('/api/applications/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...payload,
        pin: pin ? pin.trim() : '',
      })
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Error submitting application:', result.error);
      throw new Error(result.error || 'Failed to submit application');
    }

    return { success: true, data: result.data };
  } catch (error) {
    console.error('Exception in submitApplication:', error);
    throw error;
  }
};
