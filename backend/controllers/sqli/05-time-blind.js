const { run, pick, send } = require('./_helpers');
module.exports = async function timeBlind(req, res) {
  const q = pick(req, 'q') ?? '';
  const sql = `SELECT id, name FROM products WHERE is_active = TRUE AND name LIKE '%${q}%' LIMIT 10`;
  const result = await run(sql, 5000);
  send(res, result, { category: 'Time-Based Blind', endpoint: '/vulnerable/sqli/time-blind', parameter: 'q', payload: q, data: { timing: { elapsedMs: result.ms, delayed: result.ms >= 1500 } } });
};
