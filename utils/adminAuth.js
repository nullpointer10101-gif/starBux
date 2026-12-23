const crypto = require('crypto');

function getAdminSecret() {
  return process.env.ADMIN_PASSWORD || '';
}

function getSigningKey(secret) {
  return crypto.createHash('sha256').update(`starbx-admin-v1:${secret}`).digest();
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signAdminToken(username = 'admin') {
  const secret = getAdminSecret();
  if (!secret) return null;
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey(secret))
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  const secret = getAdminSecret();
  if (!secret || !token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSigningKey(secret))
    .update(payload)
    .digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || !data.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  if (!getAdminSecret()) {
    return res.status(503).json({
      error: 'ADMIN_PASSWORD is not configured on the server. Add ADMIN_PASSWORD in Render Environment Variables.',
    });
  }
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const token = bearer || String(req.headers['x-admin-token'] || '').trim();
  const verified = verifyAdminToken(token);
  if (!verified) {
    return res.status(401).json({ error: 'Unauthorized. Please log in to the Admin Panel.' });
  }
  req.admin = verified;
  return next();
}

module.exports = { getAdminSecret, safeEqual, signAdminToken, verifyAdminToken, requireAdmin };
