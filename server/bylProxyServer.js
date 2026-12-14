const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

function loadEnvFile(filename) {
  const fullPath = path.resolve(process.cwd(), filename);

  if (!fs.existsSync(fullPath)) {
    return;
  }

  const content = fs.readFileSync(fullPath, 'utf8');

  content.split(/\r?\n/).forEach(line => {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith('#')) {
      return;
    }

    const separatorIndex = trimmed.indexOf('=');

    if (separatorIndex <= 0) {
      return;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const rawValue = trimmed.slice(separatorIndex + 1).trim();
    const unquotedValue =
      (rawValue.startsWith('"') && rawValue.endsWith('"')) ||
      (rawValue.startsWith("'") && rawValue.endsWith("'"))
        ? rawValue.slice(1, -1)
        : rawValue;

    if (!(key in process.env)) {
      process.env[key] = unquotedValue;
    }
  });
}

loadEnvFile('.env');
loadEnvFile('.env.local');

const port = Number(process.env.PAYMENT_PROXY_PORT || 8787);
const apiBaseUrl = (process.env.PAYMENT_API_SERVER_URL || `http://127.0.0.1:${process.env.API_SERVER_PORT || 3001}`).replace(/\/$/, '');
const allowedOrigins = new Set((process.env.CORS_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean));
const bodyLimitBytes = Number(process.env.PAYMENT_PROXY_BODY_LIMIT_BYTES || 1024 * 1024);
if (!Number.isSafeInteger(bodyLimitBytes) || bodyLimitBytes <= 0) {
  throw new Error('[config] PAYMENT_PROXY_BODY_LIMIT_BYTES must be a positive integer.');
}

function sendJson(res, statusCode, payload) {
  const origin = res.req?.headers?.origin;
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  };
  if (origin && allowedOrigins.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  res.writeHead(statusCode, {
    ...headers,
  });
  res.end(JSON.stringify(payload));
}

function sendError(res, statusCode, message, details) {
  sendJson(res, statusCode, {
    error: {
      message,
      details: details || null,
    },
  });
}

async function readJsonBody(req) {
  const chunks = [];
  let bytes = 0;

  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > bodyLimitBytes) {
      const error = new Error('BODY_TOO_LARGE');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  const rawBody = Buffer.concat(chunks).toString('utf8');
  return JSON.parse(rawBody);
}

async function apiRequest(req, pathname, method, body) {
  const response = await fetch(`${apiBaseUrl}${pathname}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

const server = http.createServer(async (req, res) => {
  if (!req.url) {
    sendError(res, 400, 'Missing request URL.');
    return;
  }

  if (req.method === 'OPTIONS') {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin)) {
      sendError(res, 403, 'CORS_ORIGIN_DENIED');
      return;
    }
    const headers = {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Vary': 'Origin',
    };
    if (origin) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Access-Control-Allow-Credentials'] = 'true';
    }
    res.writeHead(204, {
      ...headers,
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin)) {
      sendError(res, 403, 'CORS_ORIGIN_DENIED');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/health') {
      sendJson(res, 200, {
        ok: true,
        service: 'auction-app-proxy',
        apiConfigured: Boolean(apiBaseUrl),
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/payments/byl/checkouts') {
      const body = await readJsonBody(req);
      if (!body.paymentId) {
        sendError(res, 400, 'paymentId is required.');
        return;
      }
      const result = await apiRequest(req, '/api/payments/byl/checkouts', 'POST', { paymentId: body.paymentId });
      sendJson(res, result.status, result.payload);
      return;
    }

    if (req.method === 'GET' && url.pathname.startsWith('/api/payments/byl/checkouts/')) {
      const checkoutId = url.pathname.split('/').pop();

      if (!checkoutId) {
        sendError(res, 400, 'checkoutId is required.');
        return;
      }

      const result = await apiRequest(req, `/api/payments/byl/checkouts/${encodeURIComponent(checkoutId)}`, 'GET');
      sendJson(res, result.status, result.payload);
      return;
    }

    sendError(res, 404, 'Route not found.');
  } catch (error) {
    sendError(res, error.statusCode || 500, error.message || 'PAYMENT_PROXY_FAILED');
  }
});

server.listen(port, () => {
  console.log(`[auction-app-proxy] listening on http://localhost:${port}`);
});
