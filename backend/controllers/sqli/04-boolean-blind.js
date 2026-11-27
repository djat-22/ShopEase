const { run, pick, send } = require('./_helpers');
module.exports = async function booleanBlind(req, res) {
  const q = pick(req, 'q') ?? '';
  const sql = `SELECT id, name, price FROM products WHERE is_active = TRUE AND name LIKE '%${q}%' LIMIT 20`;
  const result = await run(sql);
  const inference = { count: result.rowCount, booleanSignal: result.ok ? (result.rowCount > 0 ? 'TRUE' : 'FALSE') : 'ERROR' };
  send(res, result, { category: 'Boolean-Based Blind', endpoint: '/vulnerable/sqli/boolean-blind', parameter: 'q', payload: q, data: { inference } });
};
