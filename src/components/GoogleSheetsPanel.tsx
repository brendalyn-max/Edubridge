import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FolderPlus,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  Table2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  getAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleWorkspaceAuth,
} from '../lib/googleWorkspaceAuth.ts';
import {
  createEduBridgeSpreadsheet,
  EDUBRIDGE_SHEET_TABS,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  readSheetValues,
  syncEduBridgeToSpreadsheet,
  type SheetSyncPayload,
  type SpreadsheetSummary,
} from '../lib/googleSheetsService.ts';
import {
  buildPendingInquiriesGmailDraft,
  type GmailSendDraft,
} from '../lib/gmailService.ts';
import GmailConfirmModal from './GmailConfirmModal.tsx';

interface GoogleSheetsPanelProps {
  savedSpreadsheetId: string | null;
  onSaveSpreadsheetId: (spreadsheetId: string | null) => Promise<void>;
  syncData: SheetSyncPayload;
}

export default function GoogleSheetsPanel({
  savedSpreadsheetId,
  onSaveSpreadsheetId,
  syncData,
}: GoogleSheetsPanelProps) {
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  const [sheetInput, setSheetInput] = useState(savedSpreadsheetId ?? '');
  const [sheetMeta, setSheetMeta] = useState<SpreadsheetSummary | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [previewRows, setPreviewRows] = useState<string[][]>([]);

  const [busyAction, setBusyAction] = useState<
    null | 'create' | 'load' | 'sync' | 'preview'
  >(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const [gmailModalState, setGmailModalState] = useState<{
    draft: GmailSendDraft;
    contextLabel: string;
  } | null>(null);

  useEffect(() => {
    if (savedSpreadsheetId && !sheetInput) {
      setSheetInput(savedSpreadsheetId);
    }
  }, [savedSpreadsheetId, sheetInput]);

  const loadTabPreview = useCallback(
    async (spreadsheetId: string, tabTitle: string) => {
      const token = await getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }
      setBusyAction('preview');
      setErrorMessage(null);
      try {
        const rows = await readSheetValues(token, spreadsheetId, tabTitle);
        setPreviewRows(rows);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to read Google Sheet rows.'
        );
      } finally {
        setBusyAction(null);
      }
    },
    []
  );

  const loadSpreadsheet = useCallback(
    async (rawIdOrUrl: string, persist = false) => {
      const id = extractSpreadsheetId(rawIdOrUrl);
      if (!id) {
        setErrorMessage('Enter a valid Google Sheets URL or Spreadsheet ID.');
        return;
      }
      const token = await getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }
      setBusyAction('load');
      setErrorMessage(null);
      try {
        const meta = await getSpreadsheetMetadata(token, id);
        setSheetMeta(meta);
        setSheetInput(meta.spreadsheetId);
        if (persist) {
          await onSaveSpreadsheetId(meta.spreadsheetId);
        }
        const firstTab = meta.tabs[0]?.title ?? '';
        setSelectedTab(firstTab);
        if (firstTab) {
          const rows = await readSheetValues(token, meta.spreadsheetId, firstTab);
          setPreviewRows(rows);
        } else {
          setPreviewRows([]);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not load Google Sheet metadata.'
        );
      } finally {
        setBusyAction(null);
      }
    },
    [onSaveSpreadsheetId]
  );

  useEffect(() => {
    const unsubscribe = initGoogleWorkspaceAuth(
      (signedInUser) => {
        setGoogleUser(signedInUser);
        setNeedsAuth(false);
        if (savedSpreadsheetId) {
          void loadSpreadsheet(savedSpreadsheetId, false);
        }
      },
      () => {
        setGoogleUser(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, [savedSpreadsheetId, loadSpreadsheet]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setNeedsAuth(false);
      setStatusMessage(
        `Connected to Google Sheets as ${result.user.email || result.user.displayName || 'Google User'}.`
      );
      if (savedSpreadsheetId) {
        await loadSpreadsheet(savedSpreadsheetId, false);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or could not be completed.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleSignOut();
    setGoogleUser(null);
    setNeedsAuth(true);
    setSheetMeta(null);
    setPreviewRows([]);
    setStatusMessage(null);
  };

  const handleCreateNewSheet = async () => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setBusyAction('create');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const created = await createEduBridgeSpreadsheet(token);
      setSheetMeta(created);
      setSheetInput(created.spreadsheetId);
      const firstTab = created.tabs[0]?.title ?? '';
      setSelectedTab(firstTab);
      setPreviewRows([]);
      await onSaveSpreadsheetId(created.spreadsheetId);
      setStatusMessage(
        `Created "${created.title}" in your Google Drive. Click "Sync EduBridge Data" to populate all 4 tabs.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not create Google Sheet.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmSync = async () => {
    if (!sheetMeta) return;
    const token = await getAccessToken();
    if (!token) {
      setConfirmSyncOpen(false);
      setNeedsAuth(true);
      return;
    }

    setBusyAction('sync');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updatedMeta = await syncEduBridgeToSpreadsheet(
        token,
        sheetMeta.spreadsheetId,
        syncData
      );
      setSheetMeta(updatedMeta);
      const activeTab =
        selectedTab && updatedMeta.tabs.some((t) => t.title === selectedTab)
          ? selectedTab
          : updatedMeta.tabs[0]?.title ?? '';
      setSelectedTab(activeTab);
      if (activeTab) {
        const rows = await readSheetValues(token, updatedMeta.spreadsheetId, activeTab);
        setPreviewRows(rows);
      }
      setStatusMessage(
        `Synced ${syncData.partnerInquiries.length} partner inquiries, ${syncData.partners.length} partners, ${syncData.scholarships.length} scholarships, and ${syncData.submissions.length} reports to "${updatedMeta.title}".`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to sync data to Google Sheets.'
      );
    } finally {
      setBusyAction(null);
      setConfirmSyncOpen(false);
    }
  };

  return (
    <div className="rounded-2xl border border-lavender-border bg-white p-6 shadow-sm">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
            <h2 className="font-heading text-base font-bold text-navy">
              Direct Google Sheets Sync &amp; Live Viewer
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Connect your Google account directly to create an EduBridge Google Sheet,
            sync Partner Inquiries, Partner Organizations, Scholarships, and Submitted
            Reports, and inspect live rows right from this dashboard.
          </p>
        </div>

        {needsAuth ? (
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleSignIn()}
            className="inline-flex shrink-0 items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="block h-5 w-5 shrink-0"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
              <path fill="none" d="M0 0h48v48H0z" />
            </svg>
            <span>{signingIn ? 'Connecting...' : 'Sign in with Google'}</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {googleUser?.email || googleUser?.displayName || 'Google Connected'}
            </span>
            <button
              type="button"
              onClick={() => void handleGoogleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-navy"
            >
              <LogOut className="h-3.5 w-3.5" />
              Disconnect
            </button>
          </div>
        )}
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

      {!needsAuth && (
        <div className="mt-5 space-y-4">
          {/* Spreadsheet Connect or Create Row */}
          <div className="flex flex-col gap-3 rounded-xl border border-lavender-border bg-lavender-surface p-4 lg:flex-row lg:items-center">
            <div className="flex flex-1 flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={sheetInput}
                onChange={(e) => setSheetInput(e.target.value)}
                placeholder="Paste a Google Sheet URL or Spreadsheet ID..."
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-navy focus:border-violet-brand focus:outline-none"
              />
              <button
                type="button"
                disabled={busyAction !== null || !sheetInput.trim()}
                onClick={() => void loadSpreadsheet(sheetInput, true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-lavender-border bg-white px-4 py-2 text-xs font-semibold text-navy hover:border-violet-brand disabled:opacity-50"
              >
                {busyAction === 'load' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5 text-violet-brand" />
                )}
                Connect Existing Sheet
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleCreateNewSheet()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-light disabled:opacity-50"
              >
                {busyAction === 'create' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FolderPlus className="h-3.5 w-3.5 text-gold-brand" />
                )}
                Create New EduBridge Sheet
              </button>

              {sheetMeta && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setConfirmSyncOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-4 py-2 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-50"
                >
                  {busyAction === 'sync' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  Sync EduBridge Data
                </button>
              )}
            </div>
          </div>

          {/* Connected Sheet Header & Tab Selector */}
          {sheetMeta && (
            <div className="rounded-xl border border-lavender-border bg-white p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Connected Spreadsheet
                  </p>
                  <h3 className="font-heading text-sm font-bold text-navy">
                    {sheetMeta.title}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500">
                    ID: {sheetMeta.spreadsheetId}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="sheet-tab-select" className="text-xs font-semibold text-navy">
                    Tab:
                  </label>
                  <select
                    id="sheet-tab-select"
                    value={selectedTab}
                    onChange={(e) => {
                      const nextTab = e.target.value;
                      setSelectedTab(nextTab);
                      void loadTabPreview(sheetMeta.spreadsheetId, nextTab);
                    }}
                    className="rounded-xl border border-slate-200 bg-lavender-surface px-3 py-1.5 text-xs font-semibold text-navy"
                  >
                    {sheetMeta.tabs.map((t) => (
                      <option key={t.sheetId} value={t.title}>
                        {t.title}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={!selectedTab || busyAction !== null}
                    onClick={() =>
                      selectedTab && void loadTabPreview(sheetMeta.spreadsheetId, selectedTab)
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-lavender-surface"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${busyAction === 'preview' ? 'animate-spin' : ''}`}
                    />
                    Refresh
                  </button>

                  <a
                    href={sheetMeta.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Open in Google Sheets
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Live Row Preview Table */}
              <div className="mt-4 overflow-x-auto rounded-xl border border-lavender-border">
                {previewRows.length === 0 ? (
                  <div className="flex items-center gap-2 bg-lavender-surface px-4 py-6 text-xs text-slate-600">
                    <Table2 className="h-4 w-4 text-slate-400" />
                    <span>
                      This tab is empty right now. Click <strong>Sync EduBridge Data</strong>{' '}
                      above to write headers and records.
                    </span>
                  </div>
                ) : (
                  <table className="min-w-full divide-y divide-lavender-border text-left text-xs">
                    <thead className="bg-lavender-surface">
                      <tr>
                        {previewRows[0].map((header, idx) => (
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
                      {previewRows.slice(1, 21).map((row, rowIdx) => (
                        <tr key={rowIdx} className="hover:bg-lavender-surface/50">
                          {previewRows[0].map((_, colIdx) => (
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
              {previewRows.length > 21 && (
                <p className="mt-2 text-[11px] text-slate-500">
                  Showing first 20 rows of {previewRows.length - 1}. Open Google Sheets to
                  view all records.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Free Gmail Admin Alerts Card */}
      <div className="mt-5 rounded-xl border border-lavender-border bg-lavender-surface p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-violet-brand" />
              <h3 className="font-heading text-sm font-bold text-navy">
                Free Gmail Admin Alerts &amp; Client Emails
              </h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Send partner onboarding summaries, test alerts, and invite emails directly
              from your connected Gmail account (zero paid API keys required).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const draft = buildPendingInquiriesGmailDraft({
                  toEmail: googleUser?.email ?? '',
                  inquiries: syncData.partnerInquiries,
                  adminDashboardUrl: `${window.location.origin}/admin?tab=partners`,
                });
                setGmailModalState({
                  draft,
                  contextLabel: 'Pending Inquiries Digest via Gmail',
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-hover"
            >
              <Send className="h-3.5 w-3.5" />
              Email Pending Inquiries Summary (
              {syncData.partnerInquiries.filter((i) => i.status === 'pending').length})
            </button>
            <button
              type="button"
              onClick={() =>
                setGmailModalState({
                  contextLabel: 'Free Gmail Connectivity Test',
                  draft: {
                    to: googleUser?.email ?? '',
                    subject: '[EduBridge] Free Gmail Alert Test',
                    body: [
                      'Hello EduBridge Admin,',
                      '',
                      'This is a test notification sent directly from your EduBridge Admin Console using your connected Gmail account.',
                      '',
                      `Admin Dashboard: ${window.location.origin}/admin?tab=partners`,
                    ].join('\n'),
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:border-violet-brand"
            >
              <Mail className="h-3.5 w-3.5 text-violet-brand" />
              Send Test Gmail Alert
            </button>
          </div>
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
          Note: Connected Gmail sends interactive emails whenever you confirm them in
          this console. To also receive automatic 24/7 Gmail alerts when a client submits
          on <code className="font-mono">/providers</code> while your browser is closed,
          deploy the free Google Apps Script bridge in the{' '}
          <strong>Digest &amp; Free Automation</strong> tab.
        </p>
      </div>

      {/* Explicit Confirmation Modal before updating user's Google Sheet */}
      {confirmSyncOpen && sheetMeta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-sheet-sync-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-lavender-border bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-violet-brand">
                  Confirm Spreadsheet Update
                </p>
                <h3
                  id="confirm-sheet-sync-title"
                  className="mt-1 font-heading text-lg font-bold text-navy"
                >
                  Update &ldquo;{sheetMeta.title}&rdquo;?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmSyncOpen(false)}
                aria-label="Close confirmation dialog"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              This will clear and rewrite the following 4 tabs inside your Google Sheet (
              <span className="font-mono">{sheetMeta.spreadsheetId}</span>):
            </p>

            <ul className="mt-3 space-y-1.5 rounded-xl border border-lavender-border bg-lavender-surface p-3 text-xs text-navy">
              <li>
                • <strong>{EDUBRIDGE_SHEET_TABS.INQUIRIES}</strong>:{' '}
                {syncData.partnerInquiries.length} record(s)
              </li>
              <li>
                • <strong>{EDUBRIDGE_SHEET_TABS.PARTNERS}</strong>:{' '}
                {syncData.partners.length} organization(s)
              </li>
              <li>
                • <strong>{EDUBRIDGE_SHEET_TABS.SCHOLARSHIPS}</strong>:{' '}
                {syncData.scholarships.length} listing(s)
              </li>
              <li>
                • <strong>{EDUBRIDGE_SHEET_TABS.SUBMISSIONS}</strong>:{' '}
                {syncData.submissions.length} report(s)
              </li>
            </ul>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmSyncOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction === 'sync'}
                onClick={() => void handleConfirmSync()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-brand px-4 py-2 text-xs font-semibold text-white hover:bg-violet-hover disabled:opacity-60"
              >
                {busyAction === 'sync' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" />
                )}
                Confirm &amp; Sync Sheet
              </button>
            </div>
          </div>
        </div>
      )}
      <GmailConfirmModal
        draft={gmailModalState?.draft ?? null}
        contextLabel={gmailModalState?.contextLabel}
        onClose={() => setGmailModalState(null)}
        onSent={(toEmail) => {
          setErrorMessage(null);
          setStatusMessage(`Email sent via Gmail to ${toEmail}.`);
        }}
      />
    </div>
  );
}
