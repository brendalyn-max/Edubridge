import { GoogleGenAI, type Content, type GenerateContentResponse } from '@google/genai';
import type { ChatModelMode, GroundingSource, Scholarship } from '../../src/lib/types.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to use EduBridge AI Advisor and Live Search Verification.'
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

function extractGroundingSources(response: GenerateContentResponse): GroundingSource[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of chunks) {
    const uri = chunk?.web?.uri?.trim();
    if (!uri || seen.has(uri)) continue;
    if (!uri.startsWith('https://') && !uri.startsWith('http://')) continue;
    seen.add(uri);
    sources.push({
      uri,
      title: (chunk?.web?.title ?? uri).trim() || uri,
    });
  }
  return sources;
}

export async function runScholarshipAdvisorChat(params: {
  messages: Array<{ role: 'user' | 'model'; text: string }>;
  mode: ChatModelMode;
  useWebSearch: boolean;
  catalogSnapshot: Scholarship[];
  studentContext?: {
    fullName?: string;
    educationLevel?: string;
    fieldOfStudy?: string;
  };
}): Promise<{
  reply: string;
  modelUsed: string;
  groundingSources: GroundingSource[];
}> {
  const { messages, mode, useWebSearch, catalogSnapshot, studentContext } = params;
  if (messages.length === 0) {
    throw new Error('Please enter a message to start the conversation.');
  }

  const lastMessage = messages[messages.length - 1];
  if (lastMessage.role !== 'user' || !lastMessage.text.trim()) {
    throw new Error('The latest message must be a non-empty user prompt.');
  }

  const ai = getAiClient();
  // Live Google Search grounding uses gemini-4-hydrogen; fast non-grounded replies use gemini-3.1-flash-lite.
  const model = useWebSearch
    ? 'gemini-4-hydrogen'
    : mode === 'fast'
      ? 'gemini-3.1-flash-lite'
      : 'gemini-4-hydrogen';

  const catalogDigest = catalogSnapshot
    .filter((s) => s.status !== 'expired')
    .slice(0, 12)
    .map(
      (s) =>
        `- ${s.title} (${s.provider_name}) | Level: ${s.education_level} | Field: ${s.field_of_study} | Funding: ${s.funding_type} | Deadline: ${
          s.is_rolling ? 'Rolling' : s.application_deadline ?? 'Check portal'
        } | Verification: ${s.verification_status} | Slug: /scholarships/${s.slug}`
    )
    .join('\n');

  const profileLine =
    studentContext?.educationLevel || studentContext?.fieldOfStudy
      ? `Current signed-in student profile: ${studentContext.fullName ?? 'Student'}, Education Level: ${
          studentContext.educationLevel || 'Not specified'
        }, Field of Study: ${studentContext.fieldOfStudy || 'Not specified'}.`
      : 'Student is browsing as a guest or has not completed their profile.';

  const systemInstruction = [
    'You are the EduBridge Scholarship Advisor, a warm, knowledgeable, practical guidance assistant for Ugandan students seeking verified local and international scholarships.',
    'Keep responses concise, structured with short clear bullet points when helpful, and grounded in truth.',
    'Never promise or guarantee scholarship awards, and always remind students to verify final requirements on the official provider portal before submitting documents.',
    'Warn students against scholarship scams that ask for application fees via mobile money.',
    profileLine,
    '',
    'Verified / Active EduBridge Directory Snapshot:',
    catalogDigest || 'No active scholarships listed.',
  ].join('\n');

  const priorHistory: Content[] = messages.slice(0, -1).map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const chat = ai.chats.create({
    model,
    history: priorHistory,
    config: {
      systemInstruction,
      ...(useWebSearch ? { tools: [{ googleSearch: {} }] } : {}),
    },
  });

  const response = await chat.sendMessage({
    message: lastMessage.text.trim(),
  });

  const reply = (response.text ?? '').trim();
  if (!reply) {
    throw new Error('The AI advisor returned an empty response. Please try rephrasing your question.');
  }

  return {
    reply,
    modelUsed: model,
    groundingSources: useWebSearch ? extractGroundingSources(response) : [],
  };
}

export async function verifyScholarshipWithGoogleSearch(params: {
  query: string;
  scholarship?: Scholarship | null;
  providerName?: string;
  officialWebsite?: string;
}): Promise<{
  summary: string;
  modelUsed: string;
  checkedAt: string;
  groundingSources: GroundingSource[];
}> {
  const ai = getAiClient();
  const model = 'gemini-4-hydrogen';

  const prompt = params.scholarship
    ? [
        `Check the latest official 2026 and 2027 cycle status, application deadlines, eligibility highlights, and official portal details for the scholarship "${params.scholarship.title}" offered by "${params.scholarship.provider_name}" (provider website: ${params.scholarship.provider_website}).`,
        'Specifically focus on applicability to Ugandan students if relevant. Note clearly whether applications appear currently open, upcoming, or closed based on live search results.',
      ].join('\n')
    : [
        `Search for verified, current 2026 and 2027 scholarship information matching this query for Ugandan applicants: "${params.query}".`,
        params.providerName ? `Provider: ${params.providerName}.` : '',
        params.officialWebsite ? `Reported website: ${params.officialWebsite}.` : '',
        'Summarize whether it appears authentic and active, plus official deadlines, eligibility, and official portal URLs clearly and concisely.',
      ]
        .filter(Boolean)
        .join('\n');

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a careful scholarship research assistant for Ugandan students. Use Google Search results to report accurate, current dates and official portals. Never fabricate deadlines or URLs.',
      tools: [{ googleSearch: {} }],
    },
  });

  const summary = (response.text ?? '').trim();
  if (!summary) {
    throw new Error('Live Google Search verification returned no text summary.');
  }

  return {
    summary,
    modelUsed: model,
    checkedAt: new Date().toISOString(),
    groundingSources: extractGroundingSources(response),
  };
}
