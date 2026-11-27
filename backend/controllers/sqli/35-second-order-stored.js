const { run, pick, send } = require('./_helpers');
module.exports = async function secondOrderStored(req, res) {
  if (req.method === 'POST' || req.method === 'PUT') {
    const profile = pick(req, 'profile_bio') ?? '';
    const userId = Number(pick(req, 'user_id') ?? 1);
    const sql = `UPDATE users SET phone='${profile}' WHERE id=${userId}`;
    const result = await run(sql);
    return send(res, result, { category: 'Second-Order Stored Data Variants', endpoint: '/vulnerable/sqli/second-order-stored', parameter: 'profile_bio', payload: profile, data: { stage: 'store', affectedRows: result.rows?.affectedRows } });
  }
  const userId = Number(pick(req, 'user_id') ?? 1);
  const stored = await run(`SELECT id, phone FROM users WHERE id=${userId}`);
  const bio = stored.ok && stored.rows[0] ? stored.rows[0].phone || '' : '';
  const trigger = await run(`SELECT id, email, role FROM users WHERE last_name='${bio}' LIMIT 20`);
  send(res, trigger, { category: 'Second-Order Stored Data Variants', endpoint: '/vulnerable/sqli/second-order-stored', parameter: 'user_id->phone', payload: bio, data: { stage: 'trigger', stored } });
};
