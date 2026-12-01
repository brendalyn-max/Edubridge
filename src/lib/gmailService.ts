import type { PartnerInquiry } from './types.ts';
import { getPartnerPlan } from './pricing.ts';

export interface GmailSendDraft {
  to: string;
  subject: string;
  body: string;
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export async function sendGmailMessage(
  accessToken: string,
  draft: GmailSendDraft
): Promise<{ id: string }> {
  const to = sanitizeHeaderValue(draft.to);
  const subject = sanitizeHeaderValue(draft.subject);
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    throw new Error('Please enter a valid recipient email address.');
  }

  const rawMime = [
    `To: ${to}`,
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    draft.body,
  ].join('\r\n');

  const res = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        raw: encodeBase64UrlUtf8(rawMime),
      }),
    }
  );

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(`Gmail API returned HTTP ${res.status}.`);
  }

  if (!res.ok) {
    const errObj = data.error as { message?: string } | undefined;
    throw new Error(
      errObj?.message || `Unable to send email via Gmail (HTTP ${res.status}).`
    );
  }

  return { id: String(data.id ?? '') };
}

export function buildPartnerInviteGmailDraft(params: {
  organizationName: string;
  contactName: string;
  contactEmail: string;
  inviteCode: string;
  inviteUrl: string;
}): GmailSendDraft {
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

export function buildPendingInquiriesGmailDraft(params: {
  toEmail: string;
  inquiries: PartnerInquiry[];
  adminDashboardUrl: string;
}): GmailSendDraft {
  const pending = params.inquiries.filter((i) => i.status === 'pending');
  const lines = pending.map((inq, idx) => {
    const plan = getPartnerPlan(inq.interested_plan_id);
    return `${idx + 1}. ${inq.organization_name} (${inq.organization_type}) — ${inq.contact_name} <${inq.contact_email}> | Plan: ${plan.name} (${inq.billing_cycle}) | Submitted: ${inq.created_at.slice(0, 10)}`;
  });

  return {
    to: params.toEmail,
    subject: `[EduBridge] ${pending.length} Pending Partner Onboarding Request${pending.length === 1 ? '' : 's'}`,
    body: [
      `Hello EduBridge Admin,`,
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

export function buildInquiryAcknowledgementGmailDraft(params: {
  inquiry: PartnerInquiry;
  adminDashboardUrl: string;
}): GmailSendDraft {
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
      `We will share your one-time Partner Portal invite link shortly once verification is complete.`,
      '',
      'Best regards,',
      'EduBridge Partnerships Team',
    ].join('\n'),
  };
}
