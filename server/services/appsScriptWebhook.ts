import type { PartnerInquiry, PartnerOrganization, Scholarship } from '../../src/lib/types.ts';
import { getPartnerPlan } from '../../src/lib/pricing.ts';

export type AppsScriptEventType =
  | 'partner_onboarding_requested'
  | 'partner_scholarship_submitted'
  | 'admin_test_ping';

export interface AppsScriptWebhookResult {
  configured: boolean;
  sent: boolean;
  error: string | null;
  responseMessage: string | null;
}

const PRIVATE_OR_LOCAL_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^fc00:/i,
  /^fd/i,
  /^fe80:/i,
];

export function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (!hostname) return false;
    return !PRIVATE_OR_LOCAL_HOST_PATTERNS.some((pattern) => pattern.test(hostname));
  } catch {
    return false;
  }
}

export function getConfiguredAppsScriptUrl(): string | null {
  const direct = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
  if (direct && isSafeWebhookUrl(direct)) {
    return direct;
  }
  // Also allow reusing ZAPIER_PARTNER_WEBHOOK_URL if user pasted a script.google.com URL there
  const legacy = process.env.ZAPIER_PARTNER_WEBHOOK_URL?.trim();
  if (
    legacy &&
    isSafeWebhookUrl(legacy) &&
    legacy.toLowerCase().includes('script.google.com')
  ) {
    return legacy;
  }
  return null;
}

export async function dispatchAppsScriptWebhook(params: {
  event: AppsScriptEventType;
  data: Record<string, unknown>;
}): Promise<AppsScriptWebhookResult> {
  const webhookUrl = getConfiguredAppsScriptUrl();
  if (!webhookUrl) {
    return {
      configured: false,
      sent: false,
      error: 'GOOGLE_APPS_SCRIPT_WEBHOOK_URL is not configured in Settings > Secrets.',
      responseMessage: null,
    };
  }

  const sharedSecret = process.env.ZAPIER_WEBHOOK_SECRET?.trim() || undefined;
  const bodyPayload: Record<string, unknown> = {
    event: params.event,
    timestamp: new Date().toISOString(),
    ...params.data,
  };
  if (sharedSecret) {
    // Google Apps Script Web Apps strip custom request headers in doPost(e),
    // so passing the shared secret inside the HTTPS JSON body lets Code.gs verify requests.
    bodyPayload.secret = sharedSecret;
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyPayload),
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });

    const text = await response.text();
    let parsedJson: { ok?: boolean; error?: string; message?: string } | null = null;
    try {
      parsedJson = JSON.parse(text) as { ok?: boolean; error?: string; message?: string };
    } catch {
      parsedJson = null;
    }

    if (!response.ok || parsedJson?.ok === false) {
      return {
        configured: true,
        sent: false,
        error:
          parsedJson?.error ||
          `Apps Script returned HTTP ${response.status}`,
        responseMessage: parsedJson?.message ?? null,
      };
    }

    return {
      configured: true,
      sent: true,
      error: null,
      responseMessage: parsedJson?.message ?? 'Delivered to Google Apps Script',
    };
  } catch (err) {
    return {
      configured: true,
      sent: false,
      error: err instanceof Error ? err.message : 'Failed to reach Google Apps Script URL',
      responseMessage: null,
    };
  }
}

export async function notifyAppsScriptPartnerOnboarding(params: {
  inquiry: PartnerInquiry;
  appBaseUrl: string;
}): Promise<AppsScriptWebhookResult> {
  const plan = getPartnerPlan(params.inquiry.interested_plan_id);
  return dispatchAppsScriptWebhook({
    event: 'partner_onboarding_requested',
    data: {
      record_id: params.inquiry.id,
      organization_name: params.inquiry.organization_name,
      organization_type: params.inquiry.organization_type,
      official_website: params.inquiry.official_website,
      contact_name: params.inquiry.contact_name,
      contact_email: params.inquiry.contact_email,
      plan_id: params.inquiry.interested_plan_id,
      plan_name: plan.name,
      billing_cycle: params.inquiry.billing_cycle,
      estimated_scholarships: params.inquiry.estimated_scholarships,
      message: params.inquiry.message,
      admin_dashboard_url: `${params.appBaseUrl}/admin?tab=partners`,
    },
  });
}

export async function notifyAppsScriptScholarshipSubmitted(params: {
  scholarship: Scholarship;
  partner: PartnerOrganization;
  appBaseUrl: string;
  isUpdate: boolean;
}): Promise<AppsScriptWebhookResult> {
  const s = params.scholarship;
  return dispatchAppsScriptWebhook({
    event: 'partner_scholarship_submitted',
    data: {
      record_id: s.id,
      is_update: params.isUpdate,
      title: s.title,
      provider_name: params.partner.organization_name,
      provider_contact_name: params.partner.contact_name,
      provider_contact_email: params.partner.contact_email,
      provider_website: s.provider_website,
      official_application_url: s.official_application_url,
      education_level: s.education_level,
      field_of_study: s.field_of_study,
      funding_type: s.funding_type,
      location: s.location,
      application_deadline: s.application_deadline,
      is_rolling: s.is_rolling,
      status: s.status,
      review_status: s.review_status,
      description: s.description,
      eligibility: s.eligibility,
      benefits: s.benefits,
      required_documents: s.required_documents,
      submitted_at: s.submitted_at || s.updated_at,
      admin_dashboard_url: `${params.appBaseUrl}/admin?tab=scholarships`,
    },
  });
}
