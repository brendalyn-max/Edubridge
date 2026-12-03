import { isScholarshipPubliclyVisible } from '../store.ts';
import type { Scholarship, ScholarshipRecommendation } from '../../src/lib/types.ts';

export async function generateScholarshipRecommendations(params: {
  educationLevel: string;
  fieldOfStudy: string;
  savedIds: string[];
  scholarships: Scholarship[];
}): Promise<ScholarshipRecommendation[]> {
  const { educationLevel, fieldOfStudy, savedIds, scholarships } = params;

  const visibleScholarships = scholarships.filter(isScholarshipPubliclyVisible);
  const activeCandidates = visibleScholarships.filter((s) => s.status !== 'expired');
  const pool = activeCandidates.length > 0 ? activeCandidates : visibleScholarships;

  if (pool.length === 0) {
    return [];
  }

  const savedSet = new Set(savedIds);
  const normalizedLevel = educationLevel.trim().toLowerCase();
  const normalizedField = fieldOfStudy.trim().toLowerCase();

  const scored = pool.map((s) => {
    let score = 45;
    const reasons: string[] = [];

    if (normalizedLevel && s.education_level.toLowerCase() === normalizedLevel) {
      score += 32;
      reasons.push(`Matches your education level (${s.education_level}).`);
    }

    if (normalizedField) {
      if (s.field_of_study.toLowerCase() === normalizedField) {
        score += 20;
        reasons.push(
          normalizedLevel === 'secondary / a-level'
            ? `Fits your A-Level track (${s.field_of_study}).`
            : `Directly fits your field (${s.field_of_study}).`
        );
      } else if (s.field_of_study === 'All Eligible Disciplines') {
        score += 14;
        reasons.push(
          normalizedLevel === 'secondary / a-level'
            ? 'Open to all A-Level Arts, Science, and Technical combinations.'
            : 'Open to all eligible disciplines including your field.'
        );
      }
    }

    if (s.funding_type.includes('Full')) {
      score += 6;
    }

    if (s.is_featured) {
      score += 4;
    }

    if (savedSet.has(s.id)) {
      score += 3;
      reasons.push('Already saved in your checklist.');
    }

    const boundedScore = Math.max(50, Math.min(99, score));
    const matchLabel =
      boundedScore >= 85
        ? 'Top Match'
        : boundedScore >= 70
          ? 'Strong Match'
          : 'Good Match';

    const reason =
      reasons.length > 0
        ? reasons.join(' ')
        : `Verified ${s.funding_type} opportunity (${s.location}).`;

    const nextStep = s.official_application_url
      ? `Prepare ${s.required_documents.length || 3} required document(s) and apply on the official portal${
          s.is_rolling
            ? ' (rolling intake).'
            : s.application_deadline
              ? ` before ${s.application_deadline}.`
              : '.'
        }`
      : 'Check the provider website for the next official call announcement.';

    return {
      scholarshipId: s.id,
      matchScore: boundedScore,
      matchLabel,
      reason,
      nextStep,
      scholarship: s,
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore);
  return scored.slice(0, 4);
}
