export interface JobApplicationData {
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  blood_type: string;
  national_id: string;
  phone_primary: string;
  phone_secondary?: string;
  email: string;
  address_1: string;
  address_2: string;
  city: string;
  country: string;
  status?: string;

  emergency_contact_name: string;
  emergency_contact_phone: string;
  emergency_contact_relationship: string;
  emergency_contact_2_name?: string;
  emergency_contact_2_phone?: string;
  emergency_contact_2_relationship?: string;
  personal_reference_name: string;
  personal_reference_phone: string;

  academic_training: string[];
  english_level: string[];
  computer_level: string[];

  has_customer_service_experience: string;
  work_reference_name: string;
  work_reference_phone: string;

  marital_status: string;
  religion: string;
  spoken_languages: string;
  
  chronic_illness: string;
  allergies: string;
  smell_intolerance: string;
  under_medication: string;

  preferred_name: string;
  education_graduated: string;
  education_field: string;
  additional_details: string;
  photo_url?: string | null;
  id_url?: string | null;
}
