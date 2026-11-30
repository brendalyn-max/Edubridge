import fs from 'node:fs';
import path from 'node:path';
import type {
  DigestLogEntry,
  EducationLevel,
  NotificationEventRecord,
  NotificationHistoryRecord,
  OpportunitySubmission,
  PartnerInquiry,
  PartnerOrganization,
  PartnerPaymentRecord,
  Scholarship,
  UserRole,
} from '../src/lib/types.ts';

export interface StoredUser {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  password_salt: string;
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

export interface StoredPartner extends PartnerOrganization {
  invite_code_hash: string;
  invite_code_salt: string;
}

export interface SavedScholarshipRecord {
  id: string;
  user_id: string;
  scholarship_id: string;
  saved_at: string;
}

export interface RecentlyViewedRecord {
  id: string;
  user_id: string;
  scholarship_id: string;
  viewed_at: string;
}

export interface DatabaseState {
  users: StoredUser[];
  partners: StoredPartner[];
  partner_inquiries: PartnerInquiry[];
  partner_payments: PartnerPaymentRecord[];
  scholarships: Scholarship[];
  saved_scholarships: SavedScholarshipRecord[];
  recently_viewed: RecentlyViewedRecord[];
  opportunity_submissions: OpportunitySubmission[];
  digest_logs: DigestLogEntry[];
  notification_events: NotificationEventRecord[];
  notification_history: NotificationHistoryRecord[];
  meta: {
    last_weekly_digest_at: string | null;
    admin_claimed: boolean;
    admin_passcode_hash: string | null;
    admin_passcode_salt: string | null;
  };
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.resolve(DATA_DIR, 'edubridge-db.json');

const SEED_SCHOLARSHIPS: Scholarship[] = [
  {
    id: 'sch-qecs-2027',
    slug: 'queen-elizabeth-commonwealth-scholarships-2027-2028',
    title: 'Queen Elizabeth Commonwealth Scholarships (QECS) 2027/28',
    provider_name: 'Association of Commonwealth Universities (ACU)',
    provider_logo_url: null,
    provider_website:
      'https://www.acu.ac.uk/funding-opportunities/for-students/scholarships/queen-elizabeth-commonwealth-scholarships/',
    official_application_url:
      'https://www.acu.ac.uk/funding-opportunities/for-students/scholarships/queen-elizabeth-commonwealth-scholarships/',
    description:
      "Funded by the Commonwealth Scholarship and Fellowship Plan endowment fund and administered by the ACU, QECS enables Ugandan citizens and refugees in Uganda to pursue a two-year Master's degree at participating ACU member universities in low and middle-income Commonwealth countries.",
    eligibility: [
      'Citizen of a Commonwealth country (including Uganda) or hold refugee status in a Commonwealth country',
      'Hold an undergraduate degree with a minimum classification of Upper Second-Class (2:1) or equivalent',
      "Apply separately for admission to an eligible two-year Master's course at a participating ACU host university",
      'No upper age limit; committed to creating positive impact in your home community',
    ],
    benefits: [
      '100% Tuition Fees covered for up to 2 years',
      'Monthly living allowance (stipend) for award duration',
      'Return economy flights & one-off arrival allowance',
    ],
    required_documents: [
      'Completed myACU online application',
      'Official undergraduate transcripts & degree certificate',
      'Two academic/professional reference letters',
      'Proof of Ugandan citizenship or refugee status',
    ],
    education_level: 'Postgraduate',
    field_of_study: 'All Eligible Disciplines',
    funding_type: 'Full Tuition + Stipend',
    location: 'International for Ugandans',
    application_deadline: '2027-01-13',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-11-30T09:00:00Z',
    is_featured: true,
    created_at: '2026-11-30T08:00:00Z',
    updated_at: '2026-11-30T09:00:00Z',
  },
  {
    id: 'sch-moes-ug',
    slug: 'uganda-moes-central-bilateral-scholarships',
    title: 'Ministry of Education & Sports (MoES) Bilateral & Commonwealth Portal',
    provider_name: 'Ministry of Education and Sports (Uganda)',
    provider_logo_url: null,
    provider_website: 'https://www.education.go.ug/',
    official_application_url: 'https://www.education.go.ug/scholarships/',
    description:
      'Official Government of Uganda scholarship portal managed by the Central Scholarships Committee under the Department of Admissions, Scholarships and Student Affairs. Lists verified bilateral government awards (including Commonwealth, Irish Aid, Indian, and partner government opportunities) for Ugandan citizens.',
    eligibility: [
      'Ugandan citizenship with valid National ID or passport',
      'Meet specific academic and age criteria published in each official MoES call circular',
      'Applicants with foreign qualifications must have papers equated by UNEB or NCHE',
      'Must not already hold another Government of Uganda scholarship',
    ],
    benefits: [
      'Varies by bilateral award (often full or partial tuition)',
      'Living stipend and travel support on full bilateral schemes',
      "Official nomination through Uganda's Central Scholarships Committee",
    ],
    required_documents: [
      'National Identification Card (NIN) & Passport bio-data page',
      'Certified academic transcripts and certificates (UCE/UACE/Degree)',
      'Completed MoES application form from education.go.ug/scholarships/',
    ],
    education_level: 'Undergraduate',
    field_of_study: 'Health & Medicine',
    funding_type: 'Full Tuition + Stipend',
    location: 'All Uganda',
    application_deadline: null,
    is_rolling: true,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-11-30T09:00:00Z',
    is_featured: true,
    created_at: '2026-11-30T08:05:00Z',
    updated_at: '2026-11-30T09:00:00Z',
  },
  {
    id: 'sch-daad-ea',
    slug: 'daad-in-country-in-region-eastern-africa',
    title: 'DAAD In-Country / In-Region Scholarship Programme (Eastern Africa)',
    provider_name: 'German Academic Exchange Service (DAAD)',
    provider_logo_url: null,
    provider_website: 'https://www.daad-kenya.org/en/',
    official_application_url:
      'https://www.daad-kenya.org/en/in-country-in-region-programmes/in-country-in-region-programme/',
    description:
      "Supports postgraduate Master's and PhD candidates from Sub-Saharan Africa—including Uganda—to study at selected Eastern African partner universities (such as Makerere University, MUST, and regional partners like JKUAT) to train future university lecturers and development specialists.",
    eligibility: [
      'Ugandan nationals or Sub-Saharan African graduates meeting host university admission requirements',
      "Completed Bachelor's (for Master's) or Master's degree (for PhD) with above-average results",
      'Normally last academic degree obtained no longer than 6 years ago',
      'Strong motivation for research, teaching, or public-sector development impact',
    ],
    benefits: [
      'Regular tuition fees covered directly with host university',
      'Monthly stipend (240–430 EUR depending on country & level)',
      'Annual study & research allowance + printing allowance',
    ],
    required_documents: [
      'DAAD Portal online application & curriculum vitae',
      'Certified academic transcripts and degree certificates',
      'Research proposal (PhD) or motivation letter & recommendation letters',
      'Host university admission letter (required before funding begins)',
    ],
    education_level: 'Postgraduate',
    field_of_study: 'STEM & Engineering',
    funding_type: 'Full Tuition + Stipend',
    location: 'International for Ugandans',
    application_deadline: null,
    is_rolling: true,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-11-30T09:00:00Z',
    is_featured: true,
    created_at: '2026-11-30T08:10:00Z',
    updated_at: '2026-11-30T09:00:00Z',
  },
  {
    id: 'sch-mcf-mak-2026',
    slug: 'mastercard-foundation-scholars-makerere-2026',
    title: 'Mastercard Foundation Scholars Program — Makerere University (2026/27)',
    provider_name: 'Mastercard Foundation & Makerere University',
    provider_logo_url: null,
    provider_website: 'https://mastercardfoundation.mak.ac.ug/',
    official_application_url: 'https://apply.mastercardfoundation.mak.ac.ug/',
    description:
      'Comprehensive scholarship program at Makerere University Main Campus supporting academically talented youth from Uganda and Sub-Saharan Africa facing social and economic barriers. Note: The 2026/2027 application cycle closed on 5 June 2026.',
    eligibility: [
      'Applied for admission to Makerere University Main Campus for the active cycle',
      'Ugandan youth, refugees, IDPs, persons with disabilities, or underrepresented communities',
      'Demonstrated financial constraints limiting access to higher education',
      'Strong academic record and leadership commitment',
    ],
    benefits: [
      'Full tuition and functional fees coverage',
      'Monthly living stipend, accommodation, and academic materials',
      'Psychosocial mentorship and leadership development',
    ],
    required_documents: [
      'Completed Makerere University admission application',
      'National ID / Refugee ID',
      'UACE / UCE or Undergraduate academic transcripts',
    ],
    education_level: 'Undergraduate',
    field_of_study: 'STEM & Engineering',
    funding_type: 'Full Tuition + Stipend',
    location: 'Kampala',
    application_deadline: '2026-06-05',
    is_rolling: false,
    status: 'expired',
    verification_status: 'verified',
    last_verified_at: '2026-11-30T09:00:00Z',
    is_featured: false,
    created_at: '2026-11-30T08:15:00Z',
    updated_at: '2026-11-30T09:00:00Z',
  },
  {
    id: 'sch-hesfb-ug',
    slug: 'hesfb-uganda-students-loan-scheme',
    title: "Higher Education Students' Financing Scheme (HESFB / MoES)",
    provider_name: 'Ministry of Education and Sports — HESFB Secretariat',
    provider_logo_url: null,
    provider_website: 'https://www.hesfb.go.ug/',
    official_application_url: 'https://ilmis.go.ug/',
    description:
      'Established under the Higher Education Students Financing Act to provide student loans and scholarships to financially constrained Ugandan students admitted to accredited Diploma and Undergraduate degree programmes (primarily STEM, Health, and affirmative-action courses) at recognized Ugandan universities and tertiary institutions.',
    eligibility: [
      'Ugandan citizen admitted to a first-year Diploma or Undergraduate degree at an accredited Ugandan institution',
      'Pursuing an HESFB-approved STEM, Health, or affirmative-action programme',
      'Demonstrated financial need and not holding another full scholarship',
    ],
    benefits: [
      'Tuition fees and functional fees financing',
      'Research and aids/appliances support for students with disabilities',
      'Repayment begins after completion and grace period',
    ],
    required_documents: [
      'University admission letter',
      'National Identification Card (NIN)',
      'Academic results (UACE / UCE / Diploma transcripts)',
    ],
    education_level: 'Diploma / Vocational',
    field_of_study: 'STEM & Engineering',
    funding_type: 'Student Loan / Tuition',
    location: 'All Uganda',
    application_deadline: '2026-08-31',
    is_rolling: false,
    status: 'expired',
    verification_status: 'verified',
    last_verified_at: '2026-11-30T09:00:00Z',
    is_featured: false,
    created_at: '2026-11-30T08:20:00Z',
    updated_at: '2026-11-30T09:00:00Z',
  },
  {
    id: 'sch-chevening-ug',
    slug: 'chevening-scholarships-uganda-2027-2028',
    title: 'Chevening Scholarships in Uganda (UK Government)',
    provider_name: 'UK Foreign, Commonwealth & Development Office (FCDO)',
    provider_logo_url: null,
    provider_website: 'https://www.chevening.org/scholarship/uganda/',
    official_application_url: 'https://www.chevening.org/apply/',
    description:
      "The UK Government's global scholarship programme offering future leaders from Uganda a fully funded one-year taught Master's degree at any UK university. Applications for the 2027–2028 cycle are closed; check the official Chevening Uganda page for the next annual window.",
    eligibility: [
      'Citizen of Uganda committed to returning to Uganda for at least two years after the award',
      'Hold an undergraduate degree enabling entry onto a UK postgraduate programme',
      'At least two years (2,800 hours) of work experience',
      "Apply to three different eligible UK university Master's courses",
    ],
    benefits: [
      'Full university tuition fees',
      'Monthly living stipend & UK arrival/departure allowances',
      'Return economy airfare and one visa application fee',
    ],
    required_documents: [
      'Valid Ugandan passport',
      'University transcripts and degree certificates',
      'Two reference letters and unconditional UK university offer (at award stage)',
    ],
    education_level: 'Postgraduate',
    field_of_study: 'Business & Economics',
    funding_type: 'Full Tuition + Stipend',
    location: 'International for Ugandans',
    application_deadline: '2026-10-07',
    is_rolling: false,
    status: 'expired',
    verification_status: 'verified',
    last_verified_at: '2026-11-30T09:00:00Z',
    is_featured: false,
    created_at: '2026-11-30T08:25:00Z',
    updated_at: '2026-11-30T09:00:00Z',
  },
  {
    id: 'sch-mtn-ug-demo',
    slug: 'mtn-uganda-foundation-youth-skilling-unverified-demo',
    title: 'MTN Uganda Foundation — Youth Digital Skilling Initiative',
    provider_name: 'MTN Uganda Foundation',
    provider_logo_url: null,
    provider_website: 'https://www.mtn.co.ug/foundation/',
    official_application_url: null,
    description:
      "Community ICT & digital skilling initiative by MTN Uganda Foundation empowering Ugandan youth with ICDL and practical digital competencies. Currently awaiting verification of the active cohort application URL—always confirm active calls on MTN Uganda's official website.",
    eligibility: [
      'Ugandan youth seeking practical ICT and digital skills certification',
      'Active cohort call details must be confirmed directly on MTN Uganda Foundation channels',
    ],
    benefits: [
      'Sponsored ICDL / digital skills certification training',
      'Hands-on mentorship for community ICT solutions',
    ],
    required_documents: ['National ID', 'Cohort-specific application form when call opens'],
    education_level: 'Diploma / Vocational',
    field_of_study: 'STEM & Engineering',
    funding_type: 'Skills Training / Grant',
    location: 'Central',
    application_deadline: null,
    is_rolling: false,
    status: 'upcoming',
    verification_status: 'unverified',
    last_verified_at: null,
    is_featured: false,
    created_at: '2026-11-30T08:30:00Z',
    updated_at: '2026-11-30T08:30:00Z',
  },
  {
    id: 'sch-ruforum-ag-2026',
    slug: 'ruforum-mastercard-tagdev-agricultural-fellowships-2026',
    title: 'RUFORUM TAGDev 2.0 Agricultural & Rural Transformation Scholarships',
    provider_name: 'RUFORUM & Partner Ugandan Universities (Gulu / Egerton)',
    provider_logo_url: null,
    provider_website: 'https://www.ruforum.org/',
    official_application_url: 'https://www.ruforum.org/Scholarships',
    description:
      'Transforming African Agricultural Universities to Meaningfully Contribute to Africa’s Growth and Development (TAGDev 2.0) supports academically talented yet economically disadvantaged Ugandan youth pursuing agricultural, agribusiness, and climate resilience programmes.',
    eligibility: [
      'Ugandan national or refugee residing in Uganda with demonstrated financial need',
      'Admission or eligibility for degree/diploma programmes in Agriculture, Food Science, or Agribusiness',
      'Strong commitment to rural community transformation and entrepreneurship',
    ],
    benefits: [
      'Full tuition and research costs covered',
      'Monthly living stipend and field attachment support',
      'Agri-entrepreneurship incubation & mentorship',
    ],
    required_documents: [
      'Completed RUFORUM / University admission application',
      'Academic transcripts (UCE/UACE or Bachelor degree)',
      'National ID / Refugee ID and recommendation letters',
    ],
    education_level: 'Undergraduate',
    field_of_study: 'Agriculture & Environment',
    funding_type: 'Full Tuition + Stipend',
    location: 'Northern',
    application_deadline: '2026-12-20',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-11-30T09:00:00Z',
    is_featured: false,
    created_at: '2026-11-30T08:35:00Z',
    updated_at: '2026-11-30T09:00:00Z',
  },
];

function createInitialState(): DatabaseState {
  return {
    users: [],
    partners: [],
    partner_inquiries: [],
    partner_payments: [],
    scholarships: SEED_SCHOLARSHIPS,
    saved_scholarships: [],
    recently_viewed: [],
    opportunity_submissions: [],
    digest_logs: [],
    notification_events: [],
    notification_history: [],
    meta: {
      last_weekly_digest_at: null,
      admin_claimed: false,
      admin_passcode_hash: null,
      admin_passcode_salt: null,
    },
  };
}

let cachedState: DatabaseState | null = null;

export function getDb(): DatabaseState {
  if (cachedState) return cachedState;

  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      const initial = createInitialState();
      cachedState = {
        users: Array.isArray(parsed.users)
          ? parsed.users.map((u) => ({
              ...u,
              alert_subscription_preference: u.alert_subscription_preference ?? true,
              deadline_reminder_preference: u.deadline_reminder_preference ?? true,
            }))
          : initial.users,
        partners: Array.isArray(parsed.partners) ? parsed.partners : [],
        partner_inquiries: Array.isArray(parsed.partner_inquiries)
          ? parsed.partner_inquiries
          : [],
        partner_payments: Array.isArray(parsed.partner_payments)
          ? parsed.partner_payments
          : [],
        scholarships:
          Array.isArray(parsed.scholarships) && parsed.scholarships.length > 0
            ? parsed.scholarships
            : initial.scholarships,
        saved_scholarships: Array.isArray(parsed.saved_scholarships)
          ? parsed.saved_scholarships
          : [],
        recently_viewed: Array.isArray(parsed.recently_viewed)
          ? parsed.recently_viewed
          : [],
        opportunity_submissions: Array.isArray(parsed.opportunity_submissions)
          ? parsed.opportunity_submissions
          : [],
        digest_logs: Array.isArray(parsed.digest_logs) ? parsed.digest_logs : [],
        notification_events: Array.isArray(parsed.notification_events)
          ? parsed.notification_events
          : [],
        notification_history: Array.isArray(parsed.notification_history)
          ? parsed.notification_history
          : [],
        meta: {
          ...initial.meta,
          ...(parsed.meta ?? {}),
        },
      };
      return cachedState;
    }
  } catch (err) {
    console.error('Failed to read database file, initializing fresh store:', err);
  }

  cachedState = createInitialState();
  saveDb();
  return cachedState;
}

export function isScholarshipPubliclyVisible(s: Scholarship): boolean {
  const published = s.is_published ?? true;
  const review = s.review_status ?? 'approved';
  return published === true && review === 'approved';
}

export function isPartnerPackageActive(
  partner: PartnerOrganization,
  now = new Date()
): boolean {
  if (partner.onboarding_status !== 'active') return false;
  if (partner.billing_status !== 'active') return false;
  if (partner.package_expires_at) {
    const exp = new Date(partner.package_expires_at);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < now.getTime()) {
      return false;
    }
  }
  if (partner.plan_id !== 'community_free' && !partner.payment_confirmed) {
    return false;
  }
  return true;
}

export function saveDb(): void {
  const state = cachedState ?? createInitialState();
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, 'edubridge-db.json.tmp');
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}
