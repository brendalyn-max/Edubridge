import type {
  OpportunitySubmission,
  PartnerInquiry,
  PartnerOrganization,
  Scholarship,
} from './types.ts';
import { getPartnerPlan } from './pricing.ts';

export interface SheetTabMeta {
  sheetId: number;
  title: string;
}

export interface SpreadsheetSummary {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  tabs: SheetTabMeta[];
}

export interface SheetSyncPayload {
  partnerInquiries: PartnerInquiry[];
  partners: PartnerOrganization[];
  scholarships: Scholarship[];
  submissions: OpportunitySubmission[];
}

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const EDUBRIDGE_SHEET_TABS = {
  INQUIRIES: 'Partner Inquiries',
  PARTNERS: 'Partner Organizations',
  SCHOLARSHIPS: 'Scholarships',
  SUBMISSIONS: 'Submitted Reports',
} as const;

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(`Google Sheets returned HTTP ${res.status}.`);
  }

  if (!res.ok) {
    const apiErr = data.error as { message?: string } | undefined;
    throw new Error(
      apiErr?.message || `Google Sheets request failed (HTTP ${res.status}).`
    );
  }
  return data as T;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetSummary> {
  const raw = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );

  return {
    spreadsheetId: raw.spreadsheetId,
    spreadsheetUrl: raw.spreadsheetUrl,
    title: raw.properties?.title || 'EduBridge Spreadsheet',
    tabs: (raw.sheets ?? [])
      .map((s) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title ?? 'Sheet1',
      }))
      .filter((t) => Boolean(t.title)),
  };
}

export async function readSheetValues(
  accessToken: string,
  spreadsheetId: string,
  tabTitle: string,
  cellRange = 'A1:N50'
): Promise<string[][]> {
  const safeTab = `'${tabTitle.replace(/'/g, "''")}'!${cellRange}`;
  const raw = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(safeTab)}`,
    accessToken
  );
  return raw.values ?? [];
}

export async function createEduBridgeSpreadsheet(
  accessToken: string,
  title = 'EduBridge Records & Tracker'
): Promise<SpreadsheetSummary> {
  const raw = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: EDUBRIDGE_SHEET_TABS.INQUIRIES } },
        { properties: { title: EDUBRIDGE_SHEET_TABS.PARTNERS } },
        { properties: { title: EDUBRIDGE_SHEET_TABS.SCHOLARSHIPS } },
        { properties: { title: EDUBRIDGE_SHEET_TABS.SUBMISSIONS } },
      ],
    }),
  });

  return {
    spreadsheetId: raw.spreadsheetId,
    spreadsheetUrl: raw.spreadsheetUrl,
    title: raw.properties?.title || title,
    tabs: (raw.sheets ?? []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? '',
    })),
  };
}

function buildSheetMatrices(payload: SheetSyncPayload): Array<{
  tabTitle: string;
  values: (string | number | boolean)[][];
}> {
  const inquiriesHeader = [
    'Timestamp',
    'Inquiry ID',
    'Organization',
    'Type',
    'Contact Name',
    'Contact Email',
    'Official Website',
    'Requested Plan',
    'Billing Cycle',
    'Estimated Cycles',
    'Review Status',
    'Email Notification Status',
    'Notes',
  ];
  const inquiryRows = payload.partnerInquiries.map((inq) => [
    inq.created_at,
    inq.id,
    inq.organization_name,
    inq.organization_type,
    inq.contact_name,
    inq.contact_email,
    inq.official_website,
    getPartnerPlan(inq.interested_plan_id).name,
    inq.billing_cycle,
    inq.estimated_scholarships,
    inq.status,
    inq.email_notification_status || 'pending',
    inq.message || '',
  ]);

  const partnersHeader = [
    'Partner ID',
    'Organization',
    'Type',
    'Contact Name',
    'Contact Email',
    'Official Website',
    'Plan',
    'Billing Cycle',
    'Billing Status',
    'Onboarding Status',
    'Payment Confirmed',
    'Agreed Amount (UGX)',
    'Package Expires At',
  ];
  const partnerRows = payload.partners.map((p) => [
    p.id,
    p.organization_name,
    p.organization_type,
    p.contact_name,
    p.contact_email,
    p.official_website,
    getPartnerPlan(p.plan_id).name,
    p.billing_cycle,
    p.billing_status,
    p.onboarding_status,
    p.payment_confirmed ? 'Yes' : 'No',
    p.agreed_amount_ugx ?? 0,
    p.package_expires_at ?? '',
  ]);

  const scholarshipsHeader = [
    'Scholarship ID',
    'Title',
    'Provider',
    'Education Level',
    'Field of Study',
    'Funding Type',
    'Location',
    'Deadline',
    'Status',
    'Verification',
    'Review Status',
    'Published',
    'Official Application URL',
  ];
  const scholarshipRows = payload.scholarships.map((s) => [
    s.id,
    s.title,
    s.provider_name,
    s.education_level,
    s.field_of_study,
    s.funding_type,
    s.location,
    s.is_rolling ? 'Rolling' : (s.application_deadline ?? ''),
    s.status,
    s.verification_status,
    s.review_status ?? 'approved',
    s.is_published === false ? 'No' : 'Yes',
    s.official_application_url ?? s.provider_website,
  ]);

  const submissionsHeader = [
    'Report ID',
    'Type',
    'Scholarship Name',
    'Provider Name',
    'Official Website',
    'Application URL',
    'Deadline Text',
    'Contact Email',
    'Review Status',
    'Created At',
  ];
  const submissionRows = payload.submissions.map((sub) => [
    sub.id,
    sub.submission_type,
    sub.scholarship_name,
    sub.provider_name ?? '',
    sub.official_website_url ?? '',
    sub.application_url ?? '',
    sub.deadline_text ?? '',
    sub.contact_email ?? '',
    sub.review_status,
    sub.created_at,
  ]);

  return [
    {
      tabTitle: EDUBRIDGE_SHEET_TABS.INQUIRIES,
      values: [inquiriesHeader, ...inquiryRows],
    },
    {
      tabTitle: EDUBRIDGE_SHEET_TABS.PARTNERS,
      values: [partnersHeader, ...partnerRows],
    },
    {
      tabTitle: EDUBRIDGE_SHEET_TABS.SCHOLARSHIPS,
      values: [scholarshipsHeader, ...scholarshipRows],
    },
    {
      tabTitle: EDUBRIDGE_SHEET_TABS.SUBMISSIONS,
      values: [submissionsHeader, ...submissionRows],
    },
  ];
}

export async function syncEduBridgeToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  payload: SheetSyncPayload
): Promise<SpreadsheetSummary> {
  // Discover existing tab names first (never assume "Sheet1")
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const existingTitles = new Set(meta.tabs.map((t) => t.title));
  const matrices = buildSheetMatrices(payload);

  const missingTabs = matrices
    .map((m) => m.tabTitle)
    .filter((title) => !existingTitles.has(title));

  if (missingTabs.length > 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: { properties: { title } },
          })),
        }),
      }
    );
  }

  // Clear existing ranges on target tabs first so stale rows don't linger
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: matrices.map((m) => `'${m.tabTitle.replace(/'/g, "''")}'!A:Z`),
      }),
    }
  );

  // Batch write all 4 EduBridge tabs cleanly
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: matrices.map((m) => ({
          range: `'${m.tabTitle.replace(/'/g, "''")}'!A1`,
          values: m.values,
        })),
      }),
    }
  );

  return getSpreadsheetMetadata(accessToken, spreadsheetId);
}
