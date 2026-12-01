import type { Content, GenerateContentResponse } from '@google/genai';
import type { ChatModelMode, GroundingSource, Scholarship } from '../../src/lib/types.ts';
import { getAiClient, parseGeminiError, withGeminiRetry } from './geminiClient.ts';
import { performLiveWebSearch } from './webSearch.ts';

const NATIVE_SEARCH_COOLDOWN_MS = 5 * 60 * 1000;
let nativeSearchCooldownUntil = 0;

function isNativeSearchInCooldown(): boolean {
  return Date.now() < nativeSearchCooldownUntil;
}

function noteNativeSearchOutcome(err: unknown): void {
  const parsed = parseGeminiError(err);
  if (
    parsed.code === 429 ||
    parsed.rawMessage.toUpperCase().includes('RESOURCE_EXHAUSTED') ||
    parsed.rawMessage.toUpperCase().includes('QUOTA')
  ) {
    nativeSearchCooldownUntil = Date.now() + NATIVE_SEARCH_COOLDOWN_MS;
  }
}

interface CachedVerifyResult {
  expiresAt: number;
  data: {
    summary: string;
    modelUsed: string;
    checkedAt: string;
    groundingSources: GroundingSource[];
  };
}

const VERIFY_CACHE_TTL_MS = 3 * 60 * 1000;
const VERIFY_CACHE_MAX_ENTRIES = 60;
const verifyCache = new Map<string, CachedVerifyResult>();

function getCachedVerify(key: string): CachedVerifyResult['data'] | null {
  const hit = verifyCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    verifyCache.delete(key);
    return null;
  }
  return hit.data;
}

function setCachedVerify(key: string, data: CachedVerifyResult['data']): void {
  if (verifyCache.size >= VERIFY_CACHE_MAX_ENTRIES) {
    const oldestKey = verifyCache.keys().next().value;
    if (oldestKey) verifyCache.delete(oldestKey);
  }
  verifyCache.set(key, { expiresAt: Date.now() + VERIFY_CACHE_TTL_MS, data });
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

function normalizeConversationMessages(
  messages: Array<{ role: 'user' | 'model'; text: string }>
): Array<{ role: 'user' | 'model'; text: string }> {
  const cleaned = messages
    .map((m) => ({
      role: m.role,
      text: m.text.trim(),
    }))
    .filter((m) => m.text.length > 0);

  while (cleaned.length > 0 && cleaned[0].role === 'model') {
    cleaned.shift();
  }

  const alternating: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const turn of cleaned) {
    const prev = alternating[alternating.length - 1];
    if (prev && prev.role === turn.role) {
      prev.text = `${prev.text}\n\n${turn.text}`;
    } else {
      alternating.push({ ...turn });
    }
  }

  return alternating;
}

