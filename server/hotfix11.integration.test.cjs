const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const mongoose = require('mongoose');
const http = require('node:http');
const { spawnSync } = require('node:child_process');
const { createEmailCode } = require('./authSecurity.cjs');

const testPassword = 'HotfixTestPass!2026';
const databaseName = `auction_hotfix11_${process.pid}_${Date.now()}`;
let serverProcess;
let baseUrl;
let mongoUri;
let capturedOutput = '';
let userToken;
let userRefreshToken;
let adminToken;
let sellerToken;
let bypassPort;
let mockBylServer;
let apiChild;
let testDatabase;

function databaseUriForTest() {
  const base = process.env.HOTFIX_TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/auction_app';
  const url = new URL(base);
  url.pathname = `/${databaseName}`;
  return url.toString();
}

async function getFreePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', error => error ? reject(error) : resolve()));
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function waitForServer() {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) throw new Error(`API exited early:\n${capturedOutput}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error(`API did not start:\n${capturedOutput}`);
}

async function api(pathname, options = {}, token) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

test.before(async () => {
  const port = await getFreePort();
  mongoUri = databaseUriForTest();
  baseUrl = `http://127.0.0.1:${port}`;
  const bylPort = await getFreePort();
  mockBylServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.method === 'POST') return res.end(JSON.stringify({ data: { id: 'fake-checkout', url: 'https://example.test/pay', status: 'open' } }));
    return res.end(JSON.stringify({ data: { id: 'fake-checkout', client_reference_id: 'topup-test', amount_total: 20000, status: 'complete' } }));
  });
  await new Promise(resolve => mockBylServer.listen(bylPort, '127.0.0.1', resolve));
  serverProcess = spawn(process.execPath, [path.join(__dirname, 'mongoApiServer.js')], {
    cwd: path.resolve(__dirname, '..'),
    env: {
      ...process.env,
      NODE_ENV: 'development',
      SEED_DEMO: 'true',
      SEED_DEMO_PASSWORD: testPassword,
      MONGODB_URI: mongoUri,
      API_SERVER_PORT: String(port),
      JWT_SECRET: 'integration-test-jwt-secret-only-not-for-deployment',
      JWT_REFRESH_SECRET: 'integration-test-refresh-secret-only-not-deployment',
      CORS_ORIGINS: '',
      SMTP_HOST: '',
      EMAIL_FROM: '',
      EXPOSE_DEV_EMAIL_CODES: 'true',
      BYL_API_BASE_URL: `http://127.0.0.1:${bylPort}`,
      BYL_PROJECT_ID: 'integration-project',
      BYL_TOKEN: 'integration-token',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverProcess.stdout.on('data', chunk => { capturedOutput += chunk.toString(); });
  serverProcess.stderr.on('data', chunk => { capturedOutput += chunk.toString(); });
  await waitForServer();

  const state = {
    users: [
      { id: 'integration-admin', role: 'admin', name: 'Integration Admin', email: 'admin@hotfix.test', password: '', phone: '88000001', status: 'active', walletBalance: 1000000 },
      { id: 'integration-user', role: 'user', name: 'Integration User', email: 'user@hotfix.test', password: '', phone: '88000002', status: 'active', walletBalance: 1000000, totalUnpaid: 0 },
      { id: 'integration-seller', role: 'user', name: 'Integration Seller', email: 'seller@hotfix.test', password: '', phone: '88000003', status: 'active', walletBalance: 0 },
    ],
    products: [{ id: 'integration-product', ownerId: 'integration-seller', title: 'Test lot', description: 'Test', images: [], status: 'approved', startPrice: 10000, currentPrice: 10000, bidIncrement: 1000, startAt: Date.now() - 1000, endAt: Date.now() + 86400000, reservePrice: null, winnerId: null, winnerConfirmed: false, paymentId: null, registrations: [] }],
    bids: [], auctionRegistrations: [], payments: [{ id: 'integration-payment', productId: 'integration-product', buyerId: 'integration-user', sellerId: 'integration-seller', amount: 30000, status: 'awaiting', dueAt: Date.now() + 86400000, totalAmount: 30000, depositAppliedAmount: 0 }], notifications: [], audits: [], feedbacks: [],
    walletTopups: [], walletTransactions: [], announcements: [], autoBids: [], questions: [], sellerRatings: [], priceAlerts: [],
    session: { currentUserId: null },
  };
  const seed = await api('/api/seed', { method: 'POST', body: JSON.stringify(state) });
  assert.equal(seed.status, 200, `test fixtures should seed: ${JSON.stringify(seed.body)}`);

  const userLogin = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'user@hotfix.test', password: testPassword }) });
  const adminLogin = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@hotfix.test', password: testPassword }) });
  const sellerLogin = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'seller@hotfix.test', password: testPassword }) });
  assert.equal(userLogin.status, 200);
  assert.equal(adminLogin.status, 200);
  assert.equal(sellerLogin.status, 200);
  userToken = userLogin.body.token;
  userRefreshToken = userLogin.body.refreshToken;
  adminToken = adminLogin.body.token;
  sellerToken = sellerLogin.body.token;
  testDatabase = await mongoose.createConnection(mongoUri).asPromise();
});

