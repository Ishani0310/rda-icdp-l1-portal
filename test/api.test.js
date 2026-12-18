const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const L1Schema = require('../public/l1-schema');

function startTestServer(port, dataDir, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: {
        ...process.env,
        PORT: String(port),
        DATA_DIR: dataDir,
        MONGODB_URI: '',
        MONGO_URL: '',
        DATABASE_URL: '',
        APP_PASSWORD: '',
        ...extraEnv
      }
    });

    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error(`Server startup timeout. stderr: ${stderr}`));
    }, 8000);

    proc.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('running on')) {
        clearTimeout(timer);
        resolve(proc);
      }
    });

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('exit', (code) => {
      if (code !== null && code !== 0) {
        clearTimeout(timer);
        reject(new Error(`Server exited early (${code}): ${stderr}`));
      }
    });
  });
}

test('L1Schema computes Working Capital, Liquid Asset, Sub Total 1, and Percentage Change accurately', () => {
  const cfg = {
    requirements: {
      engineerEstimateSubTotal1: 500000000
    }
  };
  const derived = L1Schema.computeDerivedFields(
    {
      currentAssets2025: 400000000,
      currentLiabilities2025: 150000000,
      lineOfCredit: 300000000,
      currentContractCommitment: 200000000,
      loanInstallments2Years: 10000000,
      pendingLitigation: 5000000,
      readOutBidPrice: 600000000,
      arithmeticalBidPrice: 610000000,
      discountAmount: 10000000,
      physicalContingencies: 20000000,
      priceContingencies: 15000000,
      provisionalSum: 15000000
    },
    cfg
  );

  assert.equal(derived.workingCapital, 250000000);
  assert.equal(derived.lineOfCreditConsidered, 250000000);
  assert.equal(derived.liquidAssetAvailable, 435);
  assert.equal(derived.correctionError, 10000000);
  assert.equal(derived.totalBidAfterDiscount, 600000000);
  assert.equal(derived.subTotal1, 550000000);
  assert.equal(derived.percentageChange, 10);
});

test('Multi-contract API endpoints isolate contractors and calculate ranks per Contract Number', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-test-'));
  const port = 3499;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    const c1 = await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contractNumber: 'TEST-LOT-01',
        project: 'Test Project 1',
        requirements: { engineerEstimateSubTotal1: 500000000 }
      })
    }).then((r) => r.json());
    assert.equal(c1.contract.contractNumber, 'TEST-LOT-01');

    const c2 = await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contractNumber: 'TEST-LOT-02',
        project: 'Test Project 2',
        requirements: { engineerEstimateSubTotal1: 300000000 }
      })
    }).then((r) => r.json());

    const b1 = await fetch(`${base}/api/contracts/${c1.contract.id}/contractors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cidaRegNo: 'C-101',
        bidderName: 'Contractor Alpha',
        arithmeticalBidPrice: 600000000,
        qualification: 'Responsive'
      })
    }).then((r) => r.json());
    assert.equal(b1.contractor.cidaRegNo, 'C-101');
    assert.equal(b1.contractor.bidderName, 'Contractor Alpha');

    const dupCida = await fetch(`${base}/api/contracts/${c1.contract.id}/contractors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cidaRegNo: 'c-101',
        bidderName: 'Duplicate CIDA in Same Contract'
      })
    });
    assert.equal(dupCida.status, 400);

    const b2 = await fetch(`${base}/api/contracts/${c1.contract.id}/contractors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cidaRegNo: 'C-102',
        bidderName: 'Contractor Beta',
        arithmeticalBidPrice: 520000000,
        qualification: 'Responsive'
      })
    }).then((r) => r.json());
    assert.equal(b2.contractor.bidderName, 'Contractor Beta');

    const lot2Bidder = await fetch(`${base}/api/contracts/${c2.contract.id}/contractors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cidaRegNo: 'C-101',
        bidderName: 'Contractor Alpha in Lot 2',
        arithmeticalBidPrice: 330000000,
        qualification: 'Responsive'
      })
    }).then((r) => r.json());
    assert.equal(lot2Bidder.contractor.percentageChange, 10);
    assert.equal(lot2Bidder.contractor.rank, 1);

    const list1 = await fetch(`${base}/api/contracts/${c1.contract.id}/contractors`).then((r) => r.json());
    assert.equal(list1.contractors.length, 2);
    assert.deepEqual(
      list1.contractors.map((x) => ({ name: x.bidderName, rank: x.rank })),
      [
        { name: 'Contractor Alpha', rank: 2 },
        { name: 'Contractor Beta', rank: 1 }
      ]
    );

    const html = await fetch(`${base}/`).then((r) => r.text());
    assert.equal(html.includes('left-sidebar'), true);
    assert.equal(html.includes('nav-logout-btn'), true);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Staff password protection enforces login when APP_PASSWORD is set', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-auth-'));
  const port = 3498;
  const proc = await startTestServer(port, tmpDir, { APP_PASSWORD: 'test-secret-password' });
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.authRequired, true);

    const unauth = await fetch(`${base}/api/contracts`);
    assert.equal(unauth.status, 401);

    const badLogin = await fetch(`${base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong' })
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await fetch(`${base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'test-secret-password' })
    }).then((r) => r.json());
    assert.equal(goodLogin.ok, true);
    assert.ok(goodLogin.token);

    const authed = await fetch(`${base}/api/contracts`, {
      headers: { Authorization: `Bearer ${goodLogin.token}` }
    });
    assert.equal(authed.status, 200);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
