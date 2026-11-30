import { GoogleGenAI, Type } from '@google/genai';
import { isScholarshipPubliclyVisible } from '../store.ts';
import type { Scholarship, ScholarshipRecommendation } from '../../src/lib/types.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to enable AI scholarship recommendations.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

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

  const ai = getAiClient();
  const savedSet = new Set(savedIds);

  const catalogSummary = pool.map((s) => ({
    id: s.id,
    title: s.title,
    provider: s.provider_name,
    education_level: s.education_level,
    field_of_study: s.field_of_study,
    funding_type: s.funding_type,
    location: s.location,
    status: s.status,
    verification_status: s.verification_status,
    application_deadline: s.application_deadline,
    is_rolling: s.is_rolling,
    already_saved: savedSet.has(s.id),
    eligibility_summary: s.eligibility.slice(0, 3),
    required_documents: s.required_documents.slice(0, 3),
    description: s.description.slice(0, 220),
  }));

  const prompt = [
    'You are the EduBridge scholarship matching advisor for Ugandan students.',
    `Student Profile:`,
    `- Education Level: ${educationLevel}`,
    `- Field of Study: ${fieldOfStudy}`,
    '',
    'Available Scholarships Database (JSON):',
    JSON.stringify(catalogSummary),
    '',
    'Task: Select up to 4 best-matching scholarships from the database above for this student.',
    'Prioritize verified, open scholarships that align with their education level and field of study (including "All Eligible Disciplines" where relevant).',
    'Only use exact scholarship IDs present in the database above. Never invent IDs or scholarships.',
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Be concise, factual, and encouraging. Ground every reason strictly in the provided scholarship attributes and student profile.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          recommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                scholarshipId: { type: Type.STRING },
                matchScore: { type: Type.INTEGER },
                matchLabel: { type: Type.STRING },
                reason: { type: Type.STRING },
                nextStep: { type: Type.STRING },
              },
              required: ['scholarshipId', 'matchScore', 'matchLabel', 'reason', 'nextStep'],
            },
          },
        },
        required: ['recommendations'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('The recommendation service returned an empty response.');
  }

  let parsed: { recommendations?: ScholarshipRecommendation[] };
  try {
    parsed = JSON.parse(rawText) as { recommendations?: ScholarshipRecommendation[] };
  } catch {
    throw new Error('Could not parse structured recommendations from the AI response.');
  }

  const scholarshipById = new Map(scholarships.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const validated: ScholarshipRecommendation[] = [];

  for (const item of parsed.recommendations ?? []) {
    const match = scholarshipById.get(item.scholarshipId);
    if (!match || seen.has(item.scholarshipId)) continue;
    seen.add(item.scholarshipId);
    validated.push({
      scholarshipId: item.scholarshipId,
      matchScore: Math.max(0, Math.min(100, Math.round(Number(item.matchScore) || 75))),
      matchLabel: String(item.matchLabel || 'Recommended Match').slice(0, 40),
      reason: String(item.reason || '').slice(0, 280),
      nextStep: String(item.nextStep || '').slice(0, 200),
      scholarship: match,
    });
  }

  return validated.slice(0, 4);
}
