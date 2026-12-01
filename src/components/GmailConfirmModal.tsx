import { useEffect, useState } from 'react';
import { Loader2, Mail, Send, X } from 'lucide-react';
import {
  getAccessToken,
  googleSignIn,
} from '../lib/googleWorkspaceAuth.ts';
import {
  sendGmailMessage,
  type GmailSendDraft,
} from '../lib/gmailService.ts';

interface GmailConfirmModalProps {
  draft: GmailSendDraft | null;
  contextLabel?: string;
  onClose: () => void;
  onSent: (toEmail: string, messageId: string) => void;
}

export default function GmailConfirmModal({
  draft,
  contextLabel,
  onClose,
  onSent,
}: GmailConfirmModalProps) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (draft) {
      setTo(draft.to);
      setSubject(draft.subject);
      setBody(draft.body);
      setError(null);
    }
  }, [draft]);

  if (!draft) return null;

  const handleConfirmSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      let token = await getAccessToken();
      if (!token) {
        const signInRes = await googleSignIn();
        token = signInRes.accessToken;
      }
      const res = await sendGmailMessage(token, { to, subject, body });
      onSent(to, res.id);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not send email through Gmail.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-lavender-border bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lavender-brand text-violet-brand">
              <Mail className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-violet-brand">
                {contextLabel || 'Confirm Free Gmail Send'}
              </p>
              <h3
                id="gmail-confirm-title"
                className="font-heading text-base font-bold text-navy"
              >
                Review &amp; Send Email via Gmail
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close email confirmation dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-600">
          Confirm the recipient and message details below before sending from your
          connected Gmail account.
        </p>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleConfirmSend(e)} className="mt-4 space-y-3">
          <div>
            <label htmlFor="gmail-to" className="block text-[11px] font-bold text-navy">
              To
            </label>
            <input
              id="gmail-to"
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2 text-xs text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="gmail-subject" className="block text-[11px] font-bold text-navy">
              Subject
            </label>
            <input
              id="gmail-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2 text-xs text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="gmail-body" className="block text-[11px] font-bold text-navy">
              Message Body
            </label>
            <textarea
              id="gmail-body"
              rows={7}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2 text-xs leading-relaxed text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-4 py-2 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
            >
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {sending ? 'Sending via Gmail...' : 'Confirm & Send via Gmail'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
