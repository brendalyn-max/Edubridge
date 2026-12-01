import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { useAuth } from '../lib/auth-context.tsx';
import type { UserProfile } from '../lib/types.ts';

function getSafeNextPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setSession } = useAuth();
  const initialMsg = searchParams.get('message');
  const nextPath = getSafeNextPath(searchParams.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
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
        setError(
          data.error ||
            'Invalid email or password. If this is your first time here, create an account first below.'
        );
        return;
      }
      setSession(data.token, data.user);
      if (nextPath) {
        navigate(nextPath);
      } else if (data.user.role === 'partner') {
        navigate('/partner');
      } else if (data.user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(
        `Could not reach the server (${err instanceof Error ? err.message : 'connection interrupted'}). Please refresh the page and try again.`
      );
    } finally {
      setLoading(false);
    }
  };

  const signupHref = nextPath
    ? `/signup?next=${encodeURIComponent(nextPath)}`
    : '/signup';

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
          {nextPath === '/admin' ? 'Sign In for Admin Access' : 'Student Login'}
        </h1>
        <p className="mt-1.5 text-xs text-slate-600">
          {nextPath === '/admin'
            ? 'Sign in with your EduBridge account, or create a new account first if you have not registered on this site yet.'
            : 'Sign in to access your saved scholarships, weekly deadline digests, and AI matches. Browsing scholarships never requires an account.'}
        </p>

        {initialMsg && (
          <div className="mt-4 rounded-xl bg-lavender-brand px-3.5 py-2.5 text-xs font-medium text-violet-brand">
            {initialMsg}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <p>{error}</p>
            <p className="mt-1">
              First time on EduBridge?{' '}
              <Link to={signupHref} className="font-bold underline">
                Create your account first &rarr;
              </Link>
            </p>
          </div>
        )}

        <form onSubmit={(e) => void handleLogin(e)} className="mt-5 space-y-4">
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
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-brand px-4 py-3 text-sm font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-600">
          Don&apos;t have an account?{' '}
          <Link to={signupHref} className="font-semibold text-violet-brand hover:underline">
            {nextPath === '/admin' ? 'Create Account First' : 'Create Student Account'}
          </Link>
        </p>
      </div>
    </div>
  );
}
