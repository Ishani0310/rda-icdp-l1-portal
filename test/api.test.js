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

test('L1Schema.toNum parses formatted numbers and handles invalid/empty inputs', () => {
  assert.equal(L1Schema.toNum('1,234,567.89'), 1234567.89);
  assert.equal(L1Schema.toNum('  500  '), 500);
  assert.equal(L1Schema.toNum(0), 0);
  assert.equal(L1Schema.toNum(''), null);
  assert.equal(L1Schema.toNum(null), null);
  assert.equal(L1Schema.toNum(undefined), null);
  assert.equal(L1Schema.toNum('not-a-number'), null);
});

test('L1Schema.normalizeDateInput and evaluateFieldStatus handle ISO, slash, dot, and validity dates', () => {
  assert.equal(L1Schema.normalizeDateInput('2026-12-31'), '2026-12-31');
  assert.equal(L1Schema.normalizeDateInput('31/12/2026'), '2026-12-31');
  assert.equal(L1Schema.normalizeDateInput('05.03.2027'), '2027-03-05');
  assert.equal(L1Schema.normalizeDateInput('21-12-2026'), '2026-12-21');
  assert.equal(L1Schema.normalizeDateInput('2026-12-31T10:20:00.000Z'), '2026-12-31');
  assert.equal(L1Schema.normalizeDateInput('150 days'), '');
  assert.equal(L1Schema.formatDateDMY('2026-06-30'), '30-06-2026');
  assert.equal(L1Schema.formatDateDMY('05/03/2027'), '05-03-2027');

  const dateFields = L1Schema.CONFIG_FIELDS.filter((f) => f.type === 'date').map((f) => f.key);
  assert.deepEqual(dateFields, ['bidSecurityValidity', 'bidValidityPeriod']);
  const sectionDateFields = L1Schema.SECTIONS.flatMap((s) => s.fields)
    .filter((f) => f.type === 'date')
    .map((f) => f.key);
  assert.deepEqual(sectionDateFields, ['cidaExpiryDate', 'bidSecurityValidity', 'bidValidityPeriod']);

  const bidSecField = L1Schema.SECTIONS[1].fields.find((f) => f.key === 'bidSecurityValidity');
  const cfg = { requirements: { bidSecurityValidity: '2026-06-30' } };
  assert.equal(L1Schema.getFieldRequirementDisplay(bidSecField, cfg), '30-06-2026');
  assert.equal(L1Schema.evaluateFieldStatus(bidSecField, '2026-07-15', cfg), 'pass');
  assert.equal(L1Schema.evaluateFieldStatus(bidSecField, '2026-06-30', cfg), 'pass');
  assert.equal(L1Schema.evaluateFieldStatus(bidSecField, '2026-06-01', cfg), 'warn');
});

test('L1Schema.getFieldRequirementDisplay and evaluateFieldStatus handle dynamic & static requirements', () => {
  const cfg = {
    requirements: {
      specialty: 'Highways',
      keyActivityAsphalt: 82700,
      liquidAssetAvailable: 395
    }
  };

  const asphaltField = L1Schema.SECTIONS[2].fields.find((f) => f.key === 'keyActivityAsphalt');
  assert.equal(L1Schema.getFieldRequirementDisplay(asphaltField, cfg), '82,700.00 m²/year');
  assert.equal(L1Schema.evaluateFieldStatus(asphaltField, 90000, cfg), 'pass');
  assert.equal(L1Schema.evaluateFieldStatus(asphaltField, 50000, cfg), 'fail');
  assert.equal(L1Schema.evaluateFieldStatus(asphaltField, '', cfg), 'empty');

  const specialtyField = L1Schema.SECTIONS[0].fields.find((f) => f.key === 'specialty');
  assert.equal(L1Schema.getFieldRequirementDisplay(specialtyField, cfg), 'Highways');
  assert.equal(L1Schema.evaluateFieldStatus(specialtyField, 'highways', cfg), 'pass');
  assert.equal(L1Schema.evaluateFieldStatus(specialtyField, 'Bridges', cfg), 'warn');

  const netWorthField = L1Schema.SECTIONS[3].fields.find((f) => f.key === 'avgNetWorth');
  assert.equal(L1Schema.evaluateFieldStatus(netWorthField, 10, cfg), 'pass');
  assert.equal(L1Schema.evaluateFieldStatus(netWorthField, -5, cfg), 'fail');

  const formOfBidField = L1Schema.SECTIONS[1].fields.find((f) => f.key === 'formOfBid');
  assert.equal(L1Schema.evaluateFieldStatus(formOfBidField, 'Submitted', cfg), 'pass');
  assert.equal(L1Schema.evaluateFieldStatus(formOfBidField, 'Not Submitted', cfg), 'warn');
});

test('L1Schema.computeDerivedFields handles full calculations, negative WC, and partial inputs', () => {
  const cfg = { requirements: { engineerEstimateSubTotal1: 500000000 } };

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
  assert.equal(derived.subTotal1, 600000000);
  assert.equal(derived.percentageChange, 20);

  const exactTender = L1Schema.computeDerivedFields(
    {
      arithmeticalBidPrice: 217168965,
      physicalContingencies: 18561450,
      priceContingencies: 12993015,
      provisionalSum: 35520000
    },
    { requirements: { engineerEstimateSubTotal1: 178741141.3 } }
  );
  assert.equal(exactTender.subTotal1, 217168965);
  assert.equal(exactTender.percentageChange, 21.5);

  const negativeWc = L1Schema.computeDerivedFields(
    {
      currentAssets2025: 100000000,
      currentLiabilities2025: 150000000,
      lineOfCredit: 50000000
    },
    cfg
  );
  assert.equal(negativeWc.workingCapital, -50000000);
  assert.equal(negativeWc.lineOfCreditConsidered, 0);
  assert.equal(negativeWc.liquidAssetAvailable, -50);

  const blank = L1Schema.computeDerivedFields({}, {});
  assert.equal(blank.workingCapital, null);
  assert.equal(blank.liquidAssetAvailable, null);
  assert.equal(blank.subTotal1, null);
  assert.equal(blank.percentageChange, null);
});

test('L1Schema.assignRanks ranks only responsive contractors with positive Sub Total 1', () => {
  const cfg = { requirements: { engineerEstimateSubTotal1: 1000 } };
  const ranked = L1Schema.assignRanks(
    [
      { id: '1', bidderName: 'Non-Resp Cheap', arithmeticalBidPrice: 500, qualification: 'Non-Responsive' },
      { id: '2', bidderName: 'Resp Higher', arithmeticalBidPrice: 1200, qualification: 'Responsive' },
      { id: '3', bidderName: 'Resp Lowest', arithmeticalBidPrice: 900, qualification: 'Responsive' },
      { id: '4', bidderName: 'Pending No Price', qualification: 'Pending' }
    ],
    cfg
  );

  assert.equal(ranked.find((x) => x.id === '1').rank, null);
  assert.equal(ranked.find((x) => x.id === '2').rank, 2);
  assert.equal(ranked.find((x) => x.id === '3').rank, 1);
  assert.equal(ranked.find((x) => x.id === '4').rank, null);
});

