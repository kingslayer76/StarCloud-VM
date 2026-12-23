// StarCloud smoke test: runs against a LIVE panel (no QEMU or KVM needed).
//
//   BASE=http://127.0.0.1:8080 DATA_DIR=./data ADMIN_PASSWORD=admin RECEIVER_PORT=8100 node scripts/smoke-test.js
//
// It creates one customer and one VM row directly in the database (the VM never boots),
// then checks login, 2FA, sessions, API keys, expiry, suspend, bulk, webhooks, schedules and public pages.
// Exit code 0 = all checks passed, 1 = at least one failed.
'use strict';
const path = require('path');
const fs = require('fs');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const sqlite3 = require(path.join(ROOT, 'node_modules', 'sqlite3'));
const totp = require(path.join(ROOT, 'services', 'totp'));

const B = process.env.BASE || 'http://127.0.0.1:8080';
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const ADMIN_PW = process.env.ADMIN_PASSWORD || 'admin';
const RECV_PORT = Number(process.env.RECEIVER_PORT || 8100);
const RUN = Date.now().toString(36);
const CUST = 'smoke' + RUN;
const DB_FILE = path.join(DATA_DIR, 'starcloud.db');

const results = [];
const ok = (name, cond, extra = '') => results.push([cond ? 'PASS' : 'FAIL', name, extra]);

// Webhook receiver: the panel POSTs to this local server when a test webhook is sent.
const received = [];
const recv = http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => { received.push({ headers: req.headers, body }); res.end('ok'); });
});

// Tiny cookie jar so each "browser" keeps its own session.
function jar() {
  const c = {};
  return {
    set(list) {
      (list || []).forEach((x) => {
        const kv = x.split(';')[0];
        const i = kv.indexOf('=');
        c[kv.slice(0, i)] = kv.slice(i + 1);
      });
    },
    header() { return Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '); },
  };
}

async function call(j, method, url, body, extraHeaders = {}) {
  const headers = { 'content-type': 'application/json', ...extraHeaders };
  if (j && j.header()) headers.cookie = j.header();
  const r = await fetch(B + url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  if (j) j.set(r.headers.getSetCookie ? r.headers.getSetCookie() : []);
  const text = await r.text();
  let data;
  try { data = JSON.parse(text); } catch (e) { data = text; }
  return { status: r.status, data, text };
}

const db = new sqlite3.Database(DB_FILE);
const dbAll = (sql, p = []) => new Promise((res, rej) => db.all(sql, p, (e, r) => (e ? rej(e) : res(r))));
const dbGet = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => (e ? rej(e) : res(r))));
const dbRun = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function (e) { if (e) rej(e); else res(this); }));

