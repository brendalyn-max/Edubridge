import type { Scholarship } from './types.ts';

export const EDUCATION_LEVELS = [
  'Secondary / A-Level',
  'Diploma / Vocational',
  'Undergraduate',
  'Postgraduate',
] as const;

export const FIELDS_OF_STUDY = [
  'STEM & Engineering',
  'Health & Medicine',
  'Business & Economics',
  'Agriculture & Environment',
  'Arts & Humanities',
  'All Eligible Disciplines',
] as const;

export const FUNDING_TYPES = [
  'Full Tuition + Stipend',
  'Full Tuition',
  'Partial Tuition',
  'Student Loan / Tuition',
  'Skills Training / Grant',
] as const;

export const UGANDA_LOCATIONS = [
  'All Uganda',
  'Kampala',
  'Central',
  'Western',
  'Eastern',
  'Northern',
  'International for Ugandans',
] as const;

const ALEVEL_FIELD_LABELS: Record<string, string> = {
  'STEM & Engineering': 'A-Level Sciences & ICT (PCM, PEM, Technical)',
  'Health & Medicine': 'A-Level Bio-Sciences (PCB, BCM, Chemistry)',
  'Business & Economics': 'A-Level Business & Economics (MEG, BAM)',
  'Agriculture & Environment': 'A-Level Agriculture & Geography',
  'Arts & Humanities': 'A-Level Arts & Humanities (HEG, LEG, DEG)',
  'All Eligible Disciplines': 'All A-Level Combinations (Arts & Sciences)',
};

export function getFieldLabel(field: string, educationLevel?: string): string {
  if (educationLevel === 'Secondary / A-Level') {
    return ALEVEL_FIELD_LABELS[field] ?? field;
  }
  return field;
}

const COURSE_ALIAS_GROUPS: Array<{
  keywords: string[];
  field?: string;
  level?: string;
}> = [
  {
    field: 'Health & Medicine',
    keywords: [
      'medicine',
      'medical',
      'mbchb',
      'nursing',
      'nurse',
      'midwifery',
      'pharmacy',
      'pharmacist',
      'public health',
      'clinical',
      'dentistry',
      'pcb',
      'bcm',
      'biology',
      'biomedical',
      'laboratory',
    ],
  },
  {
    field: 'STEM & Engineering',
    keywords: [
      'computer science',
      'software',
      'information technology',
      'ict',
      'data science',
      'engineering',
      'civil',
      'electrical',
      'mechanical',
      'architecture',
      'cyber',
      'cloud',
      'pcm',
      'pem',
      'physics',
      'mathematics',
      'maths',
      'statistics',
      'science',
      'technology',
      'stem',
    ],
  },
  {
    field: 'Business & Economics',
    keywords: [
      'business',
      'commerce',
      'bcom',
      'bba',
      'accounting',
      'finance',
      'economics',
      'entrepreneurship',
      'management',
      'procurement',
      'banking',
      'meg',
      'bam',
      'startup',
    ],
  },
  {
    field: 'Agriculture & Environment',
    keywords: [
      'agriculture',
      'agribusiness',
      'veterinary',
      'vet',
      'forestry',
      'food science',
      'environment',
      'climate',
      'geography',
      'fisheries',
    ],
  },
  {
    field: 'Arts & Humanities',
    keywords: [
      'law',
      'llb',
      'arts',
      'humanities',
      'education',
      'teaching',
      'teacher',
      'journalism',
      'communication',
      'social work',
      'swasa',
      'history',
      'literature',
      'languages',
      'divinity',
      'religious',
      'heg',
      'leg',
      'deg',
      'sociology',
      'psychology',
    ],
  },
  {
    level: 'Secondary / A-Level',
    keywords: [
      's.5',
      's5',
      's.6',
      's6',
      'senior five',
      'senior six',
      'a-level',
      'a level',
      'alevel',
      'uace',
      'uce',
      'o-level',
      'secondary',
      'high school',
      'bursary',
    ],
  },
  {
    level: 'Diploma / Vocational',
    keywords: ['diploma', 'vocational', 'tvet', 'certificate', 'bootcamp', 'short course'],
  },
  {
    level: 'Undergraduate',
    keywords: ['undergraduate', 'bachelor', 'bachelors', 'degree', 'pujab', 'makerere', 'kyambogo', 'mubs', 'must'],
  },
  {
    level: 'Postgraduate',
    keywords: ['postgraduate', 'masters', 'master', 'phd', 'doctorate', 'fellowship'],
  },
];