test('Full Contract & Contractor CRUD, validation, comments/flags, cascading delete, and static routes', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-full-'));
  const port = 3497;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;

  try {
    // Health & Initial Admin Setup
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.authRequired, true);
    assert.equal(health.setupRequired, true);
    assert.equal((await fetch(`${base}/api/contracts`)).status, 401);

    const setupRes = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Portal Admin',
        email: 'admin@rda.local',
        designation: 'Project Engineer',
        password: 'admin-password-123'
      })
    }).then((r) => r.json());
    assert.equal(setupRes.ok, true);
    assert.ok(setupRes.token);

    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${setupRes.token}`
    };
    const apiFetch = (url, opts = {}) =>
      fetch(url, {
        ...opts,
        headers: { ...authHeaders, ...(opts.headers || {}) }
      });

    const schema = await apiFetch(`${base}/api/schema`).then((r) => r.json());
    assert.equal(schema.sections.length, 7);
    assert.equal(schema.sections[0].fields[0].key, 'cidaRegNo');
    assert.equal(schema.sections[1].fields[0].label, 'Bid Security Bank');

    // Contract validation & creation
    const missingNum = await apiFetch(`${base}/api/contracts`, {
      method: 'POST',
      body: JSON.stringify({ project: 'No Contract No' })
    });
    assert.equal(missingNum.status, 400);

    const c1Res = await apiFetch(`${base}/api/contracts`, {
      method: 'POST',
      body: JSON.stringify({
        contractNumber: 'LOT-01',
        project: 'Road A',
        requirements: { engineerEstimateSubTotal1: 500000000 }
      })
    }).then((r) => r.json());
    const c1Id = c1Res.contract.id;

    const dupContract = await apiFetch(`${base}/api/contracts`, {
      method: 'POST',
      body: JSON.stringify({ contractNumber: 'lot-01' })
    });
    assert.equal(dupContract.status, 400);

    const c2Res = await apiFetch(`${base}/api/contracts`, {
      method: 'POST',
      body: JSON.stringify({
        contractNumber: 'LOT-02',
        project: 'Road B',
        requirements: { engineerEstimateSubTotal1: 300000000 }
      })
    }).then((r) => r.json());
    const c2Id = c2Res.contract.id;

    const singleContract = await apiFetch(`${base}/api/contracts/${c1Id}`).then((r) => r.json());
    assert.equal(singleContract.contract.contractNumber, 'LOT-01');
    const missingContract = await apiFetch(`${base}/api/contracts/nonexistent-id`);
    assert.equal(missingContract.status, 404);

    // Contractor validation & creation
    const missingCida = await apiFetch(`${base}/api/contracts/${c1Id}/contractors`, {
      method: 'POST',
      body: JSON.stringify({ bidderName: 'Missing CIDA Co' })
    });
    assert.equal(missingCida.status, 400);

    const missingName = await apiFetch(`${base}/api/contracts/${c1Id}/contractors`, {
      method: 'POST',
      body: JSON.stringify({ cidaRegNo: 'C-999' })
    });
    assert.equal(missingName.status, 400);

    const b1 = await apiFetch(`${base}/api/contracts/${c1Id}/contractors`, {
      method: 'POST',
      body: JSON.stringify({
        cidaRegNo: 'C-101',
        bidderName: 'Contractor Alpha',
        address: 'Colombo 05',
        cidaExpiryDate: '27.05.2027',
        grade: 'CS-2',
        specialty: 'Highways',
        vatNo: '114007650-7000',
        eligibilityCountry: 'Sri Lanka',
        avgAnnualTurnover: 2500,
        arithmeticalBidPrice: 600000000,
        qualification: 'Responsive',
        comments: { cidaRegNo: 'Verified original' },
        flags: { cidaRegNo: 'highlight' },
        remarks: 'All clear'
      })
    }).then((r) => r.json());
    assert.equal(b1.contractor.cidaRegNo, 'C-101');
    assert.equal(b1.contractor.comments.cidaRegNo, 'Verified original');
    assert.equal(b1.contractor.flags.cidaRegNo, 'highlight');

    // CIDA lookup for auto-fill across contracts (case-insensitive, fixed fields only)
    const lookupHit = await apiFetch(`${base}/api/contractors/lookup-cida?cida=c-101`).then((r) => r.json());
    assert.equal(lookupHit.found, true);
    assert.equal(lookupHit.profile.sourceContractNumber, 'LOT-01');
    assert.equal(lookupHit.profile.fixedFields.bidderName, 'Contractor Alpha');
    assert.equal(lookupHit.profile.fixedFields.address, 'Colombo 05');
    assert.equal(lookupHit.profile.fixedFields.grade, 'CS-2');
    assert.equal(lookupHit.profile.fixedFields.avgAnnualTurnover, undefined);
    assert.equal(lookupHit.profile.carryOverFields, undefined);

    const lookupMiss = await apiFetch(`${base}/api/contractors/lookup-cida?cida=NO-SUCH-CIDA`).then((r) => r.json());
    assert.equal(lookupMiss.found, false);

    const cidaProfiles = await apiFetch(`${base}/api/contractors/cida-profiles`).then((r) => r.json());
    assert.equal(cidaProfiles.profiles.some((p) => p.cidaRegNo === 'C-101'), true);

    const dupCida = await apiFetch(`${base}/api/contracts/${c1Id}/contractors`, {
      method: 'POST',
      body: JSON.stringify({ cidaRegNo: 'c-101', bidderName: 'Duplicate' })
    });
    assert.equal(dupCida.status, 400);

    const b2 = await apiFetch(`${base}/api/contracts/${c1Id}/contractors`, {
      method: 'POST',
      body: JSON.stringify({
        cidaRegNo: 'C-102',
        bidderName: 'Contractor Beta',
        arithmeticalBidPrice: 520000000,
        qualification: 'Responsive'
      })
    }).then((r) => r.json());

    const healthWithStats = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(healthWithStats.publicStats.contractsCount, 2);
    assert.equal(healthWithStats.publicStats.contractorsCount, 2);
    assert.equal(healthWithStats.publicStats.responsiveCount, 2);
    assert.equal(healthWithStats.publicStats.profilesCount, 2);
    assert.equal(JSON.stringify(healthWithStats.publicStats).includes('Contractor Alpha'), false);

    // Same CIDA allowed in LOT-02
    const lot2B1 = await apiFetch(`${base}/api/contracts/${c2Id}/contractors`, {
      method: 'POST',
      body: JSON.stringify({
        cidaRegNo: 'C-101',
        bidderName: 'Contractor Alpha in Lot 2',
        arithmeticalBidPrice: 330000000,
        qualification: 'Responsive'
      })
    }).then((r) => r.json());
    assert.equal(lot2B1.contractor.percentageChange, 10);
    assert.equal(lot2B1.contractor.rank, 1);

    // Get & Update contractor
    const fetchedB1 = await apiFetch(`${base}/api/contracts/${c1Id}/contractors/${b1.contractor.id}`).then((r) => r.json());
    assert.equal(fetchedB1.contractor.rank, 2);

    const updateDupCida = await apiFetch(`${base}/api/contracts/${c1Id}/contractors/${b2.contractor.id}`, {
      method: 'PUT',
      body: JSON.stringify({ cidaRegNo: 'C-101', bidderName: 'Contractor Beta' })
    });
    assert.equal(updateDupCida.status, 400);

    const updatedB2 = await apiFetch(`${base}/api/contracts/${c1Id}/contractors/${b2.contractor.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        cidaRegNo: 'C-102',
        bidderName: 'Contractor Beta Updated',
        arithmeticalBidPrice: 520000000,
        qualification: 'Responsive'
      })
    }).then((r) => r.json());
    assert.equal(updatedB2.contractor.bidderName, 'Contractor Beta Updated');

    // Update contract estimate & verify contractor % change updates
    const updatedCfg = await apiFetch(`${base}/api/contracts/${c1Id}`, {
      method: 'PUT',
      body: JSON.stringify({
        contractNumber: 'LOT-01',
        project: 'Road A Updated',
        requirements: { engineerEstimateSubTotal1: 600000000 }
      })
    }).then((r) => r.json());
    assert.equal(updatedCfg.contractors.find((x) => x.id === b1.contractor.id).percentageChange, 0);

    // Contracts list counts
    const allContracts = await apiFetch(`${base}/api/contracts`).then((r) => r.json());
    assert.equal(allContracts.contracts.length, 2);
    assert.equal(allContracts.contracts.find((x) => x.id === c1Id).contractorCount, 2);
    assert.equal(allContracts.contracts.find((x) => x.id === c1Id).responsiveCount, 2);

    // Dashboard summary counts, lowest bid, and recent submissions
    const dash = await apiFetch(`${base}/api/dashboard`).then((r) => r.json());
    assert.equal(dash.ok, true);
    assert.equal(dash.totals.contracts, 3 - 1);
    assert.equal(dash.totals.submissions, 3);
    assert.equal(dash.totals.responsive, 3);
    assert.equal(dash.totals.uniqueContractors >= 2, true);
    const dashC1 = dash.contractsSummary.find((x) => x.id === c1Id);
    assert.equal(dashC1.lowestBidderName, 'Contractor Beta Updated');
    assert.equal(dashC1.lowestEvaluatedBid, 520000000);
    assert.equal(dash.recentSubmissions.length, 3);

    // Delete contractor
    const delB1 = await apiFetch(`${base}/api/contracts/${c1Id}/contractors/${b1.contractor.id}`, { method: 'DELETE' });
    assert.equal(delB1.status, 200);
    const afterDelB1 = await apiFetch(`${base}/api/contracts/${c1Id}/contractors/${b1.contractor.id}`);
    assert.equal(afterDelB1.status, 404);

    // Delete contract cascades contractors, while ContractorProfile keeps fixed details for future tenders
    const delC1 = await apiFetch(`${base}/api/contracts/${c1Id}`, { method: 'DELETE' });
    assert.equal(delC1.status, 200);
    const afterDelC1 = await apiFetch(`${base}/api/contracts/${c1Id}/contractors`);
    assert.equal(afterDelC1.status, 404);

    const profileStillExists = await apiFetch(`${base}/api/contractors/lookup-cida?cida=C-101`).then((r) => r.json());
    assert.equal(profileStillExists.found, true);
    assert.equal(profileStillExists.profile.fixedFields.bidderName, 'Contractor Alpha in Lot 2');
    assert.equal(profileStillExists.profile.fixedFields.address, 'Colombo 05');

    // Static UI assets & PWA manifest/icons
    for (const asset of [
      '/',
      '/app.js',
      '/l1-schema.js',
      '/styles.css',
      '/rda-infrastructure-bg.jpg',
      '/manifest.webmanifest',
      '/sw.js',
      '/poll-worker.js',
      '/icons/icon-192.png',
      '/icons/icon-512.png',
      '/icons/apple-touch-icon.png'
    ]) {
      const res = await fetch(`${base}${asset}`);
      assert.equal(res.status, 200, `Expected 200 for ${asset}`);
    }
    const manifestRes = await fetch(`${base}/manifest.webmanifest`);
    assert.ok((manifestRes.headers.get('content-type') || '').includes('application/manifest+json'));
    const manifestJson = await manifestRes.json();
    assert.equal(manifestJson.display, 'standalone');
    assert.ok(Array.isArray(manifestJson.icons) && manifestJson.icons.length >= 2);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('User registration, pending block, Admin approval/rejection/deletion workflow', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-users-'));
  const port = 3499;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Setup initial admin
    const adminSetup = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Chief Engineer',
        email: 'admin@rda.gov.lk',
        password: 'super-admin-pass'
      })
    }).then((r) => r.json());
    assert.equal(adminSetup.ok, true);
    const adminHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminSetup.token}`
    };

    // Second setup attempt must fail with 403
    const secondSetup = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Rogue Admin',
        email: 'rogue@rda.gov.lk',
        password: 'password123'
      })
    });
    assert.equal(secondSetup.status, 403);

    // 2. Public user registration creates a pending account without issuing a token
    const regRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Nimal Perera',
        email: 'nimal@rda.gov.lk',
        designation: 'Technical Officer',
        password: 'staff-pass-123'
      })
    });
    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    assert.equal(regJson.pendingApproval, true);
    assert.equal(regJson.token, undefined);
    assert.equal(regJson.user.status, 'pending');
    assert.ok(regJson.pendingNoticeToken && regJson.vapidPublicKey);
    const staffId = regJson.user.id;

    // Pending user can subscribe for approval device push and check pending status using pendingNoticeToken
    const badPendingSub = await fetch(`${base}/api/push/pending-subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: staffId,
        email: 'nimal@rda.gov.lk',
        token: 'wrong-token',
        subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/pending-1', keys: { p256dh: 'K1', auth: 'A1' } }
      })
    });
    assert.equal(badPendingSub.status, 403);

    const goodPendingSub = await fetch(`${base}/api/push/pending-subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: staffId,
        email: 'nimal@rda.gov.lk',
        token: regJson.pendingNoticeToken,
        subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/pending-1', keys: { p256dh: 'K1', auth: 'A1' } }
      })
    });
    assert.equal(goodPendingSub.status, 201);

    const statusBefore = await fetch(
      `${base}/api/auth/pending-status?userId=${encodeURIComponent(staffId)}&email=${encodeURIComponent('nimal@rda.gov.lk')}&token=${encodeURIComponent(regJson.pendingNoticeToken)}`
    ).then((r) => r.json());
    assert.equal(statusBefore.status, 'pending');

    // 3. Pending user cannot log in until approved
    const pendingLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nimal@rda.gov.lk', password: 'staff-pass-123' })
    });
    assert.equal(pendingLogin.status, 403);
    const pendingLoginJson = await pendingLogin.json();
    assert.equal(pendingLoginJson.code, 'PENDING_APPROVAL');
    assert.ok(pendingLoginJson.pendingNoticeToken && pendingLoginJson.pendingUserId === staffId);

    // 4. Admin sees pending user in list and dashboard (notifications remain focused on activity only), then approves
    const listRes = await fetch(`${base}/api/admin/users`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(listRes.counts.pending, 1);

    const dashRes = await fetch(`${base}/api/dashboard`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(dashRes.totals.pendingApprovals, 1);

    const adminNotifs = await fetch(`${base}/api/notifications`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(adminNotifs.ok, true);
    assert.equal(adminNotifs.notifications.some((n) => n.category === 'approval'), false);

    const approveRes = await fetch(`${base}/api/admin/users/${staffId}/approve`, {
      method: 'POST',
      headers: adminHeaders
    });
    assert.equal(approveRes.status, 200);
    const approveJson = await approveRes.json();
    assert.equal(approveJson.user.status, 'approved');

    const statusAfter = await fetch(
      `${base}/api/auth/pending-status?userId=${encodeURIComponent(staffId)}&email=${encodeURIComponent('nimal@rda.gov.lk')}&token=${encodeURIComponent(regJson.pendingNoticeToken)}`
    ).then((r) => r.json());
    assert.equal(statusAfter.status, 'approved');

    // 5. Approved user can now log in and update own profile (name, email, designation, avatar), but cannot access admin routes
    const staffLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nimal@rda.gov.lk', password: 'staff-pass-123' })
    }).then((r) => r.json());
    assert.equal(staffLogin.ok, true);
    assert.ok(staffLogin.token);
    const staffHeaders = { Authorization: `Bearer ${staffLogin.token}` };

    const profileUpdate = await fetch(`${base}/api/auth/profile`, {
      method: 'PUT',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Nimal Perera Updated',
        email: 'nimal@rda.gov.lk',
        designation: 'Senior Technical Officer',
        avatarUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
      })
    }).then((r) => r.json());
    assert.equal(profileUpdate.ok, true);
    assert.equal(profileUpdate.user.fullName, 'Nimal Perera Updated');
    assert.equal(profileUpdate.user.designation, 'Senior Technical Officer');
    assert.ok(profileUpdate.user.avatarUrl.startsWith('data:image/png'));

    // Other users immediately see the updated profile photo across Threads, Admin Users, and Notifications
    const adminThreads = await fetch(`${base}/api/messages/threads`, { headers: adminHeaders }).then((r) => r.json());
    const nimalThread = adminThreads.threads.find((t) => t.partnerId === staffId);
    assert.ok(nimalThread && nimalThread.avatarUrl === profileUpdate.user.avatarUrl);

    const adminUsersList = await fetch(`${base}/api/admin/users`, { headers: adminHeaders }).then((r) => r.json());
    const nimalAdminRow = adminUsersList.users.find((u) => u.id === staffId);
    assert.ok(nimalAdminRow && nimalAdminRow.avatarUrl === profileUpdate.user.avatarUrl);

    const adminNotifsAfterPhoto = await fetch(`${base}/api/notifications`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(adminNotifsAfterPhoto.ok, true);

    const dupEmailProfile = await fetch(`${base}/api/auth/profile`, {
      method: 'PUT',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Nimal',
        email: 'admin@rda.gov.lk',
        designation: 'Tech'
      })
    });
    assert.equal(dupEmailProfile.status, 409);

    assert.equal((await fetch(`${base}/api/contracts`, { headers: staffHeaders })).status, 200);
    assert.equal((await fetch(`${base}/api/admin/users`, { headers: staffHeaders })).status, 403);

    // 5b. Dynamic Admin-controlled Staff Permissions (No Read -> Read Only -> Edit -> Full Access)
    await fetch(`${base}/api/admin/users/${staffId}/permissions`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        permissions: { canRead: false, canCreate: false, canEdit: false, canDelete: false }
      })
    });
    // Dashboard overview remains visible to all approved users, while contract details require canRead
    assert.equal((await fetch(`${base}/api/dashboard`, { headers: staffHeaders })).status, 200);
    assert.equal((await fetch(`${base}/api/contracts`, { headers: staffHeaders })).status, 403);

    const setReadOnly = await fetch(`${base}/api/admin/users/${staffId}/permissions`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        permissions: { canRead: true, canCreate: false, canEdit: false, canDelete: false }
      })
    }).then((r) => r.json());
    assert.equal(setReadOnly.ok, true);
    assert.equal(setReadOnly.user.permissions.canEdit, false);

    // Staff can read contracts & dashboard, but Create/Edit/Delete immediately return 403 without re-login
    assert.equal((await fetch(`${base}/api/dashboard`, { headers: staffHeaders })).status, 200);
    const deniedCreate = await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contractNumber: 'PERM-TEST-01', project: 'Denied Create' })
    });
    assert.equal(deniedCreate.status, 403);

    // Create a contract as Admin so staff can test Edit & Delete permissions
    const permContract = await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ contractNumber: 'PERM-01', project: 'Permission Test Road' })
    }).then((r) => r.json());
    const permCid = permContract.contract.id;

    const deniedEdit = await fetch(`${base}/api/contracts/${permCid}`, {
      method: 'PUT',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contractNumber: 'PERM-01', project: 'Blocked Update' })
    });
    assert.equal(deniedEdit.status, 403);

    const deniedDelete = await fetch(`${base}/api/contracts/${permCid}`, {
      method: 'DELETE',
      headers: staffHeaders
    });
    assert.equal(deniedDelete.status, 403);

    // Admin grants Edit-only (still no Create/Delete)
    await fetch(`${base}/api/admin/users/${staffId}/permissions`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        permissions: { canRead: true, canCreate: false, canEdit: true, canDelete: false }
      })
    });
    const allowedEdit = await fetch(`${base}/api/contracts/${permCid}`, {
      method: 'PUT',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contractNumber: 'PERM-01', project: 'Edited By Staff' })
    });
    assert.equal(allowedEdit.status, 200);
    assert.equal(
      (await fetch(`${base}/api/contracts/${permCid}`, { method: 'DELETE', headers: staffHeaders })).status,
      403
    );

    // Admin grants Full Access (including Delete)
    await fetch(`${base}/api/admin/users/${staffId}/permissions`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        permissions: { canRead: true, canCreate: true, canEdit: true, canDelete: true }
      })
    });
    assert.equal(
      (await fetch(`${base}/api/contracts/${permCid}`, { method: 'DELETE', headers: staffHeaders })).status,
      200
    );

    // 5b-2. Activity Notifications (login, logout, new contract, new contractor)
    const notifContract = await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contractNumber: 'NOTIF-01', project: 'Bridge Rehabilitation' })
    }).then((r) => r.json());
    const notifCid = notifContract.contract.id;

    const notifContractor = await fetch(`${base}/api/contracts/${notifCid}/contractors`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cidaRegNo: 'CIDA-NOTIF-1',
        bidderName: 'Alpha Builders Pvt Ltd',
        qualification: 'Responsive'
      })
    }).then((r) => r.json());
    assert.ok(notifContractor.contractor && notifContractor.contractor.id);

    // 5c. Team Direct Messaging (Staff <-> Admin AND Staff <-> Staff, private per pair)
    const staff2Reg = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Kamal Silva',
        email: 'kamal@rda.gov.lk',
        designation: 'Quantity Surveyor',
        password: 'kamal-pass-123'
      })
    }).then((r) => r.json());
    const staff2Id = staff2Reg.user.id;
    await fetch(`${base}/api/admin/users/${staff2Id}/approve`, { method: 'POST', headers: adminHeaders });
    const staff2Login = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kamal@rda.gov.lk', password: 'kamal-pass-123' })
    }).then((r) => r.json());
    const staff2Headers = { Authorization: `Bearer ${staff2Login.token}` };

    const staffSendMsg = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Hello Admin, please enable Read permission for my account.' })
    }).then((r) => r.json());
    assert.equal(staffSendMsg.ok, true);
    assert.equal(staffSendMsg.message.senderRole, 'staff');

    // Staff 1 messages Staff 2 directly (Staff <-> Staff)
    const peerSend = await fetch(`${base}/api/messages/thread/${staff2Id}`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Hi Kamal, please check LOT-02 calculations.' })
    }).then((r) => r.json());
    assert.equal(peerSend.ok, true);

    const staff2Read = await fetch(`${base}/api/messages/thread/${staffId}`, {
      headers: staff2Headers
    }).then((r) => r.json());
    assert.equal(staff2Read.messages.length, 1);
    assert.equal(staff2Read.messages[0].text, 'Hi Kamal, please check LOT-02 calculations.');

    // Admin sees only Admin's thread with Staff 1 (NOT Staff 1 <-> Staff 2 private chat)
    const adminThreadsBefore = await fetch(`${base}/api/messages/threads`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(adminThreadsBefore.totalUnread, 1);

    const adminMsgNotifs = await fetch(`${base}/api/notifications`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(
      adminMsgNotifs.notifications.every((n) =>
        ['login', 'logout', 'contract_created', 'contractor_created'].includes(n.subtype)
      ),
      true
    );
    assert.equal(
      adminMsgNotifs.notifications.some((n) => n.subtype === 'login' && n.message.includes('kamal@rda.gov.lk')),
      true
    );
    assert.equal(
      adminMsgNotifs.notifications.some(
        (n) => n.subtype === 'contract_created' && n.message.includes('NOTIF-01') && n.actorName === 'Nimal Perera Updated'
      ),
      true
    );
    assert.equal(
      adminMsgNotifs.notifications.some(
        (n) =>
          n.subtype === 'contractor_created' &&
          n.message.includes('Alpha Builders Pvt Ltd') &&
          n.actorName === 'Nimal Perera Updated'
      ),
      true
    );

    // Staff notifications show New Contract, New Contractor, and Staff's own login — NOT other users' login/logout
    const staff1Notifs = await fetch(`${base}/api/notifications`, { headers: staffHeaders }).then((r) => r.json());
    assert.equal(
      staff1Notifs.notifications.some((n) => n.subtype === 'login' && n.message.includes('nimal@rda.gov.lk')),
      true
    );
    assert.equal(
      staff1Notifs.notifications.some((n) => n.subtype === 'login' && n.message.includes('kamal@rda.gov.lk')),
      false
    );
    assert.equal(
      staff1Notifs.notifications.some((n) => n.subtype === 'contract_created' && n.message.includes('NOTIF-01')),
      true
    );

    // Logout logs User Signed Out activity visible to Admin
    const staff2LogoutRes = await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: staff2Headers });
    assert.equal(staff2LogoutRes.status, 200);
    const adminAfterLogoutNotifs = await fetch(`${base}/api/notifications`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(
      adminAfterLogoutNotifs.notifications.some((n) => n.subtype === 'logout' && n.message.includes('kamal@rda.gov.lk')),
      true
    );

    // Log Staff 2 back in so remaining peer-messaging checks work with a valid token
    const staff2Relogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kamal@rda.gov.lk', password: 'kamal-pass-123' })
    }).then((r) => r.json());
    staff2Headers.Authorization = `Bearer ${staff2Relogin.token}`;

    const adminReadThread = await fetch(`${base}/api/messages/thread/${staffId}`, {
      headers: adminHeaders
    }).then((r) => r.json());
    assert.equal(adminReadThread.messages.length, 1);

    const adminReply = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ text: 'Sure Nimal, updating your permissions now!' })
    }).then((r) => r.json());
    assert.equal(adminReply.ok, true);
    assert.equal(adminReply.message.senderRole, 'admin');

    const staffThreadsAfter = await fetch(`${base}/api/messages/threads`, { headers: staffHeaders }).then((r) => r.json());
    assert.equal(staffThreadsAfter.totalUnread, 1);

    const staffReadThread = await fetch(`${base}/api/messages/thread/${staffId}`, {
      headers: staffHeaders
    }).then((r) => r.json());
    assert.equal(staffReadThread.messages.length, 2);

    // 5c-2. Staff can delete their own message (but cannot delete Admin's message); Admin can delete messages
    const staffDelAdminMsg = await fetch(`${base}/api/messages/${adminReply.message.id}`, {
      method: 'DELETE',
      headers: staffHeaders
    });
    assert.equal(staffDelAdminMsg.status, 403);

    const tempStaffMsg = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Temporary message to delete' })
    }).then((r) => r.json());
    const staffDelOwn = await fetch(`${base}/api/messages/${tempStaffMsg.message.id}`, {
      method: 'DELETE',
      headers: staffHeaders
    });
    assert.equal(staffDelOwn.status, 200);
    const afterStaffDelete = await fetch(`${base}/api/messages/thread/${staffId}`, {
      headers: staffHeaders
    }).then((r) => r.json());
    assert.equal(afterStaffDelete.messages.some((m) => m.id === tempStaffMsg.message.id), false);

    // 5c-3. Voice messages: valid data:audio payload saves & reads cleanly; invalid audio payload is rejected
    const badAudioRes = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioData: 'https://evil.example/payload.mp3', audioDuration: 5 })
    });
    assert.equal(badAudioRes.status, 400);

    const sampleAudio = 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZw==';
    const voiceSendRes = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioData: sampleAudio, audioDuration: 4 })
    });
    assert.equal(voiceSendRes.status, 201);
    const voiceSendJson = await voiceSendRes.json();
    assert.equal(voiceSendJson.message.audioData, sampleAudio);
    assert.equal(voiceSendJson.message.audioDuration, 4);

    const adminThreadsVoice = await fetch(`${base}/api/messages/threads`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(
      adminThreadsVoice.threads.some((t) => t.lastMessage.includes('Voice message (0:04)')),
      true
    );

    const voiceDelRes = await fetch(`${base}/api/messages/${voiceSendJson.message.id}`, {
      method: 'DELETE',
      headers: staffHeaders
    });
    assert.equal(voiceDelRes.status, 200);

    // 5c-4. Voice call signaling (start, poll incoming, answer, ICE candidates, end, and permission enforcement)
    const callStartRes = await fetch(`${base}/api/calls/start`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        calleeId: staff2Id,
        offer: { type: 'offer', sdp: 'v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\n' }
      })
    });
    assert.equal(callStartRes.status, 201);
    const callStartJson = await callStartRes.json();
    const testCallId = callStartJson.call.id;

    const calleePoll = await fetch(`${base}/api/calls/poll`, { headers: staff2Headers }).then((r) => r.json());
    assert.equal(calleePoll.call && calleePoll.call.id, testCallId);
    assert.equal(calleePoll.call.status, 'ringing');
    assert.equal(calleePoll.call.isCaller, false);

    const answerRes = await fetch(`${base}/api/calls/${testCallId}/answer`, {
      method: 'POST',
      headers: { ...staff2Headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answer: { type: 'answer', sdp: 'v=0\r\no=- 2 2 IN IP4 127.0.0.1\r\n' }
      })
    });
    assert.equal(answerRes.status, 200);

    const candRes = await fetch(`${base}/api/calls/${testCallId}/candidate`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidate: { candidate: 'candidate:1 1 UDP 1 127.0.0.1 9999 typ host' } })
    });
    assert.equal(candRes.status, 200);

    const endCallRes = await fetch(`${base}/api/calls/${testCallId}/end`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'ended' })
    });
    assert.equal(endCallRes.status, 200);
    assert.equal(afterStaffDelete.messages.some((m) => m.id === tempStaffMsg.message.id), false);

    // 5d. Admin controls who Staff can message (block peer staff chat while allowing Admin, then block Admin chat)
    await fetch(`${base}/api/admin/users/${staffId}/permissions`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        permissions: {
          canRead: true,
          canCreate: true,
          canEdit: true,
          canDelete: true,
          canMessageAdmin: true,
          canMessageStaff: false
        }
      })
    });
    const threadsNoPeer = await fetch(`${base}/api/messages/threads`, { headers: staffHeaders }).then((r) => r.json());
    assert.equal(threadsNoPeer.threads.some((t) => t.partnerId === staff2Id), false);
    const blockedPeerSend = await fetch(`${base}/api/messages/thread/${staff2Id}`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Trying to message peer while blocked' })
    });
    assert.equal(blockedPeerSend.status, 403);
    const stillCanMsgAdmin = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Can still reach Admin!' })
    });
    assert.equal(stillCanMsgAdmin.status, 201);

    await fetch(`${base}/api/admin/users/${staffId}/permissions`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        permissions: {
          canRead: true,
          canCreate: true,
          canEdit: true,
          canDelete: true,
          canMessageAdmin: false,
          canMessageStaff: false
        }
      })
    });
    const adminNotice = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ text: 'Important notice from Admin even while replies are blocked.' })
    });
    assert.equal(adminNotice.status, 201);

    const threadsWithAdminReadOnly = await fetch(`${base}/api/messages/threads`, { headers: staffHeaders }).then((r) => r.json());
    const adminThreadEntry = threadsWithAdminReadOnly.threads.find((t) => t.role === 'admin');
    assert.ok(adminThreadEntry);
    assert.equal(adminThreadEntry.canSend, false);

    const staffCanStillReadAdmin = await fetch(`${base}/api/messages/thread/${staffId}`, { headers: staffHeaders }).then((r) => r.json());
    assert.equal(staffCanStillReadAdmin.messages.some((m) => m.text.includes('Important notice from Admin')), true);

    const blockedAdminSend = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Blocked from Admin too' })
    });
    assert.equal(blockedAdminSend.status, 403);

    // Clean up extra test staff user
    await fetch(`${base}/api/admin/users/${staff2Id}`, { method: 'DELETE', headers: adminHeaders });

    // 6. Rejecting user revokes active session immediately and blocks login
    const rejectRes = await fetch(`${base}/api/admin/users/${staffId}/reject`, {
      method: 'POST',
      headers: adminHeaders
    });
    assert.equal(rejectRes.status, 200);
    assert.equal((await fetch(`${base}/api/contracts`, { headers: staffHeaders })).status, 401);

    const rejectedLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nimal@rda.gov.lk', password: 'staff-pass-123' })
    });
    assert.equal(rejectedLogin.status, 403);

    // 7. Deleting user removes account cleanly
    const deleteRes = await fetch(`${base}/api/admin/users/${staffId}`, {
      method: 'DELETE',
      headers: adminHeaders
    });
    assert.equal(deleteRes.status, 200);
    const deletedLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nimal@rda.gov.lk', password: 'staff-pass-123' })
    });
    assert.equal(deletedLogin.status, 401);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Environment Admin credentials bypass initial setup when ADMIN_EMAIL and ADMIN_PASSWORD are set', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-envadmin-'));
  const port = 3498;
  const proc = await startTestServer(port, tmpDir, {
    ADMIN_EMAIL: 'envadmin@rda.gov.lk',
    ADMIN_PASSWORD: 'env-secret-password'
  });
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.authRequired, true);
    assert.equal(health.setupRequired, false);

    assert.equal((await fetch(`${base}/api/contracts`)).status, 401);

    const badLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'envadmin@rda.gov.lk', password: 'wrong' })
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'envadmin@rda.gov.lk', password: 'env-secret-password' })
    }).then((r) => r.json());
    assert.equal(goodLogin.ok, true);
    assert.equal(goodLogin.user.role, 'admin');

    const authed = await fetch(`${base}/api/contracts`, {
      headers: { Authorization: `Bearer ${goodLogin.token}` }
    });
    assert.equal(authed.status, 200);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Password change, recovery keys, and Admin-approved password reset security', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-pwreset-'));
  const port = 3499;
  const proc = await startTestServer(port, tmpDir, {
    ADMIN_RECOVERY_KEY: 'ENV-SERVER-RECOVERY-KEY-2026'
  });
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Setup Admin returns an initial Personal Recovery Key
    const setupRes = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Portal Admin',
        email: 'admin@rda.gov.lk',
        designation: 'Project Engineer',
        password: 'admin-pass-1'
      })
    }).then((r) => r.json());
    assert.equal(setupRes.ok, true);
    assert.ok(setupRes.recoveryKey && setupRes.recoveryKey.length >= 20);
    assert.equal(setupRes.user.hasRecoveryKey, true);
    const adminHeaders = {
      Authorization: `Bearer ${setupRes.token}`,
      'Content-Type': 'application/json'
    };

    // 2. Register and approve a Staff user
    await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Staff Tester',
        email: 'staff@rda.gov.lk',
        designation: 'Technical Officer',
        password: 'staff-pass-1'
      })
    });
    const usersData = await fetch(`${base}/api/admin/users`, { headers: adminHeaders }).then((r) => r.json());
    const staffId = usersData.users.find((u) => u.email === 'staff@rda.gov.lk').id;
    await fetch(`${base}/api/admin/users/${staffId}/approve`, { method: 'POST', headers: adminHeaders });

    // Staff signs in from two simulated devices/sessions
    const staffLogin1 = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@rda.gov.lk', password: 'staff-pass-1' })
    }).then((r) => r.json());
    const staffLogin2 = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@rda.gov.lk', password: 'staff-pass-1' })
    }).then((r) => r.json());
    const staffHeaders1 = { Authorization: `Bearer ${staffLogin1.token}`, 'Content-Type': 'application/json' };
    const staffHeaders2 = { Authorization: `Bearer ${staffLogin2.token}` };

    // 3. Logged-in password change requires valid current password and invalidates other sessions
    const wrongPwChange = await fetch(`${base}/api/auth/password`, {
      method: 'PUT',
      headers: staffHeaders1,
      body: JSON.stringify({ currentPassword: 'wrong-password', newPassword: 'staff-pass-2' })
    });
    assert.equal(wrongPwChange.status, 401);

    const goodPwChange = await fetch(`${base}/api/auth/password`, {
      method: 'PUT',
      headers: staffHeaders1,
      body: JSON.stringify({ currentPassword: 'staff-pass-1', newPassword: 'staff-pass-2' })
    });
    assert.equal(goodPwChange.status, 200);
    // Current session stays valid, other session invalidated
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: staffHeaders1 })).status, 200);
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: staffHeaders2 })).status, 401);

    // 4. Forgot password request does not enumerate accounts and notifies Admin for Staff
    const unknownReq = await fetch(`${base}/api/auth/forgot-password/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@rda.gov.lk' })
    });
    assert.equal(unknownReq.status, 200);

    const staffReq = await fetch(`${base}/api/auth/forgot-password/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@rda.gov.lk', note: 'Forgot on new laptop' })
    });
    assert.equal(staffReq.status, 200);

    const usersWithResetReq = await fetch(`${base}/api/admin/users`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(
      usersWithResetReq.users.some((u) => u.id === staffId && u.passwordResetStatus === 'pending'),
      true
    );

    // Admin issues a one-time reset code
    const issuedRes = await fetch(`${base}/api/admin/users/${staffId}/issue-reset-code`, {
      method: 'POST',
      headers: adminHeaders
    }).then((r) => r.json());
    assert.equal(issuedRes.ok, true);
    assert.ok(issuedRes.resetCode);

    // Wrong code fails, and 5 bad attempts lock & invalidate the code
    for (let i = 0; i < 4; i += 1) {
      const badTry = await fetch(`${base}/api/auth/forgot-password/reset-with-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'staff@rda.gov.lk', code: 'WRONG-CODE-1234', newPassword: 'hacked-pw' })
      });
      assert.equal(badTry.status, 401);
    }
    const fifthLockTry = await fetch(`${base}/api/auth/forgot-password/reset-with-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@rda.gov.lk', code: 'WRONG-CODE-1234', newPassword: 'hacked-pw' })
    });
    assert.equal(fifthLockTry.status, 429);

    // Even the previously issued code is now invalidated while locked
    const lockedTry = await fetch(`${base}/api/auth/forgot-password/reset-with-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@rda.gov.lk', code: issuedRes.resetCode, newPassword: 'staff-pass-3' })
    });
    assert.equal(lockedTry.status, 429);

    // Re-issuing a fresh code clears lock and lets Staff reset cleanly
    const reissued = await fetch(`${base}/api/admin/users/${staffId}/issue-reset-code`, {
      method: 'POST',
      headers: adminHeaders
    }).then((r) => r.json());
    const completeCodeReset = await fetch(`${base}/api/auth/forgot-password/reset-with-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'staff@rda.gov.lk',
        code: reissued.resetCode.toLowerCase(),
        newPassword: 'staff-pass-3'
      })
    });
    assert.equal(completeCodeReset.status, 200);
    // Existing staff session is invalidated after reset, and new password logs in
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: staffHeaders1 })).status, 401);
    const staffNewLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@rda.gov.lk', password: 'staff-pass-3' })
    });
    assert.equal(staffNewLogin.status, 200);

    // 5. Admin cannot be reset via staff reset code endpoint, only via Personal/Server Recovery Key
    const adminStaffResetAttempt = await fetch(`${base}/api/admin/users/${setupRes.user.id}/issue-reset-code`, {
      method: 'POST',
      headers: adminHeaders
    });
    assert.equal(adminStaffResetAttempt.status, 400);

    const badAdminKeyReset = await fetch(`${base}/api/auth/forgot-password/reset-with-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@rda.gov.lk',
        recoveryKey: 'WRONG-KEY-0000-0000-0000',
        newPassword: 'attacker-password'
      })
    });
    assert.equal(badAdminKeyReset.status, 401);

    const goodAdminKeyReset = await fetch(`${base}/api/auth/forgot-password/reset-with-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@rda.gov.lk',
        recoveryKey: setupRes.recoveryKey,
        newPassword: 'admin-pass-2'
      })
    }).then((r) => r.json());
    assert.equal(goodAdminKeyReset.ok, true);
    assert.ok(goodAdminKeyReset.newRecoveryKey && goodAdminKeyReset.newRecoveryKey !== setupRes.recoveryKey);

    // Old Admin token & old Recovery Key are both invalid now
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: adminHeaders })).status, 401);
    const reuseOldKey = await fetch(`${base}/api/auth/forgot-password/reset-with-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@rda.gov.lk',
        recoveryKey: setupRes.recoveryKey,
        newPassword: 'admin-pass-3'
      })
    });
    assert.equal(reuseOldKey.status, 401);

    // Server ADMIN_RECOVERY_KEY env fallback works for Admin and rotates Personal Recovery Key
    const envRecoveryReset = await fetch(`${base}/api/auth/forgot-password/reset-with-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@rda.gov.lk',
        recoveryKey: 'ENV-SERVER-RECOVERY-KEY-2026',
        newPassword: 'admin-pass-3'
      })
    });
    assert.equal(envRecoveryReset.status, 200);

    const adminNewLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@rda.gov.lk', password: 'admin-pass-3' })
    });
    assert.equal(adminNewLogin.status, 200);
    const adminNewLoginJson = await adminNewLogin.json();

    // 6. Web Push VAPID public key & subscription management
    const pushAuthHeaders = { Authorization: `Bearer ${adminNewLoginJson.token}`, 'Content-Type': 'application/json' };
    const vapidRes = await fetch(`${base}/api/push/vapid-public-key`, { headers: pushAuthHeaders }).then((r) => r.json());
    assert.equal(vapidRes.ok, true);
    assert.ok(vapidRes.publicKey && vapidRes.publicKey.length > 20);

    const badSubRes = await fetch(`${base}/api/push/subscribe`, {
      method: 'POST',
      headers: pushAuthHeaders,
      body: JSON.stringify({ subscription: { endpoint: 'http://insecure.local/push' } })
    });
    assert.equal(badSubRes.status, 400);

    const goodSub = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/example-test-endpoint-123',
      keys: { p256dh: 'BTestKey123456', auth: 'AuthSecret123' }
    };
    const subRes = await fetch(`${base}/api/push/subscribe`, {
      method: 'POST',
      headers: pushAuthHeaders,
      body: JSON.stringify({ subscription: goodSub })
    });
    assert.equal(subRes.status, 201);

    const unsubRes = await fetch(`${base}/api/push/unsubscribe`, {
      method: 'POST',
      headers: pushAuthHeaders,
      body: JSON.stringify({ endpoint: goodSub.endpoint })
    }).then((r) => r.json());
    assert.equal(unsubRes.ok, true);
    assert.equal(unsubRes.removed, true);

    // 7. Voice Call History persistence (start time, end time, and talk duration)
    const staffNewLoginJson = await staffNewLogin.json();
    const staffCallHeaders = {
      Authorization: `Bearer ${staffNewLoginJson.token}`,
      'Content-Type': 'application/json'
    };

    const startAnsweredCall = await fetch(`${base}/api/calls/start`, {
      method: 'POST',
      headers: pushAuthHeaders,
      body: JSON.stringify({
        calleeId: staffId,
        offer: { type: 'offer', sdp: 'v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n' }
      })
    }).then((r) => r.json());
    assert.equal(startAnsweredCall.ok, true);
    const call1Id = startAnsweredCall.call.id;

    const answerRes = await fetch(`${base}/api/calls/${call1Id}/answer`, {
      method: 'POST',
      headers: staffCallHeaders,
      body: JSON.stringify({
        answer: { type: 'answer', sdp: 'v=0\r\no=- 2 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n' }
      })
    });
    assert.equal(answerRes.status, 200);

    await new Promise((resolve) => setTimeout(resolve, 1150));

    const endCall1 = await fetch(`${base}/api/calls/${call1Id}/end`, {
      method: 'POST',
      headers: pushAuthHeaders,
      body: JSON.stringify({ reason: 'ended' })
    }).then((r) => r.json());
    assert.equal(endCall1.ok, true);
    assert.equal(endCall1.callLog.wasAnswered, true);
    assert.ok(endCall1.callLog.durationSeconds >= 1);

    // Second call: Staff calls Admin and Admin declines
    const startDeclinedCall = await fetch(`${base}/api/calls/start`, {
      method: 'POST',
      headers: staffCallHeaders,
      body: JSON.stringify({
        calleeId: setupRes.user.id,
        offer: { type: 'offer', sdp: 'v=0\r\no=- 3 3 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n' }
      })
    }).then((r) => r.json());
    assert.equal(startDeclinedCall.ok, true);
    const call2Id = startDeclinedCall.call.id;

    const declineCall2 = await fetch(`${base}/api/calls/${call2Id}/end`, {
      method: 'POST',
      headers: pushAuthHeaders,
      body: JSON.stringify({ reason: 'declined' })
    }).then((r) => r.json());
    assert.equal(declineCall2.ok, true);
    assert.equal(declineCall2.callLog.wasAnswered, false);
    assert.equal(declineCall2.callLog.durationSeconds, 0);
    assert.equal(declineCall2.callLog.endReason, 'declined');

    const adminHistory = await fetch(`${base}/api/calls/history?partnerId=${staffId}`, {
      headers: pushAuthHeaders
    }).then((r) => r.json());
    assert.equal(adminHistory.ok, true);
    assert.equal(adminHistory.calls.length, 2);
    assert.equal(adminHistory.calls[0].callId, call2Id);
    assert.equal(adminHistory.calls[0].wasAnswered, false);
    assert.ok(adminHistory.calls[0].startedAt && adminHistory.calls[0].endedAt);
    assert.equal(adminHistory.calls[1].callId, call1Id);
    assert.equal(adminHistory.calls[1].wasAnswered, true);
    assert.ok(adminHistory.calls[1].answeredAt && adminHistory.calls[1].endedAt);
    assert.ok(adminHistory.calls[1].durationSeconds >= 1);

    const staffHistory = await fetch(`${base}/api/calls/history`, {
      headers: staffCallHeaders
    }).then((r) => r.json());
    assert.equal(staffHistory.ok, true);
    assert.equal(staffHistory.calls.length, 2);

    // 8. Clear Chat & Clear Call History (per-user without deleting partner's copy)
    const sentMsg = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: pushAuthHeaders,
      body: JSON.stringify({ text: 'Hello before clear' })
    }).then((r) => r.json());
    assert.equal(sentMsg.ok, true);

    const clearChatRes = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'DELETE',
      headers: pushAuthHeaders
    }).then((r) => r.json());
    assert.equal(clearChatRes.ok, true);
    assert.ok(clearChatRes.clearedCount >= 1);

    const adminMsgsAfterClear = await fetch(`${base}/api/messages/thread/${staffId}`, {
      headers: pushAuthHeaders
    }).then((r) => r.json());
    assert.equal(adminMsgsAfterClear.messages.length, 0);

    const staffMsgsStillPresent = await fetch(`${base}/api/messages/thread/${setupRes.user.id}`, {
      headers: staffCallHeaders
    }).then((r) => r.json());
    assert.equal(staffMsgsStillPresent.messages.length, 1);

    // Delete single call record for Admin, then clear remaining Call History
    const delSingleCall = await fetch(`${base}/api/calls/history/${call1Id}`, {
      method: 'DELETE',
      headers: pushAuthHeaders
    }).then((r) => r.json());
    assert.equal(delSingleCall.ok, true);

    const adminHistAfterSingle = await fetch(`${base}/api/calls/history`, {
      headers: pushAuthHeaders
    }).then((r) => r.json());
    assert.equal(adminHistAfterSingle.calls.length, 1);
    assert.equal(adminHistAfterSingle.calls[0].callId, call2Id);

    const clearAllCalls = await fetch(`${base}/api/calls/history`, {
      method: 'DELETE',
      headers: pushAuthHeaders
    }).then((r) => r.json());
    assert.equal(clearAllCalls.ok, true);

    const adminHistAfterAll = await fetch(`${base}/api/calls/history`, {
      headers: pushAuthHeaders
    }).then((r) => r.json());
    assert.equal(adminHistAfterAll.calls.length, 0);

    // Staff still keeps their own call history until Staff clears it
    const staffHistStill2 = await fetch(`${base}/api/calls/history`, {
      headers: staffCallHeaders
    }).then((r) => r.json());
    assert.equal(staffHistStill2.calls.length, 2);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Bridge specialty hides key activities (Rows 28-30) in schema visibility helpers', () => {
  const expSec = L1Schema.SECTIONS.find((s) => s.id === 'experience');
  assert.ok(expSec);
  const keyKeys = ['keyActivityAsphalt', 'keyActivityConcrete', 'keyActivityABC'];

  // Non-bridge specialties show all Key Activities
  assert.equal(L1Schema.isBridgeSpecialty({}, { requirements: {} }), false);
  assert.equal(L1Schema.isBridgeSpecialty({ specialty: 'Highways' }, { requirements: { specialty: 'Roads' } }), false);
  const nonBridgeVisible = expSec.fields.filter((f) =>
    L1Schema.isFieldVisibleForContext(f, { specialty: 'Highways' }, { requirements: { specialty: 'Highways' } })
  );
  assert.equal(nonBridgeVisible.length, expSec.fields.length);
  for (const k of keyKeys) {
    assert.ok(nonBridgeVisible.some((f) => f.key === k));
  }

  // Bridge specialty in contractor form data hides Rows 28-30 (and CONFIG_FIELDS equivalents)
  assert.equal(L1Schema.isBridgeSpecialty({ specialty: 'Bridge' }, { requirements: {} }), true);
  assert.equal(L1Schema.isBridgeSpecialty({ specialty: 'bridges' }, { requirements: {} }), true);
  const contractorBridgeVisible = expSec.fields.filter((f) =>
    L1Schema.isFieldVisibleForContext(f, { specialty: 'Bridge' }, { requirements: {} })
  );
  assert.equal(contractorBridgeVisible.length, expSec.fields.length - 3);
  for (const k of keyKeys) {
    assert.equal(contractorBridgeVisible.some((f) => f.key === k), false);
    const cfgField = L1Schema.CONFIG_FIELDS.find((cf) => cf.key === k);
    assert.equal(L1Schema.isFieldVisibleForContext(cfgField, {}, { requirements: { specialty: 'Bridge' } }), false);
    assert.equal(L1Schema.isFieldVisibleForContext(cfgField, {}, { requirements: { specialty: 'Highways' } }), true);
  }

  // Bridge specialty in contract requirements also hides Rows 28-30 even if contractor specialty is empty
  assert.equal(L1Schema.isBridgeSpecialty({}, { requirements: { specialty: 'Bridge Construction' } }), true);
  const contractBridgeVisible = expSec.fields.filter((f) =>
    L1Schema.isFieldVisibleForContext(f, {}, { requirements: { specialty: 'Bridge' } })
  );
  assert.equal(contractBridgeVisible.length, expSec.fields.length - 3);
});

test('Users can delete single notifications and clear all notifications without losing future alerts', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-notifdel-'));
  const port = 3505;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;

  try {
    const setupRes = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Notif Admin',
        email: 'admin@rda.gov.lk',
        designation: 'Project Engineer',
        password: 'admin-pass-1'
      })
    }).then((r) => r.json());
    const adminHeaders = {
      Authorization: `Bearer ${setupRes.token}`,
      'Content-Type': 'application/json'
    };

    // Register & approve a staff member and create a contract to generate multiple notifications
    await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Notif Staff',
        email: 'staff@rda.gov.lk',
        designation: 'Technical Officer',
        password: 'staff-pass-1'
      })
    });
    const usersData = await fetch(`${base}/api/admin/users`, { headers: adminHeaders }).then((r) => r.json());
    const staffId = usersData.users.find((u) => u.email === 'staff@rda.gov.lk').id;
    await fetch(`${base}/api/admin/users/${staffId}/approve`, { method: 'POST', headers: adminHeaders });

    const staffLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@rda.gov.lk', password: 'staff-pass-1' })
    }).then((r) => r.json());
    const staffHeaders = { Authorization: `Bearer ${staffLogin.token}`, 'Content-Type': 'application/json' };

    await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ contractNumber: 'RDA-NOTIF-1', project: 'Old Project' })
    });

    const initialAdminNotifs = await fetch(`${base}/api/notifications`, { headers: adminHeaders }).then((r) => r.json());
    assert.ok(initialAdminNotifs.notifications.length >= 2);
    const firstId = initialAdminNotifs.notifications[0].id;

    // 1. Delete single notification for Admin
    const delSingle = await fetch(`${base}/api/notifications/${encodeURIComponent(firstId)}`, {
      method: 'DELETE',
      headers: adminHeaders
    }).then((r) => r.json());
    assert.equal(delSingle.ok, true);

    const afterSingle = await fetch(`${base}/api/notifications`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(afterSingle.notifications.some((n) => n.id === firstId), false);
    assert.equal(afterSingle.notifications.length, initialAdminNotifs.notifications.length - 1);

    // 2. Clear all notifications for Admin; Staff's notifications remain unaffected
    const clearAll = await fetch(`${base}/api/notifications`, {
      method: 'DELETE',
      headers: adminHeaders
    }).then((r) => r.json());
    assert.equal(clearAll.ok, true);

    const afterClear = await fetch(`${base}/api/notifications`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(afterClear.notifications.length, 0);

    const staffNotifsBefore = await fetch(`${base}/api/notifications`, { headers: staffHeaders }).then((r) => r.json());
    assert.ok(staffNotifsBefore.notifications.length >= 1);

    // 3. New activity after clearing appears normally
    await new Promise((r) => setTimeout(r, 25));
    await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ contractNumber: 'RDA-NOTIF-2', project: 'Fresh Project' })
    });

    const afterNewContract = await fetch(`${base}/api/notifications`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(afterNewContract.notifications.length, 1);
    assert.match(afterNewContract.notifications[0].message, /RDA-NOTIF-2/);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Message threads mark partners online only while they are logged into an active session', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-online-'));
  const port = 3510;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;

  try {
    const setupRes = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Online Admin',
        email: 'admin@rda.gov.lk',
        designation: 'Project Engineer',
        password: 'admin-pass-1'
      })
    }).then((r) => r.json());
    const adminHeaders = { Authorization: `Bearer ${setupRes.token}`, 'Content-Type': 'application/json' };

    await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Nethmi',
        email: 'nethmi@rda.gov.lk',
        designation: 'Kaveesha',
        password: 'staff-pass-1'
      })
    });
    const usersData = await fetch(`${base}/api/admin/users`, { headers: adminHeaders }).then((r) => r.json());
    const staffId = usersData.users.find((u) => u.email === 'nethmi@rda.gov.lk').id;
    await fetch(`${base}/api/admin/users/${staffId}/approve`, { method: 'POST', headers: adminHeaders });

    // Before Staff logs in: isOnline must be false
    const beforeLogin = await fetch(`${base}/api/messages/threads`, { headers: adminHeaders }).then((r) => r.json());
    const beforeStaffThread = beforeLogin.threads.find((t) => t.partnerId === staffId);
    assert.ok(beforeStaffThread);
    assert.equal(beforeStaffThread.isOnline, false);

    // After Staff logs in: isOnline becomes true
    const staffLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nethmi@rda.gov.lk', password: 'staff-pass-1' })
    }).then((r) => r.json());
    const staffHeaders = { Authorization: `Bearer ${staffLogin.token}`, 'Content-Type': 'application/json' };

    const whileLoggedIn = await fetch(`${base}/api/messages/threads`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(whileLoggedIn.threads.find((t) => t.partnerId === staffId).isOnline, true);

    // Staff sees Admin online too
    const staffViewThreads = await fetch(`${base}/api/messages/threads`, { headers: staffHeaders }).then((r) => r.json());
    assert.equal(staffViewThreads.threads.find((t) => t.partnerId === setupRes.user.id).isOnline, true);

    // After Staff logs out: isOnline becomes false immediately
    await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: staffHeaders });
    const afterLogout = await fetch(`${base}/api/messages/threads`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(afterLogout.threads.find((t) => t.partnerId === staffId).isOnline, false);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Bid Validity & Security Expiry Auto-Alerts detect below-req, expired, and expiring-soon dates', async () => {
  const refNow = new Date('2026-12-28T10:00:00Z');
  const cfg = {
    requirements: {
      bidSecurityValidity: '2027-01-20',
      bidValidityPeriod: '2027-01-10'
    }
  };

  // 1. Below contract requirement (even if future date)
  const belowAlert = L1Schema.getValidityDateAlert('bidSecurityValidity', '2027-01-12', cfg, { now: refNow });
  assert.ok(belowAlert);
  assert.equal(belowAlert.severity, 'fail');
  assert.equal(belowAlert.isBelowReq, true);
  assert.equal(belowAlert.daysBelowReq, 8);
  assert.match(belowAlert.message, /12-01-2027/);
  assert.match(belowAlert.message, /20-01-2027/);
  assert.match(belowAlert.message, /8 day\(s\) earlier/);

  // 2. Expiring soon (within 14 days) while meeting contract requirement
  const soonAlert = L1Schema.getValidityDateAlert('bidValidityPeriod', '2027-01-10', cfg, { now: refNow });
  assert.ok(soonAlert);
  assert.equal(soonAlert.severity, 'warn');
  assert.equal(soonAlert.isExpiringSoon, true);
  assert.equal(soonAlert.daysUntilExpiry, 13);
  assert.match(soonAlert.message, /10-01-2027/);

  // 3. Expires today (0 days left)
  const todayAlert = L1Schema.getValidityDateAlert('cidaExpiryDate', '2026-12-28', cfg, { now: refNow });
  assert.ok(todayAlert);
  assert.equal(todayAlert.severity, 'warn');
  assert.equal(todayAlert.shortBadge, 'Expires Today');

  // 4. Already expired & below requirement
  const expiredAlert = L1Schema.getValidityDateAlert('bidSecurityValidity', '2026-12-20', cfg, { now: refNow });
  assert.ok(expiredAlert);
  assert.equal(expiredAlert.severity, 'fail');
  assert.equal(expiredAlert.isExpired, true);
  assert.equal(expiredAlert.isBelowReq, true);

  // 5. Healthy far-future date meeting requirement -> null
  assert.equal(L1Schema.getValidityDateAlert('bidSecurityValidity', '2027-03-01', cfg, { now: refNow }), null);

  // 6. Dashboard API includes validityAlerts for non-compliant / expiring contractors
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-valerts-'));
  const port = 3515;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;
  try {
    const setupRes = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Alert Admin',
        email: 'admin@rda.gov.lk',
        designation: 'Project Engineer',
        password: 'admin-pass-1'
      })
    }).then((r) => r.json());
    const adminHeaders = { Authorization: `Bearer ${setupRes.token}`, 'Content-Type': 'application/json' };

    const contractRes = await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        contractNumber: 'RDA-VALERT-1',
        project: 'Validity Alert Check',
        requirements: {
          bidSecurityValidity: '2099-06-30',
          bidValidityPeriod: '2099-06-01'
        }
      })
    }).then((r) => r.json());

    await fetch(`${base}/api/contracts/${contractRes.contract.id}/contractors`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        cidaRegNo: 'CIDA-VA-01',
        bidderName: 'Short Validity Builders',
        bidSecurityValidity: '2099-06-15',
        bidValidityPeriod: '2099-06-15'
      })
    });

    const dash = await fetch(`${base}/api/dashboard`, { headers: adminHeaders }).then((r) => r.json());
    assert.ok(Array.isArray(dash.validityAlerts));
    assert.equal(dash.validityAlerts.length, 1);
    assert.equal(dash.validityAlerts[0].key, 'bidSecurityValidity');
    assert.equal(dash.validityAlerts[0].severity, 'fail');
    assert.equal(dash.validityAlerts[0].daysBelowReq, 15);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Chat supports photo/PDF attachments and live typing indicators', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-chatfiles-'));
  const port = 3520;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;

  try {
    const setupRes = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Chat Admin',
        email: 'admin@rda.gov.lk',
        designation: 'Project Engineer',
        password: 'admin-pass-1'
      })
    }).then((r) => r.json());
    const adminId = setupRes.user.id;
    const adminHeaders = { Authorization: `Bearer ${setupRes.token}`, 'Content-Type': 'application/json' };

    await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Chat Staff',
        email: 'staff@rda.gov.lk',
        designation: 'Technical Officer',
        password: 'staff-pass-1'
      })
    });
    const usersData = await fetch(`${base}/api/admin/users`, { headers: adminHeaders }).then((r) => r.json());
    const staffId = usersData.users.find((u) => u.email === 'staff@rda.gov.lk').id;
    await fetch(`${base}/api/admin/users/${staffId}/approve`, { method: 'POST', headers: adminHeaders });

    const staffLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@rda.gov.lk', password: 'staff-pass-1' })
    }).then((r) => r.json());
    const staffHeaders = { Authorization: `Bearer ${staffLogin.token}`, 'Content-Type': 'application/json' };

    // 1. Typing indicator propagates across thread list and active thread polling
    const typeRes = await fetch(`${base}/api/messages/typing/${staffId}`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ isTyping: true })
    });
    assert.equal(typeRes.status, 200);

    const staffThreadsTyping = await fetch(`${base}/api/messages/threads`, { headers: staffHeaders }).then((r) => r.json());
    const adminThreadRow = staffThreadsTyping.threads.find((t) => t.partnerId === adminId);
    assert.equal(adminThreadRow.isTyping, true);

    const staffActiveTyping = await fetch(`${base}/api/messages/thread/${adminId}`, { headers: staffHeaders }).then((r) => r.json());
    assert.equal(staffActiveTyping.partnerTyping, true);

    // 2. Sending a PNG photo clears Admin typing state and stores attachment metadata
    const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const photoMsgRes = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        text: 'Site inspection photo',
        attachmentName: 'bridge-site.png',
        attachmentType: 'image/png',
        attachmentData: samplePng,
        attachmentSize: 68
      })
    });
    assert.equal(photoMsgRes.status, 201);
    const photoJson = await photoMsgRes.json();
    assert.equal(photoJson.message.attachmentName, 'bridge-site.png');
    assert.equal(photoJson.message.attachmentType, 'image/png');
    assert.equal(photoJson.message.attachmentData, samplePng);

    // Sending cleared typing indicator
    const afterSendThread = await fetch(`${base}/api/messages/thread/${adminId}`, { headers: staffHeaders }).then((r) => r.json());
    assert.equal(afterSendThread.partnerTyping, false);
    assert.equal(afterSendThread.messages.length, 1);

    // 3. Staff sends a PDF without text (attachment-only message)
    const samplePdf = `data:application/pdf;base64,${Buffer.from('%PDF-1.4 sample').toString('base64')}`;
    const pdfMsgRes = await fetch(`${base}/api/messages/thread/${adminId}`, {
      method: 'POST',
      headers: staffHeaders,
      body: JSON.stringify({
        text: '',
        attachmentName: 'boq-summary.pdf',
        attachmentType: 'application/pdf',
        attachmentData: samplePdf
      })
    });
    assert.equal(pdfMsgRes.status, 201);
    const pdfJson = await pdfMsgRes.json();
    assert.equal(pdfJson.message.attachmentType, 'application/pdf');
    assert.equal(pdfJson.message.attachmentName, 'boq-summary.pdf');

    const adminThreads = await fetch(`${base}/api/messages/threads`, { headers: adminHeaders }).then((r) => r.json());
    const staffRow = adminThreads.threads.find((t) => t.partnerId === staffId);
    assert.match(staffRow.lastMessage, /PDF: boq-summary\.pdf/);

    // 4. Reject unsafe SVG / HTML attachments
    const unsafeRes = await fetch(`${base}/api/messages/thread/${staffId}`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        text: '',
        attachmentName: 'bad.svg',
        attachmentType: 'image/svg+xml',
        attachmentData: `data:image/svg+xml;base64,${Buffer.from('<svg></svg>').toString('base64')}`
      })
    });
    assert.equal(unsafeRes.status, 400);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('L1Schema.buildComparisonMatrix compares multiple bidders side-by-side', () => {
  const cfg = {
    requirements: {
      specialty: 'Highways',
      bidSecurityAmount: 2000000,
      engineerEstimateSubTotal1: 100000000
    }
  };
  const bidders = [
    {
      id: 'b1',
      bidderName: 'Beta Construction',
      cidaRegNo: 'CIDA-02',
      specialty: 'Highways',
      bidSecurityAmount: 2500000,
      arithmeticalBidPrice: 110000000,
      discountAmount: 5000000,
      qualification: 'Responsive'
    },
    {
      id: 'b2',
      bidderName: 'Alpha Civil',
      cidaRegNo: 'CIDA-01',
      specialty: 'Highways',
      bidSecurityAmount: 2500000,
      arithmeticalBidPrice: 95000000,
      discountAmount: 0,
      qualification: 'Responsive'
    },
    {
      id: 'b3',
      bidderName: 'Gamma Failing',
      cidaRegNo: 'CIDA-03',
      specialty: 'Highways',
      bidSecurityAmount: 1000000,
      arithmeticalBidPrice: 90000000,
      discountAmount: 0,
      qualification: 'Non-Responsive'
    }
  ];

  // Full matrix orders Rank #1 first, then Rank #2, then Non-Responsive
  const full = L1Schema.buildComparisonMatrix(bidders, cfg, { filterMode: 'all' });
  assert.equal(full.comparedBidders.length, 3);
  assert.equal(full.comparedBidders[0].id, 'b2');
  assert.equal(full.comparedBidders[0].rank, 1);
  assert.equal(full.comparedBidders[0].subTotal1, 95000000);
  assert.equal(full.comparedBidders[0].percentageChange, -5);
  assert.equal(full.comparedBidders[1].id, 'b1');
  assert.equal(full.comparedBidders[1].rank, 2);
  assert.equal(full.comparedBidders[1].subTotal1, 105000000);
  assert.equal(full.comparedBidders[1].percentageChange, 5);
  assert.equal(full.comparedBidders[2].id, 'b3');
  assert.equal(full.comparedBidders[2].rank, null);
  assert.ok(full.comparedBidders[2].failCount >= 1);
  assert.equal(full.lowestSubTotal1, 90000000);

  // Summary & Diff filter modes narrow rows appropriately
  const summary = L1Schema.buildComparisonMatrix(bidders, cfg, { filterMode: 'summary' });
  assert.ok(summary.shownRowCount > 0 && summary.shownRowCount < full.totalRowCount);

  const diff = L1Schema.buildComparisonMatrix(bidders, cfg, { filterMode: 'diff' });
  assert.ok(diff.shownRowCount > 0);
  const allDiffRows = diff.sections.flatMap((s) => s.rows);
  assert.ok(allDiffRows.every((r) => r.hasDiff || r.hasIssue));

  // Selecting subset + Bridge specialty hides Rows 28-30
  const bridgeCfg = { requirements: { specialty: 'Bridge' } };
  const bridgeMatrix = L1Schema.buildComparisonMatrix(bidders, bridgeCfg, {
    filterMode: 'all',
    selectedIds: ['b1', 'b2']
  });
  assert.equal(bridgeMatrix.comparedBidders.length, 2);
  const bridgeKeys = bridgeMatrix.sections.flatMap((s) => s.rows.map((r) => r.field.key));
  assert.equal(bridgeKeys.includes('keyActivityAsphalt'), false);
  assert.equal(bridgeKeys.includes('keyActivityConcrete'), false);
  assert.equal(bridgeKeys.includes('keyActivityABC'), false);
});

test('Admin-only Audit Trail records Contract & Contractor creates, field-level edits, and deletes', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-audit-'));
  const port = 3525;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;

  try {
    const setupRes = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Audit Admin',
        email: 'admin@rda.gov.lk',
        designation: 'Project Engineer',
        password: 'admin-pass-1'
      })
    }).then((r) => r.json());
    const adminHeaders = { Authorization: `Bearer ${setupRes.token}`, 'Content-Type': 'application/json' };

    await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Editor Staff',
        email: 'staff@rda.gov.lk',
        designation: 'Technical Officer',
        password: 'staff-pass-1'
      })
    });
    const usersData = await fetch(`${base}/api/admin/users`, { headers: adminHeaders }).then((r) => r.json());
    const staffId = usersData.users.find((u) => u.email === 'staff@rda.gov.lk').id;
    await fetch(`${base}/api/admin/users/${staffId}/approve`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ permissions: { canRead: true, canCreate: true, canEdit: true, canDelete: false } })
    });

    const staffLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@rda.gov.lk', password: 'staff-pass-1' })
    }).then((r) => r.json());
    const staffHeaders = { Authorization: `Bearer ${staffLogin.token}`, 'Content-Type': 'application/json' };

    // 1. Staff creates a Contract and Contractor, then edits both
    const cRes = await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: staffHeaders,
      body: JSON.stringify({
        contractNumber: 'RDA-AUD-01',
        project: 'Initial Bridge Project',
        requirements: { bidSecurityAmount: 1000000 }
      })
    }).then((r) => r.json());
    const contractId = cRes.contract.id;

    await fetch(`${base}/api/contracts/${contractId}`, {
      method: 'PUT',
      headers: staffHeaders,
      body: JSON.stringify({
        contractNumber: 'RDA-AUD-01',
        project: 'Updated Bridge Project',
        requirements: { bidSecurityAmount: 2500000 }
      })
    });

    const bRes = await fetch(`${base}/api/contracts/${contractId}/contractors`, {
      method: 'POST',
      headers: staffHeaders,
      body: JSON.stringify({
        cidaRegNo: 'CIDA-A1',
        bidderName: 'Audit Builders',
        arithmeticalBidPrice: 50000000,
        bidSecurityValidity: '2027-03-01'
      })
    }).then((r) => r.json());
    const bidderId = bRes.contractor.id;

    await fetch(`${base}/api/contracts/${contractId}/contractors/${bidderId}`, {
      method: 'PUT',
      headers: staffHeaders,
      body: JSON.stringify({
        cidaRegNo: 'CIDA-A1',
        bidderName: 'Audit Builders',
        arithmeticalBidPrice: 55000000,
        bidSecurityValidity: '2027-04-15',
        comments: { arithmeticalBidPrice: 'Revised after arithmetic check' }
      })
    });

    // 2. Staff cannot view Audit Trail (Admin only)
    const staffAuditRes = await fetch(`${base}/api/admin/audit-logs`, { headers: staffHeaders });
    assert.equal(staffAuditRes.status, 403);

    // 3. Admin deletes Contractor
    const delRes = await fetch(`${base}/api/contracts/${contractId}/contractors/${bidderId}`, {
      method: 'DELETE',
      headers: adminHeaders
    });
    assert.equal(delRes.status, 200);

    // 4. Admin retrieves full Audit Trail and checks field diffs
    const adminAudit = await fetch(`${base}/api/admin/audit-logs`, { headers: adminHeaders }).then((r) => r.json());
    assert.equal(adminAudit.ok, true);
    assert.ok(adminAudit.logs.length >= 5);

    const contractorUpdate = adminAudit.logs.find(
      (l) => l.entityType === 'contractor' && l.action === 'update'
    );
    assert.ok(contractorUpdate);
    assert.equal(contractorUpdate.actorName, 'Editor Staff');
    const priceDiff = contractorUpdate.changes.find((ch) => ch.fieldKey === 'arithmeticalBidPrice');
    assert.equal(priceDiff.oldValue, '50,000,000.00');
    assert.equal(priceDiff.newValue, '55,000,000.00');
    const dateDiff = contractorUpdate.changes.find((ch) => ch.fieldKey === 'bidSecurityValidity');
    assert.equal(dateDiff.oldValue, '01-03-2027');
    assert.equal(dateDiff.newValue, '15-04-2027');
    const noteDiff = contractorUpdate.changes.find((ch) => ch.fieldKey === 'comments.arithmeticalBidPrice');
    assert.equal(noteDiff.oldValue, '—');
    assert.equal(noteDiff.newValue, 'Revised after arithmetic check');

    const contractUpdate = adminAudit.logs.find(
      (l) => l.entityType === 'contract' && l.action === 'update'
    );
    assert.ok(contractUpdate);
    assert.ok(contractUpdate.changes.some((ch) => ch.oldValue === 'Initial Bridge Project' && ch.newValue === 'Updated Bridge Project'));

    const contractorDelete = adminAudit.logs.find(
      (l) => l.entityType === 'contractor' && l.action === 'delete'
    );
    assert.ok(contractorDelete);
    assert.equal(contractorDelete.actorName, 'Audit Admin');
    assert.ok(contractorDelete.changes.some((ch) => ch.fieldKey === 'bidderName' && ch.oldValue === 'Audit Builders' && ch.newValue === 'Deleted'));
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Contractor supporting PDF and photo documents support upload, preview, RBAC, audit trail, and cascade delete', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-docs-'));
  const port = 3530;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;

  try {
    const setupRes = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Doc Admin',
        email: 'admin@rda.gov.lk',
        designation: 'Project Engineer',
        password: 'admin-pass-1'
      })
    }).then((r) => r.json());
    const adminHeaders = { Authorization: `Bearer ${setupRes.token}`, 'Content-Type': 'application/json' };

    await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Reader Staff',
        email: 'reader@rda.gov.lk',
        designation: 'Assistant Engineer',
        password: 'staff-pass-1'
      })
    });
    const usersData = await fetch(`${base}/api/admin/users`, { headers: adminHeaders }).then((r) => r.json());
    const readerId = usersData.users.find((u) => u.email === 'reader@rda.gov.lk').id;
    await fetch(`${base}/api/admin/users/${readerId}/approve`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ permissions: { canRead: true, canCreate: false, canEdit: false, canDelete: false } })
    });
    const readerLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reader@rda.gov.lk', password: 'staff-pass-1' })
    }).then((r) => r.json());
    const readerHeaders = { Authorization: `Bearer ${readerLogin.token}`, 'Content-Type': 'application/json' };

    const cRes = await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ contractNumber: 'RDA-DOC-01', project: 'Docs Check' })
    }).then((r) => r.json());
    const contractId = cRes.contract.id;

    const bRes = await fetch(`${base}/api/contracts/${contractId}/contractors`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ cidaRegNo: 'CIDA-DOC-1', bidderName: 'Doc Builders Ltd' })
    }).then((r) => r.json());
    const contractorId = bRes.contractor.id;

    // 1. Admin uploads a Bid Security PDF and a CIDA Certificate PNG
    const samplePdf = `data:application/pdf;base64,${Buffer.from('%PDF-1.4 bank guarantee').toString('base64')}`;
    const pdfUp = await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}/documents`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        category: 'Bid Security',
        fileName: 'commercial-bank-bg.pdf',
        fileData: samplePdf,
        note: 'BG #4455'
      })
    });
    assert.equal(pdfUp.status, 201);
    const pdfDoc = (await pdfUp.json()).document;
    assert.equal(pdfDoc.category, 'Bid Security');
    assert.equal(pdfDoc.fileData, undefined);

    const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const pngUp = await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}/documents`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        category: 'CIDA Certificate',
        fileName: 'cida-cert.png',
        fileData: samplePng
      })
    });
    assert.equal(pngUp.status, 201);

    // 2. Contractors list carries lightweight documentCount === 2
    const listData = await fetch(`${base}/api/contracts/${contractId}/contractors`, { headers: readerHeaders }).then((r) => r.json());
    assert.equal(listData.contractors[0].documentCount, 2);

    // 3. Read-only Staff can list & fetch full document data, but cannot upload or delete
    const docsMeta = await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}/documents`, {
      headers: readerHeaders
    }).then((r) => r.json());
    assert.equal(docsMeta.documents.length, 2);
    assert.equal(docsMeta.documents[0].fileData, undefined);

    const fullDoc = await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}/documents/${pdfDoc.id}`, {
      headers: readerHeaders
    }).then((r) => r.json());
    assert.equal(fullDoc.document.fileData, samplePdf);

    const blockedUp = await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}/documents`, {
      method: 'POST',
      headers: readerHeaders,
      body: JSON.stringify({ category: 'Other', fileName: 'x.pdf', fileData: samplePdf })
    });
    assert.equal(blockedUp.status, 403);

    const blockedDel = await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}/documents/${pdfDoc.id}`, {
      method: 'DELETE',
      headers: readerHeaders
    });
    assert.equal(blockedDel.status, 403);

    // 4. Reject unsafe SVG upload
    const unsafeUp = await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}/documents`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        category: 'Other',
        fileName: 'bad.svg',
        fileData: `data:image/svg+xml;base64,${Buffer.from('<svg></svg>').toString('base64')}`
      })
    });
    assert.equal(unsafeUp.status, 400);

    // 5. Admin deletes the PDF and verifies Audit Trail recorded upload + delete
    const delRes = await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}/documents/${pdfDoc.id}`, {
      method: 'DELETE',
      headers: adminHeaders
    });
    assert.equal(delRes.status, 200);

    const audit = await fetch(`${base}/api/admin/audit-logs`, { headers: adminHeaders }).then((r) => r.json());
    assert.ok(audit.logs.some((l) => l.changes.some((ch) => ch.fieldKey === 'document_upload' && /commercial-bank-bg\.pdf/.test(ch.newValue))));
    assert.ok(audit.logs.some((l) => l.changes.some((ch) => ch.fieldKey === 'document_delete' && ch.oldValue === 'commercial-bank-bg.pdf')));

    // 6. Cascade delete cleans up remaining documents
    await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}`, {
      method: 'DELETE',
      headers: adminHeaders
    });
    const afterCascade = await fetch(`${base}/api/contracts/${contractId}/contractors/${contractorId}/documents`, {
      headers: adminHeaders
    });
    assert.equal(afterCascade.status, 404);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Offline OCR extracts L1 fields from Bid Security & CIDA documents and compares with Form & Requirements', async () => {
  const ocr = require('../lib/ocr');

  // 1. Bid Security text extraction & comparison (Match, Mismatch, Below Req, Not in Form)
  const bidSecText = `
    BANK GUARANTEE FOR BID SECURITY
    Issuing Bank: Commercial Bank
    Bid Security Amount: Rs. 1,800,000.00
    Valid Until: 15 August 2027
  `;
  const extractedBidSec = ocr.extractL1FieldsFromText(bidSecText, 'Bid Security');
  assert.equal(extractedBidSec.bidSecurityBank, 'Commercial Bank');
  assert.equal(extractedBidSec.bidSecurityAmount, 1800000);
  assert.equal(extractedBidSec.bidSecurityValidity, '2027-08-15');

  const contract = {
    requirements: {
      bidSecurityAmount: 2000000,
      bidSecurityValidity: '2027-06-30',
      specialty: 'Highways'
    }
  };
  const contractor = {
    bidSecurityBank: 'Bank of Ceylon',
    bidSecurityAmount: 1800000,
    bidSecurityValidity: ''
  };
  const cmp = ocr.compareExtractedFields(extractedBidSec, contractor, contract, {
    now: new Date('2026-12-28T00:00:00Z')
  });
  const bankCmp = cmp.comparisons.find((r) => r.fieldKey === 'bidSecurityBank');
  assert.equal(bankCmp.status, 'mismatch');
  const amtCmp = cmp.comparisons.find((r) => r.fieldKey === 'bidSecurityAmount');
  assert.equal(amtCmp.status, 'below_req');
  const valCmp = cmp.comparisons.find((r) => r.fieldKey === 'bidSecurityValidity');
  assert.equal(valCmp.status, 'form_empty');

  // 2. CIDA Certificate extraction & grade normalization (C-2 matches C2)
  const cidaText = `
    CIDA Registration No: C-3640
    Grade: C-2
    Specialty: Highways
    Expiry Date: 31-12-2028
  `;
  const extractedCida = ocr.extractL1FieldsFromText(cidaText, 'CIDA Certificate');
  assert.equal(extractedCida.cidaRegNo, 'C-3640');
  assert.equal(extractedCida.grade, 'C-2');
  assert.equal(extractedCida.specialty, 'Highways');
  assert.equal(extractedCida.cidaExpiryDate, '2028-12-31');

  const cidaCmp = ocr.compareExtractedFields(
    extractedCida,
    { cidaRegNo: 'C3640', grade: 'C2', specialty: 'Highways', cidaExpiryDate: '2028-12-31' },
    contract,
    { now: new Date('2026-12-28T00:00:00Z') }
  );
  assert.equal(cidaCmp.summary.matches, 4);
  assert.equal(cidaCmp.summary.mismatches, 0);

  // 2b. Printed L1 Summary PDF text must not extract FIN 3.1 (3.10) or Section "6." (6.00) or wrong Mn scaling
  const l1SummaryPdfText = `
    1. Bidder Information
    Row 6 ICTAD / CIDA Reg No. 23453
    Row 9 Specialty bnnnn Bridge
    2. Bid Security & Bid Form
    Row 13 Bid Security Amount (Rs) 6,666,666,666,666,666.00 Rs
    5. Financial Situation
    Row 33 Average Net Worth (Rs Mn) FIN 3.1 - Positive 55,555,555,555,555,560,000.00 Rs Mn
    Row 35 Current Assets (Rs) FIN 3.1 - Positive 88,888,888,888,888,900.00 Rs
    Row 36 Current Liabilities (Rs) FIN 3.1 - Positive 999,999,999,999,999.00 Rs
    6. Bid Price Evaluation
    Row 71 Read out Bid Price with PS & Contingencies (Rs) — 777,777.00 Rs
  `;
  const extractedL1Summary = ocr.extractL1FieldsFromText(l1SummaryPdfText, 'CIDA Certificate');
  assert.equal(extractedL1Summary.cidaRegNo, '23453');
  assert.equal(extractedL1Summary.bidSecurityAmount, 6666666666666666);
  assert.equal(extractedL1Summary.avgNetWorth, 55555555555555560000);
  assert.equal(extractedL1Summary.currentAssets2025, 88888888888888900);
  assert.equal(extractedL1Summary.currentLiabilities2025, 999999999999999);
  assert.equal(extractedL1Summary.readOutBidPrice, 777777);

  const l1SummaryCmp = ocr.compareExtractedFields(
    extractedL1Summary,
    {
      cidaRegNo: '23453',
      specialty: 'Bridge',
      bidSecurityAmount: 6666666666666666,
      avgNetWorth: 55555555555555560000,
      currentAssets2025: 88888888888888900,
      currentLiabilities2025: 999999999999999,
      readOutBidPrice: 777777
    },
    contract,
    { now: new Date('2026-12-28T00:00:00Z') }
  );
  assert.equal(l1SummaryCmp.summary.mismatches, 0);
  assert.equal(l1SummaryCmp.summary.matches, 7);

  // 3. Upload a real image via API -> OCR runs automatically & Re-Compare reflects Form update
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-portal-ocr-'));
  const port = 3535;
  const proc = await startTestServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;
  try {
    const setupRes = await fetch(`${base}/api/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'OCR Admin',
        email: 'admin@rda.gov.lk',
        designation: 'Project Engineer',
        password: 'admin-pass-1'
      })
    }).then((r) => r.json());
    const adminHeaders = { Authorization: `Bearer ${setupRes.token}`, 'Content-Type': 'application/json' };

    const cRes = await fetch(`${base}/api/contracts`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ contractNumber: 'RDA-OCR-01', project: 'OCR Check' })
    }).then((r) => r.json());
    const cid = cRes.contract.id;

    const bRes = await fetch(`${base}/api/contracts/${cid}/contractors`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ cidaRegNo: 'CIDA-OCR-1', bidderName: 'OCR Builders' })
    }).then((r) => r.json());
    const bid = bRes.contractor.id;

    const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP8z4APMOGVHbHSAEEsAROxCnMTAAAAAElFTkSuQmCC';
    const upRes = await fetch(`${base}/api/contracts/${cid}/contractors/${bid}/documents`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        category: 'Bid Security',
        fileName: 'bg-scan.png',
        fileData: samplePng
      })
    });
    assert.equal(upRes.status, 201);
    const upJson = await upRes.json();
    assert.ok(upJson.document.ocrAnalysis);
    assert.equal(upJson.document.ocrAnalysis.method, 'image-ocr');

    const recompRes = await fetch(
      `${base}/api/contracts/${cid}/contractors/${bid}/documents/${upJson.document.id}/compare`,
      { method: 'POST', headers: adminHeaders }
    );
    assert.equal(recompRes.status, 200);
    const recompJson = await recompRes.json();
    assert.ok(recompJson.document.ocrAnalysis);
  } finally {
    proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
