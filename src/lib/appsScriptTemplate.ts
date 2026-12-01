export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * EduBridge Free Automation Bridge — Google Apps Script (Sheets + Docs + Gmail)
 * Replaces Zapier Premium Webhooks at $0 cost.
 *
 * Setup:
 * 1. Open Google Sheets -> Extensions -> Apps Script -> paste this file.
 * 2. Update setupConfig() below (set ADMIN_EMAIL and EDUBRIDGE_SECRET matching ZAPIER_WEBHOOK_SECRET),
 *    select "setupConfig" in the toolbar and click Run once to authorize Sheets, Docs, Drive & Gmail.
 * 3. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 4. Copy the Web App URL (https://script.google.com/macros/s/.../exec) into AI Studio:
 *      Settings -> Secrets -> GOOGLE_APPS_SCRIPT_WEBHOOK_URL
 */

function setupConfig() {
  var props = PropertiesService.getScriptProperties();
  props.setProperties({
    // Optional: set to match your ZAPIER_WEBHOOK_SECRET in EduBridge Settings -> Secrets
    EDUBRIDGE_SECRET: 'PASTE_YOUR_ZAPIER_WEBHOOK_SECRET_HERE',
    // Set to your EduBridge shared app URL (used only if you also enable student alert sync)
    EDUBRIDGE_BASE_URL: 'https://ais-pre-7bmgeq7n2utc6zx54etiuc-433440157275.europe-west3.run.app',
    // Email address to receive admin notifications (defaults to your Google account email if blank)
    ADMIN_EMAIL: Session.getActiveUser().getEmail()
  });
  Logger.log('Configuration saved.');
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Empty request body' });
    }

    var payload = JSON.parse(e.postData.contents);
    var props = PropertiesService.getScriptProperties();
    var expectedSecret = (props.getProperty('EDUBRIDGE_SECRET') || '').trim();

    if (expectedSecret && expectedSecret !== 'PASTE_YOUR_ZAPIER_WEBHOOK_SECRET_HERE') {
      if (!payload.secret || payload.secret !== expectedSecret) {
        return jsonResponse({ ok: false, error: 'Unauthorized: secret mismatch' });
      }
    }

    var eventType = payload.event || 'unknown';
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var adminEmail =
      (props.getProperty('ADMIN_EMAIL') || '').trim() ||
      Session.getEffectiveUser().getEmail();

    if (eventType === 'partner_onboarding_requested') {
      var docUrl = createPartnerInquiryDoc_(payload);
      var sheet = getOrCreateSheet_(ss, 'Partner Inquiries', [
        'Timestamp',
        'Inquiry ID',
        'Organization',
        'Type',
        'Contact Name',
        'Contact Email',
        'Official Website',
        'Plan',
        'Billing Cycle',
        'Estimated Cycles',
        'Notes',
        'Google Doc Record',
        'Admin Dashboard Link'
      ]);
      sheet.appendRow([
        payload.timestamp || new Date().toISOString(),
        payload.record_id || '',
        payload.organization_name || '',
        payload.organization_type || '',
        payload.contact_name || '',
        payload.contact_email || '',
        payload.official_website || '',
        payload.plan_name || payload.plan_id || '',
        payload.billing_cycle || '',
        payload.estimated_scholarships || '',
        payload.message || '',
        docUrl,
        payload.admin_dashboard_url || ''
      ]);

      if (adminEmail) {
        MailApp.sendEmail({
          to: adminEmail,
          subject: '[EduBridge] New Partner Onboarding Request: ' + (payload.organization_name || ''),
          body:
            'A new partner requested onboarding on EduBridge.\\n\\n' +
            'Organization: ' + (payload.organization_name || '') + ' (' + (payload.organization_type || '') + ')\\n' +
            'Contact: ' + (payload.contact_name || '') + ' <' + (payload.contact_email || '') + '>\\n' +
            'Website: ' + (payload.official_website || '') + '\\n' +
            'Plan: ' + (payload.plan_name || payload.plan_id || '') + ' (' + (payload.billing_cycle || '') + ')\\n' +
            'Google Doc Record: ' + docUrl + '\\n' +
            'Admin Dashboard: ' + (payload.admin_dashboard_url || '')
        });
      }

      return jsonResponse({ ok: true, message: 'Partner inquiry logged to Sheets, Docs & Gmail', docUrl: docUrl });
    }

    if (eventType === 'partner_scholarship_submitted') {
      var schDocUrl = createScholarshipDoc_(payload);
      var schSheet = getOrCreateSheet_(ss, 'Scholarship Submissions', [
        'Timestamp',
        'Scholarship ID',
        'Is Update',
        'Title',
        'Provider',
        'Provider Email',
        'Education Level',
        'Field of Study',
        'Funding Type',
        'Deadline',
        'Official Application URL',
        'Review Status',
        'Google Doc Record',
        'Admin Dashboard Link'
      ]);
      schSheet.appendRow([
        payload.submitted_at || payload.timestamp || new Date().toISOString(),
        payload.record_id || '',
        payload.is_update ? 'Yes' : 'No',
        payload.title || '',
        payload.provider_name || '',
        payload.provider_contact_email || '',
        payload.education_level || '',
        payload.field_of_study || '',
        payload.funding_type || '',
        payload.is_rolling ? 'Rolling' : (payload.application_deadline || 'N/A'),
        payload.official_application_url || '',
        payload.review_status || 'pending_review',
        schDocUrl,
        payload.admin_dashboard_url || ''
      ]);

      if (adminEmail) {
        MailApp.sendEmail({
          to: adminEmail,
          subject: '[EduBridge] Provider Scholarship Submitted: ' + (payload.title || ''),
          body:
            'A partner submitted a scholarship for verification on EduBridge.\\n\\n' +
            'Title: ' + (payload.title || '') + '\\n' +
            'Provider: ' + (payload.provider_name || '') + ' (' + (payload.provider_contact_email || '') + ')\\n' +
            'Level: ' + (payload.education_level || '') + ' | Funding: ' + (payload.funding_type || '') + '\\n' +
            'Apply URL: ' + (payload.official_application_url || '') + '\\n' +
            'Google Doc Record: ' + schDocUrl + '\\n' +
            'Review & Approve in Admin Dashboard: ' + (payload.admin_dashboard_url || '')
        });
      }

      return jsonResponse({ ok: true, message: 'Scholarship submission logged to Sheets, Docs & Gmail', docUrl: schDocUrl });
    }

    if (eventType === 'admin_test_ping') {
      var testDocUrl = createTestDoc_(payload);
      var testSheet = getOrCreateSheet_(ss, 'Automation Test Log', [
        'Timestamp',
        'Record ID',
        'Event',
        'Title',
        'Google Doc Record'
      ]);
      testSheet.appendRow([
        payload.timestamp || new Date().toISOString(),
        payload.record_id || '',
        eventType,
        payload.title || 'Test Ping',
        testDocUrl
      ]);

      if (adminEmail) {
        MailApp.sendEmail({
          to: adminEmail,
          subject: '[EduBridge] Google Apps Script Automation Test Successful',
          body:
            'Your EduBridge Google Apps Script bridge is working!\\n\\n' +
            'Google Sheet row appended + Google Doc created: ' + testDocUrl
        });
      }

      return jsonResponse({ ok: true, message: 'Test logged to Sheet, Google Doc created, and Gmail sent!', docUrl: testDocUrl });
    }

    return jsonResponse({ ok: true, message: 'Event acknowledged: ' + eventType });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

/**
 * OPTIONAL FREE ZAPIER REPLACEMENT FOR STUDENT ALERTS:
 * Add a Time-driven trigger (Triggers -> Add Trigger -> syncEduBridgeStudentAlerts -> Every 15 minutes)
 * to send New Scholarship Alerts & 5-day/1-day/Deadline-day reminders via Gmail for $0.
 */
function syncEduBridgeStudentAlerts() {
  var props = PropertiesService.getScriptProperties();
  var baseUrl = (props.getProperty('EDUBRIDGE_BASE_URL') || '').replace(/\\/+$/, '');
  var secret = (props.getProperty('EDUBRIDGE_SECRET') || '').trim();
  if (!baseUrl || !secret || secret === 'PASTE_YOUR_ZAPIER_WEBHOOK_SECRET_HERE') {
    throw new Error('Set EDUBRIDGE_BASE_URL and EDUBRIDGE_SECRET in setupConfig() first.');
  }

  var headers = { 'X-Zapier-Secret': secret };

  // 1) Newly Published Scholarships
  var pubRes = UrlFetchApp.fetch(baseUrl + '/api/zapier/published-scholarships', {
    method: 'get',
    headers: headers,
    muteHttpExceptions: true
  });
  if (pubRes.getResponseCode() === 200) {
    var pubData = JSON.parse(pubRes.getContentText());
    (pubData.tasks || []).forEach(function (task) {
      sendAndLogStudentAlert_(baseUrl, secret, task,
        'New Verified Scholarship on EduBridge: ' + task.scholarship_title,
        'Hello ' + task.student_name + ',\\n\\n' +
        'A new verified scholarship matching your alerts is now open:\\n\\n' +
        task.scholarship_title + ' (' + task.provider_name + ')\\n' +
        'Deadline: ' + (task.application_deadline || 'Rolling') + '\\n' +
        'Official Apply Link: ' + (task.official_application_url || baseUrl) + '\\n\\n— EduBridge'
      );
    });
  }

  // 2) Deadline Reminders (5 days, 1 day, deadline day)
  var remRes = UrlFetchApp.fetch(baseUrl + '/api/zapier/deadline-reminders', {
    method: 'get',
    headers: headers,
    muteHttpExceptions: true
  });
  if (remRes.getResponseCode() === 200) {
    var remData = JSON.parse(remRes.getContentText());
    (remData.reminders || []).forEach(function (rem) {
      var label =
        rem.reminder_stage === 'deadline_day' ? 'TODAY is the deadline' :
        rem.reminder_stage === '1_day' ? '1 day left' : '5 days left';
      sendAndLogStudentAlert_(baseUrl, secret, rem,
        'Deadline Reminder (' + label + '): ' + rem.scholarship_title,
        'Hello ' + rem.student_name + ',\\n\\n' +
        'Reminder (' + label + ') for your saved scholarship:\\n\\n' +
        rem.scholarship_title + ' (' + rem.provider_name + ')\\n' +
        'Deadline: ' + rem.application_deadline + '\\n' +
        'Official Apply Link: ' + (rem.official_application_url || baseUrl) + '\\n\\n— EduBridge'
      );
    });
  }
}

function sendAndLogStudentAlert_(baseUrl, secret, item, subject, body) {
  var status = 'sent';
  var errMsg = null;
  try {
    MailApp.sendEmail({
      to: item.student_email,
      subject: subject,
      body: body
    });
  } catch (err) {
    status = 'failed';
    errMsg = err && err.message ? err.message : String(err);
  }

  UrlFetchApp.fetch(baseUrl + '/api/zapier/log-notification', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'X-Zapier-Secret': secret },
    payload: JSON.stringify({
      event_id: item.event_id || null,
      student_id: item.student_id,
      scholarship_id: item.scholarship_id,
      reminder_stage: item.reminder_stage,
      email_address: item.student_email,
      sent_status: status,
      error_details: errMsg
    }),
    muteHttpExceptions: true
  });
}

function getOrCreateSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sheet;
}

function getOrCreateFolder_(folderName) {
  var folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(folderName);
}

function moveDocToFolder_(docId, folderName) {
  var folder = getOrCreateFolder_(folderName);
  var file = DriveApp.getFileById(docId);
  file.moveTo(folder);
}

function createPartnerInquiryDoc_(p) {
  var doc = DocumentApp.create('Partner Request — ' + (p.organization_name || 'Organization'));
  var body = doc.getBody();
  body.appendParagraph('EduBridge Partner Onboarding Request').setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph('Organization: ' + (p.organization_name || ''));
  body.appendParagraph('Type: ' + (p.organization_type || ''));
  body.appendParagraph('Contact: ' + (p.contact_name || '') + ' (' + (p.contact_email || '') + ')');
  body.appendParagraph('Website: ' + (p.official_website || ''));
  body.appendParagraph('Requested Plan: ' + (p.plan_name || p.plan_id || '') + ' (' + (p.billing_cycle || '') + ')');
  body.appendParagraph('Estimated Cycles: ' + (p.estimated_scholarships || ''));
  body.appendParagraph('Notes: ' + (p.message || 'None'));
  body.appendParagraph('Admin Link: ' + (p.admin_dashboard_url || ''));
  doc.saveAndClose();
  moveDocToFolder_(doc.getId(), 'EduBridge Records');
  return doc.getUrl();
}

