import { useState } from 'react';
import { CheckSquare, Square } from 'lucide-react';

export default function DocumentChecklist({ documents }: { documents: string[] }) {
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const readyCount = documents.filter((_, i) => checked[i]).length;

  return (
    <section className="rounded-2xl border border-lavender-border bg-white p-6 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-bold text-navy">Required Documents</h2>
          <p className="mt-1 text-xs text-slate-500">
            Use this checklist to prepare your application packet before visiting the
            official portal.
          </p>
        </div>
        <span className="rounded-lg bg-lavender-brand px-3 py-1 text-xs font-semibold tabular-nums text-violet-brand">
          {readyCount} of {documents.length} ready
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {documents.map((doc, idx) => {
          const isChecked = !!checked[idx];
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }))}
              className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                isChecked
                  ? 'border-violet-brand/40 bg-lavender-brand/50'
                  : 'border-lavender-border bg-lavender-surface/60 hover:border-violet-brand/30'
              }`}
            >
              {isChecked ? (
                <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-violet-brand" />
              ) : (
                <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              )}
              <span className="text-xs font-medium leading-relaxed text-navy">{doc}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
