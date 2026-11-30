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
