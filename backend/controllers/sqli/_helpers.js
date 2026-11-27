const db = require('../../database/connection');

async function run(sql, timeoutMs = 4000) {
  const started = Date.now();
  try {
    const rows = await db.rawQuery(sql, timeoutMs);
    return { ok: true, rows, ms: Date.now() - started, sql };
  } catch (err) {
    return { ok: false, error: err.message, code: err.code, ms: Date.now() - started, sql };
  }
}

function pick(req, name) {
  if (req.params && req.params[name] !== undefined) return req.params[name];
  if (req.query && req.query[name] !== undefined) return req.query[name];
  if (req.body && req.body[name] !== undefined) return req.body[name];
  if (req.headers && req.headers[name.toLowerCase()] !== undefined) return req.headers[name.toLowerCase()];
  if (req.cookies && req.cookies[name] !== undefined) return req.cookies[name];
  return undefined;
}

function send(res, result, extra = {}) {
  const status = result.ok ? 200 : 500;
  res.status(status).json({
    success: result.ok,
    category: extra.category,
    endpoint: extra.endpoint,
    parameter: extra.parameter,
    payload: extra.payload,
    sql: result.sql,
    executionMs: result.ms,
    rows: result.rows,
    rowCount: Array.isArray(result.rows) ? result.rows.length : 0,
    dbError: result.error,
    dbCode: result.code,
    ...extra.data,
  });
}

module.exports = { run, pick, send };
