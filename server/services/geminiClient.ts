import { GoogleGenAI } from '@google/genai';

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to use EduBridge AI Advisor.'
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

export interface ParsedGeminiError {
  code?: number;
  status?: string;
  rawMessage: string;
  userMessage: string;
  isTransient: boolean;
  isQuotaOrUnavailable: boolean;
}

export function parseGeminiError(err: unknown): ParsedGeminiError {
  let rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unknown AI service error.';
  let code: number | undefined =
    typeof (err as { status?: unknown })?.status === 'number'
      ? ((err as { status: number }).status)
      : undefined;
  let statusText: string | undefined;

  // @google/genai ApiError often puts a JSON string in err.message
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; message?: string; status?: string };
        code?: number;
        message?: string;
        status?: string;
      };
      const inner = parsed.error ?? parsed;
      if (typeof inner.code === 'number') code = inner.code;
      if (typeof inner.status === 'string') statusText = inner.status;
      if (typeof inner.message === 'string' && inner.message.trim()) {
        rawMessage = inner.message.trim();
      }
    } catch {
      // Keep original rawMessage if not valid JSON
    }
  }

  const upper = `${statusText ?? ''} ${rawMessage}`.toUpperCase();

  const isTransient =
    code === 503 ||
    code === 500 ||
    code === 502 ||
    code === 504 ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('FETCH FAILED') ||
    upper.includes('ECONNRESET');

  const isQuotaOrUnavailable =
    isTransient ||
    code === 429 ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('QUOTA');

  let userMessage: string;
  if (
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED') ||
    code === 403 ||
    rawMessage.includes('GEMINI_API_KEY is not configured')
  ) {
    userMessage =
      'The Gemini API key is missing, invalid, or lacks permission. Please check GEMINI_API_KEY in Settings > Secrets.';
  } else if (code === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    userMessage =
      'The AI advisor quota is temporarily reached. Wait a moment and try again, turn off Live Web Search for faster local directory answers, or check billing/quota in Settings > Secrets.';
  } else if (isTransient) {
    userMessage =
      'The AI model is temporarily experiencing high demand. Please try again in a few seconds.';
  } else if (code === 404 || upper.includes('NOT_FOUND')) {
    userMessage = 'The configured AI model could not be found. Please try again shortly.';
  } else if (code === 400 || upper.includes('INVALID_ARGUMENT')) {
    userMessage =
      'Your message could not be processed in the current thread. Try resetting the conversation and sending your question again.';
  } else {
    userMessage = rawMessage;
  }

  return {
    code,
    status: statusText,
    rawMessage,
    userMessage,
    isTransient,
    isQuotaOrUnavailable,
  };
}

export async function withGeminiRetry<T>(
  operation: () => Promise<T>,
  retries = 1,
  baseDelayMs = 600
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const parsed = parseGeminiError(err);
      if (!parsed.isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
    }
  }
  throw lastError;
}
