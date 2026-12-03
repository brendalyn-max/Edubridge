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
    google_sheet_id?: string | null;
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
      'Established under the Higher Education Students Financing Act to provide student loans and scholarships to financially constrained Ugandan students admitted to accredited Diploma and Undergraduate degree programmes (STEM, Health, Education, Agriculture, and affirmative-action courses) at recognized Ugandan universities and tertiary institutions.',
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
    application_deadline: '2027-07-31',
    is_rolling: false,
    status: 'upcoming',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T09:00:00Z',
    is_featured: false,
    created_at: '2026-11-30T08:20:00Z',
    updated_at: '2026-12-01T09:00:00Z',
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
  {
    id: 'sch-acumen-green-rise-2027',
    slug: 'acumen-green-rise-east-africa-fellowship-2027',
    title: 'Green RISE East Africa Fellowship 2027 (6-Month Short Fellowship)',
    provider_name: 'Acumen Academy & Mastercard Foundation',
    provider_logo_url: null,
    provider_website: 'https://fellowship.acumenacademy.org/',
    official_application_url: 'https://fellowship.acumenacademy.org/',
    description:
      'A 6-month intensive leadership fellowship for women and youth green entrepreneurs across Uganda, Kenya, and East Africa building climate-resilient livelihoods and sustainable community enterprises.',
    eligibility: [
      'Young leader or entrepreneur residing in Uganda or East Africa tackling climate and poverty challenges',
      'Active involvement in a green enterprise, social venture, or community sustainability initiative',
      'Committed to participating in the full 6-month hybrid learning and mentorship cohort',
    ],
    benefits: [
      '100% sponsored 6-month leadership & systems-change training',
      'Travel and convening expenses covered for in-person East Africa labs',
      'Access to Acumen Academy & Mastercard Foundation global alumni network',
    ],
    required_documents: [
      'Online fellowship application via fellowship.acumenacademy.org',
      'Short venture or community impact statement',
      'Two references / leadership endorsements',
    ],
    education_level: 'Diploma / Vocational',
    field_of_study: 'Agriculture & Environment',
    funding_type: 'Skills Training / Grant',
    location: 'All Uganda',
    application_deadline: '2026-12-22',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T08:30:00Z',
    is_featured: true,
    created_at: '2026-12-01T08:30:00Z',
    updated_at: '2026-12-01T08:30:00Z',
  },
  {
    id: 'sch-msft-datacenter-2027',
    slug: 'microsoft-datacenter-academy-emea-africa-bootcamp-2027',
    title: 'Microsoft Datacenter Academy — 12-Week Virtual Cloud & AI Bootcamp',
    provider_name: 'Microsoft Philanthropies (EMEA & Africa Skilling)',
    provider_logo_url: null,
    provider_website: 'https://azure.microsoft.com/en-us/explore/datacenter-academy',
    official_application_url: 'https://azure.microsoft.com/en-us/explore/datacenter-academy',
    description:
      'Free 12-week virtual skilling bootcamp open to learners across Africa and EMEA, including Uganda. Builds job-ready skills in cloud computing, server hardware, networking, and AI infrastructure for cohorts starting in January.',
    eligibility: [
      'Residents of eligible EMEA & African countries including Uganda',
      'Strong interest in cloud infrastructure, networking, or data center operations',
      'Reliable internet access for 12 weeks of virtual instructor-led and hands-on labs',
    ],
    benefits: [
      '100% tuition-free 12-week technical skilling bootcamp',
      'Career readiness mentorship and cloud certification preparation',
      'Direct exposure to AI and cloud infrastructure engineering tracks',
    ],
    required_documents: [
      'Online registration form',
      'Brief statement of technical career interest',
      'CV / academic background summary',
    ],
    education_level: 'Diploma / Vocational',
    field_of_study: 'STEM & Engineering',
    funding_type: 'Skills Training / Grant',
    location: 'All Uganda',
    application_deadline: '2026-12-18',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T08:30:00Z',
    is_featured: true,
    created_at: '2026-12-01T08:30:00Z',
    updated_at: '2026-12-01T08:30:00Z',
  },
  {
    id: 'sch-tor-fellowship-2027',
    slug: 'tor-community-fellowship-2027',
    title: 'The Tor Community Fellowship 2027 (Remote Stipend Fellowship)',
    provider_name: 'The Tor Project',
    provider_logo_url: null,
    provider_website: 'https://community.torproject.org/',
    official_application_url: 'https://community.torproject.org/',
    description:
      'Remote, part-time short fellowship supporting technologists, journalists, researchers, and human rights defenders in Africa and the Global South working on internet freedom, censorship measurement, and digital privacy.',
    eligibility: [
      'Technologists, journalists, researchers, or digital rights advocates in Africa including Uganda',
      'Demonstrated engagement with digital privacy, censorship awareness, or community tech training',
      'Available for part-time remote fellowship deliverables and mentorship check-ins',
    ],
    benefits: [
      'USD $500 monthly fellowship stipend',
      '1-on-1 mentorship from The Tor Project community and engineering teams',
      'Global networking with digital security practitioners',
    ],
    required_documents: [
      'Fellowship proposal and background summary',
      'Portfolio or examples of prior community/research work',
    ],
    education_level: 'Postgraduate',
    field_of_study: 'STEM & Engineering',
    funding_type: 'Skills Training / Grant',
    location: 'International for Ugandans',
    application_deadline: '2026-12-17',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T08:30:00Z',
    is_featured: false,
    created_at: '2026-12-01T08:30:00Z',
    updated_at: '2026-12-01T08:30:00Z',
  },
  {
    id: 'sch-alx-africa-2027',
    slug: 'alx-africa-sponsored-tech-data-ai-scholarships-2027',
    title: 'ALX Africa Sponsored Tech, Data & AI Short Career Scholarships (2027)',
    provider_name: 'ALX Africa & Mastercard Foundation',
    provider_logo_url: null,
    provider_website: 'https://www.alxafrica.com/',
    official_application_url: 'https://www.alxafrica.com/',
    description:
      'Cohort-based, heavily sponsored short-term tech and career accelerators (6 weeks to 12 months) across Data Science, AI Career Essentials (AiCE), Software Engineering, Cloud Computing, and Founders Academy for young Africans.',
    eligibility: [
      'Young African learners and graduates aged 18–34 residing in Uganda or across Africa',
      'Proficiency in written and spoken English with basic computer literacy',
      'Commitment to 15–30 hours per week of online cohort coursework and peer labs',
    ],
    benefits: [
      'Sponsored tuition access through Mastercard Foundation & partner scholarships',
      'Industry-recognized digital certificates and portfolio projects',
      'Access to The ROOM Fellowship career placement & ALX Pathway university links',
    ],
    required_documents: [
      'Online ALX cohort application & short career aptitude assessment',
      'National ID / Passport (for verification at onboarding)',
    ],
    education_level: 'Diploma / Vocational',
    field_of_study: 'STEM & Engineering',
    funding_type: 'Skills Training / Grant',
    location: 'All Uganda',
    application_deadline: null,
    is_rolling: true,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T08:30:00Z',
    is_featured: true,
    created_at: '2026-12-01T08:30:00Z',
    updated_at: '2026-12-01T08:30:00Z',
  },
  {
    id: 'sch-google-hustle-2027',
    slug: 'google-hustle-academy-africa-bootcamp-2027',
    title: 'Google Hustle Academy — Free AI & Business Strategy Short Bootcamps',
    provider_name: 'Google Africa & UpSkill Universe',
    provider_logo_url: null,
    provider_website: 'https://grow.google/intl/en_ssa/hustleacademy/',
    official_application_url: 'https://grow.google/intl/en_ssa/hustleacademy/',
    description:
      'Short-format, zero-cost training series featuring 60-minute expert webinars and intensive 1-day virtual bootcamps equipping African youth, founders, and SMEs with practical AI tools, digital marketing, and growth strategy.',
    eligibility: [
      'Entrepreneurs, students, and early-career professionals in Sub-Saharan Africa including Uganda',
      'Access to a smartphone or computer with internet connectivity for virtual sessions',
    ],
    benefits: [
      '100% free virtual bootcamps and live Q&A coaching',
      'Practical AI productivity, pitching, and digital sales playbooks',
      'Certificate of completion and SME growth toolkit',
    ],
    required_documents: ['Short online sign-up form via Grow with Google Africa'],
    education_level: 'Diploma / Vocational',
    field_of_study: 'Business & Economics',
    funding_type: 'Skills Training / Grant',
    location: 'All Uganda',
    application_deadline: null,
    is_rolling: true,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T08:30:00Z',
    is_featured: false,
    created_at: '2026-12-01T08:30:00Z',
    updated_at: '2026-12-01T08:30:00Z',
  },
  {
    id: 'sch-yali-rlc-ea-2027',
    slug: 'yali-regional-leadership-center-east-africa-short-program',
    title: 'YALI Regional Leadership Center East Africa (4–5 Week Intensive)',
    provider_name: 'YALI RLC East Africa (Kenyatta University / USAID)',
    provider_logo_url: null,
    provider_website: 'https://www.rlceastafrica.org/',
    official_application_url: 'https://www.rlceastafrica.org/',
    description:
      'Fully funded 4-to-5-week residential and hybrid leadership training in Nairobi for young East & Central African leaders aged 18–35 across Business & Entrepreneurship, Civic Leadership, and Public Management.',
    eligibility: [
      'Ugandan or East/Central African citizen aged 18–35',
      'Demonstrated track record of leadership in community service, business, or public sector',
      'Proficiency in English and availability for the 4–5 week cohort',
    ],
    benefits: [
      'Full tuition, program materials, and leadership coaching',
      'Accommodation, meals, and regional travel covered for in-person cohorts',
      'Lifetime membership in the YALI East Africa Alumni Network',
    ],
    required_documents: [
      'Online YALI RLC East Africa cohort application',
      'Leadership essays and two reference contacts',
      'National ID or Passport',
    ],
    education_level: 'Undergraduate',
    field_of_study: 'Business & Economics',
    funding_type: 'Full Tuition + Stipend',
    location: 'International for Ugandans',
    application_deadline: null,
    is_rolling: true,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T08:30:00Z',
    is_featured: false,
    created_at: '2026-12-01T08:30:00Z',
    updated_at: '2026-12-01T08:30:00Z',
  },
  {
    id: 'sch-csc-prof-2027',
    slug: 'commonwealth-professional-academic-fellowships-uk-short-stay',
    title: 'Commonwealth Professional & Academic Fellowships (6 Weeks – 3 Months UK)',
    provider_name: 'Commonwealth Scholarship Commission in the UK (CSC)',
    provider_logo_url: null,
    provider_website: 'https://cscuk.fcdo.gov.uk/',
    official_application_url: 'https://cscuk.fcdo.gov.uk/',
    description:
      'Short-stay UK fellowships (6 weeks to 3 months) for mid-career Ugandan professionals and university academics to collaborate with UK host organizations on development impact, governance, health, or education.',
    eligibility: [
      'Ugandan citizen or permanent resident in an eligible Commonwealth country',
      'Minimum 5 years of relevant full-time work experience (for Professional strand) or academic post',
      'Supported by a participating UK host organization for the short placement',
    ],
    benefits: [
      'Return economy airfare between Uganda and the UK',
      'Full living allowance (stipend) and UK visa fee reimbursement',
      'Arrival allowance and host organization placement support',
    ],
    required_documents: [
      'CSC online application and UK host confirmation',
      'Academic certificates and employment verification',
      'Two professional/academic references',
    ],
    education_level: 'Postgraduate',
    field_of_study: 'All Eligible Disciplines',
    funding_type: 'Full Tuition + Stipend',
    location: 'International for Ugandans',
    application_deadline: null,
    is_rolling: true,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T08:30:00Z',
    is_featured: false,
    created_at: '2026-12-01T08:30:00Z',
    updated_at: '2026-12-01T08:30:00Z',
  },
  {
    id: 'sch-tef-2027',
    slug: 'tony-elumelu-foundation-entrepreneurship-programme-2027',
    title: 'Tony Elumelu Foundation (TEF) 12-Week Entrepreneurship Training & $5,000 Grant',
    provider_name: 'Tony Elumelu Foundation',
    provider_logo_url: null,
    provider_website: 'https://www.tefconnect.com/',
    official_application_url: 'https://www.tefconnect.com/',
    description:
      'Annual pan-African entrepreneurship scholarship offering 12 weeks of intensive online business management training, mentorship, and $5,000 in non-refundable seed capital. Applications typically open January 1 and close March 1.',
    eligibility: [
      'Ugandan or African citizen aged 18 and above',
      'Early-stage startup (0–5 years) or scalable for-profit business idea based in Africa',
      'Complete the online business training & pitching milestones on TEFConnect',
    ],
    benefits: [
      '12-week structured online entrepreneurship & AI business training',
      'Dedicated 1-on-1 business mentorship',
      'USD $5,000 non-refundable seed capital upon selection',
    ],
    required_documents: [
      'TEFConnect online profile and business concept answers',
      'Valid National ID or Passport for KYC verification',
    ],
    education_level: 'Diploma / Vocational',
    field_of_study: 'Business & Economics',
    funding_type: 'Skills Training / Grant',
    location: 'All Uganda',
    application_deadline: '2027-03-01',
    is_rolling: false,
    status: 'upcoming',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T08:30:00Z',
    is_featured: false,
    created_at: '2026-12-01T08:30:00Z',
    updated_at: '2026-12-01T08:30:00Z',
  },
  {
    id: 'sch-ala-2027',
    slug: 'african-leadership-academy-diploma-scholarships-2027',
    title: 'African Leadership Academy (ALA) Pre-University Diploma Scholarships',
    provider_name: 'African Leadership Academy',
    provider_logo_url: null,
    provider_website: 'https://www.africanleadershipacademy.org/',
    official_application_url: 'https://www.africanleadershipacademy.org/',
    description:
      'Need-based scholarships and financial aid (covering up to 97% of admitted scholars) for high-potential secondary students aged 15–18 from Uganda and across Africa to pursue ALA’s two-year Cambridge A-Level & Entrepreneurial Leadership Diploma.',
    eligibility: [
      'Aged 15–18 (born on or after September 1, 2008 for the 2027 cohort)',
      'Completed or currently completing Senior 3 / Senior 4 (O-Level) or equivalent',
      'Strong academic excellence, leadership potential, and community impact',
    ],
    benefits: [
      'Up to 100% need-based tuition, boarding, and meals coverage',
      'University guidance counseling for global top universities',
      'Pan-African leadership & entrepreneurial projects lab',
    ],
    required_documents: [
      'ALA online application & short essays',
      'School academic reports from the last two years',
      'Parent/guardian financial aid documentation',
    ],
    education_level: 'Secondary / A-Level',
    field_of_study: 'All Eligible Disciplines',
    funding_type: 'Full Tuition',
    location: 'International for Ugandans',
    application_deadline: '2027-01-15',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T08:30:00Z',
    is_featured: false,
    created_at: '2026-12-01T08:30:00Z',
    updated_at: '2026-12-01T08:30:00Z',
  },
  {
    id: 'sch-presidential-alevel-2027',
    slug: 'presidential-secondary-school-bursary-scheme-s5-s6',
    title: 'Presidential Secondary School Bursary Scheme for Senior 5 & 6 (UACE)',
    provider_name: 'Ministry of Education and Sports (Uganda)',
    provider_logo_url: null,
    provider_website: 'https://www.education.go.ug/',
    official_application_url: 'https://www.education.go.ug/',
    description:
      'National bursary scheme for brilliant students entering Senior 5 (S.5) with excellent Uganda Certificate of Education (UCE / O-Level) grades, covering tuition, boarding, and school fees across participating government and private secondary schools in Uganda.',
    eligibility: [
      'Passed UCE (O-Level) with exceptional grades (Division 1 with aggregate 8-16)',
      'Admitted or seeking admission to Senior 5 (S.5) Arts, Sciences, or Technical combinations in Uganda',
      'Demonstrated financial need and regional representation quotas',
    ],
    benefits: [
      '100% Tuition & Boarding fees covered for Senior 5 and Senior 6',
      'Government bursary certificate and priority consideration for university government sponsorship',
    ],
    required_documents: [
      'UCE Pass Slip / Results certification',
      'National ID or Birth Certificate',
      'Endorsement from District Education Officer or Headteacher',
    ],
    education_level: 'Secondary / A-Level',
    field_of_study: 'All Eligible Disciplines',
    funding_type: 'Full Tuition + Stipend',
    location: 'All Uganda',
    application_deadline: '2027-02-15',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T09:00:00Z',
    is_featured: true,
    created_at: '2026-12-01T09:00:00Z',
    updated_at: '2026-12-01T09:00:00Z',
  },
  {
    id: 'sch-fawe-alevel-2027',
    slug: 'fawe-uganda-girls-secondary-stem-bursaries',
    title: 'FAWE Uganda Girls Secondary STEM & Academic Bursaries (S.5–S.6)',
    provider_name: 'FAWE Uganda (Forum for African Women Educationalists)',
    provider_logo_url: null,
    provider_website: 'https://faweuganda.or.ug/',
    official_application_url: 'https://faweuganda.or.ug/',
    description:
      'Targeted scholarship and mentorship program empowering young women entering A-Level (Senior 5 and 6) in Uganda with a focus on Science (PCM, PCB, BCM), Mathematics, and ICT combinations.',
    eligibility: [
      'Female student entering Senior 5 (S.5) in Uganda with strong UCE math and science grades',
      'Economically disadvantaged background or limited family financial support',
      'Commitment to academic excellence and peer leadership in secondary school',
    ],
    benefits: [
      'Full secondary school tuition and school requirements coverage',
      'STEM mentorship clinics and leadership camps',
      'Textbook and scientific calculator grants',
    ],
    required_documents: [
      'UCE Results slip',
      'Letter of recommendation from O-Level headteacher',
      'Parent/Guardian income declaration',
    ],
    education_level: 'Secondary / A-Level',
    field_of_study: 'STEM & Engineering',
    funding_type: 'Full Tuition + Stipend',
    location: 'Central',
    application_deadline: '2027-02-28',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-01T09:00:00Z',
    is_featured: true,
    created_at: '2026-12-01T09:00:00Z',
    updated_at: '2026-12-01T09:00:00Z',
  },
  {
    id: 'sch-brac-alevel-2027',
    slug: 'brac-uganda-secondary-alevel-bursary-s5-s6',
    title: 'BRAC Uganda Secondary Education Bursaries (S.5 & S.6 Arts and Sciences)',
    provider_name: 'BRAC Uganda & Education Partners',
    provider_logo_url: null,
    provider_website: 'https://www.brac.net/uganda',
    official_application_url: 'https://www.brac.net/uganda',
    description:
      'Need-based secondary education scholarships supporting Ugandan students entering Senior 5 (S.5) and Senior 6 (S.6) across Arts (HEG, LEG, DEG, Literature), Sciences (PCM, PCB), and Entrepreneurship combinations at partner schools across Eastern and Northern Uganda.',
    eligibility: [
      'Ugandan student who completed UCE (O-Level) and gained admission into Senior 5 (S.5)',
      'Enrolled in either A-Level Arts/Humanities, Sciences, or Business subject combinations',
      'Demonstrated financial need and commitment to completing UACE',
    ],
    benefits: [
      'Full secondary school tuition, examination fees, and uniform support',
      'Scholastic materials, textbooks, and holiday mentoring workshops',
      'Career guidance for university and diploma admission',
    ],
    required_documents: [
      'UCE (O-Level) pass slip or testimonial',
      'Senior 5 school admission letter',
      'LC1 / community leader recommendation & parent/guardian details',
    ],
    education_level: 'Secondary / A-Level',
    field_of_study: 'All Eligible Disciplines',
    funding_type: 'Full Tuition + Stipend',
    location: 'Eastern',
    application_deadline: '2027-02-20',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-02T09:00:00Z',
    is_featured: false,
    created_at: '2026-12-02T09:00:00Z',
    updated_at: '2026-12-02T09:00:00Z',
  },
  {
    id: 'sch-windle-alevel-2027',
    slug: 'windle-international-uganda-alevel-humanities-bursary',
    title: 'Windle International Uganda — A-Level Arts, Languages & Humanities Bursary',
    provider_name: 'Windle International Uganda',
    provider_logo_url: null,
    provider_website: 'https://windleuganda.org/',
    official_application_url: 'https://windleuganda.org/',
    description:
      'Secondary scholarship support for S.5 and S.6 learners in Uganda studying Arts & Humanities combinations (HEG, LEG, DEG, History, Literature, Christian/Islamic Religious Education) in refugee-hosting and Northern/Western partner districts.',
    eligibility: [
      'Refugee or Ugandan host-community student admitted to Senior 5 (S.5) or continuing in Senior 6',
      'Studying A-Level Arts, Humanities, Languages, or General UACE combinations',
      'Strong academic performance in UCE examinations',
    ],
    benefits: [
      'Partial to full termly secondary school tuition bursary',
      'Scholastic stationery and UNEB UACE registration contribution',
      'Academic counseling and transition mentorship',
    ],
    required_documents: [
      'UCE academic transcript / pass slip',
      'Refugee Attestation / National ID or Birth Certificate',
      'Headteacher enrollment confirmation letter',
    ],
    education_level: 'Secondary / A-Level',
    field_of_study: 'Arts & Humanities',
    funding_type: 'Partial Tuition',
    location: 'Northern',
    application_deadline: '2027-03-10',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-02T09:00:00Z',
    is_featured: false,
    created_at: '2026-12-02T09:00:00Z',
    updated_at: '2026-12-02T09:00:00Z',
  },
  {
    id: 'sch-madhvani-ug-2027',
    slug: 'madhvani-foundation-uganda-university-scholarships-2027',
    title: 'Madhvani Foundation Undergraduate University Scholarship Scheme',
    provider_name: 'Madhvani Foundation Uganda',
    provider_logo_url: null,
    provider_website: 'https://www.madhvanifoundation.com/',
    official_application_url: 'https://www.madhvanifoundation.com/',
    description:
      'Prestigious annual Ugandan university scholarship supporting gifted but financially disadvantaged undergraduates pursuing Medicine, Nursing, Pharmacy, Computer Science, Engineering, Agriculture, Architecture, and Commerce/Accounting at accredited Ugandan universities.',
    eligibility: [
      'Ugandan citizen who has completed at least one year of undergraduate study at a recognized Ugandan university',
      'Studying Agriculture, Biology, Chemistry, Commerce, Computer Science, Engineering, Food Science, Information Technology, Medicine, Nursing, or Pharmacy',
      'Strong academic standing (minimum Second Class / CGPA 3.0+) and proven financial need',
    ],
    benefits: [
      'Partial to substantial tuition fee sponsorship paid directly to the university',
      'Covers core academic semester tuition obligations',
      'Renewable through graduation upon maintaining strong GPA',
    ],
    required_documents: [
      'Completed Madhvani Foundation application form',
      'University academic transcripts & admission letter',
      'National ID, LC1 recommendation, and fee structure',
    ],
    education_level: 'Undergraduate',
    field_of_study: 'STEM & Engineering',
    funding_type: 'Partial Tuition',
    location: 'Eastern',
    application_deadline: '2027-04-30',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-02T09:00:00Z',
    is_featured: true,
    created_at: '2026-12-02T09:00:00Z',
    updated_at: '2026-12-02T09:00:00Z',
  },
  {
    id: 'sch-must-health-2027',
    slug: 'mbarara-university-health-sciences-merit-support-2027',
    title: 'Western Uganda Health, Nursing & Science Undergraduate Bursary (MUST / Regional)',
    provider_name: 'Mbarara University of Science & Technology (MUST) Financial Aid',
    provider_logo_url: null,
    provider_website: 'https://www.must.ac.ug/',
    official_application_url: 'https://www.must.ac.ug/',
    description:
      'Tuition relief and merit bursaries for Ugandan undergraduate students admitted to Medicine, Nursing, Pharmacy, Medical Laboratory Science, and Science Education programmes in Western Uganda.',
    eligibility: [
      'Ugandan undergraduate student enrolled or admitted at MUST or accredited Western Uganda universities',
      'Pursuing Medicine, Nursing, Pharmacy, Public Health, or Biology/Chemistry/Physics Education',
      'Demonstrated academic merit and household financial need',
    ],
    benefits: [
      'Partial tuition waiver (30%–60% per academic year)',
      'Clinical placement & laboratory coat facilitation',
      'Faculty academic mentorship',
    ],
    required_documents: [
      'University admission / registration confirmation',
      'UACE results slip & academic transcripts',
      'Financial need statement endorsed by Dean of Students',
    ],
    education_level: 'Undergraduate',
    field_of_study: 'Health & Medicine',
    funding_type: 'Partial Tuition',
    location: 'Western',
    application_deadline: '2027-05-15',
    is_rolling: false,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-02T09:00:00Z',
    is_featured: false,
    created_at: '2026-12-02T09:00:00Z',
    updated_at: '2026-12-02T09:00:00Z',
  },
  {
    id: 'sch-gov-ug-merit-2027',
    slug: 'uganda-government-national-merit-district-quota-sponsorship',
    title: 'Government of Uganda National Merit & District Quota University Sponsorship',
    provider_name: 'Ministry of Education and Sports & Public Universities (PUJAB)',
    provider_logo_url: null,
    provider_website: 'https://www.education.go.ug/',
    official_application_url: 'https://www.education.go.ug/scholarships/',
    description:
      'Official Government of Uganda sponsorship through PUJAB placing top UACE (A-Level) leavers on full government tuition and living allowance across Makerere University, Kyambogo, MUBS, MUST, Gulu, Busitema, and Kabale University across Medicine, Law, Engineering, Education, Business, and Arts.',
    eligibility: [
      'Ugandan citizen with strong UACE (A-Level) principal passes (eligible across PCM, PCB, HEG, LEG, MEG, and Arts/Sciences)',
      'Applied through the official PUJAB central admissions window for public universities',
      'Eligible for National Merit (all courses) or District Quota (40+ slots per district)',
    ],
    benefits: [
      '100% Government tuition sponsorship at public Ugandan universities',
      'Living-out / hall accommodation & food allowance',
      'Book and research allowance across degree duration',
    ],
    required_documents: [
      'Completed PUJAB application form with 10 course choices',
      'Certified UCE and UACE pass slips',
      'National ID and District Verification (for District Quota applicants)',
    ],
    education_level: 'Undergraduate',
    field_of_study: 'All Eligible Disciplines',
    funding_type: 'Full Tuition',
    location: 'Kampala',
    application_deadline: null,
    is_rolling: true,
    status: 'open',
    verification_status: 'verified',
    last_verified_at: '2026-12-02T09:00:00Z',
    is_featured: true,
    created_at: '2026-12-02T09:00:00Z',
    updated_at: '2026-12-02T09:00:00Z',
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
      const existingScholarships =
        Array.isArray(parsed.scholarships) && parsed.scholarships.length > 0
          ? [...parsed.scholarships]
          : [...initial.scholarships];
      const existingIds = new Set(existingScholarships.map((s) => s.id));
      let addedNewSeed = false;
      for (const seed of SEED_SCHOLARSHIPS) {
        if (!existingIds.has(seed.id)) {
          existingScholarships.push(seed);
          existingIds.add(seed.id);
          addedNewSeed = true;
        } else if (seed.id === 'sch-presidential-alevel-2027' || seed.id === 'sch-hesfb-ug') {
          const idx = existingScholarships.findIndex((s) => s.id === seed.id);
          if (idx !== -1) {
            const current = existingScholarships[idx];
            if (
              (seed.id === 'sch-presidential-alevel-2027' &&
                current.field_of_study !== seed.field_of_study) ||
              (seed.id === 'sch-hesfb-ug' && current.status === 'expired')
            ) {
              existingScholarships[idx] = seed;
              addedNewSeed = true;
            }
          }
        }
      }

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
        scholarships: existingScholarships,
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
      if (addedNewSeed) {
        saveDb();
      }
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