function formatLiveWebResultsForPrompt(params: {
  results: Array<{ title: string; uri: string; snippet: string }>;
  officialPage: {
    url: string;
    reachable: boolean;
    statusCode?: number;
    pageTitle?: string;
    excerpt?: string;
  } | null;
}): string {
  const parts: string[] = [];

  if (params.officialPage) {
    parts.push(
      `Official Portal Check (${params.officialPage.url}): reachable=${params.officialPage.reachable}${
        params.officialPage.statusCode ? `, status=${params.officialPage.statusCode}` : ''
      }${params.officialPage.pageTitle ? `, title="${params.officialPage.pageTitle}"` : ''}`
    );
    if (params.officialPage.excerpt) {
      parts.push(`Official Page Excerpt: ${params.officialPage.excerpt}`);
    }
  }

  if (params.results.length > 0) {
    parts.push('Live Web Search Results:');
    for (const r of params.results) {
      parts.push(`- ${r.title} (${r.uri}): ${r.snippet || 'No snippet available.'}`);
    }
  }

  return parts.join('\n');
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
  notice?: string;
}> {
  const { messages, mode, useWebSearch, catalogSnapshot, studentContext } = params;
  const normalized = normalizeConversationMessages(messages);

  if (normalized.length === 0) {
    throw new Error('Please enter a message to start the conversation.');
  }

  const lastMessage = normalized[normalized.length - 1];
  if (lastMessage.role !== 'user' || !lastMessage.text) {
    throw new Error('Please enter a non-empty question for the Scholarship Advisor.');
  }

  const ai = getAiClient();

  const catalogDigest = catalogSnapshot
    .filter((s) => s.status !== 'expired')
    .slice(0, 15)
    .map(
      (s) =>
        `- ${s.title} (${s.provider_name}) | Level: ${s.education_level} | Field: ${s.field_of_study} | Funding: ${s.funding_type} | Deadline: ${
          s.is_rolling ? 'Rolling' : s.application_deadline ?? 'Check portal'
        } | Verification: ${s.verification_status} | Path: /scholarships/${s.slug}`
    )
    .join('\n');

  const profileLine =
    studentContext?.educationLevel || studentContext?.fieldOfStudy
      ? `Current signed-in student profile: ${studentContext.fullName ?? 'Student'}, Education Level: ${
          studentContext.educationLevel || 'Not specified'
        }, Field of Study: ${studentContext.fieldOfStudy || 'Not specified'}.`
      : 'Student is browsing as a guest or has not completed their profile.';

  const baseSystemInstruction = [
    'You are the EduBridge Scholarship Advisor, a warm, knowledgeable, practical guidance assistant for Ugandan students seeking verified local and international scholarships.',
    'Keep responses concise, structured with short clear bullet points when helpful, and grounded in truth.',
    'Never promise or guarantee scholarship awards, and always remind students to verify final requirements on the official provider portal before submitting documents.',
    'Warn students against scholarship scams that ask for application fees via mobile money.',
    profileLine,
    '',
    'Verified / Active EduBridge Directory Snapshot:',
    catalogDigest || 'No active scholarships listed.',
  ].join('\n');

  const priorHistory: Content[] = normalized.slice(0, -1).map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const sendWithModel = async (
    targetModel: string,
    enableNativeSearch: boolean,
    extraContext?: string,
    retries = 0
  ) => {
    const sysInstruction = extraContext
      ? `${baseSystemInstruction}\n\n${extraContext}`
      : baseSystemInstruction;
    return withGeminiRetry(async () => {
      const chat = ai.chats.create({
        model: targetModel,
        history: priorHistory,
        config: {
          systemInstruction: sysInstruction,
          maxOutputTokens: 700,
          ...(enableNativeSearch ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });
      return chat.sendMessage({
        message: lastMessage.text,
      });
    }, retries);
  };

  const preferredModel = mode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';

  if (useWebSearch) {
    let lastNativeErr: unknown;
    // Always start live server web search immediately so there is zero sequential stall
    const liveSearchPromise = performLiveWebSearch(lastMessage.text);

    if (!isNativeSearchInCooldown() && mode !== 'fast') {
      try {
        const response = await sendWithModel(preferredModel, true, undefined, 0);
        const reply = (response.text ?? '').trim();
        if (!reply) {
          throw new Error(
            'The AI advisor returned an empty response. Please try rephrasing your question.'
          );
        }
        return {
          reply,
          modelUsed: preferredModel,
          groundingSources: extractGroundingSources(response),
        };
      } catch (err) {
        lastNativeErr = err;
        noteNativeSearchOutcome(err);
        const parsed = parseGeminiError(err);
        if (!parsed.isQuotaOrUnavailable) {
          throw new Error(parsed.userMessage);
        }
      }
    }

    const liveSearch = await liveSearchPromise;
    const textModels =
      preferredModel === 'gemini-4-hydrogen'
        ? ['gemini-3.1-flash-lite', 'gemini-4-hydrogen']
        : ['gemini-3.1-flash-lite'];

    if (liveSearch.results.length > 0) {
      const webContext = [
        'Live Web Search Results retrieved right now (use these factual snippets and URLs to answer accurately; cite only URLs listed here or EduBridge /scholarships paths):',
        formatLiveWebResultsForPrompt({
          results: liveSearch.results,
          officialPage: liveSearch.officialPage,
        }),
      ].join('\n');

      for (let i = 0; i < textModels.length; i++) {
        try {
          const response = await sendWithModel(textModels[i], false, webContext, i === 0 ? 0 : 1);
          const reply = (response.text ?? '').trim();
          if (!reply) {
            throw new Error('The AI advisor returned an empty response.');
          }
          return {
            reply,
            modelUsed: textModels[i],
            groundingSources: liveSearch.sources,
          };
        } catch (err) {
          lastNativeErr = err;
          const parsed = parseGeminiError(err);
          if (i === textModels.length - 1 || !parsed.isQuotaOrUnavailable) {
            throw new Error(parsed.userMessage);
          }
        }
      }
    }

    for (let i = 0; i < textModels.length; i++) {
      try {
        const response = await sendWithModel(textModels[i], false, undefined, i === 0 ? 0 : 1);
        const reply = (response.text ?? '').trim();
        if (!reply) {
          throw new Error('The AI advisor returned an empty response.');
        }
        return {
          reply,
          modelUsed: textModels[i],
          groundingSources: [],
          notice:
            'Live Web Search returned no reachable results right now, so this answer is based on EduBridge’s verified directory.',
        };
      } catch (err) {
        lastNativeErr = err;
        const parsed = parseGeminiError(err);
        if (i === textModels.length - 1 || !parsed.isQuotaOrUnavailable) {
          throw new Error(parsed.userMessage);
        }
      }
    }
    throw new Error(parseGeminiError(lastNativeErr).userMessage);
  }

  // Standard (non-web-search) chat path
  const models =
    preferredModel === 'gemini-3.1-flash-lite'
      ? ['gemini-3.1-flash-lite']
      : ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];

  let lastErr: unknown;
  for (let i = 0; i < models.length; i++) {
    try {
      const response = await sendWithModel(models[i], false, undefined, i === 0 ? 0 : 1);
      const reply = (response.text ?? '').trim();
      if (!reply) {
        throw new Error(
          'The AI advisor returned an empty response. Please try rephrasing your question.'
        );
      }
      return {
        reply,
        modelUsed: models[i],
        groundingSources: [],
      };
    } catch (err) {
      lastErr = err;
      const parsed = parseGeminiError(err);
      if (i === models.length - 1 || !parsed.isQuotaOrUnavailable) {
        throw new Error(parsed.userMessage);
      }
    }
  }

  throw new Error(parseGeminiError(lastErr).userMessage);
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
  const cacheKey = [
    params.scholarship?.id ?? '',
    params.query.trim().toLowerCase(),
    (params.providerName ?? '').trim().toLowerCase(),
    (params.officialWebsite ?? '').trim().toLowerCase(),
  ].join('::');

  const cached = getCachedVerify(cacheKey);
  if (cached) return cached;

  const ai = getAiClient();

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

  const searchQuery = params.scholarship
    ? `${params.scholarship.title} ${params.scholarship.provider_name} scholarship 2026 2027`
    : [params.query, params.providerName].filter(Boolean).join(' ');

  const officialUrl =
    params.scholarship?.official_application_url ||
    params.scholarship?.provider_website ||
    params.officialWebsite ||
    null;

  // Kick off fast parallel web search immediately so it runs concurrently with native grounding
  const liveSearchPromise = performLiveWebSearch(searchQuery, officialUrl);
  let lastErr: unknown;

  if (!isNativeSearchInCooldown()) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a careful scholarship research assistant for Ugandan students. Use Google Search results to report accurate, current dates and official portals. Never fabricate deadlines or URLs.',
          maxOutputTokens: 650,
          tools: [{ googleSearch: {} }],
        },
      });
      const summary = (response.text ?? '').trim();
      if (!summary) {
        throw new Error('Live web verification returned no text summary.');
      }
      const result = {
        summary,
        modelUsed: 'gemini-4-hydrogen',
        checkedAt: new Date().toISOString(),
        groundingSources: extractGroundingSources(response),
      };
      setCachedVerify(cacheKey, result);
      return result;
    } catch (err) {
      lastErr = err;
      noteNativeSearchOutcome(err);
      const parsed = parseGeminiError(err);
      if (!parsed.isQuotaOrUnavailable) {
        throw new Error(parsed.userMessage);
      }
    }
  }

  const liveSearch = await liveSearchPromise;
  if (liveSearch.results.length > 0 || liveSearch.officialPage?.reachable) {
    const webEvidence = formatLiveWebResultsForPrompt({
      results: liveSearch.results,
      officialPage: liveSearch.officialPage,
    });

    const synthesisPrompt = [
      prompt,
      '',
      'Retrieved Live Web Evidence (strictly base your verification findings on these live results; do not invent dates or URLs):',
      webEvidence,
    ].join('\n');

    const synthesisModels = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];
    for (let i = 0; i < synthesisModels.length; i++) {
      const model = synthesisModels[i];
      try {
        const response = await withGeminiRetry(
          () =>
            ai.models.generateContent({
              model,
              contents: synthesisPrompt,
              config: {
                systemInstruction:
                  'You are a careful scholarship research assistant for Ugandan students. Summarize concisely what the retrieved live web search results and official portal check show about cycle status, deadlines, eligibility, and official URLs. Never fabricate dates or links.',
                maxOutputTokens: 600,
              },
            }),
          i === 0 ? 0 : 1
        );
        const summary = (response.text ?? '').trim();
        if (!summary) {
          throw new Error('Live web verification returned no text summary.');
        }
        const result = {
          summary,
          modelUsed: model,
          checkedAt: new Date().toISOString(),
          groundingSources: liveSearch.sources,
        };
        setCachedVerify(cacheKey, result);
        return result;
      } catch (err) {
        lastErr = err;
        const parsed = parseGeminiError(err);
        if (i === synthesisModels.length - 1 || !parsed.isQuotaOrUnavailable) {
          throw new Error(parsed.userMessage);
        }
      }
    }
  }

  if (lastErr) {
    throw new Error(parseGeminiError(lastErr).userMessage);
  }
  throw new Error('Live web verification could not find reachable results for this query.');
}
