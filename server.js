require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const webpush = require('web-push');
const storage = require('./lib/storage');
const L1Schema = require('./public/l1-schema');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();
const ADMIN_RECOVERY_KEY = (process.env.ADMIN_RECOVERY_KEY || '').trim();
const APP_PASSWORD = (process.env.APP_PASSWORD || '').trim();
const activeSessions = new Map();
const resetRateLimits = new Map();
const activeCalls = new Map();
const typingState = new Map();
const TYPING_TTL_MS = 4500;
let vapidConfigured = false;
let cachedVapidPublicKey = '';

function setTypingStatus(senderId, recipientId, isTyping) {
  const sid = String(senderId || '').trim();
  const rid = String(recipientId || '').trim();
  if (!sid || !rid) return;
  const key = `${sid}->${rid}`;
  if (isTyping) {
    typingState.set(key, Date.now() + TYPING_TTL_MS);
  } else {
    typingState.delete(key);
  }
}

function clearTypingFromUser(senderId) {
  const prefix = `${String(senderId || '').trim()}->`;
  for (const key of typingState.keys()) {
    if (key.startsWith(prefix)) typingState.delete(key);
  }
}

function isUserTypingTo(partnerId, viewerId) {
  const pid = String(partnerId || '').trim();
  const vid = String(viewerId || '').trim();
  if (!pid || !vid) return false;
  const key = `${pid}->${vid}`;
  const exp = typingState.get(key);
  if (!exp) return false;
  if (exp <= Date.now()) {
    typingState.delete(key);
    return false;
  }
  return true;
}

function getTypingPartnersSetForUser(viewerId) {
  const vid = String(viewerId || '').trim();
  const now = Date.now();
  const set = new Set();
  if (!vid) return set;
  const suffix = `->${vid}`;
  for (const [key, exp] of typingState.entries()) {
    if (exp <= now) {
      typingState.delete(key);
      continue;
    }
    if (key.endsWith(suffix)) {
      set.add(key.slice(0, key.length - suffix.length));
    }
  }
  return set;
}

async function ensureWebPushConfigured() {
  if (vapidConfigured && cachedVapidPublicKey) return cachedVapidPublicKey;
  const keys = await storage.getOrCreateVapidKeys();
  webpush.setVapidDetails(keys.subject || 'mailto:admin@rda.gov.lk', keys.publicKey, keys.privateKey);
  vapidConfigured = true;
  cachedVapidPublicKey = keys.publicKey;
  return cachedVapidPublicKey;
}

async function createPendingNoticeToken(userId, email) {
  const keys = await storage.getOrCreateVapidKeys();
  const payload = `pending:${String(userId || '')}:${String(email || '').trim().toLowerCase()}`;
  return crypto.createHmac('sha256', keys.privateKey).update(payload).digest('hex');
}

async function verifyPendingNoticeToken(userId, email, token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return false;
  const expected = await createPendingNoticeToken(userId, email);
  return safeStringEqual(cleanToken, expected);
}

async function sendWebPushToUser(userId, payload) {
  try {
    await ensureWebPushConfigured();
    const subs = await storage.listPushSubscriptionsForUser(userId);
    if (!subs.length) return { sent: 0, total: 0 };
    const body = JSON.stringify(payload || {});
    let sent = 0;
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(sub, body, { TTL: 60 });
          sent += 1;
        } catch (err) {
          const code = err && err.statusCode;
          if (code === 404 || code === 410) {
            await storage.removePushSubscription({ endpoint: sub.endpoint });
          }
        }
      })
    );
    return { sent, total: subs.length };
  } catch {
    return { sent: 0, total: 0 };
  }
}

app.use(express.json({ limit: '10mb' }));
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use(
  express.static(path.join(__dirname, 'public'), {
    etag: false,
    maxAge: 0,
    setHeaders: (res, filePath) => {
      res.setHeader('Cache-Control', 'no-store');
      if (filePath && filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      }
    }
  })
);

function safeStringEqual(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a || '')).digest();
  const hashB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hasEnvAdmin() {
  return Boolean(ADMIN_EMAIL && ADMIN_PASSWORD);
}

async function isInitialSetupRequired() {
  if (hasEnvAdmin()) return false;
  return !(await storage.hasAdminUser());
}

const ONLINE_IDLE_TIMEOUT_MS = 90 * 1000;

function createSession(user) {
  const token = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  activeSessions.set(token, {
    user,
    createdAt: now,
    lastSeenAt: now
  });
  return token;
}

function getOnlineUserIdSet(maxIdleMs = ONLINE_IDLE_TIMEOUT_MS) {
  const now = Date.now();
  const onlineIds = new Set();
  for (const session of activeSessions.values()) {
    if (!session || !session.user || !session.user.id) continue;
    const lastSeen = Number(session.lastSeenAt || session.createdAt || 0);
    if (now - lastSeen <= maxIdleMs) {
      onlineIds.add(String(session.user.id));
    }
  }
  return onlineIds;
}

function invalidateUserSessions(userId, exceptToken = '') {
  for (const [token, session] of activeSessions.entries()) {
    if (token === exceptToken) continue;
    if (session && session.user && session.user.id === userId) {
      activeSessions.delete(token);
    }
  }
}

async function persistCallHistory(call) {
  if (!call || call._persisted) return null;
  call._persisted = true;
  try {
    return await storage.saveCallLog({
      callId: call.id,
      callerId: call.caller && call.caller.id,
      callerName: call.caller && call.caller.fullName,
      callerDesignation: call.caller && call.caller.designation,
      callerRole: call.caller && call.caller.role,
      calleeId: call.callee && call.callee.id,
      calleeName: call.callee && call.callee.fullName,
      calleeDesignation: call.callee && call.callee.designation,
      calleeRole: call.callee && call.callee.role,
      endReason: call.endReason || 'ended',
      startedAt: call.createdAt || Date.now(),
      answeredAt: call.answeredAt || null,
      endedAt: call.endedAt || Date.now()
    });
  } catch (err) {
    call._persisted = false;
    console.error('Failed to persist call history:', err.message);
    return null;
  }
}

