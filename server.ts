import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  attachOptionalUser,
  hashSecret,
  requireAdmin,
  requireAuth,
  requirePartner,
  sanitizePartner,
  sanitizeUser,
  signAuthToken,
  verifyEnvAdminPasscode,
  verifySecret,
  type AuthedRequest,
} from './server/auth.ts';
import {
  getDb,
  isPartnerPackageActive,
  isScholarshipPubliclyVisible,
  saveDb,
  type StoredPartner,
  type StoredUser,
} from './server/store.ts';
import {
  buildUserDigestPreview,
  getApproachingSavedScholarships,
  sendWeeklyDigestBatch,
  startWeeklyDigestScheduler,
} from './server/services/digest.ts';
import {
  sendPartnerInviteEmail,
  sendPartnerOnboardingRequestEmails,
} from './server/services/partnerEmails.ts';
import {
  dispatchAppsScriptWebhook,
  getConfiguredAppsScriptUrl,
  notifyAppsScriptPartnerOnboarding,
  notifyAppsScriptScholarshipSubmitted,
} from './server/services/appsScriptWebhook.ts';
import { generateScholarshipRecommendations } from './server/services/recommendations.ts';
import {
  runScholarshipAdvisorChat,
  verifyScholarshipWithGoogleSearch,
} from './server/services/geminiAdvisor.ts';
import { getPartnerPlan } from './src/lib/pricing.ts';
import {
  isValidHttpsUrl,
  slugify,
  validatePassword,
} from './src/lib/validation.ts';
import type {
  EducationLevel,
  FundingType,
  PartnerBillingStatus,
  PartnerInquiry,
  PartnerOnboardingStatus,
  PartnerOrgType,
  PartnerPaymentRecord,
  PartnerPlanId,
  Scholarship,
  ScholarshipReviewStatus,
  ScholarshipStatus,
  SubmissionType,
  VerificationStatus,
} from './src/lib/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const VALID_SUBMISSION_TYPES = new Set<SubmissionType>([
  'incorrect_info',
  'expired_deadline',
  'broken_link',
  'suspicious_scam',
  'new_opportunity',
]);
const VALID_LEVELS = new Set<EducationLevel>([
  'Secondary / A-Level',
  'Diploma / Vocational',
  'Undergraduate',
  'Postgraduate',
]);
const VALID_FUNDING = new Set<FundingType>([
  'Full Tuition + Stipend',
  'Full Tuition',
  'Partial Tuition',
  'Student Loan / Tuition',
  'Skills Training / Grant',
]);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Public health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public scholarships catalog (only approved & published scholarships)
  app.get('/api/scholarships', attachOptionalUser, (req: AuthedRequest, res) => {
    const db = getDb();
    let list = db.scholarships.filter(isScholarshipPubliclyVisible);
    if (req.query.featured === 'true') {
      list = list
        .filter((s) => s.is_featured && s.status !== 'expired')
        .sort((a, b) =>
          (b.approved_at || b.updated_at || b.created_at).localeCompare(
            a.approved_at || a.updated_at || a.created_at
          )
        )
        .slice(0, 3);
    } else {
      list.sort((a, b) => {
        const ta = a.application_deadline
          ? new Date(a.application_deadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        const tb = b.application_deadline
          ? new Date(b.application_deadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
    }

    const savedIds = req.authUser
      ? db.saved_scholarships
          .filter((s) => s.user_id === req.authUser!.id)
          .map((s) => s.scholarship_id)
      : [];

    res.json({ scholarships: list, savedIds });
  });

  app.get('/api/scholarships/:slug', attachOptionalUser, (req: AuthedRequest, res) => {
    const db = getDb();
    const scholarship = db.scholarships.find((s) => s.slug === req.params.slug);
    if (!scholarship) {
      return res.status(404).json({ error: 'Scholarship not found.' });
    }

    const isPublic = isScholarshipPubliclyVisible(scholarship);
    const isAdmin = req.authUser?.role === 'admin';
    const isOwningPartner =
      req.authUser?.role === 'partner' &&
      Boolean(scholarship.partner_id) &&
      req.authUser.partner_id === scholarship.partner_id;

    if (!isPublic && !isAdmin && !isOwningPartner) {
      return res.status(404).json({ error: 'Scholarship not found.' });
    }

    if (isPublic && !isAdmin && !isOwningPartner) {
      scholarship.views_count = (scholarship.views_count ?? 0) + 1;
      saveDb();
    }

    let isSaved = false;
    if (req.authUser) {
      isSaved = db.saved_scholarships.some(
        (s) => s.user_id === req.authUser!.id && s.scholarship_id === scholarship.id
      );
    }
    return res.json({ scholarship, isSaved });
  });

  // Auth: Sign Up
  app.post('/api/auth/signup', (req, res) => {
    const fullName = String(req.body?.full_name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const educationLevelRaw = String(req.body?.education_level ?? '').trim();
    const fieldOfStudy = String(req.body?.field_of_study ?? '').trim();
    const emailDigestEnabled = req.body?.email_digest_enabled !== false;

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const pwError = validatePassword(password);
    if (pwError) {
      return res.status(400).json({ error: pwError });
    }

    const db = getDb();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return res
        .status(409)
        .json({ error: 'An account with this email address already exists.' });
    }

    const { hash, salt } = hashSecret(password);
    const now = new Date().toISOString();
    const education_level = VALID_LEVELS.has(educationLevelRaw as EducationLevel)
      ? (educationLevelRaw as EducationLevel)
      : '';

    const user: StoredUser = {
      id: `usr-${crypto.randomUUID()}`,
      full_name: fullName.slice(0, 120),
      email,
      password_hash: hash,
      password_salt: salt,
      role: 'student',
      education_level,
      field_of_study: fieldOfStudy.slice(0, 100),
      email_digest_enabled: Boolean(emailDigestEnabled),
      alert_subscription_preference: req.body?.alert_subscription_preference !== false,
      deadline_reminder_preference: req.body?.deadline_reminder_preference !== false,
      created_at: now,
      updated_at: now,
    };

    db.users.push(user);
    saveDb();

    const token = signAuthToken(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifySecret(password, user.password_hash, user.password_salt)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signAuthToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  });

  // Auth: Me
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const savedIds = db.saved_scholarships
      .filter((s) => s.user_id === user.id)
      .map((s) => s.scholarship_id);
    return res.json({ user: sanitizeUser(user), savedIds });
  });

  // Student Profile Update
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) return res.status(404).json({ error: 'Profile not found.' });

    if (req.body?.full_name !== undefined) {
      const name = String(req.body.full_name).trim();
      if (name.length < 2) {
        return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      }
      user.full_name = name.slice(0, 120);
    }

    if (req.body?.education_level !== undefined) {
      const lvl = String(req.body.education_level).trim();
      if (lvl === '' || VALID_LEVELS.has(lvl as EducationLevel)) {
        user.education_level = lvl as EducationLevel | '';
      }
    }

    if (req.body?.field_of_study !== undefined) {
      user.field_of_study = String(req.body.field_of_study).trim().slice(0, 100);
    }

    if (req.body?.email_digest_enabled !== undefined) {
      user.email_digest_enabled = Boolean(req.body.email_digest_enabled);
    }

    if (req.body?.alert_subscription_preference !== undefined) {
      user.alert_subscription_preference = Boolean(req.body.alert_subscription_preference);
    }

    if (req.body?.deadline_reminder_preference !== undefined) {
      user.deadline_reminder_preference = Boolean(req.body.deadline_reminder_preference);
    }

    user.updated_at = new Date().toISOString();
    saveDb();

    return res.json({ user: sanitizeUser(user) });
  });

  // Student Dashboard Data
  app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const byId = new Map(db.scholarships.map((s) => [s.id, s]));

    const savedRows = db.saved_scholarships
      .filter((r) => r.user_id === user.id)
      .sort((a, b) => b.saved_at.localeCompare(a.saved_at));
    const savedScholarships = savedRows
      .map((r) => byId.get(r.scholarship_id))
      .filter((s): s is Scholarship => Boolean(s));

    const recentRows = db.recently_viewed
      .filter((r) => r.user_id === user.id)
      .sort((a, b) => b.viewed_at.localeCompare(a.viewed_at))
      .slice(0, 4);
    const recentScholarships = recentRows
      .map((r) => byId.get(r.scholarship_id))
      .filter((s): s is Scholarship => Boolean(s));

    const approachingWithin30Days = getApproachingSavedScholarships(user.id);
    const recentUserDigests = db.digest_logs
      .filter((l) => l.user_id === user.id)
      .slice(0, 5);

    return res.json({
      user: sanitizeUser(user),
      savedScholarships,
      recentScholarships,
      approachingWithin30Days,
      recentUserDigests,
      resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
    });
  });

  // Save / Unsave scholarship
  app.post('/api/saved/:scholarshipId', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const scholarshipId = String(req.params.scholarshipId);
    const exists = db.scholarships.some((s) => s.id === scholarshipId);
    if (!exists) return res.status(404).json({ error: 'Scholarship not found.' });

    const already = db.saved_scholarships.some(
      (s) => s.user_id === req.authUser!.id && s.scholarship_id === scholarshipId
    );
    if (!already) {
      db.saved_scholarships.push({
        id: `sav-${crypto.randomUUID()}`,
        user_id: req.authUser!.id,
        scholarship_id: scholarshipId,
        saved_at: new Date().toISOString(),
      });
      saveDb();
    }
    return res.json({ saved: true });
  });

  app.delete('/api/saved/:scholarshipId', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const scholarshipId = String(req.params.scholarshipId);
    db.saved_scholarships = db.saved_scholarships.filter(
      (s) => !(s.user_id === req.authUser!.id && s.scholarship_id === scholarshipId)
    );
    saveDb();
    return res.json({ saved: false });
  });

  // Record Recently Viewed
  app.post('/api/recently-viewed/:scholarshipId', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const scholarshipId = String(req.params.scholarshipId);
    if (!db.scholarships.some((s) => s.id === scholarshipId)) {
      return res.status(404).json({ error: 'Scholarship not found.' });
    }
    const existing = db.recently_viewed.find(
      (r) => r.user_id === req.authUser!.id && r.scholarship_id === scholarshipId
    );
    if (existing) {
      existing.viewed_at = new Date().toISOString();
    } else {
      db.recently_viewed.push({
        id: `rv-${crypto.randomUUID()}`,
        user_id: req.authUser!.id,
        scholarship_id: scholarshipId,
        viewed_at: new Date().toISOString(),
      });
    }
    saveDb();
    return res.json({ ok: true });
  });

  // AI Recommendation Engine (Server-side Gemini API)
  app.post('/api/recommendations', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const educationLevel = String(
      req.body?.education_level ?? user.education_level ?? ''
    ).trim();
    const fieldOfStudy = String(
      req.body?.field_of_study ?? user.field_of_study ?? ''
    ).trim();

    if (!educationLevel || !fieldOfStudy) {
      return res.status(400).json({
        error:
          'Please select both your education level and field of study in your profile to generate recommendations.',
      });
    }

    const savedIds = db.saved_scholarships
      .filter((s) => s.user_id === user.id)
      .map((s) => s.scholarship_id);

    try {
      const recommendations = await generateScholarshipRecommendations({
        educationLevel,
        fieldOfStudy,
        savedIds,
        scholarships: db.scholarships,
      });
      return res.json({ recommendations });
    } catch (err) {
      console.error('Recommendation generation failed:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to generate AI recommendations right now.';
      return res.status(502).json({ error: message });
    }
  });

  // Multi-turn Gemini Scholarship Advisor Chatbot
  app.post('/api/chat', attachOptionalUser, async (req: AuthedRequest, res) => {
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const mode = req.body?.mode === 'fast' ? 'fast' : 'balanced';
    const useWebSearch = Boolean(req.body?.useWebSearch);

    const sanitizedMessages = rawMessages
      .slice(-20)
      .filter(
        (m: unknown): m is { role: 'user' | 'model'; text: string } =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as { role?: unknown }).role === 'user' ||
            (m as { role?: unknown }).role === 'model') &&
          typeof (m as { text?: unknown }).text === 'string' &&
          (m as { text: string }).text.trim().length > 0
      )
      .map((m: { role: 'user' | 'model'; text: string }) => ({
        role: m.role,
        text: m.text.trim().slice(0, 2000),
      }));

    if (sanitizedMessages.length === 0) {
      return res.status(400).json({ error: 'Please enter a message.' });
    }

    const db = getDb();
    try {
      const result = await runScholarshipAdvisorChat({
        messages: sanitizedMessages,
        mode,
        useWebSearch,
        catalogSnapshot: db.scholarships.filter(isScholarshipPubliclyVisible),
        studentContext: req.authUser
          ? {
              fullName: req.authUser.full_name,
              educationLevel: req.authUser.education_level,
              fieldOfStudy: req.authUser.field_of_study,
            }
          : undefined,
      });
      return res.json(result);
    } catch (err) {
      console.error('Scholarship advisor chat error:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach the Scholarship Advisor right now.';
      return res.status(502).json({ error: message });
    }
  });

  // Google Search Grounding: Live Cycle & Opportunity Verification
  app.post(
    '/api/scholarships/verify-live',
    attachOptionalUser,
    async (req: AuthedRequest, res) => {
      const scholarshipId = String(req.body?.scholarshipId ?? '').trim();
      const query = String(req.body?.query ?? '').trim().slice(0, 300);
      const providerName = String(req.body?.providerName ?? '').trim().slice(0, 140) || undefined;
      const officialWebsite = String(req.body?.officialWebsite ?? '').trim().slice(0, 300) || undefined;

      const db = getDb();
      const scholarship = scholarshipId
        ? db.scholarships.find((s) => s.id === scholarshipId) ?? null
        : null;

      if (!scholarship && query.length < 3) {
        return res.status(400).json({
          error: 'Please enter a scholarship query (at least 3 characters) to search.',
        });
      }

      try {
        const result = await verifyScholarshipWithGoogleSearch({
          query,
          scholarship,
          providerName,
          officialWebsite,
        });
        return res.json(result);
      } catch (err) {
        console.error('Live Google Search verification failed:', err);
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to run live Google Search verification right now.';
        return res.status(502).json({ error: message });
      }
    }
  );

  // Student Digest Preview & Send Mine
  app.get('/api/digest/preview', requireAuth, (req: AuthedRequest, res) => {
    const preview = buildUserDigestPreview(req.authUser!.id);
    return res.json({
      items: preview?.items ?? [],
      preview:
        preview && preview.subject
          ? {
              subject: preview.subject,
              html: preview.html,
              text: preview.text,
            }
          : null,
      resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
      emailDigestEnabled: req.authUser!.email_digest_enabled,
    });
  });

  app.post('/api/digest/send-mine', requireAuth, async (req: AuthedRequest, res) => {
    const approaching = getApproachingSavedScholarships(req.authUser!.id);
    if (approaching.length === 0) {
      return res.status(400).json({
        error:
          'You have no saved scholarships with deadlines closing within the next 30 days.',
      });
    }

    const summary = await sendWeeklyDigestBatch({
      triggeredBy: 'student_test',
      targetUserId: req.authUser!.id,
    });
    const log = summary.logs[0];
    if (log?.status === 'skipped_no_api_key') {
      return res.status(400).json({
        error:
          'RESEND_API_KEY is not configured in Settings > Secrets yet. Add your Resend key to deliver live emails.',
        summary,
      });
    }
    if (log?.status === 'failed') {
      return res.status(502).json({ error: log.error || 'Email delivery failed.', summary });
    }
    return res.json({
      message: `Digest email sent to ${req.authUser!.email} for ${approaching.length} approaching scholarship${approaching.length === 1 ? '' : 's'}.`,
      summary,
    });
  });

  // --- Zapier Integration & Notification Automations ---
  function ensureScholarshipPublishedEvent(s: Scholarship) {
    const db = getDb();
    if (!s.is_published || s.review_status !== 'approved') return;
    const already = db.notification_events.some(
      (e) => e.scholarship_id === s.id && e.event_type === 'scholarship_published'
    );
    if (!already) {
      db.notification_events.push({
        id: `nevt-${crypto.randomUUID()}`,
        event_type: 'scholarship_published',
        scholarship_id: s.id,
        scholarship_title: s.title,
        provider_name: s.provider_name,
        application_deadline: s.application_deadline,
        official_application_url: s.official_application_url,
        created_at: new Date().toISOString(),
        processed: false,
      });
      saveDb();
    }
  }

  function verifyZapierSecret(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) {
    const expectedSecret = process.env.ZAPIER_WEBHOOK_SECRET?.trim();
    if (!expectedSecret) {
      return res.status(503).json({
        error:
          'Zapier integration is not configured. The ZAPIER_WEBHOOK_SECRET environment variable is missing or empty.',
      });
    }

    const secretHeader =
      req.headers['x-zapier-secret'] ||
      req.headers['authorization']?.replace(/^Bearer\s+/i, '');

    if (!secretHeader || secretHeader !== expectedSecret) {
      return res.status(401).json({
        error: 'Unauthorized: Invalid or missing X-Zapier-Secret authentication header.',
      });
    }
    next();
  }

  // Zapier Workflow 1: Recipient-level publication notification tasks
  app.get('/api/zapier/published-scholarships', verifyZapierSecret, (_req, res) => {
    const db = getDb();
    const pendingEvents = db.notification_events.filter((e) => !e.processed);
    const subscribers = db.users.filter(
      (u) =>
        u.alert_subscription_preference &&
        u.email &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email)
    );

    const tasks: Array<{
      event_id: string;
      scholarship_id: string;
      scholarship_title: string;
      provider_name: string;
      application_deadline: string | null;
      official_application_url: string | null;
      student_id: string;
      student_name: string;
      student_email: string;
      reminder_stage: 'new_published';
    }> = [];

    for (const ev of pendingEvents) {
      let eventAllSent = true;
      let eventHasSubscribers = false;

      for (const sub of subscribers) {
        eventHasSubscribers = true;
        const alreadySent = db.notification_history.some(
          (h) =>
            h.student_id === sub.id &&
            h.scholarship_id === ev.scholarship_id &&
            h.reminder_stage === 'new_published' &&
            h.sent_status === 'sent'
        );

        if (!alreadySent) {
          eventAllSent = false;
          tasks.push({
            event_id: ev.id,
            scholarship_id: ev.scholarship_id,
            scholarship_title: ev.scholarship_title,
            provider_name: ev.provider_name,
            application_deadline: ev.application_deadline,
            official_application_url: ev.official_application_url,
            student_id: sub.id,
            student_name: sub.full_name,
            student_email: sub.email,
            reminder_stage: 'new_published',
          });
        }
      }

      if ((eventAllSent && eventHasSubscribers) || !eventHasSubscribers) {
        ev.processed = true;
        saveDb();
      }
    }

    return res.json({ tasks });
  });

  // Zapier Workflow 2: Saved scholarship deadline reminders (5 days, 1 day, deadline day)
  app.get('/api/zapier/deadline-reminders', verifyZapierSecret, (_req, res) => {
    const db = getDb();
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const todayTime = new Date(todayStr).getTime();

    const scholarshipMap = new Map(db.scholarships.map((s) => [s.id, s]));
    const userMap = new Map(db.users.map((u) => [u.id, u]));

    const remindersDue: Array<{
      student_id: string;
      student_name: string;
      student_email: string;
      scholarship_id: string;
      scholarship_title: string;
      provider_name: string;
      application_deadline: string;
      official_application_url: string | null;
      reminder_stage: '5_days' | '1_day' | 'deadline_day';
    }> = [];

    for (const saved of db.saved_scholarships) {
      const sch = scholarshipMap.get(saved.scholarship_id);
      const student = userMap.get(saved.user_id);

      if (!sch || !student) continue;
      if (!student.deadline_reminder_preference) continue;
      if (!student.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email)) continue;
      if (sch.status === 'expired' || !sch.application_deadline) continue;

      const deadlineTime = new Date(sch.application_deadline).getTime();
      if (isNaN(deadlineTime)) continue;

      const diffDays = Math.round((deadlineTime - todayTime) / (1000 * 60 * 60 * 24));

      let stage: '5_days' | '1_day' | 'deadline_day' | null = null;
      if (diffDays === 5) stage = '5_days';
      else if (diffDays === 1) stage = '1_day';
      else if (diffDays === 0) stage = 'deadline_day';

      if (stage) {
        const alreadySent = db.notification_history.some(
          (h) =>
            h.student_id === student.id &&
            h.scholarship_id === sch.id &&
            h.reminder_stage === stage &&
            h.sent_status === 'sent'
        );

        if (!alreadySent) {
          remindersDue.push({
            student_id: student.id,
            student_name: student.full_name,
            student_email: student.email,
            scholarship_id: sch.id,
            scholarship_title: sch.title,
            provider_name: sch.provider_name,
            application_deadline: sch.application_deadline,
            official_application_url: sch.official_application_url,
            reminder_stage: stage,
          });
        }
      }
    }

    return res.json({ reminders: remindersDue });
  });

  // Zapier Notification Logging (Recipient-aware & retryable)
  app.post('/api/zapier/log-notification', verifyZapierSecret, (req, res) => {
    const db = getDb();
    const studentId = String(req.body?.student_id ?? '');
    const scholarshipId = String(req.body?.scholarship_id ?? '');
    const reminderStage = String(req.body?.reminder_stage ?? 'new_published');
    const emailAddress = String(req.body?.email_address ?? '');
    const sentStatus = req.body?.sent_status === 'failed' ? 'failed' : 'sent';
    const errorDetails = req.body?.error_details ? String(req.body.error_details) : null;
    const eventId = req.body?.event_id ? String(req.body.event_id) : null;

    if (!studentId || !scholarshipId || !emailAddress) {
      return res.status(400).json({ error: 'Missing required notification log fields.' });
    }

    db.notification_history.push({
      id: `nhist-${crypto.randomUUID()}`,
      student_id: studentId,
      scholarship_id: scholarshipId,
      reminder_stage: reminderStage as any,
      email_address: emailAddress,
      sent_status: sentStatus,
      sent_timestamp: new Date().toISOString(),
      error_details: errorDetails,
    });

    if (sentStatus === 'sent') {
      if (reminderStage === 'new_published') {
        const ev =
          (eventId ? db.notification_events.find((e) => e.id === eventId) : null) ||
          db.notification_events.find((e) => e.scholarship_id === scholarshipId && !e.processed);

        if (ev) {
          const subscribers = db.users.filter(
            (u) =>
              u.alert_subscription_preference &&
              u.email &&
              /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email)
          );
          const allSent = subscribers.every((sub) =>
            db.notification_history.some(
              (h) =>
                h.student_id === sub.id &&
                h.scholarship_id === ev.scholarship_id &&
                h.reminder_stage === 'new_published' &&
                h.sent_status === 'sent'
            )
          );
          if (allSent) {
            ev.processed = true;
          }
        }
      }
    }

    saveDb();
    return res.json({ logged: true });
  });

  // Zapier Endpoint: Partner Onboarding Requests
  app.get('/api/zapier/partner-inquiries', verifyZapierSecret, (_req, res) => {
    const db = getDb();
    const pending = [...db.partner_inquiries]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 50);
    return res.json({
      inquiries: pending,
      pending_count: pending.filter((i) => i.status === 'pending').length,
    });
  });

  // Public Report / Opportunity Submission (never auto-published)
  app.post('/api/reports', attachOptionalUser, (req: AuthedRequest, res) => {
    const submissionType = String(req.body?.submission_type ?? 'new_opportunity');
    const scholarshipName = String(req.body?.scholarship_name ?? '').trim();
    const providerName = String(req.body?.provider_name ?? '').trim() || null;
    const officialWebsiteUrl =
      String(req.body?.official_website_url ?? '').trim() || null;
    const applicationUrl = String(req.body?.application_url ?? '').trim() || null;
    const deadlineText = String(req.body?.deadline_text ?? '').trim() || null;
    const description = String(req.body?.description ?? '').trim();
    const contactEmail = String(req.body?.contact_email ?? '').trim() || null;

    if (!VALID_SUBMISSION_TYPES.has(submissionType as SubmissionType)) {
      return res.status(400).json({ error: 'Invalid submission type.' });
    }
    if (scholarshipName.length < 3) {
      return res
        .status(400)
        .json({ error: 'Please provide the scholarship or opportunity name.' });
    }
    if (description.length < 10) {
      return res
        .status(400)
        .json({ error: 'Please provide a clear description (at least 10 characters).' });
    }
    if (officialWebsiteUrl && !isValidHttpsUrl(officialWebsiteUrl)) {
      return res
        .status(400)
        .json({ error: 'Official website URL must start with https:// or http://' });
    }
    if (applicationUrl && !isValidHttpsUrl(applicationUrl)) {
      return res
        .status(400)
        .json({ error: 'Application URL must start with https:// or http://' });
    }

    const db = getDb();
    db.opportunity_submissions.unshift({
      id: `sub-${crypto.randomUUID()}`,
      submission_type: submissionType as SubmissionType,
      scholarship_name: scholarshipName.slice(0, 180),
      provider_name: providerName ? providerName.slice(0, 140) : null,
      official_website_url: officialWebsiteUrl,
      application_url: applicationUrl,
      deadline_text: deadlineText ? deadlineText.slice(0, 80) : null,
      description: description.slice(0, 500),
      contact_email: contactEmail ? contactEmail.slice(0, 140) : null,
      submitted_by: req.authUser?.id ?? null,
      review_status: 'pending',
      admin_notes: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: new Date().toISOString(),
    });
    saveDb();

    return res.status(201).json({
      message:
        'Thank you! Your submission has been queued for verification by our review team (typically within 24–48 hours). Unverified submissions are never published automatically.',
    });
  });

  const VALID_ORG_TYPES = new Set<PartnerOrgType>([
    'University',
    'Foundation / NGO',
    'Government / Ministry',
    'Corporate Sponsor',
    'International Agency',
  ]);
  const VALID_PLAN_IDS = new Set<PartnerPlanId>([
    'community_free',
    'growth_monthly',
    'enterprise_annual',
  ]);
  const VALID_BILLING_STATUSES = new Set<PartnerBillingStatus>([
    'active',
    'trial',
    'pending_payment',
    'suspended',
  ]);
  const VALID_ONBOARDING_STATUSES = new Set<PartnerOnboardingStatus>([
    'invited',
    'active',
    'suspended',
  ]);

  // Public Partner Onboarding Inquiry (from /providers)
  app.post('/api/partner-inquiries', async (req, res) => {
    const organizationName = String(req.body?.organization_name ?? '').trim();
    const orgTypeRaw = String(req.body?.organization_type ?? 'University').trim();
    const officialWebsite = String(req.body?.official_website ?? '').trim();
    const contactName = String(req.body?.contact_name ?? '').trim();
    const contactEmail = String(req.body?.contact_email ?? '').trim().toLowerCase();
    const interestedPlanRaw = String(req.body?.interested_plan_id ?? 'growth_monthly').trim();
    const billingCycle = req.body?.billing_cycle === 'annual' ? 'annual' : 'monthly';
    const estimatedScholarships = String(req.body?.estimated_scholarships ?? '1-3 cycles/year').trim();
    const message = String(req.body?.message ?? '').trim();

    if (organizationName.length < 2) {
      return res.status(400).json({ error: 'Please enter your organization name.' });
    }
    if (!VALID_ORG_TYPES.has(orgTypeRaw as PartnerOrgType)) {
      return res.status(400).json({ error: 'Invalid organization type.' });
    }
    if (!isValidHttpsUrl(officialWebsite)) {
      return res.status(400).json({
        error: 'Official organization website must start with https:// or http://',
      });
    }
    if (contactName.length < 2) {
      return res.status(400).json({ error: 'Please enter a contact person name.' });
    }
    if (!contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return res.status(400).json({ error: 'Please enter a valid contact email.' });
    }
    if (!VALID_PLAN_IDS.has(interestedPlanRaw as PartnerPlanId)) {
      return res.status(400).json({ error: 'Invalid pricing tier selected.' });
    }

    const db = getDb();
    const inquiry: PartnerInquiry = {
      id: `inq-${crypto.randomUUID().slice(0, 8)}`,
      organization_name: organizationName.slice(0, 160),
      organization_type: orgTypeRaw as PartnerOrgType,
      official_website: officialWebsite,
      contact_name: contactName.slice(0, 120),
      contact_email: contactEmail,
      interested_plan_id: interestedPlanRaw as PartnerPlanId,
      billing_cycle: billingCycle,
      estimated_scholarships: estimatedScholarships.slice(0, 80),
      message: message.slice(0, 600),
      status: 'pending',
      partner_id: null,
      admin_notes: null,
      reviewed_at: null,
      email_notification_status: 'skipped_no_api_key',
      email_notification_recipients: [],
      email_notification_error: null,
      email_sent_at: null,
      zapier_forwarded: false,
      created_at: new Date().toISOString(),
    };

    db.partner_inquiries.unshift(inquiry);
    saveDb();

    const adminEmails = db.users
      .filter((u) => u.role === 'admin')
      .map((u) => u.email);
    const appBaseUrl =
      process.env.APP_URL?.trim() ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;

    const [emailOutcome, appsScriptOutcome] = await Promise.all([
      sendPartnerOnboardingRequestEmails({
        inquiry,
        adminEmails,
        appBaseUrl,
      }),
      notifyAppsScriptPartnerOnboarding({
        inquiry,
        appBaseUrl,
      }),
    ]);

    inquiry.email_notification_status = emailOutcome.status;
    inquiry.email_notification_recipients = emailOutcome.recipients;
    inquiry.email_notification_error = emailOutcome.error;
    inquiry.email_sent_at = emailOutcome.sentAt;
    inquiry.zapier_forwarded = Boolean(
      emailOutcome.zapierForwarded || appsScriptOutcome.sent
    );
    saveDb();

    return res.status(201).json({
      inquiry,
      emailStatus: emailOutcome.status,
      message:
        emailOutcome.status === 'sent'
          ? 'Your onboarding request is registered on the EduBridge Admin Dashboard and email notifications have been sent.'
          : emailOutcome.status === 'skipped_no_api_key'
            ? 'Your onboarding request is registered on the EduBridge Admin Dashboard for review. (Live email delivery activates once RESEND_API_KEY is configured in Settings > Secrets.)'
            : 'Your onboarding request is registered on the EduBridge Admin Dashboard for review, though automated email delivery could not be completed.',
    });
  });

  // Admin: Public Bootstrap Check & One-Time Initial Admin Setup
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    const db = getDb();
    res.json({
      adminClaimed: db.meta.admin_claimed,
      hasEnvPasscode: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    const db = getDb();
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());

    if (db.meta.admin_claimed) {
      return res.status(403).json({
        error:
          'An administrator has already been claimed. Please sign in with your admin email and password.',
      });
    }

    const fullName = String(req.body?.full_name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const passcode = String(req.body?.passcode ?? '').trim();

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid admin email address.' });
    }
    const pwErr = validatePassword(password);
    if (pwErr) {
      return res.status(400).json({ error: pwErr });
    }

    if (hasEnvPasscode) {
      if (!verifyEnvAdminPasscode(passcode)) {
        return res.status(403).json({ error: 'Invalid administrator passcode.' });
      }
    } else {
      const codeErr = validatePassword(passcode);
      if (codeErr) {
        return res.status(400).json({ error: `Admin passcode: ${codeErr}` });
      }
      const { hash: codeHash, salt: codeSalt } = hashSecret(passcode);
      db.meta.admin_passcode_hash = codeHash;
      db.meta.admin_passcode_salt = codeSalt;
    }

    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return res.status(409).json({
        error: 'An account with this email already exists. Switch to Admin Sign In below.',
      });
    }

    const { hash, salt } = hashSecret(password);
    const now = new Date().toISOString();
    const adminUser: StoredUser = {
      id: `usr-${crypto.randomUUID()}`,
      full_name: fullName.slice(0, 120),
      email,
      password_hash: hash,
      password_salt: salt,
      role: 'admin',
      education_level: '',
      field_of_study: '',
      email_digest_enabled: false,
      alert_subscription_preference: false,
      deadline_reminder_preference: false,
      created_at: now,
      updated_at: now,
    };

    db.users.push(adminUser);
    db.meta.admin_claimed = true;
    saveDb();

    return res.status(201).json({
      token: signAuthToken(adminUser),
      user: sanitizeUser(adminUser),
    });
  });

  // Admin: Status & First-Run Claim / Passcode Verification
  app.get('/api/admin/status', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    res.json({
      isAdmin: req.authUser!.role === 'admin',
      adminClaimed: db.meta.admin_claimed,
      hasEnvPasscode: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    });
  });

  app.post('/api/admin/claim', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const passcode = String(req.body?.passcode ?? '').trim();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());

    if (hasEnvPasscode) {
      if (!verifyEnvAdminPasscode(passcode)) {
        return res.status(403).json({ error: 'Invalid administrator passcode.' });
      }
      user.role = 'admin';
      user.updated_at = new Date().toISOString();
      db.meta.admin_claimed = true;
      saveDb();
      return res.json({ token: signAuthToken(user), user: sanitizeUser(user) });
    }

    if (!db.meta.admin_claimed) {
      const pwErr = validatePassword(passcode);
      if (pwErr) {
        return res.status(400).json({ error: `Admin passcode: ${pwErr}` });
      }
      const { hash, salt } = hashSecret(passcode);
      db.meta.admin_passcode_hash = hash;
      db.meta.admin_passcode_salt = salt;
      db.meta.admin_claimed = true;
      user.role = 'admin';
      user.updated_at = new Date().toISOString();
      saveDb();
      return res.json({ token: signAuthToken(user), user: sanitizeUser(user) });
    }

    if (
      db.meta.admin_passcode_hash &&
      db.meta.admin_passcode_salt &&
      verifySecret(passcode, db.meta.admin_passcode_hash, db.meta.admin_passcode_salt)
    ) {
      user.role = 'admin';
      user.updated_at = new Date().toISOString();
      saveDb();
      return res.json({ token: signAuthToken(user), user: sanitizeUser(user) });
    }

    return res.status(403).json({ error: 'Invalid administrator passcode.' });
  });

  // Admin: Data Overview
  app.get('/api/admin/data', requireAdmin, (_req, res) => {
    const db = getDb();
    const now = new Date();
    const eligibleRecipients = db.users
      .filter((u) => u.email_digest_enabled)
      .map((u) => ({
        userId: u.id,
        email: u.email,
        full_name: u.full_name,
        approachingCount: getApproachingSavedScholarships(u.id, now).length,
      }))
      .filter((item) => item.approachingCount > 0);

    const partnerListingCounts: Record<string, number> = {};
    for (const s of db.scholarships) {
      if (s.partner_id && s.status !== 'expired') {
        partnerListingCounts[s.partner_id] = (partnerListingCounts[s.partner_id] ?? 0) + 1;
      }
    }

    res.json({
      scholarships: [...db.scholarships].sort((a, b) =>
        b.updated_at.localeCompare(a.updated_at)
      ),
      submissions: [...db.opportunity_submissions].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      ),
      partners: [...db.partners]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(sanitizePartner),
      partnerInquiries: [...db.partner_inquiries].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      ),
      partnerPayments: [...db.partner_payments].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      ),
      partnerListingCounts,
      digestLogs: db.digest_logs.slice(0, 25),
      eligibleRecipients,
      lastWeeklyDigestAt: db.meta.last_weekly_digest_at,
      resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
      appsScriptConfigured: Boolean(getConfiguredAppsScriptUrl()),
      zapierSecretConfigured: Boolean(process.env.ZAPIER_WEBHOOK_SECRET?.trim()),
      googleSheetId: db.meta.google_sheet_id ?? null,
    });
  });

  const computeDefaultExpiry = (cycle: 'monthly' | 'annual', fromDate = new Date()): string => {
    const expiry = new Date(fromDate);
    if (cycle === 'annual') {
      expiry.setFullYear(expiry.getFullYear() + 1);
    } else {
      expiry.setMonth(expiry.getMonth() + 1);
    }
    return expiry.toISOString().slice(0, 10);
  };

  const createPartnerWorkspace = (params: {
    organization_name: string;
    organization_type: PartnerOrgType;
    official_website: string;
    contact_name: string;
    contact_email: string;
    plan_id: PartnerPlanId;
    billing_cycle: 'monthly' | 'annual';
    agreed_amount_ugx?: number;
    package_expires_at?: string | null;
    billing_status?: PartnerBillingStatus;
    notes?: string | null;
    onboarded_by: string;
  }): { partner: StoredPartner; inviteCode: string } => {
    const plan = getPartnerPlan(params.plan_id);
    const defaultPrice =
      params.billing_cycle === 'annual' ? plan.annualUgx : plan.monthlyUgx;
    const agreedAmount =
      typeof params.agreed_amount_ugx === 'number' && params.agreed_amount_ugx >= 0
        ? Math.round(params.agreed_amount_ugx)
        : defaultPrice;

    const isFree = plan.id === 'community_free';
    // Never pretend a paid plan has received payment on onboarding without explicit confirmation
    const initialBillingStatus: PartnerBillingStatus = isFree
      ? params.billing_status === 'suspended'
        ? 'suspended'
        : 'active'
      : params.billing_status === 'trial' || params.billing_status === 'suspended'
        ? params.billing_status
        : 'pending_payment';

    const rawInviteCode = `EB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const { hash, salt } = hashSecret(rawInviteCode);
    const now = new Date().toISOString();

    const partner: StoredPartner = {
      id: `prt-${crypto.randomUUID().slice(0, 8)}`,
      organization_name: params.organization_name.slice(0, 160),
      organization_type: params.organization_type,
      official_website: params.official_website,
      contact_name: params.contact_name.slice(0, 120),
      contact_email: params.contact_email,
      plan_id: plan.id,
      billing_cycle: params.billing_cycle,
      billing_status: initialBillingStatus,
      onboarding_status: 'invited',
      max_active_listings: plan.maxActiveListings,
      featured_slots: plan.featuredSlots,
      agreed_amount_ugx: agreedAmount,
      package_starts_at: isFree ? now.slice(0, 10) : null,
      package_expires_at:
        params.package_expires_at?.trim() ||
        (isFree ? null : computeDefaultExpiry(params.billing_cycle)),
      payment_confirmed: isFree,
      payment_confirmed_at: isFree ? now : null,
      payment_confirmed_by: isFree ? params.onboarded_by : null,
      payment_method: null,
      payment_reference: null,
      requested_plan_id: null,
      requested_billing_cycle: null,
      invite_code_preview: `EB-••••${rawInviteCode.slice(-4)}`,
      invite_code_hash: hash,
      invite_code_salt: salt,
      notes: params.notes ? params.notes.slice(0, 400) : null,
      onboarded_by: params.onboarded_by,
      claimed_user_id: null,
      created_at: now,
      updated_at: now,
    };

    return { partner, inviteCode: rawInviteCode };
  };

  // Admin: Onboard New Partner Organization & Pricing Plan
  app.post('/api/admin/partners', requireAdmin, async (req: AuthedRequest, res) => {
    const organizationName = String(req.body?.organization_name ?? '').trim();
    const orgTypeRaw = String(req.body?.organization_type ?? 'University').trim();
    const officialWebsite = String(req.body?.official_website ?? '').trim();
    const contactName = String(req.body?.contact_name ?? '').trim();
    const contactEmail = String(req.body?.contact_email ?? '').trim().toLowerCase();
    const planIdRaw = String(req.body?.plan_id ?? 'community_free').trim();
    const billingCycle = req.body?.billing_cycle === 'annual' ? 'annual' : 'monthly';
    const billingStatusRaw = String(req.body?.billing_status ?? 'pending_payment').trim();
    const agreedAmountRaw = req.body?.agreed_amount_ugx;
    const packageExpiresAt = String(req.body?.package_expires_at ?? '').trim() || null;
    const notes = String(req.body?.notes ?? '').trim() || null;

    if (organizationName.length < 2) {
      return res.status(400).json({ error: 'Please enter the partner organization name.' });
    }
    if (!VALID_ORG_TYPES.has(orgTypeRaw as PartnerOrgType)) {
      return res.status(400).json({ error: 'Invalid organization type.' });
    }
    if (!isValidHttpsUrl(officialWebsite)) {
      return res.status(400).json({
        error: 'Official organization website must start with https:// or http://',
      });
    }
    if (contactName.length < 2) {
      return res.status(400).json({ error: 'Please enter a primary contact name.' });
    }
    if (!contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return res.status(400).json({ error: 'Please enter a valid contact email.' });
    }
    if (!VALID_PLAN_IDS.has(planIdRaw as PartnerPlanId)) {
      return res.status(400).json({ error: 'Invalid pricing plan.' });
    }
    if (!VALID_BILLING_STATUSES.has(billingStatusRaw as PartnerBillingStatus)) {
      return res.status(400).json({ error: 'Invalid billing status.' });
    }

    const parsedAgreed =
      agreedAmountRaw !== undefined && agreedAmountRaw !== ''
        ? Number(agreedAmountRaw)
        : undefined;
    if (parsedAgreed !== undefined && (!Number.isFinite(parsedAgreed) || parsedAgreed < 0)) {
      return res.status(400).json({ error: 'Agreed UGX amount must be a valid number.' });
    }

    const { partner, inviteCode } = createPartnerWorkspace({
      organization_name: organizationName,
      organization_type: orgTypeRaw as PartnerOrgType,
      official_website: officialWebsite,
      contact_name: contactName,
      contact_email: contactEmail,
      plan_id: planIdRaw as PartnerPlanId,
      billing_cycle: billingCycle,
      agreed_amount_ugx: parsedAgreed,
      package_expires_at: packageExpiresAt,
      billing_status: billingStatusRaw as PartnerBillingStatus,
      notes,
      onboarded_by: req.authUser!.id,
    });

    const db = getDb();
    db.partners.unshift(partner);
    saveDb();

    const appBaseUrl =
      process.env.APP_URL?.trim() ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const inviteEmail = await sendPartnerInviteEmail({
      partner,
      inviteCode,
      appBaseUrl,
    });

    return res.status(201).json({
      partner: sanitizePartner(partner),
      inviteCode,
      inviteEmailSent: inviteEmail.sent,
    });
  });

  // Admin: Approve & Onboard or Reject Interested Organization Inquiry
  app.patch('/api/admin/inquiries/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const inquiry = db.partner_inquiries.find((i) => i.id === req.params.id);
    if (!inquiry) return res.status(404).json({ error: 'Partner inquiry not found.' });

    const decision = req.body?.decision === 'approve' ? 'approve' : 'reject';
    const adminNotes = String(req.body?.admin_notes ?? '').trim() || null;
    const now = new Date().toISOString();

    if (decision === 'reject') {
      inquiry.status = 'rejected';
      inquiry.admin_notes = adminNotes;
      inquiry.reviewed_at = now;
      saveDb();
      return res.json({ inquiry });
    }

    if (inquiry.status === 'approved' && inquiry.partner_id) {
      return res.status(409).json({
        error: 'This organization inquiry has already been approved and onboarded.',
      });
    }

    const planIdRaw = String(req.body?.plan_id ?? inquiry.interested_plan_id).trim();
    const planId = VALID_PLAN_IDS.has(planIdRaw as PartnerPlanId)
      ? (planIdRaw as PartnerPlanId)
      : inquiry.interested_plan_id;
    const billingCycle =
      req.body?.billing_cycle === 'annual' || req.body?.billing_cycle === 'monthly'
        ? req.body.billing_cycle
        : inquiry.billing_cycle;
    const agreedAmount =
      req.body?.agreed_amount_ugx !== undefined && req.body?.agreed_amount_ugx !== ''
        ? Number(req.body.agreed_amount_ugx)
        : undefined;
    const packageExpiresAt = String(req.body?.package_expires_at ?? '').trim() || null;

    const { partner, inviteCode } = createPartnerWorkspace({
      organization_name: inquiry.organization_name,
      organization_type: inquiry.organization_type,
      official_website: inquiry.official_website,
      contact_name: inquiry.contact_name,
      contact_email: inquiry.contact_email,
      plan_id: planId,
      billing_cycle: billingCycle,
      agreed_amount_ugx:
        agreedAmount !== undefined && Number.isFinite(agreedAmount) && agreedAmount >= 0
          ? agreedAmount
          : undefined,
      package_expires_at: packageExpiresAt,
      notes: adminNotes || `Onboarded from inquiry (${inquiry.estimated_scholarships})`,
      onboarded_by: req.authUser!.id,
    });

    db.partners.unshift(partner);
    inquiry.status = 'approved';
    inquiry.partner_id = partner.id;
    inquiry.admin_notes = adminNotes;
    inquiry.reviewed_at = now;
    saveDb();

    const appBaseUrl =
      process.env.APP_URL?.trim() ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const inviteEmail = await sendPartnerInviteEmail({
      partner,
      inviteCode,
      appBaseUrl,
    });

    return res.status(201).json({
      inquiry,
      partner: sanitizePartner(partner),
      inviteCode,
      inviteEmailSent: inviteEmail.sent,
    });
  });

  app.patch('/api/admin/partners/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const partner = db.partners.find((p) => p.id === req.params.id);
    if (!partner) return res.status(404).json({ error: 'Partner not found.' });

    const nextCycle =
      req.body?.billing_cycle === 'annual'
        ? 'annual'
        : req.body?.billing_cycle === 'monthly'
          ? 'monthly'
          : partner.billing_cycle;

    if (req.body?.plan_id !== undefined) {
      const planId = String(req.body.plan_id) as PartnerPlanId;
      if (!VALID_PLAN_IDS.has(planId)) {
        return res.status(400).json({ error: 'Invalid pricing plan.' });
      }
      const plan = getPartnerPlan(planId);
      const changedPlan = partner.plan_id !== plan.id;
      partner.plan_id = plan.id;
      partner.max_active_listings = plan.maxActiveListings;
      partner.featured_slots = plan.featuredSlots;

      if (changedPlan) {
        if (plan.id === 'community_free') {
          partner.agreed_amount_ugx = 0;
          partner.payment_confirmed = true;
          partner.billing_status =
            partner.onboarding_status === 'suspended' ? 'suspended' : 'active';
        } else {
          partner.agreed_amount_ugx =
            nextCycle === 'annual' ? plan.annualUgx : plan.monthlyUgx;
          partner.payment_confirmed = false;
          partner.billing_status = 'pending_payment';
        }
        partner.requested_plan_id = null;
        partner.requested_billing_cycle = null;
      }
    }

    if (req.body?.billing_cycle !== undefined) {
      partner.billing_cycle = nextCycle;
      if (req.body?.agreed_amount_ugx === undefined && partner.plan_id !== 'community_free') {
        const plan = getPartnerPlan(partner.plan_id);
        partner.agreed_amount_ugx =
          nextCycle === 'annual' ? plan.annualUgx : plan.monthlyUgx;
      }
    }

    if (req.body?.agreed_amount_ugx !== undefined) {
      const amt = Number(req.body.agreed_amount_ugx);
      if (!Number.isFinite(amt) || amt < 0) {
        return res.status(400).json({ error: 'Agreed UGX amount must be >= 0.' });
      }
      partner.agreed_amount_ugx = Math.round(amt);
    }

    if (req.body?.package_expires_at !== undefined) {
      const exp = String(req.body.package_expires_at ?? '').trim();
      partner.package_expires_at = exp || null;
    }

    if (req.body?.billing_status !== undefined) {
      const bs = String(req.body.billing_status) as PartnerBillingStatus;
      if (!VALID_BILLING_STATUSES.has(bs)) {
        return res.status(400).json({ error: 'Invalid billing status.' });
      }
      if (
        bs === 'active' &&
        partner.plan_id !== 'community_free' &&
        !partner.payment_confirmed
      ) {
        return res.status(400).json({
          error:
            'Paid packages cannot be marked Active until a payment is recorded and confirmed.',
        });
      }
      partner.billing_status = bs;
    }

    if (req.body?.onboarding_status !== undefined) {
      const os = String(req.body.onboarding_status) as PartnerOnboardingStatus;
      if (!VALID_ONBOARDING_STATUSES.has(os)) {
        return res.status(400).json({ error: 'Invalid onboarding status.' });
      }
      partner.onboarding_status = os;
    }

    if (req.body?.notes !== undefined) {
      partner.notes = String(req.body.notes ?? '').trim().slice(0, 400) || null;
    }

    partner.updated_at = new Date().toISOString();
    saveDb();
    return res.json({ partner: sanitizePartner(partner) });
  });

  const confirmPartnerPaymentInternal = (
    partner: StoredPartner,
    payment: PartnerPaymentRecord,
    adminUserId: string
  ) => {
    const now = new Date().toISOString();
    const plan = getPartnerPlan(payment.plan_id);

    payment.status = 'confirmed';
    payment.confirmed_by = adminUserId;
    payment.confirmed_at = now;

    partner.plan_id = plan.id;
    partner.billing_cycle = payment.billing_cycle;
    partner.max_active_listings = plan.maxActiveListings;
    partner.featured_slots = plan.featuredSlots;
    partner.agreed_amount_ugx = payment.amount_ugx;
    partner.payment_confirmed = true;
    partner.payment_confirmed_at = now;
    partner.payment_confirmed_by = adminUserId;
    partner.payment_method = payment.payment_method;
    partner.payment_reference = payment.payment_reference;
    partner.billing_status = 'active';
    partner.package_starts_at = now.slice(0, 10);
    partner.package_expires_at =
      payment.package_expires_at || computeDefaultExpiry(payment.billing_cycle);
    partner.requested_plan_id = null;
    partner.requested_billing_cycle = null;
    if (partner.claimed_user_id && partner.onboarding_status !== 'suspended') {
      partner.onboarding_status = 'active';
    }
    partner.updated_at = now;
  };

  // Admin: Record Partner Payment (optionally confirm immediately if verified on receipt)
  app.post('/api/admin/partners/:id/payments', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const partner = db.partners.find((p) => p.id === req.params.id);
    if (!partner) return res.status(404).json({ error: 'Partner not found.' });

    const planIdRaw = String(req.body?.plan_id ?? partner.plan_id).trim();
    if (!VALID_PLAN_IDS.has(planIdRaw as PartnerPlanId)) {
      return res.status(400).json({ error: 'Invalid pricing plan.' });
    }
    const planId = planIdRaw as PartnerPlanId;
    const billingCycle =
      req.body?.billing_cycle === 'annual' || req.body?.billing_cycle === 'monthly'
        ? req.body.billing_cycle
        : partner.billing_cycle;
    const amountUgx = Number(req.body?.amount_ugx);
    const paymentMethod = String(req.body?.payment_method ?? '').trim();
    const paymentReference = String(req.body?.payment_reference ?? '').trim();
    const packageExpiresAt =
      String(req.body?.package_expires_at ?? '').trim() ||
      partner.package_expires_at ||
      computeDefaultExpiry(billingCycle);
    const notes = String(req.body?.notes ?? '').trim() || null;
    const confirmNow = req.body?.confirm_now === true;

    if (!Number.isFinite(amountUgx) || amountUgx <= 0) {
      return res.status(400).json({ error: 'Payment amount in UGX must be greater than 0.' });
    }
    if (paymentMethod.length < 2 || paymentReference.length < 2) {
      return res.status(400).json({
        error: 'Payment method and transaction/receipt reference are required.',
      });
    }

    const now = new Date().toISOString();
    const payment: PartnerPaymentRecord = {
      id: `pay-${crypto.randomUUID().slice(0, 8)}`,
      partner_id: partner.id,
      plan_id: planId,
      billing_cycle: billingCycle,
      amount_ugx: Math.round(amountUgx),
      payment_method: paymentMethod.slice(0, 80),
      payment_reference: paymentReference.slice(0, 120),
      status: 'recorded',
      recorded_by: req.authUser!.id,
      confirmed_by: null,
      confirmed_at: null,
      package_expires_at: packageExpiresAt,
      notes: notes ? notes.slice(0, 300) : null,
      created_at: now,
    };

    partner.payment_method = payment.payment_method;
    partner.payment_reference = payment.payment_reference;
    partner.updated_at = now;

    if (confirmNow) {
      confirmPartnerPaymentInternal(partner, payment, req.authUser!.id);
    }

    db.partner_payments.unshift(payment);
    saveDb();

    return res.status(201).json({
      payment,
      partner: sanitizePartner(partner),
    });
  });

  // Admin: Manually Confirm Recorded Payment & Activate Paid Privileges
  app.post(
    '/api/admin/partners/:id/payments/:paymentId/confirm',
    requireAdmin,
    (req: AuthedRequest, res) => {
      const db = getDb();
      const partner = db.partners.find((p) => p.id === req.params.id);
      if (!partner) return res.status(404).json({ error: 'Partner not found.' });

      const payment = db.partner_payments.find(
        (p) => p.id === req.params.paymentId && p.partner_id === partner.id
      );
      if (!payment) return res.status(404).json({ error: 'Payment record not found.' });
      if (payment.status === 'confirmed') {
        return res.status(409).json({ error: 'Payment has already been confirmed.' });
      }

      confirmPartnerPaymentInternal(partner, payment, req.authUser!.id);
      saveDb();

      return res.json({
        payment,
        partner: sanitizePartner(partner),
      });
    }
  );

  app.post('/api/admin/partners/:id/regenerate-code', requireAdmin, (req, res) => {
    const db = getDb();
    const partner = db.partners.find((p) => p.id === req.params.id);
    if (!partner) return res.status(404).json({ error: 'Partner not found.' });

    const rawInviteCode = `EB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const { hash, salt } = hashSecret(rawInviteCode);
    partner.invite_code_hash = hash;
    partner.invite_code_salt = salt;
    partner.invite_code_preview = `EB-••••${rawInviteCode.slice(-4)}`;
    if (!partner.claimed_user_id) {
      partner.onboarding_status = 'invited';
    }
    partner.updated_at = new Date().toISOString();
    saveDb();

    return res.json({
      partner: sanitizePartner(partner),
      inviteCode: rawInviteCode,
    });
  });

  // Partner Self-Service: Claim Workspace with Invite Code
  app.post('/api/partner/claim', requireAuth, (req: AuthedRequest, res) => {
    const inviteCode = String(req.body?.invite_code ?? '')
      .trim()
      .toUpperCase();
    if (!inviteCode || inviteCode.length < 6) {
      return res.status(400).json({ error: 'Please enter a valid partner invite code.' });
    }

    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const partner = db.partners.find((p) =>
      verifySecret(inviteCode, p.invite_code_hash, p.invite_code_salt)
    );
    if (!partner) {
      return res.status(403).json({
        error: 'Partner invite code not recognized. Please confirm with the EduBridge team.',
      });
    }
    if (partner.onboarding_status === 'suspended' || partner.billing_status === 'suspended') {
      return res.status(403).json({
        error: 'This partner organization is currently suspended. Contact EduBridge support.',
      });
    }
    if (partner.claimed_user_id && partner.claimed_user_id !== user.id) {
      return res.status(409).json({
        error:
          'This invite code has already been claimed by another account. Ask an admin to generate a fresh code.',
      });
    }

    user.role = user.role === 'admin' ? 'admin' : 'partner';
    user.partner_id = partner.id;
    user.updated_at = new Date().toISOString();

    partner.claimed_user_id = user.id;
    partner.onboarding_status = 'active';
    partner.updated_at = new Date().toISOString();
    saveDb();

    return res.json({
      token: signAuthToken(user),
      user: sanitizeUser(user),
      partner: sanitizePartner(partner),
    });
  });

  // Partner Self-Service: Overview & Listings
  app.get('/api/partner/overview', requirePartner, (req: AuthedRequest, res) => {
    const db = getDb();
    const requestedPartnerId =
      req.authUser!.role === 'admin' && req.query.partnerId
        ? String(req.query.partnerId)
        : req.authUser!.partner_id;

    const partner = requestedPartnerId
      ? db.partners.find((p) => p.id === requestedPartnerId)
      : undefined;

    if (!partner) {
      return res.status(404).json({
        error:
          'No partner organization linked to your account yet. Enter an invite code to claim your workspace.',
      });
    }

    const orgScholarships = db.scholarships
      .filter((s) => s.partner_id === partner.id)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

    const activeCount = orgScholarships.filter((s) => s.status !== 'expired').length;
    const featuredCount = orgScholarships.filter((s) => s.is_featured).length;
    const totalViews = orgScholarships.reduce(
      (sum, s) => sum + (s.views_count ?? 0),
      0
    );
    const payments = db.partner_payments
      .filter((p) => p.partner_id === partner.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    return res.json({
      partner: sanitizePartner(partner),
      scholarships: orgScholarships,
      payments,
      packageActive: isPartnerPackageActive(partner),
      usage: {
        activeCount,
        featuredCount,
        totalCount: orgScholarships.length,
        publishedCount: orgScholarships.filter((s) => isScholarshipPubliclyVisible(s))
          .length,
        pendingReviewCount: orgScholarships.filter(
          (s) => (s.review_status ?? 'pending_review') === 'pending_review'
        ).length,
        rejectedCount: orgScholarships.filter((s) => s.review_status === 'rejected').length,
        draftCount: orgScholarships.filter((s) => s.review_status === 'draft').length,
        totalViews,
      },
    });
  });

  // Partner Self-Service: Add or Update Organization Scholarship
  const upsertPartnerScholarshipHandler = (
    req: AuthedRequest,
    res: express.Response
  ) => {
    const db = getDb();
    const id = req.params.id ? String(req.params.id) : '';
    const partnerId = req.authUser!.partner_id;
    const partner = partnerId
      ? db.partners.find((p) => p.id === partnerId)
      : undefined;

    if (!partner) {
      return res.status(403).json({
        error: 'No active partner organization is linked to your account.',
      });
    }
    if (partner.onboarding_status !== 'active' || partner.billing_status === 'suspended') {
      return res.status(403).json({
        error:
          'Your partner organization is currently suspended or inactive. Contact EduBridge administration.',
      });
    }

    const action: 'draft' | 'submit' = req.body?.action === 'draft' ? 'draft' : 'submit';
    if (action === 'submit' && !isPartnerPackageActive(partner)) {
      return res.status(403).json({
        error:
          'Your listing package is awaiting payment confirmation or has expired. Confirm payment with EduBridge administration before submitting scholarships for approval.',
      });
    }

    const existingIdx = id ? db.scholarships.findIndex((s) => s.id === id) : -1;
    if (id && existingIdx === -1) {
      return res.status(404).json({ error: 'Scholarship not found.' });
    }
    if (id && db.scholarships[existingIdx].partner_id !== partner.id) {
      return res.status(403).json({
        error: 'You may only edit scholarships belonging to your own organization.',
      });
    }

    const title = String(req.body?.title ?? '').trim();
    const provider_website =
      String(req.body?.provider_website ?? partner.official_website).trim();
    const official_application_url = String(
      req.body?.official_application_url ?? ''
    ).trim();
    const description = String(req.body?.description ?? '').trim();
    const education_level = String(req.body?.education_level ?? 'Undergraduate');
    const field_of_study = String(req.body?.field_of_study ?? 'STEM & Engineering').trim();
    const funding_type = String(req.body?.funding_type ?? 'Full Tuition');
    const location = String(req.body?.location ?? 'All Uganda').trim();
    const application_deadline =
      String(req.body?.application_deadline ?? '').trim() || null;
    const is_rolling = Boolean(req.body?.is_rolling);
    const is_featured = Boolean(req.body?.is_featured);
    const statusRaw = String(req.body?.status ?? 'open');
    const status: ScholarshipStatus =
      statusRaw === 'upcoming' || statusRaw === 'expired' ? statusRaw : 'open';

    if (title.length < 3 || description.length < 10) {
      return res.status(400).json({
        error:
          'Please enter a scholarship title and a clear description (at least 10 characters).',
      });
    }
    if (!isValidHttpsUrl(provider_website)) {
      return res.status(400).json({
        error: 'Provider website URL must start with https:// or http://',
      });
    }
    if (!official_application_url || !isValidHttpsUrl(official_application_url)) {
      return res.status(400).json({
        error:
          'Every provider scholarship must include the real official application URL (starting with https:// or http://).',
      });
    }
    if (!VALID_LEVELS.has(education_level as EducationLevel)) {
      return res.status(400).json({ error: 'Invalid education level.' });
    }
    if (!VALID_FUNDING.has(funding_type as FundingType)) {
      return res.status(400).json({ error: 'Invalid funding type.' });
    }

    // Enforce plan active listing & featured slot quotas
    const otherOrgScholarships = db.scholarships.filter(
      (s) => s.partner_id === partner.id && s.id !== id
    );
    const activeAfterSave =
      otherOrgScholarships.filter((s) => s.status !== 'expired').length +
      (status !== 'expired' ? 1 : 0);
    if (
      partner.max_active_listings !== null &&
      activeAfterSave > partner.max_active_listings
    ) {
      return res.status(403).json({
        error: `Your current plan allows up to ${partner.max_active_listings} active listings. Request an upgrade or mark an older cycle as expired.`,
      });
    }

    const featuredAfterSave =
      otherOrgScholarships.filter((s) => s.is_featured).length + (is_featured ? 1 : 0);
    if (featuredAfterSave > partner.featured_slots) {
      return res.status(403).json({
        error:
          partner.featured_slots === 0
            ? 'Featured homepage placements require Institutional Growth or Enterprise plans.'
            : `Your plan includes up to ${partner.featured_slots} featured homepage slot(s).`,
      });
    }

    const toArray = (v: unknown): string[] => {
      if (Array.isArray(v)) {
        return v.map((item) => String(item).trim()).filter(Boolean);
      }
      return String(v ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    };

    const existing = existingIdx !== -1 ? db.scholarships[existingIdx] : undefined;
    const now = new Date().toISOString();
    const reviewStatus: ScholarshipReviewStatus =
      action === 'draft' ? 'draft' : 'pending_review';

    // Strict security boundary: providers NEVER self-approve or self-publish.
    // Edits to a published scholarship return to pending_review / unpublished until admin verifies changes.
    const payload = {
      title: title.slice(0, 180),
      provider_name: partner.organization_name,
      provider_logo_url: null,
      provider_website,
      official_application_url,
      description: description.slice(0, 2000),
      education_level: education_level as EducationLevel,
      field_of_study,
      funding_type: funding_type as FundingType,
      location,
      application_deadline,
      is_rolling,
      is_featured,
      status,
      verification_status: 'unverified' as VerificationStatus,
      review_status: reviewStatus,
      is_published: false,
      admin_feedback: action === 'submit' ? null : (existing?.admin_feedback ?? null),
      views_count: existing?.views_count ?? 0,
      submitted_at: action === 'submit' ? now : (existing?.submitted_at ?? null),
      approved_at: existing?.approved_at ?? null,
      eligibility: toArray(req.body?.eligibility),
      benefits: toArray(req.body?.benefits),
      required_documents: toArray(req.body?.required_documents),
      last_verified_at: null,
      partner_id: partner.id,
      updated_at: now,
    };

    const appBaseUrl =
      process.env.APP_URL?.trim() ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;

    if (id && existingIdx !== -1) {
      db.scholarships[existingIdx] = { ...db.scholarships[existingIdx], ...payload };
      saveDb();
      if (action === 'submit') {
        void notifyAppsScriptScholarshipSubmitted({
          scholarship: db.scholarships[existingIdx],
          partner,
          appBaseUrl,
          isUpdate: true,
        });
      }
      return res.json({ scholarship: db.scholarships[existingIdx] });
    }

    const created: Scholarship = {
      id: `sch-${crypto.randomUUID().slice(0, 8)}`,
      slug: `${slugify(title)}-${Date.now().toString().slice(-4)}`,
      created_at: now,
      ...payload,
    };
    db.scholarships.unshift(created);
    saveDb();
    if (action === 'submit') {
      void notifyAppsScriptScholarshipSubmitted({
        scholarship: created,
        partner,
        appBaseUrl,
        isUpdate: false,
      });
    }
    return res.status(201).json({ scholarship: created });
  };

  app.post('/api/partner/scholarships', requirePartner, upsertPartnerScholarshipHandler);
  app.put('/api/partner/scholarships/:id', requirePartner, upsertPartnerScholarshipHandler);

  // Partner Self-Service: Submit a Draft or Rejected Scholarship for Approval
  app.post(
    '/api/partner/scholarships/:id/submit',
    requirePartner,
    (req: AuthedRequest, res) => {
      const db = getDb();
      const partnerId = req.authUser!.partner_id;
      const partner = partnerId
        ? db.partners.find((p) => p.id === partnerId)
        : undefined;

      if (!partner) {
        return res.status(403).json({ error: 'No partner organization linked.' });
      }
      if (!isPartnerPackageActive(partner)) {
        return res.status(403).json({
          error:
            'Your listing package is awaiting payment confirmation or has expired. Confirm payment with EduBridge administration before submitting listings.',
        });
      }

      const item = db.scholarships.find((s) => s.id === req.params.id);
      if (!item) return res.status(404).json({ error: 'Scholarship not found.' });
      if (item.partner_id !== partner.id) {
        return res.status(403).json({
          error: 'You may only submit scholarships belonging to your own organization.',
        });
      }
      if (!isValidHttpsUrl(item.official_application_url)) {
        return res.status(400).json({
          error:
            'Please edit this listing to provide a valid official application URL before submitting.',
        });
      }

      const now = new Date().toISOString();
      item.review_status = 'pending_review';
      item.is_published = false;
      item.verification_status = 'unverified';
      item.last_verified_at = null;
      item.admin_feedback = null;
      item.submitted_at = now;
      item.updated_at = now;
      saveDb();

      const appBaseUrl =
        process.env.APP_URL?.trim() ||
        `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
      void notifyAppsScriptScholarshipSubmitted({
        scholarship: item,
        partner,
        appBaseUrl,
        isUpdate: true,
      });

      return res.json({ scholarship: item });
    }
  );

  // Partner Self-Service: Request Package Change (never self-activates paid tiers)
  app.patch('/api/partner/plan', requirePartner, (req: AuthedRequest, res) => {
    const db = getDb();
    const partnerId = req.authUser!.partner_id;
    const partner = partnerId
      ? db.partners.find((p) => p.id === partnerId)
      : undefined;
    if (!partner) {
      return res.status(404).json({ error: 'Partner organization not found.' });
    }

    const planId = String(req.body?.plan_id ?? '') as PartnerPlanId;
    if (!VALID_PLAN_IDS.has(planId)) {
      return res.status(400).json({ error: 'Invalid pricing plan.' });
    }
    const billingCycle = req.body?.billing_cycle === 'annual' ? 'annual' : 'monthly';
    const plan = getPartnerPlan(planId);

    partner.requested_plan_id = plan.id;
    partner.requested_billing_cycle = billingCycle;
    partner.updated_at = new Date().toISOString();
    saveDb();

    return res.json({
      partner: sanitizePartner(partner),
      message: `Upgrade/change request for ${plan.name} (${billingCycle}) sent to EduBridge administration. Paid privileges activate once payment is confirmed.`,
    });
  });

  // Admin: Create or Update Scholarship
  const upsertScholarshipHandler = (req: AuthedRequest, res: express.Response) => {
    const db = getDb();
    const id = req.params.id ? String(req.params.id) : '';
    const title = String(req.body?.title ?? '').trim();
    const provider_name = String(req.body?.provider_name ?? '').trim();
    const provider_website = String(req.body?.provider_website ?? '').trim();
    const official_application_url =
      String(req.body?.official_application_url ?? '').trim() || null;
    const description = String(req.body?.description ?? '').trim();
    const education_level = String(req.body?.education_level ?? 'Undergraduate');
    const field_of_study = String(req.body?.field_of_study ?? 'STEM & Engineering').trim();
    const funding_type = String(req.body?.funding_type ?? 'Full Tuition');
    const location = String(req.body?.location ?? 'All Uganda').trim();
    const application_deadline =
      String(req.body?.application_deadline ?? '').trim() || null;
    const is_rolling = Boolean(req.body?.is_rolling);
    const is_featured = Boolean(req.body?.is_featured);
    const status = String(req.body?.status ?? 'open') as ScholarshipStatus;
    const verification_status = String(
      req.body?.verification_status ?? 'unverified'
    ) as VerificationStatus;

    if (!title || !provider_name || !isValidHttpsUrl(provider_website)) {
      return res.status(400).json({
        error: 'Title, provider name, and valid provider website URL are required.',
      });
    }
    if (official_application_url && !isValidHttpsUrl(official_application_url)) {
      return res.status(400).json({
        error: 'Official application URL must be a valid https:// or http:// URL.',
      });
    }
    if (!VALID_LEVELS.has(education_level as EducationLevel)) {
      return res.status(400).json({ error: 'Invalid education level.' });
    }
    if (!VALID_FUNDING.has(funding_type as FundingType)) {
      return res.status(400).json({ error: 'Invalid funding type.' });
    }

    const toArray = (v: unknown): string[] => {
      if (Array.isArray(v)) {
        return v.map((item) => String(item).trim()).filter(Boolean);
      }
      return String(v ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    };

    const existing = id ? db.scholarships.find((s) => s.id === id) : undefined;
    const now = new Date().toISOString();
    const payload = {
      title,
      provider_name,
      provider_logo_url: null,
      provider_website,
      official_application_url,
      description,
      education_level: education_level as EducationLevel,
      field_of_study,
      funding_type: funding_type as FundingType,
      location,
      application_deadline,
      is_rolling,
      is_featured,
      status,
      verification_status,
      review_status: existing?.review_status ?? ('approved' as ScholarshipReviewStatus),
      is_published: existing?.is_published ?? true,
      views_count: existing?.views_count ?? 0,
      approved_at:
        verification_status === 'verified'
          ? existing?.approved_at ?? now
          : existing?.approved_at ?? null,
      eligibility: toArray(req.body?.eligibility),
      benefits: toArray(req.body?.benefits),
      required_documents: toArray(req.body?.required_documents),
      last_verified_at: verification_status === 'verified' ? now : null,
      updated_at: now,
    };

    if (id) {
      const idx = db.scholarships.findIndex((s) => s.id === id);
      if (idx === -1) return res.status(404).json({ error: 'Scholarship not found.' });
      db.scholarships[idx] = { ...db.scholarships[idx], ...payload };
      ensureScholarshipPublishedEvent(db.scholarships[idx]);
      saveDb();
      return res.json({ scholarship: db.scholarships[idx] });
    }

    const created: Scholarship = {
      id: `sch-${crypto.randomUUID().slice(0, 8)}`,
      slug: `${slugify(title)}-${Date.now().toString().slice(-4)}`,
      created_at: now,
      ...payload,
    };
    db.scholarships.unshift(created);
    ensureScholarshipPublishedEvent(created);
    saveDb();
    return res.status(201).json({ scholarship: created });
  };

  app.post('/api/admin/scholarships', requireAdmin, upsertScholarshipHandler);
  app.put('/api/admin/scholarships/:id', requireAdmin, upsertScholarshipHandler);

  // Admin: Review, Approve & Publish, Reject, Unpublish, or Expire Provider Scholarships
  app.patch('/api/admin/scholarships/:id/review', requireAdmin, (req, res) => {
    const db = getDb();
    const item = db.scholarships.find((s) => s.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Scholarship not found.' });

    const decision = String(req.body?.decision ?? '').trim();
    const feedbackText = String(req.body?.admin_feedback ?? '').trim();
    const now = new Date().toISOString();

    if (decision === 'approve_publish') {
      if (!isValidHttpsUrl(item.official_application_url)) {
        return res.status(400).json({
          error:
            'Cannot approve & publish this scholarship because its official application URL is missing or invalid.',
        });
      }
      item.review_status = 'approved';
      item.is_published = true;
      item.verification_status = 'verified';
      item.last_verified_at = now;
      item.approved_at = now;
      item.admin_feedback = feedbackText || null;
      if (item.status === 'expired') {
        item.status = 'open';
      }
      ensureScholarshipPublishedEvent(item);
    } else if (decision === 'reject') {
      if (feedbackText.length < 3) {
        return res.status(400).json({
          error: 'Please include feedback explaining what the provider needs to fix.',
        });
      }
      item.review_status = 'rejected';
      item.is_published = false;
      item.verification_status = 'unverified';
      item.last_verified_at = null;
      item.admin_feedback = feedbackText.slice(0, 500);
    } else if (decision === 'unpublish') {
      item.is_published = false;
      item.verification_status = 'unverified';
      item.last_verified_at = null;
      if (feedbackText) item.admin_feedback = feedbackText.slice(0, 500);
    } else if (decision === 'expire') {
      item.status = 'expired';
      if (feedbackText) item.admin_feedback = feedbackText.slice(0, 500);
    } else {
      return res.status(400).json({ error: 'Invalid scholarship review decision.' });
    }

    item.updated_at = now;
    saveDb();
    return res.json({ scholarship: item });
  });

  app.patch('/api/admin/scholarships/:id/status', requireAdmin, (req, res) => {
    const db = getDb();
    const item = db.scholarships.find((s) => s.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Scholarship not found.' });

    const verification_status = String(
      req.body?.verification_status ?? item.verification_status
    ) as VerificationStatus;
    const status = String(req.body?.status ?? item.status) as ScholarshipStatus;
    const now = new Date().toISOString();

    item.verification_status = verification_status;
    item.status = status;
    if (verification_status === 'verified') {
      item.review_status = 'approved';
      item.is_published = true;
      item.approved_at = item.approved_at ?? now;
      ensureScholarshipPublishedEvent(item);
    }
    item.last_verified_at = verification_status === 'verified' ? now : null;
    item.updated_at = now;
    saveDb();
    return res.json({ scholarship: item });
  });

  app.patch('/api/admin/submissions/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const sub = db.opportunity_submissions.find((s) => s.id === req.params.id);
    if (!sub) return res.status(404).json({ error: 'Submission not found.' });

    const review_status = req.body?.review_status === 'approved' ? 'approved' : 'rejected';
    sub.review_status = review_status;
    sub.admin_notes = String(req.body?.admin_notes ?? '').trim() || null;
    sub.reviewed_by = req.authUser!.id;
    sub.reviewed_at = new Date().toISOString();
    saveDb();
    return res.json({ submission: sub });
  });

  app.post('/api/admin/digest/run', requireAdmin, async (_req, res) => {
    const summary = await sendWeeklyDigestBatch({ triggeredBy: 'admin' });
    return res.json({ summary });
  });

  app.patch('/api/admin/google-sheet', requireAdmin, (req, res) => {
    const rawId = req.body?.spreadsheet_id;
    const spreadsheetId =
      typeof rawId === 'string' && /^[a-zA-Z0-9-_]{20,120}$/.test(rawId.trim())
        ? rawId.trim()
        : null;
    if (rawId !== null && rawId !== '' && !spreadsheetId) {
      return res.status(400).json({ error: 'Invalid Google Spreadsheet ID.' });
    }
    const db = getDb();
    db.meta.google_sheet_id = spreadsheetId;
    saveDb();
    return res.json({ googleSheetId: spreadsheetId });
  });

  app.post('/api/admin/automation/test-apps-script', requireAdmin, async (req, res) => {
    const appBaseUrl =
      process.env.APP_URL?.trim() ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const result = await dispatchAppsScriptWebhook({
      event: 'admin_test_ping',
      data: {
        record_id: `test-${Date.now().toString().slice(-6)}`,
        organization_name: 'EduBridge Automation Test',
        title: 'Sample Verification Test Event',
        contact_name: 'EduBridge Administrator',
        contact_email: process.env.ADMIN_EMAIL?.trim() || 'admin@edubridge.test',
        admin_dashboard_url: `${appBaseUrl}/admin`,
      },
    });
    if (!result.configured) {
      return res.status(400).json({
        error: result.error || 'GOOGLE_APPS_SCRIPT_WEBHOOK_URL is not configured.',
      });
    }
    if (!result.sent) {
      return res.status(502).json({
        error: result.error || 'Could not reach Google Apps Script webhook.',
      });
    }
    return res.json({
      ok: true,
      message:
        result.responseMessage ||
        'Test event delivered to Google Apps Script (check your Google Sheet, Drive Doc, and Gmail).',
    });
  });

  // Start background weekly digest task
  startWeeklyDigestScheduler();

  // Frontend serving (Vite dev middleware or production dist)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduBridge server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
