import { Resend } from 'resend';
import { getPartnerPlan } from '../../src/lib/pricing.ts';
import type { PartnerInquiry, PartnerOrganization } from '../../src/lib/types.ts';
import { isSafeWebhookUrl } from './appsScriptWebhook.ts';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PartnerInquiryEmailOutcome {
  status: 'sent' | 'skipped_no_api_key' | 'failed';
  recipients: string[];
  error: string | null;
  sentAt: string | null;
  zapierForwarded: boolean;
}

function collectAdminRecipients(adminEmails: string[]): string[] {
  const raw = [
    process.env.ADMIN_EMAIL?.trim(),
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim(),
    ...adminEmails,
  ];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (!item) continue;
    for (const part of item.split(',')) {
      const normalized = part.trim().toLowerCase();
      if (
        normalized &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) &&
        !seen.has(normalized)
      ) {
        seen.add(normalized);
        result.push(normalized);
      }
    }
  }
  return result;
}

export async function sendPartnerOnboardingRequestEmails(params: {
  inquiry: PartnerInquiry;
  adminEmails: string[];
  appBaseUrl: string;
}): Promise<PartnerInquiryEmailOutcome> {
  const { inquiry, adminEmails, appBaseUrl } = params;
  const plan = getPartnerPlan(inquiry.interested_plan_id);
  const adminRecipients = collectAdminRecipients(adminEmails);

  let zapierForwarded = false;
  const zapierWebhookUrl = process.env.ZAPIER_PARTNER_WEBHOOK_URL?.trim();
  if (
    zapierWebhookUrl &&
    isSafeWebhookUrl(zapierWebhookUrl) &&
    !zapierWebhookUrl.toLowerCase().includes('script.google.com')
  ) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      const zapierSecret = process.env.ZAPIER_WEBHOOK_SECRET?.trim();
      if (zapierSecret) {
        headers['X-Zapier-Secret'] = zapierSecret;
      }
      const zapRes = await fetch(zapierWebhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          event: 'partner_onboarding_requested',
          inquiry,
          plan_name: plan.name,
          admin_dashboard_url: `${appBaseUrl}/admin?tab=partners`,
        }),
        signal: AbortSignal.timeout(4000),
      });
      zapierForwarded = zapRes.ok;
    } catch {
      zapierForwarded = false;
    }
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() || 'EduBridge <onboarding@resend.dev>';

  if (!apiKey) {
    return {
      status: 'skipped_no_api_key',
      recipients: [],
      error: 'RESEND_API_KEY is not configured in Settings > Secrets.',
      sentAt: null,
      zapierForwarded,
    };
  }

  const resend = new Resend(apiKey);
  const deliveredTo: string[] = [];
  const errors: string[] = [];

  const adminDashboardUrl = `${appBaseUrl}/admin?tab=partners`;

  // 1) Admin Notification Email
  if (adminRecipients.length > 0) {
    try {
      const adminHtml = `
        <div style="font-family:Inter,Arial,sans-serif;background:#F7F8FC;padding:28px 16px;color:#081648;">
          <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E4F2;border-radius:20px;overflow:hidden;">
            <div style="background:#081648;padding:22px 26px;color:#FFFFFF;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#F59E0B;">
                EduBridge Partner Onboarding Request
              </p>
              <h1 style="margin:8px 0 0 0;font-size:20px;font-weight:700;line-height:1.3;">
                ${escapeHtml(inquiry.organization_name)}
              </h1>
            </div>
            <div style="padding:24px 26px;font-size:13px;line-height:1.6;color:#334155;">
              <p style="margin:0 0 14px 0;">
                A new scholarship provider organization submitted an onboarding request and is
                now registered on your <strong>EduBridge Admin Dashboard</strong> for review.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:#F7F8FC;border:1px solid #E2E4F2;border-radius:12px;">
                <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E4F2;"><strong>Organization:</strong> ${escapeHtml(inquiry.organization_name)} (${escapeHtml(inquiry.organization_type)})</td></tr>
                <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E4F2;"><strong>Contact Person:</strong> ${escapeHtml(inquiry.contact_name)} &lt;${escapeHtml(inquiry.contact_email)}&gt;</td></tr>
                <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E4F2;"><strong>Official Website:</strong> <a href="${escapeHtml(inquiry.official_website)}" style="color:#5414DF;">${escapeHtml(inquiry.official_website)}</a></td></tr>
                <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E4F2;"><strong>Requested Plan:</strong> ${escapeHtml(plan.name)} (${escapeHtml(inquiry.billing_cycle)})</td></tr>
                <tr><td style="padding:10px 14px;"><strong>Estimated Cycles:</strong> ${escapeHtml(inquiry.estimated_scholarships)}</td></tr>
              </table>
              ${
                inquiry.message
                  ? `<p style="margin:14px 0 0 0;padding:12px 14px;background:#EFEAFF;border-radius:10px;color:#081648;"><strong>Notes:</strong> ${escapeHtml(inquiry.message)}</p>`
                  : ''
              }
              <div style="margin-top:20px;">
                <a href="${escapeHtml(adminDashboardUrl)}" style="display:inline-block;background:#5414DF;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:11px 18px;border-radius:10px;">
                  Review &amp; Onboard in Admin Dashboard &rarr;
                </a>
              </div>
            </div>
          </div>
        </div>
      `;

      const adminRes = await resend.emails.send({
        from: fromAddress,
        to: adminRecipients,
        replyTo: inquiry.contact_email,
        subject: `New Partner Onboarding Request: ${inquiry.organization_name}`,
        html: adminHtml,
        text: [
          `New Partner Onboarding Request: ${inquiry.organization_name}`,
          `Type: ${inquiry.organization_type}`,
          `Contact: ${inquiry.contact_name} (${inquiry.contact_email})`,
          `Website: ${inquiry.official_website}`,
          `Requested Plan: ${plan.name} (${inquiry.billing_cycle})`,
          `Estimated Cycles: ${inquiry.estimated_scholarships}`,
          inquiry.message ? `Notes: ${inquiry.message}` : '',
          '',
          `Review on Admin Dashboard: ${adminDashboardUrl}`,
        ]
          .filter(Boolean)
          .join('\n'),
      });

      if (adminRes.error) {
        errors.push(`Admin email: ${adminRes.error.message}`);
      } else {
        deliveredTo.push(...adminRecipients);
      }
    } catch (err) {
      errors.push(
        `Admin email: ${err instanceof Error ? err.message : 'Unknown send error'}`
      );
    }
  } else {
    errors.push('No ADMIN_EMAIL configured or claimed admin account found yet');
  }

  // 2) Partner Acknowledgement Email
  try {
    const partnerHtml = `
      <div style="font-family:Inter,Arial,sans-serif;background:#F7F8FC;padding:28px 16px;color:#081648;">
        <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E4F2;border-radius:20px;overflow:hidden;">
          <div style="background:#081648;padding:22px 26px;color:#FFFFFF;">
            <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#F59E0B;">
              EduBridge Partnerships
            </p>
            <h1 style="margin:8px 0 0 0;font-size:20px;font-weight:700;line-height:1.3;">
              Partner Onboarding Request Received
            </h1>
          </div>
          <div style="padding:24px 26px;font-size:13px;line-height:1.6;color:#334155;">
            <p style="margin:0 0 12px 0;">Hello ${escapeHtml(inquiry.contact_name)},</p>
            <p style="margin:0 0 12px 0;">
              Thank you for registering <strong>${escapeHtml(inquiry.organization_name)}</strong>
              for EduBridge partner onboarding (<strong>${escapeHtml(plan.name)}</strong>, ${escapeHtml(inquiry.billing_cycle)}).
            </p>
            <p style="margin:0 0 12px 0;">
              Your request is registered in our administrator review queue. Once approved, you
              will receive your one-time Partner Portal invite link to start publishing verified
              scholarships to Ugandan students.
            </p>
          </div>
        </div>
      </div>
    `;

    const partnerRes = await resend.emails.send({
      from: fromAddress,
      to: [inquiry.contact_email],
      subject: `EduBridge Received Your Partner Onboarding Request — ${inquiry.organization_name}`,
      html: partnerHtml,
      text: [
        `Hello ${inquiry.contact_name},`,
        '',
        `Thank you for submitting ${inquiry.organization_name} for EduBridge partner onboarding (${plan.name}, ${inquiry.billing_cycle}).`,
        'Your request has been registered on our Admin Dashboard for review. Once approved, we will share your one-time Partner Portal invite code.',
      ].join('\n'),
    });

    if (partnerRes.error) {
      errors.push(`Partner email: ${partnerRes.error.message}`);
    } else {
      deliveredTo.push(inquiry.contact_email);
    }
  } catch (err) {
    errors.push(
      `Partner email: ${err instanceof Error ? err.message : 'Unknown send error'}`
    );
  }

  if (deliveredTo.length > 0) {
    return {
      status: 'sent',
      recipients: deliveredTo,
      error: errors.length > 0 ? errors.join('; ') : null,
      sentAt: new Date().toISOString(),
      zapierForwarded,
    };
  }

  return {
    status: 'failed',
    recipients: [],
    error: errors.join('; ') || 'Email delivery failed.',
    sentAt: null,
    zapierForwarded,
  };
}

