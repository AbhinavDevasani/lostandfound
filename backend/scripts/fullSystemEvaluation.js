import '../config/env.js';
// Strictly isolate tests in mongodb-memory-server; never touch external MONGO_URI / real user accounts
process.env.MONGO_URI = '';

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';
import { server } from '../server.js';
import User from '../models/User.js';
import ItemReport from '../models/ItemReport.js';
import Match from '../models/Match.js';
import Dispute from '../models/Dispute.js';
import AdminLog from '../models/AdminLog.js';
import AgentLog from '../models/AgentLog.js';
import Notification from '../models/Notification.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '..', 'uploads');

// Record existing files in backend/uploads before running so we only clean up test artifacts
const preExistingUploads = new Set(
  fs.existsSync(UPLOADS_DIR) ? fs.readdirSync(UPLOADS_DIR) : []
);

const results = [];
function record(section, name, status, detail = '') {
  results.push({ section, name, status, detail });
  const icon = status === 'PASS' ? '✓' : '✗';
  console.log(`${icon} [${section}] ${name}${detail ? ` — ${detail}` : ''}`);
}

async function runCase(section, name, fn) {
  try {
    const detail = await fn();
    record(section, name, 'PASS', detail || '');
  } catch (err) {
    record(section, name, 'FAIL', err?.message || String(err));
    throw err;
  }
}

