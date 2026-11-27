const { run, pick, send } = require('./_helpers');
module.exports = async function secondOrder(req, res) {
  if (req.method === 'POST') {
    const username = pick(req, 'username') ?? '';
    const note = pick(req, 'note') ?? '';
    const sql = `INSERT INTO audit_logs (action, entity_type, entity_id, new_values, ip_address) VALUES ('SQLI_LAB_STORE','second_order',1,'${JSON.stringify({username,note}).replace(/'/g,"''")}','127.0.0.1')`;
    const result = await run(sql);
    return send(res, result, { category: 'Second-Order', endpoint: '/vulnerable/sqli/second-order', parameter: 'note', payload: note, data: { stage: 'store' } });
  }
  const username = pick(req, 'username') ?? '';
  const readStored = `SELECT id, new_values FROM audit_logs WHERE action='SQLI_LAB_STORE' AND JSON_UNQUOTE(JSON_EXTRACT(new_values,'$.username'))='${username}' ORDER BY id DESC LIMIT 1`;
  const stored = await run(readStored);
  const storedNote = stored.ok && stored.rows[0] ? (JSON.parse(stored.rows[0].new_values || '{}').note || '') : '';
  const triggerSql = `SELECT id, email, role FROM users WHERE first_name = '${storedNote}' LIMIT 10`;
  const result = await run(triggerSql);
  send(res, result, { category: 'Second-Order', endpoint: '/vulnerable/sqli/second-order', parameter: 'username->note', payload: storedNote, data: { stage: 'trigger', stored } });
};
