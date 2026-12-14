const { spawn, spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const net = require('node:net');
const mongoose = require('mongoose');

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', error => error ? reject(error) : resolve()));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function main() {
  if (process.env.HOTFIX_TEST_MONGO_URI) {
    const result = spawnSync(process.execPath, ['--test', 'server/hotfix11.integration.test.cjs'], { stdio: 'inherit', env: process.env });
    process.exitCode = result.status || 0;
    return;
  }

  const port = await freePort();
  const replSet = `hotfix11_${process.pid}`;
  const dataDir = mkdtempSync(path.join(tmpdir(), 'auction-hotfix11-'));
  let mongod;
  let connection;
  try {
    mongod = spawn('mongod', ['--replSet', replSet, '--port', String(port), '--bind_ip', '127.0.0.1', '--dbpath', dataDir, '--logpath', path.join(dataDir, 'mongod.log')], { stdio: 'ignore' });
    const uri = `mongodb://127.0.0.1:${port}/admin?directConnection=true`;
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (mongod.exitCode !== null) throw new Error('Temporary mongod exited before it became ready.');
      try {
        connection = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 1000 }).asPromise();
        break;
      } catch { await new Promise(resolve => setTimeout(resolve, 300)); }
    }
    if (!connection) throw new Error('Temporary MongoDB replica set did not start. Install mongod or set HOTFIX_TEST_MONGO_URI.');
    try {
      await connection.db.admin().command({ replSetInitiate: { _id: replSet, members: [{ _id: 0, host: `127.0.0.1:${port}` }] } });
    } catch (error) {
      if (!String(error.message).includes('already initialized')) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 1200));
    const testUri = `mongodb://127.0.0.1:${port}?replicaSet=${replSet}`;
    const result = spawnSync(process.execPath, ['--test', 'server/hotfix11.integration.test.cjs'], {
      stdio: 'inherit',
      env: { ...process.env, HOTFIX_TEST_MONGO_URI: testUri },
    });
    process.exitCode = result.status || 0;
  } finally {
    await connection?.close();
    if (mongod && mongod.exitCode === null) {
      mongod.kill('SIGTERM');
      await new Promise(resolve => mongod.once('exit', resolve));
    }
    rmSync(dataDir, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
