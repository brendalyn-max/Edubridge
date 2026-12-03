import type { ChatModelMode, GroundingSource, Scholarship } from '../../src/lib/types.ts';
import { performLiveWebSearch } from './webSearch.ts';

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

function formatDeadline(s: Scholarship): string {
  if (s.is_rolling) return 'Rolling Admissions';
  return s.application_deadline || 'Check official portal';
}

function scoreScholarshipForQuery(
  s: Scholarship,
  tokens: string[],
  studentContext?: { educationLevel?: string; fieldOfStudy?: string }
): number {
  let score = 0;
  const hay = [
    s.title,
    s.provider_name,
    s.education_level,
    s.field_of_study,
    s.funding_type,
    s.location,
    s.description,
    ...s.eligibility,
    ...s.benefits,
  ]
    .join(' ')
    .toLowerCase();

  for (const tok of tokens) {
    if (hay.includes(tok)) {
      score += 10;
    }
  }

  if (
    studentContext?.educationLevel &&
    s.education_level.toLowerCase() === studentContext.educationLevel.toLowerCase()
  ) {
    score += 6;
  }
  if (
    studentContext?.fieldOfStudy &&
    (s.field_of_study.toLowerCase().includes(studentContext.fieldOfStudy.toLowerCase()) ||
      s.field_of_study === 'All Eligible Disciplines')
  ) {
    score += 4;
  }
  if (s.status !== 'expired') score += 5;
  if (s.is_featured) score += 2;
  return score;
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
  const { messages, useWebSearch, catalogSnapshot, studentContext } = params;
  const lastTurn = [...messages].reverse().find((m) => m.role === 'user')?.text ?? '';
  const lower = lastTurn.toLowerCase();
  const visible = catalogSnapshot.filter((s) => s.status !== 'expired');
  const pool = visible.length > 0 ? visible : catalogSnapshot;

  const sources: GroundingSource[] = [];
  let webSummaryLines: string[] = [];

  if (useWebSearch && lastTurn.trim().length >= 3) {
    try {
      const live = await performLiveWebSearch(lastTurn);
      for (const s of live.sources.slice(0, 4)) {
        sources.push(s);
      }
      if (live.results.length > 0) {
        webSummaryLines = live.results
          .slice(0, 3)
          .map((r) => `- **${r.title}** (${r.uri})${r.snippet ? `: ${r.snippet}` : ''}`);
      }
    } catch {
      // Ignore web lookup timeouts and continue with local catalog answer
    }
  }

  // Intent matching over local verified catalog
  let matched: Scholarship[] = [];

  if (
    lower.includes('s.5') ||
    lower.includes('s5') ||
    lower.includes('s.6') ||
    lower.includes('s6') ||
    lower.includes('a level') ||
    lower.includes('a-level') ||
    lower.includes('secondary') ||
    lower.includes('uace') ||
    lower.includes('uce')
  ) {
    matched = pool.filter((s) => s.education_level === 'Secondary / A-Level');
  } else if (
    lower.includes('undergrad') ||
    lower.includes('bachelor') ||
    lower.includes('degree')
  ) {
    matched = pool.filter((s) => s.education_level === 'Undergraduate');
  } else if (
    lower.includes('diploma') ||
    lower.includes('vocational') ||
    lower.includes('bootcamp') ||
    lower.includes('short course')
  ) {
    matched = pool.filter((s) => s.education_level === 'Diploma / Vocational');
  } else if (
    lower.includes('master') ||
    lower.includes('phd') ||
    lower.includes('postgrad') ||
    lower.includes('chevening') ||
    lower.includes('qecs')
  ) {
    matched = pool.filter((s) => s.education_level === 'Postgraduate');
  }

  if (matched.length === 0) {
    const tokens = lower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !['the', 'and', 'for', 'with', 'how', 'what', 'can', 'are'].includes(t));

    matched = [...pool]
      .map((s) => ({
        scholarship: s,
        score: scoreScholarshipForQuery(s, tokens, studentContext),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.scholarship);
  }

  const parts: string[] = [];

  if (/^(hi|hello|hey|good morning|good afternoon)\b/i.test(lower.trim())) {
    parts.push(
      `Hello${studentContext?.fullName ? ` ${studentContext.fullName.split(' ')[0]}` : ''}! Here are verified scholarship options currently open on EduBridge:`
    );
  } else if (lower.includes('document') || lower.includes('prepare') || lower.includes('checklist')) {
    parts.push(
      'For Ugandan scholarship applications, keep clear scanned copies of your **National ID (or Birth Certificate/Passport)**, certified **UCE/UACE or university transcripts**, **admission/recommendation letters**, and a concise **personal statement**. Here are matching opportunities and their exact document lists:'
    );
  } else if (lower.includes('deadline') || lower.includes('closing') || lower.includes('soon')) {
    matched = [...pool]
      .filter((s) => s.application_deadline)
      .sort(
        (a, b) =>
          new Date(a.application_deadline!).getTime() -
          new Date(b.application_deadline!).getTime()
      )
      .slice(0, 4);
    parts.push('Here are the closest upcoming scholarship deadlines in our verified directory:');
  } else {
    parts.push(
      `Here are the top verified EduBridge opportunities matching your question${
        studentContext?.educationLevel ? ` (${studentContext.educationLevel})` : ''
      }:`
    );
  }

  for (const s of matched.slice(0, 3)) {
    const docs = s.required_documents.slice(0, 2).join('; ');
    parts.push(
      `- **${s.title}** (${s.provider_name})\n  Level: ${s.education_level} · Funding: ${s.funding_type} · Deadline: ${formatDeadline(s)}\n  Key documents: ${docs || 'Check official portal'}${
        s.official_application_url ? `\n  Official Portal: ${s.official_application_url}` : ''
      }`
    );
  }

  if (webSummaryLines.length > 0) {
    parts.push('\n**Live Web Results:**\n' + webSummaryLines.join('\n'));
  }

  parts.push(
    '\nAlways verify final closing dates directly on the official provider website and never pay an application fee.'
  );

  return {
    reply: parts.join('\n\n'),
    modelUsed: 'edubridge-local-advisor',
    groundingSources: sources,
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
  const cacheKey = [
    params.scholarship?.id ?? '',
    params.query.trim().toLowerCase(),
    (params.providerName ?? '').trim().toLowerCase(),
    (params.officialWebsite ?? '').trim().toLowerCase(),
  ].join('::');

  const cached = getCachedVerify(cacheKey);
  if (cached) return cached;

  const searchQuery = params.scholarship
    ? `${params.scholarship.title} ${params.scholarship.provider_name} scholarship`
    : [params.query, params.providerName].filter(Boolean).join(' ');

  const officialUrl =
    params.scholarship?.official_application_url ||
    params.scholarship?.provider_website ||
    params.officialWebsite ||
    null;

  const liveSearch = await performLiveWebSearch(searchQuery, officialUrl);
  const lines: string[] = [];

  if (params.scholarship) {
    lines.push(
      `**Directory Check:** ${params.scholarship.title} (${params.scholarship.provider_name}) — ${params.scholarship.education_level}, Status: ${params.scholarship.status.toUpperCase()}, Deadline: ${formatDeadline(params.scholarship)}.`
    );
  }

  if (liveSearch.officialPage) {
    if (liveSearch.officialPage.reachable) {
      lines.push(
        `**Official Website Status:** Reachable (HTTP ${liveSearch.officialPage.statusCode ?? 200})${
          liveSearch.officialPage.pageTitle
            ? ` — Page title: "${liveSearch.officialPage.pageTitle}"`
            : ''
        }.`
      );
      if (liveSearch.officialPage.excerpt) {
        lines.push(`**Page Excerpt:** ${liveSearch.officialPage.excerpt.slice(0, 380)}...`);
      }
    } else {
      lines.push(
        `**Official Website Status:** Could not reach ${liveSearch.officialPage.url} directly right now. Confirm manually in your browser before publishing.`
      );
    }
  }

  if (liveSearch.results.length > 0) {
    lines.push('**Web Search Matches:**');
    for (const item of liveSearch.results.slice(0, 4)) {
      lines.push(`- ${item.title}${item.snippet ? ` — ${item.snippet}` : ''}`);
    }
  } else if (!liveSearch.officialPage?.reachable) {
    lines.push(
      'No external web snippets returned for this query right now. Open the official provider link directly in your browser to verify dates manually.'
    );
  }

  const result = {
    summary: lines.join('\n\n'),
    modelUsed: 'edubridge-free-web-verifier',
    checkedAt: new Date().toISOString(),
    groundingSources: liveSearch.sources,
  };
  setCachedVerify(cacheKey, result);
  return result;
}