function pruneCalls() {
  const now = Date.now();
  for (const [id, call] of activeCalls.entries()) {
    if (!call) {
      activeCalls.delete(id);
      continue;
    }
    if (call.status === 'ringing' && now - call.createdAt > 50000) {
      call.status = 'ended';
      call.endReason = 'missed';
      call.endedAt = now;
      persistCallHistory(call);
    }
    if (call.status === 'ended' && call.endedAt && now - call.endedAt > 60000) {
      activeCalls.delete(id);
    }
  }
}

function endCallsForUser(userId, reason = 'ended') {
  const uid = String(userId || '');
  if (!uid) return;
  const now = Date.now();
  for (const call of activeCalls.values()) {
    if ((call.caller.id === uid || call.callee.id === uid) && call.status !== 'ended') {
      call.status = 'ended';
      call.endReason = reason;
      call.endedAt = now;
      persistCallHistory(call);
    }
  }
}

function sanitizeCallForUser(call, userId) {
  if (!call) return null;
  const isCaller = call.caller.id === String(userId);
  return {
    id: call.id,
    status: call.status,
    isCaller,
    caller: call.caller,
    callee: call.callee,
    offer: isCaller ? null : call.offer,
    answer: isCaller ? call.answer : null,
    remoteCandidates: isCaller ? call.calleeCandidates : call.callerCandidates,
    createdAt: call.createdAt,
    answeredAt: call.answeredAt,
    endedAt: call.endedAt,
    endReason: call.endReason || ''
  };
}

function formatActorLabel(user) {
  if (!user) return 'Unknown User';
  const name = user.fullName || user.email || 'User';
  const role = user.role === 'admin' ? 'Admin' : 'Staff';
  return user.email ? `${name} (${role} · ${user.email})` : `${name} (${role})`;
}

async function safeRecordActivity(event) {
  try {
    await storage.recordActivity(event);
  } catch (_) {
    // non-fatal
  }
}

function checkResetRateLimit(req, email = '') {
  const ip = String(req.ip || req.socket?.remoteAddress || 'local');
  const cleanEmail = String(email || '').trim().toLowerCase() || '_anon_';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;

  if (resetRateLimits.size > 500) {
    for (const [k, v] of resetRateLimits.entries()) {
      if (!v || v.resetAt <= now) resetRateLimits.delete(k);
    }
  }

  const perEmailKey = `em:${ip}:${cleanEmail}`;
  const entry = resetRateLimits.get(perEmailKey);
  if (!entry || entry.resetAt <= now) {
    resetRateLimits.set(perEmailKey, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= 12) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

async function requireAuth(req, res, next) {
  try {
    const token = getBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const session = activeSessions.get(token);
    if (!session || !session.user) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    if (session.user.source === 'db') {
      const freshUser = await storage.findUserById(session.user.id);
      if (!freshUser || freshUser.status !== 'approved') {
        activeSessions.delete(token);
        return res.status(401).json({ error: 'Account is no longer active. Please contact Admin.' });
      }
      session.user = { ...freshUser, source: 'db' };
    }
    session.lastSeenAt = Date.now();
    req.authToken = token;
    req.user = session.user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}

const PERMISSION_LABELS = {
  canRead: 'Read / View',
  canCreate: 'Add / Create',
  canEdit: 'Edit / Update',
  canDelete: 'Delete'
};

function requirePermission(permKey) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.user.role === 'admin') return next();
    const perms = req.user.permissions || {};
    if (!perms[permKey]) {
      const label = PERMISSION_LABELS[permKey] || permKey;
      return res.status(403).json({
        error: `Permission denied: You do not have "${label}" permission. Contact Admin.`
      });
    }
    return next();
  };
}

