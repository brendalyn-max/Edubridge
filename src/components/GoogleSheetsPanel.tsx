import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Mail,
  Save,
  Table2,
} from 'lucide-react';
import {
  buildCsvContent,
  buildGmailWebComposeUrl,
  buildMailtoUrl,
  buildPendingInquiriesEmailDraft,
  downloadCsvFile,
  extractSpreadsheetId,
  getTableRowsForTab,
  SHEET_TAB_META,
  type SheetExportPayload,
  type SheetTabKey,
} from '../lib/freeExportAndEmail.ts';

interface GoogleSheetsPanelProps {
  savedSpreadsheetId: string | null;
  onSaveSpreadsheetId: (spreadsheetId: string | null) => Promise<void>;
  syncData: SheetExportPayload;
  onOpenAppsScriptTab?: () => void;
}

export default function GoogleSheetsPanel({
  savedSpreadsheetId,
  onSaveSpreadsheetId,
  syncData,
  onOpenAppsScriptTab,
}: GoogleSheetsPanelProps) {
  const [sheetInput, setSheetInput] = useState(savedSpreadsheetId ?? '');
  const [selectedTab, setSelectedTab] = useState<SheetTabKey>('inquiries');
  const [savingId, setSavingId] = useState(false);
  const [copiedState, setCopiedState] = useState<'csv' | 'email' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [adminNotifyEmail, setAdminNotifyEmail] = useState('');

  useEffect(() => {
    if (savedSpreadsheetId && !sheetInput) {
      setSheetInput(savedSpreadsheetId);
    }
  }, [savedSpreadsheetId, sheetInput]);

  const activeRows = getTableRowsForTab(selectedTab, syncData);
  const activeMeta = SHEET_TAB_META[selectedTab];
  const savedSheetUrl = savedSpreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${encodeURIComponent(savedSpreadsheetId)}/edit`
    : null;

  const pendingDraft = buildPendingInquiriesEmailDraft({
    toEmail: adminNotifyEmail.trim(),
    inquiries: syncData.partnerInquiries,
    adminDashboardUrl: `${window.location.origin}/admin?tab=partners`,
  });

  const handleSaveSheetLink = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const trimmed = sheetInput.trim();
    if (!trimmed) {
      setSavingId(true);
      try {
        await onSaveSpreadsheetId(null);
        setStatusMessage('Cleared saved Google Sheet link.');
      } finally {
        setSavingId(false);
      }
      return;
    }

    const id = extractSpreadsheetId(trimmed);
    if (!id) {
      setErrorMessage('Paste a valid Google Sheets URL or Spreadsheet ID.');
      return;
    }

    setSavingId(true);
    try {
      await onSaveSpreadsheetId(id);
      setSheetInput(id);
      setStatusMessage('Saved your Google Sheet link inside EduBridge.');
    } catch {
      setErrorMessage('Could not save your Google Sheet link.');
    } finally {
      setSavingId(false);
    }
  };

  const handleCopyCsv = async () => {
    try {
      await navigator.clipboard.writeText(buildCsvContent(activeRows));
      setCopiedState('csv');
      setStatusMessage(
        `Copied ${activeMeta.title} (${Math.max(0, activeRows.length - 1)} row(s)) to clipboard. You can paste directly into Google Sheets.`
      );
      window.setTimeout(() => setCopiedState(null), 2500);
    } catch {
      setErrorMessage('Clipboard access failed. Use Download CSV instead.');
    }
  };

  const handleCopyPendingEmail = async () => {
    try {
      await navigator.clipboard.writeText(
        `To: ${pendingDraft.to || '(your email)'}\nSubject: ${pendingDraft.subject}\n\n${pendingDraft.body}`
      );
      setCopiedState('email');
      setStatusMessage('Copied pending inquiries email draft to clipboard.');
      window.setTimeout(() => setCopiedState(null), 2500);
    } catch {
      setErrorMessage('Could not copy email draft.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-lavender-border bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
              <h2 className="font-heading text-base font-bold text-navy">
                Free Google Sheets Export &amp; Sheet Shortcut ($0 — No Cloud Billing)
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Export live EduBridge records as CSV files for Google Sheets, copy rows
              straight to your clipboard, or connect the free Google Apps Script bridge
              for automatic row syncing without any Google Cloud billing account.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={savedSheetUrl || 'https://sheets.new'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              {savedSheetUrl ? 'Open My Google Sheet' : 'Create Free Google Sheet'}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {onOpenAppsScriptTab && (
              <button
                type="button"
                onClick={onOpenAppsScriptTab}
                className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-lavender-surface px-3.5 py-2 text-xs font-semibold text-violet-brand hover:border-violet-brand"
              >
                Auto-Sync via Apps Script ($0)
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {errorMessage}
          </div>
        )}

        {/* Save Google Sheet URL Shortcut */}
        <div className="mt-5 flex flex-col gap-2 rounded-xl border border-lavender-border bg-lavender-surface p-4 sm:flex-row sm:items-center">
          <input
            type="text"
            value={sheetInput}
            onChange={(e) => setSheetInput(e.target.value)}
            placeholder="Optional: paste your Google Sheet URL or ID to pin a shortcut button here..."
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-navy focus:border-violet-brand focus:outline-none"
          />
          <button
            type="button"
            disabled={savingId}
            onClick={() => void handleSaveSheetLink()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-light disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5 text-gold-brand" />
            {savingId ? 'Saving...' : 'Save Sheet Shortcut'}
          </button>
        </div>

        {/* Dataset Selector + CSV Download */}
        <div className="mt-5 rounded-xl border border-lavender-border bg-white p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SHEET_TAB_META) as SheetTabKey[]).map((key) => {
                const count = Math.max(0, getTableRowsForTab(key, syncData).length - 1);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedTab(key)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      selectedTab === key
                        ? 'bg-navy text-white'
                        : 'border border-lavender-border bg-lavender-surface text-slate-700 hover:border-violet-brand'
                    }`}
                  >
                    {SHEET_TAB_META[key].title} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyCsv()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:border-violet-brand"
              >
                {copiedState === 'csv' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-violet-brand" />
                )}
                {copiedState === 'csv' ? 'Copied CSV' : 'Copy CSV'}
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadCsvFile(activeMeta.filename, activeRows);
                  setStatusMessage(
                    `Downloaded ${activeMeta.filename}. Open Google Sheets and use File → Import → Upload to open it.`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-hover"
              >
                <Download className="h-3.5 w-3.5" />
                Download {activeMeta.title} CSV
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-lavender-border">
            {activeRows.length <= 1 ? (
              <div className="flex items-center gap-2 bg-lavender-surface px-4 py-6 text-xs text-slate-600">
                <Table2 className="h-4 w-4 text-slate-400" />
                <span>No records in {activeMeta.title} yet.</span>
              </div>
            ) : (
              <table className="min-w-full divide-y divide-lavender-border text-left text-xs">
                <thead className="bg-lavender-surface">
                  <tr>
                    {activeRows[0].map((header, idx) => (
                      <th
                        key={idx}
                        className="whitespace-nowrap px-3 py-2 font-bold text-navy"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {activeRows.slice(1, 21).map((row, rowIdx) => (
                    <tr key={rowIdx} className="hover:bg-lavender-surface/50">
                      {activeRows[0].map((_, colIdx) => (
                        <td
                          key={colIdx}
                          className="max-w-xs truncate whitespace-nowrap px-3 py-2 text-slate-700"
                          title={row[colIdx] ?? ''}
                        >
                          {row[colIdx] ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {activeRows.length > 21 && (
            <p className="mt-2 text-[11px] text-slate-500">
              Showing first 20 rows of {activeRows.length - 1}. Download CSV to view all
              records in Google Sheets.
            </p>
          )}
        </div>

        {/* Free Gmail Compose & Notification Card */}
        <div className="mt-5 rounded-xl border border-lavender-border bg-lavender-surface p-4">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-violet-brand" />
                <h3 className="font-heading text-sm font-bold text-navy">
                  Free Gmail Compose &amp; Alerts ($0 — Uses Your Own Gmail)
                </h3>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Open a pre-filled Gmail compose window for pending partner requests in one
                click, or deploy the free Google Apps Script bridge in{' '}
                <strong>Digest &amp; Free Automation</strong> for automatic 24/7 Gmail
                alerts every time a partner submits on <code className="font-mono">/providers</code>.
              </p>
              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="email"
                  value={adminNotifyEmail}
                  onChange={(e) => setAdminNotifyEmail(e.target.value)}
                  placeholder="Recipient Gmail address (e.g. yourname@gmail.com)"
                  className="w-full max-w-xs rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-navy focus:border-violet-brand focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  <a
                    href={buildGmailWebComposeUrl(pendingDraft)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-hover"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Open Summary in Free Gmail (
                    {syncData.partnerInquiries.filter((i) => i.status === 'pending').length}
                    )
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={buildMailtoUrl(pendingDraft)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:border-violet-brand"
                  >
                    Open Email App
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyPendingEmail()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:border-violet-brand"
                  >
                    {copiedState === 'email' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-violet-brand" />
                    )}
                    {copiedState === 'email' ? 'Copied Draft' : 'Copy Draft'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