export const POPULAR_COURSE_SEARCHES = [
  'S.5 / A-Level',
  'Medicine & Nursing',
  'Computer Science',
  'Engineering',
  'Business & Accounting',
  'Law & Arts',
  'Agriculture',
] as const;

export function matchesCourseOrKeyword(scholarship: Scholarship, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const haystack = [
    scholarship.title,
    scholarship.provider_name,
    scholarship.education_level,
    scholarship.field_of_study,
    getFieldLabel(scholarship.field_of_study, scholarship.education_level),
    scholarship.funding_type,
    scholarship.location,
    scholarship.description,
    ...scholarship.eligibility,
    ...scholarship.benefits,
  ]
    .join(' ')
    .toLowerCase();

  if (haystack.includes(q)) return true;

  const matchedFields = new Set<string>();
  const matchedLevels = new Set<string>();

  for (const group of COURSE_ALIAS_GROUPS) {
    if (group.keywords.some((kw) => q.includes(kw) || kw.includes(q))) {
      if (group.field) matchedFields.add(group.field);
      if (group.level) matchedLevels.add(group.level);
    }
  }

  if (matchedLevels.has(scholarship.education_level)) {
    return true;
  }

  if (
    matchedFields.size > 0 &&
    (matchedFields.has(scholarship.field_of_study) ||
      scholarship.field_of_study === 'All Eligible Disciplines')
  ) {
    return true;
  }

  const tokens = q
    .replace(/[^a-z0-9.\s-]/g, ' ')
    .split(/\s+/)
    .filter(
      (t) =>
        t.length >= 2 &&
        !['in', 'for', 'and', 'or', 'the', 'of', 'at', 'to', 'on', 'with'].includes(t)
    );

  if (tokens.length > 1 && tokens.every((tok) => haystack.includes(tok))) {
    return true;
  }

  return false;
}

const UGANDA_REGIONAL_OPTIONS = new Set([
  'Kampala',
  'Central',
  'Western',
  'Eastern',
  'Northern',
]);

export function matchesLocationFilter(
  scholarshipLocation: string,
  selectedLocations: string[]
): boolean {
  if (selectedLocations.length === 0) return true;
  if (selectedLocations.includes(scholarshipLocation)) return true;
  if (
    scholarshipLocation === 'All Uganda' &&
    selectedLocations.some((loc) => UGANDA_REGIONAL_OPTIONS.has(loc))
  ) {
    return true;
  }
  return false;
}

export function matchesFieldFilter(
  scholarshipField: string,
  selectedFields: string[]
): boolean {
  if (selectedFields.length === 0) return true;
  if (selectedFields.includes(scholarshipField)) return true;
  return scholarshipField === 'All Eligible Disciplines';
}

export function isValidHttpsUrl(url?: string | null): url is string {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function canApplyOfficially(scholarship: Scholarship): {
  allowed: boolean;
  reason?: string;
} {
  if (scholarship.status === 'expired') {
    return {
      allowed: false,
      reason:
        'This application cycle has closed or expired. Check the provider website for the next cohort.',
    };
  }
  if (scholarship.verification_status !== 'verified') {
    return {
      allowed: false,
      reason:
        scholarship.verification_status === 'demo'
          ? 'This is a demonstration listing. Official application link is unavailable.'
          : 'The official application link is currently awaiting verification by our team.',
    };
  }
  if (!isValidHttpsUrl(scholarship.official_application_url)) {
    return {
      allowed: false,
      reason: 'The official application URL is currently unavailable.',
    };
  }
  return { allowed: true };
}

export function formatDateEAT(dateStr: string | null, isRolling = false): string {
  if (isRolling && !dateStr) return 'Rolling';
  if (!dateStr) return 'To be announced';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-UG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function daysUntilDeadline(dateStr: string | null, now = new Date()): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  return Math.ceil((startOfTarget - startOfToday) / 86400000);
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  return null;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}
