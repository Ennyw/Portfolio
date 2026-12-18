// Tests for api/contact.js. Run with: node scripts/test-contact.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Readable } from 'node:stream';

const require = createRequire(import.meta.url);
const handler = require('../api/contact.js');

const HOST = 'ennyw.vercel.app';
const ORIGIN = `https://${HOST}`;
let nextIp = 1;
const freshIp = () => `203.0.113.${nextIp++}`;

function call({ method = 'POST', headers = {}, body, stream, host = HOST } = {}) {
  return new Promise((resolve, reject) => {
    const h = { host, ...headers };
    if (!('x-forwarded-for' in h)) h['x-forwarded-for'] = freshIp();
    const req = Readable.from(stream ? [Buffer.from(stream)] : []);
    Object.assign(req, { method, headers: h });
    if (body !== undefined) req.body = body;

    const res = {
      statusCode: 200,
      headers: {},
      body: '',
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      end(chunk) {
        this.body = chunk == null ? '' : String(chunk);
        let json;
        try { json = JSON.parse(this.body); } catch { json = undefined; }
        resolve({ status: this.statusCode, headers: this.headers, json, raw: this.body });
      },
    };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

function valid(overrides = {}) {
  return {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    topic: 'A freelance project',
    message: 'Hello! I have an idea for a small offline-first app.',
    website: '',
    ...overrides,
  };
}

const realFetch = global.fetch;
const realEnv = { key: process.env.RESEND_API_KEY, to: process.env.CONTACT_TO, from: process.env.CONTACT_FROM };
const realError = console.error;
const errors = [];
console.error = (...args) => errors.push(args.join(' '));

function setEnv() {
  process.env.RESEND_API_KEY = 're_test_key';
  process.env.CONTACT_TO = 'inbox@example.com';
  process.env.CONTACT_FROM = 'Portfolio <onboarding@resend.dev>';
}
function clearEnv() {
  delete process.env.RESEND_API_KEY;
  delete process.env.CONTACT_TO;
  delete process.env.CONTACT_FROM;
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

try {
  await test('rejects non-POST methods', async () => {
    const r = await call({ method: 'GET' });
    assert.equal(r.status, 405);
    assert.equal(r.headers.allow, 'POST');
    assert.equal(r.json.ok, false);
  });

  await test('rejects cross-origin browser posts', async () => {
    const r = await call({ headers: { origin: 'https://evil.example' }, body: valid() });
    assert.equal(r.status, 403);
    assert.equal(r.json.ok, false);
  });

  await test('rejects oversized requests', async () => {
    const r = await call({ headers: { 'content-length': '999999' }, body: valid() });
    assert.equal(r.status, 413);
    const r2 = await call({ body: { ...valid(), message: 'x'.repeat(5001) } });
    assert.equal(r2.status, 413);
  });

  await test('accepts only well-formed JSON objects', async () => {
    const r = await call({ body: 'not json' });
    assert.equal(r.status, 400);
    const r2 = await call({ body: [] });
    assert.equal(r2.status, 400);
  });

  await test('silently drops honeypot submissions without sending', async () => {
    setEnv();
    let called = false;
    global.fetch = async () => { called = true; return { ok: true, text: async () => '' }; };
    const r = await call({ body: { ...valid(), website: 'https://spam.example' } });
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(called, false);
  });

  await test('validates name, email and message', async () => {
    setEnv();
    let nm = await call({ body: valid({ name: '  ' }) });
    assert.equal(nm.status, 400);
    assert.match(nm.json.error, /name/i);
    let em = await call({ body: valid({ email: 'not-an-email' }) });
    assert.equal(em.status, 400);
    assert.match(em.json.error, /email/i);
    let em2 = await call({ body: valid({ email: 'ada@example.com\r\nBcc: x@example.com' }) });
    assert.equal(em2.status, 400);
    let msg = await call({ body: valid({ message: '   ' }) });
    assert.equal(msg.status, 400);
    assert.match(msg.json.error, /message/i);
  });

  await test('explains when mail is not configured', async () => {
    clearEnv();
    errors.length = 0;
    const r = await call({ body: valid() });
    assert.equal(r.status, 503);
    assert.equal(r.json.ok, false);
    assert.ok(errors.some((line) => line.includes('RESEND_API_KEY')));
  });

  await test('sends through Resend with reply-to and plain-text body', async () => {
    setEnv();
    let seen;
    global.fetch = async (url, init) => {
      seen = { url, init, payload: JSON.parse(init.body) };
      return { ok: true, text: async () => '{"id":"email_123"}' };
    };
    const body = valid({ name: 'Ada\r\nLovelace', website: '' });
    const r = await call({ headers: { origin: ORIGIN }, stream: JSON.stringify(body) });
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { ok: true });
    assert.equal(seen.url, 'https://api.resend.com/emails');
    assert.equal(seen.init.method, 'POST');
    assert.equal(seen.init.headers.Authorization, 'Bearer re_test_key');
    assert.equal(seen.payload.from, 'Portfolio <onboarding@resend.dev>');
    assert.deepEqual(seen.payload.to, ['inbox@example.com']);
    assert.equal(seen.payload.reply_to, 'ada@example.com');
    assert.match(seen.payload.subject, /^Portfolio contact · A freelance project · Ada Lovelace$/);
    assert.match(seen.payload.text, /Hello! I have an idea/);
    assert.match(seen.payload.text, /Email: ada@example.com/);
    assert.equal(r.headers['cache-control'], 'no-store');
  });

  await test('returns a friendly error when Resend fails or is unreachable', async () => {
    setEnv();
    global.fetch = async () => ({ ok: false, status: 422, text: async () => '{"message":"bad from"}' });
    const r = await call({ body: valid() });
    assert.equal(r.status, 502);
    assert.equal(r.json.ok, false);
    assert.doesNotMatch(r.json.error, /bad from|422/);

    global.fetch = async () => { throw new TypeError('fetch failed'); };
    const r2 = await call({ body: valid() });
    assert.equal(r2.status, 502);
    assert.equal(r2.json.ok, false);
  });

  await test('rate-limits repeat senders', async () => {
    setEnv();
    global.fetch = async () => ({ ok: true, text: async () => '' });
    const ip = '198.51.100.7';
    for (let i = 0; i < 5; i++) {
      const r = await call({ headers: { 'x-forwarded-for': ip }, body: valid() });
      assert.equal(r.status, 200);
    }
    const blocked = await call({ headers: { 'x-forwarded-for': ip }, body: valid() });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.json.ok, false);
  });

  await test('keeps the destination address out of the client and handler source', async () => {
    const { readFile } = await import('node:fs/promises');
    for (const file of ['../api/contact.js', '../index.html', '../classic.html']) {
      const source = await readFile(new URL(file, import.meta.url), 'utf8');
      assert.doesNotMatch(source, /@gmail\.com|mailto:/i, `${file} must not contain an email address or mailto link`);
    }
  });

  console.log(`\n${passed} tests passed`);
} catch (err) {
  console.error = realError;
  console.error(err);
  process.exitCode = 1;
} finally {
  global.fetch = realFetch;
  for (const [k, v] of [['RESEND_API_KEY', realEnv.key], ['CONTACT_TO', realEnv.to], ['CONTACT_FROM', realEnv.from]]) {
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  console.error = realError;
}
