import { getPartnerPlan } from './pricing.ts';
import type {
  OpportunitySubmission,
  PartnerInquiry,
  PartnerOrganization,
  Scholarship,
} from './types.ts';

export interface SheetExportPayload {
  partnerInquiries: PartnerInquiry[];
  partners: PartnerOrganization[];
  scholarships: Scholarship[];
  submissions: OpportunitySubmission[];
}

export type SheetTabKey = 'inquiries' | 'partners' | 'scholarships' | 'submissions';

export interface FreeEmailDraft {
  to: string;
  subject: string;
  body: string;
}

export const SHEET_TAB_META: Record<
  SheetTabKey,
  { title: string; filename: string }
> = {
  inquiries: {
    title: 'Partner Inquiries',
    filename: 'edubridge-partner-inquiries.csv',
  },
  partners: {
    title: 'Partner Organizations',
    filename: 'edubridge-partner-organizations.csv',
  },
  scholarships: {
    title: 'Scholarships',
    filename: 'edubridge-scholarships.csv',
  },
  submissions: {
    title: 'Submitted Reports',
    filename: 'edubridge-submitted-reports.csv',
  },
};

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) return trimmed;
  return null;
}

export function getTableRowsForTab(
  tab: SheetTabKey,
  data: SheetExportPayload
): string[][] {
  if (tab === 'inquiries') {
    return [
      [
        'Inquiry ID',
        'Organization',
        'Type',
        'Contact Name',
        'Contact Email',
        'Website',
        'Plan',
        'Billing Cycle',
        'Volume',
        'Status',
        'Created At',
      ],
      ...data.partnerInquiries.map((i) => [
        i.id,
        i.organization_name,
        i.organization_type,
        i.contact_name,
        i.contact_email,
        i.official_website,
        getPartnerPlan(i.interested_plan_id).name,
        i.billing_cycle,
        i.estimated_scholarships,
        i.status,
        i.created_at,
      ]),
    ];
  }

  if (tab === 'partners') {
    return [
      [
        'Partner ID',
        'Organization',
        'Type',
        'Contact Name',
        'Contact Email',
        'Plan',
        'Billing Cycle',
        'Billing Status',
        'Onboarding Status',
        'Agreed UGX',
        'Expires At',
      ],
      ...data.partners.map((p) => [
        p.id,
        p.organization_name,
        p.organization_type,
        p.contact_name,
        p.contact_email,
        getPartnerPlan(p.plan_id).name,
        p.billing_cycle,
        p.billing_status,
        p.onboarding_status,
        String(p.agreed_amount_ugx),
        p.package_expires_at ?? '',
      ]),
    ];
  }

  if (tab === 'scholarships') {
    return [
      [
        'Scholarship ID',
        'Title',
        'Provider',
        'Education Level',
        'Field of Study',
        'Funding Type',
        'Deadline',
        'Review Status',
        'Published',
        'Official Apply URL',
      ],
      ...data.scholarships.map((s) => [
        s.id,
        s.title,
        s.provider_name,
        s.education_level,
        s.field_of_study,
        s.funding_type,
        s.is_rolling ? 'Rolling' : s.application_deadline ?? '',
        s.review_status ?? 'approved',
        s.is_published === false ? 'No' : 'Yes',
        s.official_application_url ?? '',
      ]),
    ];
  }

  return [
    [
      'Submission ID',
      'Type',
      'Scholarship Name',
      'Provider',
      'Deadline',
      'Review Status',
      'Contact Email',
      'Official / Apply URL',
      'Created At',
    ],
    ...data.submissions.map((sub) => [
      sub.id,
      sub.submission_type,
      sub.scholarship_name,
      sub.provider_name ?? '',
      sub.deadline_text ?? '',
      sub.review_status,
      sub.contact_email ?? '',
      sub.application_url ?? sub.official_website_url ?? '',
      sub.created_at,
    ]),
  ];
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvContent(rows: string[][]): string {
  return rows.map((row) => row.map((cell) => escapeCsvCell(cell ?? '')).join(',')).join('\r\n');
}

export function downloadCsvFile(filename: string, rows: string[][]): void {
  const csv = buildCsvContent(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function buildGmailWebComposeUrl(draft: FreeEmailDraft): string {
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: draft.to,
    su: draft.subject,
    body: draft.body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildMailtoUrl(draft: FreeEmailDraft): string {
  const params = new URLSearchParams({
    subject: draft.subject,
    body: draft.body,
  });
  return `mailto:${encodeURIComponent(draft.to)}?${params.toString()}`;
}

export function buildPartnerInviteEmailDraft(params: {
  organizationName: string;
  contactName: string;
  contactEmail: string;
  inviteCode: string;
  inviteUrl: string;
}): FreeEmailDraft {
  return {
    to: params.contactEmail,
    subject: `Your EduBridge Partner Portal Invite — ${params.organizationName}`,
    body: [
      `Hello ${params.contactName},`,
      '',
      `Your EduBridge Partner Portal workspace for ${params.organizationName} has been approved and is ready.`,
      '',
      `One-Time Invite Code: ${params.inviteCode}`,
      `Direct Claim Link: ${params.inviteUrl}`,
      '',
      'Once you claim your workspace, you can submit verified scholarship opportunities directly to Ugandan students on EduBridge.',
      '',
      'Best regards,',
      'EduBridge Partnerships Team',
    ].join('\n'),
  };
}

export function buildPendingInquiriesEmailDraft(params: {
  toEmail: string;
  inquiries: PartnerInquiry[];
  adminDashboardUrl: string;
}): FreeEmailDraft {
  const pending = params.inquiries.filter((i) => i.status === 'pending');
  const lines = pending.map((inq, idx) => {
    const plan = getPartnerPlan(inq.interested_plan_id);
    return `${idx + 1}. ${inq.organization_name} (${inq.organization_type}) — ${inq.contact_name} <${inq.contact_email}> | Plan: ${plan.name} (${inq.billing_cycle}) | Submitted: ${inq.created_at.slice(0, 10)}`;
  });

  return {
    to: params.toEmail,
    subject: `[EduBridge] ${pending.length} Pending Partner Onboarding Request${pending.length === 1 ? '' : 's'}`,
    body: [
      'Hello EduBridge Admin,',
      '',
      pending.length > 0
        ? `You currently have ${pending.length} partner onboarding request(s) awaiting review:`
        : 'There are currently 0 pending partner onboarding requests.',
      '',
      ...lines,
      '',
      `Review & approve requests in Admin Dashboard: ${params.adminDashboardUrl}`,
    ].join('\n'),
  };
}

export function buildInquiryAcknowledgementEmailDraft(params: {
  inquiry: PartnerInquiry;
}): FreeEmailDraft {
  const plan = getPartnerPlan(params.inquiry.interested_plan_id);
  return {
    to: params.inquiry.contact_email,
    subject: `EduBridge Partner Onboarding Update — ${params.inquiry.organization_name}`,
    body: [
      `Hello ${params.inquiry.contact_name},`,
      '',
      `Thank you for submitting ${params.inquiry.organization_name} for EduBridge partner onboarding (${plan.name}, ${params.inquiry.billing_cycle}).`,
      'Our team has registered your request on the EduBridge Admin Dashboard and is reviewing your organization details.',
      '',
      'We will share your one-time Partner Portal invite link shortly once verification is complete.',
      '',
      'Best regards,',
      'EduBridge Partnerships Team',
    ].join('\n'),
  };
}
