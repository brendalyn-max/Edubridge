import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '../lib/auth-context.tsx';
import type { UserProfile } from '../lib/types.ts';
import {
  EDUCATION_LEVELS,
  FIELDS_OF_STUDY,
  getFieldLabel,
  validatePassword,
} from '../lib/validation.ts';

function getSafeNextPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

export default function SignUpPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, logout, setSession } = useAuth();
  const nextPath = getSafeNextPath(searchParams.get('next'));

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [emailDigestEnabled, setEmailDigestEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    const pwError = validatePassword(password);
    if (pwError) {
      setError(pwError);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          education_level: educationLevel,
          field_of_study: fieldOfStudy,
          email_digest_enabled: emailDigestEnabled,
        }),
      });
      const rawText = await res.text();
      let data: { token?: string; user?: UserProfile; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        setError(
          `Server returned HTTP ${res.status}. Please refresh the page and try again.`
        );
        return;
      }
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || `Could not create account (HTTP ${res.status}).`);
        return;
      }
      setSession(data.token, data.user);
      navigate(nextPath || '/dashboard');
    } catch (err) {
      setError(
        `Could not reach the server (${err instanceof Error ? err.message : 'connection interrupted'}). Please refresh the page and try again.`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-lavender-border bg-white p-7 shadow-card sm:p-8">
        <div className="mb-4 flex items-center gap-2.5">
          <img
            src="/edubridge-mark.jpeg"
            alt="EduBridge emblem"
            className="h-9 w-9 object-contain mix-blend-multiply"
          />
          <span className="font-heading text-base font-bold text-navy">
            Edu<span className="text-violet-brand">Bridge</span>
          </span>
        </div>
        <h1 className="font-heading text-2xl font-bold text-navy">
          {nextPath === '/admin'
            ? 'Create Administrator Account'
            : 'Create Student Account'}
        </h1>
        <p className="mt-1.5 text-xs text-slate-600">
          {nextPath === '/admin'
            ? 'Register your EduBridge administrator credentials, then verify your Admin Console passcode on the next step.'
            : 'Save scholarships, get tailored recommendations, and receive weekly deadline reminders. EduBridge never shares your information with third parties.'}
        </p>

        {user && nextPath !== '/admin' && (
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="min-w-0">
                <p className="font-bold">
                  You are already registered and signed in as {user.full_name}
                </p>
                <p className="mt-0.5 truncate text-emerald-800">{user.email}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Go to My Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/discover"
                className="rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                Browse Scholarships
              </Link>
              <button
                type="button"
                onClick={logout}
                className="rounded-xl px-2.5 py-2 text-xs font-semibold text-emerald-800 hover:underline"
              >
                Sign out
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSignUp(e)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="fullName" className="block text-xs font-bold text-navy">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-bold text-navy">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
          </div>

          {nextPath !== '/admin' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="eduLevel" className="block text-xs font-bold text-navy">
                  Education Level
                </label>
                <select
                  id="eduLevel"
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2.5 text-xs font-medium text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
                >
                  <option value="">Select (optional)</option>
                  {EDUCATION_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fieldStudy" className="block text-xs font-bold text-navy">
                  {educationLevel === 'Secondary / A-Level'
                    ? 'A-Level Track (optional)'
                    : 'Field of Study'}
                </label>
                <select
                  id="fieldStudy"
                  value={fieldOfStudy}
                  onChange={(e) => setFieldOfStudy(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3 py-2.5 text-xs font-medium text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
                >
                  <option value="">Select (optional)</option>
                  {FIELDS_OF_STUDY.map((f) => (
                    <option key={f} value={f}>
                      {getFieldLabel(f, educationLevel)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="password" className="block text-xs font-bold text-navy">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-lavender-surface px-3.5 py-2.5 text-sm text-navy focus:border-violet-brand focus:bg-white focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Minimum 8 characters, at least 1 uppercase letter and 1 number.
            </p>
          </div>

          {nextPath !== '/admin' && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-lavender-border bg-lavender-surface p-3 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={emailDigestEnabled}
                onChange={(e) => setEmailDigestEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-brand focus:ring-violet-brand"
              />
              <span>
                Send me a weekly email digest when my saved scholarships have deadlines
                approaching within 30 days.
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-hover disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating your account...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                {nextPath === '/admin' ? 'Continue to Admin Setup' : 'Create Account'}
              </>
            )}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-600">
          Already have an account?{' '}
          <Link
            to={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'}
            className="font-semibold text-violet-brand hover:underline"
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
