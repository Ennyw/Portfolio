// POST /api/contact — the private contact form for the portfolio.
//
// Delivers messages through Resend. Configure these in Vercel
// (Project → Settings → Environment Variables, Production + Preview):
//
//   RESEND_API_KEY   API key from https://resend.com/api-keys
//   CONTACT_TO       inbox that receives the messages
//   CONTACT_FROM     sender Resend accepts, e.g. "Portfolio <onboarding@resend.dev>"
//                    (onboarding@resend.dev only delivers to the Resend account owner)
//
// The address never appears in this file, the HTML, the CSS or the client JS.

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const MAX_BODY_BYTES = 16 * 1024;
const LIMITS = { name: 80, email: 254, topic: 80, message: 5000 };
const RATE = { windowMs: 10 * 60 * 1000, max: 5 };
// Best-effort per warm instance only; enough to stop casual repeat submissions.
const hits = new Map();

function send(res, status, body, extraHeaders) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (extraHeaders) for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

function cleanLine(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function cleanMessage(value) {
  return String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim();
}

function isEmail(value) {
  return value.length <= LIMITS.email
    && !/[\r\n]/.test(value)
    && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/.test(value);
}

async function readJson(req) {
  let raw;
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
    raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
      throw Object.assign(new Error('too large'), { status: 413 });
    }
  } else {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buf.length;
      if (size > MAX_BODY_BYTES) throw Object.assign(new Error('too large'), { status: 413 });
      chunks.push(buf);
    }
    raw = Buffer.concat(chunks).toString('utf8');
  }
  return JSON.parse(raw);
}

function clientIp(req) {
  const headers = req.headers || {};
  const forwarded = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || String(headers['x-real-ip'] || '') || (req.socket && req.socket.remoteAddress) || 'unknown';
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE.windowMs);
  if (recent.length >= RATE.max) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) {
    for (const [key, times] of hits) {
      if (!times.some((t) => now - t < RATE.windowMs)) hits.delete(key);
    }
  }
  return false;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return send(res, 405, { ok: false, error: 'Use POST to send a message.' }, { Allow: 'POST' });
  }

  const headers = req.headers || {};

  // Same-origin only: blocks casual cross-site browser posts. Requests without an
  // Origin header (curl, bots) still go through validation and the rate limit.
  if (headers.origin) {
    let originHost = '';
    try { originHost = new URL(headers.origin).host; } catch {}
    if (!originHost || originHost !== headers.host) {
      return send(res, 403, { ok: false, error: 'This form only accepts messages from the portfolio.' });
    }
  }

  if (Number(headers['content-length'] || 0) > MAX_BODY_BYTES) {
    return send(res, 413, { ok: false, error: 'That message is too long. Please shorten it and try again.' });
  }

  let body;
  try {
    body = await readJson(req);
  } catch (err) {
    if (err && err.status === 413) {
      return send(res, 413, { ok: false, error: 'That message is too long. Please shorten it and try again.' });
    }
    return send(res, 400, { ok: false, error: "That request didn't look right. Please try again." });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return send(res, 400, { ok: false, error: "That request didn't look right. Please try again." });
  }

  // Honeypot: people never see this field. Pretend it sent so bots move on.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return send(res, 200, { ok: true });
  }

  const name = cleanLine(body.name, LIMITS.name);
  const email = String(body.email == null ? '' : body.email).trim();
  const topic = cleanLine(body.topic || body.kind || 'Hello', LIMITS.topic) || 'Hello';
  const message = cleanMessage(body.message);

  if (!name) return send(res, 400, { ok: false, error: 'Please add your name.' });
  if (!isEmail(email)) return send(res, 400, { ok: false, error: "That email address doesn't look right." });
  if (!message) return send(res, 400, { ok: false, error: 'Please write a short message.' });
  if (message.length > LIMITS.message) {
    return send(res, 413, { ok: false, error: `Messages are limited to ${LIMITS.message} characters. Please shorten it.` });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = String(process.env.CONTACT_TO || '').trim();
  const from = String(process.env.CONTACT_FROM || '').trim();
  if (!apiKey || !to || !from) {
    console.error('contact: mail is not configured (RESEND_API_KEY, CONTACT_TO, CONTACT_FROM)');
    return send(res, 503, {
      ok: false,
      error: "The contact form isn't set up yet. Please use the GitHub discussion link below instead.",
    });
  }

  if (rateLimited(clientIp(req))) {
    return send(res, 429, {
      ok: false,
      error: 'Too many messages in a short time. Please try again in a little while, or use GitHub Discussions.',
    });
  }

  const subject = cleanLine(`Portfolio contact · ${topic} · ${name}`, 180);
  const text = [
    'New message from the portfolio contact form.',
    '',
    `Name:  ${name}`,
    `Email: ${email}`,
    `Topic: ${topic}`,
    '',
    message,
    '',
    '—',
    `Sent ${new Date().toISOString()} via ${headers.host || 'the portfolio'}`,
  ].join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  let response;
  try {
    response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: to.split(',').map((s) => s.trim()).filter(Boolean),
        reply_to: email,
        subject,
        text,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    console.error('contact: mail request failed:', err && err.name ? err.name : 'error');
    return send(res, 502, {
      ok: false,
      error: "Couldn't send that just now. Please try again, or use the GitHub discussion link below.",
    });
  }
  clearTimeout(timer);

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error('contact: mail provider returned HTTP', response.status, detail.slice(0, 300));
    return send(res, 502, {
      ok: false,
      error: "Couldn't send that just now. Please try again, or use the GitHub discussion link below.",
    });
  }

  return send(res, 200, { ok: true });
};
