export type VerificationStatus = 'verified' | 'unverified' | 'demo';
export type ScholarshipStatus = 'open' | 'upcoming' | 'expired';

export type EducationLevel =
  | 'Secondary / A-Level'
  | 'Diploma / Vocational'
  | 'Undergraduate'
  | 'Postgraduate';

export type FundingType =
  | 'Full Tuition + Stipend'
  | 'Full Tuition'
  | 'Partial Tuition'
  | 'Student Loan / Tuition'
  | 'Skills Training / Grant';

export type ScholarshipReviewStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected';

export interface Scholarship {
  id: string;
  slug: string;
  title: string;
  provider_name: string;
  provider_logo_url: string | null;
  provider_website: string;
  official_application_url: string | null;
  description: string;
  eligibility: string[];
  benefits: string[];
  required_documents: string[];
  education_level: EducationLevel;
  field_of_study: string;
  funding_type: FundingType;
  location: string;
  application_deadline: string | null;
  is_rolling: boolean;
  status: ScholarshipStatus;
  verification_status: VerificationStatus;
  last_verified_at: string | null;
  is_featured: boolean;
  partner_id?: string | null;
  review_status?: ScholarshipReviewStatus;
  is_published?: boolean;
  admin_feedback?: string | null;
  views_count?: number;
  submitted_at?: string | null;
  approved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export type SubmissionType =
  | 'incorrect_info'
  | 'expired_deadline'
  | 'broken_link'
  | 'suspicious_scam'
  | 'new_opportunity';

export interface OpportunitySubmission {
  id: string;
  submission_type: SubmissionType;
  scholarship_name: string;
  provider_name: string | null;
  official_website_url: string | null;
  application_url: string | null;
  deadline_text: string | null;
  description: string;
  contact_email: string | null;
  submitted_by: string | null;
  review_status: 'pending' | 'approved' | 'rejected';
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export type UserRole = 'student' | 'partner' | 'admin';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  partner_id?: string | null;
  education_level: EducationLevel | '';
  field_of_study: string;
  email_digest_enabled: boolean;
  alert_subscription_preference: boolean;
  deadline_reminder_preference: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationEventRecord {
  id: string;
  event_type: 'scholarship_published';
  scholarship_id: string;
  scholarship_title: string;
  provider_name: string;
  application_deadline: string | null;
  official_application_url: string | null;
  created_at: string;
  processed: boolean;
}

export interface NotificationHistoryRecord {
  id: string;
  student_id: string;
  scholarship_id: string;
  reminder_stage: 'new_published' | '5_days' | '1_day' | 'deadline_day';
  email_address: string;
  sent_status: 'sent' | 'failed';
  sent_timestamp: string;
  error_details: string | null;
}

export type PartnerPlanId =
  | 'community_free'
  | 'growth_monthly'
  | 'enterprise_annual';

export type PartnerOrgType =
  | 'University'
  | 'Foundation / NGO'
  | 'Government / Ministry'
  | 'Corporate Sponsor'
  | 'International Agency';

export type PartnerBillingStatus =
  | 'active'
  | 'trial'
  | 'pending_payment'
  | 'suspended';

export type PartnerOnboardingStatus = 'invited' | 'active' | 'suspended';

export interface PartnerOrganization {
  id: string;
  organization_name: string;
  organization_type: PartnerOrgType;
  official_website: string;
  contact_name: string;
  contact_email: string;
  plan_id: PartnerPlanId;
  billing_cycle: 'monthly' | 'annual';
  billing_status: PartnerBillingStatus;
  onboarding_status: PartnerOnboardingStatus;
  max_active_listings: number | null;
  featured_slots: number;
  agreed_amount_ugx?: number;
  package_starts_at?: string | null;
  package_expires_at?: string | null;
  payment_confirmed?: boolean;
  payment_confirmed_at?: string | null;
  payment_confirmed_by?: string | null;
  payment_method?: string | null;
  payment_reference?: string | null;
  requested_plan_id?: PartnerPlanId | null;
  requested_billing_cycle?: 'monthly' | 'annual' | null;
  invite_code_preview: string;
  notes: string | null;
  onboarded_by: string;
  claimed_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PartnerPaymentRecord {
  id: string;
  partner_id: string;
  plan_id: PartnerPlanId;
  billing_cycle: 'monthly' | 'annual';
  amount_ugx: number;
  payment_method: string;
  payment_reference: string;
  status: 'recorded' | 'confirmed' | 'rejected';
  recorded_by: string;
  confirmed_by: string | null;
  confirmed_at: string | null;
  package_expires_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface PartnerInquiry {
  id: string;
  organization_name: string;
  organization_type: PartnerOrgType;
  official_website: string;
  contact_name: string;
  contact_email: string;
  interested_plan_id: PartnerPlanId;
  billing_cycle: 'monthly' | 'annual';
  estimated_scholarships: string;
  message: string;
  status: 'pending' | 'approved' | 'rejected';
  partner_id: string | null;
  admin_notes: string | null;
  reviewed_at: string | null;
  email_notification_status?: 'sent' | 'skipped_no_api_key' | 'failed';
  email_notification_recipients?: string[];
  email_notification_error?: string | null;
  email_sent_at?: string | null;
  zapier_forwarded?: boolean;
  created_at: string;
}

export interface ScholarshipRecommendation {
  scholarshipId: string;
  matchScore: number;
  matchLabel: string;
  reason: string;
  nextStep: string;
  scholarship?: Scholarship;
}

export interface DigestLogEntry {
  id: string;
  triggered_by: 'cron' | 'admin' | 'student_test';
  recipient_email: string;
  user_id: string;
  scholarship_count: number;
  scholarship_titles: string[];
  status: 'sent' | 'skipped_no_api_key' | 'failed';
  message_id: string | null;
  error: string | null;
  created_at: string;
}

export type ChatModelMode = 'balanced' | 'fast';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatTurnMessage {
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  groundingSources?: GroundingSource[];
  notice?: string;
  timestamp?: string;
}

export interface ChatApiResponse {
  reply: string;
  modelUsed: string;
  groundingSources: GroundingSource[];
  notice?: string;
}

export interface LiveVerifyResponse {
  summary: string;
  modelUsed: string;
  checkedAt: string;
  groundingSources: GroundingSource[];
}

