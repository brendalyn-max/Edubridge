import type { GroundingSource } from '../../src/lib/types.ts';

export interface LiveWebSearchItem {
  title: string;
  uri: string;
  snippet: string;
}

export interface LiveOfficialPageCheck {
  url: string;
  reachable: boolean;
  statusCode?: number;
  pageTitle?: string;
  excerpt?: string;
}

export interface LiveWebSearchResult {
  results: LiveWebSearchItem[];
  officialPage: LiveOfficialPageCheck | null;
  sources: GroundingSource[];
}

const SEARCH_CACHE_TTL_MS = 3 * 60 * 1000;
const SEARCH_CACHE_MAX_ENTRIES = 80;
const searchCache = new Map<string, { expiresAt: number; data: LiveWebSearchResult }>();

function getCachedSearch(key: string): LiveWebSearchResult | null {
  const hit = searchCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    searchCache.delete(key);
    return null;
  }
  return hit.data;
}

function setCachedSearch(key: string, data: LiveWebSearchResult): void {
  if (searchCache.size >= SEARCH_CACHE_MAX_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey) searchCache.delete(oldestKey);
  }
  searchCache.set(key, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, data });
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '));
}

function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function searchDuckDuckGoLite(query: string): Promise<LiveWebSearchItem[]> {
  const url = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(2800),
  });

  if (!res.ok) return [];
  const html = await res.text();

  const links = [
    ...html.matchAll(
      /<a[^>]+href="([^"]+)"[^>]*class=['"]result-link['"][^>]*>([\s\S]*?)<\/a>/gi
    ),
  ];
  const snippets = [
    ...html.matchAll(/<td[^>]*class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/gi),
  ];

  const items: LiveWebSearchItem[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < links.length && items.length < 6; i++) {
    let targetUrl = decodeHtmlEntities(links[i][1]);
    const uddgMatch = /[?&]uddg=([^&]+)/.exec(targetUrl);
    if (uddgMatch) {
      try {
        targetUrl = decodeURIComponent(uddgMatch[1]);
      } catch {
        continue;
      }
    } else if (targetUrl.startsWith('//')) {
      targetUrl = `https:${targetUrl}`;
    }

    if (!isSafePublicHttpUrl(targetUrl)) continue;
    if (targetUrl.includes('duckduckgo.com/y.js')) continue;
    if (seen.has(targetUrl)) continue;
    seen.add(targetUrl);

    const title = stripTags(links[i][2]) || targetUrl;
    const snippet = snippets[i]?.[1] ? stripTags(snippets[i][1]) : '';
    items.push({ title, uri: targetUrl, snippet });
  }

  return items;
}

async function searchBingRss(query: string): Promise<LiveWebSearchItem[]> {
  const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=en-US&format=rss`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(2800),
  });

  if (!res.ok) return [];
  const xml = await res.text();

  const items: LiveWebSearchItem[] = [];
  const seen = new Set<string>();
  for (const match of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    if (items.length >= 6) break;
    const block = match[1];
    const title = stripTags((/<title>([\s\S]*?)<\/title>/i.exec(block) ?? [])[1] ?? '');
    const link = decodeHtmlEntities((/<link>([\s\S]*?)<\/link>/i.exec(block) ?? [])[1] ?? '');
    const desc = stripTags((/<description>([\s\S]*?)<\/description>/i.exec(block) ?? [])[1] ?? '');
    if (!link || !isSafePublicHttpUrl(link) || seen.has(link)) continue;
    seen.add(link);
    items.push({ title: title || link, uri: link, snippet: desc });
  }
  return items;
}

export async function checkOfficialScholarshipPage(
  rawUrl?: string | null
): Promise<LiveOfficialPageCheck | null> {
  if (!rawUrl || !isSafePublicHttpUrl(rawUrl)) return null;
  try {
    const res = await fetch(rawUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; EduBridgeVerifier/1.0)',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(3000),
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('text/html')) {
      return {
        url: res.url || rawUrl,
        reachable: res.ok,
        statusCode: res.status,
      };
    }
    const html = (await res.text()).slice(0, 60000);
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    const cleanedBody = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
    const excerpt = stripTags(cleanedBody).slice(0, 900);
    return {
      url: res.url || rawUrl,
      reachable: res.ok,
      statusCode: res.status,
      pageTitle: titleMatch ? stripTags(titleMatch[1]) : undefined,
      excerpt,
    };
  } catch {
    return {
      url: rawUrl,
      reachable: false,
    };
  }
}

function toFocusedSearchQuery(raw: string): string {
  const cleaned = raw
    .replace(/[?!.]+/g, ' ')
    .replace(
      /\b(what is|what are|tell me|can you|could you|please|check|find|show me|latest|updates?|about|for the)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned.length >= 4 ? cleaned : raw.trim();
  return /\bscholarship|grant|fellowship|bursary|tuition\b/i.test(base)
    ? base
    : `${base} scholarship`;
}

export async function performLiveWebSearch(
  query: string,
  officialUrl?: string | null
): Promise<LiveWebSearchResult> {
  const searchQuery = toFocusedSearchQuery(query);
  const cacheKey = `${searchQuery.toLowerCase()}::${(officialUrl ?? '').trim().toLowerCase()}`;
  const cached = getCachedSearch(cacheKey);
  if (cached) return cached;

  const [ddgOutcome, bingOutcome, officialOutcome] = await Promise.allSettled([
    searchDuckDuckGoLite(searchQuery),
    searchBingRss(searchQuery),
    checkOfficialScholarshipPage(officialUrl),
  ]);

  const ddgResults = ddgOutcome.status === 'fulfilled' ? ddgOutcome.value : [];
  const bingResults = bingOutcome.status === 'fulfilled' ? bingOutcome.value : [];
  const officialPage = officialOutcome.status === 'fulfilled' ? officialOutcome.value : null;

  const results: LiveWebSearchItem[] = [];
  const seenUrls = new Set<string>();

  for (const item of [...ddgResults, ...bingResults]) {
    if (results.length >= 6) break;
    if (seenUrls.has(item.uri)) continue;
    seenUrls.add(item.uri);
    results.push(item);
  }

  const sources: GroundingSource[] = [];
  const seenSourceUrls = new Set<string>();

  if (officialPage?.reachable && isSafePublicHttpUrl(officialPage.url)) {
    seenSourceUrls.add(officialPage.url);
    sources.push({
      uri: officialPage.url,
      title: officialPage.pageTitle || 'Official Provider Portal',
    });
  }

  for (const r of results) {
    if (!seenSourceUrls.has(r.uri)) {
      seenSourceUrls.add(r.uri);
      sources.push({ uri: r.uri, title: r.title });
    }
  }

  const payload: LiveWebSearchResult = { results, officialPage, sources };
  if (results.length > 0 || officialPage?.reachable) {
    setCachedSearch(cacheKey, payload);
  }
  return payload;
}
