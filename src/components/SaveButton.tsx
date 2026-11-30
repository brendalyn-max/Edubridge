import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import { useAuth } from '../lib/auth-context.tsx';

interface SaveButtonProps {
  scholarshipId: string;
  compact?: boolean;
  onChange?: (saved: boolean) => void;
}

export default function SaveButton({
  scholarshipId,
  compact = false,
  onChange,
}: SaveButtonProps) {
  const { user, savedIds, setSavedIds, authFetch } = useAuth();
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const saved = savedIds.includes(scholarshipId);

  const handleToggle = async () => {
    if (!user) {
      navigate('/login?message=Sign+in+to+save+scholarships+to+your+dashboard');
      return;
    }

    setBusy(true);
    try {
      const res = await authFetch(`/api/saved/${encodeURIComponent(scholarshipId)}`, {
        method: saved ? 'DELETE' : 'POST',
      });
      if (res.ok) {
        const nextSaved = !saved;
        setSavedIds((prev) =>
          nextSaved
            ? prev.includes(scholarshipId)
              ? prev
              : [...prev, scholarshipId]
            : prev.filter((id) => id !== scholarshipId)
        );
        onChange?.(nextSaved);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleToggle()}
      disabled={busy}
      aria-label={saved ? 'Remove from saved scholarships' : 'Save scholarship'}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-brand ${
        saved
          ? 'border-violet-brand bg-lavender-brand text-violet-brand'
          : 'border-lavender-border bg-white text-slate-600 hover:border-violet-brand/50 hover:text-navy'
      } ${compact ? 'h-9 w-9' : 'px-3.5 py-2.5 text-xs font-semibold'}`}
    >
      <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
      {!compact && <span>{saved ? 'Saved' : 'Save'}</span>}
    </button>
  );
}
