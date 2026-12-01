import crypto from 'node:crypto';
import { Resend } from 'resend';
import { getDb, isScholarshipPubliclyVisible, saveDb } from '../store.ts';
import { daysUntilDeadline, formatDateEAT } from '../../src/lib/validation.ts';
import type { DigestLogEntry, Scholarship } from '../../src/lib/types.ts';

export interface ApproachingScholarshipItem {
  scholarship: Scholarship;
  daysRemaining: number;
}

export function getApproachingSavedScholarships(
  userId: string,
  now = new Date()
): ApproachingScholarshipItem[] {
  const db = getDb();
  const savedIds = new Set(
    db.saved_scholarships.filter((s) => s.user_id === userId).map((s) => s.scholarship_id)
  );

  const items: ApproachingScholarshipItem[] = [];
  for (const scholarship of db.scholarships) {
    if (!savedIds.has(scholarship.id)) continue;
    if (!isScholarshipPubliclyVisible(scholarship)) continue;
    if (scholarship.status === 'expired' || !scholarship.application_deadline) continue;
    const days = daysUntilDeadline(scholarship.application_deadline, now);
    if (days !== null && days >= 0 && days <= 30) {
      items.push({ scholarship, daysRemaining: days });
    }
  }

  items.sort((a, b) => a.daysRemaining - b.daysRemaining);
  return items;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildDigestHtml(
  fullName: string,
  items: ApproachingScholarshipItem[],
  appBaseUrl: string
): string {
  const rowsHtml = items
    .map(({ scholarship, daysRemaining }) => {
      const deadlineLabel = formatDateEAT(scholarship.application_deadline);
      const urgency =
        daysRemaining === 0
          ? 'Closes today'
          : daysRemaining === 1
            ? '1 day remaining'
            : `${daysRemaining} days remaining`;
      const actionUrl =
        scholarship.verification_status === 'verified' && scholarship.official_application_url
          ? scholarship.official_application_url
          : `${appBaseUrl}/scholarships/${encodeURIComponent(scholarship.slug)}`;
      return `
        <tr>
          <td style="padding:16px 0;border-bottom:1px solid #E2E4F2;">
            <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;color:#5414DF;text-transform:uppercase;letter-spacing:0.06em;">
              ${escapeHtml(scholarship.provider_name)}
            </p>
            <h3 style="margin:0 0 6px 0;font-size:16px;font-weight:700;color:#081648;">
              ${escapeHtml(scholarship.title)}
            </h3>
            <p style="margin:0 0 10px 0;font-size:13px;color:#475569;">
              Deadline: <strong>${escapeHtml(deadlineLabel)}</strong> &middot;
              <span style="color:#B45309;font-weight:600;">${escapeHtml(urgency)}</span> &middot;
              ${escapeHtml(scholarship.funding_type)}
            </p>
            <a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:#5414DF;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:600;padding:9px 14px;border-radius:10px;">
              Open Official Portal &rarr;
            </a>
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <div style="font-family:Inter,Arial,sans-serif;background:#F7F8FC;padding:32px 16px;color:#081648;">
      <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E4F2;border-radius:20px;overflow:hidden;">
        <div style="background:#081648;padding:24px 28px;color:#FFFFFF;">
          <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#F59E0B;">
            EduBridge Weekly Scholarship Digest
          </p>
          <h1 style="margin:8px 0 0 0;font-size:22px;font-weight:700;line-height:1.3;">
            Deadlines Approaching Within 30 Days
          </h1>
        </div>
        <div style="padding:24px 28px;">
          <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">
            Hello ${escapeHtml(fullName)}, you have <strong>${items.length}</strong> saved
            scholarship${items.length === 1 ? '' : 's'} with application deadlines closing
            within the next 30 days.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            ${rowsHtml}
          </table>
          <p style="margin:20px 0 0 0;font-size:12px;line-height:1.5;color:#64748B;">
            Safety reminder: EduBridge and legitimate scholarship providers never charge
            application fees. Always verify final requirements on the official provider
            website.
          </p>
        </div>
      </div>
    </div>
  `;
}

function buildDigestText(fullName: string, items: ApproachingScholarshipItem[]): string {
  const lines = items.map(
    ({ scholarship, daysRemaining }) =>
      `- ${scholarship.title} (${scholarship.provider_name})\n  Deadline: ${formatDateEAT(
        scholarship.application_deadline
      )} (${daysRemaining} days remaining)\n  Official URL: ${
        scholarship.official_application_url ?? scholarship.provider_website
      }`
  );
  return [
    `Hello ${fullName},`,
    '',
    'Here is your weekly EduBridge digest of saved scholarships closing within 30 days:',
    '',
    ...lines,
    '',
    'Never pay to apply. Always verify deadlines directly on the official provider portal.',
  ].join('\n');
}

export function buildUserDigestPreview(userId: string) {
  const db = getDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  const items = getApproachingSavedScholarships(userId, new Date());
  if (items.length === 0) {
    return { items, subject: null, html: null, text: null };
  }
  const appBaseUrl = process.env.APP_URL?.trim() || 'http://localhost:3000';
  const subject = `EduBridge Weekly Digest: ${items.length} Saved Scholarship Deadline${
    items.length === 1 ? '' : 's'
  } Within 30 Days`;
  return {
    items,
    subject,
    html: buildDigestHtml(user.full_name, items, appBaseUrl),
    text: buildDigestText(user.full_name, items),
  };
}

export async function sendWeeklyDigestBatch(options: {
  triggeredBy: 'cron' | 'admin' | 'student_test';
  targetUserId?: string;
}): Promise<{
  processed: number;
  sent: number;
  skipped: number;
  failed: number;
  logs: DigestLogEntry[];
}> {
  const db = getDb();
  const now = new Date();
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() || 'EduBridge <onboarding@resend.dev>';
  const appBaseUrl = process.env.APP_URL?.trim() || 'http://localhost:3000';
  const resend = apiKey ? new Resend(apiKey) : null;

  const targetUsers = db.users.filter((u) => {
    if (options.targetUserId) return u.id === options.targetUserId;
    return u.email_digest_enabled;
  });

  let processed = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;
  const createdLogs: DigestLogEntry[] = [];

  for (const user of targetUsers) {
    const items = getApproachingSavedScholarships(user.id, now);
    if (items.length === 0) continue;

    processed += 1;
    const titles = items.map((i) => i.scholarship.title);

    if (!resend) {
      skipped += 1;
      const entry: DigestLogEntry = {
        id: `dig-${crypto.randomUUID()}`,
        triggered_by: options.triggeredBy,
        recipient_email: user.email,
        user_id: user.id,
        scholarship_count: items.length,
        scholarship_titles: titles,
        status: 'skipped_no_api_key',
        message_id: null,
        error: 'RESEND_API_KEY is not configured in server secrets.',
        created_at: new Date().toISOString(),
      };
      db.digest_logs.unshift(entry);
      createdLogs.push(entry);
      continue;
    }

    try {
      const result = await resend.emails.send({
        from: fromAddress,
        to: [user.email],
        subject: `EduBridge Weekly Digest: ${items.length} Saved Scholarship Deadline${
          items.length === 1 ? '' : 's'
        } Within 30 Days`,
        html: buildDigestHtml(user.full_name, items, appBaseUrl),
        text: buildDigestText(user.full_name, items),
      });

      if (result.error) {
        failed += 1;
        const entry: DigestLogEntry = {
          id: `dig-${crypto.randomUUID()}`,
          triggered_by: options.triggeredBy,
          recipient_email: user.email,
          user_id: user.id,
          scholarship_count: items.length,
          scholarship_titles: titles,
          status: 'failed',
          message_id: null,
          error: result.error.message,
          created_at: new Date().toISOString(),
        };
        db.digest_logs.unshift(entry);
        createdLogs.push(entry);
      } else {
        sent += 1;
        const entry: DigestLogEntry = {
          id: `dig-${crypto.randomUUID()}`,
          triggered_by: options.triggeredBy,
          recipient_email: user.email,
          user_id: user.id,
          scholarship_count: items.length,
          scholarship_titles: titles,
          status: 'sent',
          message_id: result.data?.id ?? null,
          error: null,
          created_at: new Date().toISOString(),
        };
        db.digest_logs.unshift(entry);
        createdLogs.push(entry);
      }
    } catch (err) {
      failed += 1;
      const entry: DigestLogEntry = {
        id: `dig-${crypto.randomUUID()}`,
        triggered_by: options.triggeredBy,
        recipient_email: user.email,
        user_id: user.id,
        scholarship_count: items.length,
        scholarship_titles: titles,
        status: 'failed',
        message_id: null,
        error: err instanceof Error ? err.message : 'Unknown email error',
        created_at: new Date().toISOString(),
      };
      db.digest_logs.unshift(entry);
      createdLogs.push(entry);
    }
  }

  db.digest_logs = db.digest_logs.slice(0, 100);
  if (options.triggeredBy === 'cron' || (options.triggeredBy === 'admin' && !options.targetUserId)) {
    db.meta.last_weekly_digest_at = new Date().toISOString();
  }
  saveDb();

  return { processed, sent, skipped, failed, logs: createdLogs };
}

let schedulerStarted = false;
let digestInFlight = false;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // Hourly check

export function startWeeklyDigestScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const checkAndRun = async () => {
    if (digestInFlight) return;
    const db = getDb();
    const lastRun = db.meta.last_weekly_digest_at
      ? new Date(db.meta.last_weekly_digest_at).getTime()
      : 0;
    if (Date.now() - lastRun < SEVEN_DAYS_MS) return;

    digestInFlight = true;
    try {
      await sendWeeklyDigestBatch({ triggeredBy: 'cron' });
    } catch (err) {
      console.error('Weekly digest scheduler error:', err);
    } finally {
      digestInFlight = false;
    }
  };

  const timer = setInterval(() => {
    void checkAndRun();
  }, CHECK_INTERVAL_MS);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}
