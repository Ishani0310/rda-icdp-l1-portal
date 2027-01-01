const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Contractor = require('../models/Contractor');
const ContractorDocument = require('../models/ContractorDocument');
const ContractorProfile = require('../models/ContractorProfile');
const ContractConfig = require('../models/ContractConfig');
const User = require('../models/User');
const Message = require('../models/Message');
const CallLog = require('../models/CallLog');
const ActivityLog = require('../models/ActivityLog');
const AuditTrail = require('../models/AuditTrail');
const PushConfig = require('../models/PushConfig');
const PushSubscription = require('../models/PushSubscription');
const webpush = require('web-push');
const L1Schema = require('../public/l1-schema');
const ocr = require('./ocr');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');
const LOCAL_CONTRACTORS_FILE = path.join(DATA_DIR, 'contractors.json');
const LOCAL_CONTRACTS_FILE = path.join(DATA_DIR, 'contracts.json');
const LOCAL_PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');
const LOCAL_USERS_FILE = path.join(DATA_DIR, 'users.json');
const LOCAL_MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const LOCAL_CALLS_FILE = path.join(DATA_DIR, 'calls.json');
const LOCAL_ACTIVITY_FILE = path.join(DATA_DIR, 'activity.json');
const LOCAL_AUDIT_FILE = path.join(DATA_DIR, 'audit-trail.json');
const LOCAL_DOCUMENTS_FILE = path.join(DATA_DIR, 'documents.json');
const LOCAL_PUSH_FILE = path.join(DATA_DIR, 'push.json');

let mode = 'local-json';
let connectionLabel = 'Local File Storage (data/contracts.json & data/contractors.json)';

function getMongoUri() {
  return (
    process.env.MONGODB_URI ||
    process.env.MONGO_URL ||
    process.env.DATABASE_URL ||
    ''
  ).trim();
}

function ensureLocalFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LOCAL_CONTRACTS_FILE)) {
    fs.writeFileSync(LOCAL_CONTRACTS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(LOCAL_CONTRACTORS_FILE)) {
    fs.writeFileSync(LOCAL_CONTRACTORS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(LOCAL_PROFILES_FILE)) {
    fs.writeFileSync(LOCAL_PROFILES_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(LOCAL_USERS_FILE)) {
    fs.writeFileSync(LOCAL_USERS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(LOCAL_MESSAGES_FILE)) {
    fs.writeFileSync(LOCAL_MESSAGES_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(LOCAL_CALLS_FILE)) {
    fs.writeFileSync(LOCAL_CALLS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(LOCAL_ACTIVITY_FILE)) {
    fs.writeFileSync(LOCAL_ACTIVITY_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(LOCAL_AUDIT_FILE)) {
    fs.writeFileSync(LOCAL_AUDIT_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(LOCAL_DOCUMENTS_FILE)) {
    fs.writeFileSync(LOCAL_DOCUMENTS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(LOCAL_PUSH_FILE)) {
    fs.writeFileSync(LOCAL_PUSH_FILE, JSON.stringify({ vapid: null, subscriptions: [] }, null, 2), 'utf8');
  }
}

function readLocalPush() {
  ensureLocalFiles();
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_PUSH_FILE, 'utf8'));
    return {
      vapid: parsed && parsed.vapid ? parsed.vapid : null,
      subscriptions: Array.isArray(parsed && parsed.subscriptions) ? parsed.subscriptions : []
    };
  } catch {
    return { vapid: null, subscriptions: [] };
  }
}

function writeLocalPush(data) {
  ensureLocalFiles();
  fs.writeFileSync(
    LOCAL_PUSH_FILE,
    JSON.stringify({ vapid: data.vapid || null, subscriptions: data.subscriptions || [] }, null, 2),
    'utf8'
  );
}

function readLocalActivity() {
  ensureLocalFiles();
  return JSON.parse(fs.readFileSync(LOCAL_ACTIVITY_FILE, 'utf8'));
}

function writeLocalActivity(list) {
  ensureLocalFiles();
  fs.writeFileSync(LOCAL_ACTIVITY_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function readLocalAuditTrail() {
  ensureLocalFiles();
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_AUDIT_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalAuditTrail(list) {
  ensureLocalFiles();
  fs.writeFileSync(LOCAL_AUDIT_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function readLocalDocuments() {
  ensureLocalFiles();
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_DOCUMENTS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalDocuments(list) {
  ensureLocalFiles();
  fs.writeFileSync(LOCAL_DOCUMENTS_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function formatAuditFieldVal(field, val) {
  if (val === null || val === undefined || val === '') return '—';
  if (field && field.type === 'number') {
    const n = L1Schema.toNum(val);
    if (n !== null) {
      return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
  }
  if (field && field.type === 'date') {
    return L1Schema.formatDateDMY(val) || String(val);
  }
  return String(val);
}

function comparableAuditVal(field, val) {
  if (val === null || val === undefined || val === '') return '';
  if (field && field.type === 'number') {
    const n = L1Schema.toNum(val);
    return n !== null ? String(n) : String(val).trim();
  }
  if (field && field.type === 'date') {
    return L1Schema.normalizeDateInput(val) || String(val).trim();
  }
  return String(val).trim();
}

function diffContractFields(prev = {}, next = {}) {
  const prevReqs = prev.requirements || {};
  const nextReqs = next.requirements || {};
  const changes = [];
  for (const f of L1Schema.CONFIG_FIELDS) {
    const oldRaw = f.reqKey ? prevReqs[f.reqKey] : prev[f.key];
    const newRaw = f.reqKey ? nextReqs[f.reqKey] : next[f.key];
    if (comparableAuditVal(f, oldRaw) !== comparableAuditVal(f, newRaw)) {
      changes.push({
        fieldKey: f.reqKey ? `requirements.${f.reqKey}` : f.key,
        row: null,
        label: f.label,
        oldValue: formatAuditFieldVal(f, oldRaw),
        newValue: formatAuditFieldVal(f, newRaw)
      });
    }
  }
  return changes;
}

function diffContractorFields(prev = {}, next = {}) {
  const changes = [];
  const prevComments = prev.comments && typeof prev.comments === 'object' ? prev.comments : {};
  const nextComments = next.comments && typeof next.comments === 'object' ? next.comments : {};
  const prevFlags = prev.flags && typeof prev.flags === 'object' ? prev.flags : {};
  const nextFlags = next.flags && typeof next.flags === 'object' ? next.flags : {};

  for (const sec of L1Schema.SECTIONS) {
    for (const f of sec.fields) {
      if (f.type !== 'computed') {
        const oldRaw = prev[f.key];
        const newRaw = next[f.key];
        if (comparableAuditVal(f, oldRaw) !== comparableAuditVal(f, newRaw)) {
          changes.push({
            fieldKey: f.key,
            row: f.row || null,
            label: f.label,
            oldValue: formatAuditFieldVal(f, oldRaw),
            newValue: formatAuditFieldVal(f, newRaw)
          });
        }
      }
      const oldComment = String(prevComments[f.key] || '').trim();
      const newComment = String(nextComments[f.key] || '').trim();
      if (oldComment !== newComment) {
        changes.push({
          fieldKey: `comments.${f.key}`,
          row: f.row || null,
          label: `Note — ${f.label}`,
          oldValue: oldComment || '—',
          newValue: newComment || '—'
        });
      }
      const oldFlag = String(prevFlags[f.key] || 'normal').trim() || 'normal';
      const newFlag = String(nextFlags[f.key] || 'normal').trim() || 'normal';
      if (oldFlag !== newFlag) {
        changes.push({
          fieldKey: `flags.${f.key}`,
          row: f.row || null,
          label: `Flag — ${f.label}`,
          oldValue: oldFlag,
          newValue: newFlag
        });
      }
    }
  }
  return changes;
}

function normalizeAuditEntry(doc) {
  const plain = normalizeDoc(doc);
  return {
    id: plain.id,
    entityType: plain.entityType || 'contractor',
    action: plain.action || 'update',
    entityId: String(plain.entityId || ''),
    entityLabel: plain.entityLabel || '',
    contractId: String(plain.contractId || ''),
    contractNumber: plain.contractNumber || '',
    actorId: String(plain.actorId || ''),
    actorName: plain.actorName || '',
    actorEmail: plain.actorEmail || '',
    actorRole: plain.actorRole || 'staff',
    summary: plain.summary || '',
    changes: Array.isArray(plain.changes)
      ? plain.changes.map((c) => ({
          fieldKey: String(c.fieldKey || ''),
          row: c.row !== null && c.row !== undefined ? Number(c.row) : null,
          label: String(c.label || ''),
          oldValue: String(c.oldValue || '—'),
          newValue: String(c.newValue || '—')
        }))
      : [],
    createdAt: plain.createdAt || null
  };
}

async function recordAuditTrail({
  entityType,
  action,
  entityId = '',
  entityLabel = '',
  contractId = '',
  contractNumber = '',
  actorUser = null,
  summary = '',
  changes = []
}) {
  try {
    const actor = normalizeActor(actorUser) || {};
    const payload = {
      entityType,
      action,
      entityId: String(entityId || ''),
      entityLabel: String(entityLabel || ''),
      contractId: String(contractId || ''),
      contractNumber: String(contractNumber || ''),
      actorId: actor.id || '',
      actorName: actor.fullName || actor.email || 'System',
      actorEmail: actor.email || '',
      actorRole: actor.role || 'staff',
      summary: String(summary || ''),
      changes: Array.isArray(changes) ? changes : []
    };
    if (mode === 'mongodb') {
      const created = await AuditTrail.create(payload);
      return normalizeAuditEntry(created);
    }
    const all = readLocalAuditTrail();
    const item = {
      id: crypto.randomUUID(),
      ...payload,
      createdAt: new Date().toISOString()
    };
    all.unshift(item);
    if (all.length > 1000) all.length = 1000;
    writeLocalAuditTrail(all);
    return normalizeAuditEntry(item);
  } catch (err) {
    console.error('Audit trail write failed:', err.message);
    return null;
  }
}

async function listAuditTrail({ entityType = '', action = '', search = '', limit = 250 } = {}) {
  const maxLimit = Math.max(1, Math.min(500, Number(limit) || 250));
  const cleanType = ['contract', 'contractor'].includes(String(entityType)) ? String(entityType) : '';
  const cleanAction = ['create', 'update', 'delete'].includes(String(action)) ? String(action) : '';
  const q = String(search || '').trim().toLowerCase();

  let entries;
  if (mode === 'mongodb') {
    const query = {};
    if (cleanType) query.entityType = cleanType;
    if (cleanAction) query.action = cleanAction;
    const docs = await AuditTrail.find(query).sort({ createdAt: -1 }).limit(q ? 500 : maxLimit);
    entries = docs.map(normalizeAuditEntry);
  } else {
    entries = readLocalAuditTrail()
      .map(normalizeAuditEntry)
      .filter((e) => (!cleanType || e.entityType === cleanType) && (!cleanAction || e.action === cleanAction))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  if (q) {
    entries = entries.filter((e) => {
      const base = `${e.actorName} ${e.actorEmail} ${e.contractNumber} ${e.entityLabel} ${e.summary}`.toLowerCase();
      if (base.includes(q)) return true;
      return (e.changes || []).some((ch) =>
        `${ch.label} ${ch.oldValue} ${ch.newValue}`.toLowerCase().includes(q)
      );
    });
  }

  return entries.slice(0, maxLimit);
}

function readLocalMessages() {
  ensureLocalFiles();
  return JSON.parse(fs.readFileSync(LOCAL_MESSAGES_FILE, 'utf8'));
}

function writeLocalMessages(list) {
  ensureLocalFiles();
  fs.writeFileSync(LOCAL_MESSAGES_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function readLocalCalls() {
  ensureLocalFiles();
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_CALLS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalCalls(list) {
  ensureLocalFiles();
  fs.writeFileSync(LOCAL_CALLS_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function readLocalContracts() {
  ensureLocalFiles();
  return JSON.parse(fs.readFileSync(LOCAL_CONTRACTS_FILE, 'utf8'));
}

function writeLocalContracts(list) {
  ensureLocalFiles();
  fs.writeFileSync(LOCAL_CONTRACTS_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function readLocalContractors() {
  ensureLocalFiles();
  return JSON.parse(fs.readFileSync(LOCAL_CONTRACTORS_FILE, 'utf8'));
}

function writeLocalContractors(list) {
  ensureLocalFiles();
  fs.writeFileSync(LOCAL_CONTRACTORS_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function readLocalProfiles() {
  ensureLocalFiles();
  return JSON.parse(fs.readFileSync(LOCAL_PROFILES_FILE, 'utf8'));
}

function writeLocalProfiles(list) {
  ensureLocalFiles();
  fs.writeFileSync(LOCAL_PROFILES_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function readLocalUsers() {
  ensureLocalFiles();
  return JSON.parse(fs.readFileSync(LOCAL_USERS_FILE, 'utf8'));
}

function writeLocalUsers(list) {
  ensureLocalFiles();
  fs.writeFileSync(LOCAL_USERS_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

const RECOVERY_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const RESET_CODE_TTL_MS = 15 * 60 * 1000;
const RESET_LOCKOUT_MS = 15 * 60 * 1000;
const MAX_RESET_ATTEMPTS = 5;

function generateFormattedCode(groups = 4, groupLen = 4) {
  const parts = [];
  for (let g = 0; g < groups; g += 1) {
    let chunk = '';
    for (let i = 0; i < groupLen; i += 1) {
      chunk += RECOVERY_ALPHABET[crypto.randomInt(0, RECOVERY_ALPHABET.length)];
    }
    parts.push(chunk);
  }
  return parts.join('-');
}

function normalizeSecretCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function timingSafeCodeEqual(a, b) {
  const bufA = crypto.createHash('sha256').update(String(a || '')).digest();
  const bufB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function emptyPasswordResetState() {
  return {
    status: 'none',
    requestedAt: null,
    requestedNote: '',
    codeHash: '',
    codeExpiresAt: null,
    codeIssuedAt: null,
    codeAttempts: 0,
    failedRecoveryAttempts: 0,
    lockedUntil: null
  };
}

function normalizePermissions(raw, role = 'staff') {
  if (role === 'admin') {
    return {
      canRead: true,
      canCreate: true,
      canEdit: true,
      canDelete: true,
      canMessageAdmin: true,
      canMessageStaff: true
    };
  }
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    canRead: src.canRead !== undefined ? Boolean(src.canRead) : true,
    canCreate: src.canCreate !== undefined ? Boolean(src.canCreate) : true,
    canEdit: src.canEdit !== undefined ? Boolean(src.canEdit) : true,
    canDelete: src.canDelete !== undefined ? Boolean(src.canDelete) : false,
    canMessageAdmin: src.canMessageAdmin !== undefined ? Boolean(src.canMessageAdmin) : true,
    canMessageStaff: src.canMessageStaff !== undefined ? Boolean(src.canMessageStaff) : true
  };
}

function toPublicUser(doc) {
  const plain = normalizeDoc(doc);
  const role = plain.role || 'staff';
  const reset = plain.passwordReset && typeof plain.passwordReset === 'object' ? plain.passwordReset : {};
  return {
    id: plain.id,
    fullName: plain.fullName || '',
    email: plain.email || '',
    designation: plain.designation || '',
    avatarUrl: plain.avatarUrl || '',
    role,
    status: plain.status || 'pending',
    permissions: normalizePermissions(plain.permissions, role),
    hasRecoveryKey: Boolean(plain.recoveryKeyHash),
    recoveryKeyUpdatedAt: plain.recoveryKeyUpdatedAt || null,
    passwordChangedAt: plain.passwordChangedAt || null,
    passwordResetStatus: reset.status || 'none',
    passwordResetRequestedAt: reset.requestedAt || null,
    passwordResetRequestedNote: reset.requestedNote || '',
    passwordResetExpiresAt: reset.codeExpiresAt || null,
    createdAt: plain.createdAt || null,
    updatedAt: plain.updatedAt || null
  };
}

function normalizeDoc(doc) {
  const plain = doc && typeof doc.toObject === 'function' ? doc.toObject({ flattenMaps: true }) : { ...doc };
  plain.id = String(plain._id || plain.id);
  return plain;
}

function normalizeActor(actorUser) {
  if (!actorUser || typeof actorUser !== 'object') return null;
  const fullName = String(actorUser.fullName || '').trim();
  const email = String(actorUser.email || '').trim().toLowerCase();
  const role = String(actorUser.role || '').trim();
  const id = String(actorUser.id || '').trim();
  if (!fullName && !email && !id) return null;
  return { id, fullName, email, role };
}

function normalizeContract(doc) {
  const plain = normalizeDoc(doc);
  return {
    id: plain.id,
    contractNumber: plain.contractNumber || '',
    project: plain.project || '',
    roadTitle: plain.roadTitle || '',
    sheetTitle: plain.sheetTitle || 'RESPONSIVENESS CHECK (L1)',
    createdBy: normalizeActor(plain.createdBy),
    requirements: Object.assign({}, L1Schema.DEFAULT_CONFIG.requirements, plain.requirements || {}),
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt
  };
}

function sanitizeContractPayload(body) {
  const src = body && typeof body === 'object' ? body : {};
  const contractNumber = src.contractNumber ? String(src.contractNumber).trim() : '';
  if (!contractNumber) {
    throw new Error('Contract Number is required.');
  }

  const srcReqs = src.requirements && typeof src.requirements === 'object' ? src.requirements : {};
  const requirements = {};

  for (const f of L1Schema.CONFIG_FIELDS) {
    if (!f.reqKey) continue;
    if (f.type === 'number') {
      requirements[f.reqKey] = L1Schema.toNum(srcReqs[f.reqKey]);
    } else {
      requirements[f.reqKey] = srcReqs[f.reqKey] ? String(srcReqs[f.reqKey]).trim() : '';
    }
  }

  return {
    contractNumber,
    project: src.project ? String(src.project).trim() : '',
    roadTitle: src.roadTitle ? String(src.roadTitle).trim() : '',
    sheetTitle: src.sheetTitle ? String(src.sheetTitle).trim() : 'RESPONSIVENESS CHECK (L1)',
    requirements
  };
}

function sanitizeContractorPayload(body, contractId) {
  const allowedKeys = new Set(['cidaRegNo', 'bidderName', 'remarks', 'comments', 'flags']);
  const numericKeys = new Set();

  for (const sec of L1Schema.SECTIONS) {
    for (const f of sec.fields) {
      if (f.type !== 'computed') {
        allowedKeys.add(f.key);
        if (f.type === 'number') numericKeys.add(f.key);
      }
    }
  }

  const clean = { contractId: String(contractId) };
  for (const key of allowedKeys) {
    if (!(key in body)) continue;
    if (key === 'comments' || key === 'flags') {
      const obj = body[key] && typeof body[key] === 'object' ? body[key] : {};
      const mapped = {};
      for (const [k, v] of Object.entries(obj)) {
        if (v !== null && v !== undefined && String(v).trim() !== '') {
          mapped[k] = String(v).trim();
        }
      }
      clean[key] = mapped;
    } else if (numericKeys.has(key)) {
      clean[key] = L1Schema.toNum(body[key]);
    } else {
      clean[key] = body[key] === null || body[key] === undefined ? '' : String(body[key]);
    }
  }

  if (!clean.cidaRegNo || !clean.cidaRegNo.trim()) {
    throw new Error('ICTAD / CIDA Reg No. is required.');
  }
  clean.cidaRegNo = clean.cidaRegNo.trim();

  if (!clean.bidderName || !clean.bidderName.trim()) {
    throw new Error('Bidder / Contractor Name is required.');
  }
  clean.bidderName = clean.bidderName.trim();
  return clean;
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasDatabaseInUri(uri) {
  const withoutScheme = String(uri).replace(/^mongodb(\+srv)?:\/\//i, '');
  const slashIdx = withoutScheme.indexOf('/');
  if (slashIdx === -1) return false;
  const afterSlash = withoutScheme.slice(slashIdx + 1).split('?')[0].trim();
  return afterSlash.length > 0;
}

async function initStorage() {
  const uri = getMongoUri();
  if (!uri) {
    ensureLocalFiles();
    mode = 'local-json';
    connectionLabel = 'Local File Storage (connect MongoDB via MONGO_URL on Railway)';
    return { mode, connectionLabel };
  }

  try {
    const connectOpts = { serverSelectionTimeoutMS: 8000 };
    const envDbName = (process.env.MONGODB_DB_NAME || '').trim();
    if (envDbName) {
      connectOpts.dbName = envDbName;
    } else if (!hasDatabaseInUri(uri)) {
      connectOpts.dbName = 'rda_icdp_l1';
    }

    await mongoose.connect(uri, connectOpts);
    mode = 'mongodb';
    connectionLabel = `MongoDB Connected (${mongoose.connection.name})`;
    await Contractor.collection.dropIndex('contractId_1_contractorNumber_1').catch(() => {});
  } catch (err) {
    console.error('MongoDB connection failed, falling back to local JSON storage:', err.message);
    ensureLocalFiles();
    mode = 'local-json';
    connectionLabel = 'Local File Storage (MongoDB unreachable)';
  }

  return { mode, connectionLabel };
}

async function listContracts() {
  if (mode === 'mongodb') {
    const [contracts, contractors] = await Promise.all([
      ContractConfig.find().sort({ createdAt: 1 }),
      Contractor.find({}, { contractId: 1, qualification: 1 })
    ]);
    const counts = new Map();
    for (const c of contractors) {
      const cid = String(c.contractId);
      const entry = counts.get(cid) || { total: 0, responsive: 0 };
      entry.total += 1;
      if (c.qualification === 'Responsive') entry.responsive += 1;
      counts.set(cid, entry);
    }
    return contracts.map((doc) => {
      const normalized = normalizeContract(doc);
      const stats = counts.get(normalized.id) || { total: 0, responsive: 0 };
      return { ...normalized, contractorCount: stats.total, responsiveCount: stats.responsive };
    });
  }

  const contracts = readLocalContracts().map(normalizeContract);
  const contractors = readLocalContractors();
  const counts = new Map();
  for (const c of contractors) {
    const cid = String(c.contractId);
    const entry = counts.get(cid) || { total: 0, responsive: 0 };
    entry.total += 1;
    if (c.qualification === 'Responsive') entry.responsive += 1;
    counts.set(cid, entry);
  }
  return contracts.map((cfg) => {
    const stats = counts.get(cfg.id) || { total: 0, responsive: 0 };
    return { ...cfg, contractorCount: stats.total, responsiveCount: stats.responsive };
  });
}

async function getContract(contractId) {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(contractId)) return null;
    const doc = await ContractConfig.findById(contractId);
    return doc ? normalizeContract(doc) : null;
  }
  const found = readLocalContracts().find((c) => String(c.id || c._id) === String(contractId));
  return found ? normalizeContract(found) : null;
}

async function createContract(body, actorUser = null) {
  const payload = sanitizeContractPayload(body);
  const createdBy = normalizeActor(actorUser);
  if (createdBy) payload.createdBy = createdBy;
  let result;
  if (mode === 'mongodb') {
    const dup = await ContractConfig.findOne({ contractNumber: payload.contractNumber });
    if (dup) throw new Error(`Contract Number "${payload.contractNumber}" already exists.`);
    const created = await ContractConfig.create(payload);
    result = { ...normalizeContract(created), contractorCount: 0, responsiveCount: 0 };
  } else {
    const list = readLocalContracts();
    if (list.some((c) => String(c.contractNumber || '').toLowerCase() === payload.contractNumber.toLowerCase())) {
      throw new Error(`Contract Number "${payload.contractNumber}" already exists.`);
    }
    const now = new Date().toISOString();
    const item = { id: crypto.randomUUID(), ...payload, createdAt: now, updatedAt: now };
    list.push(item);
    writeLocalContracts(list);
    result = { ...normalizeContract(item), contractorCount: 0, responsiveCount: 0 };
  }

  await recordAuditTrail({
    entityType: 'contract',
    action: 'create',
    entityId: result.id,
    entityLabel: result.contractNumber,
    contractId: result.id,
    contractNumber: result.contractNumber,
    actorUser,
    summary: `Created Contract ${result.contractNumber}${result.project ? ` — ${result.project}` : ''}`,
    changes: [
      { fieldKey: 'contractNumber', row: null, label: 'Contract Number', oldValue: '—', newValue: result.contractNumber },
      ...(result.project
        ? [{ fieldKey: 'project', row: null, label: 'Project Name', oldValue: '—', newValue: result.project }]
        : [])
    ]
  });
  return result;
}

async function updateContract(contractId, body, actorUser = null) {
  const prev = await getContract(contractId);
  if (!prev) return null;

  const payload = sanitizeContractPayload(body);
  let next;
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(contractId)) return null;
    const dup = await ContractConfig.findOne({
      contractNumber: payload.contractNumber,
      _id: { $ne: contractId }
    });
    if (dup) throw new Error(`Contract Number "${payload.contractNumber}" already exists.`);
    const updated = await ContractConfig.findByIdAndUpdate(contractId, payload, { new: true, runValidators: true });
    next = updated ? normalizeContract(updated) : null;
  } else {
    const list = readLocalContracts();
    const idx = list.findIndex((c) => String(c.id || c._id) === String(contractId));
    if (idx === -1) return null;
    const dup = list.some(
      (c, i) => i !== idx && String(c.contractNumber || '').toLowerCase() === payload.contractNumber.toLowerCase()
    );
    if (dup) throw new Error(`Contract Number "${payload.contractNumber}" already exists.`);
    list[idx] = {
      ...list[idx],
      ...payload,
      id: list[idx].id || list[idx]._id,
      updatedAt: new Date().toISOString()
    };
    writeLocalContracts(list);
    next = normalizeContract(list[idx]);
  }

  if (next) {
    const changes = diffContractFields(prev, next);
    if (changes.length > 0) {
      await recordAuditTrail({
        entityType: 'contract',
        action: 'update',
        entityId: next.id,
        entityLabel: next.contractNumber,
        contractId: next.id,
        contractNumber: next.contractNumber,
        actorUser,
        summary: `Updated ${changes.length} field(s) on Contract ${next.contractNumber}`,
        changes
      });
    }
  }
  return next;
}

async function deleteContract(contractId, actorUser = null) {
  const prev = await getContract(contractId);
  if (!prev) return false;
  const prevContractors = (await listContractors(contractId)) || [];

  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(contractId)) return false;
    const deleted = await ContractConfig.findByIdAndDelete(contractId);
    if (!deleted) return false;
    await Promise.all([
      Contractor.deleteMany({ contractId: String(contractId) }),
      ContractorDocument.deleteMany({ contractId: String(contractId) })
    ]);
  } else {
    const contracts = readLocalContracts();
    const nextContracts = contracts.filter((c) => String(c.id || c._id) !== String(contractId));
    if (nextContracts.length === contracts.length) return false;
    writeLocalContracts(nextContracts);

    const contractors = readLocalContractors();
    writeLocalContractors(contractors.filter((c) => String(c.contractId) !== String(contractId)));
    const docs = readLocalDocuments();
    writeLocalDocuments(docs.filter((d) => String(d.contractId) !== String(contractId)));
  }

  await recordAuditTrail({
    entityType: 'contract',
    action: 'delete',
    entityId: prev.id,
    entityLabel: prev.contractNumber,
    contractId: prev.id,
    contractNumber: prev.contractNumber,
    actorUser,
    summary: `Deleted Contract ${prev.contractNumber} (${prevContractors.length} contractor entry(s) removed)`,
    changes: [
      { fieldKey: 'contractNumber', row: null, label: 'Contract Number', oldValue: prev.contractNumber, newValue: 'Deleted' },
      ...(prev.project
        ? [{ fieldKey: 'project', row: null, label: 'Project Name', oldValue: prev.project, newValue: 'Deleted' }]
        : []),
      {
        fieldKey: 'contractorCount',
        row: null,
        label: 'Removed Contractor Records',
        oldValue: String(prevContractors.length),
        newValue: '0'
      }
    ]
  });
  return true;
}

async function listContractors(contractId) {
  const contract = await getContract(contractId);
  if (!contract) return null;

  let rawList;
  const docCountMap = new Map();
  if (mode === 'mongodb') {
    const [docs, docCounts] = await Promise.all([
      Contractor.find({ contractId: String(contractId) }).sort({ createdAt: 1 }),
      ContractorDocument.aggregate([
        { $match: { contractId: String(contractId) } },
        { $group: { _id: '$contractorId', count: { $sum: 1 } } }
      ])
    ]);
    rawList = docs.map(normalizeDoc);
    for (const row of docCounts) {
      if (row && row._id) docCountMap.set(String(row._id), Number(row.count || 0));
    }
  } else {
    rawList = readLocalContractors()
      .filter((c) => String(c.contractId) === String(contractId))
      .map(normalizeDoc);
    for (const d of readLocalDocuments()) {
      if (String(d.contractId) === String(contractId) && d.contractorId) {
        const key = String(d.contractorId);
        docCountMap.set(key, (docCountMap.get(key) || 0) + 1);
      }
    }
  }
  const ranked = L1Schema.assignRanks(rawList, contract);
  return ranked.map((c) => ({
    ...c,
    documentCount: docCountMap.get(String(c.id || c._id)) || 0
  }));
}

async function getContractor(contractId, id) {
  const all = await listContractors(contractId);
  if (!all) return null;
  return all.find((c) => c.id === String(id)) || null;
}

async function createContractor(contractId, body, actorUser = null) {
  const contract = await getContract(contractId);
  if (!contract) throw new Error('Contract not found.');

  const payload = sanitizeContractorPayload(body, contractId);
  const createdBy = normalizeActor(actorUser);
  if (createdBy) payload.createdBy = createdBy;
  let result;
  if (mode === 'mongodb') {
    const dup = await Contractor.findOne({
      contractId: String(contractId),
      cidaRegNo: new RegExp(`^${escapeRegex(payload.cidaRegNo)}$`, 'i')
    });
    if (dup) {
      throw new Error(`ICTAD / CIDA Reg No. "${payload.cidaRegNo}" already exists in this contract.`);
    }
    const created = await Contractor.create(payload);
    await upsertCidaProfile(payload, contract.contractNumber);
    result = await getContractor(contractId, created._id);
  } else {
    const items = readLocalContractors();
    const dup = items.some(
      (c) =>
        String(c.contractId) === String(contractId) &&
        String(c.cidaRegNo || '').trim().toLowerCase() === payload.cidaRegNo.toLowerCase()
    );
    if (dup) {
      throw new Error(`ICTAD / CIDA Reg No. "${payload.cidaRegNo}" already exists in this contract.`);
    }
    const now = new Date().toISOString();
    const item = { id: crypto.randomUUID(), ...payload, createdAt: now, updatedAt: now };
    items.push(item);
    writeLocalContractors(items);
    await upsertCidaProfile(payload, contract.contractNumber);
    result = await getContractor(contractId, item.id);
  }

  if (result) {
    await recordAuditTrail({
      entityType: 'contractor',
      action: 'create',
      entityId: result.id,
      entityLabel: result.bidderName,
      contractId: contract.id,
      contractNumber: contract.contractNumber,
      actorUser,
      summary: `Added Contractor ${result.bidderName} (${result.cidaRegNo}) under Contract ${contract.contractNumber}`,
      changes: [
        { fieldKey: 'bidderName', row: 4, label: 'Bidder / Contractor Name', oldValue: '—', newValue: result.bidderName },
        { fieldKey: 'cidaRegNo', row: 6, label: 'ICTAD / CIDA Reg No.', oldValue: '—', newValue: result.cidaRegNo },
        ...(result.subTotal1 !== null && result.subTotal1 !== undefined
          ? [{ fieldKey: 'subTotal1', row: 80, label: 'Sub total 1 (Rs)', oldValue: '—', newValue: formatAuditFieldVal({ type: 'number' }, result.subTotal1) }]
          : [])
      ]
    });
  }
  return result;
}

async function updateContractor(contractId, id, body, actorUser = null) {
  const contract = await getContract(contractId);
  if (!contract) throw new Error('Contract not found.');
  const prev = await getContractor(contractId, id);
  if (!prev) return null;

  const payload = sanitizeContractorPayload(body, contractId);
  let next;
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const dup = await Contractor.findOne({
      contractId: String(contractId),
      cidaRegNo: new RegExp(`^${escapeRegex(payload.cidaRegNo)}$`, 'i'),
      _id: { $ne: id }
    });
    if (dup) {
      throw new Error(`ICTAD / CIDA Reg No. "${payload.cidaRegNo}" already exists in this contract.`);
    }
    const updated = await Contractor.findOneAndUpdate(
      { _id: id, contractId: String(contractId) },
      payload,
      { new: true, runValidators: true }
    );
    if (!updated) return null;
    await upsertCidaProfile(payload, contract.contractNumber);
    next = await getContractor(contractId, updated._id);
  } else {
    const items = readLocalContractors();
    const idx = items.findIndex(
      (c) => String(c.id || c._id) === String(id) && String(c.contractId) === String(contractId)
    );
    if (idx === -1) return null;
    const dup = items.some(
      (c, i) =>
        i !== idx &&
        String(c.contractId) === String(contractId) &&
        String(c.cidaRegNo || '').trim().toLowerCase() === payload.cidaRegNo.toLowerCase()
    );
    if (dup) {
      throw new Error(`ICTAD / CIDA Reg No. "${payload.cidaRegNo}" already exists in this contract.`);
    }

    items[idx] = {
      ...items[idx],
      ...payload,
      id: items[idx].id || items[idx]._id,
      updatedAt: new Date().toISOString()
    };
    writeLocalContractors(items);
    await upsertCidaProfile(payload, contract.contractNumber);
    next = await getContractor(contractId, items[idx].id);
  }

  if (next) {
    const changes = diffContractorFields(prev, next);
    if (changes.length > 0) {
      await recordAuditTrail({
        entityType: 'contractor',
        action: 'update',
        entityId: next.id,
        entityLabel: next.bidderName,
        contractId: contract.id,
        contractNumber: contract.contractNumber,
        actorUser,
        summary: `Updated ${changes.length} field(s) on Contractor ${next.bidderName} (Contract ${contract.contractNumber})`,
        changes
      });
    }
  }
  return next;
}

async function deleteContractor(contractId, id, actorUser = null) {
  const [contract, prev] = await Promise.all([getContract(contractId), getContractor(contractId, id)]);
  if (!prev) return false;

  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return false;
    const deleted = await Contractor.findOneAndDelete({ _id: id, contractId: String(contractId) });
    if (!deleted) return false;
    await ContractorDocument.deleteMany({ contractId: String(contractId), contractorId: String(id) });
  } else {
    const items = readLocalContractors();
    const next = items.filter(
      (c) => !(String(c.id || c._id) === String(id) && String(c.contractId) === String(contractId))
    );
    if (next.length === items.length) return false;
    writeLocalContractors(next);
    const docs = readLocalDocuments();
    writeLocalDocuments(
      docs.filter((d) => !(String(d.contractorId) === String(id) && String(d.contractId) === String(contractId)))
    );
  }

  await recordAuditTrail({
    entityType: 'contractor',
    action: 'delete',
    entityId: prev.id,
    entityLabel: prev.bidderName,
    contractId: String(contractId),
    contractNumber: contract ? contract.contractNumber : '',
    actorUser,
    summary: `Deleted Contractor ${prev.bidderName} (${prev.cidaRegNo || 'No CIDA'})${contract ? ` from Contract ${contract.contractNumber}` : ''}`,
    changes: [
      { fieldKey: 'bidderName', row: 4, label: 'Bidder / Contractor Name', oldValue: prev.bidderName || '—', newValue: 'Deleted' },
      { fieldKey: 'cidaRegNo', row: 6, label: 'ICTAD / CIDA Reg No.', oldValue: prev.cidaRegNo || '—', newValue: 'Deleted' },
      { fieldKey: 'qualification', row: 84, label: 'Qualification', oldValue: prev.qualification || 'Pending', newValue: 'Deleted' },
      ...(prev.subTotal1 !== null && prev.subTotal1 !== undefined
        ? [{ fieldKey: 'subTotal1', row: 80, label: 'Sub total 1 (Rs)', oldValue: formatAuditFieldVal({ type: 'number' }, prev.subTotal1), newValue: 'Deleted' }]
        : [])
    ]
  });
  return true;
}

const ALLOWED_DOC_CATEGORIES = new Set([
  'CIDA Certificate',
  'Bid Security',
  'Audited Financial Reports',
  'Form of Bid / POA',
  'Priced BOQ',
  'Other'
]);

function normalizeContractorDoc(doc, includeData = false) {
  const plain = normalizeDoc(doc);
  const out = {
    id: plain.id,
    contractId: String(plain.contractId || ''),
    contractorId: String(plain.contractorId || ''),
    category: ALLOWED_DOC_CATEGORIES.has(plain.category) ? plain.category : 'Other',
    fileName: plain.fileName || 'document',
    mimeType: plain.mimeType || 'application/pdf',
    fileSize: Number(plain.fileSize || 0),
    note: plain.note || '',
    ocrAnalysis: plain.ocrAnalysis || null,
    uploadedBy: normalizeActor(plain.uploadedBy),
    createdAt: plain.createdAt || null
  };
  if (includeData) {
    out.fileData = plain.fileData || '';
  }
  return out;
}

async function listContractorDocuments(contractId, contractorId) {
  const contractor = await getContractor(contractId, contractorId);
  if (!contractor) return null;

  if (mode === 'mongodb') {
    const docs = await ContractorDocument.find(
      { contractId: String(contractId), contractorId: String(contractorId) },
      { fileData: 0 }
    ).sort({ createdAt: -1 });
    return docs.map((d) => normalizeContractorDoc(d, false));
  }

  return readLocalDocuments()
    .filter((d) => String(d.contractId) === String(contractId) && String(d.contractorId) === String(contractorId))
    .map((d) => normalizeContractorDoc(d, false))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

async function getContractorDocument(contractId, contractorId, docId) {
  const cleanDocId = String(docId || '').trim();
  if (!cleanDocId) return null;

  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(cleanDocId)) return null;
    const doc = await ContractorDocument.findOne({
      _id: cleanDocId,
      contractId: String(contractId),
      contractorId: String(contractorId)
    });
    return doc ? normalizeContractorDoc(doc, true) : null;
  }

  const found = readLocalDocuments().find(
    (d) =>
      String(d.id || d._id) === cleanDocId &&
      String(d.contractId) === String(contractId) &&
      String(d.contractorId) === String(contractorId)
  );
  return found ? normalizeContractorDoc(found, true) : null;
}

async function createContractorDocument(contractId, contractorId, body, actorUser = null) {
  const [contract, contractor] = await Promise.all([
    getContract(contractId),
    getContractor(contractId, contractorId)
  ]);
  if (!contract || !contractor) {
    const err = new Error('Contractor not found.');
    err.code = 'NOT_FOUND';
    throw err;
  }

  const src = body && typeof body === 'object' ? body : {};
  const rawCategory = String(src.category || 'Other').trim();
  const category = ALLOWED_DOC_CATEGORIES.has(rawCategory) ? rawCategory : 'Other';
  const rawData = String(src.fileData || '').trim();
  const note = String(src.note || '').trim().slice(0, 240);

  const match = rawData.match(
    /^data:(image\/(?:png|jpeg|jpg|webp|gif)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/i
  );
  if (!match || rawData.length > 7200000) {
    const err = new Error('Only PDF, PNG, JPG, WEBP, or GIF files up to 5 MB are supported.');
    err.code = 'VALIDATION';
    throw err;
  }

  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const b64 = match[2];
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  const computedBytes = Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
  const parsedSize = Number(src.fileSize);
  const fileSize =
    Number.isFinite(parsedSize) && parsedSize > 0 ? Math.min(5500000, Math.round(parsedSize)) : computedBytes;

  let fileName = String(src.fileName || '')
    .replace(/[\\/]+/g, '_')
    .trim()
    .slice(0, 140);
  if (!fileName) {
    fileName = mimeType === 'application/pdf' ? 'document.pdf' : 'attachment.jpg';
  }

  let ocrAnalysis = null;
  try {
    ocrAnalysis = await ocr.analyzeAndCompareDocument({
      fileData: rawData,
      mimeType,
      category,
      contractor,
      contract
    });
  } catch (err) {
    ocrAnalysis = {
      analyzedAt: new Date().toISOString(),
      method: 'error',
      error: err.message || 'OCR scan failed',
      comparisons: [],
      summary: { totalFound: 0, matches: 0, mismatches: 0, warnings: 0, fillable: 0 }
    };
  }

  const payload = {
    contractId: String(contractId),
    contractorId: String(contractorId),
    category,
    fileName,
    mimeType,
    fileSize,
    fileData: rawData,
    note,
    ocrAnalysis,
    uploadedBy: normalizeActor(actorUser)
  };

  let createdNorm;
  if (mode === 'mongodb') {
    const created = await ContractorDocument.create(payload);
    createdNorm = normalizeContractorDoc(created, false);
  } else {
    const docs = readLocalDocuments();
    const now = new Date().toISOString();
    const item = { id: crypto.randomUUID(), ...payload, createdAt: now, updatedAt: now };
    docs.unshift(item);
    writeLocalDocuments(docs);
    createdNorm = normalizeContractorDoc(item, false);
  }

  await recordAuditTrail({
    entityType: 'contractor',
    action: 'update',
    entityId: contractor.id,
    entityLabel: contractor.bidderName,
    contractId: contract.id,
    contractNumber: contract.contractNumber,
    actorUser,
    summary: `Uploaded ${category} document "${fileName}" for ${contractor.bidderName}`,
    changes: [
      {
        fieldKey: 'document_upload',
        row: null,
        label: `Document Uploaded (${category})`,
        oldValue: '—',
        newValue: note ? `${fileName} (${note})` : fileName
      }
    ]
  });

  return createdNorm;
}

async function deleteContractorDocument(contractId, contractorId, docId, actorUser = null) {
  const [contract, contractor] = await Promise.all([
    getContract(contractId),
    getContractor(contractId, contractorId)
  ]);
  const prevDoc = await getContractorDocument(contractId, contractorId, docId);
  if (!prevDoc) return false;

  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(docId)) return false;
    const deleted = await ContractorDocument.findOneAndDelete({
      _id: docId,
      contractId: String(contractId),
      contractorId: String(contractorId)
    });
    if (!deleted) return false;
  } else {
    const docs = readLocalDocuments();
    const next = docs.filter(
      (d) =>
        !(
          String(d.id || d._id) === String(docId) &&
          String(d.contractId) === String(contractId) &&
          String(d.contractorId) === String(contractorId)
        )
    );
    if (next.length === docs.length) return false;
    writeLocalDocuments(next);
  }

  await recordAuditTrail({
    entityType: 'contractor',
    action: 'update',
    entityId: String(contractorId),
    entityLabel: contractor ? contractor.bidderName : '',
    contractId: String(contractId),
    contractNumber: contract ? contract.contractNumber : '',
    actorUser,
    summary: `Deleted ${prevDoc.category} document "${prevDoc.fileName}"${contractor ? ` from ${contractor.bidderName}` : ''}`,
    changes: [
      {
        fieldKey: 'document_delete',
        row: null,
        label: `Document Deleted (${prevDoc.category})`,
        oldValue: prevDoc.fileName,
        newValue: 'Deleted'
      }
    ]
  });

  return true;
}

async function recompareContractorDocument(contractId, contractorId, docId) {
  const [contract, contractor, fullDoc] = await Promise.all([
    getContract(contractId),
    getContractor(contractId, contractorId),
    getContractorDocument(contractId, contractorId, docId)
  ]);
  if (!contract || !contractor || !fullDoc) return null;

  const prevOcr = fullDoc.ocrAnalysis;
  let nextAnalysis;
  if (fullDoc.fileData) {
    nextAnalysis = await ocr.analyzeAndCompareDocument({
      fileData: fullDoc.fileData,
      mimeType: fullDoc.mimeType,
      category: fullDoc.category,
      contractor,
      contract
    });
  } else if (prevOcr && prevOcr.extracted && Object.keys(prevOcr.extracted).length > 0) {
    const compared = ocr.compareExtractedFields(prevOcr.extracted, contractor, contract);
    nextAnalysis = {
      ...prevOcr,
      analyzedAt: new Date().toISOString(),
      ...compared
    };
  } else {
    return normalizeContractorDoc(fullDoc, false);
  }

  if (mode === 'mongodb') {
    const updated = await ContractorDocument.findOneAndUpdate(
      { _id: docId, contractId: String(contractId), contractorId: String(contractorId) },
      { ocrAnalysis: nextAnalysis },
      { new: true }
    ).select({ fileData: 0 });
    return updated ? normalizeContractorDoc(updated, false) : null;
  }

  const docs = readLocalDocuments();
  const idx = docs.findIndex(
    (d) =>
      String(d.id || d._id) === String(docId) &&
      String(d.contractId) === String(contractId) &&
      String(d.contractorId) === String(contractorId)
  );
  if (idx === -1) return null;
  docs[idx] = { ...docs[idx], ocrAnalysis: nextAnalysis, updatedAt: new Date().toISOString() };
  writeLocalDocuments(docs);
  return normalizeContractorDoc(docs[idx], false);
}

async function upsertCidaProfile(payload, contractNumber) {
  const cidaRegNo = String(payload.cidaRegNo || '').trim();
  if (!cidaRegNo) return;
  const cidaRegNoLower = cidaRegNo.toLowerCase();
  const pick = (nextVal, prevVal) => {
    const clean = String(nextVal || '').trim();
    return clean || String(prevVal || '');
  };

  if (mode === 'mongodb') {
    const prev = (await ContractorProfile.findOne({ cidaRegNoLower })) || {};
    const profileData = {
      cidaRegNoLower,
      cidaRegNo,
      bidderName: pick(payload.bidderName, prev.bidderName),
      address: pick(payload.address, prev.address),
      cidaExpiryDate: pick(payload.cidaExpiryDate, prev.cidaExpiryDate),
      grade: pick(payload.grade, prev.grade),
      specialty: pick(payload.specialty, prev.specialty),
      vatNo: pick(payload.vatNo, prev.vatNo),
      eligibilityCountry: pick(payload.eligibilityCountry, prev.eligibilityCountry),
      lastContractNumber: contractNumber || prev.lastContractNumber || ''
    };
    await ContractorProfile.findOneAndUpdate(
      { cidaRegNoLower },
      profileData,
      { upsert: true, new: true }
    );
    return;
  }

  const profiles = readLocalProfiles();
  const idx = profiles.findIndex((p) => p.cidaRegNoLower === cidaRegNoLower);
  const prev = idx === -1 ? {} : profiles[idx];
  const profileData = {
    cidaRegNoLower,
    cidaRegNo,
    bidderName: pick(payload.bidderName, prev.bidderName),
    address: pick(payload.address, prev.address),
    cidaExpiryDate: pick(payload.cidaExpiryDate, prev.cidaExpiryDate),
    grade: pick(payload.grade, prev.grade),
    specialty: pick(payload.specialty, prev.specialty),
    vatNo: pick(payload.vatNo, prev.vatNo),
    eligibilityCountry: pick(payload.eligibilityCountry, prev.eligibilityCountry),
    lastContractNumber: contractNumber || prev.lastContractNumber || ''
  };
  const now = new Date().toISOString();
  if (idx === -1) {
    profiles.push({ ...profileData, createdAt: now, updatedAt: now });
  } else {
    profiles[idx] = { ...prev, ...profileData, updatedAt: now };
  }
  writeLocalProfiles(profiles);
}

function buildCidaProfile(doc, sourceContractNumber) {
  return {
    sourceContractNumber: sourceContractNumber || doc.lastContractNumber || '',
    updatedAt: doc.updatedAt || null,
    fixedFields: {
      cidaRegNo: doc.cidaRegNo || '',
      bidderName: doc.bidderName || '',
      address: doc.address || '',
      cidaExpiryDate: doc.cidaExpiryDate || '',
      grade: doc.grade || '',
      specialty: doc.specialty || '',
      vatNo: doc.vatNo || '',
      eligibilityCountry: doc.eligibilityCountry || ''
    }
  };
}

async function lookupContractorByCida(cidaRegNo) {
  const cleanCida = String(cidaRegNo || '').trim();
  if (!cleanCida) return null;
  const lower = cleanCida.toLowerCase();

  if (mode === 'mongodb') {
    const profileDoc = await ContractorProfile.findOne({ cidaRegNoLower: lower });
    if (profileDoc) {
      return buildCidaProfile(normalizeDoc(profileDoc), profileDoc.lastContractNumber);
    }
    const doc = await Contractor.findOne({
      cidaRegNo: new RegExp(`^${escapeRegex(cleanCida)}$`, 'i')
    }).sort({ updatedAt: -1 });
    if (!doc) return null;
    const contract = await getContract(doc.contractId);
    return buildCidaProfile(normalizeDoc(doc), contract ? contract.contractNumber : '');
  }

  const savedProfile = readLocalProfiles().find((p) => p.cidaRegNoLower === lower);
  if (savedProfile) {
    return buildCidaProfile(savedProfile, savedProfile.lastContractNumber);
  }

  const matches = readLocalContractors()
    .filter((c) => String(c.cidaRegNo || '').trim().toLowerCase() === lower)
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  if (matches.length === 0) return null;

  const latest = normalizeDoc(matches[0]);
  const contract = await getContract(latest.contractId);
  return buildCidaProfile(latest, contract ? contract.contractNumber : '');
}

async function listKnownCidaProfiles() {
  let all = [];
  if (mode === 'mongodb') {
    const [profileDocs, contractorDocs] = await Promise.all([
      ContractorProfile.find({}, { cidaRegNo: 1, bidderName: 1, updatedAt: 1 }).sort({ updatedAt: -1 }),
      Contractor.find({ cidaRegNo: { $gt: '' } }, { cidaRegNo: 1, bidderName: 1, updatedAt: 1 }).sort({ updatedAt: -1 })
    ]);
    all = [...profileDocs.map(normalizeDoc), ...contractorDocs.map(normalizeDoc)];
  } else {
    const localProfiles = readLocalProfiles()
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    const localContractors = readLocalContractors()
      .filter((c) => String(c.cidaRegNo || '').trim() !== '')
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      .map(normalizeDoc);
    all = [...localProfiles, ...localContractors];
  }

  const seen = new Map();
  for (const item of all) {
    const key = String(item.cidaRegNo || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.set(key, {
      cidaRegNo: String(item.cidaRegNo).trim(),
      bidderName: item.bidderName || ''
    });
  }
  return Array.from(seen.values());
}

function getStatus() {
  return { mode, connectionLabel };
}

async function countUsers() {
  if (mode === 'mongodb') {
    return User.countDocuments();
  }
  return readLocalUsers().length;
}

async function hasAdminUser() {
  if (mode === 'mongodb') {
    const count = await User.countDocuments({ role: 'admin', status: 'approved' });
    return count > 0;
  }
  return readLocalUsers().some((u) => u.role === 'admin' && u.status === 'approved');
}

async function createUserAccount({ fullName, email, designation, password, role = 'staff', status = 'pending', permissions }) {
  const cleanName = String(fullName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanDesig = String(designation || '').trim();
  const rawPassword = String(password || '');

  if (!cleanName) throw new Error('Full Name is required.');
  if (!cleanEmail || !cleanEmail.includes('@')) throw new Error('Valid email address is required.');
  if (rawPassword.length < 6) throw new Error('Password must be at least 6 characters.');

  const passwordHash = hashPassword(rawPassword);
  const normalizedPerms = normalizePermissions(permissions, role);

  if (mode === 'mongodb') {
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) throw new Error('An account with this email already exists.');
    const created = await User.create({
      fullName: cleanName,
      email: cleanEmail,
      designation: cleanDesig,
      passwordHash,
      role,
      status,
      permissions: normalizedPerms
    });
    return toPublicUser(created);
  }

  const users = readLocalUsers();
  if (users.some((u) => String(u.email || '').toLowerCase() === cleanEmail)) {
    throw new Error('An account with this email already exists.');
  }
  const now = new Date().toISOString();
  const user = {
    id: crypto.randomUUID(),
    fullName: cleanName,
    email: cleanEmail,
    designation: cleanDesig,
    passwordHash,
    role,
    status,
    permissions: normalizedPerms,
    createdAt: now,
    updatedAt: now
  };
  users.push(user);
  writeLocalUsers(users);
  return toPublicUser(user);
}

async function authenticateUser(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');
  if (!cleanEmail || !rawPassword) return { ok: false, reason: 'invalid' };

  let found;
  if (mode === 'mongodb') {
    const doc = await User.findOne({ email: cleanEmail });
    found = doc ? normalizeDoc(doc) : null;
  } else {
    found = readLocalUsers().find((u) => String(u.email || '').toLowerCase() === cleanEmail) || null;
  }

  if (!found || !verifyPassword(rawPassword, found.passwordHash)) {
    return { ok: false, reason: 'invalid' };
  }
  if (found.status === 'pending') {
    return { ok: false, reason: 'pending', user: toPublicUser(found) };
  }
  if (found.status === 'rejected') {
    return { ok: false, reason: 'rejected', user: toPublicUser(found) };
  }
  return { ok: true, user: toPublicUser(found) };
}

async function findUserById(id) {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await User.findById(id);
    return doc ? toPublicUser(doc) : null;
  }
  const found = readLocalUsers().find((u) => String(u.id || u._id) === String(id));
  return found ? toPublicUser(found) : null;
}

async function listUsers() {
  let users;
  if (mode === 'mongodb') {
    const docs = await User.find().sort({ createdAt: -1 });
    users = docs.map(toPublicUser);
  } else {
    users = readLocalUsers()
      .map(toPublicUser)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }
  const order = { pending: 0, approved: 1, rejected: 2 };
  return users.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
}

async function updateUserProfile(id, { fullName, email, designation, avatarUrl }) {
  const cleanName = String(fullName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanDesignation = String(designation || '').trim();
  const cleanAvatar = avatarUrl === undefined ? undefined : String(avatarUrl || '').trim();

  if (!cleanName) {
    const err = new Error('Full name is required.');
    err.code = 'VALIDATION';
    throw err;
  }
  if (!cleanEmail || !cleanEmail.includes('@')) {
    const err = new Error('A valid email address is required.');
    err.code = 'VALIDATION';
    throw err;
  }
  if (cleanAvatar !== undefined && cleanAvatar !== '') {
    if (!cleanAvatar.startsWith('data:image/') || cleanAvatar.length > 700000) {
      const err = new Error('Profile photo must be a valid image under 500 KB.');
      err.code = 'VALIDATION';
      throw err;
    }
  }

  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const dup = await User.findOne({ email: cleanEmail, _id: { $ne: id } });
    if (dup) {
      const err = new Error('Another account already uses this email address.');
      err.code = 'DUPLICATE_EMAIL';
      throw err;
    }
    const patch = {
      fullName: cleanName,
      email: cleanEmail,
      designation: cleanDesignation
    };
    if (cleanAvatar !== undefined) patch.avatarUrl = cleanAvatar;
    const updated = await User.findByIdAndUpdate(id, patch, { new: true });
    return updated ? toPublicUser(updated) : null;
  }

  const users = readLocalUsers();
  const idx = users.findIndex((u) => String(u.id || u._id) === String(id));
  if (idx === -1) return null;
  const dup = users.some(
    (u, i) => i !== idx && String(u.email || '').toLowerCase() === cleanEmail
  );
  if (dup) {
    const err = new Error('Another account already uses this email address.');
    err.code = 'DUPLICATE_EMAIL';
    throw err;
  }
  users[idx] = {
    ...users[idx],
    fullName: cleanName,
    email: cleanEmail,
    designation: cleanDesignation,
    ...(cleanAvatar !== undefined ? { avatarUrl: cleanAvatar } : {}),
    updatedAt: new Date().toISOString()
  };
  writeLocalUsers(users);
  return toPublicUser(users[idx]);
}

async function updateUserStatus(id, status, permissions) {
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    throw new Error('Invalid status.');
  }
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const existing = await User.findById(id);
    if (!existing) return null;
    const patch = { status };
    if (permissions && existing.role !== 'admin') {
      patch.permissions = normalizePermissions(permissions, existing.role);
    }
    const updated = await User.findByIdAndUpdate(id, patch, { new: true });
    return updated ? toPublicUser(updated) : null;
  }
  const users = readLocalUsers();
  const idx = users.findIndex((u) => String(u.id || u._id) === String(id));
  if (idx === -1) return null;
  const nextPerms =
    permissions && users[idx].role !== 'admin'
      ? normalizePermissions(permissions, users[idx].role)
      : users[idx].permissions;
  users[idx] = {
    ...users[idx],
    status,
    ...(nextPerms ? { permissions: nextPerms } : {}),
    updatedAt: new Date().toISOString()
  };
  writeLocalUsers(users);
  return toPublicUser(users[idx]);
}

async function updateUserPermissions(id, permissions) {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const existing = await User.findById(id);
    if (!existing) return null;
    if (existing.role === 'admin') {
      const err = new Error('Admin accounts always retain full permissions.');
      err.code = 'VALIDATION';
      throw err;
    }
    const normalized = normalizePermissions(permissions, existing.role);
    const updated = await User.findByIdAndUpdate(id, { permissions: normalized }, { new: true });
    return updated ? toPublicUser(updated) : null;
  }
  const users = readLocalUsers();
  const idx = users.findIndex((u) => String(u.id || u._id) === String(id));
  if (idx === -1) return null;
  if (users[idx].role === 'admin') {
    const err = new Error('Admin accounts always retain full permissions.');
    err.code = 'VALIDATION';
    throw err;
  }
  const normalized = normalizePermissions(permissions, users[idx].role);
  users[idx] = {
    ...users[idx],
    permissions: normalized,
    updatedAt: new Date().toISOString()
  };
  writeLocalUsers(users);
  return toPublicUser(users[idx]);
}

async function getRawUserById(id) {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await User.findById(id);
    return doc ? normalizeDoc(doc) : null;
  }
  const found = readLocalUsers().find((u) => String(u.id || u._id) === String(id));
  return found || null;
}

async function getRawUserByEmail(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return null;
  if (mode === 'mongodb') {
    const doc = await User.findOne({ email: cleanEmail });
    return doc ? normalizeDoc(doc) : null;
  }
  return readLocalUsers().find((u) => String(u.email || '').trim().toLowerCase() === cleanEmail) || null;
}

async function patchRawUser(id, patch) {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const updated = await User.findByIdAndUpdate(id, patch, { new: true });
    return updated ? normalizeDoc(updated) : null;
  }
  const users = readLocalUsers();
  const idx = users.findIndex((u) => String(u.id || u._id) === String(id));
  if (idx === -1) return null;
  users[idx] = {
    ...users[idx],
    ...patch,
    updatedAt: new Date().toISOString()
  };
  writeLocalUsers(users);
  return users[idx];
}

async function changeUserPassword(userId, currentPassword, newPassword) {
  const rawCurrent = String(currentPassword || '');
  const rawNew = String(newPassword || '');
  if (!rawCurrent) {
    const err = new Error('Current password is required.');
    err.code = 'VALIDATION';
    throw err;
  }
  if (rawNew.length < 6) {
    const err = new Error('New password must be at least 6 characters.');
    err.code = 'VALIDATION';
    throw err;
  }
  const found = await getRawUserById(userId);
  if (!found) return null;
  if (!verifyPassword(rawCurrent, found.passwordHash)) {
    const err = new Error('Current password is incorrect.');
    err.code = 'UNAUTHORIZED';
    throw err;
  }
  const updated = await patchRawUser(userId, {
    passwordHash: hashPassword(rawNew),
    passwordChangedAt: new Date().toISOString(),
    passwordReset: emptyPasswordResetState()
  });
  return updated ? toPublicUser(updated) : null;
}

async function generatePersonalRecoveryKey(userId, currentPassword, { skipPasswordCheck = false } = {}) {
  const found = await getRawUserById(userId);
  if (!found) return null;
  if (!skipPasswordCheck) {
    const rawCurrent = String(currentPassword || '');
    if (!rawCurrent || !verifyPassword(rawCurrent, found.passwordHash)) {
      const err = new Error('Current password is incorrect.');
      err.code = 'UNAUTHORIZED';
      throw err;
    }
  }
  const recoveryKey = generateFormattedCode(5, 4);
  const normalized = normalizeSecretCode(recoveryKey);
  const now = new Date().toISOString();
  const prevReset = found.passwordReset && typeof found.passwordReset === 'object' ? found.passwordReset : emptyPasswordResetState();
  const updated = await patchRawUser(userId, {
    recoveryKeyHash: hashPassword(normalized),
    recoveryKeyUpdatedAt: now,
    passwordReset: {
      ...prevReset,
      failedRecoveryAttempts: 0,
      lockedUntil: null
    }
  });
  return updated ? { user: toPublicUser(updated), recoveryKey } : null;
}

async function requestStaffPasswordReset(email, note = '') {
  const found = await getRawUserByEmail(email);
  if (!found || found.status !== 'approved' || found.role === 'admin') {
    return { recorded: false };
  }
  const reset = found.passwordReset && typeof found.passwordReset === 'object' ? found.passwordReset : emptyPasswordResetState();
  const nowMs = Date.now();
  const lastReqMs = reset.requestedAt ? new Date(reset.requestedAt).getTime() : 0;
  // Prevent repeated spam notifications within 2 minutes
  if (reset.status === 'pending' && lastReqMs && nowMs - lastReqMs < 2 * 60 * 1000) {
    return { recorded: true, throttled: true };
  }
  const cleanNote = String(note || '').trim().slice(0, 200);
  await patchRawUser(found.id, {
    passwordReset: {
      ...emptyPasswordResetState(),
      failedRecoveryAttempts: Number(reset.failedRecoveryAttempts || 0),
      lockedUntil: reset.lockedUntil || null,
      status: 'pending',
      requestedAt: new Date(nowMs).toISOString(),
      requestedNote: cleanNote
    }
  });
  return { recorded: true };
}

async function issueAdminResetCode(targetUserId) {
  const found = await getRawUserById(targetUserId);
  if (!found) return null;
  if (found.role === 'admin') {
    const err = new Error('Admin accounts cannot use staff reset codes. Use Personal Recovery Key instead.');
    err.code = 'VALIDATION';
    throw err;
  }
  if (found.status !== 'approved') {
    const err = new Error('Only approved staff accounts can receive a password reset code.');
    err.code = 'VALIDATION';
    throw err;
  }
  const resetCode = generateFormattedCode(3, 4);
  const nowMs = Date.now();
  const expiresAt = new Date(nowMs + RESET_CODE_TTL_MS).toISOString();
  const prevReset = found.passwordReset && typeof found.passwordReset === 'object' ? found.passwordReset : emptyPasswordResetState();
  const updated = await patchRawUser(found.id, {
    passwordReset: {
      ...emptyPasswordResetState(),
      status: 'issued',
      requestedAt: prevReset.requestedAt || new Date(nowMs).toISOString(),
      requestedNote: prevReset.requestedNote || '',
      codeHash: hashPassword(normalizeSecretCode(resetCode)),
      codeExpiresAt: expiresAt,
      codeIssuedAt: new Date(nowMs).toISOString(),
      codeAttempts: 0,
      failedRecoveryAttempts: 0,
      lockedUntil: null
    }
  });
  return updated ? { user: toPublicUser(updated), resetCode, expiresAt } : null;
}

async function dismissPasswordResetRequest(targetUserId) {
  const found = await getRawUserById(targetUserId);
  if (!found) return null;
  const updated = await patchRawUser(found.id, {
    passwordReset: emptyPasswordResetState()
  });
  return updated ? toPublicUser(updated) : null;
}

async function completePasswordResetWithCode(email, code, newPassword) {
  const rawNew = String(newPassword || '');
  const normCode = normalizeSecretCode(code);
  if (!email || !normCode) {
    const err = new Error('Email and verification code are required.');
    err.code = 'VALIDATION';
    throw err;
  }
  if (rawNew.length < 6) {
    const err = new Error('New password must be at least 6 characters.');
    err.code = 'VALIDATION';
    throw err;
  }
  const found = await getRawUserByEmail(email);
  if (!found || found.status !== 'approved' || found.role === 'admin') {
    const err = new Error('Invalid email, verification code, or expired request.');
    err.code = 'UNAUTHORIZED';
    throw err;
  }
  const reset = found.passwordReset && typeof found.passwordReset === 'object' ? found.passwordReset : emptyPasswordResetState();
  const nowMs = Date.now();
  const lockMs = reset.lockedUntil ? new Date(reset.lockedUntil).getTime() : 0;
  if (lockMs && lockMs > nowMs) {
    const err = new Error('Too many failed attempts. Please wait 15 minutes before trying again.');
    err.code = 'LOCKED';
    throw err;
  }
  const expMs = reset.codeExpiresAt ? new Date(reset.codeExpiresAt).getTime() : 0;
  if (reset.status !== 'issued' || !reset.codeHash || !expMs || expMs <= nowMs) {
    const err = new Error('Invalid email, verification code, or expired request.');
    err.code = 'UNAUTHORIZED';
    throw err;
  }
  const matched = verifyPassword(normCode, reset.codeHash);
  if (!matched) {
    const nextAttempts = Number(reset.codeAttempts || 0) + 1;
    const exhausted = nextAttempts >= MAX_RESET_ATTEMPTS;
    await patchRawUser(found.id, {
      passwordReset: exhausted
        ? {
            ...emptyPasswordResetState(),
            lockedUntil: new Date(nowMs + RESET_LOCKOUT_MS).toISOString()
          }
        : {
            ...reset,
            codeAttempts: nextAttempts
          }
    });
    const err = new Error(
      exhausted
        ? 'Too many incorrect codes. This reset code has been invalidated for security.'
        : 'Invalid email, verification code, or expired request.'
    );
    err.code = exhausted ? 'LOCKED' : 'UNAUTHORIZED';
    throw err;
  }

  const updated = await patchRawUser(found.id, {
    passwordHash: hashPassword(rawNew),
    passwordChangedAt: new Date(nowMs).toISOString(),
    passwordReset: emptyPasswordResetState()
  });
  return { ok: true, user: toPublicUser(updated) };
}

async function completePasswordResetWithRecoveryKey(email, recoveryKey, newPassword, envAdminRecoveryKey = '') {
  const rawNew = String(newPassword || '');
  const rawKey = String(recoveryKey || '').trim();
  const normKey = normalizeSecretCode(rawKey);
  if (!email || !normKey) {
    const err = new Error('Email and Recovery Key are required.');
    err.code = 'VALIDATION';
    throw err;
  }
  if (rawNew.length < 6) {
    const err = new Error('New password must be at least 6 characters.');
    err.code = 'VALIDATION';
    throw err;
  }
  const found = await getRawUserByEmail(email);
  if (!found || found.status !== 'approved') {
    const err = new Error('Invalid email or Recovery Key.');
    err.code = 'UNAUTHORIZED';
    throw err;
  }
  const reset = found.passwordReset && typeof found.passwordReset === 'object' ? found.passwordReset : emptyPasswordResetState();
  const nowMs = Date.now();
  const lockMs = reset.lockedUntil ? new Date(reset.lockedUntil).getTime() : 0;
  if (lockMs && lockMs > nowMs) {
    const err = new Error('Too many failed recovery attempts. Please wait 15 minutes before trying again.');
    err.code = 'LOCKED';
    throw err;
  }

  const personalMatch = Boolean(found.recoveryKeyHash && verifyPassword(normKey, found.recoveryKeyHash));
  const cleanEnvKey = String(envAdminRecoveryKey || '').trim();
  const envMatch = Boolean(
    found.role === 'admin' &&
      cleanEnvKey.length >= 16 &&
      (timingSafeCodeEqual(rawKey, cleanEnvKey) || timingSafeCodeEqual(normKey, normalizeSecretCode(cleanEnvKey)))
  );

  if (!personalMatch && !envMatch) {
    const nextFailed = Number(reset.failedRecoveryAttempts || 0) + 1;
    const lockNow = nextFailed >= MAX_RESET_ATTEMPTS;
    await patchRawUser(found.id, {
      passwordReset: {
        ...reset,
        failedRecoveryAttempts: lockNow ? 0 : nextFailed,
        lockedUntil: lockNow ? new Date(nowMs + RESET_LOCKOUT_MS).toISOString() : reset.lockedUntil || null
      }
    });
    const err = new Error(
      lockNow
        ? 'Too many failed recovery attempts. Recovery is temporarily locked for 15 minutes.'
        : 'Invalid email or Recovery Key.'
    );
    err.code = lockNow ? 'LOCKED' : 'UNAUTHORIZED';
    throw err;
  }

  // Rotate personal recovery key on every successful recovery so the old key is single-use
  const nextRecoveryKey = generateFormattedCode(5, 4);
  const updated = await patchRawUser(found.id, {
    passwordHash: hashPassword(rawNew),
    passwordChangedAt: new Date(nowMs).toISOString(),
    recoveryKeyHash: hashPassword(normalizeSecretCode(nextRecoveryKey)),
    recoveryKeyUpdatedAt: new Date(nowMs).toISOString(),
    passwordReset: emptyPasswordResetState()
  });
  return { ok: true, user: toPublicUser(updated), newRecoveryKey: nextRecoveryKey };
}

async function adminEmergencyResetPassword(email, newPassword) {
  const rawNew = String(newPassword || '');
  if (rawNew.length < 6) {
    const err = new Error('New password must be at least 6 characters.');
    err.code = 'VALIDATION';
    throw err;
  }
  const found = await getRawUserByEmail(email);
  if (!found) return null;
  const recoveryKey = generateFormattedCode(5, 4);
  const now = new Date().toISOString();
  const updated = await patchRawUser(found.id, {
    passwordHash: hashPassword(rawNew),
    passwordChangedAt: now,
    recoveryKeyHash: hashPassword(normalizeSecretCode(recoveryKey)),
    recoveryKeyUpdatedAt: now,
    passwordReset: emptyPasswordResetState()
  });
  return updated ? { user: toPublicUser(updated), recoveryKey } : null;
}

function buildDashboardData({ contracts, rawContractors, profileCidas = [], pendingApprovals, pendingResetRequests = null }) {
  const byContract = new Map();
  const uniqueCidaSet = new Set(profileCidas);
  for (const raw of rawContractors) {
    const cid = String(raw.contractId);
    if (!byContract.has(cid)) byContract.set(cid, []);
    byContract.get(cid).push(raw);
    const cleanCida = String(raw.cidaRegNo || '').trim().toLowerCase();
    if (cleanCida) uniqueCidaSet.add(cleanCida);
  }

  let totalSubmissions = 0;
  let totalResponsive = 0;
  let totalNonResponsive = 0;
  let totalPending = 0;
  const allSubmissions = [];
  const validityAlerts = [];

  const contractsSummary = contracts.map((cfg) => {
    const group = byContract.get(cfg.id) || [];
    const ranked = L1Schema.assignRanks(group, cfg);
    let responsiveCount = 0;
    let nonResponsiveCount = 0;
    let pendingCount = 0;

    for (const item of ranked) {
      totalSubmissions += 1;
      if (item.qualification === 'Responsive') {
        responsiveCount += 1;
        totalResponsive += 1;
      } else if (item.qualification === 'Non-Responsive') {
        nonResponsiveCount += 1;
        totalNonResponsive += 1;
      } else {
        pendingCount += 1;
        totalPending += 1;
      }

      const itemAlerts = L1Schema.collectContractorValidityAlerts(item, cfg);
      for (const al of itemAlerts) {
        validityAlerts.push({
          contractId: cfg.id,
          contractNumber: cfg.contractNumber,
          project: cfg.project || '',
          contractorId: item.id,
          bidderName: item.bidderName,
          cidaRegNo: item.cidaRegNo || '',
          ...al
        });
      }

      allSubmissions.push({
        id: item.id,
        contractId: cfg.id,
        contractNumber: cfg.contractNumber,
        project: cfg.project,
        bidderName: item.bidderName,
        cidaRegNo: item.cidaRegNo,
        grade: item.grade || '',
        qualification: item.qualification || 'Pending',
        subTotal1: item.subTotal1,
        rank: item.rank,
        updatedAt: item.updatedAt || item.createdAt || null
      });
    }

    const lowest = ranked.find((r) => r.rank === 1) || null;
    const estSubTotal1 = cfg.requirements ? L1Schema.toNum(cfg.requirements.engineerEstimateSubTotal1) : null;

    return {
      id: cfg.id,
      contractNumber: cfg.contractNumber,
      project: cfg.project,
      roadTitle: cfg.roadTitle,
      contractorCount: ranked.length,
      responsiveCount,
      nonResponsiveCount,
      pendingCount,
      engineerEstimateSubTotal1: estSubTotal1,
      lowestEvaluatedBid: lowest ? lowest.subTotal1 : null,
      lowestBidderName: lowest ? lowest.bidderName : '',
      updatedAt: cfg.updatedAt || cfg.createdAt || null
    };
  });

  allSubmissions.sort((a, b) => {
    const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    return tb - ta;
  });

  validityAlerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'fail' ? -1 : 1;
    return a.daysUntilExpiry - b.daysUntilExpiry;
  });

  return {
    totals: {
      contracts: contracts.length,
      submissions: totalSubmissions,
      responsive: totalResponsive,
      nonResponsive: totalNonResponsive,
      pendingReview: totalPending,
      uniqueContractors: uniqueCidaSet.size,
      pendingApprovals,
      pendingResetRequests,
      validityAlertCount: validityAlerts.length
    },
    contractsSummary,
    recentSubmissions: allSubmissions.slice(0, 8),
    validityAlerts: validityAlerts.slice(0, 20)
  };
}

async function getDashboardSummary({ includeUserCounts = false } = {}) {
  if (mode === 'mongodb') {
    const [contractDocs, contractorDocs, profileDocs, pendingUsers, pendingResets] = await Promise.all([
      ContractConfig.find().sort({ createdAt: 1 }),
      Contractor.find().sort({ createdAt: 1 }),
      ContractorProfile.find({}, { cidaKey: 1 }),
      includeUserCounts ? User.countDocuments({ status: 'pending' }) : Promise.resolve(null),
      includeUserCounts ? User.countDocuments({ status: 'approved', 'passwordReset.status': 'pending' }) : Promise.resolve(null)
    ]);
    return buildDashboardData({
      contracts: contractDocs.map(normalizeContract),
      rawContractors: contractorDocs.map(normalizeDoc),
      profileCidas: profileDocs.map((p) => String(p.cidaKey || '').trim().toLowerCase()).filter(Boolean),
      pendingApprovals: pendingUsers,
      pendingResetRequests: pendingResets
    });
  }

  const contracts = readLocalContracts().map(normalizeContract);
  const rawContractors = readLocalContractors().map(normalizeDoc);
  const profileCidas = readLocalProfiles()
    .map((p) => String(p.cidaKey || p.cidaRegNo || '').trim().toLowerCase())
    .filter(Boolean);
  const allLocalUsers = includeUserCounts ? readLocalUsers() : [];
  const pendingApprovals = includeUserCounts
    ? allLocalUsers.filter((u) => (u.status || 'pending') === 'pending').length
    : null;
  const pendingResetRequests = includeUserCounts
    ? allLocalUsers.filter((u) => (u.status || 'pending') === 'approved' && u.passwordReset && u.passwordReset.status === 'pending').length
    : null;

  return buildDashboardData({
    contracts,
    rawContractors,
    profileCidas,
    pendingApprovals,
    pendingResetRequests
  });
}

function parseLooseDate(str) {
  const s = String(str || '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const mon = Number(m[2]);
    const yr = Number(m[3]);
    if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
      const d = new Date(yr, mon - 1, day);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

function normalizeActivity(doc) {
  const plain = normalizeDoc(doc);
  return {
    id: plain.id,
    type: plain.type || 'login',
    actorId: String(plain.actorId || ''),
    actorName: plain.actorName || '',
    actorEmail: plain.actorEmail || '',
    actorRole: plain.actorRole || 'staff',
    title: plain.title || '',
    message: plain.message || '',
    action: plain.action && typeof plain.action === 'object' ? plain.action : { type: 'none' },
    createdAt: plain.createdAt || null
  };
}

async function recordActivity({ type, actorUser = null, title, message, action = { type: 'none' } }) {
  const payload = {
    type,
    actorId: actorUser && actorUser.id ? String(actorUser.id) : '',
    actorName: actorUser && actorUser.fullName ? String(actorUser.fullName) : '',
    actorEmail: actorUser && actorUser.email ? String(actorUser.email) : '',
    actorRole: actorUser && actorUser.role ? String(actorUser.role) : 'staff',
    title: String(title || '').trim(),
    message: String(message || '').trim(),
    action: action && typeof action === 'object' ? action : { type: 'none' }
  };

  if (mode === 'mongodb') {
    const created = await ActivityLog.create(payload);
    return normalizeActivity(created);
  }

  const all = readLocalActivity();
  const item = {
    id: crypto.randomUUID(),
    ...payload,
    createdAt: new Date().toISOString()
  };
  all.unshift(item);
  if (all.length > 150) all.length = 150;
  writeLocalActivity(all);
  return normalizeActivity(item);
}

function buildNotificationsList({
  contracts = [],
  rawContractors = [],
  activityLogs = [],
  userId = '',
  isAdmin = false,
  canRead = true
}) {
  const notifications = [];
  const myId = String(userId || '');
  const contractMap = new Map(contracts.map((c) => [c.id, c]));
  const contractorIdSet = new Set(rawContractors.map((r) => String(r.id)));
  const loggedContractIds = new Set();
  const loggedContractorIds = new Set();

  for (const act of activityLogs) {
    if (act.type === 'login' || act.type === 'logout') {
      if (!isAdmin && (!myId || act.actorId !== myId)) continue;
      notifications.push({
        id: `activity-log:${act.id}`,
        category: 'activity',
        subtype: act.type,
        severity: 'info',
        actorId: act.actorId || '',
        actorName: act.actorName || act.actorEmail || '',
        actorEmail: act.actorEmail || '',
        actorRole: act.actorRole || '',
        title: act.title || (act.type === 'login' ? 'User Signed In' : 'User Signed Out'),
        message: act.message,
        timestamp: act.createdAt || null,
        action: isAdmin ? { type: 'users' } : { type: 'none' }
      });
      continue;
    }

    if (!canRead && !isAdmin) continue;

    if (act.type === 'contract_created') {
      const cid = String((act.action && act.action.contractId) || '');
      if (cid && !contractMap.has(cid)) continue;
      if (cid) loggedContractIds.add(cid);
      notifications.push({
        id: `activity-log:${act.id}`,
        category: 'activity',
        subtype: 'contract_created',
        severity: 'info',
        actorId: act.actorId || '',
        actorName: act.actorName || act.actorEmail || '',
        actorEmail: act.actorEmail || '',
        actorRole: act.actorRole || '',
        title: act.title || 'New Contract Created',
        message: act.message,
        timestamp: act.createdAt || null,
        action: act.action || { type: 'contract', contractId: cid }
      });
    } else if (act.type === 'contractor_created') {
      const cid = String((act.action && act.action.contractId) || '');
      const rid = String((act.action && act.action.contractorId) || '');
      if ((cid && !contractMap.has(cid)) || (rid && !contractorIdSet.has(rid))) continue;
      if (rid) loggedContractorIds.add(rid);
      notifications.push({
        id: `activity-log:${act.id}`,
        category: 'activity',
        subtype: 'contractor_created',
        severity: 'info',
        actorId: act.actorId || '',
        actorName: act.actorName || act.actorEmail || '',
        actorEmail: act.actorEmail || '',
        actorRole: act.actorRole || '',
        title: act.title || 'New Contractor Added',
        message: act.message,
        timestamp: act.createdAt || null,
        action: act.action || { type: 'contractor', contractId: cid, contractorId: rid }
      });
    }
  }

  if (canRead || isAdmin) {
    const recentContracts = [...contracts]
      .filter((cfg) => !loggedContractIds.has(cfg.id))
      .sort((a, b) => new Date(b.createdAt || b.updatedAt || 0).getTime() - new Date(a.createdAt || a.updatedAt || 0).getTime())
      .slice(0, 5);

    for (const cfg of recentContracts) {
      const by = cfg.createdBy || {};
      const byLabel = by.fullName || by.email || '';
      notifications.push({
        id: `new-contract:${cfg.id}`,
        category: 'activity',
        subtype: 'contract_created',
        severity: 'info',
        actorId: by.id || '',
        actorName: byLabel,
        actorEmail: by.email || '',
        actorRole: by.role || '',
        title: 'New Contract Created',
        message: `Contract ${cfg.contractNumber}${cfg.project ? ` — ${cfg.project}` : ''}${byLabel ? ` created by ${byLabel}` : ' created'}.`,
        timestamp: cfg.createdAt || cfg.updatedAt || null,
        action: { type: 'contract', contractId: cfg.id }
      });
    }

    const recentRaw = [...rawContractors]
      .filter((r) => contractMap.has(String(r.contractId)) && !loggedContractorIds.has(String(r.id)))
      .sort((a, b) => new Date(b.createdAt || b.updatedAt || 0).getTime() - new Date(a.createdAt || a.updatedAt || 0).getTime())
      .slice(0, 5);

    for (const raw of recentRaw) {
      const cfg = contractMap.get(String(raw.contractId));
      const by = raw.createdBy && typeof raw.createdBy === 'object' ? raw.createdBy : {};
      const byLabel = by.fullName || by.email || '';
      notifications.push({
        id: `new-contractor:${raw.id}`,
        category: 'activity',
        subtype: 'contractor_created',
        severity: 'info',
        actorId: by.id || '',
        actorName: byLabel,
        actorEmail: by.email || '',
        actorRole: by.role || '',
        title: 'New Contractor Added',
        message: `${raw.bidderName}${raw.cidaRegNo ? ` (${raw.cidaRegNo})` : ''} under Contract ${cfg.contractNumber}${byLabel ? ` added by ${byLabel}` : ''}.`,
        timestamp: raw.createdAt || raw.updatedAt || null,
        action: { type: 'contractor', contractId: cfg.id, contractorId: raw.id }
      });
    }
  }

  notifications.sort(
    (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
  );

  return notifications;
}

async function getUserAvatarMap() {
  const map = new Map();
  if (mode === 'mongodb') {
    const docs = await User.find({}, { avatarUrl: 1 });
    for (const d of docs) {
      if (d && d.avatarUrl) map.set(String(d._id), String(d.avatarUrl));
    }
    return map;
  }
  for (const u of readLocalUsers()) {
    const uid = String(u.id || u._id || '');
    if (uid && u.avatarUrl) map.set(uid, String(u.avatarUrl));
  }
  return map;
}

function attachNotifAvatars(list, avatarMap) {
  return list.map((n) => ({
    ...n,
    actorAvatarUrl: n.actorId ? avatarMap.get(String(n.actorId)) || '' : ''
  }));
}

const envUserNotifState = new Map();

async function getUserNotifFilterState(userId) {
  const uid = String(userId || '').trim();
  if (!uid) return { clearedBeforeMs: 0, hiddenSet: new Set() };

  if (uid === 'env-admin') {
    const entry = envUserNotifState.get(uid) || {};
    const clearedBeforeMs = entry.notifClearedBefore ? new Date(entry.notifClearedBefore).getTime() : 0;
    const hiddenSet = new Set(Array.isArray(entry.hiddenNotifIds) ? entry.hiddenNotifIds.map(String) : []);
    return {
      clearedBeforeMs: Number.isFinite(clearedBeforeMs) ? clearedBeforeMs : 0,
      hiddenSet
    };
  }

  let doc = null;
  if (mode === 'mongodb') {
    if (mongoose.isValidObjectId(uid)) {
      doc = await User.findById(uid, { notifClearedBefore: 1, hiddenNotifIds: 1 });
    }
  } else {
    doc = readLocalUsers().find((u) => String(u.id || u._id) === uid) || null;
  }
  if (!doc) return { clearedBeforeMs: 0, hiddenSet: new Set() };
  const clearedBeforeMs = doc.notifClearedBefore ? new Date(doc.notifClearedBefore).getTime() : 0;
  const hiddenSet = new Set(Array.isArray(doc.hiddenNotifIds) ? doc.hiddenNotifIds.map(String) : []);
  return {
    clearedBeforeMs: Number.isFinite(clearedBeforeMs) ? clearedBeforeMs : 0,
    hiddenSet
  };
}

function filterNotificationsForUser(list, clearState) {
  if (!clearState) return list;
  const clearedBeforeMs = Number(clearState.clearedBeforeMs || 0);
  const hiddenSet = clearState.hiddenSet instanceof Set ? clearState.hiddenSet : new Set();
  return list.filter((n) => {
    if (hiddenSet.has(String(n.id))) return false;
    if (clearedBeforeMs > 0) {
      const ts = n.timestamp ? new Date(n.timestamp).getTime() : 0;
      if (!Number.isFinite(ts) || ts <= clearedBeforeMs) {
        return false;
      }
    }
    return true;
  });
}

async function getNotifications({ isAdmin = false, userId = '', canRead = true } = {}) {
  const myId = String(userId || '');
  if (mode === 'mongodb') {
    const [contractDocs, contractorDocs, activityDocs, avatarMap, clearState] = await Promise.all([
      canRead || isAdmin ? ContractConfig.find().sort({ createdAt: 1 }) : Promise.resolve([]),
      canRead || isAdmin ? Contractor.find().sort({ createdAt: 1 }) : Promise.resolve([]),
      ActivityLog.find().sort({ createdAt: -1 }).limit(40),
      getUserAvatarMap(),
      getUserNotifFilterState(myId)
    ]);
    const list = attachNotifAvatars(
      buildNotificationsList({
        contracts: contractDocs.map(normalizeContract),
        rawContractors: contractorDocs.map(normalizeDoc),
        activityLogs: activityDocs.map(normalizeActivity),
        userId: myId,
        isAdmin,
        canRead
      }),
      avatarMap
    );
    return filterNotificationsForUser(list, clearState);
  }

  const contracts = canRead || isAdmin ? readLocalContracts().map(normalizeContract) : [];
  const rawContractors = canRead || isAdmin ? readLocalContractors().map(normalizeDoc) : [];
  const activityLogs = readLocalActivity()
    .map(normalizeActivity)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 40);
  const [avatarMap, clearState] = await Promise.all([
    getUserAvatarMap(),
    getUserNotifFilterState(myId)
  ]);

  const list = attachNotifAvatars(
    buildNotificationsList({
      contracts,
      rawContractors,
      activityLogs,
      userId: myId,
      isAdmin,
      canRead
    }),
    avatarMap
  );
  return filterNotificationsForUser(list, clearState);
}

async function deleteNotification({ userId, notifId } = {}) {
  const uid = String(userId || '').trim();
  const cleanId = String(notifId || '').trim();
  if (!uid || !cleanId) return { ok: true, id: cleanId };

  if (uid === 'env-admin') {
    const prev = envUserNotifState.get(uid) || { notifClearedBefore: null, hiddenNotifIds: [] };
    const set = new Set(Array.isArray(prev.hiddenNotifIds) ? prev.hiddenNotifIds.map(String) : []);
    set.add(cleanId);
    envUserNotifState.set(uid, {
      ...prev,
      hiddenNotifIds: Array.from(set).slice(-500)
    });
    return { ok: true, id: cleanId };
  }

  if (mode === 'mongodb') {
    if (mongoose.isValidObjectId(uid)) {
      await User.findByIdAndUpdate(uid, { $addToSet: { hiddenNotifIds: cleanId } });
    }
    return { ok: true, id: cleanId };
  }

  const users = readLocalUsers();
  const idx = users.findIndex((u) => String(u.id || u._id) === uid);
  if (idx !== -1) {
    const prev = Array.isArray(users[idx].hiddenNotifIds) ? users[idx].hiddenNotifIds.map(String) : [];
    if (!prev.includes(cleanId)) {
      prev.push(cleanId);
      if (prev.length > 500) prev.splice(0, prev.length - 500);
      users[idx] = { ...users[idx], hiddenNotifIds: prev };
      writeLocalUsers(users);
    }
  }
  return { ok: true, id: cleanId };
}

async function clearNotifications({ userId } = {}) {
  const uid = String(userId || '').trim();
  const clearedAt = new Date();
  const clearedIso = clearedAt.toISOString();
  if (!uid) return { ok: true, clearedAt: clearedIso };

  if (uid === 'env-admin') {
    envUserNotifState.set(uid, { notifClearedBefore: clearedIso, hiddenNotifIds: [] });
    return { ok: true, clearedAt: clearedIso };
  }

  if (mode === 'mongodb') {
    if (mongoose.isValidObjectId(uid)) {
      await User.findByIdAndUpdate(uid, { $set: { notifClearedBefore: clearedAt, hiddenNotifIds: [] } });
    }
    return { ok: true, clearedAt: clearedIso };
  }

  const users = readLocalUsers();
  const idx = users.findIndex((u) => String(u.id || u._id) === uid);
  if (idx !== -1) {
    users[idx] = {
      ...users[idx],
      notifClearedBefore: clearedIso,
      hiddenNotifIds: []
    };
    writeLocalUsers(users);
  }
  return { ok: true, clearedAt: clearedIso };
}

function makeThreadKey(idA, idB) {
  const a = String(idA || '').trim();
  const b = String(idB || '').trim();
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function normalizeMessage(doc) {
  const plain = normalizeDoc(doc);
  return {
    id: plain.id,
    threadKey: plain.threadKey || '',
    staffId: String(plain.staffId || ''),
    senderId: String(plain.senderId || ''),
    recipientId: String(plain.recipientId || ''),
    senderName: plain.senderName || '',
    senderRole: plain.senderRole || 'staff',
    text: plain.text || '',
    audioData: plain.audioData || '',
    audioDuration: Number(plain.audioDuration || 0),
    attachmentName: plain.attachmentName || '',
    attachmentType: plain.attachmentType || '',
    attachmentSize: Number(plain.attachmentSize || 0),
    attachmentData: plain.attachmentData || '',
    readByRecipient:
      plain.recipientId
        ? Boolean(plain.readByRecipient)
        : Boolean(plain.senderRole === 'staff' ? plain.readByAdmin : plain.readByStaff),
    readByAdmin: Boolean(plain.readByAdmin),
    readByStaff: Boolean(plain.readByStaff),
    hiddenFor: Array.isArray(plain.hiddenFor) ? plain.hiddenFor.map(String) : [],
    createdAt: plain.createdAt || null
  };
}

function isVisibleToUser(item, userId) {
  const uid = String(userId || '');
  if (!uid) return true;
  return !Array.isArray(item && item.hiddenFor) || !item.hiddenFor.includes(uid);
}

function isMessageUnreadForUser(msg, myId, myIsAdmin) {
  if (msg.recipientId) {
    return msg.recipientId === myId && !msg.readByRecipient;
  }
  if (msg.senderId === myId) return false;
  return myIsAdmin ? msg.senderRole === 'staff' && !msg.readByAdmin : msg.staffId === myId && msg.senderRole === 'admin' && !msg.readByStaff;
}

function isMessageInConversation(msg, myId, myIsAdmin, partner) {
  if (msg.threadKey) {
    return msg.threadKey === makeThreadKey(myId, partner.id);
  }
  if (myIsAdmin && partner.role === 'staff') {
    return msg.staffId === partner.id;
  }
  if (!myIsAdmin && partner.role === 'admin') {
    return msg.staffId === myId;
  }
  return false;
}

async function listApprovedChatUsers() {
  let users;
  if (mode === 'mongodb') {
    const docs = await User.find({ status: 'approved' }).sort({ fullName: 1 });
    users = docs.map(toPublicUser);
  } else {
    users = readLocalUsers()
      .map(toPublicUser)
      .filter((u) => u.status === 'approved');
  }
  const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (envEmail && envPass && !users.some((u) => u.id === 'env-admin')) {
    users.unshift({
      id: 'env-admin',
      fullName: 'Portal Administrator',
      email: envEmail,
      designation: 'System Admin',
      avatarUrl: '',
      role: 'admin',
      status: 'approved'
    });
  }
  return users;
}

async function resolveConversationPartner(partnerId, currentUser) {
  const users = await listApprovedChatUsers();
  const myId = String(currentUser.id);
  const rawId = String(partnerId || '').trim();

  let partner = users.find((u) => u.id === rawId && u.id !== myId) || null;
  // Backward compatibility if a staff member targets their own id to chat with Admin
  if (!partner && currentUser.role !== 'admin' && rawId === myId) {
    partner = users.find((u) => u.role === 'admin' && u.id !== myId) || null;
  }
  return partner;
}

function checkChatAllowed(senderUser, partner) {
  if (!senderUser || !partner || senderUser.id === partner.id) {
    return { ok: false, reason: 'Recipient user not found.' };
  }
  if (senderUser.role === 'admin') {
    return { ok: true };
  }
  const senderPerms = normalizePermissions(senderUser.permissions, senderUser.role);
  if (partner.role === 'admin') {
    if (!senderPerms.canMessageAdmin) {
      return { ok: false, reason: 'Messaging Admin is currently disabled for your account by Admin.' };
    }
    return { ok: true };
  }
  if (!senderPerms.canMessageStaff) {
    return { ok: false, reason: 'Messaging other staff members is currently blocked for your account by Admin.' };
  }
  const partnerPerms = normalizePermissions(partner.permissions, partner.role);
  if (!partnerPerms.canMessageStaff) {
    return { ok: false, reason: 'This staff member is currently restricted from peer staff messaging.' };
  }
  return { ok: true };
}

function checkChatReadAllowed(viewerUser, partner) {
  if (!viewerUser || !partner || viewerUser.id === partner.id) {
    return { ok: false, reason: 'Conversation user not found or unavailable.' };
  }
  if (viewerUser.role === 'admin' || partner.role === 'admin') {
    return { ok: true };
  }
  return checkChatAllowed(viewerUser, partner);
}

async function listMessageThreads({ currentUser }) {
  const myId = String(currentUser.id);
  const myIsAdmin = currentUser.role === 'admin';
  const [approvedUsers, allMsgs] = await Promise.all([
    listApprovedChatUsers(),
    mode === 'mongodb'
      ? Message.find().sort({ createdAt: 1 }).then((docs) => docs.map(normalizeMessage))
      : Promise.resolve(
          readLocalMessages()
            .map(normalizeMessage)
            .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
        )
  ]);

  const partners = approvedUsers.filter((u) => {
    if (u.id === myId) return false;
    if (myIsAdmin) return true;
    return checkChatReadAllowed(currentUser, u).ok;
  });
  const threads = partners.map((partner) => {
    const convMsgs = allMsgs.filter((m) => isMessageInConversation(m, myId, myIsAdmin, partner) && isVisibleToUser(m, myId));
    const last = convMsgs[convMsgs.length - 1] || null;
    const unreadCount = convMsgs.filter((m) => isMessageUnreadForUser(m, myId, myIsAdmin)).length;
    const sendCheck = checkChatAllowed(currentUser, partner);
    return {
      partnerId: partner.id,
      staffId: partner.id,
      role: partner.role || 'staff',
      title: partner.fullName || partner.email,
      subtitle: partner.designation
        ? `${partner.role === 'admin' ? 'Admin' : 'Staff'} · ${partner.designation}`
        : partner.role === 'admin'
          ? 'Portal Admin'
          : 'Staff Member',
      avatarUrl: partner.avatarUrl || '',
      lastMessage: last
        ? last.text ||
          (last.audioData
            ? `🎤 Voice message${last.audioDuration ? ` (${Math.floor(last.audioDuration / 60)}:${String(Math.round(last.audioDuration % 60)).padStart(2, '0')})` : ''}`
            : last.attachmentData
              ? String(last.attachmentType || '').startsWith('image/')
                ? `📷 Photo${last.attachmentName ? `: ${last.attachmentName}` : ''}`
                : `📄 PDF${last.attachmentName ? `: ${last.attachmentName}` : ''}`
              : '')
        : '',
      lastSenderId: last ? last.senderId : '',
      lastSenderRole: last ? last.senderRole : '',
      lastTimestamp: last ? last.createdAt : null,
      unreadCount,
      totalCount: convMsgs.length,
      canSend: sendCheck.ok,
      ...(myIsAdmin && partner.role !== 'admin'
        ? { permissions: normalizePermissions(partner.permissions, partner.role) }
        : {})
    };
  });

  threads.sort((a, b) => {
    if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
    const ta = a.lastTimestamp ? new Date(a.lastTimestamp).getTime() : 0;
    const tb = b.lastTimestamp ? new Date(b.lastTimestamp).getTime() : 0;
    if (tb !== ta) return tb - ta;
    if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
    return String(a.title).localeCompare(String(b.title));
  });

  return threads;
}

async function getThreadMessages({ partnerId, currentUser }) {
  const myId = String(currentUser.id);
  const myIsAdmin = currentUser.role === 'admin';
  const partner = await resolveConversationPartner(partnerId, currentUser);
  if (!partner) {
    const err = new Error('Conversation user not found or unavailable.');
    err.code = 'NOT_FOUND';
    throw err;
  }
  const allowed = checkChatReadAllowed(currentUser, partner);
  if (!allowed.ok) {
    const err = new Error(allowed.reason);
    err.code = 'FORBIDDEN';
    throw err;
  }

  const threadKey = makeThreadKey(myId, partner.id);

  if (mode === 'mongodb') {
    const candidateQuery = {
      $or: [
        { threadKey },
        ...(myIsAdmin && partner.role === 'staff'
          ? [{ staffId: partner.id }]
          : !myIsAdmin && partner.role === 'admin'
            ? [{ staffId: myId }]
            : [])
      ]
    };
    const docs = await Message.find(candidateQuery).sort({ createdAt: 1 });
    const convMsgs = docs
      .map(normalizeMessage)
      .filter((m) => isMessageInConversation(m, myId, myIsAdmin, partner) && isVisibleToUser(m, myId));
    const unreadIds = convMsgs
      .filter((m) => isMessageUnreadForUser(m, myId, myIsAdmin))
      .map((m) => m.id);
    if (unreadIds.length > 0) {
      await Message.updateMany(
        { _id: { $in: unreadIds } },
        { readByRecipient: true, ...(myIsAdmin ? { readByAdmin: true } : { readByStaff: true }) }
      );
    }
    return convMsgs;
  }

  const all = readLocalMessages();
  let changed = false;
  for (let i = 0; i < all.length; i += 1) {
    const norm = normalizeMessage(all[i]);
    if (!isMessageInConversation(norm, myId, myIsAdmin, partner)) continue;
    if (isMessageUnreadForUser(norm, myId, myIsAdmin)) {
      all[i] = {
        ...all[i],
        readByRecipient: true,
        ...(myIsAdmin ? { readByAdmin: true } : { readByStaff: true })
      };
      changed = true;
    }
  }
  if (changed) writeLocalMessages(all);

  return all
    .map(normalizeMessage)
    .filter((m) => isMessageInConversation(m, myId, myIsAdmin, partner) && isVisibleToUser(m, myId))
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
}

async function clearThreadMessages({ partnerId, currentUser }) {
  const myId = String(currentUser.id);
  const myIsAdmin = currentUser.role === 'admin';
  const partner = await resolveConversationPartner(partnerId, currentUser);
  if (!partner) {
    const err = new Error('Conversation user not found or unavailable.');
    err.code = 'NOT_FOUND';
    throw err;
  }
  const allowed = checkChatReadAllowed(currentUser, partner);
  if (!allowed.ok) {
    const err = new Error(allowed.reason);
    err.code = 'FORBIDDEN';
    throw err;
  }

  const threadKey = makeThreadKey(myId, partner.id);
  if (mode === 'mongodb') {
    const candidateQuery = {
      $or: [
        { threadKey },
        ...(myIsAdmin && partner.role === 'staff'
          ? [{ staffId: partner.id }]
          : !myIsAdmin && partner.role === 'admin'
            ? [{ staffId: myId }]
            : [])
      ]
    };
    const docs = await Message.find(candidateQuery);
    const targetIds = docs
      .map(normalizeMessage)
      .filter((m) => isMessageInConversation(m, myId, myIsAdmin, partner) && isVisibleToUser(m, myId))
      .map((m) => m.id);
    if (targetIds.length > 0) {
      await Message.updateMany(
        { _id: { $in: targetIds } },
        {
          $addToSet: { hiddenFor: myId },
          readByRecipient: true,
          ...(myIsAdmin ? { readByAdmin: true } : { readByStaff: true })
        }
      );
    }
    return { ok: true, clearedCount: targetIds.length };
  }

  const all = readLocalMessages();
  let clearedCount = 0;
  for (let i = 0; i < all.length; i += 1) {
    const norm = normalizeMessage(all[i]);
    if (!isMessageInConversation(norm, myId, myIsAdmin, partner) || !isVisibleToUser(norm, myId)) continue;
    const prevHidden = Array.isArray(all[i].hiddenFor) ? all[i].hiddenFor.map(String) : [];
    if (!prevHidden.includes(myId)) prevHidden.push(myId);
    all[i] = {
      ...all[i],
      hiddenFor: prevHidden,
      readByRecipient: true,
      ...(myIsAdmin ? { readByAdmin: true } : { readByStaff: true })
    };
    clearedCount += 1;
  }
  if (clearedCount > 0) writeLocalMessages(all);
  return { ok: true, clearedCount };
}

async function createMessage({
  partnerId,
  senderUser,
  text,
  audioData,
  audioDuration,
  attachmentName,
  attachmentType,
  attachmentData,
  attachmentSize
}) {
  const partner = await resolveConversationPartner(partnerId, senderUser);
  if (!partner) {
    const err = new Error('Recipient user not found.');
    err.code = 'NOT_FOUND';
    throw err;
  }
  const allowed = checkChatAllowed(senderUser, partner);
  if (!allowed.ok) {
    const err = new Error(allowed.reason);
    err.code = 'FORBIDDEN';
    throw err;
  }
  const cleanText = String(text || '').trim();
  const cleanAudio = String(audioData || '').trim();
  const cleanDuration = Math.max(0, Math.min(300, Math.round(Number(audioDuration) || 0)));
  const cleanAttachData = String(attachmentData || '').trim();
  let cleanAttachName = String(attachmentName || '').replace(/[\\/]+/g, '_').trim().slice(0, 120);
  let cleanAttachType = '';
  let cleanAttachSize = 0;

  if (!cleanText && !cleanAudio && !cleanAttachData) {
    const err = new Error('Please type a message, attach a photo/PDF, or record a voice note before sending.');
    err.code = 'VALIDATION';
    throw err;
  }
  if (cleanText.length > 2000) {
    const err = new Error('Message is too long (maximum 2000 characters).');
    err.code = 'VALIDATION';
    throw err;
  }
  if (cleanAudio) {
    const validAudio = /^data:audio\/(?:webm|ogg|mp4|mpeg|mp3|wav|aac|x-m4a|opus)(?:;[^,]*)?;base64,[A-Za-z0-9+/=]+$/i.test(
      cleanAudio
    );
    if (!validAudio || cleanAudio.length > 1600000) {
      const err = new Error('Invalid or oversized voice message (max ~1 minute).');
      err.code = 'VALIDATION';
      throw err;
    }
  }
  if (cleanAttachData) {
    const attachMatch = cleanAttachData.match(
      /^data:(image\/(?:png|jpeg|jpg|webp|gif)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/i
    );
    if (!attachMatch || cleanAttachData.length > 3600000) {
      const err = new Error('Only PNG/JPG/WEBP/GIF photos or PDF files up to 2.5 MB are supported.');
      err.code = 'VALIDATION';
      throw err;
    }
    cleanAttachType = attachMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : attachMatch[1].toLowerCase();
    const b64 = attachMatch[2];
    const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
    const computedBytes = Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
    const parsedSize = Number(attachmentSize);
    cleanAttachSize =
      Number.isFinite(parsedSize) && parsedSize > 0 ? Math.min(3000000, Math.round(parsedSize)) : computedBytes;
    if (!cleanAttachName) {
      cleanAttachName = cleanAttachType === 'application/pdf' ? 'document.pdf' : 'photo';
    }
  }

  const isAdmin = senderUser.role === 'admin';
  const payload = {
    threadKey: makeThreadKey(senderUser.id, partner.id),
    staffId: !isAdmin ? String(senderUser.id) : partner.role === 'staff' ? partner.id : '',
    senderId: String(senderUser.id),
    recipientId: partner.id,
    senderName: senderUser.fullName || senderUser.email || (isAdmin ? 'Admin' : 'Staff'),
    senderRole: isAdmin ? 'admin' : 'staff',
    text: cleanText,
    audioData: cleanAudio,
    audioDuration: cleanAudio ? cleanDuration : 0,
    attachmentName: cleanAttachData ? cleanAttachName : '',
    attachmentType: cleanAttachData ? cleanAttachType : '',
    attachmentSize: cleanAttachData ? cleanAttachSize : 0,
    attachmentData: cleanAttachData,
    readByRecipient: false,
    readByAdmin: isAdmin,
    readByStaff: !isAdmin
  };

  if (mode === 'mongodb') {
    const created = await Message.create(payload);
    return normalizeMessage(created);
  }

  const all = readLocalMessages();
  const item = {
    id: crypto.randomUUID(),
    ...payload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  all.push(item);
  writeLocalMessages(all);
  return normalizeMessage(item);
}

async function deleteMessage({ messageId, currentUser }) {
  const cleanId = String(messageId || '').trim();
  if (!cleanId) {
    const err = new Error('Message not found.');
    err.code = 'NOT_FOUND';
    throw err;
  }

  let found = null;
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(cleanId)) {
      const err = new Error('Message not found.');
      err.code = 'NOT_FOUND';
      throw err;
    }
    const doc = await Message.findById(cleanId);
    found = doc ? normalizeMessage(doc) : null;
  } else {
    const all = readLocalMessages();
    const raw = all.find((m) => String(m.id || m._id) === cleanId);
    found = raw ? normalizeMessage(raw) : null;
  }

  if (!found) {
    const err = new Error('Message not found.');
    err.code = 'NOT_FOUND';
    throw err;
  }

  const isSender = String(found.senderId) === String(currentUser.id);
  const isAdmin = currentUser.role === 'admin';
  if (!isSender && !isAdmin) {
    const err = new Error('You can only delete your own messages.');
    err.code = 'FORBIDDEN';
    throw err;
  }

  if (mode === 'mongodb') {
    await Message.findByIdAndDelete(cleanId);
    return { ok: true, id: cleanId };
  }

  const all = readLocalMessages();
  const next = all.filter((m) => String(m.id || m._id) !== cleanId);
  writeLocalMessages(next);
  return { ok: true, id: cleanId };
}

async function deleteUser(id) {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return false;
    const deleted = await User.findByIdAndDelete(id);
    return Boolean(deleted);
  }
  const users = readLocalUsers();
  const next = users.filter((u) => String(u.id || u._id) !== String(id));
  if (next.length === users.length) return false;
  writeLocalUsers(next);
  return true;
}

async function getOrCreateVapidKeys() {
  const envPub = String(process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = String(process.env.VAPID_PRIVATE_KEY || '').trim();
  const envSubj = String(process.env.VAPID_SUBJECT || 'mailto:admin@rda.gov.lk').trim();
  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv, subject: envSubj };
  }

  if (mode === 'mongodb') {
    const existing = await PushConfig.findOne({ key: 'vapid' });
    if (existing && existing.publicKey && existing.privateKey) {
      return {
        publicKey: existing.publicKey,
        privateKey: existing.privateKey,
        subject: existing.subject || envSubj
      };
    }
    const keys = webpush.generateVAPIDKeys();
    const created = await PushConfig.findOneAndUpdate(
      { key: 'vapid' },
      { key: 'vapid', publicKey: keys.publicKey, privateKey: keys.privateKey, subject: envSubj },
      { upsert: true, new: true }
    );
    return { publicKey: created.publicKey, privateKey: created.privateKey, subject: created.subject };
  }

  const local = readLocalPush();
  if (local.vapid && local.vapid.publicKey && local.vapid.privateKey) {
    return {
      publicKey: local.vapid.publicKey,
      privateKey: local.vapid.privateKey,
      subject: local.vapid.subject || envSubj
    };
  }
  const keys = webpush.generateVAPIDKeys();
  local.vapid = { publicKey: keys.publicKey, privateKey: keys.privateKey, subject: envSubj };
  writeLocalPush(local);
  return local.vapid;
}

async function savePushSubscription({ userId, subscription, userAgent = '' }) {
  const sub = subscription && typeof subscription === 'object' ? subscription : null;
  const endpoint = sub && sub.endpoint ? String(sub.endpoint).trim() : '';
  const p256dh = sub && sub.keys && sub.keys.p256dh ? String(sub.keys.p256dh).trim() : '';
  const auth = sub && sub.keys && sub.keys.auth ? String(sub.keys.auth).trim() : '';
  if (!endpoint || !p256dh || !auth || !endpoint.startsWith('https://')) {
    const err = new Error('Invalid push subscription payload.');
    err.code = 'VALIDATION';
    throw err;
  }

  const doc = {
    userId: String(userId || ''),
    endpoint,
    keys: { p256dh, auth },
    userAgent: String(userAgent || '').slice(0, 300)
  };

  if (mode === 'mongodb') {
    await PushSubscription.findOneAndUpdate({ endpoint }, doc, { upsert: true, new: true });
    return { ok: true, endpoint };
  }

  const local = readLocalPush();
  const idx = local.subscriptions.findIndex((s) => s.endpoint === endpoint);
  const now = new Date().toISOString();
  if (idx === -1) {
    local.subscriptions.push({ ...doc, createdAt: now, updatedAt: now });
  } else {
    local.subscriptions[idx] = { ...local.subscriptions[idx], ...doc, updatedAt: now };
  }
  writeLocalPush(local);
  return { ok: true, endpoint };
}

async function removePushSubscription({ userId = '', endpoint = '' }) {
  const cleanEndpoint = String(endpoint || '').trim();
  if (!cleanEndpoint) return false;
  if (mode === 'mongodb') {
    const filter = userId ? { endpoint: cleanEndpoint, userId: String(userId) } : { endpoint: cleanEndpoint };
    const res = await PushSubscription.deleteOne(filter);
    return res.deletedCount > 0;
  }
  const local = readLocalPush();
  const before = local.subscriptions.length;
  local.subscriptions = local.subscriptions.filter((s) => {
    if (s.endpoint !== cleanEndpoint) return true;
    if (userId && String(s.userId) !== String(userId)) return true;
    return false;
  });
  if (local.subscriptions.length === before) return false;
  writeLocalPush(local);
  return true;
}

async function listPushSubscriptionsForUser(userId) {
  const uid = String(userId || '');
  if (!uid) return [];
  if (mode === 'mongodb') {
    const docs = await PushSubscription.find({ userId: uid });
    return docs.map((d) => ({ endpoint: d.endpoint, keys: { p256dh: d.keys.p256dh, auth: d.keys.auth } }));
  }
  return readLocalPush()
    .subscriptions.filter((s) => String(s.userId) === uid)
    .map((s) => ({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }));
}

function normalizeCallLog(doc) {
  const plain = normalizeDoc(doc);
  return {
    id: plain.id || plain.callId,
    callId: plain.callId || plain.id,
    threadKey: plain.threadKey || makeThreadKey(plain.callerId, plain.calleeId),
    callerId: String(plain.callerId || ''),
    callerName: plain.callerName || '',
    callerDesignation: plain.callerDesignation || '',
    callerRole: plain.callerRole || 'staff',
    calleeId: String(plain.calleeId || ''),
    calleeName: plain.calleeName || '',
    calleeDesignation: plain.calleeDesignation || '',
    calleeRole: plain.calleeRole || 'staff',
    endReason: plain.endReason || 'ended',
    wasAnswered: Boolean(plain.wasAnswered),
    startedAt: plain.startedAt || null,
    answeredAt: plain.answeredAt || null,
    endedAt: plain.endedAt || null,
    durationSeconds: Number(plain.durationSeconds || 0),
    hiddenFor: Array.isArray(plain.hiddenFor) ? plain.hiddenFor.map(String) : []
  };
}

async function saveCallLog(entry) {
  if (!entry || !entry.callId || !entry.callerId || !entry.calleeId) return null;
  const startedMs = entry.startedAt ? new Date(entry.startedAt).getTime() : Date.now();
  const endedMs = entry.endedAt ? new Date(entry.endedAt).getTime() : Date.now();
  const answeredMs = entry.answeredAt ? new Date(entry.answeredAt).getTime() : null;
  const wasAnswered = Boolean(answeredMs && !Number.isNaN(answeredMs));
  const durationSeconds = wasAnswered ? Math.max(0, Math.round((endedMs - answeredMs) / 1000)) : 0;

  const payload = {
    callId: String(entry.callId),
    threadKey: makeThreadKey(entry.callerId, entry.calleeId),
    callerId: String(entry.callerId),
    callerName: String(entry.callerName || ''),
    callerDesignation: String(entry.callerDesignation || ''),
    callerRole: String(entry.callerRole || 'staff'),
    calleeId: String(entry.calleeId),
    calleeName: String(entry.calleeName || ''),
    calleeDesignation: String(entry.calleeDesignation || ''),
    calleeRole: String(entry.calleeRole || 'staff'),
    endReason: ['ended', 'missed', 'declined', 'busy'].includes(entry.endReason) ? entry.endReason : 'ended',
    wasAnswered,
    startedAt: new Date(startedMs),
    answeredAt: wasAnswered ? new Date(answeredMs) : null,
    endedAt: new Date(endedMs),
    durationSeconds
  };

  if (mode === 'mongodb') {
    const saved = await CallLog.findOneAndUpdate(
      { callId: payload.callId },
      { $set: payload },
      { upsert: true, new: true }
    );
    return normalizeCallLog(saved);
  }

  const all = readLocalCalls();
  const jsonItem = {
    id: payload.callId,
    ...payload,
    startedAt: payload.startedAt.toISOString(),
    answeredAt: payload.answeredAt ? payload.answeredAt.toISOString() : null,
    endedAt: payload.endedAt.toISOString(),
    createdAt: payload.startedAt.toISOString(),
    updatedAt: payload.endedAt.toISOString()
  };
  const idx = all.findIndex((c) => String(c.callId || c.id) === payload.callId);
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...jsonItem };
  } else {
    all.push(jsonItem);
  }
  if (all.length > 1000) {
    all.splice(0, all.length - 1000);
  }
  writeLocalCalls(all);
  return normalizeCallLog(jsonItem);
}

async function listCallHistory({ currentUser, partnerId = '', limit = 200 } = {}) {
  const myId = String((currentUser && currentUser.id) || '');
  if (!myId) return [];
  const cleanPartnerId = String(partnerId || '').trim();
  const maxItems = Math.max(1, Math.min(500, Number(limit) || 200));

  let items;
  if (mode === 'mongodb') {
    const query = cleanPartnerId
      ? { threadKey: makeThreadKey(myId, cleanPartnerId), hiddenFor: { $ne: myId } }
      : { $or: [{ callerId: myId }, { calleeId: myId }], hiddenFor: { $ne: myId } };
    const docs = await CallLog.find(query).sort({ startedAt: -1 }).limit(maxItems);
    items = docs.map(normalizeCallLog);
  } else {
    const targetKey = cleanPartnerId ? makeThreadKey(myId, cleanPartnerId) : '';
    items = readLocalCalls()
      .map(normalizeCallLog)
      .filter((c) => (targetKey ? c.threadKey === targetKey : c.callerId === myId || c.calleeId === myId) && isVisibleToUser(c, myId))
      .sort((a, b) => new Date(b.startedAt || 0).getTime() - new Date(a.startedAt || 0).getTime())
      .slice(0, maxItems);
  }

  const avatarMap = await getUserAvatarMap();
  return items.map((c) => ({
    ...c,
    callerAvatarUrl: avatarMap.get(String(c.callerId)) || '',
    calleeAvatarUrl: avatarMap.get(String(c.calleeId)) || ''
  }));
}

async function deleteCallHistoryEntry({ callId, currentUser }) {
  const cleanId = String(callId || '').trim();
  const myId = String((currentUser && currentUser.id) || '');
  if (!cleanId || !myId) {
    const err = new Error('Call log not found.');
    err.code = 'NOT_FOUND';
    throw err;
  }

  if (mode === 'mongodb') {
    const updated = await CallLog.findOneAndUpdate(
      {
        callId: cleanId,
        $or: [{ callerId: myId }, { calleeId: myId }]
      },
      { $addToSet: { hiddenFor: myId } },
      { new: true }
    );
    if (!updated) {
      const err = new Error('Call log not found.');
      err.code = 'NOT_FOUND';
      throw err;
    }
    return { ok: true, callId: cleanId };
  }

  const all = readLocalCalls();
  const idx = all.findIndex(
    (c) => String(c.callId || c.id) === cleanId && (String(c.callerId) === myId || String(c.calleeId) === myId)
  );
  if (idx === -1) {
    const err = new Error('Call log not found.');
    err.code = 'NOT_FOUND';
    throw err;
  }
  const prevHidden = Array.isArray(all[idx].hiddenFor) ? all[idx].hiddenFor.map(String) : [];
  if (!prevHidden.includes(myId)) {
    prevHidden.push(myId);
    all[idx] = { ...all[idx], hiddenFor: prevHidden };
    writeLocalCalls(all);
  }
  return { ok: true, callId: cleanId };
}

async function clearCallHistory({ currentUser, partnerId = '' } = {}) {
  const myId = String((currentUser && currentUser.id) || '');
  if (!myId) return { ok: true, clearedCount: 0 };
  const cleanPartnerId = String(partnerId || '').trim();
  const targetKey = cleanPartnerId ? makeThreadKey(myId, cleanPartnerId) : '';

  if (mode === 'mongodb') {
    const query = targetKey
      ? { threadKey: targetKey, hiddenFor: { $ne: myId } }
      : { $or: [{ callerId: myId }, { calleeId: myId }], hiddenFor: { $ne: myId } };
    const res = await CallLog.updateMany(query, { $addToSet: { hiddenFor: myId } });
    return { ok: true, clearedCount: Number(res.modifiedCount || 0) };
  }

  const all = readLocalCalls();
  let clearedCount = 0;
  for (let i = 0; i < all.length; i += 1) {
    const norm = normalizeCallLog(all[i]);
    const belongs = targetKey ? norm.threadKey === targetKey : norm.callerId === myId || norm.calleeId === myId;
    if (!belongs || !isVisibleToUser(norm, myId)) continue;
    const prevHidden = Array.isArray(all[i].hiddenFor) ? all[i].hiddenFor.map(String) : [];
    prevHidden.push(myId);
    all[i] = { ...all[i], hiddenFor: prevHidden };
    clearedCount += 1;
  }
  if (clearedCount > 0) writeLocalCalls(all);
  return { ok: true, clearedCount };
}

async function getPublicPortalStats() {
  if (mode === 'mongodb') {
    const [contractsCount, contractorsCount, responsiveCount, documentsCount, profilesCount] = await Promise.all([
      ContractConfig.countDocuments(),
      Contractor.countDocuments(),
      Contractor.countDocuments({ qualification: 'Responsive' }),
      ContractorDocument.countDocuments(),
      ContractorProfile.countDocuments()
    ]);
    return {
      contractsCount,
      contractorsCount,
      responsiveCount,
      documentsCount,
      profilesCount
    };
  }

  const contracts = readLocalContracts();
  const contractors = readLocalContractors();
  const documents = readLocalDocuments();
  const profiles = readLocalProfiles();
  return {
    contractsCount: contracts.length,
    contractorsCount: contractors.length,
    responsiveCount: contractors.filter((c) => c.qualification === 'Responsive').length,
    documentsCount: documents.length,
    profilesCount: profiles.length
  };
}

module.exports = {
  initStorage,
  listContracts,
  getContract,
  createContract,
  updateContract,
  deleteContract,
  listContractors,
  getContractor,
  createContractor,
  updateContractor,
  deleteContractor,
  listContractorDocuments,
  getContractorDocument,
  createContractorDocument,
  deleteContractorDocument,
  recompareContractorDocument,
  lookupContractorByCida,
  listKnownCidaProfiles,
  countUsers,
  hasAdminUser,
  createUserAccount,
  authenticateUser,
  findUserById,
  listUsers,
  updateUserProfile,
  updateUserStatus,
  updateUserPermissions,
  changeUserPassword,
  generatePersonalRecoveryKey,
  requestStaffPasswordReset,
  issueAdminResetCode,
  dismissPasswordResetRequest,
  completePasswordResetWithCode,
  completePasswordResetWithRecoveryKey,
  adminEmergencyResetPassword,
  deleteUser,
  getDashboardSummary,
  getPublicPortalStats,
  getNotifications,
  deleteNotification,
  clearNotifications,
  recordActivity,
  recordAuditTrail,
  listAuditTrail,
  listMessageThreads,
  getThreadMessages,
  clearThreadMessages,
  createMessage,
  deleteMessage,
  resolveConversationPartner,
  checkChatAllowed,
  getOrCreateVapidKeys,
  savePushSubscription,
  removePushSubscription,
  listPushSubscriptionsForUser,
  saveCallLog,
  listCallHistory,
  deleteCallHistoryEntry,
  clearCallHistory,
  getStatus
};