test('round-trip: authenticated client GET /api/state then unchanged POST /api/state returns 200', async () => {
  const get = await api('/api/state', {}, userToken);
  assert.equal(get.status, 200);
  const save = await api('/api/state', { method: 'POST', body: JSON.stringify(get.body) }, userToken);
  assert.equal(save.status, 200, `unchanged state save failed with ${save.status}: ${JSON.stringify(save.body)}`);
});

test('stale client walletBalance is ignored and the database value is returned', async () => {
  await testDatabase.collection('users').updateOne({ id: 'integration-user' }, { $set: { 'data.walletBalance': 765432 } });
  const get = await api('/api/state', {}, userToken);
  const user = get.body.users.find(item => item.id === 'integration-user');
  user.walletBalance = 123;
  const save = await api('/api/state', { method: 'POST', body: JSON.stringify(get.body) }, userToken);
  assert.equal(save.status, 200);
  assert.equal(save.body.state.users.find(item => item.id === 'integration-user').walletBalance, 765432);
  const stored = await testDatabase.collection('users').findOne({ id: 'integration-user' });
  assert.equal(stored.data.walletBalance, 765432);
});

test('join rejects insufficient balance, creates a server registration, and is idempotent', async () => {
  await testDatabase.collection('users').updateOne({ id: 'integration-user' }, { $set: { 'data.walletBalance': 0 } });
  const insufficient = await api('/api/auctions/integration-product/join', { method: 'POST', body: '{}' }, userToken);
  assert.equal(insufficient.status, 409);
  assert.equal(insufficient.body.error, 'INSUFFICIENT_BALANCE');
  await testDatabase.collection('users').updateOne({ id: 'integration-user' }, { $set: { 'data.walletBalance': 1000000 } });
  const first = await api('/api/auctions/integration-product/join', { method: 'POST', body: JSON.stringify({ depositAmount: 1 }) }, userToken);
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(first.body.registration.depositAmount, 1100);
  const second = await api('/api/auctions/integration-product/join', { method: 'POST', body: '{}' }, userToken);
  assert.equal(second.status, 200);
  assert.equal(second.body.registration.id, first.body.registration.id);
  assert.equal((await testDatabase.collection('auction_registrations').countDocuments({ 'data.productId': 'integration-product' })), 1);
  assert.equal((await testDatabase.collection('users').findOne({ id: 'integration-user' })).data.walletBalance, 998900);
  assert.equal((await testDatabase.collection('wallet_transactions').countDocuments({ 'data.id': 'auction-deposit:integration-product:integration-user' })), 1);
});