export async function sendPartnerInviteEmail(params: {
  partner: PartnerOrganization;
  inviteCode: string;
  appBaseUrl: string;
}): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, error: 'RESEND_API_KEY not configured' };
  }

  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() || 'EduBridge <onboarding@resend.dev>';
  const inviteUrl = `${params.appBaseUrl}/partner?code=${encodeURIComponent(params.inviteCode)}`;
  const resend = new Resend(apiKey);

  try {
    const res = await resend.emails.send({
      from: fromAddress,
      to: [params.partner.contact_email],
      subject: `Your EduBridge Partner Portal Invite — ${params.partner.organization_name}`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;background:#F7F8FC;padding:28px 16px;color:#081648;">
          <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E4F2;border-radius:20px;overflow:hidden;">
            <div style="background:#081648;padding:22px 26px;color:#FFFFFF;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#F59E0B;">
                Partner Workspace Approved
              </p>
              <h1 style="margin:8px 0 0 0;font-size:20px;font-weight:700;">
                Welcome to EduBridge, ${escapeHtml(params.partner.organization_name)}
              </h1>
            </div>
            <div style="padding:24px 26px;font-size:13px;line-height:1.6;color:#334155;">
              <p style="margin:0 0 12px 0;">Hello ${escapeHtml(params.partner.contact_name)},</p>
              <p style="margin:0 0 14px 0;">
                Your EduBridge Partner Portal workspace is ready. Use the one-time invite code below
                to claim your organization account and begin submitting verified scholarships.
              </p>
              <div style="margin:16px 0;padding:14px 16px;background:#EFEAFF;border:1px solid #E2E4F2;border-radius:12px;text-align:center;">
                <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;text-transform:uppercase;color:#5414DF;">One-Time Invite Code</p>
                <p style="margin:0;font-family:monospace;font-size:18px;font-weight:700;color:#081648;">${escapeHtml(params.inviteCode)}</p>
              </div>
              <a href="${escapeHtml(inviteUrl)}" style="display:inline-block;background:#5414DF;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:11px 18px;border-radius:10px;">
                Claim Partner Portal &rarr;
              </a>
            </div>
          </div>
        </div>
      `,
      text: [
        `Hello ${params.partner.contact_name},`,
        '',
        `Your EduBridge Partner Portal workspace for ${params.partner.organization_name} is ready.`,
        `One-Time Invite Code: ${params.inviteCode}`,
        `Claim directly here: ${inviteUrl}`,
      ].join('\n'),
    });

    if (res.error) {
      return { sent: false, error: res.error.message };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : 'Unknown error sending invite email',
    };
  }
}