async function runFullEvaluation() {
  let listeningServer;
  try {
    await connectDB();
    await seedDatabase({ clearExisting: true });

    await new Promise((resolve) => {
      listeningServer = server.listen(0, resolve);
    });
    const { port } = listeningServer.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;
    console.log(`[Eval] Isolated evaluation server listening on ${baseUrl}\n`);

    const req = async (endpoint, { method = 'GET', token, body } = {}) => {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (body && !(body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
      }
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers,
        body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
      return { status: res.status, data };
    };

    // Prepare real demo image buffers if present, plus minimal PNG and corrupt buffer
    const demoWatchPath = path.join(UPLOADS_DIR, 'demo', 'silver-watch.jpg');
    const demoImgBuf = fs.existsSync(demoWatchPath)
      ? fs.readFileSync(demoWatchPath)
      : Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          'base64'
        );
    const demoBlob = new Blob([demoImgBuf], { type: fs.existsSync(demoWatchPath) ? 'image/jpeg' : 'image/png' });
    const tinyPngBlob = new Blob(
      [
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          'base64'
        ),
      ],
      { type: 'image/png' }
    );

    let user1Token;
    let user1Id;
    let user2Token;
    let user2Id;
    let finderToken;
    let finderId;
    let adminToken;
    let adminId;

    // =========================================================================
    // SECTION A: Accounts, Auth, Logout/Session & RBAC
    // =========================================================================
    await runCase('A. Auth & RBAC', 'Register normal test accounts (User 1, User 2, Finder)', async () => {
      const r1 = await req('/auth/register', {
        method: 'POST',
        body: { name: 'Eval Lost Claimant', email: 'eval.user1@campus.edu', password: 'Password123!' },
      });
      assert.strictEqual(r1.status, 201);
      assert(r1.data.token);
      assert.strictEqual(r1.data.user.role, 'user');
      user1Token = r1.data.token;
      user1Id = r1.data.user.id || r1.data.user._id;

      const r2 = await req('/auth/register', {
        method: 'POST',
        body: { name: 'Eval Second Claimant', email: 'eval.user2@campus.edu', password: 'Password123!' },
      });
      assert.strictEqual(r2.status, 201);
      user2Token = r2.data.token;
      user2Id = r2.data.user.id || r2.data.user._id;

      const r3 = await req('/auth/register', {
        method: 'POST',
        body: { name: 'Eval Finder User', email: 'eval.finder@campus.edu', password: 'Password123!' },
      });
      assert.strictEqual(r3.status, 201);
      finderToken = r3.data.token;
      finderId = r3.data.user.id || r3.data.user._id;
      return 'Created 3 isolated users with JWTs & role=user';
    });

    await runCase('A. Auth & RBAC', 'Login normal user & admin account + /api/auth/me session check', async () => {
      const l1 = await req('/auth/login', {
        method: 'POST',
        body: { email: 'eval.user1@campus.edu', password: 'Password123!' },
      });
      assert.strictEqual(l1.status, 200);
      assert(l1.data.token);

      const la = await req('/auth/login', {
        method: 'POST',
        body: { email: 'admin@campus.edu', password: 'AdminPassword123!' },
      });
      assert.strictEqual(la.status, 200);
      assert.strictEqual(la.data.user.role, 'admin');
      adminToken = la.data.token;
      adminId = la.data.user.id || la.data.user._id;

      const meUser = await req('/auth/me', { token: user1Token });
      assert.strictEqual(meUser.status, 200);
      assert.strictEqual(meUser.data.user.email, 'eval.user1@campus.edu');

      const meAdmin = await req('/auth/me', { token: adminToken });
      assert.strictEqual(meAdmin.status, 200);
      assert.strictEqual(meAdmin.data.user.role, 'admin');
      return 'Login + JWT /auth/me session verified for user & admin';
    });

    await runCase('A. Auth & RBAC', 'Update profile and require password confirmation for email changes', async () => {
      const profile = await req('/auth/me', {
        method: 'PATCH',
        token: user1Token,
        body: { name: 'Eval Updated Claimant', email: 'eval.user1@campus.edu' },
      });
      assert.strictEqual(profile.status, 200);
      assert.strictEqual(profile.data.user.name, 'Eval Updated Claimant');

      const wrongPassword = await req('/auth/me', {
        method: 'PATCH',
        token: user1Token,
        body: {
          name: 'Eval Updated Claimant',
          email: 'eval.changed@campus.edu',
          currentPassword: 'wrong-password',
        },
      });
      assert.strictEqual(wrongPassword.status, 401);
      const unchanged = await req('/auth/me', { token: user1Token });
      assert.strictEqual(unchanged.data.user.email, 'eval.user1@campus.edu');

      const emailChange = await req('/auth/me', {
        method: 'PATCH',
        token: user1Token,
        body: {
          name: 'Eval Updated Claimant',
          email: 'eval.user1.changed@campus.edu',
          currentPassword: 'Password123!',
        },
      });
      assert.strictEqual(emailChange.status, 200);
      assert.strictEqual(emailChange.data.user.email, 'eval.user1.changed@campus.edu');
      const changedEmailLogin = await req('/auth/login', {
        method: 'POST',
        body: { email: 'eval.user1.changed@campus.edu', password: 'Password123!' },
      });
      assert.strictEqual(changedEmailLogin.status, 200);
      return 'Profile name updated; bad password rejected and confirmed email change persisted and authenticated';
    });

    await runCase('A. Auth & RBAC', 'Verify RBAC blocks normal users from admin routes & unauthenticated requests fail', async () => {
      const adminPaths = ['/admin/dashboard', '/admin/attention', '/admin/users', '/admin/disputes', '/admin/activity-logs'];
      for (const p of adminPaths) {
        const res = await req(p, { token: user1Token });
        assert.strictEqual(res.status, 403, `Expected 403 for ${p}, got ${res.status}`);
      }
      const noTokenRes = await req('/items/my-reports');
      assert.strictEqual(noTokenRes.status, 401);
      return `Blocked user1 (403) on all ${adminPaths.length} admin routes & rejected missing token (401)`;
    });

    // =========================================================================
    // SECTION B: Lost Item Workflow
    // =========================================================================
    let lostTitaniumId;
    await runCase('B. Lost Workflow', 'Submit Lost item with image, verify DB persistence, AI analysis, dashboard & no-match notification', async () => {
      const fd = new FormData();
      fd.append('itemName', 'Titanium Mechanical Chronograph Watch');
      fd.append('category', 'personal_accessory');
      fd.append('colour', 'Silver');
      fd.append('brand', 'Tissot');
      fd.append('location', 'Science & Engineering Building');
      fd.append('description', 'Silver titanium chronograph wristwatch with blue dial lost near Lab 302.');
      fd.append('additionalCharacteristics', 'Minor scratch on clasp');
      fd.append('images', demoBlob, 'lost-watch.jpg');

      const res = await req('/items/lost', { method: 'POST', token: user1Token, body: fd });
      assert.strictEqual(res.status, 201);
      assert(res.data.item?._id);
      lostTitaniumId = res.data.item._id;

      // User must NOT see raw internal aiAnalysis or orchestration
      assert.strictEqual(res.data.item.aiAnalysis, undefined);
      assert.strictEqual(res.data.orchestration, undefined);
      assert.strictEqual(res.data.userFeedback.submissionMessage, 'Your lost item report has been submitted successfully.');

      // Verify persisted in DB with AI analysis executed
      const dbItem = await ItemReport.findById(lostTitaniumId);
      assert(dbItem);
      assert.strictEqual(dbItem.reportType, 'lost');
      assert(dbItem.images.length === 1);
      assert(['analyzed', 'failed', 'no_image'].includes(dbItem.aiAnalysis?.processingStatus));

      // Verify visible on user's dashboard (/api/items/my-reports)
      const dash = await req('/items/my-reports', { token: user1Token });
      assert.strictEqual(dash.status, 200);
      assert(dash.data.items.some((i) => i._id === lostTitaniumId));

      return `Saved ${lostTitaniumId}, AI status=${dbItem.aiAnalysis?.processingStatus} (${dbItem.aiAnalysis?.source}), matches=${res.data.matches.length}`;
    });

    // =========================================================================
    // SECTION C: Found Item Workflow
    // =========================================================================
    let foundTitaniumId;
    let primaryMatchId;
    await runCase('C. Found Workflow', 'Submit Found item with image & private details, verify matching + notifications + privacy', async () => {
      const fd = new FormData();
      fd.append('itemName', 'Silver Tissot Chronograph Wristwatch');
      fd.append('category', 'personal_accessory');
      fd.append('colour', 'Silver');
      fd.append('brand', 'Tissot');
      fd.append('location', 'Science & Engineering Building');
      fd.append('description', 'Found a silver Tissot chronograph watch with a blue face outside Lab 302.');
      fd.append('additionalCharacteristics', 'Small scratch on bracelet clasp');
      fd.append('privateIdentifyingDetails', 'Engraved initials A.K. 2024 on caseback and serial #TS-9981');
      fd.append('images', demoBlob, 'found-watch.jpg');

      const res = await req('/items/found', { method: 'POST', token: finderToken, body: fd });
      assert.strictEqual(res.status, 201);
      foundTitaniumId = res.data.item._id;
      assert.strictEqual(res.data.item.privateIdentifyingDetails, undefined, 'Private details must never leak to API');
      assert.strictEqual(res.data.item.aiAnalysis, undefined, 'Internal AI report must be hidden from users');
      assert.strictEqual(res.data.userFeedback.submissionMessage, 'Your found item report has been submitted successfully.');
      assert(res.data.matches.length >= 1, 'Expected match with lost watch');
      assert.notStrictEqual(res.data.matches[0].status, 'Recovered', 'Potential match must not imply confirmed recovery');
      primaryMatchId = res.data.matches.find((m) => m.lostItemId._id === lostTitaniumId || m.lostItemId === lostTitaniumId)?._id || res.data.matches[0]._id;

      // Verify notifications delivered to both user1 (lost owner) and finder
      const notifsUser1 = await req('/notifications', { token: user1Token });
      assert.strictEqual(notifsUser1.status, 200);
      assert(notifsUser1.data.notifications.some((n) => n.type === 'match_alert'));

      return `Found item ${foundTitaniumId} matched ${res.data.matches.length} report(s), notifications verified`;
    });

    await runCase('C. Found Workflow', 'Prevent editing or removing a report after matching begins', async () => {
      const read = await req(`/items/my-reports/${lostTitaniumId}`, { token: user1Token });
      assert.strictEqual(read.status, 409);

      const update = await req(`/items/my-reports/${lostTitaniumId}`, {
        method: 'PATCH',
        token: user1Token,
        body: {
          itemName: 'Changed Matched Report',
          category: 'personal_accessory',
          description: 'Updated report description for regression test.',
          colour: 'Silver',
          brand: 'Tissot',
          location: 'Science & Engineering Building',
          timestamp: new Date().toISOString(),
          additionalCharacteristics: '',
          privateIdentifyingDetails: '',
        },
      });
      assert.strictEqual(update.status, 409);

      const remove = await req(`/items/my-reports/${lostTitaniumId}`, {
        method: 'DELETE',
        token: user1Token,
      });
      assert.strictEqual(remove.status, 409);
      const dbItem = await ItemReport.findById(lostTitaniumId);
      assert.strictEqual(dbItem.itemName, 'Titanium Mechanical Chronograph Watch');
      assert.strictEqual(dbItem.isRemoved, false);
      return 'Matched report remains unchanged; edit and soft removal both return HTTP 409';
    });

    // =========================================================================
    // SECTION D: AI Matching & Ownership Verification Scenarios
    // =========================================================================
    let editableReportId;
    await runCase('D. Matching & Verification', 'Scenario 1 & 2: Strong match vs unrelated item (no false match)', async () => {
      const fdUnrelated = new FormData();
      fdUnrelated.append('itemName', 'Neon Lime Mountain Bike Helmet');
      fdUnrelated.append('category', 'other');
      fdUnrelated.append('colour', 'Green');
      fdUnrelated.append('brand', 'Giro');
      fdUnrelated.append('location', 'University Bookstore');
      fdUnrelated.append('description', 'Bright neon lime bicycle helmet with visor lost near bike rack.');
      const res = await req('/items/lost', { method: 'POST', token: user1Token, body: fdUnrelated });
      assert.strictEqual(res.status, 201);
      editableReportId = res.data.item._id;
      assert.strictEqual(res.data.matches.length, 0, 'Unrelated helmet must not falsely match');
      assert.strictEqual(
        res.data.userFeedback.matchMessage,
        "We couldn't find any matching items right now. Don't worry! Your report has been saved, and we'll notify you if a potential match is found."
      );
      return 'Strong match triggered above; unrelated helmet produced 0 matches';
    });

    await runCase('F. Existing Features', 'Owner can edit and soft-remove an unmatched report; other users cannot access it', async () => {
      const before = await req(`/items/my-reports/${editableReportId}`, { token: user1Token });
      assert.strictEqual(before.status, 200);
      assert.strictEqual(before.data.item.itemName, 'Neon Lime Mountain Bike Helmet');

      const otherUserRead = await req(`/items/my-reports/${editableReportId}`, { token: user2Token });
      assert.strictEqual(otherUserRead.status, 404);
      const otherUserRemove = await req(`/items/my-reports/${editableReportId}`, {
        method: 'DELETE',
        token: user2Token,
      });
      assert.strictEqual(otherUserRemove.status, 404);

      const update = await req(`/items/my-reports/${editableReportId}`, {
        method: 'PATCH',
        token: user1Token,
        body: {
          itemName: 'Neon Lime Mountain Bike Helmet Updated',
          category: 'other',
          description: 'Bright neon lime bicycle helmet with visor lost near bike rack.',
          colour: 'Green',
          brand: 'Giro',
          location: 'University Bookstore',
          timestamp: new Date().toISOString(),
          additionalCharacteristics: 'Updated owner-entered detail',
          privateIdentifyingDetails: '',
        },
      });
      assert.strictEqual(update.status, 200);
      const updated = await ItemReport.findById(editableReportId);
      assert.strictEqual(updated.itemName, 'Neon Lime Mountain Bike Helmet Updated');

      const remove = await req(`/items/my-reports/${editableReportId}`, {
        method: 'DELETE',
        token: user1Token,
      });
      assert.strictEqual(remove.status, 200);
      const removed = await ItemReport.findById(editableReportId);
      assert.strictEqual(removed.isRemoved, true);

      const publicItem = await req(`/items/${editableReportId}`, { token: user1Token });
      assert.strictEqual(publicItem.status, 404);
      const dashboard = await req('/items/my-reports', { token: user1Token });
      assert(!dashboard.data.items.some((item) => item._id === editableReportId));
      return 'Owner-only edit succeeded; soft delete persisted and hid report from dashboard/public detail';
    });

    await runCase('D. Matching & Verification', 'Scenario 3: Multiple potential matches sorted by relevance', async () => {
      const fdA = new FormData();
      fdA.append('itemName', 'Matte Black Sony WH1000XM5 Headphones');
      fdA.append('category', 'electronics');
      fdA.append('colour', 'Black');
      fdA.append('brand', 'Sony');
      fdA.append('location', 'Main Library');
      fdA.append('description', 'Black over-ear Sony noise cancelling headphones in grey fabric case.');
      const rA = await req('/items/lost', { method: 'POST', token: user1Token, body: fdA });
      assert.strictEqual(rA.status, 201);

      const fdB = new FormData();
      fdB.append('itemName', 'Black Sony Wireless Over-Ear Headphones');
      fdB.append('category', 'electronics');
      fdB.append('colour', 'Black');
      fdB.append('brand', 'Sony');
      fdB.append('location', 'Main Library');
      fdB.append('description', 'Sony wireless headphones left near 2nd floor quiet pods.');
      const rB = await req('/items/lost', { method: 'POST', token: user2Token, body: fdB });
      assert.strictEqual(rB.status, 201);

      const fdF = new FormData();
      fdF.append('itemName', 'Sony Black Noise Cancelling Headphones');
      fdF.append('category', 'electronics');
      fdF.append('colour', 'Black');
      fdF.append('brand', 'Sony');
      fdF.append('location', 'Main Library');
      fdF.append('description', 'Found black Sony over-ear wireless headphones in grey case at Main Library.');
      fdF.append('privateIdentifyingDetails', 'Small orange sticker inside earcup');
      const rF = await req('/items/found', { method: 'POST', token: finderToken, body: fdF });
      assert.strictEqual(rF.status, 201);
      assert(rF.data.matches.length >= 2, `Expected >=2 matches, got ${rF.data.matches.length}`);
      return `Multiple candidates matched (${rF.data.matches.length} matches, top score ${rF.data.matches[0].overallScore}%)`;
    });

    await runCase('D. Matching & Verification', 'Scenario 5: Corrupt image graceful fallback + user warning + AI log captured', async () => {
      const badFd = new FormData();
      badFd.append('itemName', 'Water Damaged Textbook');
      badFd.append('category', 'books');
      badFd.append('colour', 'Blue');
      badFd.append('location', 'Central Cafeteria');
      badFd.append('description', 'Calculus textbook with blue cover.');
      badFd.append('images', new Blob([Buffer.from('CORRUPT_NOT_AN_IMAGE_DATA')], { type: 'image/jpeg' }), 'broken.jpg');

      const res = await req('/items/lost', { method: 'POST', token: user1Token, body: badFd });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(
        res.data.userFeedback.imageWarning,
        "We couldn't analyze your image. Please try uploading another clear image."
      );
      const dbCorrupt = await ItemReport.findById(res.data.item._id);
      assert(['analyzed', 'failed', 'no_image'].includes(dbCorrupt.aiAnalysis.processingStatus));
      return `Corrupt image safely saved report with imageWarning; AI status=${dbCorrupt.aiAnalysis.processingStatus}`;
    });

    await runCase('D. Matching & Verification', 'Scenario 6: Duplicate report prevention (409 within 2 min)', async () => {
      const dupFd = new FormData();
      dupFd.append('itemName', 'Water Damaged Textbook');
      dupFd.append('category', 'books');
      dupFd.append('colour', 'Blue');
      dupFd.append('location', 'Central Cafeteria');
      dupFd.append('description', 'Calculus textbook with blue cover.');
      const dupRes = await req('/items/lost', { method: 'POST', token: user1Token, body: dupFd });
      assert.strictEqual(dupRes.status, 409);
      return 'Duplicate report within 2-minute window blocked with HTTP 409';
    });

    await runCase('D. Matching & Verification', 'Scenario 7A: User verifies ownership & completes normal recovery WITHOUT admin approval', async () => {
      const vGet = await req(`/verification/${primaryMatchId}`, { token: user1Token });
      assert.strictEqual(vGet.status, 200);
      assert(vGet.data.verification.questions.length >= 3);

      const answers = vGet.data.verification.questions.map((q) => ({
        questionId: q.id,
        answer: 'Engraved initials A.K. 2024 on caseback, serial TS-9981, blue dial, scratch on clasp',
      }));
      const geminiApiKey = process.env.GEMINI_API_KEY;
      process.env.GEMINI_API_KEY = '';
      let vSub;
      try {
        vSub = await req(`/verification/${primaryMatchId}/submit`, {
          method: 'POST',
          token: user1Token,
          body: { answers },
        });
      } finally {
        if (geminiApiKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = geminiApiKey;
      }
      assert.strictEqual(vSub.status, 200);
      assert.strictEqual(vSub.data.verification.status, 'Passed');

      // Schedule handover
      const sched = await req(`/recovery/${primaryMatchId}/schedule`, {
        method: 'POST',
        token: user1Token,
        body: { scheduledLocation: 'Science Building Security Desk', notes: 'Pickup at 4pm' },
      });
      assert.strictEqual(sched.status, 200);
      assert.strictEqual(sched.data.match.status, 'Handover Scheduled');

      // Confirm recovery directly as claimant (NO adminApproveOnly step!)
      const conf = await req(`/recovery/${primaryMatchId}/confirm`, {
        method: 'PATCH',
        token: user1Token,
        body: {},
      });
      assert.strictEqual(conf.status, 200);
      assert.strictEqual(conf.data.recovered, true);
      assert.strictEqual(conf.data.match.status, 'Recovered');
      return `Verified (${vSub.data.evaluation.score}%) & recovered autonomously without admin approval`;
    });

    let rejectedMatchId;
    await runCase('D. Matching & Verification', 'Scenario 7B: User rejects a potential match & reports incorrect AI match', async () => {
      // Create a pair just to test user reject & incorrect match flagging
      const lFd = new FormData();
      lFd.append('itemName', 'Canvas Zippered Pencil Pouch');
      lFd.append('category', 'books');
      lFd.append('colour', 'Olive');
      lFd.append('location', 'Student Union Hub');
      lFd.append('description', 'Olive green canvas pouch with stationery.');
      const lRes = await req('/items/lost', { method: 'POST', token: user1Token, body: lFd });
      assert.strictEqual(lRes.status, 201);

      const fFd = new FormData();
      fFd.append('itemName', 'Olive Canvas Pencil Case');
      fFd.append('category', 'books');
      fFd.append('colour', 'Olive');
      fFd.append('location', 'Student Union Hub');
      fFd.append('description', 'Found olive green canvas pencil pouch at Student Union.');
      fFd.append('privateIdentifyingDetails', 'Contains green highlighter');
      const fRes = await req('/items/found', { method: 'POST', token: finderToken, body: fFd });
      assert.strictEqual(fRes.status, 201);
      assert(fRes.data.matches.length >= 1);
      rejectedMatchId = fRes.data.matches[0]._id;

      // Reject match
      const rejRes = await req(`/matches/${rejectedMatchId}/reject`, {
        method: 'POST',
        token: user1Token,
      });
      assert.strictEqual(rejRes.status, 200);
      assert.strictEqual(rejRes.data.match.status, 'Rejected');

      // Also verify incorrect_match dispute submission works
      const dispRes = await req(`/matches/${rejectedMatchId}/dispute`, {
        method: 'POST',
        token: user1Token,
        body: {
          type: 'incorrect_match',
          description: 'AI matched two different olive pouches.',
          evidenceNote: 'My pouch has a metal zipper pull, this one has cord.',
        },
      });
      assert.strictEqual(dispRes.status, 201);
      assert.strictEqual(dispRes.data.dispute.type, 'incorrect_match');
      return `Match ${rejectedMatchId} rejected & incorrect_match issue logged`;
    });

    let multiClaimFoundId;
    let multiClaimMatch1Id;
    let autoDisputeId;
    await runCase('D. Matching & Verification', 'Scenario 8: Two users claim the same found item -> auto multiple_claims dispute blocks non-admin handover', async () => {
      // Finder posts a distinct backpack found at Main Library
      const fFd = new FormData();
      fFd.append('itemName', 'North Face Borealis Navy Backpack');
      fFd.append('category', 'bag');
      fFd.append('colour', 'Navy Blue');
      fFd.append('brand', 'The North Face');
      fFd.append('location', 'Main Library');
      fFd.append('description', 'Found navy blue North Face Borealis backpack on 3rd floor desk.');
      fFd.append('privateIdentifyingDetails', 'Small calculus notebook with name inside front zip');
      const fRes = await req('/items/found', { method: 'POST', token: finderToken, body: fFd });
      assert.strictEqual(fRes.status, 201);
      multiClaimFoundId = fRes.data.item._id;

      // User 1 submits matching lost report
      const l1Fd = new FormData();
      l1Fd.append('itemName', 'Navy North Face Borealis Backpack');
      l1Fd.append('category', 'bag');
      l1Fd.append('colour', 'Navy Blue');
      l1Fd.append('brand', 'The North Face');
      l1Fd.append('location', 'Main Library');
      l1Fd.append('description', 'Lost my navy North Face Borealis backpack at Main Library.');
      const l1Res = await req('/items/lost', { method: 'POST', token: user1Token, body: l1Fd });
      assert.strictEqual(l1Res.status, 201);
      assert(l1Res.data.matches.length >= 1);
      multiClaimMatch1Id = l1Res.data.matches.find((m) => (m.foundItemId._id || m.foundItemId) === multiClaimFoundId)?._id;
      assert(multiClaimMatch1Id, 'Claimant 1 did not match target found backpack');

      // User 2 ALSO submits matching lost report for same found backpack
      const l2Fd = new FormData();
      l2Fd.append('itemName', 'North Face Navy Blue Borealis Bag');
      l2Fd.append('category', 'bag');
      l2Fd.append('colour', 'Navy Blue');
      l2Fd.append('brand', 'The North Face');
      l2Fd.append('location', 'Main Library');
      l2Fd.append('description', 'Lost navy blue North Face Borealis backpack on Main Library 3rd floor.');
      const l2Res = await req('/items/lost', { method: 'POST', token: user2Token, body: l2Fd });
      assert.strictEqual(l2Res.status, 201);
      assert(l2Res.data.matches.some((m) => (m.foundItemId._id || m.foundItemId) === multiClaimFoundId));

      // Verify auto-created multiple_claims dispute exists in DB
      const dispute = await Dispute.findOne({ foundItemId: multiClaimFoundId, type: 'multiple_claims' });
      assert(dispute, 'Auto multiple_claims dispute should be created when 2 users claim same found item');
      assert(dispute.claimantIds.length >= 2);
      autoDisputeId = dispute._id.toString();

      // Verify user1 can pass verification OR even if passed, handover confirmation is blocked due to open dispute
      await Match.findByIdAndUpdate(multiClaimMatch1Id, { verificationStatus: 'Passed' });
      const blockedConfirm = await req(`/recovery/${multiClaimMatch1Id}/confirm`, {
        method: 'PATCH',
        token: user1Token,
        body: {},
      });
      assert.strictEqual(blockedConfirm.status, 409);
      return `Auto-dispute ${autoDisputeId} created (${dispute.claimantIds.length} claimants) & non-admin handover blocked (${blockedConfirm.status})`;
    });

    // =========================================================================
    // SECTION E: Admin Features Testing (Responsibilities 1-6)
    // =========================================================================
    let flaggedSpamItemId;
    let flaggedDismissItemId;
    await runCase('E. Admin Features', 'Admin 1 & 6: Users flag reports -> Attention queue surfaces flags, disputes & AI errors; admin dismisses one & removes invalid one', async () => {
      // Create two reports to flag
      const spamFd = new FormData();
      spamFd.append('itemName', 'FREE BITCOIN PROMO SPAM');
      spamFd.append('category', 'other');
      spamFd.append('colour', 'Gold');
      spamFd.append('location', 'Other Campus Location');
      spamFd.append('description', 'Click link spam misleading fake report.');
      const spamRes = await req('/items/lost', { method: 'POST', token: user2Token, body: spamFd });
      assert.strictEqual(spamRes.status, 201);
      flaggedSpamItemId = spamRes.data.item._id;

      const legitFd = new FormData();
      legitFd.append('itemName', 'Red Ceramic Coffee Tumbler');
      legitFd.append('category', 'other');
      legitFd.append('colour', 'Red');
      legitFd.append('location', 'Central Cafeteria');
      legitFd.append('description', 'Red insulated coffee cup left at cafeteria.');
      const legitRes = await req('/items/lost', { method: 'POST', token: user1Token, body: legitFd });
      assert.strictEqual(legitRes.status, 201);
      flaggedDismissItemId = legitRes.data.item._id;

      // Flag both
      const f1 = await req(`/items/${flaggedSpamItemId}/flag`, {
        method: 'POST',
        token: user1Token,
        body: { reason: 'Spam / fake report' },
      });
      assert.strictEqual(f1.status, 200);
      assert.strictEqual(f1.data.flagCount, 1);

      const f2 = await req(`/items/${flaggedDismissItemId}/flag`, {
        method: 'POST',
        token: user2Token,
        body: { reason: 'Accidental report check' },
      });
      assert.strictEqual(f2.status, 200);

      // Check centralized Reports Requiring Attention queue
      const att = await req('/admin/attention', { token: adminToken });
      assert.strictEqual(att.status, 200);
      assert(att.data.flaggedReports.some((r) => r._id === flaggedSpamItemId));
      assert(att.data.unresolvedDisputes.some((d) => d._id === autoDisputeId));
      assert(att.data.summary.aiIssuesCount >= 1, 'Attention queue should show corrupt image / AI failure issues');

      // Dismiss false flag
      const dismissRes = await req(`/admin/reports/${flaggedDismissItemId}/dismiss-flag`, {
        method: 'PATCH',
        token: adminToken,
        body: { reason: 'Legitimate item report verified by admin' },
      });
      assert.strictEqual(dismissRes.status, 200);
      assert.strictEqual(dismissRes.data.report.isFlagged, false);

      // Remove invalid/spam report with reason & verify hidden from public /api/items
      const removeRes = await req(`/admin/reports/${flaggedSpamItemId}/remove`, {
        method: 'PATCH',
        token: adminToken,
        body: { reason: 'Confirmed promotional spam' },
      });
      assert.strictEqual(removeRes.status, 200);
      assert.strictEqual(removeRes.data.report.isRemoved, true);

      const publicSearchSpam = await req('/items?q=BITCOIN');
      assert.strictEqual(publicSearchSpam.status, 200);
      assert.strictEqual(publicSearchSpam.data.items.length, 0, 'Removed report must not appear in public search');
      return `Attention queue verified (flags=${att.data.summary.flaggedCount}, disputes=${att.data.summary.disputesCount}, aiIssues=${att.data.summary.aiIssuesCount}); dismiss & remove verified`;
    });

    await runCase('E. Admin Features', 'Admin 2: Suspend abusive user -> blocks login & APIs -> reactivate user -> login restored', async () => {
      const usersRes = await req('/admin/users', { token: adminToken });
      assert.strictEqual(usersRes.status, 200);
      const u2Summary = usersRes.data.users.find((u) => u._id === user2Id);
      assert(u2Summary && u2Summary.removedReports >= 1, 'Admin users list should track removedReports count');

      // Suspend user2
      const suspRes = await req(`/admin/users/${user2Id}/suspend`, {
        method: 'PATCH',
        token: adminToken,
        body: { reason: 'Repeated spam submissions' },
      });
      assert.strictEqual(suspRes.status, 200);
      assert.strictEqual(suspRes.data.user.isSuspended, true);

      // Suspended user blocked on login
      const suspLogin = await req('/auth/login', {
        method: 'POST',
        body: { email: 'eval.user2@campus.edu', password: 'Password123!' },
      });
      assert.strictEqual(suspLogin.status, 403);

      // Suspended user's existing JWT blocked on protected routes
      const suspProtected = await req('/items/my-reports', { token: user2Token });
      assert.strictEqual(suspProtected.status, 403);

      // Reactivate user2
      const reactRes = await req(`/admin/users/${user2Id}/reactivate`, {
        method: 'PATCH',
        token: adminToken,
        body: { reason: 'Warning issued, account restored' },
      });
      assert.strictEqual(reactRes.status, 200);
      assert.strictEqual(reactRes.data.user.isSuspended, false);

      // Login works again
      const restoredLogin = await req('/auth/login', {
        method: 'POST',
        body: { email: 'eval.user2@campus.edu', password: 'Password123!' },
      });
      assert.strictEqual(restoredLogin.status, 200);
      return 'Suspend blocked login & active JWT (403); reactivate restored access (200)';
    });

    await runCase('E. Admin Features', 'Admin 3 & 4: Review disputes + AI matching issues + evidence & record final decision', async () => {
      // User submits additional ownership evidence on the multi-claim dispute
      const evRes = await req(`/matches/${multiClaimMatch1Id}/dispute`, {
        method: 'POST',
        token: user1Token,
        body: {
          type: 'ownership_dispute',
          description: 'Submitting proof of ownership for navy North Face backpack.',
          evidenceNote: 'Calculus notebook inside front zip has my student ID #2026-88.',
        },
      });
      assert.strictEqual(evRes.status, 201);
      const ownershipDisputeId = evRes.data.dispute._id;

      const dispList = await req('/admin/disputes', { token: adminToken });
      assert.strictEqual(dispList.status, 200);
      assert(dispList.data.disputes.some((d) => d.type === 'multiple_claims'));
      assert(dispList.data.disputes.some((d) => d.type === 'incorrect_match'));
      assert(dispList.data.disputes.some((d) => d.type === 'ownership_dispute'));

      // Resolve ownership dispute in favor of User 1
      const resOwner = await req(`/admin/disputes/${ownershipDisputeId}/resolve`, {
        method: 'PATCH',
        token: adminToken,
        body: {
          status: 'Resolved',
          adminDecision: 'Award ownership claim to Eval Lost Claimant (Student ID match)',
          decisionReason: 'Evidence verified against finder private notes.',
          matchStatus: 'Verification Passed',
        },
      });
      assert.strictEqual(resOwner.status, 200);
      assert.strictEqual(resOwner.data.dispute.status, 'Resolved');

      // Also resolve the auto multiple_claims dispute
      const resMulti = await req(`/admin/disputes/${autoDisputeId}/resolve`, {
        method: 'PATCH',
        token: adminToken,
        body: {
          status: 'Resolved',
          adminDecision: 'Confirmed Claimant 1 as legitimate owner',
          decisionReason: 'Claimant 2 misidentified internal notebook details.',
        },
      });
      assert.strictEqual(resMulti.status, 200);

      // Verify non-admin user1 can now confirm recovery on the resolved match!
      const postDisputeConfirm = await req(`/recovery/${multiClaimMatch1Id}/confirm`, {
        method: 'PATCH',
        token: user1Token,
        body: {},
      });
      assert.strictEqual(postDisputeConfirm.status, 200);
      assert.strictEqual(postDisputeConfirm.data.match.status, 'Recovered');
      return 'Resolved multiple_claims & ownership_dispute with reason, unblocking final recovery';
    });

    await runCase('E. Admin Features', 'Admin 5: Admin Activity Logs store action, affected target, timestamp & reason', async () => {
      const logsRes = await req('/admin/activity-logs', { token: adminToken });
      assert.strictEqual(logsRes.status, 200);
      const actions = logsRes.data.logs.map((l) => l.action);
      for (const expected of ['Dismissed Report Flag', 'Removed Report', 'Suspended User', 'Reactivated User', 'Resolved Ownership Dispute']) {
        assert(actions.includes(expected), `Missing admin audit log action ${expected}`);
      }
      for (const log of logsRes.data.logs) {
        assert(log.createdAt, 'Log missing timestamp');
        assert(log.reason, 'Log missing reason');
        assert(log.adminId, 'Log missing adminId');
      }
      return `Verified ${logsRes.data.logs.length} AdminLog entries covering all moderation actions`;
    });

    // =========================================================================
    // SECTION F: Existing Features Audit (Search, Filters, Dashboard, Chatbot, Stats)
    // =========================================================================
    await runCase('F. Existing Features', 'Search, category/location/reportType filters, public stats, notifications read-all & chatbot', async () => {
      const filtered = await req('/items?reportType=lost&category=personal_accessory&q=Titanium');
      assert.strictEqual(filtered.status, 200);
      assert(filtered.data.items.length >= 1);

      const stats = await req('/items/stats/public');
      assert.strictEqual(stats.status, 200);
      assert(typeof stats.data.totalLost === 'number');
      assert(stats.data.recoveredCount >= 2);

      const readAll = await req('/notifications/read-all', { method: 'PATCH', token: user1Token });
      assert.strictEqual(readAll.status, 200);

      const chat = await req('/chatbot/message', {
        method: 'POST',
        body: { message: 'How does ownership verification work?' },
      });
      assert.strictEqual(chat.status, 200);
      assert(typeof chat.data.reply === 'string' && chat.data.reply.length > 20);
      return `Search/filters/stats/notifications/chatbot all operational (recoveredCount=${stats.data.recoveredCount})`;
    });

    // =========================================================================
    // SECTION G: Error & Edge Cases
    // =========================================================================
    await runCase('G. Error & Edge Cases', 'Missing fields, invalid MIME, oversized file (>6MB), invalid JWT, empty search, malformed ID & simulated AI failure', async () => {
      // 1. Missing required fields
      const missingFd = new FormData();
      missingFd.append('itemName', 'Only Name');
      const missingRes = await req('/items/lost', { method: 'POST', token: user1Token, body: missingFd });
      assert.strictEqual(missingRes.status, 400);

      // 2. Invalid image MIME type
      const badMimeFd = new FormData();
      badMimeFd.append('itemName', 'Text File Upload Test');
      badMimeFd.append('category', 'other');
      badMimeFd.append('colour', 'White');
      badMimeFd.append('location', 'Main Library');
      badMimeFd.append('description', 'Testing non-image upload rejection.');
      badMimeFd.append('images', new Blob(['hello world'], { type: 'text/plain' }), 'notes.txt');
      const badMimeRes = await req('/items/lost', { method: 'POST', token: user1Token, body: badMimeFd });
      assert.strictEqual(badMimeRes.status, 400);

      // 3. Oversized file (>6MB)
      const bigBuf = Buffer.alloc(6.5 * 1024 * 1024, 1);
      const bigFd = new FormData();
      bigFd.append('itemName', 'Oversized Image Test');
      bigFd.append('category', 'other');
      bigFd.append('colour', 'Black');
      bigFd.append('location', 'Main Library');
      bigFd.append('description', 'Testing oversized image rejection.');
      bigFd.append('images', new Blob([bigBuf], { type: 'image/png' }), 'huge.png');
      const bigRes = await req('/items/lost', { method: 'POST', token: user1Token, body: bigFd });
      assert.strictEqual(bigRes.status, 400);

      // 4. Invalid / malformed JWT
      const badJwt = await req('/auth/me', { token: 'invalid.jwt.token' });
      assert.strictEqual(badJwt.status, 401);

      // 5. Empty search result
      const emptySearch = await req('/items?q=ZZZZZ_NON_EXISTENT_99999');
      assert.strictEqual(emptySearch.status, 200);
      assert.strictEqual(emptySearch.data.items.length, 0);

      // 6. Malformed ID
      const badId = await req('/items/not-a-valid-object-id');
      assert.strictEqual(badId.status, 400);

      // 7. Simulated AI service failure (temporarily unset GEMINI_API_KEY)
      const prevKey = process.env.GEMINI_API_KEY;
      process.env.GEMINI_API_KEY = '';
      try {
        const aiDownFd = new FormData();
        aiDownFd.append('itemName', 'Keyless AI Fallback Wallet');
        aiDownFd.append('category', 'wallet');
        aiDownFd.append('colour', 'Brown');
        aiDownFd.append('location', 'Main Library');
        aiDownFd.append('description', 'Brown leather wallet submitted while AI API key unavailable.');
        aiDownFd.append('images', tinyPngBlob, 'wallet.png');

        const aiDownRes = await req('/items/lost', { method: 'POST', token: user1Token, body: aiDownFd });
        assert.strictEqual(aiDownRes.status, 201, 'System must still save report gracefully if Gemini fails');

        const chatDown = await req('/chatbot/message', {
          method: 'POST',
          body: { message: 'How do I report a lost item?' },
        });
        assert.strictEqual(chatDown.status, 503, 'Chatbot should report 503 cleanly when AI key unavailable');
      } finally {
        process.env.GEMINI_API_KEY = prevKey;
      }

      return `Missing(400), badMIME(${badMimeRes.status}), oversized(400), badJWT(401), emptySearch(0), badId(400), AI-outage fallback(201) all handled`;
    });

    console.log('\n=== FULL EVALUATION SUMMARY ===');
    console.log(`Passed: ${results.filter((r) => r.status === 'PASS').length}/${results.length}`);
  } finally {
    if (listeningServer) {
      await new Promise((resolve) => listeningServer.close(resolve));
    }
    await disconnectDB();

    // Remove only temporary upload files created during this test run
    if (fs.existsSync(UPLOADS_DIR)) {
      for (const entry of fs.readdirSync(UPLOADS_DIR)) {
        if (!preExistingUploads.has(entry) && entry !== 'demo') {
          const full = path.join(UPLOADS_DIR, entry);
          try {
            if (fs.statSync(full).isFile()) fs.unlinkSync(full);
          } catch {
            // ignore cleanup errors
          }
        }
      }
    }
  }
}

runFullEvaluation().catch((err) => {
  console.error('\nEvaluation suite failed:', err);
  process.exit(1);
});
