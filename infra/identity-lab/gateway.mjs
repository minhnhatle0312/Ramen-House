import { createServer } from 'node:http';
const secret = process.env.LAB_CLIENT_SECRET;
if (!secret || secret.length < 32) throw Error('Missing lab key');
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  function end(code, value) {
    res.writeHead(code);
    res.end(JSON.stringify(value));
  }
  if (req.url !== '/report' || req.method !== 'GET') return end(404, { error: 'unknown_resource' });
  const token = req.headers.authorization?.match(/^Bearer ([^\s]{20,12000})$/)?.[1];
  if (!token) return end(401, { error: 'login_required' });
  try {
    const check = await fetch(
      'http://identity:8080/realms/nhatlee/protocol/openid-connect/token/introspect',
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(3500),
        body: new URLSearchParams({ token, client_id: 'lab-report', client_secret: secret }),
      },
    );
    if (!check.ok) return end(503, { error: 'identity_unavailable' });
    const item = await check.json();
    if (
      item.active !== true ||
      !Number.isFinite(item.exp) ||
      item.exp <= Date.now() / 1000 ||
      item.iss !== 'http://localhost:8180/realms/nhatlee'
    )
      return end(401, { error: 'invalid_token' });
    if (
      item.client_id !== 'lab-report' ||
      ![item.aud].flat().includes('lab-report') ||
      !Array.isArray(item.lab_roles) ||
      !item.lab_roles.includes('report-viewer')
    )
      return end(403, { error: 'denied' });
    end(200, { environment: 'lab', branch: 'demo', orders: 12 });
  } catch {
    end(503, { error: 'identity_unavailable' });
  }
}).listen(8081, '0.0.0.0');