test('owner may send an unchanged full product snapshot with participants but cannot change auction terms', async () => {
  const product = (await api('/api/products/integration-product', {}, sellerToken)).body;
  const unchangedProtected = await api('/api/products/integration-product', { method: 'PUT', body: JSON.stringify({ ...product, title: 'Updated test lot' }) }, sellerToken);
  assert.equal(unchangedProtected.status, 200, JSON.stringify(unchangedProtected.body));
  const changedPrice = await api('/api/products/integration-product', { method: 'PUT', body: JSON.stringify({ ...unchangedProtected.body, startPrice: 12000 }) }, sellerToken);
  assert.equal(changedPrice.status, 403);
  assert.equal(changedPrice.body.error, 'PRODUCT_HAS_PARTICIPANTS');
});

test('pay-with-wallet double request deducts balance once', async () => {
  const first = await api('/api/payments/integration-payment/pay-with-wallet', { method: 'POST', body: '{}' }, userToken);
  assert.equal(first.status, 200, JSON.stringify(first.body));
  const balanceAfter = first.body.user.walletBalance;
  const second = await api('/api/payments/integration-payment/pay-with-wallet', { method: 'POST', body: '{}' }, userToken);
  assert.equal(second.status, 200);
  assert.equal(second.body.user.walletBalance, balanceAfter);
  assert.equal((await testDatabase.collection('wallet_transactions').countDocuments({ id: 'wallet-payment:integration-payment' })), 1);
});

test('admin cancellation refunds a deposit once on repeated calls', async () => {
  const before = (await testDatabase.collection('users').findOne({ id: 'integration-user' })).data.walletBalance;
  const first = await api('/api/admin/products/integration-product/cancel', { method: 'POST', body: '{}' }, adminToken);
  assert.equal(first.status, 200, JSON.stringify(first.body));
  const after = first.body.users.find(item => item.id === 'integration-user').walletBalance;
  assert.equal(after, before + 1100);
  const second = await api('/api/admin/products/integration-product/cancel', { method: 'POST', body: '{}' }, adminToken);
  assert.equal(second.status, 200);
  assert.equal((await testDatabase.collection('users').findOne({ id: 'integration-user' })).data.walletBalance, after);
  assert.equal((await testDatabase.collection('wallet_transactions').countDocuments({ id: 'refund:auction-reg:integration-product:integration-user' })), 1);
});

test('BYL top-up completion repeated status checks credit the wallet once', async () => {
  const get = await api('/api/state', {}, userToken);
  get.body.walletTopups.push({ id: 'topup-test', userId: 'integration-user', amount: 20000, status: 'pending', checkoutId: 'fake-checkout', checkoutStatus: 'open' });
  const save = await api('/api/state', { method: 'POST', body: JSON.stringify(get.body) }, userToken);
  assert.equal(save.status, 200, JSON.stringify(save.body));
  const start = (await testDatabase.collection('users').findOne({ id: 'integration-user' })).data.walletBalance;
  const first = await api('/api/payments/byl/checkouts/fake-checkout', {}, userToken);
  const second = await api('/api/payments/byl/checkouts/fake-checkout', {}, userToken);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal((await testDatabase.collection('users').findOne({ id: 'integration-user' })).data.walletBalance, start + 20000);
  assert.equal((await testDatabase.collection('wallet_transactions').countDocuments({ id: 'byl-topup:topup-test' })), 1);
});

