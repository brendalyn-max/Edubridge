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
import { getDb, saveDb, type StoredPartner, type StoredUser } from './server/store.ts';
import {
  buildUserDigestPreview,
  getApproachingSavedScholarships,
  sendWeeklyDigestBatch,
  startWeeklyDigestScheduler,
} from './server/services/digest.ts';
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
  PartnerOnboardingStatus,
  PartnerOrgType,
  PartnerPlanId,
  Scholarship,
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

  // Public scholarships catalog
  app.get('/api/scholarships', attachOptionalUser, (req: AuthedRequest, res) => {
    const db = getDb();
    let list = [...db.scholarships];
    if (req.query.featured === 'true') {
      list = list
        .filter((s) => s.is_featured)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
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
        catalogSnapshot: db.scholarships,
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
      partnerListingCounts,
      digestLogs: db.digest_logs.slice(0, 25),
      eligibleRecipients,
      lastWeeklyDigestAt: db.meta.last_weekly_digest_at,
      resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
    });
  });

  // Admin: Onboard New Partner Organization & Pricing Plan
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

  app.post('/api/admin/partners', requireAdmin, (req: AuthedRequest, res) => {
    const organizationName = String(req.body?.organization_name ?? '').trim();
    const orgTypeRaw = String(req.body?.organization_type ?? 'University').trim();
    const officialWebsite = String(req.body?.official_website ?? '').trim();
    const contactName = String(req.body?.contact_name ?? '').trim();
    const contactEmail = String(req.body?.contact_email ?? '').trim().toLowerCase();
    const planIdRaw = String(req.body?.plan_id ?? 'community_free').trim();
    const billingCycle = req.body?.billing_cycle === 'annual' ? 'annual' : 'monthly';
    const billingStatusRaw = String(req.body?.billing_status ?? 'active').trim();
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

    const plan = getPartnerPlan(planIdRaw as PartnerPlanId);
    const rawInviteCode = `EB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const { hash, salt } = hashSecret(rawInviteCode);
    const now = new Date().toISOString();

    const db = getDb();
    const partner: StoredPartner = {
      id: `prt-${crypto.randomUUID().slice(0, 8)}`,
      organization_name: organizationName.slice(0, 160),
      organization_type: orgTypeRaw as PartnerOrgType,
      official_website: officialWebsite,
      contact_name: contactName.slice(0, 120),
      contact_email: contactEmail,
      plan_id: plan.id,
      billing_cycle: billingCycle,
      billing_status: billingStatusRaw as PartnerBillingStatus,
      onboarding_status: 'invited',
      max_active_listings: plan.maxActiveListings,
      featured_slots: plan.featuredSlots,
      invite_code_preview: `EB-••••${rawInviteCode.slice(-4)}`,
      invite_code_hash: hash,
      invite_code_salt: salt,
      notes: notes ? notes.slice(0, 400) : null,
      onboarded_by: req.authUser!.id,
      claimed_user_id: null,
      created_at: now,
      updated_at: now,
    };

    db.partners.unshift(partner);
    saveDb();

    return res.status(201).json({
      partner: sanitizePartner(partner),
      inviteCode: rawInviteCode,
    });
  });

  app.patch('/api/admin/partners/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const partner = db.partners.find((p) => p.id === req.params.id);
    if (!partner) return res.status(404).json({ error: 'Partner not found.' });

    if (req.body?.plan_id !== undefined) {
      const planId = String(req.body.plan_id) as PartnerPlanId;
      if (!VALID_PLAN_IDS.has(planId)) {
        return res.status(400).json({ error: 'Invalid pricing plan.' });
      }
      const plan = getPartnerPlan(planId);
      partner.plan_id = plan.id;
      partner.max_active_listings = plan.maxActiveListings;
      partner.featured_slots = plan.featuredSlots;
    }

    if (req.body?.billing_cycle !== undefined) {
      partner.billing_cycle = req.body.billing_cycle === 'annual' ? 'annual' : 'monthly';
    }

    if (req.body?.billing_status !== undefined) {
      const bs = String(req.body.billing_status) as PartnerBillingStatus;
      if (!VALID_BILLING_STATUSES.has(bs)) {
        return res.status(400).json({ error: 'Invalid billing status.' });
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
        error: 'No partner organization linked to your account yet. Enter an invite code to claim your workspace.',
      });
    }

    const orgScholarships = db.scholarships
      .filter((s) => s.partner_id === partner.id)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

    const activeCount = orgScholarships.filter((s) => s.status !== 'expired').length;
    const featuredCount = orgScholarships.filter((s) => s.is_featured).length;

    return res.json({
      partner: sanitizePartner(partner),
      scholarships: orgScholarships,
      usage: {
        activeCount,
        featuredCount,
        totalCount: orgScholarships.length,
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
    if (partner.onboarding_status === 'suspended' || partner.billing_status === 'suspended') {
      return res.status(403).json({
        error: 'Your partner account is suspended. Please contact EduBridge administration.',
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
    const statusRaw = String(req.body?.status ?? 'open');
    const status: ScholarshipStatus =
      statusRaw === 'upcoming' || statusRaw === 'expired' ? statusRaw : 'open';

    if (title.length < 3 || description.length < 10) {
      return res.status(400).json({
        error: 'Please enter a scholarship title and a clear description (at least 10 characters).',
      });
    }
    if (!isValidHttpsUrl(provider_website)) {
      return res.status(400).json({
        error: 'Provider website URL must start with https:// or http://',
      });
    }
    if (official_application_url && !isValidHttpsUrl(official_application_url)) {
      return res.status(400).json({
        error: 'Official application URL must start with https:// or http://',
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
        error: `Your current plan allows up to ${partner.max_active_listings} active listings. Upgrade your plan or mark an older cycle as expired.`,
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

    const now = new Date().toISOString();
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
      eligibility: toArray(req.body?.eligibility),
      benefits: toArray(req.body?.benefits),
      required_documents: toArray(req.body?.required_documents),
      last_verified_at: null,
      partner_id: partner.id,
      updated_at: now,
    };

    if (id && existingIdx !== -1) {
      db.scholarships[existingIdx] = { ...db.scholarships[existingIdx], ...payload };
      saveDb();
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
    return res.status(201).json({ scholarship: created });
  };

  app.post('/api/partner/scholarships', requirePartner, upsertPartnerScholarshipHandler);
  app.put('/api/partner/scholarships/:id', requirePartner, upsertPartnerScholarshipHandler);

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

    partner.plan_id = plan.id;
    partner.billing_cycle = billingCycle;
    partner.max_active_listings = plan.maxActiveListings;
    partner.featured_slots = plan.featuredSlots;
    partner.billing_status = plan.id === 'community_free' ? 'active' : 'pending_payment';
    partner.updated_at = new Date().toISOString();
    saveDb();

    return res.json({ partner: sanitizePartner(partner) });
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
    saveDb();
    return res.status(201).json({ scholarship: created });
  };

  app.post('/api/admin/scholarships', requireAdmin, upsertScholarshipHandler);
  app.put('/api/admin/scholarships/:id', requireAdmin, upsertScholarshipHandler);

  app.patch('/api/admin/scholarships/:id/status', requireAdmin, (req, res) => {
    const db = getDb();
    const item = db.scholarships.find((s) => s.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Scholarship not found.' });

    const verification_status = String(
      req.body?.verification_status ?? item.verification_status
    ) as VerificationStatus;
    const status = String(req.body?.status ?? item.status) as ScholarshipStatus;

    item.verification_status = verification_status;
    item.status = status;
    item.last_verified_at =
      verification_status === 'verified' ? new Date().toISOString() : null;
    item.updated_at = new Date().toISOString();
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