function createScholarshipDoc_(p) {
  var doc = DocumentApp.create('Scholarship Record — ' + (p.title || 'Submission'));
  var body = doc.getBody();
  body.appendParagraph('EduBridge Provider Scholarship Submission').setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph('Title: ' + (p.title || ''));
  body.appendParagraph('Provider: ' + (p.provider_name || '') + ' (' + (p.provider_contact_email || '') + ')');
  body.appendParagraph('Education Level: ' + (p.education_level || ''));
  body.appendParagraph('Field of Study: ' + (p.field_of_study || ''));
  body.appendParagraph('Funding Type: ' + (p.funding_type || ''));
  body.appendParagraph('Location: ' + (p.location || ''));
  body.appendParagraph('Deadline: ' + (p.is_rolling ? 'Rolling' : (p.application_deadline || 'N/A')));
  body.appendParagraph('Official Application URL: ' + (p.official_application_url || ''));
  body.appendParagraph('Description').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  body.appendParagraph(p.description || '');
  if (Array.isArray(p.eligibility) && p.eligibility.length) {
    body.appendParagraph('Eligibility').setHeading(DocumentApp.ParagraphHeading.HEADING2);
    p.eligibility.forEach(function (item) { body.appendListItem(String(item)); });
  }
  if (Array.isArray(p.benefits) && p.benefits.length) {
    body.appendParagraph('Benefits').setHeading(DocumentApp.ParagraphHeading.HEADING2);
    p.benefits.forEach(function (item) { body.appendListItem(String(item)); });
  }
  if (Array.isArray(p.required_documents) && p.required_documents.length) {
    body.appendParagraph('Required Documents').setHeading(DocumentApp.ParagraphHeading.HEADING2);
    p.required_documents.forEach(function (item) { body.appendListItem(String(item)); });
  }
  body.appendParagraph('Admin Dashboard: ' + (p.admin_dashboard_url || ''));
  doc.saveAndClose();
  moveDocToFolder_(doc.getId(), 'EduBridge Records');
  return doc.getUrl();
}

function createTestDoc_(p) {
  var doc = DocumentApp.create('EduBridge Automation Test — ' + (p.record_id || ''));
  var body = doc.getBody();
  body.appendParagraph('EduBridge Google Apps Script Test').setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph('Timestamp: ' + (p.timestamp || new Date().toISOString()));
  body.appendParagraph('Status: Connected successfully to Sheets, Docs & Gmail.');
  doc.saveAndClose();
  moveDocToFolder_(doc.getId(), 'EduBridge Records');
  return doc.getUrl();
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
`;