test('registration creates an unverified account and rejects duplicate email or phone', async () => {
  const registration = {
    name: 'New Integration User',
    email: 'new-user@hotfix.test',
    password: 'NewIntegrationPass2026',
    phone: '88990000',
  };
  const response = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(registration),
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  assert.equal(response.body.email, registration.email);
  assert.match(response.body.developmentCode, /^\d{6}$/);

  const storedUser = await testDatabase.collection('users').findOne({ 'data.emailNormalized': registration.email });
  assert.ok(storedUser);
  assert.equal(storedUser.data.emailVerified, false);
  assert.match(storedUser.data.password, /^\$2/);
  assert.ok(storedUser.data.emailVerification.codeHash);

  const verified = await api('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ email: registration.email, code: response.body.developmentCode }),
  });
  assert.equal(verified.status, 200, JSON.stringify(verified.body));
  assert.equal(verified.body.user.emailVerified, true);
  const verifiedState = await api('/api/state', {}, verified.body.token);
  assert.equal(verifiedState.status, 200);
  const persisted = await api('/api/state', {
    method: 'POST',
    body: JSON.stringify(verifiedState.body),
  }, verified.body.token);
  assert.equal(persisted.status, 200, JSON.stringify(persisted.body));

  const duplicateEmail = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ ...registration, phone: '88990001' }),
  });
  assert.equal(duplicateEmail.status, 409);
  assert.equal(duplicateEmail.body.error, 'EMAIL_TAKEN');

  const duplicatePhone = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ ...registration, email: 'another-user@hotfix.test' }),
  });
  assert.equal(duplicatePhone.status, 409);
  assert.equal(duplicatePhone.body.error, 'PHONE_TAKEN');
});

test('login uses one error response for unknown email and incorrect password', async () => {
  const incorrectPassword = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'user@hotfix.test', password: 'DefinitelyWrong2026' }),
  });
  const unknownEmail = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'unknown@hotfix.test', password: 'DefinitelyWrong2026' }),
  });
  assert.equal(incorrectPassword.status, 401);
  assert.deepEqual(incorrectPassword, unknownEmail);
});

test('forgot password returns the same generic response for registered and unknown email', async () => {
  const request = async email => {
    const started = Date.now();
    const response = await api('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return { ...response, elapsed: Date.now() - started };
  };
  const registeredEmail = await request('user@hotfix.test');
  const unknownEmail = await request('unknown@hotfix.test');
  assert.equal(registeredEmail.status, 200);
  assert.equal(unknownEmail.status, 200);
  assert.deepEqual(registeredEmail.body, unknownEmail.body);
  assert.ok(registeredEmail.elapsed >= 220);
  assert.ok(unknownEmail.elapsed >= 220);
});

test('password reset invalidates previously issued refresh tokens', async () => {
  const { code, ...passwordReset } = createEmailCode(Date.now(), 'integration-test-jwt-secret-only-not-for-deployment');
  await testDatabase.collection('users').updateOne(
    { id: 'integration-user' },
    { $set: { 'data.passwordReset': { ...passwordReset, dailyCount: 1, dayStartedAt: Date.now() } } }
  );
  const reset = await api('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email: 'user@hotfix.test', code, password: 'NewIntegrationPass2026' }),
  });
  assert.equal(reset.status, 200, JSON.stringify(reset.body));
  const refresh = await api('/api/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken: userRefreshToken }),
  });
  assert.equal(refresh.status, 401);
});

test('seed stores bcrypt password hashes, never plaintext', async () => {
  const storedUsers = await testDatabase.collection('users').find({}).toArray();
  for (const stored of storedUsers) {
    assert.match(stored.data.password, /^\$2/);
    assert.notEqual(stored.data.password, testPassword);
  }
});

test('production startup rejects example JWT secret placeholders', () => {
  const placeholder = spawnSync(process.execPath, ['-e', "require('./server/mongoApiServer')"], {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production', JWT_SECRET: 'replace_with_a_random_secret_at_least_32_chars', JWT_REFRESH_SECRET: 'valid-random-refresh-secret-that-exceeds-thirty-two-chars' },
  });
  assert.notEqual(placeholder.status, 0);
  assert.match(`${placeholder.stderr}${placeholder.stdout}`, /non-placeholder value/);
});

test.after(async () => {
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill('SIGTERM');
    await new Promise(resolve => {
      const timer = setTimeout(() => { serverProcess.kill('SIGKILL'); resolve(); }, 3000);
      serverProcess.once('exit', () => { clearTimeout(timer); resolve(); });
    });
  }
  if (mongoUri) {
    try { await testDatabase?.dropDatabase(); } catch {}
    await testDatabase?.close();
    if (mockBylServer?.listening) await new Promise(resolve => mockBylServer.close(resolve));
  }
});
