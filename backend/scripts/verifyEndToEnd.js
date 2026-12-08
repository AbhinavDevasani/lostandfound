import '../config/env.js';
// Always run automated verification against an isolated in-memory database, never mutating external MONGO_URI
process.env.MONGO_URI = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';
import { server } from '../server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runVerification() {
  let listeningServer;
  try {
    await connectDB();
    await seedDatabase({ clearExisting: true });

    await new Promise((resolve) => {
      listeningServer = server.listen(0, resolve);
    });
    const { port } = listeningServer.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;
    console.log(`[Verify] Test server listening on ${baseUrl}`);

    const jsonReq = async (endpoint, { method = 'GET', token, body } = {}) => {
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
      const data = await res.json();
      return { status: res.status, data };
    };

    // 1. Health Check
    const health = await jsonReq('/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.status, 'ok');
    console.log('✓ Health endpoint passed');

    // 2. Auth config, Register with OTP, Verify OTP & Login
    const authCfg = await jsonReq('/auth/config');
    assert.strictEqual(authCfg.status, 200);

    const reg = await jsonReq('/auth/register', {
      method: 'POST',
      body: { name: 'Test User', email: 'testuser@campus.edu', password: 'Password123!' },
    });
    assert.strictEqual(reg.status, 201);
    assert.strictEqual(reg.data.requiresOtp, true);
    assert(reg.data.devOtp, 'Dev OTP should be generated when SMTP is unset in test mode');

    // Unverified user login should return 403 requiresOtp
    const unverifiedLogin = await jsonReq('/auth/login', {
      method: 'POST',
      body: { email: 'testuser@campus.edu', password: 'Password123!' },
    });
    assert.strictEqual(unverifiedLogin.status, 403);
    assert.strictEqual(unverifiedLogin.data.requiresOtp, true);

    // Resend OTP
    const resend = await jsonReq('/auth/resend-otp', {
      method: 'POST',
      body: { email: 'testuser@campus.edu' },
    });
    assert.strictEqual(resend.status, 200);
    assert(resend.data.devOtp);

    // Verify OTP
    const verOtp = await jsonReq('/auth/verify-otp', {
      method: 'POST',
      body: { email: 'testuser@campus.edu', otp: resend.data.devOtp },
    });
    assert.strictEqual(verOtp.status, 200);
    assert(verOtp.data.token);
    assert.strictEqual(verOtp.data.user.isVerified, true);
    assert.strictEqual(verOtp.data.user.role, 'user');
    assert(!verOtp.data.user.password);
    const testUserToken = verOtp.data.token;
    console.log('✓ Registration + Email OTP verification passed (password excluded, role=user)');

    const loginAlex = await jsonReq('/auth/login', {
      method: 'POST',
      body: { email: 'alex@campus.edu', password: 'Password123!' },
    });
    assert.strictEqual(loginAlex.status, 200);
    const alexToken = loginAlex.data.token;

    const loginAdmin = await jsonReq('/auth/login', {
      method: 'POST',
      body: { email: 'admin@campus.edu', password: 'AdminPassword123!' },
    });
    assert.strictEqual(loginAdmin.status, 200);
    const adminToken = loginAdmin.data.token;

    const meRes = await jsonReq('/auth/me', { token: alexToken });
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.data.user.email, 'alex@campus.edu');
    console.log('✓ Login & /api/auth/me passed');

    // 3. RBAC check: regular user blocked from admin route
    const rbacCheck = await jsonReq('/admin/dashboard', { token: alexToken });
    assert.strictEqual(rbacCheck.status, 403);
    console.log('✓ RBAC protection passed (non-admin denied 403)');

    // 4. Public items & privacy check (never expose privateIdentifyingDetails)
    const publicItems = await jsonReq('/items');
    assert.strictEqual(publicItems.status, 200);
    assert(publicItems.data.items.length >= 10);
    for (const item of publicItems.data.items) {
      assert.strictEqual(item.privateIdentifyingDetails, undefined, 'Private details leaked in /api/items!');
    }
    console.log('✓ Public items & privacy check passed');

    // 5. Submit Lost & Found reports with FormData and trigger 5-agent orchestrator
    // Create a minimal valid 1x1 PNG file buffer for testing upload + image pipeline
    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const pngBlob = new Blob([Buffer.from(tinyPngBase64, 'base64')], { type: 'image/png' });

    const lostFd = new FormData();
    lostFd.append('itemName', 'Silver Keychain with Car Fob');
    lostFd.append('category', 'keys');
    lostFd.append('colour', 'Silver');
    lostFd.append('brand', 'Honda');
    lostFd.append('location', 'Sports Complex & Gym');
    lostFd.append('description', 'Silver keyring holding a Honda car key fob and two brass house keys.');
    lostFd.append('additionalCharacteristics', 'Red carabiner clip attached');
    lostFd.append('images', pngBlob, 'lost-key.png');

    const lostRes = await jsonReq('/items/lost', { method: 'POST', token: testUserToken, body: lostFd });
    assert.strictEqual(lostRes.status, 201);
    assert(lostRes.data.item.aiAnalysis?.object);
    console.log('✓ Lost report submission & Image Intelligence Agent passed');

    const foundFd = new FormData();
    foundFd.append('itemName', 'Honda Key Fob on Keyring');
    foundFd.append('category', 'keys');
    foundFd.append('colour', 'Silver');
    foundFd.append('brand', 'Honda');
    foundFd.append('location', 'Sports Complex & Gym');
    foundFd.append('description', 'Found a silver keyring with a Honda car fob and brass keys near gym reception.');
    foundFd.append('additionalCharacteristics', 'Has a red clip');
    foundFd.append('privateIdentifyingDetails', 'Attached to a small blue fitness tag #772 and a brass mailbox key.');
    foundFd.append('images', pngBlob, 'found-key.png');

    const foundRes = await jsonReq('/items/found', { method: 'POST', token: alexToken, body: foundFd });
    assert.strictEqual(foundRes.status, 201);
    assert(foundRes.data.matches.length >= 1, 'Matching agent should detect the newly created key pair!');
    const newMatch = foundRes.data.matches[0];
    assert(newMatch.overallScore >= 60, `Expected high match score, got ${newMatch.overallScore}`);
    assert.strictEqual(foundRes.data.item.privateIdentifyingDetails, undefined, 'Private details leaked in POST response!');
    console.log(`✓ Found report submission & Intelligent Matching Agent passed (Score: ${newMatch.overallScore}%)`);

    // 6. Verification flow on the new match (Test User is claimant)
    const verGet = await jsonReq(`/verification/${newMatch._id}`, { token: testUserToken });
    assert.strictEqual(verGet.status, 200);
    assert(verGet.data.verification.questions.length >= 3);

    const answers = verGet.data.verification.questions.map((q) => ({
      questionId: q.id,
      answer: 'Small blue fitness tag #772 and a brass mailbox key',
    }));
    const verSubmit = await jsonReq(`/verification/${newMatch._id}/submit`, {
      method: 'POST',
      token: testUserToken,
      body: { answers },
    });
    assert.strictEqual(verSubmit.status, 200);
    assert.strictEqual(verSubmit.data.verification.status, 'Passed');
    console.log('✓ Ownership Verification Agent passed');

    // 7. Notifications check
    const notifs = await jsonReq('/notifications', { token: testUserToken });
    assert.strictEqual(notifs.status, 200);
    assert(notifs.data.notifications.length >= 1);
    const readRes = await jsonReq(`/notifications/${notifs.data.notifications[0]._id}/read`, {
      method: 'PATCH',
      token: testUserToken,
    });
    assert.strictEqual(readRes.status, 200);
    assert.strictEqual(readRes.data.notification.read, true);
    console.log('✓ Notification Agent & read status passed');

    // 8. Recovery Coordination (Schedule -> Admin Approve -> Confirm -> Recovered)
    const sched = await jsonReq(`/recovery/${newMatch._id}/schedule`, {
      method: 'POST',
      token: testUserToken,
      body: { scheduledLocation: 'Sports Complex Security Desk', notes: 'Will arrive at 5pm' },
    });
    assert.strictEqual(sched.status, 200);
    assert.strictEqual(sched.data.match.status, 'Handover Scheduled');

    const adminApprove = await jsonReq(`/recovery/${newMatch._id}/confirm`, {
      method: 'PATCH',
      token: adminToken,
      body: { adminApproveOnly: true, adminNotes: 'Approved at security desk' },
    });
    assert.strictEqual(adminApprove.status, 200);
    assert.strictEqual(adminApprove.data.match.handover.adminApproved, true);

    const userConfirm = await jsonReq(`/recovery/${newMatch._id}/confirm`, {
      method: 'PATCH',
      token: testUserToken,
      body: {},
    });
    assert.strictEqual(userConfirm.status, 200);
    assert.strictEqual(userConfirm.data.recovered, true);
    assert.strictEqual(userConfirm.data.match.status, 'Recovered');
    console.log('✓ Recovery Coordination Agent (Schedule -> Admin Approve -> Recovered) passed');

    // 9. Admin Dashboard & Agent Logs
    const adminDash = await jsonReq('/admin/dashboard', { token: adminToken });
    assert.strictEqual(adminDash.status, 200);
    assert(adminDash.data.metrics.successfulRecoveries >= 1);

    const logs = await jsonReq('/admin/agent-logs', { token: adminToken });
    assert.strictEqual(logs.status, 200);
    assert(logs.data.logs.length >= 10);
    console.log(`✓ Admin Dashboard & Agent Logs passed (${logs.data.logs.length} logs recorded)`);

    console.log('\nALL END-TO-END VERIFICATION CHECKS PASSED!');
  } finally {
    if (listeningServer) {
      await new Promise((resolve) => listeningServer.close(resolve));
    }
    await disconnectDB();
  }
}

runVerification().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