app.get('/api/health', async (req, res, next) => {
  try {
    const [setupRequired, publicStats] = await Promise.all([
      isInitialSetupRequired(),
      storage.getPublicPortalStats()
    ]);
    res.json({
      ok: true,
      authRequired: true,
      setupRequired,
      legacyPasswordEnabled: Boolean(APP_PASSWORD),
      storage: storage.getStatus(),
      publicStats
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/auth/status', async (req, res, next) => {
  try {
    const setupRequired = await isInitialSetupRequired();
    res.json({
      ok: true,
      authRequired: true,
      setupRequired,
      legacyPasswordEnabled: Boolean(APP_PASSWORD)
    });
  } catch (err) {
    next(err);
  }
});

app.post('/api/auth/setup-admin', async (req, res, next) => {
  try {
    const setupRequired = await isInitialSetupRequired();
    if (!setupRequired) {
      return res.status(403).json({ error: 'Admin account already exists. Please sign in.' });
    }
    const { fullName, email, designation, password } = req.body || {};
    if (!fullName || !String(fullName).trim()) {
      return res.status(400).json({ error: 'Full name is required' });
    }
    if (!email || !String(email).includes('@')) {
      return res.status(400).json({ error: 'A valid email address is required' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const created = await storage.createUserAccount({
      fullName,
      email,
      designation,
      password,
      role: 'admin',
      status: 'approved'
    });
    const keyResult = await storage.generatePersonalRecoveryKey(created.id, '', { skipPasswordCheck: true });
    const publicUser = (keyResult && keyResult.user) || created;
    const sessionUser = { ...publicUser, source: 'db' };
    const token = createSession(sessionUser);
    await safeRecordActivity({
      type: 'login',
      actorUser: sessionUser,
      title: 'User Signed In',
      message: `${formatActorLabel(sessionUser)} signed in (Initial Setup).`
    });
    return res.status(201).json({
      ok: true,
      token,
      user: sessionUser,
      recoveryKey: keyResult ? keyResult.recoveryKey : ''
    });
  } catch (err) {
    if (err && err.code === 'DUPLICATE_EMAIL') {
      return res.status(409).json({ error: err.message });
    }
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { fullName, email, designation, password } = req.body || {};
    if (!fullName || !String(fullName).trim()) {
      return res.status(400).json({ error: 'Full name is required' });
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'A valid email address is required' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    if (hasEnvAdmin() && cleanEmail === ADMIN_EMAIL) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    const created = await storage.createUserAccount({
      fullName,
      email: cleanEmail,
      designation,
      password,
      role: 'staff',
      status: 'pending'
    });
    const [pendingNoticeToken, vapidPublicKey] = await Promise.all([
      createPendingNoticeToken(created.id, created.email),
      ensureWebPushConfigured().catch(() => '')
    ]);
    return res.status(201).json({
      ok: true,
      pendingApproval: true,
      user: created,
      pendingNoticeToken,
      vapidPublicKey,
      message: 'Account created successfully. Please wait for Admin approval before signing in.'
    });
  } catch (err) {
    if (err && err.code === 'DUPLICATE_EMAIL') {
      return res.status(409).json({ error: err.message });
    }
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');
    if (!cleanEmail || !cleanPassword) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (hasEnvAdmin() && cleanEmail === ADMIN_EMAIL) {
      if (!safeStringEqual(cleanPassword, ADMIN_PASSWORD)) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      const envUser = {
        id: 'env-admin',
        fullName: 'Portal Administrator',
        email: ADMIN_EMAIL,
        designation: 'System Admin',
        role: 'admin',
        status: 'approved',
        permissions: { canRead: true, canCreate: true, canEdit: true, canDelete: true, canMessageAdmin: true, canMessageStaff: true },
        source: 'env'
      };
      const token = createSession(envUser);
      await safeRecordActivity({
        type: 'login',
        actorUser: envUser,
        title: 'User Signed In',
        message: `${formatActorLabel(envUser)} signed in.`
      });
      return res.json({ ok: true, token, user: envUser });
    }

    const result = await storage.authenticateUser(cleanEmail, cleanPassword);
    if (!result.ok) {
      if (result.reason === 'pending') {
        const pUser = result.user || {};
        const [pendingNoticeToken, vapidPublicKey] = pUser.id
          ? await Promise.all([
              createPendingNoticeToken(pUser.id, pUser.email),
              ensureWebPushConfigured().catch(() => '')
            ])
          : ['', ''];
        return res.status(403).json({
          error: 'Your account is waiting for Admin approval.',
          code: 'PENDING_APPROVAL',
          pendingUserId: pUser.id || '',
          pendingEmail: pUser.email || cleanEmail,
          pendingFullName: pUser.fullName || '',
          pendingNoticeToken,
          vapidPublicKey
        });
      }
      if (result.reason === 'rejected') {
        return res.status(403).json({
          error: 'Your account request was rejected by the Admin.',
          code: 'REJECTED'
        });
      }
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const sessionUser = { ...result.user, source: 'db' };
    const token = createSession(sessionUser);
    await safeRecordActivity({
      type: 'login',
      actorUser: sessionUser,
      title: 'User Signed In',
      message: `${formatActorLabel(sessionUser)} signed in.`
    });
    return res.json({ ok: true, token, user: sessionUser });
  } catch (err) {
    return next(err);
  }
});

app.post('/api/login', async (req, res) => {
  if (!APP_PASSWORD) {
    return res.status(400).json({ error: 'Please sign in with your email and password.' });
  }
  const password = String((req.body && req.body.password) || '');
  if (!safeStringEqual(password, APP_PASSWORD)) {
    return res.status(401).json({ error: 'Incorrect staff password' });
  }
  const user = {
    id: 'staff-password',
    fullName: 'Staff User',
    email: '',
    designation: 'Staff',
    role: 'staff',
    status: 'approved',
    permissions: { canRead: true, canCreate: true, canEdit: true, canDelete: true, canMessageAdmin: true, canMessageStaff: true },
    source: 'env'
  };
  const token = createSession(user);
  await safeRecordActivity({
    type: 'login',
    actorUser: user,
    title: 'User Signed In',
    message: `${formatActorLabel(user)} signed in.`
  });
  return res.json({ ok: true, token, authRequired: true, user });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ ok: true, user: req.user });
});

app.get('/api/auth/pending-status', async (req, res, next) => {
  try {
    const userId = String((req.query && req.query.userId) || '').trim();
    const email = String((req.query && req.query.email) || '').trim().toLowerCase();
    const token = String((req.query && req.query.token) || '').trim();
    if (!userId || !email || !(await verifyPendingNoticeToken(userId, email, token))) {
      return res.status(403).json({ error: 'Invalid pending verification token.' });
    }
    const found = await storage.findUserById(userId);
    if (!found || String(found.email || '').toLowerCase() !== email) {
      return res.json({ ok: true, status: 'deleted' });
    }
    return res.json({
      ok: true,
      status: found.status,
      fullName: found.fullName || ''
    });
  } catch (err) {
    return next(err);
  }
});

app.put('/api/auth/profile', requireAuth, async (req, res, next) => {
  try {
    if (!req.user || req.user.source !== 'db') {
      return res.status(400).json({ error: 'Environment Admin accounts are managed via server variables.' });
    }
    const { fullName, email, designation, avatarUrl } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (hasEnvAdmin() && cleanEmail === ADMIN_EMAIL) {
      return res.status(409).json({ error: 'Another account already uses this email address.' });
    }
    const updated = await storage.updateUserProfile(req.user.id, {
      fullName,
      email: cleanEmail,
      designation,
      avatarUrl
    });
    if (!updated) {
      return res.status(404).json({ error: 'User account not found' });
    }
    const sessionUser = { ...updated, source: 'db' };
    for (const session of activeSessions.values()) {
      if (session && session.user && String(session.user.id) === String(req.user.id)) {
        session.user = sessionUser;
      }
    }
    return res.json({ ok: true, user: sessionUser });
  } catch (err) {
    if (err && err.code === 'DUPLICATE_EMAIL') {
      return res.status(409).json({ error: err.message });
    }
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/auth/logout', requireAuth, async (req, res) => {
  await safeRecordActivity({
    type: 'logout',
    actorUser: req.user,
    title: 'User Signed Out',
    message: `${formatActorLabel(req.user)} signed out.`
  });
  endCallsForUser(req.user.id, 'ended');
  clearTypingFromUser(req.user.id);
  if (req.body && req.body.endpoint) {
    await storage.removePushSubscription({ userId: req.user.id, endpoint: req.body.endpoint }).catch(() => {});
  }
  activeSessions.delete(req.authToken);
  res.json({ ok: true });
});

app.put('/api/auth/password', requireAuth, async (req, res, next) => {
  try {
    if (!req.user || req.user.source !== 'db') {
      return res.status(400).json({ error: 'Environment-managed accounts must be updated via server variables.' });
    }
    const { currentPassword, newPassword } = req.body || {};
    const updated = await storage.changeUserPassword(req.user.id, currentPassword, newPassword);
    if (!updated) {
      return res.status(404).json({ error: 'User account not found' });
    }
    const sessionUser = { ...updated, source: 'db' };
    const session = activeSessions.get(req.authToken);
    if (session) session.user = sessionUser;
    invalidateUserSessions(req.user.id, req.authToken);
    return res.json({
      ok: true,
      user: sessionUser,
      message: 'Password updated successfully. Other active sessions have been signed out.'
    });
  } catch (err) {
    if (err && err.code === 'UNAUTHORIZED') {
      return res.status(401).json({ error: err.message });
    }
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/auth/recovery-key', requireAuth, async (req, res, next) => {
  try {
    if (!req.user || req.user.source !== 'db') {
      return res.status(400).json({ error: 'Environment-managed accounts do not use Personal Recovery Keys.' });
    }
    const { currentPassword } = req.body || {};
    const result = await storage.generatePersonalRecoveryKey(req.user.id, currentPassword);
    if (!result) {
      return res.status(404).json({ error: 'User account not found' });
    }
    const sessionUser = { ...result.user, source: 'db' };
    const session = activeSessions.get(req.authToken);
    if (session) session.user = sessionUser;
    return res.json({
      ok: true,
      user: sessionUser,
      recoveryKey: result.recoveryKey,
      message: 'New Personal Recovery Key generated. Save it securely — it will only be shown once.'
    });
  } catch (err) {
    if (err && err.code === 'UNAUTHORIZED') {
      return res.status(401).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/auth/forgot-password/request', async (req, res, next) => {
  try {
    const cleanEmail = String((req.body && req.body.email) || '').trim().toLowerCase();
    const note = String((req.body && req.body.note) || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!checkResetRateLimit(req, cleanEmail)) {
      return res.status(429).json({ error: 'Too many requests. Please wait 15 minutes before trying again.' });
    }
    await storage.requestStaffPasswordReset(cleanEmail, note);
    return res.json({
      ok: true,
      message:
        'If this is an approved Staff account, your reset request was sent to the Portal Admin. (Admin accounts must use their Personal Recovery Key or Server Recovery Key.)'
    });
  } catch (err) {
    return next(err);
  }
});

app.post('/api/auth/forgot-password/reset-with-code', async (req, res, next) => {
  try {
    const { email, code, newPassword } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!checkResetRateLimit(req, cleanEmail)) {
      return res.status(429).json({ error: 'Too many failed attempts. Please wait 15 minutes before trying again.' });
    }
    const result = await storage.completePasswordResetWithCode(cleanEmail, code, newPassword);
    invalidateUserSessions(result.user.id);
    return res.json({
      ok: true,
      message: 'Password has been reset successfully. You can now sign in with your new password.'
    });
  } catch (err) {
    if (err && err.code === 'LOCKED') {
      return res.status(429).json({ error: err.message });
    }
    if (err && err.code === 'UNAUTHORIZED') {
      return res.status(401).json({ error: err.message });
    }
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/auth/forgot-password/reset-with-key', async (req, res, next) => {
  try {
    const { email, recoveryKey, newPassword } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!checkResetRateLimit(req, cleanEmail)) {
      return res.status(429).json({ error: 'Too many failed attempts. Please wait 15 minutes before trying again.' });
    }
    if (hasEnvAdmin() && cleanEmail === ADMIN_EMAIL) {
      return res.status(400).json({
        error: 'This Admin account is configured via Railway environment variables (ADMIN_PASSWORD).'
      });
    }
    const result = await storage.completePasswordResetWithRecoveryKey(
      cleanEmail,
      recoveryKey,
      newPassword,
      ADMIN_RECOVERY_KEY
    );
    invalidateUserSessions(result.user.id);
    return res.json({
      ok: true,
      newRecoveryKey: result.newRecoveryKey,
      message: 'Password reset successful! Save your new rotated Recovery Key below — the old key is no longer valid.'
    });
  } catch (err) {
    if (err && err.code === 'LOCKED') {
      return res.status(429).json({ error: err.message });
    }
    if (err && err.code === 'UNAUTHORIZED') {
      return res.status(401).json({ error: err.message });
    }
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.get('/api/admin/audit-logs', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const logs = await storage.listAuditTrail({
      entityType: req.query && req.query.entityType,
      action: req.query && req.query.action,
      search: req.query && req.query.search,
      limit: req.query && req.query.limit
    });
    res.json({ ok: true, logs });
  } catch (err) {
    next(err);
  }
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const users = await storage.listUsers();
    const counts = {
      total: users.length,
      pending: users.filter((u) => u.status === 'pending').length,
      approved: users.filter((u) => u.status === 'approved').length,
      rejected: users.filter((u) => u.status === 'rejected').length
    };
    res.json({ ok: true, users, counts });
  } catch (err) {
    next(err);
  }
});

app.post('/api/admin/users/:id/approve', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const perms = req.body && req.body.permissions ? req.body.permissions : undefined;
    const updated = await storage.updateUserStatus(req.params.id, 'approved', perms);
    if (!updated) {
      return res.status(404).json({ error: 'User account not found' });
    }
    sendWebPushToUser(updated.id, {
      kind: 'account_approved',
      title: '✅ Account Approved · RDA L1 Portal',
      body: `Admin has accepted your account (${updated.email}). You can log in now!`,
      tag: `account-approved-${updated.id}`,
      requireInteraction: true,
      url: '/'
    });
    return res.json({ ok: true, user: updated });
  } catch (err) {
    return next(err);
  }
});

app.put('/api/admin/users/:id/permissions', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const perms = req.body && req.body.permissions ? req.body.permissions : req.body;
    const updated = await storage.updateUserPermissions(req.params.id, perms);
    if (!updated) {
      return res.status(404).json({ error: 'User account not found' });
    }
    for (const session of activeSessions.values()) {
      if (session && session.user && session.user.id === req.params.id) {
        session.user = { ...updated, source: session.user.source || 'db' };
      }
    }
    return res.json({ ok: true, user: updated });
  } catch (err) {
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/admin/users/:id/reject', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (req.user.id === req.params.id) {
      return res.status(400).json({ error: 'You cannot reject your own active admin account' });
    }
    const updated = await storage.updateUserStatus(req.params.id, 'rejected');
    if (!updated) {
      return res.status(404).json({ error: 'User account not found' });
    }
    invalidateUserSessions(req.params.id);
    return res.json({ ok: true, user: updated });
  } catch (err) {
    return next(err);
  }
});

app.post('/api/admin/users/:id/issue-reset-code', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (req.user.id === req.params.id) {
      return res.status(400).json({ error: 'Admin accounts use Personal Recovery Key instead of reset codes.' });
    }
    const result = await storage.issueAdminResetCode(req.params.id);
    if (!result) {
      return res.status(404).json({ error: 'User account not found' });
    }
    return res.json({
      ok: true,
      user: result.user,
      resetCode: result.resetCode,
      expiresAt: result.expiresAt
    });
  } catch (err) {
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/admin/users/:id/dismiss-reset', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const updated = await storage.dismissPasswordResetRequest(req.params.id);
    if (!updated) {
      return res.status(404).json({ error: 'User account not found' });
    }
    return res.json({ ok: true, user: updated });
  } catch (err) {
    return next(err);
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (req.user.id === req.params.id) {
      return res.status(400).json({ error: 'You cannot delete your own active admin account' });
    }
    const deleted = await storage.deleteUser(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'User account not found' });
    }
    invalidateUserSessions(req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

app.get('/api/schema', requireAuth, (req, res) => {
  res.json({
    sections: L1Schema.SECTIONS,
    configFields: L1Schema.CONFIG_FIELDS,
    storage: storage.getStatus()
  });
});

app.get('/api/dashboard', requireAuth, async (req, res, next) => {
  try {
    const includeUserCounts = Boolean(req.user && req.user.role === 'admin');
    const summary = await storage.getDashboardSummary({ includeUserCounts });
    res.json({
      ok: true,
      ...summary,
      storage: storage.getStatus()
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/notifications', requireAuth, async (req, res, next) => {
  try {
    const isAdmin = Boolean(req.user && req.user.role === 'admin');
    const canRead = isAdmin || Boolean(req.user && req.user.permissions && req.user.permissions.canRead);
    const notifications = await storage.getNotifications({
      isAdmin,
      userId: req.user.id,
      canRead
    });
    res.json({ ok: true, notifications });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/notifications', requireAuth, async (req, res, next) => {
  try {
    const result = await storage.clearNotifications({ userId: req.user.id });
    res.json({ ok: true, clearedAt: result.clearedAt });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/notifications/:notifId', requireAuth, async (req, res, next) => {
  try {
    const notifId = String(req.params.notifId || '').trim();
    if (!notifId) {
      return res.status(400).json({ error: 'Notification ID is required.' });
    }
    const result = await storage.deleteNotification({
      userId: req.user.id,
      notifId
    });
    res.json({ ok: true, id: result.id });
  } catch (err) {
    next(err);
  }
});

// Web Push Notifications (Background OS alerts for Calls & Messages)
app.get('/api/push/vapid-public-key', requireAuth, async (req, res, next) => {
  try {
    const publicKey = await ensureWebPushConfigured();
    res.json({ ok: true, publicKey });
  } catch (err) {
    next(err);
  }
});

app.post('/api/push/pending-subscribe', async (req, res, next) => {
  try {
    const { userId, email, token, subscription } = req.body || {};
    const cleanUserId = String(userId || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanUserId || !cleanEmail || !(await verifyPendingNoticeToken(cleanUserId, cleanEmail, token))) {
      return res.status(403).json({ error: 'Invalid pending push verification token.' });
    }
    const found = await storage.findUserById(cleanUserId);
    if (!found || String(found.email || '').toLowerCase() !== cleanEmail || found.status !== 'pending') {
      return res.status(409).json({ error: 'Account is no longer waiting for approval.' });
    }
    const result = await storage.savePushSubscription({
      userId: found.id,
      subscription,
      userAgent: req.headers['user-agent'] || ''
    });
    return res.status(201).json(result);
  } catch (err) {
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/push/subscribe', requireAuth, async (req, res, next) => {
  try {
    const result = await storage.savePushSubscription({
      userId: req.user.id,
      subscription: req.body && req.body.subscription,
      userAgent: req.headers['user-agent'] || ''
    });
    res.status(201).json(result);
  } catch (err) {
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/push/unsubscribe', requireAuth, async (req, res, next) => {
  try {
    const removed = await storage.removePushSubscription({
      userId: req.user.id,
      endpoint: req.body && req.body.endpoint
    });
    res.json({ ok: true, removed });
  } catch (err) {
    next(err);
  }
});

app.post('/api/push/test', requireAuth, async (req, res) => {
  const result = await sendWebPushToUser(req.user.id, {
    kind: 'test',
    title: '🔔 Test Background Push · RDA L1 Portal',
    body: 'Background device push notifications are active for calls and messages!',
    tag: `test-${Date.now()}`,
    url: '/#messages'
  });
  res.json({ ok: true, ...result });
});

// Team Direct Messaging (Admin <-> Staff and Staff <-> Staff)
app.get('/api/messages/threads', requireAuth, async (req, res, next) => {
  try {
    const onlineIds = getOnlineUserIdSet();
    const typingIds = getTypingPartnersSetForUser(req.user.id);
    const rawThreads = await storage.listMessageThreads({ currentUser: req.user });
    const threads = rawThreads.map((t) => {
      const pid = String(t.partnerId || t.staffId || '');
      return {
        ...t,
        isOnline: onlineIds.has(pid),
        isTyping: typingIds.has(pid)
      };
    });
    const totalUnread = threads.reduce((sum, t) => sum + Number(t.unreadCount || 0), 0);
    res.json({ ok: true, threads, totalUnread });
  } catch (err) {
    next(err);
  }
});

app.post('/api/messages/typing/:partnerId', requireAuth, async (req, res, next) => {
  try {
    const partner = await storage.resolveConversationPartner(req.params.partnerId, req.user);
    if (!partner) {
      return res.status(404).json({ error: 'Recipient user not found.' });
    }
    const allowed = storage.checkChatAllowed(req.user, partner);
    if (!allowed.ok) {
      return res.status(403).json({ error: allowed.reason });
    }
    const isTyping = Boolean(req.body && req.body.isTyping);
    setTypingStatus(req.user.id, partner.id, isTyping);
    res.json({ ok: true, isTyping });
  } catch (err) {
    next(err);
  }
});

app.get('/api/messages/thread/:partnerId', requireAuth, async (req, res, next) => {
  try {
    const messages = await storage.getThreadMessages({
      partnerId: req.params.partnerId,
      currentUser: req.user
    });
    const partnerTyping = isUserTypingTo(req.params.partnerId, req.user.id);
    res.json({ ok: true, messages, partnerTyping });
  } catch (err) {
    if (err && err.code === 'NOT_FOUND') {
      return res.status(404).json({ error: err.message });
    }
    if (err && err.code === 'FORBIDDEN') {
      return res.status(403).json({ error: err.message });
    }
    return next(err);
  }
});

app.post('/api/messages/thread/:partnerId', requireAuth, async (req, res, next) => {
  try {
    const message = await storage.createMessage({
      partnerId: req.params.partnerId,
      senderUser: req.user,
      text: req.body && req.body.text,
      audioData: req.body && req.body.audioData,
      audioDuration: req.body && req.body.audioDuration,
      attachmentName: req.body && req.body.attachmentName,
      attachmentType: req.body && req.body.attachmentType,
      attachmentData: req.body && req.body.attachmentData,
      attachmentSize: req.body && req.body.attachmentSize
    });
    setTypingStatus(req.user.id, message.recipientId || req.params.partnerId, false);
    const senderLabel = (req.user && (req.user.fullName || req.user.email)) || 'Team Member';
    const previewBody = message.text
      ? message.text.slice(0, 140)
      : message.audioData
        ? '🎤 Sent you a voice message.'
        : message.attachmentData
          ? String(message.attachmentType || '').startsWith('image/')
            ? '📷 Sent you a photo.'
            : `📄 Sent a PDF${message.attachmentName ? `: ${message.attachmentName}` : '.'}`
          : 'Sent you a message.';
    sendWebPushToUser(message.recipientId || req.params.partnerId, {
      kind: 'message',
      title: `💬 Message from ${senderLabel}`,
      body: previewBody,
      tag: `msg-${req.user.id}`,
      partnerId: String(req.user.id),
      url: '/#messages'
    });
    res.status(201).json({ ok: true, message });
  } catch (err) {
    if (err && err.code === 'NOT_FOUND') {
      return res.status(404).json({ error: err.message });
    }
    if (err && err.code === 'FORBIDDEN') {
      return res.status(403).json({ error: err.message });
    }
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

app.delete('/api/messages/thread/:partnerId', requireAuth, async (req, res, next) => {
  try {
    const result = await storage.clearThreadMessages({
      partnerId: req.params.partnerId,
      currentUser: req.user
    });
    res.json({ ok: true, clearedCount: result.clearedCount });
  } catch (err) {
    if (err && err.code === 'NOT_FOUND') {
      return res.status(404).json({ error: err.message });
    }
    if (err && err.code === 'FORBIDDEN') {
      return res.status(403).json({ error: err.message });
    }
    return next(err);
  }
});

app.delete('/api/messages/:messageId', requireAuth, async (req, res, next) => {
  try {
    const result = await storage.deleteMessage({
      messageId: req.params.messageId,
      currentUser: req.user
    });
    res.json({ ok: true, id: result.id });
  } catch (err) {
    if (err && err.code === 'NOT_FOUND') {
      return res.status(404).json({ error: err.message });
    }
    if (err && err.code === 'FORBIDDEN') {
      return res.status(403).json({ error: err.message });
    }
    return next(err);
  }
});

app.get('/api/calls/history', requireAuth, async (req, res, next) => {
  try {
    const partnerId = String((req.query && req.query.partnerId) || '').trim();
    const calls = await storage.listCallHistory({
      currentUser: req.user,
      partnerId,
      limit: 200
    });
    return res.json({ ok: true, calls });
  } catch (err) {
    return next(err);
  }
});

app.delete('/api/calls/history', requireAuth, async (req, res, next) => {
  try {
    const partnerId = String((req.query && req.query.partnerId) || '').trim();
    const result = await storage.clearCallHistory({
      currentUser: req.user,
      partnerId
    });
    return res.json({ ok: true, clearedCount: result.clearedCount });
  } catch (err) {
    return next(err);
  }
});

app.delete('/api/calls/history/:callId', requireAuth, async (req, res, next) => {
  try {
    const result = await storage.deleteCallHistoryEntry({
      callId: req.params.callId,
      currentUser: req.user
    });
    return res.json({ ok: true, callId: result.callId });
  } catch (err) {
    if (err && err.code === 'NOT_FOUND') {
      return res.status(404).json({ error: err.message });
    }
    return next(err);
  }
});

// WebRTC Voice Call Signaling (respects chat permissions)
app.get('/api/calls/poll', requireAuth, (req, res) => {
  pruneCalls();
  const uid = String(req.user.id);
  const now = Date.now();
  let current = null;
  for (const call of activeCalls.values()) {
    if (call.caller.id !== uid && call.callee.id !== uid) continue;
    if (call.status !== 'ended') {
      current = call;
      break;
    }
    if (call.endedAt && now - call.endedAt <= 12000 && (!current || call.endedAt > current.endedAt)) {
      current = call;
    }
  }
  res.json({ ok: true, call: current ? sanitizeCallForUser(current, uid) : null });
});

app.post('/api/calls/start', requireAuth, async (req, res, next) => {
  try {
    pruneCalls();
    const { calleeId, offer } = req.body || {};
    if (!offer || typeof offer !== 'object' || !offer.sdp || !offer.type) {
      return res.status(400).json({ error: 'Valid WebRTC offer is required.' });
    }
    const partner = await storage.resolveConversationPartner(calleeId, req.user);
    if (!partner) {
      return res.status(404).json({ error: 'Recipient user not found.' });
    }
    const allowed = storage.checkChatAllowed(req.user, partner);
    if (!allowed.ok) {
      return res.status(403).json({ error: allowed.reason });
    }

    const myId = String(req.user.id);
    const partnerId = String(partner.id);
    for (const c of activeCalls.values()) {
      if (c.status === 'ended') continue;
      if (c.caller.id === myId || c.callee.id === myId) {
        return res.status(409).json({ error: 'You already have an ongoing call.' });
      }
      if (c.caller.id === partnerId || c.callee.id === partnerId) {
        return res.status(409).json({ error: `${partner.fullName || 'User'} is currently busy on another call.` });
      }
    }

    const call = {
      id: crypto.randomUUID(),
      status: 'ringing',
      caller: {
        id: myId,
        fullName: req.user.fullName || req.user.email || 'User',
        designation: req.user.designation || '',
        avatarUrl: req.user.avatarUrl || '',
        role: req.user.role || 'staff'
      },
      callee: {
        id: partnerId,
        fullName: partner.fullName || partner.email || 'User',
        designation: partner.designation || '',
        avatarUrl: partner.avatarUrl || '',
        role: partner.role || 'staff'
      },
      offer,
      answer: null,
      callerCandidates: [],
      calleeCandidates: [],
      createdAt: Date.now(),
      answeredAt: null,
      endedAt: null,
      endReason: ''
    };
    activeCalls.set(call.id, call);
    sendWebPushToUser(partnerId, {
      kind: 'call',
      title: `📞 Incoming Voice Call from ${call.caller.fullName}`,
      body: 'Click to open the portal and answer the call.',
      tag: `call-${call.id}`,
      requireInteraction: true,
      partnerId: myId,
      callId: call.id,
      url: '/#messages'
    });
    return res.status(201).json({ ok: true, call: sanitizeCallForUser(call, myId) });
  } catch (err) {
    return next(err);
  }
});

app.post('/api/calls/:callId/answer', requireAuth, (req, res) => {
  pruneCalls();
  const call = activeCalls.get(req.params.callId);
  if (!call) {
    return res.status(404).json({ error: 'Call session not found or expired.' });
  }
  if (call.callee.id !== String(req.user.id)) {
    return res.status(403).json({ error: 'Only the recipient can answer this call.' });
  }
  if (call.status !== 'ringing') {
    return res.status(409).json({ error: 'Call is no longer ringing.' });
  }
  const { answer } = req.body || {};
  if (!answer || typeof answer !== 'object' || !answer.sdp || !answer.type) {
    return res.status(400).json({ error: 'Valid WebRTC answer is required.' });
  }
  call.answer = answer;
  call.status = 'active';
  call.answeredAt = Date.now();
  return res.json({ ok: true, call: sanitizeCallForUser(call, req.user.id) });
});

app.post('/api/calls/:callId/candidate', requireAuth, (req, res) => {
  pruneCalls();
  const call = activeCalls.get(req.params.callId);
  if (!call) {
    return res.status(404).json({ error: 'Call session not found.' });
  }
  const uid = String(req.user.id);
  const isCaller = call.caller.id === uid;
  const isCallee = call.callee.id === uid;
  if (!isCaller && !isCallee) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const { candidate } = req.body || {};
  if (candidate && typeof candidate === 'object') {
    const list = isCaller ? call.callerCandidates : call.calleeCandidates;
    if (list.length < 100) list.push(candidate);
  }
  return res.json({ ok: true });
});

app.post('/api/calls/:callId/end', requireAuth, async (req, res) => {
  pruneCalls();
  const call = activeCalls.get(req.params.callId);
  if (!call) {
    return res.json({ ok: true });
  }
  const uid = String(req.user.id);
  if (call.caller.id !== uid && call.callee.id !== uid) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (call.status !== 'ended') {
    const reason = String((req.body && req.body.reason) || (call.status === 'ringing' && call.callee.id === uid ? 'declined' : 'ended'));
    call.status = 'ended';
    call.endReason = ['declined', 'missed', 'busy', 'ended'].includes(reason) ? reason : 'ended';
    call.endedAt = Date.now();
  }
  const savedCall = await persistCallHistory(call);
  return res.json({ ok: true, call: sanitizeCallForUser(call, uid), callLog: savedCall });
});

// CIDA Profile Lookup (Auto-fill non-changing company details across contracts)
app.get('/api/contractors/cida-profiles', requireAuth, requirePermission('canRead'), async (req, res) => {
  try {
    const profiles = await storage.listKnownCidaProfiles();
    res.json({ profiles });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/contractors/lookup-cida', requireAuth, requirePermission('canRead'), async (req, res) => {
  try {
    const cida = String((req.query && req.query.cida) || '').trim();
    if (!cida) return res.json({ found: false, profile: null });
    const profile = await storage.lookupContractorByCida(cida);
    res.json({ found: Boolean(profile), profile });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Contracts API
app.get('/api/contracts', requireAuth, requirePermission('canRead'), async (req, res) => {
  try {
    const contracts = await storage.listContracts();
    res.json({ contracts, storage: storage.getStatus() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/contracts/:contractId', requireAuth, requirePermission('canRead'), async (req, res) => {
  try {
    const contract = await storage.getContract(req.params.contractId);
    if (!contract) return res.status(404).json({ error: 'Contract not found' });
    res.json({ contract });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/contracts', requireAuth, requirePermission('canCreate'), async (req, res) => {
  try {
    const created = await storage.createContract(req.body || {}, req.user);
    await safeRecordActivity({
      type: 'contract_created',
      actorUser: req.user,
      title: 'New Contract Created',
      message: `${formatActorLabel(req.user)} created Contract ${created.contractNumber}${created.project ? ` — ${created.project}` : ''}.`,
      action: { type: 'contract', contractId: created.id }
    });
    res.status(201).json({ contract: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/contracts/:contractId', requireAuth, requirePermission('canEdit'), async (req, res) => {
  try {
    const contract = await storage.updateContract(req.params.contractId, req.body || {}, req.user);
    if (!contract) return res.status(404).json({ error: 'Contract not found' });
    const contractors = await storage.listContractors(req.params.contractId);
    res.json({ contract, contractors });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/contracts/:contractId', requireAuth, requirePermission('canDelete'), async (req, res) => {
  try {
    const ok = await storage.deleteContract(req.params.contractId, req.user);
    if (!ok) return res.status(404).json({ error: 'Contract not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Contractors API (scoped per Contract)
app.get('/api/contracts/:contractId/contractors', requireAuth, requirePermission('canRead'), async (req, res) => {
  try {
    const contract = await storage.getContract(req.params.contractId);
    if (!contract) return res.status(404).json({ error: 'Contract not found' });
    const contractors = await storage.listContractors(req.params.contractId);
    res.json({ contract, contractors, storage: storage.getStatus() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/contracts/:contractId/contractors/:id', requireAuth, requirePermission('canRead'), async (req, res) => {
  try {
    const contractor = await storage.getContractor(req.params.contractId, req.params.id);
    if (!contractor) return res.status(404).json({ error: 'Contractor not found' });
    res.json({ contractor });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/contracts/:contractId/contractors', requireAuth, requirePermission('canCreate'), async (req, res) => {
  try {
    const created = await storage.createContractor(req.params.contractId, req.body || {}, req.user);
    const contract = await storage.getContract(req.params.contractId);
    const contractLabel = contract ? ` under Contract ${contract.contractNumber}` : '';
    await safeRecordActivity({
      type: 'contractor_created',
      actorUser: req.user,
      title: 'New Contractor Added',
      message: `${formatActorLabel(req.user)} added Contractor ${created.bidderName}${created.cidaRegNo ? ` (${created.cidaRegNo})` : ''}${contractLabel}.`,
      action: { type: 'contractor', contractId: req.params.contractId, contractorId: created.id }
    });
    res.status(201).json({ contractor: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/contracts/:contractId/contractors/:id', requireAuth, requirePermission('canEdit'), async (req, res) => {
  try {
    const updated = await storage.updateContractor(req.params.contractId, req.params.id, req.body || {}, req.user);
    if (!updated) return res.status(404).json({ error: 'Contractor not found' });
    res.json({ contractor: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/contracts/:contractId/contractors/:id', requireAuth, requirePermission('canDelete'), async (req, res) => {
  try {
    const ok = await storage.deleteContractor(req.params.contractId, req.params.id, req.user);
    if (!ok) return res.status(404).json({ error: 'Contractor not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Contractor Supporting Documents / PDF Attachments API
app.get('/api/contracts/:contractId/contractors/:id/documents', requireAuth, requirePermission('canRead'), async (req, res) => {
  try {
    const documents = await storage.listContractorDocuments(req.params.contractId, req.params.id);
    if (documents === null) return res.status(404).json({ error: 'Contractor not found' });
    res.json({ ok: true, documents });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/contracts/:contractId/contractors/:id/documents/:docId', requireAuth, requirePermission('canRead'), async (req, res) => {
  try {
    const document = await storage.getContractorDocument(
      req.params.contractId,
      req.params.id,
      req.params.docId
    );
    if (!document) return res.status(404).json({ error: 'Document not found' });
    res.json({ ok: true, document });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/contracts/:contractId/contractors/:id/documents', requireAuth, async (req, res) => {
  try {
    const isAdmin = Boolean(req.user && req.user.role === 'admin');
    const perms = (req.user && req.user.permissions) || {};
    if (!isAdmin && !perms.canCreate && !perms.canEdit) {
      return res.status(403).json({ error: 'Add or Edit permission required to upload contractor documents.' });
    }
    const document = await storage.createContractorDocument(
      req.params.contractId,
      req.params.id,
      req.body || {},
      req.user
    );
    res.status(201).json({ ok: true, document });
  } catch (err) {
    if (err && err.code === 'NOT_FOUND') {
      return res.status(404).json({ error: err.message });
    }
    if (err && err.code === 'VALIDATION') {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/contracts/:contractId/contractors/:id/documents/:docId', requireAuth, requirePermission('canDelete'), async (req, res) => {
  try {
    const ok = await storage.deleteContractorDocument(
      req.params.contractId,
      req.params.id,
      req.params.docId,
      req.user
    );
    if (!ok) return res.status(404).json({ error: 'Document not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/contracts/:contractId/contractors/:id/documents/:docId/compare', requireAuth, requirePermission('canRead'), async (req, res) => {
  try {
    const document = await storage.recompareContractorDocument(
      req.params.contractId,
      req.params.id,
      req.params.docId
    );
    if (!document) return res.status(404).json({ error: 'Document not found' });
    res.json({ ok: true, document });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function start() {
  const status = await storage.initStorage();
  try {
    await ensureWebPushConfigured();
  } catch (err) {
    console.warn('Web Push VAPID initialization warning:', err.message);
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`L1 Evaluation Form Portal running on http://localhost:${PORT} [${status.connectionLabel}]`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
