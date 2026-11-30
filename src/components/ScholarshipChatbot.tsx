import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Globe,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../lib/auth-context.tsx';
import type {
  ChatApiResponse,
  ChatModelMode,
  ChatTurnMessage,
} from '../lib/types.ts';

const STARTER_PROMPTS = [
  'Which scholarships fit a Ugandan undergraduate in STEM?',
  'How do I prepare documents for Chevening or DAAD?',
  'Check latest 2026/2027 MasterCard Foundation Makerere updates',
];

export default function ScholarshipChatbot() {
  const { authFetch, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ChatModelMode>('balanced');
  const [useWebSearch, setUseWebSearch] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurnMessage[]>([
    {
      role: 'model',
      text: 'Hello! I am the EduBridge Scholarship Advisor. Ask me about eligibility, required Ugandan academic documents (UCE/UACE, transcripts), deadline planning, or turn on Live Web Search to check recent scholarship updates.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || sending) return;

    const userMsg: ChatTurnMessage = {
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    const nextThread = [...messages, userMsg];
    setMessages(nextThread);
    if (!textOverride) setInput('');
    setSending(true);
    setError(null);

    try {
      const apiMessages = nextThread
        .filter((m, idx) => !(idx === 0 && m.role === 'model'))
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await authFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          mode,
          useWebSearch,
        }),
      });

      const data = (await res.json()) as Partial<ChatApiResponse> & { error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(
          data.error || 'Could not reach the Scholarship Advisor right now.'
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: data.reply!,
          modelUsed: data.modelUsed,
          groundingSources: data.groundingSources ?? [],
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to send message right now.'
      );
    } finally {
      setSending(false);
    }
  };

  const resetChat = () => {
    setError(null);
    setMessages([
      {
        role: 'model',
        text: user
          ? `Welcome back, ${user.full_name.split(' ')[0]}! Tell me what scholarship stage or university pathway you want help planning today.`
          : 'Conversation cleared. Ask me about verified Ugandan & international scholarships, document checklists, or turn on Live Web Search for current deadlines.',
      },
    ]);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open EduBridge Scholarship Advisor chat"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-2xl bg-navy px-4 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-navy-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-brand focus-visible:ring-offset-2"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-violet-brand text-white">
          <MessageSquare className="h-4 w-4" />
        </span>
        <span className="hidden sm:inline">Scholarship Advisor</span>
      </button>
    );
  }

  return (
    <section
      aria-label="EduBridge Scholarship Advisor"
      className="fixed bottom-4 right-4 z-50 flex h-[540px] max-h-[82vh] w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-3xl border border-lavender-border bg-white shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 bg-navy px-4 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-brand text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-heading text-sm font-bold leading-tight">
              Scholarship Advisor
            </h2>
            <p className="text-[11px] text-slate-300">
              Multi-turn guidance{user ? ` · ${user.full_name.split(' ')[0]}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={resetChat}
            title="Start new conversation"
            aria-label="Reset conversation"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close Scholarship Advisor"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mode & Live Web Search Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lavender-border bg-lavender-surface px-4 py-2 text-[11px]">
        <div className="inline-flex rounded-xl border border-lavender-border bg-white p-0.5">
          <button
            type="button"
            disabled={useWebSearch}
            onClick={() => setMode('balanced')}
            className={`rounded-lg px-2.5 py-1 font-semibold transition ${
              mode === 'balanced' || useWebSearch
                ? 'bg-violet-brand text-white'
                : 'text-slate-600 hover:text-navy'
            }`}
          >
            Balanced
          </button>
          <button
            type="button"
            disabled={useWebSearch}
            onClick={() => setMode('fast')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition disabled:opacity-50 ${
              mode === 'fast' && !useWebSearch
                ? 'bg-violet-brand text-white'
                : 'text-slate-600 hover:text-navy'
            }`}
          >
            <Zap className="h-3 w-3" />
            Fast
          </button>
        </div>

        <button
          type="button"
          onClick={() => setUseWebSearch((v) => !v)}
          aria-pressed={useWebSearch}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 font-semibold transition ${
            useWebSearch
              ? 'border-violet-brand bg-violet-brand/10 text-violet-brand'
              : 'border-lavender-border bg-white text-slate-600 hover:text-navy'
          }`}
        >
          <Globe className="h-3 w-3" />
          Live Web Search {useWebSearch ? 'On' : 'Off'}
        </button>
      </div>

      {/* Scrollable Conversation Thread */}
      <div
        ref={scrollRef}
        className="flex-1 space-y-3 overflow-y-auto bg-lavender-surface/50 px-4 py-4"
      >
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                msg.role === 'user'
                  ? 'bg-violet-brand text-white'
                  : 'border border-lavender-border bg-white text-navy'
              }`}
            >
              {msg.text}

              {msg.role === 'model' &&
                msg.groundingSources &&
                msg.groundingSources.length > 0 && (
                  <div className="mt-2.5 border-t border-lavender-border pt-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Google Search Sources
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {msg.groundingSources.slice(0, 5).map((src, i) => (
                        <li key={i}>
                          <a
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-brand hover:underline"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="line-clamp-1">{src.title}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>
            {msg.modelUsed && (
              <span className="mt-1 px-1 text-[10px] text-slate-400">
                {msg.modelUsed}
              </span>
            )}
          </div>
        ))}

        {messages.length === 1 && (
          <div className="space-y-1.5 pt-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Suggested Questions
            </p>
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="block w-full rounded-xl border border-lavender-border bg-white px-3 py-2 text-left text-[11px] font-medium text-navy transition hover:border-violet-brand hover:bg-lavender-brand/40"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {sending && (
          <div className="flex items-start">
            <div className="rounded-2xl border border-lavender-border bg-white px-3.5 py-2.5 text-xs text-slate-500">
              {useWebSearch
                ? 'Searching verified web sources...'
                : 'Thinking through your scholarship options...'}
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {error}
          </div>
        )}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex items-center gap-2 border-t border-lavender-border bg-white p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          placeholder="Ask about deadlines, eligibility, essays..."
          aria-label="Message EduBridge Scholarship Advisor"
          className="flex-1 rounded-xl border border-lavender-border bg-lavender-surface px-3 py-2 text-xs text-navy placeholder:text-slate-400 focus:border-violet-brand focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send message"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-brand text-white transition hover:bg-violet-hover disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
