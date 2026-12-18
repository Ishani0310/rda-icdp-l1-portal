require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const storage = require('./lib/storage');
const L1Schema = require('./public/l1-schema');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const APP_PASSWORD = (process.env.APP_PASSWORD || '').trim();
const activeTokens = new Set();

app.use(express.json({ limit: '2mb' }));
app.use(
  express.static(path.join(__dirname, 'public'), {
    etag: false,
    maxAge: 0,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store');
    }
  })
);

function requireAuth(req, res, next) {
  if (!APP_PASSWORD) return next();
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !activeTokens.has(token)) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  return next();
}

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    authRequired: Boolean(APP_PASSWORD),
    storage: storage.getStatus()
  });
});

app.post('/api/login', (req, res) => {
  if (!APP_PASSWORD) {
    return res.json({ ok: true, authRequired: false });
  }
  const password = String((req.body && req.body.password) || '');
  if (password !== APP_PASSWORD) {
    return res.status(401).json({ error: 'Incorrect staff password' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  activeTokens.add(token);
  return res.json({ ok: true, token, authRequired: true });
});

app.get('/api/schema', requireAuth, (req, res) => {
  res.json({
    sections: L1Schema.SECTIONS,
    configFields: L1Schema.CONFIG_FIELDS,
    storage: storage.getStatus()
  });
});

// CIDA Profile Lookup (Auto-fill non-changing company details across contracts)
app.get('/api/contractors/cida-profiles', requireAuth, async (req, res) => {
  try {
    const profiles = await storage.listKnownCidaProfiles();
    res.json({ profiles });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/contractors/lookup-cida', requireAuth, async (req, res) => {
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
app.get('/api/contracts', requireAuth, async (req, res) => {
  try {
    const contracts = await storage.listContracts();
    res.json({ contracts, storage: storage.getStatus() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/contracts/:contractId', requireAuth, async (req, res) => {
  try {
    const contract = await storage.getContract(req.params.contractId);
    if (!contract) return res.status(404).json({ error: 'Contract not found' });
    res.json({ contract });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/contracts', requireAuth, async (req, res) => {
  try {
    const created = await storage.createContract(req.body || {});
    res.status(201).json({ contract: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/contracts/:contractId', requireAuth, async (req, res) => {
  try {
    const contract = await storage.updateContract(req.params.contractId, req.body || {});
    if (!contract) return res.status(404).json({ error: 'Contract not found' });
    const contractors = await storage.listContractors(req.params.contractId);
    res.json({ contract, contractors });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/contracts/:contractId', requireAuth, async (req, res) => {
  try {
    const ok = await storage.deleteContract(req.params.contractId);
    if (!ok) return res.status(404).json({ error: 'Contract not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Contractors API (scoped per Contract)
app.get('/api/contracts/:contractId/contractors', requireAuth, async (req, res) => {
  try {
    const contract = await storage.getContract(req.params.contractId);
    if (!contract) return res.status(404).json({ error: 'Contract not found' });
    const contractors = await storage.listContractors(req.params.contractId);
    res.json({ contract, contractors, storage: storage.getStatus() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/contracts/:contractId/contractors/:id', requireAuth, async (req, res) => {
  try {
    const contractor = await storage.getContractor(req.params.contractId, req.params.id);
    if (!contractor) return res.status(404).json({ error: 'Contractor not found' });
    res.json({ contractor });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/contracts/:contractId/contractors', requireAuth, async (req, res) => {
  try {
    const created = await storage.createContractor(req.params.contractId, req.body || {});
    res.status(201).json({ contractor: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/contracts/:contractId/contractors/:id', requireAuth, async (req, res) => {
  try {
    const updated = await storage.updateContractor(req.params.contractId, req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Contractor not found' });
    res.json({ contractor: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/contracts/:contractId/contractors/:id', requireAuth, async (req, res) => {
  try {
    const ok = await storage.deleteContractor(req.params.contractId, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Contractor not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function start() {
  const status = await storage.initStorage();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`L1 Evaluation Form Portal running on http://localhost:${PORT} [${status.connectionLabel}]`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