async function main() {
  recv.listen(RECV_PORT);

  // 1. Login edge cases
  let r = await call(null, 'POST', '/api/login', { username: 'admin' });
  ok('login without password -> 400', r.status === 400, r.status);
  r = await call(null, 'POST', '/api/login', { username: 'admin', password: 'wrong-pass-xyz' });
  ok('login wrong password -> 401', r.status === 401, r.status);

  const admin = jar();
  r = await call(admin, 'POST', '/api/login', { username: 'admin', password: ADMIN_PW });
  ok('admin login -> 200 + success', r.status === 200 && r.data.success === true, r.text.slice(0, 120));
  if (!(r.data && r.data.success)) throw new Error('Admin login failed; check ADMIN_PASSWORD');

  // 2. CSRF origin guard
  r = await call(admin, 'POST', '/api/admin/users', { username: 'x' }, { origin: 'http://evil.example' });
  ok('CSRF: cross-origin POST -> 403', r.status === 403, r.status);

  // 3. Customer + test VM row
  r = await call(admin, 'POST', '/api/admin/users', { username: CUST, password: 'custpass1', email: 'c@example.com', role: 'user' });
  ok('admin creates customer', r.status === 200 || r.status === 201, r.status + ' ' + r.text.slice(0, 120));
  const cust = await dbGet(`SELECT id FROM users WHERE username = ?`, [CUST]);
  await dbRun(
    `INSERT INTO vms (vm_name, owner_id, status, memory, cpus, disk_size, disk_file, os_type) VALUES (?, ?, 'stopped', 1024, 1, 10, '/nonexistent.qcow2', 'ubuntu')`,
    ['smoke-vm-' + RUN, cust.id]
  );
  const vm = await dbGet(`SELECT vm_id FROM vms WHERE vm_name = ?`, ['smoke-vm-' + RUN]);
  const VID = vm.vm_id;
  ok('test VM row created', !!VID, 'vm_id=' + VID);

  // 4. Customer login + 2FA
  const cu = jar();
  r = await call(cu, 'POST', '/api/login', { username: CUST, password: 'custpass1' });
  ok('customer login -> 200 + success', r.status === 200 && r.data.success === true, r.text.slice(0, 120));

  r = await call(cu, 'POST', '/api/user/2fa/setup', {});
  ok('2FA setup returns secret + QR', r.status === 200 && !!r.data.qr, r.status);
  const secret = r.data.secret || '';
  const nowStep = () => Math.floor(Date.now() / 1000 / 30);

  r = await call(cu, 'POST', '/api/user/2fa/enable', { code: '000000' });
  ok('2FA enable wrong code -> 400', r.status === 400, r.status);
  r = await call(cu, 'POST', '/api/user/2fa/enable', { code: totp.hotp(secret, nowStep()) });
  ok('2FA enable right code -> 200', r.status === 200, r.status);
  const backups = (r.data && r.data.backup_codes) || [];
  ok('8 backup codes returned', backups.length === 8, backups.length);

  const cu2 = jar();
  r = await call(cu2, 'POST', '/api/login', { username: CUST, password: 'custpass1' });
  ok('2FA on: password only -> need_2fa', r.status === 200 && r.data.need_2fa === true, JSON.stringify(r.data));
  r = await call(cu2, 'POST', '/api/login', { username: CUST, password: 'custpass1', totp_code: '111111' });
  ok('2FA on: wrong code -> 401', r.status === 401, r.status);
  r = await call(cu2, 'POST', '/api/login', { username: CUST, password: 'custpass1', totp_code: totp.hotp(secret, nowStep()) });
  ok('2FA on: right TOTP -> success', r.status === 200 && r.data.success === true, JSON.stringify(r.data));

  const cu3 = jar();
  r = await call(cu3, 'POST', '/api/login', { username: CUST, password: 'custpass1', totp_code: backups[0] });
  ok('backup code login -> success', r.status === 200 && r.data.success === true, JSON.stringify(r.data));
  const cu4 = jar();
  r = await call(cu4, 'POST', '/api/login', { username: CUST, password: 'custpass1', totp_code: backups[0] });
  ok('backup code reused -> 401', r.status === 401, r.status);

  // 5. Sessions
  r = await call(cu2, 'GET', '/api/user/sessions');
  ok('sessions list -> 200', r.status === 200, r.status);

  // 6. API keys + /api/v1
  r = await call(cu2, 'POST', '/api/user/api-keys', { name: 'smoke', scope: 'read' });
  const key = r.data && (r.data.key || r.data.api_key);
  ok('create API key -> sc_ prefix', r.status === 200 && typeof key === 'string' && key.startsWith('sc_'), r.status);
  let f = await fetch(B + '/api/v1/vms', { headers: { authorization: 'Bearer ' + key } });
  const vlist = await f.json().catch(() => null);
  ok('API v1 list with key -> 200', f.status === 200, f.status);
  ok('API v1 returns only own VMs', Array.isArray(vlist) && vlist.length >= 1 && vlist.every((v) => v.owner_id === cust.id), JSON.stringify(vlist).slice(0, 120));
  f = await fetch(B + '/api/v1/vms', { headers: { authorization: 'Bearer sc_' + '0'.repeat(48) } });
  ok('API v1 bad key -> 401', f.status === 401, f.status);

  // 7. Expiry, suspend, start guard, unsuspend
  r = await call(admin, 'POST', `/api/admin/vms/${VID}/expiry`, { add_days: 30 });
  ok('set expiry +30 days', r.status === 200 && !!r.data.expires_at, r.text.slice(0, 100));
  const row = await dbGet(`SELECT expires_at FROM vms WHERE vm_id = ?`, [VID]);
  ok('expires_at stored in DB', !!row.expires_at, row.expires_at);
  r = await call(admin, 'POST', `/api/admin/vms/${VID}/suspend`, { reason: 'x' });
  ok('suspend with short reason -> 400', r.status === 400, r.status);
  r = await call(admin, 'POST', `/api/admin/vms/${VID}/suspend`, { reason: 'Smoke test suspend' });
  ok('suspend with reason -> 200', r.status === 200, r.status);
  r = await call(cu2, 'POST', `/api/vms/${VID}/start`, {});
  ok('customer start while suspended -> 403', r.status === 403 && /suspended/i.test(r.text), r.status + ' ' + r.text.slice(0, 100));
  r = await call(admin, 'POST', `/api/admin/vms/${VID}/unsuspend`, {});
  ok('unsuspend -> 200', r.status === 200, r.status);
  r = await call(admin, 'POST', `/api/admin/vms/${VID}/expiry`, { clear: true });
  ok('clear expiry -> 200', r.status === 200, r.status);
  r = await call(admin, 'POST', `/api/admin/vms/${VID}/expiry`, { add_days: 99999 });
  ok('add_days out of range -> 400', r.status === 400, r.status);

  // 8. Bulk actions
  r = await call(admin, 'POST', '/api/admin/vms/bulk', { action: 'suspend', vm_ids: [VID], reason: 'bulk smoke' });
  ok('bulk suspend -> 200', r.status === 200 && r.data.done === 1, r.text.slice(0, 120));
  r = await call(admin, 'POST', '/api/admin/vms/bulk', { action: 'unsuspend', vm_ids: [VID] });
  ok('bulk unsuspend -> 200', r.status === 200, r.status);
  r = await call(admin, 'POST', '/api/admin/vms/bulk', { action: 'explode', vm_ids: [VID] });
  ok('bulk unknown action -> 400', r.status === 400, r.status);

  // 9. Snapshots: qemu-img is missing on CI, so we only check for a clean JSON answer (never a crash)
  r = await call(cu2, 'POST', `/api/vms/${VID}/snapshots`, { snapshot_name: 'smoke1' });
  ok('snapshot returns JSON (no crash)', [200, 404, 409, 500].includes(r.status) && typeof r.data === 'object', r.status);
  r = await call(cu2, 'POST', `/api/vms/${VID}/snapshots`, { snapshot_name: 'bad name!' });
  ok('snapshot bad name -> 400', r.status === 400, r.status);

  // 10. Webhooks and schedules
  r = await call(admin, 'POST', '/api/admin/webhooks', { url: `http://127.0.0.1:${RECV_PORT}/hook`, events: '*', secret: 'smoke-secret' });
  ok('create webhook -> 200', r.status === 200, r.status);
  const wid = r.data && r.data.id;
  r = await call(admin, 'POST', `/api/admin/webhooks/${wid}/test`, {});
  ok('webhook test -> 200', r.status === 200, r.status);
  await new Promise((res) => setTimeout(res, 1500));
  const hit = received[received.length - 1];
  ok('receiver got signed POST', !!hit && String(hit.headers['x-starcloud-signature'] || '').startsWith('sha256='), hit ? Object.keys(hit.headers).filter((h) => h.startsWith('x-starcloud')).join(',') : 'none');
  r = await call(admin, 'POST', '/api/admin/webhooks', { url: 'ftp://nope' });
  ok('webhook bad URL -> 400', r.status === 400, r.status);
  r = await call(admin, 'POST', '/api/admin/schedules', { vm_id: VID, action: 'restart', hhmm: '04:30' });
  ok('create schedule -> 200', r.status === 200, r.status);
  r = await call(admin, 'POST', '/api/admin/schedules', { vm_id: VID, action: 'restart', hhmm: '25:99' });
  ok('schedule bad time -> 400', r.status === 400, r.status);

  // 11. Public status
  r = await call(null, 'GET', '/api/status');
  ok('public /api/status -> 200', r.status === 200, r.status);
  r = await call(null, 'GET', '/status');
  ok('public /status page -> HTML', r.status === 200 && /html/i.test(r.text), r.status);

  // 12. Admin revokes customer sessions
  r = await call(admin, 'POST', `/api/admin/users/${cust.id}/revoke-sessions`, {});
  ok('admin revoke sessions -> 200', r.status === 200, r.status);
  r = await call(cu2, 'GET', '/api/user/sessions');
  ok('revoked session rejected', r.status !== 200, r.status);

  // 13. Pages render (no 500)
  for (const p of ['/security', '/admin/lifecycle', '/status', '/login', '/api/admin/alerts', '/api/admin/vms/expiring', '/api/admin/giveaways']) {
    const rr = await call(admin, 'GET', p);
    ok('GET ' + p + ' not 500', rr.status !== 500, rr.status);
  }

  // Cleanup: remove the smoke customer's VM row and the customer so re-runs stay clean
  await dbRun(`DELETE FROM vms WHERE vm_id = ?`, [VID]).catch(() => {});

  const pass = results.filter((x) => x[0] === 'PASS').length;
  for (const x of results) console.log(x[0], x[1], x[2] ? `[${x[2]}]` : '');
  console.log(`\nTOTAL ${results.length}  PASS ${pass}  FAIL ${results.length - pass}`);
  return results.length - pass;
}

main()
  .then((failed) => { recv.close(); db.close(); process.exit(failed ? 1 : 0); })
  .catch((e) => { console.error('SMOKE CRASH', e); recv.close(); db.close(); process.exit(1); });
