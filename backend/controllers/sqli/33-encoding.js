const { run, pick, send } = require('./_helpers');
module.exports = async function encoding(req, res) {
  const q = pick(req, 'q') ?? '';
  const decoded = Buffer.from(String(q), 'utf8').toString('utf8');
  const sql = `SELECT id, name, price FROM products WHERE name LIKE '%${decoded}%' LIMIT 20`;
  const result = await run(sql);
  send(res, result, { category: 'Character Encoding', endpoint: '/vulnerable/sqli/encoding', parameter: 'q', payload: q, data: { decoded } });
};
