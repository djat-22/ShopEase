const { run, pick, send } = require('./_helpers');
module.exports = async function oob(req, res) {
  const id = pick(req, 'id') ?? '1';
  const marker = pick(req, 'marker') ?? `oob_${Date.now()}`;
  const sql = `SELECT id, name, email FROM users WHERE id = ${id}`;
  const result = await run(sql);
  let callback = null;
  if (result.ok) {
    const data = JSON.stringify(result.rows[0] || {}).replace(/'/g, "''");
    const cbSql = `INSERT INTO oob_callbacks (marker, data) VALUES ('${marker}', '${data}')`;
    const cb = await run(cbSql);
    const read = await run(`SELECT id, marker, data, created_at FROM oob_callbacks WHERE marker='${marker}' ORDER BY id DESC LIMIT 5`);
    callback = { insert: cb, rows: read.rows };
  }
  send(res, result, { category: 'Out-of-Band', endpoint: '/vulnerable/sqli/out-of-band', parameter: 'id', payload: id, data: { marker, callback } });
};
