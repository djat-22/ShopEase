// Headers Routes - Vulnerable SQLi implementation

const db = require('../database/connection');

// HEADER PROCESSING - VULNERABLE: Header-based SQLi
async function headerProcessVulnerable(req, res) {
  // VULNERABLE: HTTP headers directly interpolated into SQL
  const xForwardedFor = req.headers['x-forwarded-for'] || 'unknown';
  const userAgent = req.headers['user-agent'] || 'unknown';

  // Attackers can inject SQL via X-Forwarded-For or User-Agent headers
  const sql = `INSERT INTO audit_logs (action, resource_type, resource_id, ip_address, user_agent, request_data, response_status)
               VALUES ('header_check', 'test', '1', '${xForwardedFor}', '${userAgent}', '{}', 200)`;

  try {
    await db.rawQuery(sql);
    res.json({ success: true, message: 'Header processed' });
  } catch (err) {
    console.error('[Headers] Process error:', err.message);
    res.status(500).json({ error: 'Failed to process headers' });
  }
}

module.exports = {
  headerProcessVulnerable,
};